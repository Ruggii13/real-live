import { T, person, animate, vehicle, shadow, coinMesh, beacon, SKIN, HAIR, COLORS, TOPS, OVERS, LOWS, SHOES, HATS, EXTRAS, STYLES, FACES, OUTFITS, FULL, LOOK0, GESTURES, cleanLook } from './avatars.js?v=11';
import { Streets, ROADW, nearestTown } from './streets.js?v=11';
import { Net } from './net.js?v=11';
import { Juegos } from './juegos.js?v=11';
import { Venue, itemOf } from './venue.js?v=11';

const $ = i => document.getElementById(i), $$ = q => [...document.querySelectorAll(q)];
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const rnd = seed => () => (seed = Math.imul(seed ^ seed >>> 15, 2246822519) + 0x6d2b79f5 | 0, ((seed ^ seed >>> 14) >>> 0) / 4294967296);
const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), turn = (a, b) => ((b - a + 540) % 360 + 360) % 360 - 180;
const json = u => fetch(u).then(r => { if (!r.ok) throw Error(u); return r.json(); });

// ---------- Ajustes del juego: aquí se cambia el equilibrio ----------
const CFG = { walk: 20, near: 32, hear: 300, coin: 5, coinReach: 11, visitReach: 60, enter: 40, size: 21, zoom: 17.4, car: .28, tilt: 38, speeds: { utilitario: 44, suv: 48, deportivo: 62 } };   // size: alto del avatar en píxeles
const LIVE_TILES = 'https://tiles.openfreemap.org/planet';   // mapa de toda España, gratuito y sin clave
const CARS = [['', 'A pie', 0], ['utilitario', 'Utilitario', 700], ['suv', 'Todoterreno', 1400], ['deportivo', 'Deportivo', 2600]];
// Pestaña: [clave en el aspecto, prendas, clave del color, encuadre de la miniatura]
const SHOP = { Conjuntos: 0, Arriba: ['top', TOPS, 'topC', 'torso'], Chaquetas: ['over', OVERS, 'overC', 'torso'], Abajo: ['low', LOWS, 'lowC', 'piernas'], Calzado: ['shoe', SHOES, 'shoeC', 'pies'], 'Pelo y cara': 0, Cabeza: ['hat', HATS, '', 'cara'], Complementos: ['extra', EXTRAS, '', 'busto'], Vehículos: 0 };
const wear = (name, o) => ({ ...LOOK0, over: '', hat: '', extra: '', ...OUTFITS.find(q => q[0] === name)[2], ...o });

// Avatares para elegir al entrar: 8 hombres y 8 mujeres
const PRESETS = [['De diario', 0, 1, 0, 0, 0], ['Leñador', 2, 0, 2, 0, 0], ['Universitario', 0, 3, 0, 3, 1], ['Chándal de barrio', 0, 1, 1, 8, 1], ['Pijo', 0, 0, 1, 4, 3], ['Rockero', 2, 2, 0, 4, 2], ['Satén burdeos', 0, 4, 0, 5, 3], ['Traje gris', 2, 1, 1, 0, 1],
  ['Top y cargo', 1, 1, 1, 1, 3], ['Marinero', 1, 0, 2, 2, 0], ['Club de tenis', 1, 0, 3, 6, 1], ['Plumas y gorro', 1, 3, 0, 9, 0], ['Cereza y cuero', 1, 2, 0, 7, 3], ['Bombacho cereza', 1, 4, 0, 3, 1], ['Noche esmeralda', 1, 1, 6, 1, 1], ['Entrevista', 1, 2, 1, 2, 2]].map(([n, body, skin, hair, style, face]) => [n, wear(n, { body, skin, hair, style, face })]);

// ---------- Partida guardada en este navegador ----------
const KEY = 'real-live:v1';
let S = { name: '', look: { ...LOOK0 }, owned: [], coins: 150, car: '', riding: false, streak: 0, last: '', day: null, home: null, city: 'madrid', pos: null, radius: 5, pre: -1, blocked: [], off: null };
try { S = { ...S, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch {}
if (S.home?.name === 'Tu ubicación') S.home = S.pos = null;   // versiones anteriores guardaban el punto exacto del GPS
if (!Array.isArray(S.blocked)) S.blocked = [];
if (!Array.isArray(S.owned)) S.owned = [];
if (!S.look?.top) { // partidas anteriores al armario nuevo: se conserva lo comprado
  if (S.pre > 3) S.pre += 4; if (S.owned.includes('shirt:traje')) S.owned.push('top:corbata', 'over:blazer', 'low:vestir'); S.owned = S.owned.filter(k => !/^(shirt|pants):/.test(k));
}
S.look = cleanLook(S.look);
if (S.owned.includes('car:patinete')) { S.owned = S.owned.filter(k => k !== 'car:patinete'); S.coins += 300; }   // el patinete ya no existe: se devuelve lo que costó
if (S.car && !CARS.some(c => c[0] === S.car)) { S.car = ''; S.riding = false; }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };
const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };

const CITIES = await json('tiles/cities.json'), SPAIN = await json('tiles/spain.json');
let live = false, liveUrl = '';
const liveReady = fetch(LIVE_TILES).then(r => r.json()).then(j => { liveUrl = j.tiles[0]; live = true; }).catch(() => {});
const inSpain = (x, y) => SPAIN.some(p => { let k = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) k = !k; return k; });

// ---------- Coordenadas: metros desde el punto de inicio ----------
const MC = c => maplibregl.MercatorCoordinate.fromLngLat(c, 0);
let H, unit;
const setHome = (lng, lat) => { H = MC([lng, lat]); H.lng = lng; H.lat = lat; unit = H.meterInMercatorCoordinateUnits(); };
const toM = (lng, lat) => { const m = MC([lng, lat]); return [(m.x - H.x) / unit, (H.y - m.y) / unit]; };
const toLL = (x, y) => new maplibregl.MercatorCoordinate(H.x + x * unit, H.y - y * unit, 0).toLngLat();

