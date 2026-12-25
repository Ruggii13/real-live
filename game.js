import { T, person, animate, vehicle, coinMesh, beacon, SKIN, HAIR } from './avatars.js';
import { City, floor, cut, ROADW } from './city.js';

const $ = i => document.getElementById(i), $$ = q => [...document.querySelectorAll(q)];
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const rnd = seed => () => (seed = Math.imul(seed ^ seed >>> 15, 2246822519) + 0x6d2b79f5 | 0, ((seed ^ seed >>> 14) >>> 0) / 4294967296);
const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), turn = (a, b) => ((b - a + 540) % 360 + 360) % 360 - 180;
const json = u => fetch(u).then(r => { if (!r.ok) throw Error(u); return r.json(); });

// ---------- Ajustes del juego: aquí se cambia el equilibrio ----------
const CFG = { walk: 5, near: 9, hear: 150, coin: 5, coinReach: 2, visitReach: 55, speeds: { patinete: 12, utilitario: 22, suv: 24, deportivo: 34 } };
const LIVE_TILES = 'https://tiles.openfreemap.org/planet';   // mapa de toda España, gratuito y sin clave
const PHOTO = 'https://www.ign.es/wmts/pnoa-ma?layer=OI.OrthoimageCoverage&style=default&tilematrixset=GoogleMapsCompatible&Service=WMTS&Request=GetTile&Version=1.0.0&Format=image/jpeg&TileMatrix={z}&TileCol={x}&TileRow={y}';   // ortofoto del IGN, CC BY 4.0
const SHIRTS = [['#f2553d', 'Coral', 0], ['#0f8fb3', 'Azulejo', 40], ['#2f8f63', 'Retiro', 40], ['#ffd23f', 'Sol', 60], ['rayas', 'Marinera', 120], ['traje', 'Traje', 250]];
const PANTS = [['#284b8f', 'Vaquero', 0], ['#3a1238', 'Negro', 30], ['#d8b48a', 'Beige', 45], ['#c23a6b', 'Frambuesa', 60]];
const HATS = [['', 'Sin nada', 0], ['gorra', 'Gorra', 80], ['cordobes', 'Cordobés', 180], ['corona', 'Corona', 900]];
const EXTRA = [['', 'Sin nada', 0], ['gafas', 'Gafas de sol', 90], ['mochila', 'Mochila', 110]];
const CARS = [['', 'A pie', 0], ['patinete', 'Patinete', 300], ['utilitario', 'Utilitario', 700], ['suv', 'Todoterreno', 1400], ['deportivo', 'Deportivo', 2600]];
const SHOP = { Aspecto: null, Camisetas: ['shirt', SHIRTS], Pantalones: ['pants', PANTS], Cabeza: ['hat', HATS], Extras: ['extra', EXTRA], Vehículos: ['car', CARS] };
const LOOK0 = { skin: 1, hair: 0, style: 0, shirt: '#f2553d', pants: '#284b8f', hat: '', extra: '' };

// ---------- Partida guardada en este navegador ----------
const KEY = 'real-live:v1';
let S = { name: '', look: { ...LOOK0 }, owned: [], coins: 150, car: '', riding: false, streak: 0, last: '', day: null, home: null, city: 'madrid', pos: null, radius: 5, adult: false };
try { S = { ...S, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };
const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };

const CITIES = await json('tiles/cities.json'), SPAIN = await json('tiles/spain.json');
let live = false, liveUrl = '', photo = false;
const liveReady = fetch(LIVE_TILES).then(r => r.json()).then(j => { liveUrl = j.tiles[0]; live = true; }).catch(() => {});
const photoReady = fetch(PHOTO.replace('{z}', 6).replace('{x}', 31).replace('{y}', 24)).then(r => { photo = r.ok; }).catch(() => {});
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
const ROADS = Object.keys(ROADW).filter(k => k !== 'path');
const style = () => {
  const px = z => 512 * 2 ** z / (40075016 * Math.cos(home.lat / 57.2958)), real = (extra = 0, k = 1) => ['match', ['get', 'class'], ...Object.entries(ROADW).flatMap(([c, w]) => [c, (w + extra) * k]), 5 * k];
  const wide = (extra = 0) => ['interpolate', ['exponential', 2], ['zoom'], 11, ['match', ['get', 'class'], ['motorway', 'trunk'], 2.4, 'primary', 1.6, .35], 15, real(extra, px(15)), 24, real(extra, px(24))], m = w => ['interpolate', ['exponential', 2], ['zoom'], 11, Math.max(.4, w * px(11)), 15, w * px(15), 24, w * px(24)];
  return {
    version: 8, sources: { omt: home.pack ? packed(home.pack) : { type: 'vector', url: LIVE_TILES }, zone: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } }, ...(photo ? { photo: { type: 'raster', tiles: [PHOTO], tileSize: 256, maxzoom: 19 } } : {}) },
    sky: { 'sky-color': '#4f8fc9', 'horizon-color': '#cfe0ea', 'fog-color': '#cbd9e1', 'sky-horizon-blend': .75, 'horizon-fog-blend': .8, 'fog-ground-blend': .55 },
    layers: [
      { id: 'bg', type: 'background', paint: { 'background-color': '#bdb7ac' } },
      L('use', 'fill', 'landuse', { 'fill-color': ['match', ['get', 'class'], ['school', 'university', 'college', 'hospital'], '#c3b8a8', ['pitch', 'track', 'stadium'], '#5f8a52', ['playground'], '#c2a883', ['cemetery'], '#8c9a78', ['railway'], '#8f8a83', '#bdb7ac'] }),
      L('green', 'fill', 'landcover', { 'fill-color': ['match', ['get', 'class'], ['wood'], '#5d7344', ['grass'], '#74894f', ['farmland'], '#a99f6c', ['sand'], '#d8c69c', '#8f9a6c'] }),
      L('water', 'fill', 'water', { 'fill-color': '#3f6f80' }),
      L('river', 'line', 'waterway', { 'line-color': '#3f6f80', 'line-width': m(5) }),
      L('path', 'line', 'transportation', { 'line-color': '#cdbfa6', 'line-width': m(2.4) }, { layout: ln, filter: ['all', surf, cls('path')] }),
      L('walk', 'line', 'transportation', { 'line-color': '#a9a59d', 'line-width': wide(5) }, { layout: ln, filter: ['all', surf, cls('primary', 'secondary', 'tertiary', 'minor')], minzoom: 15 }),
      L('kerb', 'line', 'transportation', { 'line-color': '#d6d2c9', 'line-width': wide(.45) }, { layout: ln, filter: ['all', surf, cls('primary', 'secondary', 'tertiary', 'minor')], minzoom: 15 }),
      L('road', 'line', 'transportation', { 'line-color': ['interpolate', ['linear'], ['zoom'], 14, '#e9e5dc', 16, '#5c5d60'], 'line-width': wide() }, { layout: ln, filter: ['all', surf, cls(...ROADS)] }),
      L('mark', 'line', 'transportation', { 'line-color': '#e8e6df', 'line-width': m(.16), 'line-dasharray': [14, 22] }, { filter: ['all', surf, cls('motorway', 'trunk', 'primary', 'secondary', 'tertiary')], minzoom: 17 }),
      L('rail', 'line', 'transportation', { 'line-color': '#6b625a', 'line-width': m(1.6) }, { filter: ['all', surf, cls('rail')] }),
      ...(photo ? [{ id: 'photo', type: 'raster', source: 'photo', paint: { 'raster-opacity': ['interpolate', ['linear'], ['zoom'], 20, 1, 21.5, .6] } }] : []),
      L('foot', 'fill', 'building', { 'fill-color': '#b08a72', 'fill-opacity': photo ? 0 : ['interpolate', ['linear'], ['zoom'], 16.5, .9, 18, 0] }, { minzoom: 13 }),
      { id: 'mask', type: 'fill', source: 'zone', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': '#1d2230', 'fill-opacity': .5 } },
      { id: 'ring', type: 'line', source: 'zone', filter: ['==', ['geometry-type'], 'LineString'], paint: { 'line-color': '#f2553d', 'line-width': 5 } },
      L('names', 'symbol', 'transportation_name', { 'text-color': '#fff', 'text-halo-color': 'rgba(30,30,34,.85)', 'text-halo-width': 1.6 }, { minzoom: 14.5, layout: { 'symbol-placement': 'line', 'text-field': ['get', 'name'], 'text-font': ['Nunito'], 'text-size': ['interpolate', ['linear'], ['zoom'], 15, 12, 19, 17, 22, 30], 'text-pitch-alignment': 'map' } }),
      L('places', 'symbol', 'place', { 'text-color': '#1d2230', 'text-halo-color': '#fff', 'text-halo-width': 2 }, { maxzoom: 15, filter: cls('suburb', 'quarter', 'town', 'village', 'neighbourhood'), layout: { 'text-field': ['get', 'name'], 'text-font': ['Nunito'], 'text-size': 14, 'symbol-sort-key': ['coalesce', ['get', 'rank'], 99] } })
    ]
  };
};

