# Real Live: prototipo web

Juego en tercera persona sobre el mapa real. Es una web estática: no hay que compilar nada.

- Probar en local: `python3 -m http.server` en esta carpeta y abrir http://localhost:8000
- `index.html`, `style.css`: pantallas. `game.js`: mapa, movimiento, misiones, tienda, chat y voz. `avatars.js`: personajes y coches 3D. `city.js`: edificios, árboles y calles 3D.
- El equilibrio (velocidades, precios, distancias) está al principio de `game.js`.

## Mapa
- Si el navegador llega a OpenFreeMap (gratis, sin clave), se juega en toda España: con GPS o tocando el mapa.
- Si no llega, usa los mapas incluidos en `tiles/`: 5 km de Madrid, Barcelona, València, Sevilla y Bilbao (datos de OpenStreetMap del 20-12-2026).
- Contornos, alturas y calles son reales. Fachadas, comercios, coches aparcados, farolas y posición de los árboles se generan por código.
- Si el navegador llega al IGN, el suelo es la foto aérea real (PNOA, © IGN/scne.es, CC BY 4.0).
- El GPS necesita que la web esté en https.

## Jugadores, chat y voz
Usan la sala de los artefactos de Claude (`claude.use("room")`). En una web propia hay que sustituirla en `connect()` por un servicio propio. Sin él, el juego funciona con vecinos simulados.

## Licencias
Mapa © OpenStreetMap contributors (ODbL), esquema © OpenMapTiles (CC BY 4.0), extracto preparado por over-map/velix. Contorno de España: es-atlas (MIT), datos del IGN. MapLibre GL JS (BSD-3-Clause), three.js (MIT).