// ---------- Mapa ----------
const unzip = async s => new Response(new Blob([Uint8Array.from(atob(s), c => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
const over = {}, cols = {};
maplibregl.addProtocol('pack', async ({ url }) => {
  const [city, z, x, y] = url.slice(7).split('/'), c = CITIES[city];
  if (+z < 14) { const o = await (over[city] ||= json(`tiles/${city}/overview.json`)); return { data: o[`${z}/${x}/${y}`] ? await unzip(o[`${z}/${x}/${y}`]) : new ArrayBuffer(0) }; }
  if (!c.tiles.includes(`${x}-${y}`)) return { data: new ArrayBuffer(0) };
  return { data: await unzip((await (cols[city + x] ||= json(`tiles/${city}/x${x}.json`)))[y]) };   // una columna de teselas por archivo
});
const getTile = async (x, y) => home.pack ? (CITIES[home.pack].tiles.includes(`${x}-${y}`) ? unzip((await (cols[home.pack + x] ||= json(`tiles/${home.pack}/x${x}.json`)))[y]) : new ArrayBuffer(0)) : (await liveReady, fetch(liveUrl.replace('{z}', 14).replace('{x}', x).replace('{y}', y)).then(r => r.ok ? r.arrayBuffer() : new ArrayBuffer(0)));
const packed = c => ({ type: 'vector', tiles: [`pack://${c}/{z}/{x}/{y}`], minzoom: 11, maxzoom: 14 });
const L = (id, type, sl, paint, x = {}) => ({ id, type, source: 'omt', 'source-layer': sl, paint, ...x });
const surf = ['!=', ['get', 'brunnel'], 'tunnel'], cls = (...a) => ['match', ['get', 'class'], a, true, false], ln = { 'line-cap': 'round', 'line-join': 'round' };
// Colores del mapa de Focus: OpenStreetMap en oscuro
const style = () => {
  const w = (k = 0) => ['interpolate', ['exponential', 1.6], ['zoom'], 11, ['match', ['get', 'class'], ['motorway', 'trunk'], 2.2 + k, ['primary'], 1.6 + k, .5], 15, ['match', ['get', 'class'], ['motorway', 'trunk', 'primary'], 8 + k, ['secondary', 'tertiary'], 6.5 + k, ['minor'], 4.5 + k, 2.4 + k], 17.5, ['match', ['get', 'class'], ['motorway', 'trunk', 'primary'], 23 + k, ['secondary', 'tertiary'], 19 + k, ['minor'], 14 + k, 7 + k], 20, ['match', ['get', 'class'], ['motorway', 'trunk', 'primary'], 62 + k, ['secondary', 'tertiary'], 50 + k, ['minor'], 38 + k, 18 + k]];
  const all = ['all', surf, cls(...Object.keys(ROADW).filter(k => k !== 'path'))], txt = (c, x = {}) => ({ 'text-color': c, 'text-halo-color': '#0d0f12', 'text-halo-width': 1.6, ...x }), font = { 'text-font': ['Hanken Grotesk'] };
  return {
    version: 8, sky: { 'sky-color': '#0a1c33', 'horizon-color': '#2b4a6b', 'fog-color': '#1f2023', 'sky-horizon-blend': .6, 'horizon-fog-blend': .6, 'fog-ground-blend': .85, 'atmosphere-blend': 0 }, sources: { omt: home.pack ? packed(home.pack) : { type: 'vector', url: LIVE_TILES }, zone: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } }, poi: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } } },
    layers: [
      { id: 'bg', type: 'background', paint: { 'background-color': '#1f2023' } },
      L('use', 'fill', 'landuse', { 'fill-color': ['match', ['get', 'class'], ['school', 'university', 'college', 'hospital'], '#26272a', ['pitch', 'track', 'stadium', 'playground'], '#1d3a30', ['cemetery'], '#232d25', '#1f2023'] }),
      L('green', 'fill', 'landcover', { 'fill-color': ['match', ['get', 'class'], ['wood'], '#2a3d27', ['grass', 'farmland'], '#1f331d', ['sand'], '#2c281b', '#232b20'] }),
      L('water', 'fill', 'water', { 'fill-color': '#1f3f50' }),
      L('river', 'line', 'waterway', { 'line-color': '#1f3f50', 'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 11, 1, 18, 9] }),
      L('build', 'fill', 'building', { 'fill-color': '#383531', 'fill-outline-color': '#57504a' }, { minzoom: 14 }),
      L('path', 'line', 'transportation', { 'line-color': '#8d5f54', 'line-width': ['interpolate', ['linear'], ['zoom'], 14, .6, 17.5, 1.8, 20, 4], 'line-dasharray': [2.5, 1.6] }, { minzoom: 14, filter: ['all', surf, cls('path')] }),
      L('case', 'line', 'transportation', { 'line-color': '#66625c', 'line-width': w(2.4) }, { layout: ln, filter: all, minzoom: 13 }),
      L('road', 'line', 'transportation', { 'line-color': ['match', ['get', 'class'], ['motorway', 'trunk'], '#754c51', ['primary'], '#4d3823', ['secondary'], '#2b3423', '#0f1012'], 'line-width': w() }, { layout: ln, filter: all }),
      L('rail', 'line', 'transportation', { 'line-color': '#818181', 'line-width': 1.6, 'line-dasharray': [5, 3] }, { filter: ['all', surf, cls('rail')] }),
      { id: 'mask', type: 'fill', source: 'zone', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': '#0a2540', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 7, .2, 12, .72] } },
      { id: 'ring', type: 'line', source: 'zone', filter: ['==', ['geometry-type'], 'LineString'], paint: { 'line-color': '#8fd3ff', 'line-width': 3 } },
      ...(home.pack ? [{ id: 'dots', type: 'circle', source: 'poi', minzoom: 14.5, paint: { 'circle-radius': 5, 'circle-color': '#9aa3ad', 'circle-stroke-color': '#0a2540', 'circle-stroke-width': 1.2, 'circle-pitch-alignment': 'viewport' } }] : []),
      L('names', 'symbol', 'transportation_name', txt('#d5d5d5'), { minzoom: 14.5, layout: { ...font, 'symbol-placement': 'line', 'text-field': ['get', 'name'], 'text-size': ['interpolate', ['linear'], ['zoom'], 15, 11, 19, 15], 'text-pitch-alignment': 'map', 'symbol-spacing': 320 } }),
      ...(home.pack ? [{ id: 'pois', type: 'symbol', source: 'poi', minzoom: 16.5, layout: { ...font, 'text-field': ['get', 'n'], 'text-size': 12.5, 'text-anchor': 'top', 'text-offset': [0, .7], 'text-max-width': 9, 'text-optional': true }, paint: txt('#9fc0dc') }] : [venueLayer]),
      L('places', 'symbol', 'place', txt('#f3f7fb'), { maxzoom: 15.5, filter: cls('country', 'city', 'suburb', 'quarter', 'town', 'village', 'neighbourhood'), layout: { ...font, 'text-field': ['coalesce', ['get', 'name:es'], ['get', 'name']], 'text-size': 14, 'symbol-sort-key': ['coalesce', ['get', 'rank'], 99] } })
    ]
  };
};
// ---------- Locales y comercios: un emoji por tipo ----------
const NIGHT = '#ff5c8a', FOOD = '#ffb545', SHOPC = '#6fb7ff', CARE = '#5fd39a', FUN = '#c39bff';
const VENUES = [   // [emoji, color, prioridad, tipos de OpenStreetMap]
  ['🪩', NIGHT, 0, 'nightclub'], ['🍺', NIGHT, 1, 'pub biergarten'], ['🍸', NIGHT, 1, 'bar'], ['🍽️', FOOD, 1, 'restaurant food_court'], ['🍔', FOOD, 2, 'fast_food'], ['☕', FOOD, 2, 'cafe coffee'], ['🍦', FOOD, 2, 'ice_cream'], ['🥐', FOOD, 3, 'bakery confectionery pastry chocolate'],
  ['🎬', FUN, 1, 'cinema'], ['🎭', FUN, 1, 'theatre'], ['🏛️', FUN, 1, 'museum monument'], ['🏰', FUN, 1, 'castle'], ['🎨', FUN, 3, 'gallery art arts_centre'], ['🏟️', FUN, 1, 'stadium'], ['📸', FUN, 2, 'attraction viewpoint'], ['🎡', FUN, 1, 'theme_park amusement_arcade'], ['🦁', FUN, 1, 'zoo aquarium'], ['🧩', FUN, 2, 'escape_game'], ['🏋️', FUN, 3, 'sports_centre fitness_centre'], ['🛝', FUN, 4, 'playground'],
  ['🛒', SHOPC, 2, 'supermarket convenience grocery'], ['🏬', SHOPC, 1, 'mall department_store'], ['🧺', SHOPC, 2, 'marketplace'], ['🍎', SHOPC, 4, 'greengrocer deli'], ['🥩', SHOPC, 4, 'butcher'], ['🐟', SHOPC, 4, 'seafood'], ['🍷', SHOPC, 4, 'alcohol wine beverages'], ['👕', SHOPC, 3, 'clothes'], ['👟', SHOPC, 4, 'shoes'], ['👜', SHOPC, 4, 'bag accessories'], ['💍', SHOPC, 4, 'jewelry watches'], ['🎁', SHOPC, 5, 'gift'], ['📚', SHOPC, 4, 'books stationery library'], ['💐', SHOPC, 4, 'florist'], ['📱', SHOPC, 4, 'mobile_phone electronics computer'], ['🛋️', SHOPC, 5, 'furniture interior_decoration bed'], ['🔧', SHOPC, 5, 'hardware doityourself paint car_repair'], ['🧸', SHOPC, 5, 'toys'], ['⚽', SHOPC, 5, 'sports outdoor'], ['🚲', SHOPC, 5, 'bicycle'], ['📰', SHOPC, 5, 'kiosk newsagent tobacco'], ['🎸', SHOPC, 5, 'music musical_instrument'], ['🐾', SHOPC, 5, 'pet veterinary'],
  ['💈', CARE, 4, 'hairdresser'], ['💅', CARE, 5, 'beauty cosmetics perfumery massage'], ['👓', CARE, 5, 'optician'], ['💊', CARE, 3, 'pharmacy'], ['🏥', CARE, 1, 'hospital clinic'], ['🦷', CARE, 5, 'dentist'], ['🏦', CARE, 4, 'bank'], ['🏨', CARE, 2, 'hotel hostel guest_house'], ['⛽', CARE, 3, 'fuel'], ['🚇', CARE, 1, 'subway'], ['🚓', CARE, 3, 'police'], ['📮', CARE, 4, 'post_office'], ['🏫', CARE, 5, 'school university college'], ['⛪', CARE, 3, 'christian'], ['🧼', CARE, 5, 'laundry dry_cleaning']
].map(([e, c, k, t]) => [e, c, k, t.split(' ')]);
const kindOf = ['coalesce', ['get', 'subclass'], ['get', 'class']], byKind = (f, other) => ['match', kindOf, ...VENUES.flatMap(v => [v[3], f(v)]), other];
const venueLayer = { id: 'venues', type: 'symbol', source: 'omt', 'source-layer': 'poi', minzoom: 15, filter: ['step', ['zoom'], byKind(v => v[2] < 3, false), 16, byKind(v => v[2] < 5, false), 18, byKind(() => true, false)], layout: {
  'icon-image': byKind(v => 'venue:' + v[0], ''), 'icon-size': ['interpolate', ['linear'], ['zoom'], 15, .62, 17.4, .9, 20, 1.25], 'icon-padding': 7, 'symbol-sort-key': ['+', ['*', 1000, byKind(v => v[2], 9)], ['coalesce', ['get', 'rank'], 99]],
  'text-font': ['Hanken Grotesk'], 'text-field': ['step', ['zoom'], '', 16.8, ['coalesce', ['get', 'name:es'], ['get', 'name'], '']], 'text-size': 12, 'text-anchor': 'top', 'text-offset': [0, 1.15], 'text-max-width': 9, 'text-optional': true }, paint: { 'text-color': byKind(v => v[1], '#fff'), 'text-halo-color': '#0d0f12', 'text-halo-width': 1.6 } };
function venueIcon(id) { // chapa redonda con el emoji del propio dispositivo
  const e = id.slice(6), v = VENUES.find(v => v[0] === e); if (!v || map.hasImage(id)) return; const c = document.createElement('canvas'); c.width = c.height = 68; const g = c.getContext('2d', { willReadFrequently: true });
  g.beginPath(); g.arc(34, 34, 30, 0, 7); g.fillStyle = '#0c2a4a'; g.fill(); g.lineWidth = 4; g.strokeStyle = v[1]; g.stroke(); g.font = '34px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = '#fff';
  const m = g.measureText(e); g.fillText(e, 34 + (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2, 34 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2); map.addImage(id, g.getImageData(0, 0, 68, 68), { pixelRatio: 2 });
}
const showPois = () => map.getSource('poi')?.setData({ type: 'FeatureCollection', features: pois.filter(p => p[0].length < 40).map(p => ({ type: 'Feature', properties: { n: p[0] }, geometry: { type: 'Point', coordinates: [p[2], p[3]] } })) });

let home = S.home || { ...CITIES[S.city], pack: S.city };
if (!CITIES[S.city]) S.city = 'madrid';
setHome(home.lng, home.lat);
const map = new maplibregl.Map({ container: 'map', style: style(), center: [home.lng, home.lat], zoom: CFG.zoom, pitch: CFG.tilt, minZoom: 1, maxZoom: 24, maxPitch: 86, centerClampedToGround: false, interactive: false, attributionControl: false, pixelRatio: Math.min(devicePixelRatio, 2), canvasContextAttributes: { antialias: true }, fadeDuration: 150, localIdeographFontFamily: '"Hanken Grotesk",sans-serif' });

// ---------- Mundo 3D ----------
const scene = new T.Scene(), world = new T.Group(); world.rotation.x = Math.PI / 2; scene.add(world);
scene.add(new T.HemisphereLight('#ffffff', '#9fb4c8', 2.6));
const sun = new T.DirectionalLight('#fff4dd', 2.4); sun.position.set(-40, -60, 90); scene.add(sun);
const streets = new Streets(getTile, toM);
const cam = new T.Camera(); let gl3;
let SCALE = 8;   // se recalcula para que el avatar mida siempre lo mismo en pantalla
const P = { x: 0, y: 0, h: 0, v: 0, emote: '', until: 0 };
let viewM = null;
class Actor {
  constructor(name, look, kind) { Object.assign(this, { name, kind, x: 0, y: 0, h: 0, v: 0, emote: '', until: 0, car: '' }); this.g = new T.Group(); world.add(this.g); this.tag = el('div', 'tag ' + kind); this.said = el('em'); this.said.hidden = true; this.lab = el('span'); this.tag.append(this.said, this.lab); $('tags').append(this.tag); this.dress(look, ''); this.label(); }
  label() { const q = this.l && !inside && streets.venues.get(this.l); this.lab.textContent = this.name + (this.kind === 'bot' ? ' · simulado' : q ? ' · en ' + q.name : ''); }
  dress(look, car) {
    this.key = JSON.stringify(look) + car; this.look = look; this.car = car; this.g.clear();
    this.p = person(look); this.g.add(shadow(car ? 1.7 : .5), this.p); this.c = vehicle(car);
    if (this.c) { this.g.add(this.c); const u = this.c.userData; this.p.visible = u.open; this.p.position.y = u.seat; this.big = !u.open; } else this.big = false;
  }
  say(t, s = 6.5) { this.said.textContent = t; this.said.hidden = false; clearTimeout(this.st); this.st = setTimeout(() => this.said.hidden = true, s * 1000); }
  tick(dt, ox, oy) {
    const far = Math.hypot(this.x - ox, this.y - oy) > 900; this.g.visible = !far;
    this.g.position.set(this.x - ox, 0, -(this.y - oy)); this.g.rotation.y = Math.PI - this.h * Math.PI / 180;
    if (this !== me && mode === 'play' && view.z < 14.5) this.g.visible = false;   // desde muy lejos solo se ve tu avatar
    if (this.l) this.g.visible = false;   // está dentro de un local
    if (far) return; this.g.scale.setScalar(SCALE * (this.big ? CFG.car : this.c ? .92 : 1));
    if (this.emote && performance.now() > this.until) this.emote = '';
    animate(this.p, dt, this.c ? 0 : this.v / 4, this.emote || (this.phone && !this.c ? 'movil' : ''), this.c?.userData.open);
    if (this.c) for (const w of this.c.userData.wheels) w.rotation.x += this.v * dt * .4;
  }
  place(ox, oy, show) {
    if (this.kind === 'bot' && view.z < 14.5) show = false;
    const d = Math.hypot(this.x - ox, this.y - oy), q = show && (this.kind !== 'bot' || d < 95) && proj(this.x - ox, this.y - oy, SCALE * (this.big ? .72 : 1.9));
    this.tag.hidden = !q; if (q) { this.tag.style.transform = `translate(${q[0]}px,${q[1]}px) translate(-50%,-100%)`; this.tag.style.zIndex = 500 - (d | 0); }
  }
  remove() { world.remove(this.g); this.tag.remove(); }
}
const v4 = new T.Vector4();
const proj = (x, y, z) => { if (!viewM) return null; v4.set(x, y, z, 1).applyMatrix4(viewM); if (v4.w <= 0) return null; const c = map.getContainer(), sx = (v4.x / v4.w + 1) / 2 * c.clientWidth, sy = (1 - v4.y / v4.w) / 2 * c.clientHeight; return sx < -90 || sx > c.clientWidth + 90 || sy < -60 || sy > c.clientHeight + 90 ? null : [sx, sy]; };

const me = new Actor(S.name || 'Tú', S.look, 'me');
const COINS = 160, coinI = coinMesh(COINS); world.add(coinI);
const beam = beacon(); beam.visible = false; world.add(beam);
const goal = el('div', 'tag goal'), goalT = el('span'); goal.append(goalT); goal.hidden = true; $('tags').append(goal);
const m4 = new T.Matrix4(), ml = new T.Matrix4();
const layer3d = {
  id: 'actors', type: 'custom', renderingMode: '3d',
  onAdd(_, gl) { gl3 = new T.WebGLRenderer({ canvas: map.getCanvas(), context: gl, antialias: true }); gl3.autoClear = false; },
  render(gl, a) {
    m4.fromArray(a.defaultProjectionData.mainMatrix);
    ml.makeTranslation(H.x + P.x * unit, H.y - P.y * unit, 0).scale(new T.Vector3(unit, -unit, unit));
    viewM = m4.multiply(ml).clone();
    v4.set(0, 0, 1, 0).applyMatrix4(ml.copy(viewM).invert());   // sitio real de la cámara, para que los brillos de la ropa salgan bien
    if (v4.w) cam.position.set(v4.x / v4.w, v4.y / v4.w, v4.z / v4.w); cam.updateMatrixWorld(); cam.projectionMatrix.copy(viewM).multiply(ml.makeTranslation(cam.position.x, cam.position.y, cam.position.z));
    if (mode === 'over') return;
    gl3.resetState(); gl3.render(scene, cam);
  }
};
map.on('styleimagemissing', e => { if (e.id.startsWith('venue:')) venueIcon(e.id); });
map.on('style.load', () => { if (!map.getLayer('actors')) map.addLayer(layer3d); zone(); showPois(); });
function zone() {
  const c = [], R = S.radius * 1000; for (let i = 0; i <= 96; i++) { const a = i / 96 * 6.28319, q = toLL(Math.cos(a) * R, Math.sin(a) * R); c.push([q.lng, q.lat]); }
  const o = [[-180, -85], [180, -85], [180, 85], [-180, 85], [-180, -85]];
  map.getSource('zone')?.setData({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [o, c] } }, { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: c } }] });
}

