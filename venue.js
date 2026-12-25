// Interiores de bares, discotecas y restaurantes. Cada local tiene siempre el mismo aspecto, sacado de su nombre y su sitio.
import { T, person, animate, mat, cyl, box, sph, add } from './avatars.js?v=7';

export const KIND = { bar: 'bar', pub: 'bar', biergarten: 'bar', nightclub: 'disco', restaurant: 'resto', food_court: 'resto' };
// Carta: [nombre, precio en monedas, forma, color, color 2]
const DRINKS = { agua: ['Agua', 0, 'vaso', '#cfefff'], refresco: ['Refresco', 5, 'vaso', '#7a3b16'], limon: ['Limonada', 5, 'vaso', '#ffe45c'], cafe: ['Café', 5, 'taza', '#5a3216'], coctel: ['Cóctel sin alcohol', 10, 'copa', '#ff5c8a'], tropical: ['Tropical sin alcohol', 10, 'copa', '#ff9d2e'] };
const FOOD = { bravas: ['Patatas bravas', 10, 'plato', '#f0b04a', '#d8371f'], tortilla: ['Pincho de tortilla', 10, 'plato', '#ffd257', '#e0a92e'], ensalada: ['Ensalada', 10, 'plato', '#6dbf4b', '#e8432e'], carne: ['Carne a la brasa', 20, 'plato', '#7a3b22', '#e9c27a'], paella: ['Paella', 20, 'plato', '#f2b021', '#e2542c'], pizza: ['Pizza', 15, 'plato', '#f3c34e', '#d8371f'], sushi: ['Sushi', 20, 'plato', '#ffffff', '#ff8a5c'], burger: ['Hamburguesa', 15, 'plato', '#c9812f', '#5fae3f'], tacos: ['Tacos', 15, 'plato', '#f1c257', '#5fae3f'], kebab: ['Kebab', 15, 'plato', '#d9a25e', '#8c4b26'], fideos: ['Fideos salteados', 15, 'plato', '#eec56a', '#c4532b'], pescado: ['Pescado del día', 20, 'plato', '#f0a58f', '#6dbf4b'], tarta: ['Tarta de queso', 10, 'plato', '#ffeab0', '#c9364e'] };
const HOUSE = [[/pizz|ital|tratt|osteria/i, 'pizza'], [/sushi|japo|nippon|ramen|izakaya/i, 'sushi'], [/burg|hambur|american|grill/i, 'burger'], [/taco|mexic|cantina|azteca/i, 'tacos'], [/kebab|döner|doner|turc|istanbul/i, 'kebab'], [/wok|chin|asia|thai|orient|pekin|shangh/i, 'fideos'], [/maris|pesc|mar\b|puerto|port\b|lonja/i, 'pescado'], [/arro[cz]|paell|valenc/i, 'paella'], [/asador|brasa|parrill|steak/i, 'carne']];
const menuOf = (kind, name) => { const h = HOUSE.find(q => q[0].test(name))?.[1]; const l = kind === 'disco' ? ['coctel', 'tropical', 'refresco', 'agua'] : kind === 'bar' ? ['refresco', 'limon', 'cafe', h || 'bravas', 'tortilla', 'agua'] : [h || 'paella', h === 'carne' ? 'paella' : 'carne', 'ensalada', 'tarta', 'limon', 'agua']; return l.map(k => ({ id: k, ...(([n, p, s, c, d]) => ({ n, p, s, c, d }))(DRINKS[k] || FOOD[k]) })); };
export const itemOf = id => { const q = DRINKS[id] || FOOD[id]; return q && { id, n: q[0], p: q[1], s: q[2], c: q[3], d: q[4] }; };
const rng = seed => () => (seed = Math.imul(seed ^ seed >>> 15, 2246822519) + 0x6d2b79f5 | 0, ((seed ^ seed >>> 14) >>> 0) / 4294967296);
export const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const LOOKS = {
  bar: [['#6b3f2a', '#8a5a34', '#ffb545'], ['#23453f', '#6f4a2c', '#ffd23f'], ['#7a2f2f', '#5a3a26', '#ffcf7a'], ['#2d4460', '#93683f', '#ff8a5c'], ['#5b5146', '#a8794a', '#8fe0b0']],
  resto: [['#efe3cf', '#b98a5a', '#c23a4b'], ['#dfe8e2', '#a87b50', '#2f8f63'], ['#f3d9c4', '#8a5a3a', '#0f8fb3'], ['#e6dcec', '#94694a', '#8d4bb0'], ['#f6e7b8', '#a4683a', '#d8622b']],
  disco: [['#33246b', '#2b2145', '#ff3fa4'], ['#1c3f73', '#1d2a48', '#35d0ff'], ['#552060', '#33203f', '#b46bff'], ['#1f5540', '#1c3330', '#5dff9d']]
};
const W = 5, D = 4, CELL = .25;   // la sala mide 10 × 8 m

