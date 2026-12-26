# Real Live: prototipo web

Juego en tercera persona sobre el mapa real. Es una web estática: no hay que compilar nada.

- Probar en local: `python3 -m http.server` en esta carpeta y abrir http://localhost:8000
- `index.html`, `style.css`: pantallas. `game.js`: mapa, movimiento, misiones, tienda, chat y voz. `doll.js`: muñeco, armario (prendas, precios, colores y conjuntos) y movimientos y gestos (`GESTURES`). `avatars.js`: coches y objetos 3D. `streets.js`: red de calles y obstáculos (edificios y agua). Se toca un local para entrar y a una persona para abrir su menú. A pie se anda por cualquier espacio abierto; los coches van por la calzada.
- El equilibrio (velocidades, precios, distancias) está al principio de `game.js`.

## Mapa
- Si el navegador llega a OpenFreeMap (gratis, sin clave), se juega en toda España: con GPS o tocando el mapa.
- Si no llega, usa los mapas incluidos en `tiles/`: 5 km de Madrid, Barcelona, València, Sevilla y Bilbao (datos de OpenStreetMap del 20-12-2026).
- El GPS necesita que la web esté en https.

- Los locales (bares, discotecas, restaurantes, tiendas...) salen de OpenStreetMap a través de OpenFreeMap. Los emojis y tipos se cambian en `VENUES`, en `game.js`. Los mapas incluidos no traen locales.

## Jugadores, chat y voz
- `venue.js`: interior 3D de bares, discotecas y restaurantes. El aspecto sale del nombre y la posición del local, así que todos los jugadores ven el mismo. Incluye la carta, el camarero, los asientos y los clientes simulados. Todas las bebidas son sin alcohol porque se puede jugar desde los 16 años.
- `net.js`: los jugadores se comunican a través de dos repetidores públicos MQTT (HiveMQ y EMQX), gratis y sin cuenta. Funciona en cualquier red y nadie ve la IP de los demás. Son servicios pensados para pruebas, sin garantías: para abrirlo al público hace falta un servidor propio.
- Coinciden los jugadores a unos 5 km en el mapa. No se pregunta la edad.
- Chat y voz solo funcionan cuando los dos han aceptado y están a menos de 300 m. Van cifrados de persona a persona (ECDH + AES-GCM). La posición del avatar la puede leer cualquiera que entre en la zona.
- Se puede bloquear a alguien; el bloqueo se guarda en el navegador. No hay moderación ni denuncias.
- `?ir=longitud,latitud` abre el juego en ese punto: es el enlace de invitación.
- Con GPS se empieza a 300-700 m del punto real, siempre con el mismo desvío, y solo se envía la posición del avatar.
- Al publicar cambios, sube el número `?v=` en `index.html` y en los `import` de `game.js` para que nadie se quede con la versión anterior.

## Juegos
- `juegos.js`: botón Juegos y partida de «Yo nunca» (sala con QR, predicción de 30 segundos, trago o nada, resumen, cola de frases del grupo y recuento con títulos). Número de frases por partida, segundos y máximo de jugadores, al principio del archivo.
- `frases.js`: las frases por temática. Se guardan como piezas que se combinan; para añadir más, basta con ampliar las listas. En la red solo viaja el número de cada frase, salvo las que escriben los jugadores.
- Las frases que añade el grupo van a una cola y salen antes que las del juego.
- «Yo nunca» tiene también su propia web, en el repositorio `yo-nunca`, con los mismos `juegos.js`, `frases.js`, `net.js` y `lib/qrcode.js`: los cambios hay que hacerlos en los dos.
- El código del QR (`?g=...`) es también la clave con la que se cifra la partida: solo la lee quien lo tiene. Dirige el móvil de quien la creó y, si se va, otro toma el relevo.
- La temática picante solo sale en grupos con QR. No tiene frases sexuales, porque se juega desde los 16 y no se pregunta la edad.

## Licencias
Mapa © OpenStreetMap contributors (ODbL), esquema © OpenMapTiles (CC BY 4.0), extracto preparado por over-map/velix. Contorno de España: es-atlas (MIT), datos del IGN. MapLibre GL JS (BSD-3-Clause), three.js (MIT), qrcode-generator de Kazuhiko Arase (MIT).