// ---------- Calles cercanas: monedas y paseos ----------
let lines = [], coins = [], gridAt = null, gridT = 0;
function readStreets() {
  const all = streets.lines; if (!all.length) return; lines = []; const spots = new Map(), day = today();
  if (!gridAt) { const q = streets.snap(P.x, P.y); if (q && !streets.free) { P.x = N.x = q.x; P.y = N.y = q.y; streets.edge = q.e; streets.stop(); } }   // siempre se empieza en una calle
  for (const l of all) {
    const p = l.p; if (!/^(minor|tertiary|secondary|service|path)$/.test(l.cl) || !p.some(q => Math.hypot(q[0] - P.x, q[1] - P.y) < 750)) continue;
    let len = 0, next = 30; for (let i = 1; i < p.length; i++) {
      const dx = p[i][0] - p[i - 1][0], dy = p[i][1] - p[i - 1][1], s = Math.hypot(dx, dy);
      while (len + s > next) { const k = (next - len) / s, x = p[i - 1][0] + dx * k, y = p[i - 1][1] + dy * k; next += 60; const id = `${Math.round(x / 30)},${Math.round(y / 30)}`; if (!spots.has(id) && hash(id + day) % 100 < 45) spots.set(id, [x, y, id]); }
      len += s;
    }
    if (len > 60) lines.push(l);
  }
  if (!lines.length) return;
  coins = [...spots.values()].filter(c => !S.day.got.includes(c[2]) && Math.hypot(c[0] - P.x, c[1] - P.y) > 14); gridAt = [P.x, P.y];
}
const at = (l, d) => { for (let i = 1; i < l.p.length; i++) { const dx = l.p[i][0] - l.p[i - 1][0], dy = l.p[i][1] - l.p[i - 1][1], s = Math.hypot(dx, dy); if (d <= s || i === l.p.length - 1) { const k = s ? clamp(d / s, 0, 1) : 0; return [l.p[i - 1][0] + dx * k, l.p[i - 1][1] + dy * k, Math.atan2(dx, dy) * 57.2958]; } d -= s; } };
// ---------- Vecinos simulados ----------
const BOTS = [['Lucía', 'Cereza y cuero', 1, 0, 2, 1], ['Iker', 'Universitario', 0, 1, 0, 0], ['Amina', 'Bombacho cereza', 1, 3, 0, 3], ['Pau', 'Leñador', 2, 0, 1, 0], ['Carmen', 'Club de tenis', 1, 2, 0, 6], ['Yago', 'Traje gris', 0, 1, 1, 4], ['Noa', 'De monte por la ciudad', 1, 4, 0, 9], ['Leo', 'Chándal de barrio', 0, 2, 3, 8]];
let bots = [];
const makeBots = () => { bots = BOTS.map(([n, fit, body, skin, hair, style], i) => { const b = new Actor(n, wear(fit, { body, skin, hair, style, face: i % 4 }), 'bot'); b.id = 'bot-' + n; b.sp = 7 + i % 3 * 2; b.x = b.y = 1e6; return b; }); };
function botTick(b, dt, i) {
  const d = Math.hypot(b.x - P.x, b.y - P.y);
  if (d > 650 && lines.length) { const near = i < 4 ? 170 : 420, ok = lines.filter(l => { const e = Math.hypot(l.p[0][0] - P.x, l.p[0][1] - P.y); return e < near && e > 30; }), pool = ok.length ? ok : lines; b.l = pool[Math.random() * pool.length | 0]; b.d = Math.random() * b.l.len; b.dir = Math.random() < .5 ? 1 : -1; }
  if (!b.l) return;
  if (b === talk && open === 'chat' && d < CFG.near * 1.6) { b.v = 0; b.h = Math.atan2(P.x - b.x, P.y - b.y) * 57.2958; return; }
  if (b.emote) { b.v = 0; return; }
  b.v = b.sp; b.d += b.sp * b.dir * dt; if (b.d < 0 || b.d > b.l.len) { b.dir *= -1; b.d = clamp(b.d, 0, b.l.len); }
  const q = at(b.l, b.d), h = q[2] + (b.dir < 0 ? 180 : 0), side = b.l.cl === 'path' ? 0 : 2.5; b.x = q[0] + Math.cos(h / 57.2958) * side; b.y = q[1] - Math.sin(h / 57.2958) * side; b.h += turn(b.h, h) * Math.min(1, dt * 7);
}
function botAnswer(b, t) {
  const s = t.toLowerCase(), m = S.day.list.find(q => !q.done);
  const pick = (...a) => a[Math.random() * a.length | 0];
  if (/hola|buenas|hey|qué tal|que tal/.test(s)) return pick(`¡Hola, ${S.name}! ¿Dando una vuelta por ${home.name}?`, `¡Buenas, ${S.name}! Hoy hay muchas monedas por aquí.`);
  if (/misi|hacer|ayuda/.test(s)) return m ? `Te queda "${m.t}". Sigue la flecha de arriba si es un lugar.` : 'Ya has terminado las misiones de hoy. Vuelve mañana y no pierdas la racha.';
  if (/coche|moto|tienda|ropa/.test(s)) return 'En la tienda tienes ropa y coches. El utilitario cuesta 700 monedas.';
  if (/moned|dinero/.test(s)) return 'Las monedas están en las calles. Pasa por encima y son tuyas.';
  if (/bail/.test(s)) { b.emote = 'dance'; b.until = performance.now() + 4000; return '¡Venga, a bailar!'; }
  if (/adi|luego|chao/.test(s)) return pick('¡Hasta luego!', 'Nos vemos por el barrio.');
  if (/bot|real|persona|simulad/.test(s)) return 'Soy un vecino simulado. Si otra persona abre el juego en esta ciudad, la verás andando por aquí.';
  return pick('Cuéntame más.', 'Yo suelo pasear por esta calle.', `Me gusta ${home.name}, siempre hay algo que ver.`, '¿Has mirado tus misiones de hoy?');
}

// ---------- Otros jugadores conectados ----------
let net = null, peers = new Map(), netT = 0, zoneT = 0; const friends = new Map();   // friends: id -> 'pedido', 'recibido' o 'si'
const str = (v, n) => typeof v === 'string' ? v.slice(0, n) : '', num = v => Number.isFinite(v) ? v : 0;
const placeId = () => home.pack || home.cid || `z-${Math.round(home.lng * 10) + 2000}-${Math.round(home.lat * 10)}`;
function connect() {
  const old = net; if (old) { for (const a of peers.values()) a.remove(); peers.clear(); friends.clear(); zoneT = 0; return netText(); }
  const known = id => peers.get(id), slow = (a, k, ms) => { const t = performance.now(); if (t - (a[k] || -1e9) < ms) return true; a[k] = t; };   // freno contra abusos
  net = new Net('todos', {
    state(id, d) {
      if (!Number.isFinite(d.lng) || !Number.isFinite(d.lat) || Math.abs(d.lat) > 85) return;
      let a = known(id); if (!a && peers.size >= 60) return; const look = cleanLook(d.look), car = CARS.some(c => c[0] === d.car) ? d.car : '', [x, y] = toM(d.lng, d.lat);
      if (!a) { a = new Actor('Jugador', look, 'peer'); a.id = id; a.x = x; a.y = y; peers.set(id, a); toast(`${str(d.n, 16) || 'Alguien'} está en tu zona`); netText(); }
      a.seen = a.at = performance.now(); a.tx = x; a.ty = y; a.th = num(d.h); a.v = clamp(num(d.v), 0, 70); const n = str(d.n, 16) || 'Jugador'; a.name = n;
      if (d.e && d.et !== a.et) { a.et = d.et; a.emote = typeof d.e === 'string' && Object.hasOwn(GESTURES, d.e) ? d.e : ''; const G = GESTURES[a.emote]; a.until = performance.now() + (G ? G[3] * 1000 : 0); inside?.v.emote(id, a.emote, G?.[3]);
        if (G && dist(a) < 120) { if (G[4]) a.say(G[4], G[3]); sfx(a.emote, dist(a)); if (d.g === net.id && !slow(a, 'gesT', 6000)) toast(`${a.name} te dedica: ${G[0]} ${G[1]}`); } }
      a.phone = !!d.m; const j = Array.isArray(d.j) && /^[\w-]{22}$/.test(d.j[0]) ? [d.j[0], clamp(num(d.j[1]) | 0, 1, 20)] : null; if (j && !a.j && dist(a) < 60 && !slow(a, 'jT', 30000)) toast(`${n} ha abierto una partida de Yo nunca. Entra en Juegos para unirte.`); if (!!j !== !!a.j || j?.[1] !== a.j?.[1]) { a.j = j; juegos.pinta(); } a.j = j;
      a.l = str(d.l, 12); a.s = clamp(num(d.s) | 0, 0, 99); const o = str(d.o, 12) + num(d.on); if (o !== a.ok) { a.ok = o; a.o = itemOf(str(d.o, 12)) || null; a.fresh = true; } if (a.l !== a.was || n !== a.shown) { a.was = a.l; a.shown = n; a.label(); }
      if (a.key !== JSON.stringify(look) + car) a.dress(look, car);
    },
    bye(id) { const a = known(id); if (!a) return; a.remove(); peers.delete(id); if (friends.get(id) !== 'si') friends.delete(id); if (talk === a) { logMsg('', `${a.name} se ha ido.`, 'sys'); talk = null; chatUi(); } askUi(); netText(); },
    talk(id, d) { // pedir y aceptar conversación: sin aceptación de los dos no pasan ni mensajes ni voz
      const a = known(id), f = friends.get(id); if (!a) return;
      if (d.k === 'block') { net.hidden.add(id); friends.delete(id); if (talk === a) { talk = null; show(''); } a.remove(); peers.delete(id); askUi(); return netText(); }
      if (d.k === 'ask') { if (f === 'si' || f === 'pedido') { friends.set(id, 'si'); net.to(id, 'h', { k: 'yes' }); if (f !== 'si') agreed(a); } else if (f !== 'recibido' && !slow(a, 'askT', 15000)) { friends.set(id, 'recibido'); askUi(); } }
      if (d.k === 'yes' && f === 'pedido') { friends.set(id, 'si'); agreed(a); }
      if (d.k === 'no' && f) { friends.delete(id); if (f === 'pedido') toast(`${a.name} ahora no puede hablar`); else if (f === 'si') toast(`La conversación con ${a.name} ha terminado`); askUi(); chatUi(); }
    },
    chat(id, d) { const a = known(id); if (!a || slow(a, 'chatT', 250)) return; if (friends.get(id) !== 'si') return net.to(id, 'h', { k: 'no' }); const t = str(d.t, 140); if (!t || dist(a) > CFG.hear) return; a.say(t); logMsg(a.name, t); if (open !== 'chat') toast(`${a.name}: ${t}`); },
    voice(id, d) { const a = known(id); if (a && friends.get(id) === 'si') hear(a, str(d.a, 4000)); },
    status: () => netText()
  });
  net.blocked = new Set(S.blocked); netText();
}
function agreed(a) { toast(`Ya puedes hablar con ${a.name}`); logMsg('', `${a.name} y tú ya podéis hablar.`, 'sys'); progress('greet', 1, a.id); askUi(); chatUi(); }
function ask(a) { const f = friends.get(a.id); if (f === 'recibido') { friends.set(a.id, 'si'); net?.to(a.id, 'h', { k: 'yes' }); return agreed(a); } if (f === 'si') return; friends.set(a.id, 'pedido'); net?.to(a.id, 'h', { k: 'ask' }); chatUi(); }
function refuse(a) { friends.delete(a.id); net?.to(a.id, 'h', { k: 'no' }); askUi(); chatUi(); }
function block(a) { friends.delete(a.id); net?.to(a.id, 'h', { k: 'block' }); S.blocked = [...new Set([...S.blocked, a.id])].slice(-500); save(); net?.blocked.add(a.id); a.remove(); peers.delete(a.id); if (talk === a) { talk = null; show(''); } askUi(); netText(); toast(`Has bloqueado a ${a.name}. Ya no os veis ni podéis hablar.`); select(null); }
function askUi() { const a = [...peers.values()].find(q => friends.get(q.id) === 'recibido'); $('ask').hidden = !a; if (!a) return; $('asktxt').textContent = `${a.name} quiere hablar contigo`; $('askyes').onclick = () => { ask(a); if (open !== 'chat') chat(a); }; $('askno').onclick = () => refuse(a); $('askblock').onclick = () => block(a); }
const mates = () => [...peers.values()].filter(a => friends.get(a.id) === 'si' && dist(a) < CFG.hear);
const dist = a => inside && a.l === inside.q.key ? 8 : Math.hypot(a.x - P.x, a.y - P.y);
function netText() {
  const n = peers.size; $('who').hidden = !net; $('whon').textContent = n; $('who').title = n === 1 ? '1 jugador real en tu zona' : `${n} jugadores reales en tu zona`; $('who').classList.toggle('some', n > 0);
  $('online').textContent = !net ? 'Sin conexión con otros jugadores ahora mismo.' : !net.up ? 'Conectando con los demás jugadores…' : n ? (n === 1 ? 'Hay 1 jugador real en tu zona.' : `Hay ${n} jugadores reales en tu zona.`) : 'Conectado. Ahora mismo no hay más jugadores reales en tu zona. En cuanto entre alguien, aparecerá solo.';
  $('unblock').hidden = !S.blocked.length; $('unblock').textContent = `Desbloquear a todos (${S.blocked.length})`; if (open === 'people') drawPeople();
}
function drawPeople() {
  $('pnone').textContent = !net?.up ? 'Conectando con los demás jugadores…' : (peers.size ? '' : 'Ahora mismo no hay nadie más a unos 5 km. ') + 'Para encontrarte con alguien, mándale tu enlace.';
  $('plist').replaceChildren(...[...peers.values()].sort((a, b) => dist(a) - dist(b)).map(a => { const d = el('div', 'mis'), l = el('div'), b = el('button', '', friends.get(a.id) === 'si' ? 'Abrir chat' : 'Hablar'); l.append(el('b', '', a.name), document.createElement('br'), el('small', '', 'A ' + metres(dist(a)))); b.type = 'button'; b.onclick = () => chat(a); d.append(l, b); return d; }));
}
function netTick(now) {
  if (now - zoneT > 3000) { zoneT = now; const q = toLL(P.x, P.y); net.move(q.lng, q.lat); if (open === 'people') drawPeople(); }
  for (const a of [...peers.values()]) if (now - a.seen > 9000) { a.remove(); peers.delete(a.id); if (talk === a) { talk = null; chatUi(); } askUi(); netText(); }   // pestaña en segundo plano o sin cobertura
  const close = [...peers.values()].some(a => dist(a) < 1200), act = P.v > .3 || !!P.emote; if (now - netT > (close && (act || wasAct) ? 200 : 2000)) { netT = now; wasAct = act; sendState(); }
}
let wasAct = false;
setInterval(() => { if (document.hidden && net && mode !== 'start') { P.v = 0; netTick(performance.now()); } }, 2000);   // con la ventana tapada sigues apareciendo
addEventListener('pagehide', () => net?.cast({ x: 1 }));
const placeLink = () => { const q = toLL(P.x, P.y); return `${location.origin}${location.pathname}?ir=${q.lng.toFixed(3)},${q.lat.toFixed(3)}`; };
$('invite').onclick = async () => { const url = placeLink(); try { if (navigator.share && matchMedia('(pointer:coarse)').matches) return await navigator.share({ title: 'Real Live', text: 'Te espero en Real Live', url }); await navigator.clipboard.writeText(url); toast('Enlace copiado. Quien lo abra aparecerá a tu lado.'); } catch (e) { if (e?.name !== 'AbortError') prompt('Copia este enlace:', url); } };
function sendState() { const q = toLL(P.x, P.y); net.cast({ n: S.name, lng: +q.lng.toFixed(6), lat: +q.lat.toFixed(6), h: Math.round(P.h), v: +P.v.toFixed(1), look: S.look, car: S.riding ? S.car : '', e: P.emote, et: P.until | 0, ...(P.emote && P.to ? { g: P.to } : {}), ...(me.phone ? { m: 1 } : {}), ...(juegos.abierta() ? { j: juegos.abierta() } : {}), ...(inside ? { l: inside.q.key, s: inside.me.seat, o: inside.o, on: inside.on } : {}) }); }