let home = S.home || { ...CITIES[S.city], pack: S.city };
if (!CITIES[S.city]) S.city = 'madrid';
setHome(home.lng, home.lat);
const map = new maplibregl.Map({ container: 'map', style: style(), center: [home.lng, home.lat], zoom: 21, pitch: 70, minZoom: 11, maxZoom: 24, maxPitch: 82, interactive: false, attributionControl: false, pixelRatio: Math.min(devicePixelRatio, 2), canvasContextAttributes: { antialias: true }, fadeDuration: 0, localIdeographFontFamily: 'Nunito,sans-serif' });

// ---------- Mundo 3D ----------
const scene = new T.Scene(), world = new T.Group(); world.rotation.x = Math.PI / 2; scene.add(world);
scene.add(new T.HemisphereLight('#cfe2f5', '#a39684', 2.5)); scene.fog = new T.Fog('#cbd9e1', 170, 560);
const sun = new T.DirectionalLight('#ffe9c9', 3); sun.position.set(-85, -70, 105); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .12;
Object.assign(sun.shadow.camera, { left: -95, right: 95, top: 95, bottom: -95, near: 1, far: 420 }); scene.add(sun, sun.target);
const ground = floor(); world.add(ground);
const city = new City(world, getTile, toM);
const cam = new T.Camera(); let gl3;
const SCALE = 1.25;   // un poco más grandes que la realidad para que se vean en el móvil
const P = { x: 0, y: 0, h: 0, v: 0, emote: '', until: 0 };
let viewM = null;
class Actor {
  constructor(name, look, kind) { Object.assign(this, { name, kind, x: 0, y: 0, h: 0, v: 0, emote: '', until: 0, car: '' }); this.g = new T.Group(); this.g.scale.setScalar(SCALE); world.add(this.g); this.tag = el('div', 'tag ' + kind); this.said = el('em'); this.said.hidden = true; this.lab = el('span'); this.tag.append(this.said, this.lab); $('tags').append(this.tag); this.dress(look, ''); this.label(); }
  label() { this.lab.textContent = this.kind === 'bot' ? this.name + ' · simulado' : this.name; }
  dress(look, car) {
    this.key = JSON.stringify(look) + car; this.look = look; this.car = car; this.g.clear();
    this.p = person(look); this.g.add(this.p); this.c = vehicle(car);
    if (this.c) { this.g.add(this.c); const u = this.c.userData; this.p.visible = u.open; this.p.position.y = u.seat; this.g.scale.setScalar(u.open ? SCALE : 1.12); } else this.g.scale.setScalar(SCALE);
  }
  say(t) { this.said.textContent = t; this.said.hidden = false; clearTimeout(this.st); this.st = setTimeout(() => this.said.hidden = true, 6500); }
  tick(dt, ox, oy) {
    const far = Math.hypot(this.x - ox, this.y - oy) > 450; this.g.visible = !far;
    this.g.position.set(this.x - ox, 0, -(this.y - oy)); this.g.rotation.y = Math.PI - this.h * Math.PI / 180;
    if (far) return;
    if (this.emote && performance.now() > this.until) this.emote = '';
    animate(this.p, dt, this.c ? 0 : this.v, this.emote, this.c?.userData.open);
    if (this.c) for (const w of this.c.userData.wheels) w.rotation.x += this.v * dt * 1.6;
  }
  place(ox, oy, show) {
    const d = Math.hypot(this.x - ox, this.y - oy), q = show && d < 60 && proj(this.x - ox, this.y - oy, this.c && !this.c.userData.open ? 2.4 : 2.75);
    this.tag.hidden = !q; if (q) { this.tag.style.transform = `translate(${q[0]}px,${q[1]}px) translate(-50%,-100%)`; this.tag.style.zIndex = 500 - (d | 0); }
  }
  remove() { world.remove(this.g); this.tag.remove(); }
}
const v4 = new T.Vector4();
const proj = (x, y, z) => { if (!viewM) return null; v4.set(x, y, z, 1).applyMatrix4(viewM); if (v4.w <= 0) return null; const c = map.getContainer(), sx = (v4.x / v4.w + 1) / 2 * c.clientWidth, sy = (1 - v4.y / v4.w) / 2 * c.clientHeight; return sx < -90 || sx > c.clientWidth + 90 || sy < -60 || sy > c.clientHeight + 90 ? null : [sx, sy]; };