export class Venue {
  constructor(canvas) { this.cv = canvas; this.gl = new T.WebGLRenderer({ canvas, antialias: true }); this.gl.shadowMap.enabled = true; this.pad = 0; this.cam = new T.PerspectiveCamera(38, 1, .1, 60); this.az = .5; this.el = .5; this.zoom = 1; this.guests = new Map(); }
  open(kind, name, key) {
    this.close(); this.kind = kind; this.name = name; this.key = key; this.r = rng(hash(key + name)); const r = this.r, set = LOOKS[kind]; [this.wall, this.wood, this.accent] = set[r() * set.length | 0]; this.menu = menuOf(kind, name);
    this.sc = new T.Scene(); this.sc.background = new T.Color(kind === 'disco' ? '#07060f' : '#0c1a2b'); this.seats = []; this.solid = new Set(); this.fx = []; this.guests = new Map(); this.t = 0;
    const w = this.wall, wood = this.wood;
    this.sc.add(new T.HemisphereLight(kind === 'disco' ? '#b9b2ff' : '#fff2dd', kind === 'disco' ? '#4a3a78' : '#8a7560', kind === 'disco' ? 2.6 : 2.2)); const sun = new T.DirectionalLight('#fff0d8', kind === 'disco' ? 1.1 : 1.7); sun.position.set(4, 8, 6); this.sc.add(sun); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.002; sun.shadow.normalBias = .03; Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, far: 24 });
    // suelo y paredes
    const F = this.canvasTex(512, 410, (c, a, b) => { if (kind === 'disco') { c.fillStyle = wood; c.fillRect(0, 0, a, b); return; } const tile = r() < .4; if (tile) { const n = 16, q = a / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { c.fillStyle = (i + j) % 2 ? '#e9e2d6' : wood; c.fillRect(i * q, j * q, q, q); } } else for (let j = 0; j < 14; j++) { let x = -r() * 120; while (x < a) { const l = 90 + r() * 80; c.fillStyle = wood; c.globalAlpha = 1; c.fillRect(x, j * b / 14, l, b / 14); c.fillStyle = r() < .5 ? '#000' : '#fff'; c.globalAlpha = r() * .1; c.fillRect(x, j * b / 14, l, b / 14); c.globalAlpha = .35; c.fillStyle = '#000'; c.fillRect(x, j * b / 14, 1.5, b / 14); c.fillRect(x, j * b / 14, l, 1.2); x += l; } } });
    const fl = add(this.sc, new T.PlaneGeometry(W * 2, D * 2), new T.MeshStandardMaterial({ map: F, roughness: kind === 'disco' ? .35 : .75 })); fl.rotation.x = -Math.PI / 2; this.floor = fl;
    const wm = mat(w), low = mat(new T.Color(w).multiplyScalar(kind === 'resto' ? .72 : .6)); add(this.sc, new T.BoxGeometry(W * 2 + .2, 3.3, .12), wm, 0, 1.65, -D - .06); add(this.sc, new T.BoxGeometry(.12, 3.3, D * 2), wm, -W - .06, 1.65, 0); add(this.sc, new T.BoxGeometry(W * 2, .9, .04), low, 0, .45, -D + .02); add(this.sc, new T.BoxGeometry(.04, .9, D * 2), low, -W + .02, .45, 0);
    // puerta en la pared izquierda
    add(this.sc, box(.1, 2.2, 1.1), mat('#3a2416'), -W + .02, 1.1, 2.7); add(this.sc, box(.06, 1.2, .7), mat('#9fd8f2', { emissive: '#23506a' }), -W + .08, 1.35, 2.7); this.door = [-W + .7, 2.7];
    this.sign(); this[kind]();
    for (const [x, z] of [[W - .5, -D + .5], [-W + .5, D - .5]]) if (kind !== 'disco') this.plant(x, z);
    // gente simulada: ocupa solo sitios que nadie más quiere
    const n = kind === 'disco' ? 7 : 4, free = this.seats.map((_, i) => i).sort(() => r() - .5).slice(0, n); this.extras = free.map(i => { const g = this.guest('sim' + i, this.randomLook(), i, true); if (!this.seats[i].dance) this.serve(g, this.menu[r() * (this.menu.length - 1) | 0]); g.t = r() * 9; g.loop = true; return g; });
    this.walls = [this.sc.children.filter(o => o.isMesh && o.position.z < -D + .2), this.sc.children.filter(o => o.isMesh && o.position.x < -W + .2)];   // se ocultan si la cámara se pone detrás
    this.sc.traverse(o => { if (o.material?.transparent || o.material?.isMeshBasicMaterial) o.castShadow = false; }); this.sz = ''; this.resize();
  }
  randomLook() { const r = this.r, p = a => a[r() * a.length | 0]; return { body: r() * 3 | 0, skin: r() * 5 | 0, hair: r() * 5 | 0, style: r() * 4 | 0, shirt: p(['#f2553d', '#0f8fb3', '#2f8f63', '#ffd23f', 'rayas']), pants: p(['#284b8f', '#3a1238', '#d8b48a', '#c23a6b']), hat: '', extra: r() < .2 ? 'gafas' : '' }; }
  canvasTex(a, b, f) { const c = document.createElement('canvas'); c.width = a; c.height = b; f(c.getContext('2d'), a, b); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; }
  block(x0, z0, x1, z1) { for (let i = Math.floor((x0 + W) / CELL); i <= Math.floor((x1 + W) / CELL); i++) for (let j = Math.floor((z0 + D) / CELL); j <= Math.floor((z1 + D) / CELL); j++) this.solid.add(i + ',' + j); }
  sign() { // rótulo de neón con el nombre real del local
    const f = ['"Hanken Grotesk"', 'Georgia,serif', '"Brush Script MT","Segoe Script",cursive', '"Courier New",monospace'][this.r() * 4 | 0], t = this.canvasTex(1024, 220, (c, a, b) => { let s = 150; do c.font = `700 ${s -= 6}px ${f}`; while (c.measureText(this.name).width > a - 90 && s > 34); c.textAlign = 'center'; c.textBaseline = 'middle'; c.shadowColor = this.accent; c.shadowBlur = 34; c.fillStyle = this.accent; c.fillText(this.name, a / 2, b / 2, a - 60); c.shadowBlur = 8; c.fillStyle = '#fff'; c.globalAlpha = .75; c.fillText(this.name, a / 2, b / 2, a - 60); });
    const m = add(this.sc, new T.PlaneGeometry(4.6, .99), new T.MeshBasicMaterial({ map: t, transparent: true }), -2.1, 2.72, -D + .08); m.renderOrder = 2;
  }
  plant(x, z) { add(this.sc, cyl(.2, .15, .35), mat('#b5593a'), x, .18, z); for (let i = 0; i < 6; i++) { const l = add(this.sc, sph(.17), mat(i % 2 ? '#3f8f4a' : '#2f7340'), x + Math.cos(i) * .14, .55 + i * .09, z + Math.sin(i * 1.7) * .14); l.scale.set(.8, 1.3, .8); } this.block(x - .2, z - .2, x + .2, z + .2); }
  lamp(x, z, y = 2.25) { add(this.sc, cyl(.01, .01, 1), mat('#222'), x, y + .55, z); add(this.sc, cyl(.05, .2, .18), mat(this.accent, { side: T.DoubleSide }), x, y, z); add(this.sc, sph(.07), new T.MeshBasicMaterial({ color: '#fff3c4' }), x, y - .08, z); }
  chair(x, z, a, y = .42, color = this.wood) { // silla o taburete; a: hacia dónde mira quien se sienta
    const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = a; this.sc.add(g); add(g, cyl(.25, .25, .07), mat(color), 0, y - .035, 0); if (y > .55) { add(g, cyl(.035, .035, y - .05, 10), mat('#3a3a40'), 0, y / 2, 0); add(g, cyl(.2, .22, .04), mat('#3a3a40'), 0, .02, 0); } else { for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(g, cyl(.025, .025, y, 8), mat('#3a2a20'), i * .16, y / 2, j * .16); add(g, box(.42, .4, .05), mat(color), 0, y + .3, -.27); }
  }
  seat(x, z, a, y, dx, ty, more) { this.seats.push({ x, z, a, y, ix: x + Math.sin(a) * dx, iz: z + Math.cos(a) * dx, iy: ty, ...more }); }
  table(x, z, along, cloth) {
    add(this.sc, cyl(.05, .05, .66, 10), mat('#33302e'), x, .33, z); add(this.sc, cyl(.26, .28, .04), mat('#33302e'), x, .02, z); add(this.sc, cyl(.48, .48, .05, 28), mat(cloth || this.wood), x, .68, z); if (cloth) { add(this.sc, cyl(.485, .5, .16, 28), mat(cloth, { side: T.DoubleSide }), x, .6, z); add(this.sc, cyl(.03, .03, .12, 10), mat('#fff8e6'), x, .76, z); const f = add(this.sc, sph(.025), new T.MeshBasicMaterial({ color: '#ffcf5c' }), x, .84, z); f.scale.y = 1.7; this.fx.push(t => f.scale.x = .8 + Math.sin(t * 13 + x) * .25); }
    this.block(x - .45, z - .45, x + .45, z + .45); for (const s of [-1, 1]) { const cx = along ? x + s * .82 : x, cz = along ? z : z + s * .82, a = along ? (s > 0 ? -Math.PI / 2 : Math.PI / 2) : (s > 0 ? Math.PI : 0); this.chair(cx, cz, a, .42, cloth ? this.wood : this.accent); this.seat(cx, cz, a, .42, .52, .71); }
  }
  counter(x0, x1, z, stools) {
    const l = x1 - x0, m = (x0 + x1) / 2; add(this.sc, new T.BoxGeometry(l, .95, .5), mat(new T.Color(this.wood).multiplyScalar(.75)), m, .475, z); add(this.sc, new T.BoxGeometry(l + .14, .07, .66), mat(this.wood), m, .98, z); for (let x = x0 + .4; x < x1; x += .8) add(this.sc, new T.BoxGeometry(.62, .6, .02), mat(this.wood), x, .5, z + .26); this.block(x0 - .1, z - .35, x1 + .1, z + .35);
    const n = stools; for (let i = 0; i < n; i++) { const x = x0 + l * (i + .5) / n; this.chair(x, z + .72, Math.PI, .62, this.accent); this.seat(x, z + .72, Math.PI, .62, .55, 1.02, { high: true }); }
    // estantería con botellas y camarero
    for (const y of [1.25, 1.75]) { add(this.sc, new T.BoxGeometry(l - .4, .05, .24), mat(this.wood), m, y, -D + .16); for (let x = x0 + .4; x < x1 - .3; x += .17) if (this.r() < .85) { const c = ['#3f8f4a', '#c9364e', '#e8b04a', '#5aa9d6', '#8d5534', '#e9e2d6'][this.r() * 6 | 0], h = .2 + this.r() * .12; add(this.sc, cyl(.045, .05, h, 10), mat(c, { roughness: .25 }), x, y + .03 + h / 2, -D + .16); add(this.sc, cyl(.018, .02, .09, 8), mat(c), x, y + .07 + h, -D + .16); } }
    const b = this.waiter = person({ body: this.r() * 3 | 0, skin: this.r() * 5 | 0, hair: this.r() * 5 | 0, style: this.r() * 4 | 0, shirt: '#ffffff', pants: '#3a1238', hat: '', extra: '' }); add(b.userData.body, box(.46, .4, .04), mat(this.accent), 0, .55, .38); this.sc.add(b); this.base = [m, z - .72]; b.position.set(m, 0, z - .72); this.barX = [x0 + .4, x1 - .4]; this.barZ = z;
  }
  bar() {
    const r = this.r; this.counter(-3.6, 1.6 + r() * 1.2, -2.45, 5); const lay = [[[-2.4, .9, 1], [.7, 1.5, 0], [3.5, .3, 0]], [[-2.2, .6, 0], [1, 1, 1], [3.6, 2.4, 0]], [[-1.6, 1.4, 1], [2, .4, 0], [3.2, 2.6, 1]]][r() * 3 | 0]; for (const [x, z, a] of lay) { this.table(x, z, a); this.lamp(x, z); }
    for (const x of [-2.6, -.8, 1]) this.lamp(x, -2.45, 2.1); this.pictures(3); if (r() < .5) { add(this.sc, new T.BoxGeometry(1.5, .85, .06), mat('#111'), 3.6, 2, -D + .06); const s = add(this.sc, new T.PlaneGeometry(1.4, .75), new T.MeshBasicMaterial({ color: '#2f8f4f' }), 3.6, 2, -D + .1); this.fx.push(t => s.material.color.setHSL(.36, .5, .32 + Math.sin(t * 2) * .05)); } else { add(this.sc, box(.9, 1.7, .6), mat(this.accent, { emissive: '#331a00' }), 4.1, .85, -3.5); add(this.sc, box(.6, .5, .05), new T.MeshBasicMaterial({ color: '#fff0b0' }), 4.1, 1.2, -3.17); this.block(3.6, -4, 4.6, -3.1); }
  }
  resto() {
    const r = this.r; this.counter(-3.4, -.2, -2.7, 0); const cl = r() < .5 ? '#fffaf0' : this.accent, lay = [[[-2.6, -.6, 1], [.3, -.6, 1], [3.2, -1.6, 0], [-1.6, 1.9, 1], [1.7, 1.7, 1]], [[-3, .3, 0], [-.5, -.5, 1], [2.4, -1.5, 1], [.2, 2, 1], [3.3, 1.4, 0]], [[-2.4, .1, 1], [1, -1.2, 1], [3.6, -.4, 0], [-.6, 2.3, 1], [2.4, 2.2, 1]]][r() * 3 | 0]; for (const [x, z, a] of lay) { this.table(x, z, a, cl); this.lamp(x, z); } this.pictures(4);
    // ventana a la cocina
    add(this.sc, new T.BoxGeometry(2.2, 1.1, .05), mat('#4a3a2c'), 2.2, 1.6, -D + .03); add(this.sc, new T.PlaneGeometry(2, .9), new T.MeshBasicMaterial({ color: '#ffd9a0' }), 2.2, 1.6, -D + .07); for (let i = 0; i < 4; i++) add(this.sc, cyl(.13, .1, .1), mat('#777c84', { metalness: .5 }), 1.5 + i * .45, 1.95, -D + .16);
  }
  disco() {
    const r = this.r, hue = r(); this.counter(-4.4, -1.6, -2.7, 3);
    const tiles = []; for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) { const m = new T.MeshBasicMaterial({ color: '#fff' }); add(this.sc, new T.BoxGeometry(.76, .05, .76), m, -.35 + i * .8, .025, -1.4 + j * .8); tiles.push([m, i, j]); } const pat = r() * 3 | 0; this.fx.push(t => { const b = t * 2.1 | 0; for (const [m, i, j] of tiles) { const k = pat === 0 ? (i + j + b) % 4 : pat === 1 ? Math.max(Math.abs(i - 2.5), Math.abs(j - 2)) + 4 - b % 4 | 0 : (i * 7 + j * 13 + b * 5) % 5; m.color.setHSL((hue + (k % 4) * .13) % 1, .9, .3 + .22 * (k % 2)); } });
    // cabina
    add(this.sc, new T.BoxGeometry(2.4, 1, .6), mat('#15121f'), 1.7, .5, -2.9); const front = add(this.sc, new T.PlaneGeometry(2.2, .7), new T.MeshBasicMaterial(), 1.7, .5, -2.59); this.fx.push(t => front.material.color.setHSL((hue + t * .06) % 1, .9, .45)); for (const x of [1.2, 2.2]) { const d = add(this.sc, cyl(.24, .24, .05, 24), mat('#333'), x, 1.03, -2.9); add(d, box(.03, .02, .2), mat('#fff'), 0, .04, .1); this.fx.push(t => d.rotation.y = t * 3); } this.block(.5, -3.3, 2.9, -2.6);
    const dj = person(this.randomLook()); dj.position.set(1.7, 0, -3.45); this.sc.add(dj); this.fx.push((t, dt) => animate(dj, dt, 0, 'dance')); for (const x of [.1, 3.3]) { add(this.sc, box(.6, 1.6, .5), mat('#0b0a10'), x, .8, -3.4); for (const y of [.45, 1.1]) { const c = add(this.sc, cyl(.2, .2, .06), mat('#444'), x, y, -3.12); c.rotation.x = Math.PI / 2; this.fx.push(t => c.scale.setScalar(1 + .08 * Math.max(0, Math.sin(t * 13)))); } }
    const ball = add(this.sc, new T.IcosahedronGeometry(.34, 2), new T.MeshStandardMaterial({ color: '#dfe6ff', metalness: .9, roughness: .15, flatShading: true, emissive: '#50586f' }), 1.6, 2.75, .2); this.fx.push(t => ball.rotation.y = t);
    for (let i = 0; i < 4; i++) { const p = new T.Group(); p.position.set(-.2 + i * 1.2, 3.2, .2); const c = add(p, g4(), new T.MeshBasicMaterial({ transparent: true, opacity: .13, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }), 0, -1.6, 0); this.sc.add(p); this.fx.push(t => { p.rotation.set(Math.sin(t * .9 + i * 2) * .5, 0, Math.cos(t * .7 + i) * .55); c.material.color.setHSL((hue + i * .25 + t * .05) % 1, 1, .55); }); }
    for (let i = 0; i < 9; i++) this.seat(.05 + (i % 3) * 1.55 + (r() - .5) * .3, -1 + (i / 3 | 0) * 1.2 + (r() - .5) * .2, r() * 6.28, .05, 0, 0, { dance: true });
    for (const [x, z] of [[-3.3, .3], [-3, 2.1]]) { this.table(x, z, 1); }
  }
  pictures(n) { for (let i = 0; i < n; i++) { const w = .5 + this.r() * .4, h = .5 + this.r() * .3, z = -3 + i * 1.45, c = new T.Color().setHSL(this.r(), .5, .55); add(this.sc, box(.05, h + .1, w + .1), mat('#3a2a20'), -W + .03, 1.7, z); add(this.sc, box(.03, h, w), mat(c), -W + .06, 1.7, z); add(this.sc, sph(h * .22), mat(c.clone().offsetHSL(.4, 0, .15)), -W + .07, 1.7, z).scale.x = .15; } }

  // ---------- Personas ----------
  guest(id, look, seat, sit) {
    const p = person(look), g = { id, p, x: this.door[0], z: this.door[1], a: Math.PI / 2, seat: -1, path: [], t: 0, key: JSON.stringify(look) }; this.sc.add(p); const sh = add(p, new T.CircleGeometry(.42, 24), new T.MeshBasicMaterial({ color: '#000', transparent: true, opacity: .3, depthWrite: false }), 0, .012, 0); sh.rotation.x = -Math.PI / 2; g.sh = sh; this.guests.set(id, g); if (seat >= 0) this.go(g, seat, sit); return g;
  }
  redress(g, look) { if (g.item && g.held) { this.sc.add(g.item); g.held = false; } this.sc.remove(g.p); g.p = person(look); g.key = JSON.stringify(look); g.p.add(g.sh); this.sc.add(g.p); }
  leave(id) { const g = this.guests.get(id); if (!g) return; this.sc.remove(g.p); this.drop(g); this.guests.delete(id); }
  taken(i, but) { for (const g of this.guests.values()) if (g !== but && g.seat === i) return g; return null; }
  freeSeat(dance, g, near) { // primero sitios vacíos; si no hay, se levanta alguien simulado
    const ok = this.seats.map((s, i) => [s, i]).filter(([s, i]) => !!s.dance === !!dance && !(this.taken(i, g) && !this.taken(i, g).loop)); const w = ([s, i]) => (this.taken(i, g) ? 100 : 0) + (near ? Math.hypot(s.x - near[0], s.z - near[1]) : Math.hypot(s.x - g.x, s.z - g.z) * .2 + Math.random() * 2 + (g.seat < 0 ? 2 - 2 * Math.cos(s.a - .6) : 0)); return ok.sort((a, b) => w(a) - w(b))[0]?.[1] ?? -1;
  }
  go(g, i, now) {
    if (i === g.seat || !this.seats[i]) return; const o = this.taken(i, g); if (o?.loop) this.leave(o.id); const keep = !g.loop && !this.seats[i].dance && (g.menu || g.order); if (!g.loop) this.drop(g); if (keep) g.order = keep; g.seat = i; const s = this.seats[i]; if (now) { g.x = s.x; g.z = s.z; g.a = s.a; g.path = []; g.sat = 1; return; } g.sat = 0; g.path = this.way(g.x, g.z, s.x, s.z);
  }
  way(x0, z0, x1, z1) { // camino por la sala sin atravesar muebles
    const c = v => Math.round((v + W) / CELL - .5), d = v => Math.round((v + D) / CELL - .5), A = c(x0), B = d(z0), X = c(x1), Z = d(z1), q = [[A, B]], from = new Map([[A + ',' + B, null]]); let hit = null;
    while (q.length) { const n = q.shift(); if (n[0] === X && n[1] === Z) { hit = n; break; } for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const a = n[0] + i, b = n[1] + j, k = a + ',' + b; if (a < 0 || b < 0 || a >= W * 2 / CELL || b >= D * 2 / CELL || from.has(k) || this.solid.has(k) && !(a === X && b === Z)) continue; if (i && j && (this.solid.has(a + ',' + n[1]) || this.solid.has(n[0] + ',' + b))) continue; from.set(k, n); q.push([a, b]); } }
    const p = [[x1, z1]]; for (let n = hit && from.get(hit.join()); n && from.get(n.join()); n = from.get(n.join())) p.unshift([(n[0] + .5) * CELL - W, (n[1] + .5) * CELL - D]); return p;
  }
  item(m) {
    const g = new T.Group(); if (m.s === 'plato') { add(g, cyl(.17, .12, .03, 24), mat('#ffffff', { roughness: .3 }), 0, .015, 0); const f = new T.Group(); g.add(f); for (let i = 0; i < 9; i++) { const a = i * 2.4, q = .03 + i * .011, e = add(f, sph(.035), mat(i % 3 ? m.c : m.d), Math.cos(a) * q, .045, Math.sin(a) * q); e.scale.y = .7; } g.userData.food = f; return g; }
    const glass = mat('#dff4ff', { transparent: true, opacity: .35, roughness: .1, depthWrite: false }), liq = mat(m.c, { roughness: .3 });
    if (m.s === 'copa') { add(g, cyl(.055, .06, .012), glass, 0, .006, 0); add(g, cyl(.01, .01, .1, 8), glass, 0, .06, 0); const l = add(g, cyl(.07, .025, .1), liq, 0, .165, 0); add(g, cyl(.085, .03, .13), glass, 0, .175, 0); add(g, sph(.025), mat('#e8432e'), .07, .24, 0); g.userData.liq = l; }
    else if (m.s === 'taza') { add(g, cyl(.1, .07, .012), mat('#fff'), 0, .006, 0); add(g, cyl(.06, .045, .08), mat('#fff'), 0, .055, 0); g.userData.liq = add(g, cyl(.052, .052, .01), liq, 0, .096, 0); }
    else { g.userData.liq = add(g, cyl(.05, .043, .15), liq, 0, .085, 0); add(g, cyl(.058, .048, .19), glass, 0, .095, 0); const st = add(g, cyl(.008, .008, .24, 6), mat('#ff5c8a'), .02, .15, 0); st.rotation.z = -.2; }
    return g;
  }
  drop(g) { if (g.item) { g.item.parent?.remove(g.item); g.item = null; } g.held = false; g.menu = null; g.order = null; if (this.run?.g === g && !this.run.back) this.run.stop = true; }
  order(g, m) { this.drop(g); g.order = m; g.wait = 0; }   // lo trae el camarero en cuanto está sentado
  serve(g, m) { this.drop(g); g.menu = m; g.eat = 0; const s = this.seats[g.seat], i = g.item = this.item(m); i.scale.setScalar(1.25); i.position.set(s.ix, s.iy, s.iz); this.sc.add(i); }
  tick(dt) {
    this.t += dt; for (const f of this.fx) f(this.t, dt); this.work(dt);
    for (const g of this.guests.values()) {
      const s = this.seats[g.seat], u = g.p.userData; let v = 0; if (g.path.length) { let left = 2.6 * dt; while (left > 0 && g.path.length) { const [x, z] = g.path[0], d = Math.hypot(x - g.x, z - g.z); if (d > 1e-3) { const w = Math.atan2(x - g.x, z - g.z); g.a += Math.atan2(Math.sin(w - g.a), Math.cos(w - g.a)) * Math.min(1, dt * 12); } if (d <= left) { g.x = x; g.z = z; g.path.shift(); left -= d; } else { g.x += (x - g.x) / d * left; g.z += (z - g.z) / d * left; left = 0; } } v = 2.6; }
      const here = s && !g.path.length; if (here) { g.sat = Math.min(1, (g.sat || 0) + dt * 3.5); g.a += Math.atan2(Math.sin(s.a - g.a), Math.cos(s.a - g.a)) * Math.min(1, dt * 9); }
      let sip = 0; if (g.item && here) { // cada 2,6 s, un trago o un bocado; a los seis se acaba
        g.eat += dt; const c = g.eat % 2.6 / 2.6, n = Math.min(6, g.eat / 2.6); sip = c > .3 && c < .75 ? Math.sin((c - .3) / .45 * Math.PI) : 0; sip = Math.min(1, sip * 1.6); const m = g.menu, left = 1 - n / 6, i = g.item;
        if (m.s !== 'plato') { const held = sip > .04; if (held !== g.held) { g.held = held; if (held) { u.aR.add(i); i.position.set(0, -.36, .1); i.rotation.set(1.6, 0, 0); i.scale.setScalar(1.1); } else { this.sc.add(i); i.position.set(s.ix, s.iy, s.iz); i.rotation.set(0, 0, 0); i.scale.setScalar(1.25); } } const l = i.userData.liq; if (m.s !== 'taza') l.scale.y = Math.max(.02, left); else l.visible = left > .1; } else i.userData.food.children.forEach((e, k) => e.visible = k < Math.ceil(left * 9));
        if (n >= 6) { if (g.loop) g.eat = 0; else { this.drop(g); g.held = false; g.emote = 'wave'; g.until = this.t + 1.6; g.done?.(m); } }
      }
      const dance = here && s.dance, em = g.emote && this.t < g.until ? g.emote : dance ? 'dance' : ''; animate(g.p, dt, v, em, here && !dance && g.sat > .3 ? 'silla' : '', sip); const y = here && !dance ? g.sat * (s.y - .2) : here ? .05 : 0; g.p.position.set(g.x, y, g.z); g.p.rotation.y = g.a; g.sh.position.y = .012 - y; g.sh.visible = !here || dance;
    }
    this.view();
  }
  work(dt) { // el camarero sale, sirve y vuelve
    const b = this.waiter; if (!b) return; const at = [b.position.x, b.position.z]; let v = 0;
    if (!this.run) for (const g of this.guests.values()) if (g.order && !g.path.length && g.sat >= 1) { const s = this.seats[g.seat], i = this.item(g.order); i.scale.setScalar(1.25); b.userData.aR.add(i); i.position.set(0, -.34, .12); i.rotation.x = 1.3; const out = this.barX[1] + .75, high = s.high, side = high ? [[s.x, this.base[1]]] : [[out, this.base[1]], [out, this.barZ + .75], ...this.way(out, this.barZ + .75, s.x + Math.cos(s.a) * .55, s.z - Math.sin(s.a) * .55)]; this.run = { g, i, path: side, back: null }; break; }
    const q = this.run; if (q?.stop && !q.back) { q.back = true; b.userData.aR.remove(q.i); q.path = [...(q.trail || []), this.base]; } if (q) { const p = q.path[0]; if (p) { const d = Math.hypot(p[0] - at[0], p[1] - at[1]), st = 3.2 * dt; v = 3; if (d > .01) b.rotation.y = Math.atan2(p[0] - at[0], p[1] - at[1]); if (d <= st) { b.position.x = p[0]; b.position.z = p[1]; (q.trail ||= []).unshift(p); q.path.shift(); } else { b.position.x += (p[0] - at[0]) / d * st; b.position.z += (p[1] - at[1]) / d * st; } } else if (!q.back) { q.back = true; b.userData.aR.remove(q.i); const m = q.g.order; if (m && this.guests.has(q.g.id)) { this.serve(q.g, m); } q.path = [...(q.trail || []).slice(1), this.base]; } else this.run = null; } else b.rotation.y *= .9;
    animate(b, dt, v, ''); if (q && !q.back) b.userData.aR.rotation.set(-1.3, 0, .15);
  }
  emote(id, e, s = 4) { const g = this.guests.get(id); if (g) { g.emote = e; g.until = this.t + s; } }
  // ---------- Cámara ----------
  resize() { const a = innerWidth, b = innerHeight; if (this.sz === a + 'x' + b) return; this.sz = a + 'x' + b; this.gl.setPixelRatio(Math.min(devicePixelRatio, 1.75)); this.gl.setSize(a, b, false); this.cam.aspect = a / b; }
  view() {
    this.resize(); const me = this.guests.get('me'), k = 1 - Math.pow(.02, 1 / 60), f = this.focus ||= [0, 0], asp = this.cam.aspect, w = Math.min(1, Math.max(0, asp < 1 ? .85 : .25, (this.zoom - 1) * 1.2)), want = me ? [me.x * w, me.z * w] : [0, .1]; f[0] += (want[0] - f[0]) * k; f[1] += (want[1] - f[1]) * k; const d = (asp < 1 ? 7.6 / Math.max(asp, .46) : 12.5) / this.zoom + 1.2;
    const [back, left] = this.walls, c = Math.cos(this.az) > -.05, l = Math.sin(this.az) > -.45; for (const o of back) o.visible = c; for (const o of left) o.visible = l && (c || o.position.z > -D + .2);
    this.cam.position.set(f[0] + Math.sin(this.az) * Math.cos(this.el) * d, .8 + Math.sin(this.el) * d, f[1] + Math.cos(this.az) * Math.cos(this.el) * d); this.cam.lookAt(f[0], asp < 1 ? .3 : .55, f[1]); const H = innerHeight; this.cam.setViewOffset(innerWidth, H, innerWidth < 900 ? 0 : -200, this.pad * .36, innerWidth, H); this.gl.render(this.sc, this.cam);
  }
  turn(dx, dy) { this.az -= dx * .006; this.el = Math.max(.12, Math.min(1.35, this.el + dy * .005)); }
  zoomBy(k) { this.zoom = Math.max(.7, Math.min(5, this.zoom * k)); }
  screen(g, h = 1.65) { const v = new T.Vector3(g.x, g.p.position.y + h, g.z).project(this.cam); return v.z > 1 ? null : [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; }
  pick(px, py) { const r = new T.Raycaster(); r.setFromCamera(new T.Vector2(px / innerWidth * 2 - 1, 1 - py / innerHeight * 2), this.cam); const h = r.intersectObject(this.floor)[0]; return h ? [h.point.x, h.point.z] : null; }
  close() { if (!this.sc) return; this.sc.traverse(o => { if (o.material?.map) o.material.map.dispose(); o.material?.dispose?.(); }); this.sc = null; this.run = null; this.waiter = null; this.focus = null; this.zoom = 1; this.guests.clear(); }
}
let G4; const g4 = () => G4 ||= new T.ConeGeometry(.55, 3.2, 20, 1, true);