// ---------- Voz de proximidad: pulsar y mantener ----------
let ac, mic, micOn = false, talking = false, out = [];
const mu = x => { const s = x < 0 ? 128 : 0; x = Math.min(1, Math.abs(x)); return ~(s | Math.min(127, Math.log1p(255 * x) / Math.log(256) * 127)) & 255; };
const unmu = b => { b = ~b & 255; const s = b & 128 ? -1 : 1; return s * (Math.pow(256, (b & 127) / 127) - 1) / 255; };
async function askMic() { // pide el permiso; el micrófono queda cerrado hasta que se mantiene pulsado Hablar
  if (mic) return true; if (!navigator.mediaDevices?.getUserMedia) return false;
  try { mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); mic.getAudioTracks().forEach(t => t.enabled = false); return true; } catch { return false; }
}
const sound = () => { ac ||= new (window.AudioContext || window.webkitAudioContext)(); ac.resume?.(); };   // hace falta para oír, aunque no se dé el micrófono
async function voiceOn(quiet) {
  if (!await askMic()) return quiet || toast('No hay permiso para el micrófono. Puedes seguir por chat.'); if (micOn) return; micOn = true; sound();
  const src = ac.createMediaStreamSource(mic), n = ac.createScriptProcessor(2048, 1, 1), step = ac.sampleRate / 8000; let ph = 0, acc = 0, k = 0;
  n.onaudioprocess = e => { if (!talking) return; for (const v of e.inputBuffer.getChannelData(0)) { acc += v; k++; if (++ph >= step) { ph -= step; out.push(mu(acc / k)); acc = k = 0; } } while (out.length >= 2400) sendVoice(out.splice(0, 2400)); };
  src.connect(n); n.connect(ac.destination); $('voice').classList.add('on'); $('voice').lastElementChild.textContent = 'Hablar'; if (!quiet) toast('Voz activada. Mantén pulsado para hablar con quien te haya aceptado.');
}
let voiceTo = null;   // null: todos los que te han aceptado
const sendVoice = a => { const s = btoa(String.fromCharCode(...a)); for (const m of mates()) if (!voiceTo || m === voiceTo) net?.to(m.id, 'v', { a: s }); };
function talkOff() { if (!talking) return; talking = false; mic.getAudioTracks().forEach(t => t.enabled = false); $('voice').classList.remove('live'); if (out.length) sendVoice(out.splice(0)); }
function hear(a, s) {
  const d = dist(a); if (!ac || d > CFG.hear) return; let raw; try { raw = atob(s); } catch { return; } if (!raw.length) return;
  const b = ac.createBuffer(1, raw.length, 8000), ch = b.getChannelData(0); for (let i = 0; i < raw.length; i++) ch[i] = unmu(raw.charCodeAt(i));
  const n = ac.createBufferSource(), g = ac.createGain(); g.gain.value = clamp(1.15 - d / CFG.hear, .08, 1); n.buffer = b; n.connect(g).connect(ac.destination);
  a.play = Math.max(ac.currentTime + .12, a.play || 0); n.start(a.play); a.play += b.duration; a.lab.textContent = a.name + ' · hablando'; clearTimeout(a.vt); a.vt = setTimeout(() => a.label(), 900);
}
const talkOn = to => { if (!micOn) { voiceOn(); return false; } voiceTo = to; talking = true; mic.getAudioTracks().forEach(t => t.enabled = true); return true; };
$('voice').onpointerdown = e => { e.preventDefault(); if (talkOn(null)) $('voice').classList.add('live'); };
$('voice').oncontextmenu = e => e.preventDefault(); addEventListener('pointerup', talkOff); addEventListener('pointercancel', talkOff);
function sfx(id, d = 0) { // sonidos cortos hechos aquí mismo, sin archivos
  if (!ac || d > 120) return; const v = .22 * (1 - d / 130), t0 = ac.currentTime, tone = (type, at, len, f, k = 1) => { const o = ac.createOscillator(), n = ac.createGain(); o.type = type; f.forEach(([x, hz], i) => i ? o.frequency.exponentialRampToValueAtTime(hz, t0 + at + x) : o.frequency.setValueAtTime(hz, t0 + at)); n.gain.setValueAtTime(.0001, t0 + at); n.gain.exponentialRampToValueAtTime(v * k, t0 + at + .02); n.gain.exponentialRampToValueAtTime(.0001, t0 + at + len); o.connect(n).connect(ac.destination); o.start(t0 + at); o.stop(t0 + at + len + .05); };
  if (id === 'silbido') { tone('sine', .3, .32, [[0, 1300], [.28, 2500]], .6); tone('sine', .68, .6, [[0, 2500], [.2, 1500], [.55, 1100]], .6); }
  if (id === 'boom') { tone('sine', .72, .7, [[0, 170], [.6, 32]], 2.2); tone('square', .72, .09, [[0, 420], [.08, 60]], .7); }
  if (id === 'aplauso') for (let i = 0; i < 8; i++) tone('triangle', i * .185 + .1, .05, [[0, 1500], [.04, 500]], .7);
  if (id === 'siu') tone('triangle', .85, .9, [[0, 260], [.15, 520], [.8, 330]], .8);
}

// ---------- Misiones diarias ----------
let pois = [];
async function newDay() {
  const id = today() + placeId(); if (S.day?.id === id) return drawQuest();
  if (S.last !== today()) { const y = new Date(); y.setDate(y.getDate() - 1); const ys = `${y.getFullYear()}-${y.getMonth() + 1}-${y.getDate()}`; S.streak = S.last === ys ? S.streak + 1 : 1; S.last = today(); const b = 20 * Math.min(S.streak, 7); S.coins += b; setTimeout(() => toast(`Día ${S.streak} seguido: ganas ${b} monedas`), 1800); }
  const r = rnd(hash(id)), far = p => Math.hypot(...toM(p[2], p[3])), R = S.radius * 1000;
  const good = pois.filter(p => p[0].length < 34), pick = (a, b) => { for (const k of [/museo|monumento|castillo|teatro|estadio|parque/, /lugar/]) { const c = good.filter(p => k.test(p[1]) && far(p) > a && far(p) < Math.min(b, R - 60)); if (c.length) return c[r() * c.length | 0]; } };
  const A = pick(220, 900), B = pick(900, 2200), list = [];
  if (A) list.push({ k: 'visit', t: 'Visita ' + A[0], n: 1, c: 0, w: 120, at: [A[2], A[3]] });
  list.push(r() < .5 || !B ? { k: 'coins', t: 'Recoge 12 monedas en la calle', n: 12, c: 0, w: 100 } : { k: 'walk', t: 'Recorre 2 kilómetros', n: 2000, c: 0, w: 100 });
  list.push(r() < .5 ? { k: 'greet', t: 'Habla con 2 vecinos distintos', n: 2, c: 0, w: 80, who: [] } : { k: 'dance', t: 'Baila cerca de otro avatar', n: 1, c: 0, w: 80 });
  if (B) list.push({ k: 'visit', t: 'Llega hasta ' + B[0], n: 1, c: 0, w: 180, at: [B[2], B[3]] });
  S.day = { id, list, got: [] }; save(); drawQuest();
}
function progress(k, n, who) {
  for (const m of S.day?.list || []) { if (m.k !== k || m.done) continue; if (m.at && who !== m) continue; if (m.who) { if (m.who.includes(who)) continue; m.who.push(who); } m.c = Math.min(m.n, m.c + n); if (m.c >= m.n) { m.done = true; toast(`Misión completada: ${m.t}`); } }
  drawQuest();
}
const target = () => S.day?.list.find(m => m.at && !m.done);
function drawQuest() {
  const l = S.day?.list || []; $('coins').textContent = $('coins2').textContent = S.coins; const claim = l.some(m => m.done && !m.paid), m = target() || l.find(q => !q.done);
  $('qtitle').textContent = claim ? 'Recompensa lista' : m ? m.t : 'Misiones completadas'; $('quest').dataset.free = claim || !m ? 1 : '';
  if (claim || !m) $('qsub').textContent = claim ? 'Toca para cobrarla' : 'Mañana hay más'; else if (!m.at) $('qsub').textContent = `${Math.floor(m.c)} de ${m.n}`;
  if (open === 'missions') drawMissions();
}
function drawMissions() {
  $('streak').textContent = `Racha: ${S.streak} ${S.streak === 1 ? 'día' : 'días'}. Cada día seguido da más monedas.`;
  $('mlist').replaceChildren(...S.day.list.map(m => { const d = el('div', 'mis' + (m.done ? ' done' : '')), a = el('div'); a.append(el('b', '', m.t), document.createElement('br'), el('small', '', m.at ? (m.done ? 'Has llegado' : `A ${metres(Math.hypot(toM(...m.at)[0] - P.x, toM(...m.at)[1] - P.y))}`) : `${Math.floor(m.c)} de ${m.n}`));
    let r; if (m.done && !m.paid) { r = el('button', '', `Cobrar ${m.w}`); r.type = 'button'; r.onclick = () => { m.paid = true; S.coins += m.w; save(); drawQuest(); emote('jump'); }; } else { r = el('span', 'rw'); r.append(el('i', 'coin'), m.paid ? 'Cobrada' : m.w); }
    const bar = el('div', 'bar'), i = el('i'); i.style.width = m.c / m.n * 100 + '%'; bar.append(i); d.append(a, r, bar); return d; }));
}
const metres = d => d < 1000 ? Math.round(d / 10) * 10 + ' m' : (d / 1000).toFixed(1).replace('.', ',') + ' km';