const me = new Actor(S.name || 'Tú', S.look, 'me');
const COINS = 80, coinI = coinMesh(COINS); world.add(coinI);
const beam = beacon(); beam.visible = false; world.add(beam);
const goal = el('div', 'tag goal'), goalT = el('span'); goal.append(goalT); goal.hidden = true; $('tags').append(goal);
const m4 = new T.Matrix4(), ml = new T.Matrix4();
const layer3d = {
  id: 'actors', type: 'custom', renderingMode: '3d',
  onAdd(_, gl) { gl3 = new T.WebGLRenderer({ canvas: map.getCanvas(), context: gl, antialias: true }); gl3.autoClear = false; gl3.shadowMap.enabled = true; gl3.shadowMap.type = T.PCFSoftShadowMap; gl3.toneMapping = T.ACESFilmicToneMapping; gl3.toneMappingExposure = 1.12; },
  render(gl, a) {
    m4.fromArray(a.defaultProjectionData.mainMatrix);
    ml.makeTranslation(H.x + P.x * unit, H.y - P.y * unit, 0).scale(new T.Vector3(unit, -unit, unit));
    viewM = cam.projectionMatrix.copy(m4.multiply(ml)).clone();
    if (mode === 'over') return;
    const q = v4.set(0, 0, 1.2, 1).applyMatrix4(viewM), r = gl.getParameter(gl.DEPTH_RANGE), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight; // abre un hueco en los edificios que tapan al avatar
    cut.me.value.set((q.x / q.w + 1) / 2 * w, (q.y / q.w + 1) / 2 * h, r[0] + (q.z / q.w + 1) / 2 * (r[1] - r[0])); cut.r.value = h * .17;
    gl3.resetState(); gl3.render(scene, cam);
  }
};
map.on('style.load', () => { if (!map.getLayer('actors')) map.addLayer(layer3d, 'places'); zone(); });
function zone() {
  const c = [], R = S.radius * 1000; for (let i = 0; i <= 96; i++) { const a = i / 96 * 6.28319, q = toLL(Math.cos(a) * R, Math.sin(a) * R); c.push([q.lng, q.lat]); }
  const o = [[home.lng - 1, home.lat - 1], [home.lng + 1, home.lat - 1], [home.lng + 1, home.lat + 1], [home.lng - 1, home.lat + 1], [home.lng - 1, home.lat - 1]];
  map.getSource('zone')?.setData({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [o, c] } }, { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: c } }] });
}

// ---------- Calles cercanas: monedas y paseos ----------
let lines = [], coins = [], gridAt = null, gridT = 0;
function readStreets() {
  const all = city.lines; if (!all.length) return; lines = []; const spots = new Map(), day = today();
  for (const l of all) {
    const p = l.p; if (!/^(minor|tertiary|secondary|service|path)$/.test(l.cl) || !p.some(q => Math.hypot(q[0] - P.x, q[1] - P.y) < 260)) continue;
    let len = 0, next = 12; for (let i = 1; i < p.length; i++) {
      const dx = p[i][0] - p[i - 1][0], dy = p[i][1] - p[i - 1][1], s = Math.hypot(dx, dy);
      while (len + s > next) { const k = (next - len) / s, x = p[i - 1][0] + dx * k, y = p[i - 1][1] + dy * k; next += 22; const id = `${Math.round(x / 9)},${Math.round(y / 9)}`; if (!spots.has(id) && hash(id + day) % 100 < 45) spots.set(id, [x, y, id]); }
      len += s;
    }
    if (len > 35) lines.push(l);
  }
  if (!lines.length) return;
  if (!gridAt && inside(P.x, P.y)) { // nunca se empieza dentro de un edificio: a la calle más cercana
    let b = null, m = 1e9; for (const l of lines) for (let d = 0; d <= l.len; d += 4) { const q = at(l, d), e = Math.hypot(q[0] - P.x, q[1] - P.y); if (e < m && !inside(q[0], q[1])) { m = e; b = q; } }
    if (b) [P.x, P.y] = b;
  }
  if (!gridAt) { // cámara inicial: detrás despejado y calle larga por delante
    let best = 1e9; for (let a = 0; a < 360; a += 15) { const s = Math.sin(a / 57.2958), c = Math.cos(a / 57.2958); let k = 0; for (let d = 4; d < 28; d += 4) if (inside(P.x - s * d, P.y - c * d)) { k += 30 - d; } let f = 6; while (f < 120 && !inside(P.x + s * f, P.y + c * f)) f += 6; k += Math.abs(75 - f) / 4; if (k < best) { best = k; view.b = a; } } P.h = view.b;
  }
  coins = [...spots.values()].filter(c => !S.day.got.includes(c[2]) && Math.hypot(c[0] - P.x, c[1] - P.y) > 3); gridAt = [P.x, P.y];
}
const at = (l, d) => { for (let i = 1; i < l.p.length; i++) { const dx = l.p[i][0] - l.p[i - 1][0], dy = l.p[i][1] - l.p[i - 1][1], s = Math.hypot(dx, dy); if (d <= s || i === l.p.length - 1) { const k = s ? clamp(d / s, 0, 1) : 0; return [l.p[i - 1][0] + dx * k, l.p[i - 1][1] + dy * k, Math.atan2(dx, dy) * 57.2958]; } d -= s; } };
const inside = (x, y) => city.inside(x, y);

