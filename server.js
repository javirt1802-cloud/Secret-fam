const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const crypto = require("crypto");

const app = express();
const server = http.createServer(app);
const io = new Server(server);
const PORT = process.env.PORT || 3000;
const ADMIN_PIN = process.env.ADMIN_PIN || "2468";
const MAX_PLAYERS = 20;
const MISSIONS = [
  "Consigue que tres personas te den un abrazo (siempre con su consentimiento).",
  "Logra que alguien te invite algo de comer o beber."
];

let game = freshGame();

function freshGame() {
  return {
    phase: "registration",
    players: [],
    millionaireId: null,
    startedAt: null,
    endsAt: null,
    votes: {},
    eliminatedId: null,
    result: null
  };
}
function safePlayer(p) {
  return { id: p.id, name: p.name, claimed: p.claimed, eliminated: p.eliminated };
}
function publicState() {
  return {
    phase: game.phase,
    players: game.players.map(safePlayer),
    playerCount: game.players.length,
    maxPlayers: MAX_PLAYERS,
    startedAt: game.startedAt,
    endsAt: game.endsAt,
    votesCast: Object.keys(game.votes).length,
    voteCount: game.phase === "voting" ? Object.keys(game.votes).length : 0,
    result: game.result
  };
}
function emitState() { io.emit("state", publicState()); }
function findPlayer(id) { return game.players.find(p => p.id === id); }

app.use(express.static("public"));
app.get("/health", (_, res) => res.json({ ok: true, phase: game.phase }));

io.on("connection", socket => {
  socket.emit("state", publicState());

  socket.on("admin:login", ({ pin }, cb) => {
    cb?.({ ok: pin === ADMIN_PIN });
  });

  socket.on("admin:addPlayers", ({ pin, names }, cb) => {
    if (pin !== ADMIN_PIN) return cb?.({ ok: false, error: "PIN incorrecto." });
    if (game.phase !== "registration") return cb?.({ ok: false, error: "El registro ya está cerrado." });
    if (!Array.isArray(names)) return cb?.({ ok: false, error: "Lista no válida." });
    const cleaned = [...new Set(names.map(n => String(n).trim()).filter(Boolean))];
    if (cleaned.length !== MAX_PLAYERS) return cb?.({ ok: false, error: "Registra exactamente 20 nombres diferentes." });
    game.players = cleaned.map(name => ({
      id: crypto.randomUUID(), name, claimed: false, eliminated: false
    }));
    emitState();
    cb?.({ ok: true });
  });

  socket.on("admin:start", ({ pin }, cb) => {
    if (pin !== ADMIN_PIN) return cb?.({ ok: false, error: "PIN incorrecto." });
    if (game.phase !== "registration" || game.players.length !== MAX_PLAYERS)
      return cb?.({ ok: false, error: "Necesitas registrar exactamente 20 personas." });
    const chosen = game.players[crypto.randomInt(game.players.length)];
    game.millionaireId = chosen.id;
    game.phase = "mission";
    game.startedAt = Date.now();
    game.endsAt = game.startedAt + 30 * 60 * 1000;
    emitState();
    cb?.({ ok: true });
  });

  socket.on("player:resume", ({ playerId }, cb) => {
    const p = findPlayer(playerId);
    if (!p || !p.eliminated && !p.claimed) return cb?.({ ok: false });
    const millionaire = p.id === game.millionaireId;
    cb?.({
      ok: true,
      name: p.name,
      millionaire,
      missions: millionaire ? MISSIONS : [],
      message: millionaire ? "Eres el millonario. Mantén tu identidad en secreto." : "No eres el millonario. Convive con normalidad e intenta descubrir quién lo es."
    });
  });

  socket.on("player:claim", ({ playerId }, cb) => {
    if (game.phase !== "mission") return cb?.({ ok: false, error: "La partida no está en la etapa de misiones." });
    const p = findPlayer(playerId);
    if (!p || p.claimed || p.eliminated) return cb?.({ ok: false, error: "Este nombre ya fue utilizado o no está disponible." });
    p.claimed = true;
    const millionaire = p.id === game.millionaireId;
    cb?.({
      ok: true,
      name: p.name,
      millionaire,
      missions: millionaire ? MISSIONS : [],
      message: millionaire ? "Eres el millonario. Mantén tu identidad en secreto." : "No eres el millonario. Convive con normalidad e intenta descubrir quién lo es."
    });
    emitState();
  });

  socket.on("admin:openVoting", ({ pin }, cb) => {
    if (pin !== ADMIN_PIN) return cb?.({ ok: false, error: "PIN incorrecto." });
    if (game.phase !== "mission") return cb?.({ ok: false, error: "No se puede abrir la votación ahora." });
    game.phase = "voting";
    emitState();
    cb?.({ ok: true });
  });

  socket.on("player:vote", ({ voterId, targetId }, cb) => {
    if (game.phase !== "voting") return cb?.({ ok: false, error: "La votación no está abierta." });
    const voter = findPlayer(voterId), target = findPlayer(targetId);
    if (!voter || voter.eliminated || !target || target.eliminated)
      return cb?.({ ok: false, error: "Participante no disponible." });
    if (voterId === targetId) return cb?.({ ok: false, error: "No puedes votarte a ti mismo." });
    if (game.votes[voterId]) return cb?.({ ok: false, error: "Ya registraste tu voto." });
    game.votes[voterId] = targetId;
    emitState();
    cb?.({ ok: true });
  });

  socket.on("admin:finish", ({ pin }, cb) => {
    if (pin !== ADMIN_PIN) return cb?.({ ok: false, error: "PIN incorrecto." });
    if (game.phase !== "voting") return cb?.({ ok: false, error: "La votación no está abierta." });
    const counts = {};
    Object.values(game.votes).forEach(id => counts[id] = (counts[id] || 0) + 1);
    const max = Math.max(0, ...Object.values(counts));
    const leaders = Object.keys(counts).filter(id => counts[id] === max && max > 0);
    if (leaders.length !== 1) {
      return cb?.({ ok: false, error: max === 0 ? "Aún no hay votos." : "Hay empate. Resuelve el empate verbalmente y vuelve a intentar cuando haya una votación definitiva." });
    }
    const eliminated = findPlayer(leaders[0]);
    eliminated.eliminated = true;
    game.eliminatedId = eliminated.id;
    const caught = eliminated.id === game.millionaireId;
    game.phase = "finished";
    game.result = {
      eliminatedName: eliminated.name,
      caught,
      millionaireName: findPlayer(game.millionaireId).name,
      votes: max,
      totalVotes: Object.keys(game.votes).length
    };
    emitState();
    cb?.({ ok: true, result: game.result });
  });

  socket.on("admin:reset", ({ pin }, cb) => {
    if (pin !== ADMIN_PIN) return cb?.({ ok: false, error: "PIN incorrecto." });
    game = freshGame();
    emitState();
    cb?.({ ok: true });
  });
});

server.listen(PORT, () => console.log(`El Secreto Millonario listo en puerto ${PORT}`));