// ---------- Tienda ----------
let stab = 'Conjuntos', mirrorA = -.35;
// Retratos: un solo dibujante para las miniaturas y los avatares de entrada, de uno en uno para no parar el juego
const FRAME = { todo: [.84, 4.75], torso: [.68, 2.7], piernas: [.36, 2.6], pies: [.14, 1.7], cara: [1.28, 2.9], busto: [1, 3.7] }, shots = new Map(), queue = []; let studio, busy = 0;
function shoot(look, frame, ry) {
  if (!studio) { const gl = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }), sc = new T.Scene(), l = new T.DirectionalLight('#fff4dd', 2.2); gl.setSize(180, 210, false); l.position.set(2, 4, 5); sc.add(new T.HemisphereLight('#ffffff', '#9fb4c8', 2.4), l); studio = { gl, sc, cm: new T.PerspectiveCamera(24, 180 / 210, .1, 20) }; }
  const { gl, sc, cm } = studio, [y, z] = FRAME[frame], p = person(look); p.userData.t = 1; animate(p, .001, 0); p.rotation.y = ry; cm.position.set(0, y + z * .06, z); cm.lookAt(0, y, 0); sc.add(p); gl.render(sc, cm); sc.remove(p); return gl.domElement.toDataURL();
}
function photo(look, frame = 'todo', ry = .22) {
  const k = JSON.stringify(look) + frame + ry, img = new Image(); img.alt = ''; if (shots.has(k)) { img.src = shots.get(k); return img; } queue.push([k, look, frame, ry, img]); if (!busy) busy = setTimeout(develop); return img;
}
function develop() { const t = performance.now(); while (queue.length && performance.now() - t < 9) { const [k, look, frame, ry, img] = queue.shift(); if (!shots.has(k)) { if (shots.size > 250) shots.delete(shots.keys().next().value); shots.set(k, shoot(look, frame, ry)); } img.src = shots.get(k); } busy = queue.length ? setTimeout(develop, 16) : 0; }
const PIECES = [['top', TOPS], ['over', OVERS], ['low', LOWS], ['shoe', SHOES], ['hat', HATS], ['extra', EXTRAS]], has = (k, id, set) => !set[id][1] || S.owned.includes(k + ':' + id);
function pay(price, keys, name) { if (S.coins < price) { toast(`Te faltan ${price - S.coins} monedas`); return false; } S.coins -= price; for (const k of keys) if (!S.owned.includes(k)) S.owned.push(k); if (price) toast(`${name}: ya es tuyo`); return true; }
function drawShop() {
  queue.length = 0; $('stabs').replaceChildren(...Object.keys(SHOP).map(k => { const b = el('button', k === stab ? 'on' : '', k); b.type = 'button'; b.onclick = () => { stab = k; drawShop(); $('items').scrollTop = 0; }; return b; })); $('coins2').textContent = $('coins').textContent = S.coins;
  const L = S.look, out = [], put = f => { if (f() === false) return; me.dress({ ...S.look }, S.riding ? S.car : ''); save(); drawShop(); };
  const it = (name, on, sub, pic, f, coin) => { const b = el('button', 'it' + (on ? ' on' : '')); b.type = 'button'; if (pic) b.append(pic); b.append(el('b', '', name)); const s = el('span'); if (coin) s.append(el('i', 'coin')); s.append(sub); b.append(s); b.onclick = () => put(f); return b; };
  const dots = (label, list, cur, f) => { const d = el('div', 'dots'); d.append(el('b', '', label)); list.forEach(([c, n], i) => { const b = el('button', cur === i ? 'on' : ''); b.type = 'button'; b.title = n; b.setAttribute('aria-label', `${label}: ${n}`); b.style.background = c; b.onclick = () => put(() => { f(i); }); d.append(b); }); return d; };
  const now = photo({ ...L }, 'todo', mirrorA); now.className = 'now'; now.title = 'Toca para girarlo'; now.onclick = () => { mirrorA += Math.PI / 4; drawShop(); }; $('mirror').replaceChildren(now); $$('#stabs .on')[0]?.scrollIntoView({ block: 'nearest', inline: 'center' });
  if (stab === 'Conjuntos') { let last = ''; for (const [n, kind, o] of OUTFITS) { if (kind !== last) out.push(el('h3', '', last = kind)); const full = wear(n, { body: L.body, skin: L.skin, hair: L.hair, style: L.style, face: L.face }), miss = PIECES.filter(([k, set]) => !(k === 'low' && FULL.includes(full.top)) && !has(k, full[k], set)), price = miss.reduce((a, [k, set]) => a + set[full[k]][1], 0), on = JSON.stringify(cleanLook(full)) === JSON.stringify(cleanLook(L)); out.push(it(n, on, on ? 'Puesto' : price ? String(price) : 'Usar', photo(full), () => pay(price, miss.map(([k]) => k + ':' + full[k]), n) && (S.look = cleanLook(full), true), !!price)); } }
  else if (stab === 'Pelo y cara') { out.push(dots('Piel', SKIN.map((c, i) => [c, 'tono ' + (i + 1)]), L.skin, i => L.skin = i), dots('Color de pelo', HAIR.map((c, i) => [c, 'tono ' + (i + 1)]), L.hair, i => L.hair = i), el('h3', '', 'Peinado')); STYLES.forEach((n, i) => out.push(it(n, L.style === i, 'Gratis', photo({ ...L, style: i, hat: '' }, 'cara'), () => { L.style = i; }))); out.push(el('h3', '', 'Cara')); FACES.forEach((n, i) => out.push(it(n, L.face === i, 'Gratis', photo({ ...L, face: i }, 'cara', 0), () => { L.face = i; }))); }
  else if (stab === 'Vehículos') { const cur = S.riding ? S.car : ''; for (const [id, n, price] of CARS) { const own = !price || S.owned.includes('car:' + id), on = cur === id; out.push(it(n, on, on ? 'Puesto' : own ? 'Usar' : String(price), null, () => { if (!own && !pay(price, ['car:' + id], n)) return false; S.riding = !!id; if (id) S.car = id; rideBtn(); }, !own)); } }
  else { const [k, set, c, frame] = SHOP[stab], bare = k === 'low' && FULL.includes(L.top); if (bare) out.push(el('p', 'tip', 'Llevas vestido. Si eliges una prenda de abajo, se cambia por una camiseta.')); else if (c && L[k]) out.push(dots('Color', COLORS, L[c], i => L[c] = i));
    for (const id in set) { const [n, price, tint] = set[id], own = has(k, id, set), on = !bare && L[k] === id, look = { ...L, [k]: id, ...(c ? { [c]: on ? L[c] : tint } : {}), ...(bare ? { top: 'basica', topC: 0 } : {}), ...(k === 'top' ? { over: '' } : {}) };
      out.push(it(n, on, on ? 'Puesto' : own ? 'Usar' : String(price), photo(look, frame), () => { if (!own && !pay(price, [k + ':' + id], n)) return false; if (on) return; if (bare) { L.top = 'basica'; L.topC = 0; } L[k] = id; if (c) L[c] = tint; }, !own)); } }
  const y = $('items').scrollTop; $('items').replaceChildren(...out); $('items').scrollTop = y;
}
const rideBtn = () => { $('ride').hidden = !S.car; $('ride').lastElementChild.textContent = S.riding ? 'Bajar' : 'Conducir'; };
$('ride').onclick = () => { S.riding = !S.riding; me.dress({ ...S.look }, S.riding ? S.car : ''); rideBtn(); save(); };

// ---------- Paneles ----------
let open = '', mode = 'start', talk = null, tt;
const toast = t => { $('toast').textContent = t; $('toast').classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $('toast').classList.remove('on'), 3200); };
function show(id) { open = id; if (id) { select(null); phone(false); } $$('.sheet').forEach(s => s.classList.toggle('open', s.id === id)); document.body.classList.toggle('busy', !!id && id !== 'start'); document.body.classList.toggle('intro', id === 'start'); if (id === 'missions') drawMissions(); if (id === 'shop') drawShop(); if (id === 'settings') drawSettings(); if (id === 'people') { drawPeople(); } if (id === 'juego') juegos.pinta(); if (!id) talk = null; }
$$('.x').forEach(b => b.onclick = () => show(''));
$$('[data-open]').forEach(b => b.onclick = () => b.dataset.open === 'overview' ? overview(true) : show(b.dataset.open));
$('wallet').onclick = () => show('shop'); $('quest').onclick = () => show('missions');
function overview(on) { mode = on ? 'over' : 'play'; document.body.classList.toggle('over', on); if (on) { const R = S.radius * 1000, a = toLL(-R, -R), b = toLL(R, R); map.easeTo({ ...map.cameraForBounds([a, b], { padding: { top: 60, bottom: 130, left: 14, right: 14 } }), pitch: 0, bearing: 0, elevation: 0, padding: { top: 0, bottom: 0, left: 0, right: 0 }, duration: 900 }); } else view.z = null; }
$('ovclose').onclick = () => overview(false);
function drawSettings() { $('radius').value = S.radius; $('rtxt').textContent = String(S.radius).replace('.', ',') + ' km'; netText(); }
$('radius').oninput = e => { S.radius = +e.target.value; $('rtxt').textContent = String(S.radius).replace('.', ',') + ' km'; const d = Math.hypot(P.x, P.y), R = S.radius * 1000 - 5; if (d > R) { P.x *= R / d; P.y *= R / d; gridAt = null; } zone(); save(); };
$('change').onclick = () => { mode = 'start'; pickMap(true); show('start'); };

function emote(e, to) {
  const G = GESTURES[e]; if (!G) return; if (S.riding) { S.riding = false; me.dress({ ...S.look }, ''); rideBtn(); }   // para hacer gestos hay que bajarse
  if (to && !inside) P.h = Math.atan2(to.x - P.x, to.y - P.y) * 57.2958; P.to = to?.kind === 'peer' ? to.id : ''; P.emote = me.emote = e; P.until = me.until = performance.now() + G[3] * 1000; inside?.v.emote('me', e, G[3]); if (G[4]) me.say(G[4], G[3]); sfx(e); netT = 0;
  const n = [...bots, ...peers.values()].filter(a => dist(a) < CFG.near * 1.6); if (G[2] === 'baile' && n.length) progress('dance', 1); if (e !== 'jump') for (const b of n) if (b.kind === 'bot') setTimeout(() => { b.emote = e; b.until = performance.now() + G[3] * 1000; }, 500);
}
// ---------- Menú de una persona: se abre a la izquierda al tocarla ----------
let sel = null, selPage = '';
function select(a, page = '') { sel?.tag.classList.remove('sel'); sel = a; selPage = a === me ? 'gestos' : page; a?.tag.classList.add('sel'); drawSel(); }
function drawSel() {
  $('pm').hidden = !sel; if (!sel) return; const a = sel, f = friends.get(a.id), real = a.kind === 'peer', out = [], row = (icon, t, f, c = '') => { const b = el('button', c); b.type = 'button'; b.append(el('i', '', icon), el('span', '', t)); b.onclick = f; out.push(b); return b; };
  $('pmname').textContent = a === me ? 'Tus gestos' : a.name; $('pmback').hidden = !selPage || a === me; $('pmlist').className = selPage;
  if (selPage) for (const [kind, title] of [['gesto', 'Gestos'], ['baile', 'Bailes']]) { out.push(el('h3', '', title)); for (const id in GESTURES) if (GESTURES[id][2] === kind) row(GESTURES[id][1], GESTURES[id][0], () => emote(id, a === me ? null : a)); }
  else {
    row('💬', 'Chat', () => { select(null); chat(a); });
    const b = row('🎙️', !real ? 'Hablar' : f === 'si' ? 'Mantén y habla' : f === 'pedido' ? 'Esperando…' : f === 'recibido' ? 'Aceptar y hablar' : 'Hablar', () => { if (!real) return toast(`${a.name} es un vecino simulado: solo contesta por chat`); if (f === 'si' || f === 'pedido') return; ask(a); if (friends.get(a.id) === 'pedido') toast(`Has pedido hablar a ${a.name}. Cuando acepte, mantén pulsado Hablar.`); drawSel(); }, 'mic');
    if (real && f === 'si') b.onpointerdown = e => { e.preventDefault(); if (dist(a) > CFG.hear) return toast(`${a.name} está demasiado lejos para oírte`); if (talkOn(a)) b.classList.add('live'); }; b.oncontextmenu = e => e.preventDefault();
    row('👋', 'Saludar', () => emote('wave', a)); row('🕺', 'Gestos y bailes', () => { selPage = 'gestos'; drawSel(); }); if (real) row('🚫', 'Bloquear', () => block(a), 'low');
  }
  $('pmlist').replaceChildren(...out);
}
$('pmx').onclick = () => select(null); $('pmback').onclick = () => { selPage = ''; drawSel(); }; addEventListener('pointerup', () => $$('.mic.live').forEach(b => b.classList.remove('live')));
// Quién está debajo del dedo: el muñeco o su nombre
function personAt(x, y) {
  let b = null, best = 1e9; for (const a of [...peers.values(), ...(inside ? [] : bots), me]) {
    if (a.tag.hidden) continue; const t = a.tag.getBoundingClientRect(), g = inside && room.guests.get(a === me ? 'me' : a.id), q = inside ? g && room.screen(g, .8) : proj(a.x - P.x, a.y - P.y, SCALE * (a.big ? .4 : .85)), top = inside ? g && room.screen(g, 1.6) : proj(a.x - P.x, a.y - P.y, SCALE * (a.big ? .8 : 1.7)); if (!q || !top) continue;
    const d = Math.hypot(q[0] - x, q[1] - y), hit = d < Math.max(24, Math.hypot(top[0] - q[0], top[1] - q[1]) * 1.15) || x > t.left - 4 && x < t.right + 4 && y > t.top - 4 && y < t.bottom + 4; const w = d + (a === me ? 40 : 0); if (hit && w < best) { best = w; b = a; }
  } return b;
}