// ---------- Vecinos simulados ----------
const BOTS = [['Lucía', 0, 2, 1, '#ffd23f', '', 'gafas'], ['Iker', 1, 0, 0, '#2f8f63', 'gorra', ''], ['Amina', 3, 0, 3, 'rayas', '', 'mochila'], ['Pau', 0, 1, 0, '#0f8fb3', '', ''], ['Carmen', 2, 0, 2, '#c23a6b', '', ''], ['Yago', 1, 4, 0, 'traje', 'cordobes', ''], ['Noa', 4, 0, 3, '#f2553d', '', 'gafas'], ['Leo', 2, 3, 1, 'rayas', 'gorra', 'mochila']];
let bots = [];
const makeBots = () => { bots = BOTS.map(([n, skin, hair, style, shirt, hat, extra], i) => { const b = new Actor(n, { skin, hair, style, shirt, pants: PANTS[i % 4][0], hat, extra }, 'bot'); b.id = 'bot-' + n; b.sp = 1.6 + i % 3 * .5; b.x = b.y = 1e6; return b; }); };
function botTick(b, dt, i) {
  const d = Math.hypot(b.x - P.x, b.y - P.y);
  if (d > 190 && lines.length) { const near = i < 4 ? 45 : 160, ok = lines.filter(l => { const e = Math.hypot(l.p[0][0] - P.x, l.p[0][1] - P.y); return e < near && e > 6; }), pool = ok.length ? ok : lines; b.l = pool[Math.random() * pool.length | 0]; b.d = Math.random() * b.l.len; b.dir = Math.random() < .5 ? 1 : -1; }
  if (!b.l) return;
  if (b === talk && open === 'chat' && d < CFG.near * 2) { b.v = 0; b.h = Math.atan2(P.x - b.x, P.y - b.y) * 57.2958; return; }
  if (b.emote) { b.v = 0; return; }
  b.v = b.sp; b.d += b.sp * b.dir * dt; if (b.d < 0 || b.d > b.l.len) { b.dir *= -1; b.d = clamp(b.d, 0, b.l.len); }
  const q = at(b.l, b.d), h = q[2] + (b.dir < 0 ? 180 : 0), side = b.l.cl === 'path' ? .4 : b.l.w / 2 + 1.3; b.x = q[0] + Math.cos(h / 57.2958) * side; b.y = q[1] - Math.sin(h / 57.2958) * side; b.h += turn(b.h, h) * Math.min(1, dt * 7);
}
function botAnswer(b, t) {
  const s = t.toLowerCase(), m = S.day.list.find(q => !q.done);
  const pick = (...a) => a[Math.random() * a.length | 0];
  if (/hola|buenas|hey|qué tal|que tal/.test(s)) return pick(`¡Hola, ${S.name}! ¿Dando una vuelta por ${home.name}?`, `¡Buenas, ${S.name}! Hoy hay muchas monedas por aquí.`);
  if (/misi|hacer|ayuda/.test(s)) return m ? `Te queda "${m.t}". Sigue la flecha de arriba si es un lugar.` : 'Ya has terminado las misiones de hoy. Vuelve mañana y no pierdas la racha.';
  if (/coche|moto|patinete|tienda|ropa/.test(s)) return 'En la tienda hay un patinete por 300 monedas. Con dos o tres misiones lo tienes.';
  if (/moned|dinero/.test(s)) return 'Las monedas están en las calles. Pasa por encima y son tuyas.';
  if (/bail/.test(s)) { b.emote = 'dance'; b.until = performance.now() + 4000; return '¡Venga, a bailar!'; }
  if (/adi|luego|chao/.test(s)) return pick('¡Hasta luego!', 'Nos vemos por el barrio.');
  if (/bot|real|persona|simulad/.test(s)) return 'Soy un vecino simulado. Si otra persona abre el juego en esta ciudad, la verás andando por aquí.';
  return pick('Cuéntame más.', 'Yo suelo pasear por esta calle.', `Me gusta ${home.name}, siempre hay algo que ver.`, '¿Has mirado tus misiones de hoy?');
}

// ---------- Otros jugadores conectados ----------
let room = null, net = null, peers = new Map(), netT = 0; const muted = new Set();
const str = (v, n) => typeof v === 'string' ? v.slice(0, n) : '', num = v => Number.isFinite(v) ? v : 0;
const cleanLook = l => { l = l && typeof l === 'object' ? l : {}; const f = (v, set) => set.some(q => q[0] === v) ? v : set[0][0]; return { skin: num(l.skin) | 0, hair: num(l.hair) | 0, style: num(l.style) | 0, shirt: f(l.shirt, SHIRTS), pants: f(l.pants, PANTS), hat: f(l.hat, HATS), extra: f(l.extra, EXTRA) }; };
const placeId = () => home.pack || `z-${Math.round(home.lng * 10) + 2000}-${Math.round(home.lat * 10)}`;
async function connect() {
  room ||= await window.claude?.use?.('room').catch?.(() => null); if (!room) return netText();
  await net?.leave().catch(() => {}); for (const a of peers.values()) a.remove(); peers.clear();
  try { net = await room.join(placeId()); } catch { net = null; return netText(); }
  const lost = () => { net = null; for (const a of peers.values()) a.remove(); peers.clear(); netText(); };
  net.onPeers(({ peers: all, left }) => {
    for (const q of left) { peers.get(q.peer)?.remove(); peers.delete(q.peer); }
    for (const q of all) {
      if (q.sameTab || q.kind !== 'viewer') continue; const d = q.presence; if (!Number.isFinite(d.lng) || !Number.isFinite(d.lat)) continue;
      let a = peers.get(q.peer); const look = cleanLook(d.look), car = CARS.some(c => c[0] === d.car) ? d.car : '', [x, y] = toM(d.lng, d.lat);
      if (!a) { a = new Actor('Jugador', look, 'peer'); a.id = q.peer; a.x = x; a.y = y; peers.set(q.peer, a); toast(`${str(d.n, 16) || 'Alguien'} está en tu zona`); }
      a.tx = x; a.ty = y; a.th = num(d.h); a.v = clamp(num(d.v), 0, 40); a.name = str(d.n, 16) || 'Jugador'; a.label();
      if (d.e && d.et !== a.et) { a.et = d.et; a.emote = ['wave', 'dance', 'jump'].includes(d.e) ? d.e : ''; a.until = performance.now() + 4000; }
      if (a.key !== JSON.stringify(look) + car) a.dress(look, car);
    } netText();
  }, lost);
  net.on('chat', m => { const a = peers.get(m.peer); if (!a || m.sameTab || muted.has(a.id) || dist(a) > CFG.hear) return; const t = str(m.data?.t, 140); if (!t) return; a.say(t); logMsg(a.name, t); if (open !== 'chat') toast(`${a.name}: ${t}`); });
  net.on('voz', m => { const a = peers.get(m.peer); if (a && !m.sameTab && !muted.has(a.id)) hear(a, str(m.data?.a, 4000)); });
  netText();
}
const dist = a => Math.hypot(a.x - P.x, a.y - P.y);
const netText = () => $('online').textContent = net ? `Conectado. Jugadores reales en ${home.name}: ${peers.size}. También hay ${BOTS.length} vecinos simulados.` : 'Sin conexión con otros jugadores ahora mismo. Los vecinos que ves son simulados.';
function sendState() { if (!net) return; const q = toLL(P.x, P.y); net.presence({ n: S.name, lng: +q.lng.toFixed(6), lat: +q.lat.toFixed(6), h: Math.round(P.h), v: +P.v.toFixed(1), look: S.look, car: S.riding ? S.car : '', e: P.emote, et: P.until | 0 }).catch(() => {}); }

