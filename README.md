# El Secreto Millonario — aplicación web

Aplicación web multijugador para 20 participantes. El servidor asigna al azar un millonario y entrega su rol y sus misiones de forma privada. El organizador controla el registro, inicio, votación, revelación y reinicio.

## Requisitos
- Node.js 18 o superior.
- Un servicio de hosting que permita ejecutar un servidor Node.js (por ejemplo, Render).

## Ejecutar localmente
1. Descomprime el proyecto.
2. Abre una terminal dentro de la carpeta.
3. Ejecuta `npm install`.
4. Ejecuta `ADMIN_PIN=2468 npm start` (en Windows PowerShell: `$env:ADMIN_PIN="2468"; npm start`).
5. Abre `http://localhost:3000`.

Para probar varios celulares, todos deben estar en la misma red y el servidor debe ser accesible desde sus dispositivos. Para jugar desde cualquier lugar, despliega el proyecto en un hosting público.

## Publicar en Render
1. Sube estos archivos a un repositorio de GitHub.
2. En Render crea un **New Web Service** y conecta el repositorio.
3. Build Command: `npm install`
4. Start Command: `npm start`
5. En Environment Variables agrega `ADMIN_PIN` con un PIN privado que solo conozca el organizador.
6. Publica el servicio y comparte la URL con los participantes.

## Flujo de juego
1. El organizador entra al panel con el PIN.
2. Registra exactamente 20 nombres, uno por línea.
3. Pulsa “Guardar los 20 participantes” y luego “Asignar millonario e iniciar”.
4. Comparte la URL. Cada participante abre el enlace en su celular, elige su nombre y pulsa “Descubrir mi secreto”. Cada nombre solo puede consultarse una vez.
5. El millonario recibe dos misiones: conseguir tres abrazos (con consentimiento) y lograr que alguien le invite algo de comer.
6. Tras 30 minutos, el organizador pulsa “Cerrar misiones e iniciar votación”.
7. Cada participante que ya consultó su tarjeta vota una sola vez por otra persona.
8. El organizador pulsa “Cerrar votación y revelar resultado”. La persona con más votos queda eliminada. Si era el millonario, fue descubierto; si no, el millonario escapa.
9. En caso de empate en el primer lugar, el sistema no revela el resultado: el organizador debe resolver el empate mediante una segunda votación verbal o desempate y ajustar el flujo (ver nota).

## Importante: limitaciones de esta primera versión
- El estado vive en la memoria del servidor. No reinicies ni redepliegues el servicio durante la partida; al reiniciar se borra el juego.
- El enlace de participante no requiere cuenta. La app impide que un nombre se reclame dos veces y recuerda el rol en ese navegador si se recarga la página, pero no verifica identidad real: los jugadores deben acordar quién toma cada nombre.
- El panel de organizador está protegido por PIN, pero para un evento privado conviene elegir un PIN no trivial y no compartirlo.
- Los votos se almacenan en el servidor y no se muestran públicamente antes del cierre.
- Esta versión requiere conexión a internet entre celulares y el servidor.
- En empate, el organizador puede anunciar una segunda ronda de desempate de forma presencial. La app actual no incluye una segunda papeleta automática; para cerrar, se puede reiniciar la partida o añadir la función antes del evento.

## Reinicio
El botón “Reiniciar partida” borra los datos de la sesión y permite empezar otra partida.