// ---------- Móvil ----------
const APPS = [['📷', 'Cámara'], ['🖼️', 'Fotos'], ['🗺️', 'Mapas'], ['🎵', 'Música'], ['🎬', 'Vídeos'], ['🎮', 'Juegos'], ['👥', 'Amigos'], ['🎉', 'Planes'], ['📅', 'Calendario'], ['⛅', 'Tiempo'], ['⏰', 'Reloj'], ['📝', 'Notas'], ['💳', 'Banco'], ['🛍️', 'Compras'], ['🍔', 'Comida'], ['⚙️', 'Ajustes']], DOCK = [['📞', 'Teléfono'], ['💬', 'Mensajes'], ['🌐', 'Internet'], ['✉️', 'Correo']];
const TINT = ['#3b4252', '#f7f5f0', '#7ee0a1', '#ff5c8a', '#1d1d24', '#8a6be0', '#9cc3e6', '#ffd166', '#f7f5f0', '#4aa3ff', '#1d1d24', '#ffe45c', '#0f7a55', '#ff8a5c', '#ffb347', '#8b8f98', '#37d067', '#37d067', '#4aa3ff', '#f7f5f0'];
function openApp(icon, name, tint) { const t = $('telapp'); t.replaceChildren(el('i', '', icon), el('b', '', name), el('span', '', 'Muy pronto')); t.style.setProperty('--tint', tint); t.hidden = false; $('telhome').inert = true; }
[...APPS, ...DOCK].forEach(([icon, name], i) => { const b = el('button'), s = el('i', '', icon); b.type = 'button'; b.setAttribute('aria-label', name); s.style.setProperty('--tint', TINT[i]); b.append(s); if (i < APPS.length) b.append(el('span', '', name)); b.onclick = () => openApp(icon, name, TINT[i]); $(i < APPS.length ? 'apps' : 'dock').append(b); });
let telT; const telClock = () => { const n = new Date(); $('telh').textContent = n.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }); $('telday').textContent = n.toLocaleDateString('es-ES', { weekday: 'long' }); $('telnum').textContent = n.toLocaleDateString('es-ES', { day: 'numeric', month: 'long' }); };
function phone(on) { if (on) { select(null); telClock(); } clearInterval(telT); if (on) telT = setInterval(telClock, 5000); me.phone = on; $('tel').hidden = !on; $('telapp').hidden = true; $('telhome').inert = false; document.body.classList.toggle('tel', on); netT = 0; }
$('telb').onclick = () => phone($('tel').hidden); $('telline').onclick = () => $('telapp').hidden ? phone(false) : ($('telapp').hidden = true, $('telhome').inert = false); $('tel').onclick = e => e.target === $('tel') && phone(false);
const logMsg = (who, t, c = '') => { const d = el('div', c); if (who) d.append(el('b', '', who)); d.append(t); $('log').append(d); while ($('log').children.length > 80) $('log').firstChild.remove(); $('log').scrollTop = 1e6; };
function chat(a) { talk = a || null; show('chat'); chatUi(); if (!$('log').children.length) logMsg('', 'Aquí hablas con quien te haya aceptado y esté a menos de 300 m.', 'sys'); }
function chatUi() { // con un jugador real hay que pedir permiso antes de escribir
  const a = talk, real = a?.kind === 'peer', f = real && friends.get(a.id), shut = real && f !== 'si'; $('chatwho').textContent = a ? a.name : 'Chat cercano'; $('say').hidden = shut; $('req').hidden = !shut;
  if (shut) { $('req').disabled = f === 'pedido'; $('req').textContent = f === 'pedido' ? `Esperando a que ${a.name} acepte…` : f === 'recibido' ? `Aceptar y hablar con ${a.name}` : `Pedir hablar con ${a.name}`; }
}
$('req').onclick = () => talk && ask(talk); $('who').onclick = () => show('people'); $('unblock').onclick = () => { S.blocked = []; net?.blocked.clear(); save(); netText(); };
const nearest = () => { if (inside) return [...peers.values()].find(a => a.l === inside.q.key) || null; let b = null, d = CFG.near; for (const a of [...peers.values(), ...bots]) { const e = dist(a); if (e < d) { d = e; b = a; } } return b; };
$('say').onsubmit = e => {
  e.preventDefault(); const t = $('msg').value.trim(); if (!t) return; $('msg').value = ''; me.say(t); logMsg('Tú', t, 'mine'); const to = talk?.kind === 'peer' ? [talk] : talk ? [] : mates(); for (const m of to) net?.to(m.id, 'c', { t });
  if (talk?.kind === 'peer') { if (dist(talk) > CFG.hear) logMsg('', `${talk.name} está demasiado lejos para leerte. Acércate a menos de 300 m.`, 'sys'); return; } if (to.length) return;
  const b = talk || nearest(); if (b?.kind === 'peer') return chat(b); if (b) progress('greet', 1, b.id); if (b?.kind === 'bot') setTimeout(() => { const r = botAnswer(b, t); b.say(r); logMsg(b.name + ' · simulado', r); }, 900); else logMsg('', 'No hay nadie cerca. Acércate a un vecino o a otro jugador.', 'sys');
};

// ---------- Movimiento: joystick o teclado ----------
const J = { x: 0, y: 0 }, keys = {}; let sid = null;
const st = $('stick'); const mv = e => { const r = st.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / 46, y = (e.clientY - r.top - r.height / 2) / 46; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } J.x = x; J.y = -y; $('knob').style.transform = `translate(${x * 40}px,${y * 40}px)`; };
st.onpointerdown = e => { sid = e.pointerId; st.setPointerCapture(sid); mv(e); }; st.onpointermove = e => e.pointerId === sid && mv(e); st.onpointerup = st.onpointercancel = () => { sid = null; J.x = J.y = 0; $('knob').style.transform = ''; };
addEventListener('keydown', e => { if (!/INPUT/.test(e.target.tagName)) keys[e.key.toLowerCase()] = 1; if (!/INPUT/.test(e.target.tagName) && mode === 'play' && /^[+-]$/.test(e.key)) zoomBy(e.key === '+' ? .4 : -.4); if (e.key === 'Escape') { if (!$('tel').hidden) phone(false); else if (sel) select(null); else if (open === 'juego') juegos.ocultar(); else if (open && open !== 'start') show(''); else if (inside) leaveVenue(); } }); addEventListener('keyup', e => delete keys[e.key.toLowerCase()]); addEventListener('blur', () => { for (const k in keys) delete keys[k]; });
const locate = () => new Promise((ok, no) => navigator.geolocation ? navigator.geolocation.getCurrentPosition(p => ok(p.coords), no, { enableHighAccuracy: true, timeout: 12000 }) : no());
const view = { pp: CFG.tilt, b: 0, p: CFG.tilt, z: null, dz: 0 }, pts = new Map(); let pinch = 0, dragT = 0;
const mapEl = $('map');
let tap = null; mapEl.onpointerdown = e => { tap = pts.size ? null : [e.clientX, e.clientY, performance.now()]; pts.set(e.pointerId, [e.clientX, e.clientY]); mapEl.setPointerCapture(e.pointerId); };
// Cámara libre: arrastrar gira y sube o baja, pellizcar o la rueda acerca y aleja, y girar dos dedos rota
const zoomBy = d => { view.dz = clamp(view.dz + d, (home.pack ? 11 : 2.5) - CFG.zoom, Math.log2(innerHeight * 1.15 / CFG.size)); }, turnBy = (b, p) => { view.b += b; view.p = clamp(view.p + p, 0, 86); };
let twist = null;
mapEl.onpointermove = e => {
  const p = pts.get(e.pointerId); if (!p || mode !== 'play') return; const n = pts.size, dx = e.clientX - p[0], dy = e.clientY - p[1]; pts.set(e.pointerId, [e.clientX, e.clientY]);
  if (n === 1) return turnBy(dx * -.4, dy * -.25);
  if (n === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), w = Math.atan2(b[1] - a[1], b[0] - a[0]) * 57.2958; if (pinch) { zoomBy(Math.log2(d / pinch) * 1.4); turnBy(-turn(twist, w), dy * -.12); } pinch = d; twist = w; }
};
const recenter = () => { view.b = view.b + turn(view.b, P.h); view.p = CFG.tilt; view.dz = 0; }; $('recam').onclick = recenter;
mapEl.onpointerup = mapEl.onpointercancel = e => { pts.delete(e.pointerId); pinch = 0; if (e.type === 'pointerup' && tap && mode === 'play' && !open && Math.hypot(e.clientX - tap[0], e.clientY - tap[1]) < 8 && performance.now() - tap[2] < 400) { const a = personAt(e.clientX, e.clientY); if (a && a !== me) select(a); else if (!tapVenue(e.clientX, e.clientY)) select(a); } tap = null; };
mapEl.addEventListener('wheel', e => { e.preventDefault(); if (mode === 'play') zoomBy(-clamp(e.deltaY * (e.deltaMode ? 30 : 1), -600, 600) * .0035); }, { passive: false }); mapEl.oncontextmenu = e => e.preventDefault();