// ---------- Voz de proximidad: pulsar y mantener ----------
let ac, mic, talking = false, out = [];
const mu = x => { const s = x < 0 ? 128 : 0; x = Math.min(1, Math.abs(x)); return ~(s | Math.min(127, Math.log1p(255 * x) / Math.log(256) * 127)) & 255; };
const unmu = b => { b = ~b & 255; const s = b & 128 ? -1 : 1; return s * (Math.pow(256, (b & 127) / 127) - 1) / 255; };
async function voiceOn() {
  if (!navigator.mediaDevices?.getUserMedia) return toast('Aquí no se puede usar el micrófono. Prueba desde un navegador.');
  try { mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
  catch { return toast('No hay permiso para el micrófono. Puedes seguir por chat.'); }
  ac = new (window.AudioContext || window.webkitAudioContext)(); const src = ac.createMediaStreamSource(mic), n = ac.createScriptProcessor(2048, 1, 1), step = ac.sampleRate / 8000; let ph = 0, acc = 0, k = 0;
  n.onaudioprocess = e => { if (!talking) return; for (const v of e.inputBuffer.getChannelData(0)) { acc += v; k++; if (++ph >= step) { ph -= step; out.push(mu(acc / k)); acc = k = 0; } } while (out.length >= 2400) sendVoice(out.splice(0, 2400)); };
  src.connect(n); n.connect(ac.destination); $('voice').classList.add('on'); $('voice').lastElementChild.textContent = 'Hablar'; toast('Voz activada. Mantén pulsado para hablar con quien esté cerca.');
}
const sendVoice = a => net?.emit('voz', { a: btoa(String.fromCharCode(...a)) }).catch(() => {});
function talkOff() { if (!talking) return; talking = false; $('voice').classList.remove('live'); if (out.length) sendVoice(out.splice(0)); }
function hear(a, s) {
  const d = dist(a); if (!ac || d > CFG.hear) return; let raw; try { raw = atob(s); } catch { return; } if (!raw.length) return;
  const b = ac.createBuffer(1, raw.length, 8000), ch = b.getChannelData(0); for (let i = 0; i < raw.length; i++) ch[i] = unmu(raw.charCodeAt(i));
  const n = ac.createBufferSource(), g = ac.createGain(); g.gain.value = clamp(1.15 - d / CFG.hear, .08, 1); n.buffer = b; n.connect(g).connect(ac.destination);
  a.play = Math.max(ac.currentTime + .12, a.play || 0); n.start(a.play); a.play += b.duration; a.lab.textContent = a.name + ' · hablando'; clearTimeout(a.vt); a.vt = setTimeout(() => a.label(), 900);
}
$('voice').onpointerdown = e => { if (!mic) return; e.preventDefault(); if (![...peers.values()].some(a => dist(a) < CFG.hear)) return toast('No hay jugadores reales a menos de 150 m para oírte.'); talking = true; $('voice').classList.add('live'); };
$('voice').onclick = () => { if (!mic) voiceOn(); }; addEventListener('pointerup', talkOff); addEventListener('pointercancel', talkOff);

// ---------- Misiones diarias ----------
let pois = [];
async function newDay() {
  const id = today() + placeId(); if (S.day?.id === id) return drawQuest();
  if (S.last !== today()) { const y = new Date(); y.setDate(y.getDate() - 1); const ys = `${y.getFullYear()}-${y.getMonth() + 1}-${y.getDate()}`; S.streak = S.last === ys ? S.streak + 1 : 1; S.last = today(); const b = 20 * Math.min(S.streak, 7); S.coins += b; setTimeout(() => toast(`Día ${S.streak} seguido: ganas ${b} monedas`), 1800); }
  const r = rnd(hash(id)), far = p => Math.hypot(...toM(p[2], p[3])), R = S.radius * 1000;
  const good = pois.filter(p => p[0].length < 34), pick = (a, b) => { for (const k of [/museo|monumento|castillo|teatro|estadio|parque/, /lugar/]) { const c = good.filter(p => k.test(p[1]) && far(p) > a && far(p) < Math.min(b, R - 60)); if (c.length) return c[r() * c.length | 0]; } };
  const A = pick(220, 900), B = pick(900, 2200), list = [];
  if (A) list.push({ k: 'visit', t: 'Visita ' + A[0], n: 1, c: 0, w: 120, at: [A[2], A[3]] });
  list.push(r() < .5 || !B ? { k: 'coins', t: 'Recoge 12 monedas en la calle', n: 12, c: 0, w: 100 } : { k: 'walk', t: 'Recorre 800 metros', n: 800, c: 0, w: 100 });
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
let stab = 'Aspecto';
function drawShop() {
  $('stabs').replaceChildren(...Object.keys(SHOP).map(k => { const b = el('button', k === stab ? 'on' : '', k); b.type = 'button'; b.onclick = () => { stab = k; drawShop(); }; return b; })); $('coins2').textContent = $('coins').textContent = S.coins;
  const it = (name, on, sub, sw, f, coin) => { const b = el('button', 'it' + (on ? ' on' : '')); b.type = 'button'; if (sw) { const i = el('i', 'sw'); i.style.background = sw; b.append(i); } b.append(el('b', '', name)); const s = el('span'); if (coin) s.append(el('i', 'coin')); s.append(sub); b.append(s); b.onclick = () => { f(); me.dress({ ...S.look }, S.riding ? S.car : ''); save(); drawShop(); }; return b; };
  const L = S.look, out = [];
  if (!SHOP[stab]) { SKIN.forEach((c, i) => out.push(it('Piel ' + (i + 1), L.skin === i, 'Gratis', c, () => L.skin = i))); HAIR.forEach((c, i) => out.push(it('Pelo ' + (i + 1), L.hair === i, 'Gratis', c, () => L.hair = i))); ['Corto', 'Melena', 'Moño', 'Rizado'].forEach((n, i) => out.push(it(n, L.style === i, 'Peinado', '', () => L.style = i))); }
  else { const [k, set] = SHOP[stab], cur = k === 'car' ? (S.riding ? S.car : '') : L[k];
    for (const [id, n, price] of set) { const key = k + ':' + id, has = !price || S.owned.includes(key), on = cur === id;
      out.push(it(n, on, on ? 'Puesto' : has ? 'Usar' : String(price), id === 'rayas' ? 'repeating-linear-gradient(#fff 0 6px,#0f8fb3 6px 12px)' : id === 'traje' ? '#2a2348' : id[0] === '#' ? id : '', () => {
        if (!has) { if (S.coins < price) return toast(`Te faltan ${price - S.coins} monedas`); S.coins -= price; S.owned.push(key); toast(`${n}: ya es tuyo`); }
        if (k === 'car') { S.riding = !!id; if (id) S.car = id; rideBtn(); } else L[k] = id; }, !has)); } }
  $('items').replaceChildren(...out);
}
const rideBtn = () => { $('ride').hidden = !S.car; $('ride').lastElementChild.textContent = S.riding ? 'Bajar' : 'Conducir'; };
$('ride').onclick = () => { S.riding = !S.riding; me.dress({ ...S.look }, S.riding ? S.car : ''); rideBtn(); save(); };

// ---------- Paneles ----------
let open = '', mode = 'start', talk = null, tt;
const toast = t => { $('toast').textContent = t; $('toast').classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $('toast').classList.remove('on'), 3200); };
function show(id) { open = id; $$('.sheet').forEach(s => s.classList.toggle('open', s.id === id)); document.body.classList.toggle('busy', !!id && id !== 'start'); document.body.classList.toggle('intro', id === 'start'); if (id === 'missions') drawMissions(); if (id === 'shop') drawShop(); if (id === 'settings') drawSettings(); if (!id) talk = null; }
$$('.x').forEach(b => b.onclick = () => show(''));
$$('[data-open]').forEach(b => b.onclick = () => b.dataset.open === 'overview' ? overview(true) : show(b.dataset.open));
$('wallet').onclick = () => show('shop'); $('quest').onclick = () => show('missions');
function overview(on) { mode = on ? 'over' : 'play'; document.body.classList.toggle('over', on); if (on) { const R = S.radius * 1000, a = toLL(-R, -R), b = toLL(R, R); map.easeTo({ ...map.cameraForBounds([a, b], { padding: { top: 60, bottom: 130, left: 14, right: 14 } }), pitch: 0, bearing: 0, padding: { top: 0, bottom: 0, left: 0, right: 0 }, duration: 900 }); } else view.z = null; }
$('ovclose').onclick = () => overview(false);
function drawSettings() { $('radius').value = S.radius; $('rtxt').textContent = String(S.radius).replace('.', ',') + ' km'; netText(); }
$('radius').oninput = e => { S.radius = +e.target.value; $('rtxt').textContent = String(S.radius).replace('.', ',') + ' km'; const d = Math.hypot(P.x, P.y), R = S.radius * 1000 - 5; if (d > R) { P.x *= R / d; P.y *= R / d; } zone(); save(); };
$('change').onclick = () => { mode = 'start'; show('start'); };

function emote(e) { P.emote = me.emote = e; P.until = me.until = performance.now() + 4000; const n = [...bots, ...peers.values()].filter(a => dist(a) < CFG.near * 1.6); if (e === 'dance' && n.length) progress('dance', 1); if (e !== 'jump') for (const b of n) if (b.kind === 'bot') setTimeout(() => { b.emote = e; b.until = performance.now() + 3200; }, 500); }
$$('[data-e]').forEach(b => b.onclick = () => emote(b.dataset.e));
const logMsg = (who, t, c = '') => { const d = el('div', c); if (who) d.append(el('b', '', who)); d.append(t); $('log').append(d); while ($('log').children.length > 80) $('log').firstChild.remove(); $('log').scrollTop = 1e6; };
function chat(a) { talk = a || null; show('chat'); $('chatwho').textContent = a ? a.name : 'Chat cercano'; $('mute').hidden = a?.kind !== 'peer'; if (a) $('mute').textContent = muted.has(a.id) ? 'Quitar silencio' : 'Silenciar'; if (!$('log').children.length) logMsg('', 'Te leen los avatares que estén a menos de 150 m.', 'sys'); }
$('mute').onclick = () => { if (!talk) return; muted.has(talk.id) ? muted.delete(talk.id) : muted.add(talk.id); chat(talk); };
const nearest = () => { let b = null, d = CFG.near; for (const a of [...peers.values(), ...bots]) { const e = dist(a); if (e < d) { d = e; b = a; } } return b; };
$('chatb').onclick = () => chat(nearest()); $('near').onclick = () => chat(nearest());
$('say').onsubmit = e => {
  e.preventDefault(); const t = $('msg').value.trim(); if (!t) return; $('msg').value = ''; me.say(t); logMsg('Tú', t, 'mine'); net?.emit('chat', { t }).catch(() => logMsg('', 'El mensaje no ha llegado a los demás jugadores.', 'sys'));
  const b = talk || nearest(); if (b) progress('greet', 1, b.id); if (b?.kind === 'bot') setTimeout(() => { const r = botAnswer(b, t); b.say(r); logMsg(b.name + ' · simulado', r); }, 900); else if (!b && !peers.size) logMsg('', 'No hay nadie cerca. Acércate a un vecino.', 'sys');
};

// ---------- Movimiento: joystick o teclado ----------
const J = { x: 0, y: 0 }, keys = {}; let sid = null;
const st = $('stick'); const mv = e => { const r = st.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / 46, y = (e.clientY - r.top - r.height / 2) / 46; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } J.x = x; J.y = -y; $('knob').style.transform = `translate(${x * 40}px,${y * 40}px)`; };
st.onpointerdown = e => { sid = e.pointerId; st.setPointerCapture(sid); mv(e); }; st.onpointermove = e => e.pointerId === sid && mv(e); st.onpointerup = st.onpointercancel = () => { sid = null; J.x = J.y = 0; $('knob').style.transform = ''; };
addEventListener('keydown', e => { if (!/INPUT/.test(e.target.tagName)) keys[e.key.toLowerCase()] = 1; if (e.key === 'Escape' && open && open !== 'start') show(''); }); addEventListener('keyup', e => delete keys[e.key.toLowerCase()]); addEventListener('blur', () => { for (const k in keys) delete keys[k]; });
const locate = () => new Promise((ok, no) => navigator.geolocation ? navigator.geolocation.getCurrentPosition(p => ok(p.coords), no, { enableHighAccuracy: true, timeout: 12000 }) : no());
const view = { pp: 77, b: 20, p: 77, z: null, dz: 0 }, pts = new Map(); let pinch = 0, dragT = 0;
const mapEl = $('map');
mapEl.onpointerdown = e => { pts.set(e.pointerId, [e.clientX, e.clientY]); mapEl.setPointerCapture(e.pointerId); };
mapEl.onpointermove = e => { const p = pts.get(e.pointerId); if (!p || mode !== 'play') return; if (pts.size === 1) { view.b += (e.clientX - p[0]) * -.32; view.p = clamp(view.p - (e.clientY - p[1]) * .14, 20, 81); dragT = performance.now(); } pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) view.dz = clamp(view.dz + Math.log2(d / pinch), -3.2, .8); pinch = d; } };
mapEl.onpointerup = mapEl.onpointercancel = e => { pts.delete(e.pointerId); pinch = 0; };
mapEl.addEventListener('wheel', e => { view.dz = clamp(view.dz - e.deltaY * .0016, -3.2, .8); }, { passive: true });