// ---------- Bucle ----------
const unitTile = () => 40075016 * Math.cos(H.lat / 57.2958) / 2 ** 14;   // metros que mide una tesela
let last = performance.now(), edgeT = 0, saveT = 0, pad = { t: 0, b: 0 }; const O = new T.Object3D();
const N = { x: 0, y: 0 };   // punto exacto sobre la calle; el avatar lo sigue suavizado
function move(dt) {
  let jx = J.x, jy = J.y; if (keys.w || keys.arrowup) jy = 1; if (keys.s || keys.arrowdown) jy = -1; if (keys.a || keys.arrowleft) jx = -1; if (keys.d || keys.arrowright) jx = 1;
  if (keys.q) turnBy(-110 * dt, 0); if (keys.e) turnBy(110 * dt, 0); if (keys.r) turnBy(0, 60 * dt); if (keys.f) turnBy(0, -60 * dt);
  const top = S.riding ? CFG.speeds[S.car] : CFG.walk, l = Math.min(1, Math.hypot(jx, jy)), sp = l > .12 ? top * l : 0;
  P.t = (P.t || 0) + (sp - (P.t || 0)) * (1 - Math.exp(-dt * 9)); if (P.t < .05) P.t = 0;   // arranca y frena sin tirones
  if (sp) { const a = Math.atan2(jx, jy) + view.b / 57.2958; P.dx = Math.sin(a); P.dy = Math.cos(a); P.emote = me.emote = ''; }
  if (P.t && P.dx != null) {
    const wheels = S.riding;   // los coches van por la calzada; a pie se va por donde se quiera
    if (wheels && !streets.edge) { const q = streets.snap(N.x, N.y); if (q && q.d < 60) { N.x = q.x; N.y = q.y; streets.edge = q.e; } else { S.riding = false; me.dress({ ...S.look }, ''); rideBtn(); toast('Acércate a una calle para conducir'); return; } }
    const q = streets[wheels ? 'walk' : 'roam'](N.x, N.y, P.dx, P.dy, P.t * dt), R = S.radius * 1000;
    if (Math.hypot(q.x, q.y) <= R || Math.hypot(q.x, q.y) < Math.hypot(N.x, N.y)) { N.x = q.x; N.y = q.y; } else { P.t = 0; if (performance.now() - edgeT > 6000) { edgeT = performance.now(); toast(`Has llegado al límite de ${String(S.radius).replace('.', ',')} km`); } }
  }
  const k = 1 - Math.exp(-dt * (S.riding ? 11 : 9)), ox = P.x, oy = P.y; P.x += (N.x - P.x) * k; P.y += (N.y - P.y) * k;   // redondea las esquinas
  const d = Math.hypot(P.x - ox, P.y - oy), v = dt ? d / dt : 0; P.v += (v - P.v) * (1 - Math.exp(-dt * 12)); me.v = P.v < .4 ? 0 : P.v;
  if (v > 1) P.h += turn(P.h, Math.atan2(P.x - ox, P.y - oy) * 57.2958) * (1 - Math.exp(-dt * 13));
  if (d > .001) progressWalk(d);
}
let walked = 0; function progressWalk(s) { walked += s; if (walked > 25) { progress('walk', walked); walked = 0; } }
// si el móvil va justo, baja la nitidez del mapa
let slow = 0, level = 0; function tune(ms) {
  if (mode !== 'play' || ms > 1000 || document.hidden) return; slow = slow * .97 + ms * .03; if (slow < 26 || level > 1 || performance.now() - tuneT < 5000) return;
  tuneT = performance.now(); level++; slow = 0; if (level < 3) map.setPixelRatio(Math.min(devicePixelRatio, level === 1 ? 1.5 : 1));
}
let tuneT = 0;
function frame(now) {
  requestAnimationFrame(frame); tune(now - last); step(Math.min(.05, (now - last) / 1000), now); last = now;
}
function step(dt, now) {
  const play = mode === 'play'; if (inside) return stepInside(dt, now);
  if (play && !open) move(dt); else { P.v = me.v = P.t = 0; }
  me.x = P.x; me.y = P.y; me.h = open === 'shop' ? view.b + 180 + Math.sin(now / 1400) * 28 : P.h;
  if (mode === 'start') { me.h = 160; me.emote = now % 9000 < 3600 ? 'wave' : ''; me.until = now + 500; }
  if (now - gridT > 700 && S.day) { gridT = now; if (!gridAt || Math.hypot(gridAt[0] - P.x, gridAt[1] - P.y) > 250 || streets.changed) { streets.changed = false; readStreets(); } }
  { const q = toLL(P.x, P.y); streets.update(q.lng, q.lat, unitTile()); }
  me.tick(dt, P.x, P.y); bots.forEach((b, i) => { botTick(b, dt, i); b.tick(dt, P.x, P.y); });
  for (const a of peers.values()) { if (a.v > .5 && now - a.at < 700) { a.tx += Math.sin(a.th / 57.2958) * a.v * dt; a.ty += Math.cos(a.th / 57.2958) * a.v * dt; } const f = Math.min(1, dt * 7), d = Math.hypot(a.tx - a.x, a.ty - a.y);   // sigue andando entre un aviso y el siguiente
     if (d > 250) { a.x = a.tx; a.y = a.ty; } else { a.x += (a.tx - a.x) * f; a.y += (a.ty - a.y) * f; } a.h += turn(a.h, a.th) * f; a.tick(dt, P.x, P.y); }
  let n = 0; if (play) coins = coins.filter(c => { const d = Math.hypot(c[0] - P.x, c[1] - P.y); if (d < CFG.coinReach + (S.riding ? 5 : 0)) { S.coins += CFG.coin; S.day.got.push(c[2]); progress('coins', 1); return false; } if (d < 700 && n < COINS) { O.position.set(c[0] - P.x, .62 * SCALE + Math.sin(now / 350 + c[0]) * .08 * SCALE, P.y - c[1]); O.rotation.y = now / 500 + c[1]; O.scale.setScalar(SCALE * 1.05); O.updateMatrix(); coinI.setMatrixAt(n++, O.matrix); } return true; });
  if (view.z < 14.5) n = 0; coinI.count = n; coinI.instanceMatrix.needsUpdate = true;
  const g = play && target(); beam.visible = !!g && view.z >= 14.5;
  if (g) { const [x, y] = toM(...g.at), dx = x - P.x, dy = y - P.y, d = Math.hypot(dx, dy); beam.position.set(dx, 0, -dy); beam.scale.setScalar(SCALE * .6); beam.userData.ring.rotation.z = now / 900; if (!$('quest').dataset.free) { $('qsub').textContent = 'A ' + metres(d); $('qarrow').style.transform = `rotate(${Math.atan2(dx, dy) * 57.2958 - view.b}deg)`; } if (d < CFG.visitReach) progress('visit', 1, g); goalT.textContent = g.t.replace(/^(Visita|Llega hasta) /, ''); const q = d < 900 && view.z > 13 && proj(dx, dy, SCALE * 2); goal.hidden = !q || !!open; if (q) goal.style.transform = `translate(${q[0]}px,${q[1]}px) translate(-50%,-100%)`; } else if (mode !== 'over') { goal.hidden = true; $('qarrow').style.transform = ''; }
  if (mode === 'over') { const pin = (e, x, y) => { const q = map.project(toLL(x, y)); e.hidden = false; e.style.transform = `translate(${q.x}px,${q.y}px) translate(-50%,-50%)`; }; pin(me.tag, P.x, P.y); const t = target(); goal.hidden = !t; if (t) pin(goal, ...toM(...t.at)); for (const a of bots) a.tag.hidden = true; for (const a of peers.values()) pin(a.tag, a.x, a.y); }
  else {
    const h = innerHeight, wideS = innerWidth >= 900, sheet = open && !wideS ? $(open)?.offsetHeight || 0 : 0, close = open === 'shop' || mode === 'start';
    pad.t += ((sheet ? (h - sheet) * .72 : h * .1) - pad.t) * .16; pad.b += (sheet - pad.b) * .16;
    const z = close ? 19 : CFG.zoom - (S.riding ? .35 : 0) + view.dz, tp = close ? 52 : view.p; view.z = view.z == null ? map.getZoom() : view.z + (z - view.z) * Math.min(1, dt * 5); view.pp = (view.pp ?? CFG.tilt) + (tp - (view.pp ?? CFG.tilt)) * Math.min(1, dt * 5);
    { const px = (close ? (mode === 'start' ? 58 : 96) : CFG.size * 2 ** Math.max(0, view.z - CFG.zoom)); SCALE = px * 40075016 * Math.cos(H.lat / 57.2958) / 512 / 2 ** view.z / 1.65; }
    { const k = close ? 0 : clamp((view.z - CFG.zoom) / 1.5, 0, 1); view.e = SCALE * .75 * k * k * (3 - 2 * k); }   // de cerca se mira al cuerpo, no a los pies
    map.jumpTo({ center: toLL(P.x, P.y), elevation: view.e, zoom: view.z, bearing: view.b, pitch: view.pp, padding: { top: pad.t, bottom: Math.min(pad.b, h * .8), left: wideS && open ? 460 : 0, right: 0 } });
    me.place(P.x, P.y, play && open !== 'shop'); for (const a of [...bots, ...peers.values()]) a.place(P.x, P.y, play && open !== 'shop');
    $('recam').hidden = !play || !!open || Math.abs(view.dz) < .4 && Math.abs(view.p - CFG.tilt) < 8 && Math.abs(turn(view.b, P.h)) < 100;
    if (now - venT > 250) { venT = now; const q = nearVenue(); if (q !== venue) { venue = q; if (q && !hinted && !open) { hinted = true; toast(`Toca el icono de ${q.name} para entrar`); } } }
  }
  if (play && net) netTick(now); hudTick(now);
  if (play && now - saveT > 3000) { saveT = now; const q = toLL(P.x, P.y); S.pos = [q.lng, q.lat]; save(); if (S.day && !S.day.id.startsWith(today())) newDay(); }
}

// ---------- Bares, discotecas y restaurantes por dentro ----------
let inside = null, room = null, hinted = false, venue = null, venT = 0; const KINDS = { bar: 'Bar', disco: 'Discoteca', resto: 'Restaurante' }, away = q => Math.hypot(q.x - P.x, q.y - P.y);
const nearVenue = () => { let b = null, d = CFG.enter; for (const q of streets.venues.values()) { const e = away(q); if (e < d) { d = e; b = q; } } return b; };
function tapVenue(x, y) { // tocar en el mapa el icono de un local
  if (!map.getLayer('venues')) return false; for (const f of map.queryRenderedFeatures([[x - 16, y - 16], [x + 16, y + 16]], { layers: ['venues'] })) {
    const n = f.properties['name:es'] || f.properties.name, [a, b] = toM(...f.geometry.coordinates), q = [...streets.venues.values()].find(q => q.name === n && Math.hypot(q.x - a, q.y - b) < 25); if (!q) continue;
    away(q) < CFG.enter * 1.5 ? enterVenue(q) : toast(`${q.name} está a ${metres(away(q))}. Acércate para entrar.`); return true;
  } return false;
}
function enterVenue(q) {
  select(null); phone(false); hinted = true;
  room ||= new Venue($('venue')); room.open(q.kind, q.name, q.key); P.v = me.v = P.t = 0; P.emote = me.emote = ''; const v = room; inside = { q, v, o: '', on: 0 }; for (const a of peers.values()) a.label(); syncRoom(true);
  inside.me = v.guest('me', S.look, -1); const pal = [...peers.values()].map(a => v.guests.get(a.id)).filter(g => g && !v.seats[g.seat]?.dance)[0]; v.go(inside.me, v.freeSeat(false, inside.me, pal && [pal.x, pal.z]));   // al lado de quien ya esté dentro
  v.az = .55; v.el = .5; v.focus = null; inside.me.done = m => { inside.o = ''; netT = 0; toast(m.s === 'plato' ? '¡Qué rico! ¿Pides algo más?' : 'Vaso vacío. ¿Otra ronda?'); };
  $('venue').hidden = $('vpanel').hidden = false; document.body.classList.add('inside'); $('vname').textContent = q.name; $('vsub').textContent = KINDS[q.kind] + ' · toca otro sitio para cambiarte'; goal.hidden = true; for (const b of bots) b.tag.hidden = true;
  $('vmenu').replaceChildren(...v.menu.map(m => { const b = el('button'), s = el('span'); b.type = 'button'; if (m.p) s.append(el('i', 'coin'), String(m.p)); else s.append('Gratis'); b.append(el('b', '', m.n), s); b.onclick = () => orderItem(m); return b; })); $('vmenu').scrollLeft = 0; danceBtn(); netT = 0;
}
function leaveVenue() { select(null); inside = null; room.close(); $('venue').hidden = $('vpanel').hidden = true; document.body.classList.remove('inside'); for (const a of peers.values()) a.label(); netT = 0; venue = null; venT = 0; }
function orderItem(m) {
  const g = inside.me, v = inside.v; if (g.order) return toast('Ya viene lo que has pedido'); if (S.coins < m.p) return toast(`Te faltan ${m.p - S.coins} monedas`);
  if (v.seats[g.seat].dance) sit(false); S.coins -= m.p; save(); drawQuest(); v.order(g, m); inside.o = m.id; inside.on++; netT = 0; toast(m.p ? `${m.n}: ahora te lo traen` : 'Marchando un vaso de agua');
}
function sit(dance, near) { const { v, me: g } = inside, i = v.freeSeat(dance, g, near); if (i < 0) return toast(dance ? 'La pista está llena' : 'No queda ningún sitio libre'); v.go(g, i); if (v.seats[i].dance) { inside.o = ''; progress('dance', 1); } danceBtn(); netT = 0; }
function danceBtn() { const { v, me: g } = inside, d = v.seats[g.seat]?.dance; $('vdance').hidden = v.kind !== 'disco'; $('vdance').textContent = d ? 'Sentarme' : 'Bailar en la pista'; $('vdance').onclick = () => sit(!d); }
function syncRoom(now) { // los jugadores reales que están en el mismo local
  const { v, q } = inside; for (const a of peers.values()) {
    const g = v.guests.get(a.id); if (a.l !== q.key) { if (g) v.leave(a.id); continue; } const k = JSON.stringify(a.look), s = a.s % v.seats.length; let h = g;
    if (!g || g.key !== k) { if (g) v.leave(a.id); h = v.guest(a.id, a.look, s, now || !!g); a.fresh = !!a.o; } else if (g.seat !== s) v.go(g, s);
    h.phone = a.phone; if (a.fresh) { a.fresh = false; if (a.o && !v.seats[s].dance) v.order(h, a.o); }
    if (inside.me && s === inside.me.seat && a.id < net.id) sit(!!v.seats[s].dance);   // si dos eligen el mismo sitio a la vez, uno se cambia
  }
  for (const id of v.guests.keys()) if (id !== 'me' && !id.startsWith('sim') && !peers.has(id)) v.leave(id);
}
let hudT = 0, selF = ''; function hudTick(now) { // menú de persona y botón de voz al día
  if (now - hudT < 400) return; hudT = now; $('voice').hidden = mates().length < 2;   // con una sola persona se habla desde su menú
  if (!sel) return;
  if (sel !== me && (sel.kind === 'peer' && !peers.has(sel.id) || dist(sel) > CFG.hear)) return select(null); const f = friends.get(sel.id) + sel.name; if (f !== selF) { selF = f; if (!talking) drawSel(); }
}
function stepInside(dt, now) {
  const { v } = inside; syncRoom(); if (inside.me.key !== JSON.stringify(S.look)) v.redress(inside.me, S.look); inside.me.phone = me.phone; v.pad = open ? (innerWidth < 900 ? $(open)?.offsetHeight || 0 : 0) : innerWidth < 900 ? $('vpanel').offsetHeight : 0; v.tick(dt);
  for (const a of [me, ...peers.values()]) { const g = v.guests.get(a === me ? 'me' : a.id), q = g && v.screen(g); a.tag.hidden = !q; if (q) { a.tag.style.transform = `translate(${q[0]}px,${q[1]}px) translate(-50%,-100%)`; a.tag.style.zIndex = 500; } }
  if (net) netTick(now); $('recam').hidden = true; hudTick(now);
}
$('vout').onclick = leaveVenue;
{ const c = $('venue'), at = new Map(); let gap = 0, t0 = null;
  c.onpointerdown = e => { t0 = at.size ? null : [e.clientX, e.clientY]; at.set(e.pointerId, [e.clientX, e.clientY]); c.setPointerCapture(e.pointerId); };
  c.onpointermove = e => { const p = at.get(e.pointerId); if (!p || !inside) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; at.set(e.pointerId, [e.clientX, e.clientY]); if (at.size === 1) return room.turn(dx, dy); const [a, b] = [...at.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) room.zoomBy(d / gap); gap = d; };
  c.onpointerup = c.onpointercancel = e => {
    at.delete(e.pointerId); gap = 0; if (!t0 || !inside || e.type !== 'pointerup' || open || Math.hypot(e.clientX - t0[0], e.clientY - t0[1]) > 8) return;
    const a = personAt(e.clientX, e.clientY); if (a) return select(a); if (sel) return select(null);
    const f = room.pick(e.clientX, e.clientY); if (!f) return; const near = room.seats.map((s, i) => [Math.hypot(s.x - f[0], s.z - f[1]), s]).sort((a, b) => a[0] - b[0])[0]; if (near[0] < 1.3) sit(!!near[1].dance, f);
  };
  c.addEventListener('wheel', e => { e.preventDefault(); if (inside) room.zoomBy(Math.exp(-clamp(e.deltaY * (e.deltaMode ? 30 : 1), -300, 300) * .0015)); }, { passive: false });
}

// ---------- Inicio: mapa de España ----------
const cityOf = id => { const c = CITIES[id]; return { name: c.name, lng: c.lng, lat: c.lat, spot: c.spot, cid: id, ...(live ? {} : { pack: id }) }; };   // con el mapa en vivo no hacen falta los mapas incluidos
let choice = S.home && !S.home.pack && !S.home.cid ? S.home : cityOf(S.city);
const PX = (lng, lat) => lat < 30 ? [(lng + 18.4) * .8 - .1, (30.2 - lat) * .95 + 6.4] : [(lng + 9.6) * .77, 43.95 - lat]; // Canarias en recuadro
const UN = (x, y) => y > 6.45 && x < 4.3 ? [(x + .1) / .8 - 18.4, 30.2 - (y - 6.4) / .95] : [x / .77 - 9.6, 43.95 - y];
const VB = [-.2, -.1, 11.4, 8.9];
function drawSpain() {
  const s = `<svg viewBox="${VB.join(' ')}" role="img" aria-label="Mapa de España"><path d="${SPAIN.map(p => 'M' + p.map(c => PX(...c).map(v => v.toFixed(2)).join(' ')).join('L') + 'Z').join('')}"/><rect x="-.1" y="6.55" width="4.300" height="2.200" rx=".2"/></svg>`;
  $('spain').innerHTML = s; const put = (e, lng, lat) => { const [x, y] = PX(lng, lat); e.style.left = (x - VB[0]) / VB[2] * 100 + '%'; e.style.top = (y - VB[1]) / VB[3] * 100 + '%'; $('spain').append(e); };
  for (const id in CITIES) { const c = CITIES[id], b = el('button', choice.cid === id ? 'on' : '', c.name); b.type = 'button'; b.onclick = e => { e.stopPropagation(); placed = 'mapa'; choose(cityOf(id)); }; put(b, c.lng, c.lat); }
  if (!choice.cid) put(el('i', 'pin'), choice.lng, choice.lat);
  $('where').textContent = (choice.cid ? `${choice.name}, ${choice.spot}.` : `${choice.name}.`) + (live ? ' Toca cualquier punto de España para empezar ahí.' : ' En esta prueba hay cinco ciudades.');
}
$('spain').onclick = e => { if (!live) return; const r = $('spain').firstChild.getBoundingClientRect(), [x, y] = UN(VB[0] + (e.clientX - r.left) / r.width * VB[2], VB[1] + (e.clientY - r.top) / r.height * VB[3]); if (!inSpain(x, y)) return toast('Por ahora el juego solo funciona en España'); pickTown(x, y); };
let picking = 0;
async function pickTown(lng, lat) { // en el mapa pequeño se toca a ojo: se empieza en la población más cercana, no en mitad del campo
  const n = ++picking; $('where').textContent = 'Buscando la población más cercana…'; $('play').disabled = true;
  const t = await nearestTown(liveUrl, lng, lat, inSpain).catch(() => null); if (n !== picking) return; $('play').disabled = false;
  if (t) { placed = 'mapa'; choose(t); } else { drawSpain(); toast('No hay ninguna población cerca. Toca otro punto.'); }
}
async function go(c) {
  home = c; setHome(c.lng, c.lat); P.x = P.y = N.x = N.y = 0; gridAt = null; coins = []; lines = []; bots.forEach(b => { b.x = b.y = 1e6; b.l = null; });
  streets.reset(); pois = []; map.jumpTo({ center: [c.lng, c.lat] }); map.setStyle(style(), { diff: false });
}
function choose(c) { picking++; $('play').disabled = false; choice = c; drawSpain(); go(c); }
// ---------- Permisos y entrada ----------
let placed = '';   // cómo se ha elegido el sitio: 'gps', 'mapa' o 'enlace'
const perm = (id, st) => { const b = $(id); b.classList.toggle('ok', st === 'ok'); b.lastElementChild.textContent = { ok: 'Permitido', no: 'Sin permiso', wait: 'Un momento…' }[st] || 'Permitir'; };
const pickMap = on => { $('pick').hidden = !on; };
async function useGps() {
  perm('gps', 'wait'); let c; try { c = await locate(); } catch { perm('gps', 'no'); pickMap(true); toast('No se puede leer tu ubicación. Dale permiso en el navegador o elige un sitio en el mapa.'); return false; }
  await liveReady; const far = !inSpain(c.longitude, c.latitude); if (far || !live) { perm('gps', far ? 'no' : ''); pickMap(true); toast(far ? 'Por ahora el juego solo funciona en España. Elige un sitio en el mapa.' : 'No llega el mapa de tu zona. Elige una de las cinco ciudades.'); return false; }
  // nadie debe poder deducir dónde vives: se empieza a unos cientos de metros, siempre con el mismo desvío
  if (!S.off) { const a = Math.random() * 6.28319, d = 300 + Math.random() * 400; S.off = [Math.cos(a) * d / 111320, Math.sin(a) * d / 111320]; save(); }
  const p = { name: 'Cerca de ti', lng: c.longitude + S.off[0] / Math.cos(c.latitude / 57.2958), lat: c.latitude + S.off[1] }, h = S.home, near = h?.name === p.name && Math.hypot((h.lng - p.lng) * Math.cos(p.lat / 57.2958), h.lat - p.lat) * 111.32 < 1.5;
  choose(near ? h : p); placed = 'gps'; perm('gps', 'ok'); return true;   // si no te has movido, sigues donde lo dejaste
}
$('gps').onclick = useGps; $('micb').onclick = async () => { perm('micb', 'wait'); perm('micb', await askMic() ? 'ok' : 'no'); };
for (const [id, name] of [['gps', 'geolocation'], ['micb', 'microphone']]) navigator.permissions?.query({ name }).then(p => { if (p.state === 'granted') perm(id, 'ok'); if (p.state === 'denied') perm(id, 'no'); }).catch(() => {});
function drawPresets() {
  PRESETS.forEach(([n, look], i) => {
    const b = el('button', S.pre === i ? 'on' : ''); b.type = 'button'; b.setAttribute('aria-label', (look.body === 1 ? 'Mujer: ' : 'Hombre: ') + n); b.append(photo(look));
    b.onclick = () => { S.pre = i; S.look = { ...look }; for (const [k, set] of PIECES) if (!has(k, look[k], set)) S.owned.push(k + ':' + look[k]); save(); me.dress({ ...S.look }, ''); $$('.pre button').forEach(q => q.classList.toggle('on', q === b)); }; $(look.body === 1 ? 'women' : 'men').append(b);
  });
}
drawPresets();
async function livePois() { // en vivo, los lugares salen del propio mapa cargado
  await new Promise(r => { const t = setTimeout(r, 9000), f = () => map.getSource('omt') && map.isSourceLoaded('omt') ? (clearTimeout(t), r()) : setTimeout(f, 200); f(); });
  const K = { museum: 'museo', monument: 'monumento', attraction: 'lugar', castle: 'castillo', theatre: 'teatro', stadium: 'estadio', park: 'parque', garden: 'parque', place_of_worship: 'lugar', town_hall: 'lugar', library: 'lugar' };
  return map.querySourceFeatures('omt', { sourceLayer: 'poi' }).map(f => [f.properties['name:es'] || f.properties.name, K[f.properties.class] || K[f.properties.subclass], ...f.geometry.coordinates]).filter(p => p[0] && p[1]);
}
$('name').value = S.name; $('name').oninput = e => { S.name = e.target.value.trim(); save(); };
$('play').onclick = async () => {
  S.name = $('name').value.trim(); if (!S.name) { $('name').focus(); return toast('Ponle un nombre a tu avatar'); }
  if (!PRESETS[S.pre]) { $('men').scrollIntoView({ block: 'center' }); return toast('Elige tu avatar'); }
  $('play').disabled = true; sound(); if (!placed && !await useGps()) { $('play').disabled = false; return; }
  $('play').disabled = true; perm('micb', await askMic() ? 'ok' : 'no'); if (mic) voiceOn(true);
  $('play').disabled = true; me.name = S.name; me.label(); const same = S.home && S.home.lng === choice.lng && S.home.lat === choice.lat; S.home = choice; if (choice.cid) S.city = choice.cid;
  if (same && S.pos) { const q = toM(...S.pos); if (Math.hypot(...q) <= S.radius * 1000) { [P.x, P.y] = q; N.x = P.x; N.y = P.y; streets.free = true; } }
  else { const a = Math.random() * 6.28319, d = 10 + Math.random() * 35; P.x = N.x = Math.cos(a) * d; P.y = N.y = Math.sin(a) * d; }   // para no aparecer todos en el mismo punto
  try { pois = choice.cid ? await json(`tiles/${choice.cid}/pois.json`) : await livePois(); } catch { pois = []; }
  if (!bots.length) makeBots(); showPois(); await newDay(); gridAt = null; $('play').disabled = false; mode = 'play'; show(''); P.h = view.b; me.dress({ ...S.look }, S.riding ? S.car : ''); rideBtn(); me.emote = '';
  save(); connect();
};
// ---------- Juegos en grupo ----------
const juegos = new Juegos({
  $, el, toast, abrir: () => show('juego'), cerrar: () => show(mode === 'start' ? 'start' : ''), abierto: () => open === 'juego', nombre: () => S.name, ponNombre: n => { S.name = n; $('name').value = n; me.name = n; me.label(); save(); },
  cerca: () => [...peers.values()].filter(a => a.j && dist(a) < 150).map(a => ({ nombre: a.name, code: a.j[0], n: a.j[1] })), conectado: () => mode === 'play' && !!net, sitio: () => inside?.q.name || '', cambio: () => { netT = 0; }
});
$('juegob').onclick = () => juegos.boton();
{ // enlace de invitación: ?ir=longitud,latitud
  const [x, y] = (new URLSearchParams(location.search).get('ir') || '').split(',').map(Number);
  if (Number.isFinite(x) && Number.isFinite(y) && inSpain(x, y)) { history.replaceState(null, '', location.pathname); liveReady.then(() => { if (live) { placed = 'enlace'; $('gps').hidden = true; choose({ name: 'Punto de encuentro', lng: x, lat: y }); toast('Te han invitado. Entra y aparecerás a su lado.'); } else toast('No llega el mapa del punto de encuentro. Prueba a recargar.'); }); }
}
liveReady.then(() => { if (live && choice.pack && mode === 'start') choose(cityOf(choice.cid)); else drawSpain(); }); drawSpain(); drawQuest(); show('start'); juegos.enlace(); requestAnimationFrame(frame);
window.RealLive = { juegos, streets, N, enterVenue, get inside() { return inside; }, SCALE: () => SCALE, S, P, J, map, view, step, get bots() { return bots; }, get coins() { return coins; }, get peers() { return peers; }, friends, get net() { return net; }, toM, target };