// ---------- Bucle ----------
const unitTile = () => 40075016 * Math.cos(H.lat / 57.2958) / 2 ** 14;   // metros que mide una tesela
let last = performance.now(), edgeT = 0, saveT = 0, pad = { t: 0, b: 0 }; const O = new T.Object3D();
function move(dt) {
  let jx = J.x, jy = J.y; if (keys.w || keys.arrowup) jy = 1; if (keys.s || keys.arrowdown) jy = -1; if (keys.a || keys.arrowleft) jx = -1; if (keys.d || keys.arrowright) jx = 1;
  const top = S.riding ? CFG.speeds[S.car] : CFG.walk; let vx = 0, vy = 0, sp = 0;
  { const l = Math.min(1, Math.hypot(jx, jy)); if (l > .12) { const a = Math.atan2(jx, jy) + view.b / 57.2958; sp = top * l; vx = Math.sin(a) * sp; vy = Math.cos(a) * sp; if (performance.now() - dragT > 900) view.b += jx * 42 * dt; } }
  P.v += (sp - P.v) * Math.min(1, dt * 8); if (!sp) { me.v = P.v < .1 ? 0 : P.v; return; }
  P.emote = me.emote = '';
  const k = S.riding ? P.v / sp : 1, ox = P.x, oy = P.y; let nx = ox + vx * dt * k, ny = oy + vy * dt * k;
  { const u = dt * k, a = Math.max(1, .7 / Math.max(sp * u, .01)), hit = (x, y) => inside(ox + (x - ox) * a, oy + (y - oy) * a); if (hit(nx, ny) && !inside(ox, oy)) { if (!hit(nx, oy)) ny = oy; else if (!hit(ox, ny)) nx = ox; else { nx = ox; ny = oy; P.v *= .5; } } }
  const R = S.radius * 1000, d = Math.hypot(nx, ny); if (d > R) { nx *= R / d; ny *= R / d; if (performance.now() - edgeT > 6000) { edgeT = performance.now(); toast(`Has llegado al límite de ${String(S.radius).replace('.', ',')} km`); } }
  P.x = nx; P.y = ny; P.h += turn(P.h, Math.atan2(vx, vy) * 57.2958) * Math.min(1, dt * 11); me.v = P.v; const step = Math.hypot(nx - ox, ny - oy); if (step > 0) progressWalk(step);
}
let walked = 0; function progressWalk(s) { walked += s; if (walked > 10) { progress('walk', walked); walked = 0; } }
// si el móvil va justo, baja primero la nitidez y luego las sombras
let slow = 0, level = 0; function tune(ms) {
  if (mode !== 'play' || ms > 1000 || document.hidden) return; slow = slow * .97 + ms * .03; if (slow < 42 || level > 2 || performance.now() - tuneT < 5000) return;
  tuneT = performance.now(); level++; slow = 0; if (level < 3) map.setPixelRatio(Math.min(devicePixelRatio, level === 1 ? 1.35 : 1)); else { sun.castShadow = false; ground.children[1].visible = false; }
}
let tuneT = 0;
function frame(now) {
  requestAnimationFrame(frame); tune(now - last); step(Math.min(.05, (now - last) / 1000), now); last = now;
}
function step(dt, now) {
  const play = mode === 'play';
  if (play && !open) move(dt); else { P.v = me.v = 0; }
  me.x = P.x; me.y = P.y; me.h = open === 'shop' ? view.b + 180 + Math.sin(now / 1400) * 28 : P.h;
  if (mode === 'start') { view.b += dt * 5; me.h = view.b + 160; me.emote = now % 9000 < 3600 ? 'wave' : ''; me.until = now + 500; }
  if (now - gridT > 700 && S.day) { gridT = now; if (!gridAt || Math.hypot(gridAt[0] - P.x, gridAt[1] - P.y) > 90 || city.changed) { city.changed = false; readStreets(); } }
  { const q = toLL(P.x, P.y); city.update(q.lng, q.lat, P.x, P.y, unitTile()); ground.userData.move(P.x, P.y); }
  me.tick(dt, P.x, P.y); bots.forEach((b, i) => { botTick(b, dt, i); b.tick(dt, P.x, P.y); });
  for (const a of peers.values()) { const f = Math.min(1, dt * 7), d = Math.hypot(a.tx - a.x, a.ty - a.y); if (d > 120) { a.x = a.tx; a.y = a.ty; } else { a.x += (a.tx - a.x) * f; a.y += (a.ty - a.y) * f; } a.h += turn(a.h, a.th) * f; a.tick(dt, P.x, P.y); }
  let n = 0; if (play) coins = coins.filter(c => { const d = Math.hypot(c[0] - P.x, c[1] - P.y); if (d < CFG.coinReach + (S.riding ? 1.2 : 0)) { S.coins += CFG.coin; S.day.got.push(c[2]); progress('coins', 1); return false; } if (d < 210 && n < COINS) { O.position.set(c[0] - P.x, .95 + Math.sin(now / 350 + c[0]) * .1, P.y - c[1]); O.rotation.y = now / 500 + c[1]; O.scale.setScalar(1); O.updateMatrix(); coinI.setMatrixAt(n++, O.matrix); } return true; });
  coinI.count = n; coinI.instanceMatrix.needsUpdate = true;
  const g = play && target(); beam.visible = !!g;
  if (g) { const [x, y] = toM(...g.at), dx = x - P.x, dy = y - P.y, d = Math.hypot(dx, dy); beam.position.set(dx, 0, -dy); beam.userData.ring.rotation.z = now / 900; if (!$('quest').dataset.free) { $('qsub').textContent = 'A ' + metres(d); $('qarrow').style.transform = `rotate(${Math.atan2(dx, dy) * 57.2958 - view.b}deg)`; } if (d < CFG.visitReach) progress('visit', 1, g); goalT.textContent = g.t.replace(/^(Visita|Llega hasta) /, ''); const q = d < 420 && proj(dx, dy, 7); goal.hidden = !q || !!open; if (q) goal.style.transform = `translate(${q[0]}px,${q[1]}px) translate(-50%,-100%)`; } else if (mode !== 'over') { goal.hidden = true; $('qarrow').style.transform = ''; }
  if (mode === 'over') { const pin = (e, x, y) => { const q = map.project(toLL(x, y)); e.hidden = false; e.style.transform = `translate(${q.x}px,${q.y}px) translate(-50%,-50%)`; }; pin(me.tag, P.x, P.y); const t = target(); goal.hidden = !t; if (t) pin(goal, ...toM(...t.at)); for (const a of [...bots, ...peers.values()]) a.tag.hidden = true; }
  else {
    const h = innerHeight, wideS = innerWidth >= 900, sheet = open && !wideS ? $(open)?.offsetHeight || 0 : 0, close = open === 'shop' || mode === 'start';
    pad.t += ((sheet ? (h - sheet) * .72 : h * .34) - pad.t) * .16; pad.b += (sheet - pad.b) * .16;
    // si hay un edificio detrás, la cámara se acerca en vez de meterse dentro
    const base = (S.riding ? 20.9 - P.v * .014 : 21.55) + view.dz, mpp = 40075016 * Math.cos(H.lat / 57.2958) / 512, D = z => 1.5 * h * mpp / 2 ** z * Math.sin(view.pp / 57.2958), full = D(base), bs = Math.sin(view.b / 57.2958), bc = Math.cos(view.b / 57.2958); let room = 1;
    if (!close && full * Math.tan((90 - view.pp) / 57.2958) < 14) while (room < full && !inside(P.x - bs * room, P.y - bc * room)) room += 1; else room = full;
    const z = mode === 'start' && !wideS ? 21.5 : close ? 22.2 : room >= full ? base : base + Math.log2(full / clamp(room - .6, S.riding ? 11 : 7, full)), tp = close ? 78 : clamp(view.p + Math.min(0, view.dz) * 11, 20, 81); view.z = view.z == null ? map.getZoom() : view.z + (z - view.z) * Math.min(1, dt * 4); view.pp = (view.pp ?? 77) + (tp - (view.pp ?? 77)) * Math.min(1, dt * 5);
    map.jumpTo({ center: toLL(P.x, P.y), zoom: view.z, bearing: view.b, pitch: view.pp, padding: { top: pad.t, bottom: Math.min(pad.b, h * .8), left: wideS && open ? 460 : 0, right: 0 } });
    me.place(P.x, P.y, play && open !== 'shop'); for (const a of [...bots, ...peers.values()]) a.place(P.x, P.y, play && open !== 'shop');
    const b = play && !open && nearest(); $('near').hidden = !b; if (b) $('near').textContent = 'Hablar con ' + b.name;
  }
  if (play && now - netT > 120) { netT = now; sendState(); }
  if (play && now - saveT > 3000) { saveT = now; const q = toLL(P.x, P.y); S.pos = [q.lng, q.lat]; save(); if (S.day && !S.day.id.startsWith(today())) newDay(); }
}

// ---------- Inicio: mapa de España ----------
let choice = S.home && !S.home.pack ? S.home : { ...CITIES[S.city], pack: S.city };
const PX = (lng, lat) => lat < 30 ? [(lng + 18.4) * .8 - .1, (30.2 - lat) * .95 + 6.4] : [(lng + 9.6) * .77, 43.95 - lat]; // Canarias en recuadro
const UN = (x, y) => y > 6.45 && x < 4.3 ? [(x + .1) / .8 - 18.4, 30.2 - (y - 6.4) / .95] : [x / .77 - 9.6, 43.95 - y];
const VB = [-.2, -.1, 11.4, 8.9];
function drawSpain() {
  const s = `<svg viewBox="${VB.join(' ')}" role="img" aria-label="Mapa de España"><path d="${SPAIN.map(p => 'M' + p.map(c => PX(...c).map(v => v.toFixed(2)).join(' ')).join('L') + 'Z').join('')}"/><rect x="-.1" y="6.55" width="4.300" height="2.200" rx=".2"/></svg>`;
  $('spain').innerHTML = s; const put = (e, lng, lat) => { const [x, y] = PX(lng, lat); e.style.left = (x - VB[0]) / VB[2] * 100 + '%'; e.style.top = (y - VB[1]) / VB[3] * 100 + '%'; $('spain').append(e); };
  for (const id in CITIES) { const c = CITIES[id], b = el('button', choice.pack === id ? 'on' : '', c.name); b.type = 'button'; b.onclick = e => { e.stopPropagation(); choose({ name: c.name, lng: c.lng, lat: c.lat, spot: c.spot, pack: id }); }; put(b, c.lng, c.lat); }
  if (!choice.pack) put(el('i', 'pin'), choice.lng, choice.lat);
  $('where').textContent = (choice.pack ? `${choice.name}, ${choice.spot}.` : `${choice.name}.`) + (live ? ' Toca cualquier punto de España para empezar ahí.' : ' En esta prueba hay cinco ciudades.');
}
$('spain').onclick = e => { if (!live) return; const r = $('spain').firstChild.getBoundingClientRect(), [x, y] = UN(VB[0] + (e.clientX - r.left) / r.width * VB[2], VB[1] + (e.clientY - r.top) / r.height * VB[3]); if (!inSpain(x, y)) return toast('Por ahora el juego solo funciona en España'); choose({ name: 'Punto elegido', lng: x, lat: y }); };
async function go(c) {
  home = c; setHome(c.lng, c.lat); P.x = P.y = 0; gridAt = null; coins = []; lines = []; bots.forEach(b => { b.x = b.y = 1e6; b.l = null; });
  city.reset(); map.jumpTo({ center: [c.lng, c.lat] }); map.setStyle(style(), { diff: false });
}
function choose(c) { choice = c; drawSpain(); go(c); }
$('gps').onclick = async () => { $('gps').disabled = true; try { const c = await locate(); await liveReady; if (!inSpain(c.longitude, c.latitude)) toast('Por ahora el juego solo funciona en España'); else if (!live) toast('No llega el mapa de tu zona. Elige una de las cinco ciudades.'); else choose({ name: 'Tu ubicación', lng: c.longitude, lat: c.latitude }); } catch { toast('Aquí no se puede leer el GPS. Elige una de las ciudades del mapa.'); } $('gps').disabled = false; };
async function livePois() { // en vivo, los lugares salen del propio mapa cargado
  await new Promise(r => { const t = setTimeout(r, 9000), f = () => map.isSourceLoaded('omt') ? (clearTimeout(t), r()) : setTimeout(f, 200); f(); });
  const K = { museum: 'museo', monument: 'monumento', attraction: 'lugar', castle: 'castillo', theatre: 'teatro', stadium: 'estadio', park: 'parque', garden: 'parque', place_of_worship: 'lugar', town_hall: 'lugar', library: 'lugar' };
  return map.querySourceFeatures('omt', { sourceLayer: 'poi' }).map(f => [f.properties['name:es'] || f.properties.name, K[f.properties.class] || K[f.properties.subclass], ...f.geometry.coordinates]).filter(p => p[0] && p[1]);
}
$('name').value = S.name; $('adult').checked = S.adult; $('name').oninput = e => { S.name = e.target.value.trim(); save(); };
$('play').onclick = async () => {
  S.name = $('name').value.trim(); if (!S.name) { $('name').focus(); return toast('Ponle un nombre a tu avatar'); }
  if (!$('adult').checked) { $('age').scrollIntoView(); return toast('El juego es para mayores de 16 años'); } S.adult = true;
  $('play').disabled = true; me.name = S.name; me.label(); const same = S.home && S.home.lng === choice.lng && S.home.lat === choice.lat; S.home = choice; if (choice.pack) S.city = choice.pack;
  if (same && S.pos) { const q = toM(...S.pos); if (Math.hypot(...q) <= S.radius * 1000) [P.x, P.y] = q; }
  try { pois = choice.pack ? await json(`tiles/${choice.pack}/pois.json`) : await livePois(); } catch { pois = []; }
  if (!bots.length) makeBots(); await newDay(); gridAt = null; $('play').disabled = false; mode = 'play'; show(''); P.h = view.b; me.dress({ ...S.look }, S.riding ? S.car : ''); rideBtn(); me.emote = '';
  save(); connect();
};
photoReady.then(() => { if (photo) { $('attr').append(' · Foto aérea: PNOA © IGN/scne.es, CC BY 4.0'); map.setStyle(style(), { diff: false }); } });
liveReady.then(() => { $('gps').hidden = !live; drawSpain(); }); drawSpain(); drawQuest(); show('start'); requestAnimationFrame(frame);
window.RealLive = { city, get gl3() { return gl3; }, scene, S, P, J, map, view, step, get bots() { return bots; }, get coins() { return coins; }, get peers() { return peers; }, inside, toM, target };
