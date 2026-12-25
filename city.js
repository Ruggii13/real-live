// Ciudad en 3D a partir del mapa real: contornos y alturas de OpenStreetMap, con fachadas generadas.
import { VectorTile, classifyRings, PbfReader } from './lib/vector-tile.js';
import { T } from './avatars.js';

const Z = 14, E = 4096, CELL = 24, FLOOR = 3.2, BAY = 3.3, BASE = 4;
export const ROADW = { motorway: 15, trunk: 14, primary: 13, secondary: 11, tertiary: 9, minor: 7, service: 4.5, path: 2.4 };
const rand = (a, b = 0) => { let h = Math.imul(Math.round(a * 13) ^ 0x9e3779b9, 2654435761) ^ Math.imul(Math.round(b * 13) + 77, 1597334677); h = Math.imul(h ^ h >>> 15, 2246822519); return ((h ^ h >>> 13) >>> 0) / 4294967296; };

// La niebla y el recorte usan la distancia real al avatar, que está siempre en el origen
T.ShaderChunk.fog_vertex = '#ifdef USE_FOG\n vFogDepth = length( mvPosition.xyz );\n#endif';
export const cut = { me: { value: new T.Vector3(0, 0, 1) }, r: { value: 120 } };
const see = m => { m.onBeforeCompile = s => { s.uniforms.uMe = cut.me; s.uniforms.uR = cut.r; s.fragmentShader = 'uniform vec3 uMe; uniform float uR;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
  if (gl_FragCoord.z < uMe.z) { float k = distance(gl_FragCoord.xy, uMe.xy) / uR; vec2 q = mod(floor(gl_FragCoord.xy), 4.0); float dz = mod(q.x * 5.0 + q.y * 7.0 + mod(q.x * q.y, 3.0) * 3.0, 16.0) / 16.0; if (k < .72 + dz * .5) discard; }`); }; return m; };

// ---------- Texturas dibujadas por código ----------
function paint(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); f(x, w, h); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }
function grain(x, w, h, n, a) { const d = x.getImageData(0, 0, w, h), p = d.data; for (let i = 0; i < p.length; i += 4) { const v = (Math.random() - .5) * n; p[i] += v; p[i + 1] += v; p[i + 2] += v; } x.putImageData(d, 0, 0); if (a) for (let i = 0; i < 26; i++) { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(60,50,40,.0)'); g.addColorStop(.5, `rgba(60,50,40,${a})`); g.addColorStop(1, 'rgba(60,50,40,0)'); x.fillStyle = g; x.fillRect(Math.random() * w, 0, 3 + Math.random() * 22, h); } }
const glassy = (x, a, b, w, h, i) => { const g = x.createLinearGradient(a, b, a + w * .6, b + h); const t = rand(i, 9); g.addColorStop(0, t > .6 ? '#a9bccb' : '#71828f'); g.addColorStop(.5, '#46545f'); g.addColorStop(1, '#2b353d'); x.fillStyle = g; x.fillRect(a, b, w, h); if (t < .45) { x.fillStyle = 'rgba(232,226,212,.75)'; x.fillRect(a + 3, b + 3, w * .3, h - 6); x.fillRect(a + w * .7 - 3, b + 3, w * .3, h - 6); } };
function facade(kind) {
  return paint(1024, 1024, (x, W) => {
    const s = W / 4; x.fillStyle = '#f1efeb'; x.fillRect(0, 0, W, W);
    if (kind === 1) { x.fillStyle = '#dcd4cc'; x.fillRect(0, 0, W, W); for (let r = 0; r < 128; r++) for (let c = 0; c < 33; c++) { const v = 205 + rand(r, c) * 45 | 0; x.fillStyle = `rgb(${v},${v - 6},${v - 10})`; x.fillRect(c * 32 + (r % 2 ? -16 : 0), r * 8, 30, 6.5); } }
    grain(x, W, W, 14, .02);
    for (let i = 0; i < 16; i++) {
      const c = i % 4, r = i / 4 | 0, X = c * s, Y = r * s, u = rand(i, kind);
      if (kind === 3) { x.fillStyle = '#c9ced1'; x.fillRect(X, Y, s, s); for (let k = 0; k < 2; k++) glassy(x, X + 8 + k * s / 2, Y + 26, s / 2 - 14, s - 40, i * 2 + k); x.fillStyle = '#9da4a8'; x.fillRect(X, Y, s, 22); continue; }
      const w = kind === 0 ? 96 : 128, h = kind === 0 ? 176 : 124, a = X + (s - w) / 2, b = Y + (kind === 0 ? 52 : 58);
      x.fillStyle = 'rgba(40,30,25,.22)'; x.fillRect(a - 12, b - 8, w + 28, h + 14);
      x.fillStyle = kind === 1 ? '#e9e4da' : '#fbfaf7'; x.fillRect(a - 13, b - 13, w + 26, h + 20);
      glassy(x, a, b, w, h, i + kind * 20);
      x.fillStyle = kind === 0 ? '#5a4636' : '#eceae4'; x.fillRect(a + w / 2 - 3, b, 6, h); x.fillRect(a, b, 5, h); x.fillRect(a + w - 5, b, 5, h); x.fillRect(a, b, w, 5);
      if (u < .5) { const q = h * (.25 + u); x.fillStyle = kind === 0 ? '#6b7a5e' : '#d9d3c4'; x.fillRect(a, b, w, q); x.fillStyle = 'rgba(0,0,0,.16)'; for (let y = b + 5; y < b + q; y += 8) x.fillRect(a, y, w, 2); }
      if (kind === 0) { // balcón de forja
        x.fillStyle = '#dcd8cf'; x.fillRect(a - 34, Y + s - 26, w + 68, 13); x.fillStyle = 'rgba(30,24,20,.35)'; x.fillRect(a - 30, Y + s - 13, w + 60, 10);
        x.fillStyle = '#23211f'; x.fillRect(a - 32, Y + s - 92, w + 64, 5); for (let k = 0; k <= 16; k++) x.fillRect(a - 32 + k * (w + 61) / 16, Y + s - 90, 3, 66);
      } else if (kind === 2) { // balcón de obra y toldo
        if (u > .35) { x.fillStyle = ['#2f6b4d', '#b5562f', '#3a5f86', '#c49a52'][i % 4]; x.beginPath(); x.moveTo(a - 22, b - 14); x.lineTo(a + w + 22, b - 14); x.lineTo(a + w + 32, b + 44); x.lineTo(a - 32, b + 44); x.fill(); x.fillStyle = 'rgba(0,0,0,.3)'; x.fillRect(a - 20, b + 44, w + 40, 10); }
        x.fillStyle = '#e2dfd8'; x.fillRect(X + 10, Y + s - 78, s - 20, 64); x.fillStyle = 'rgba(0,0,0,.2)'; x.fillRect(X + 10, Y + s - 14, s - 20, 9); x.fillStyle = '#c9c4ba'; x.fillRect(X + 10, Y + s - 80, s - 20, 7);
      } else { x.fillStyle = '#efe9df'; x.fillRect(a - 18, b + h + 4, w + 36, 11); x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(a - 14, b + h + 15, w + 28, 6); }
      x.fillStyle = 'rgba(0,0,0,.07)'; x.fillRect(X, Y, s, 5);
    }
  });
}
const shops = () => paint(2048, 512, (x, W, H) => {
  x.fillStyle = '#cfc8bd'; x.fillRect(0, 0, W, H); grain(x, W, H, 16, .03); const s = W / 8, col = ['#8a2f2a', '#26473a', '#1f3552', '#3b3430', '#a8722c', '#4a5a34', '#54384f', '#d8d2c4'];
  for (let i = 0; i < 8; i++) { const X = i * s; x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(X + 18, 92, s - 32, H - 92);
    if (i % 3 === 2) { x.fillStyle = '#4b3527'; x.fillRect(X + 62, 120, s - 124, H - 120); x.fillStyle = '#6a4c37'; for (const [a, b] of [[72, 140], [134, 140], [72, 320], [134, 320]]) x.fillRect(X + a, b, 50, 150); x.fillStyle = '#c9a34a'; x.fillRect(X + 122, 300, 8, 22); }
    else if (i === 4) { x.fillStyle = '#9aa0a3'; x.fillRect(X + 22, 104, s - 44, H - 104); x.fillStyle = 'rgba(0,0,0,.2)'; for (let y = 110; y < H; y += 14) x.fillRect(X + 22, y, s - 44, 4); }
    else { x.fillStyle = col[i]; x.fillRect(X + 14, 70, s - 28, 66); x.fillStyle = 'rgba(255,255,255,.8)'; x.fillRect(X + 60, 96, s - 120, 12); glassy(x, X + 22, 142, s - 44, H - 190, i + 50); x.fillStyle = 'rgba(255,214,150,.28)'; x.fillRect(X + 26, 146, s - 52, H - 198); x.fillStyle = '#2c2a28'; x.fillRect(X + s / 2 - 4, 142, 8, H - 142); x.fillStyle = col[i]; x.fillRect(X + 22, H - 48, s - 44, 48); } }
  x.fillStyle = '#e2ddd3'; x.fillRect(0, 0, W, 30); x.fillStyle = 'rgba(0,0,0,.28)'; x.fillRect(0, 30, W, 9);
});
const roofTex = () => paint(512, 512, (x, W) => { x.fillStyle = '#d8d8d8'; x.fillRect(0, 0, W, W); for (let r = 0; r < 32; r++) for (let c = 0; c < 32; c++) { const v = 170 + rand(r, c + 5) * 70 | 0; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(c * 16, r * 16, 13, 15); } grain(x, W, W, 20); });
const groundTex = () => paint(512, 512, (x, W) => { x.fillStyle = '#808080'; x.fillRect(0, 0, W, W); for (let i = 0; i < 40; i++) { const r = 10 + Math.random() * 60, a = Math.random() * W, b = Math.random() * W, g = x.createRadialGradient(a, b, 0, a, b, r), v = Math.random() < .5 ? 60 : 170; g.addColorStop(0, `rgba(${v},${v},${v},.07)`); g.addColorStop(1, `rgba(${v},${v},${v},0)`); x.fillStyle = g; x.fillRect(a - r, b - r, r * 2, r * 2); } grain(x, W, W, 46); });
const PAL = ['#f0e0bd', '#e8c795', '#dfae78', '#f3ede0', '#d99a76', '#e9d6c0', '#c98a68', '#f5e6c4', '#d8cfc2', '#e6b98d'].map(c => new T.Color(c)), BRICK = ['#b5694b', '#a85a40', '#c07d5a', '#c99a76'].map(c => new T.Color(c)), GREY = ['#e8e8e6', '#cfd4d6', '#dcd8d0'].map(c => new T.Color(c)), ROOF = ['#b8694a', '#a95f45', '#c07a58', '#a9a49c', '#8f8b86'].map(c => new T.Color(c));

let M;
const mats = () => M ||= {
  f: [0, 1, 2, 3].map(k => see(new T.MeshStandardMaterial({ map: facade(k), vertexColors: true, roughness: k === 3 ? .35 : .92, metalness: k === 3 ? .25 : 0 }))),
  s: see(new T.MeshStandardMaterial({ map: shops(), vertexColors: true, roughness: .8 })), r: see(new T.MeshStandardMaterial({ map: roofTex(), vertexColors: true, roughness: .95 })),
  trunk: new T.MeshLambertMaterial({ color: '#6b5442' }), leaf: see(new T.MeshLambertMaterial({ map: leafTex(), alphaTest: .45, side: T.DoubleSide, vertexColors: true })), car: new T.MeshStandardMaterial({ vertexColors: true, roughness: .35, metalness: .3 }), post: new T.MeshStandardMaterial({ color: '#2d3432', roughness: .6 })
};

function merge(parts) { // [geometry, color, matrix]
  const p = [], n = [], c = []; for (const [g0, col, m] of parts) { const g = (g0.index ? g0.toNonIndexed() : g0.clone()).applyMatrix4(m), k = new T.Color(col), a = g.attributes; p.push(...a.position.array); n.push(...a.normal.array); for (let i = 0; i < a.position.count; i++) c.push(k.r, k.g, k.b); }
  const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(p, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); o.setAttribute('color', new T.Float32BufferAttribute(c, 3)); return o;
}
const mv = (x, y, z, sx = 1, sy = 1, sz = 1) => new T.Matrix4().makeScale(sx, sy, sz).setPosition(x, y, z);
function treeGeo() { // copa hecha de racimos de hojas recortados
  const p = [], n = [], u = [], c = [], q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), o = new T.Vector3();
  for (let i = 0; i < 46; i++) {
    const a = rand(i, 1) * 6.283, z = rand(i, 2) * 2 - 1, r = Math.cbrt(.25 + rand(i, 3) * .75), h = Math.sqrt(1 - z * z); o.set(Math.cos(a) * h * r * 1.9, 5.1 + z * r * 1.75, Math.sin(a) * h * r * 1.9);
    q.setFromEuler(e.set(rand(i, 4) * 6.283, rand(i, 5) * 6.283, rand(i, 6) * 6.283)); const s = .85 + rand(i, 7) * .45, k = .55 + (o.y - 3.2) * .13 + rand(i, 8) * .12;
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { v.set(x * s, y * s, 0).applyQuaternion(q).add(o); p.push(v.x, v.y, v.z); v.y -= 4.6; v.normalize(); n.push(v.x, v.y * .8 + .35, v.z); u.push((x + 1) / 2, (y + 1) / 2); c.push(k, k, k); }
  }
  const g = new T.BufferGeometry(); for (const [k, a, s] of [['position', p, 3], ['normal', n, 3], ['uv', u, 2], ['color', c, 3]]) g.setAttribute(k, new T.Float32BufferAttribute(a, s)); return g;
}
const leafTex = () => { const t = paint(256, 256, (x, W) => { x.clearRect(0, 0, W, W); for (let i = 0; i < 150; i++) { const a = rand(i, 21) * 6.283, r = Math.sqrt(rand(i, 22)) * 104; x.save(); x.translate(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); x.rotate(rand(i, 23) * 6.283); const l = 26 + rand(i, 24) * 26; x.fillStyle = `hsl(${84 + rand(i, 25) * 22},${34 + rand(i, 26) * 14}%,${l}%)`; x.beginPath(); x.ellipse(0, 0, 15, 7, 0, 0, 7); x.fill(); x.restore(); } }); return t; };
function carGeo() {
  const w = new T.CylinderGeometry(.33, .33, .22, 10).rotateZ(Math.PI / 2), pr = (pts, wd) => { const s = new T.Shape(pts.map(q => new T.Vector2(...q))); const g = new T.ExtrudeGeometry(s, { depth: wd - .16, bevelSize: .08, bevelThickness: .08, bevelSegments: 1 }); g.translate(0, 0, -(wd - .16) / 2); g.rotateY(-Math.PI / 2); return g; }, I = mv(0, 0, 0);
  return merge([[pr([[-2.05, .35], [2.05, .35], [2.1, .7], [1.95, .9], [.95, 1], [-1.9, 1.02], [-2.08, .8]], 1.78), '#ffffff', I], [pr([[-1.75, 1], [.95, 1], [.3, 1.46], [-1.35, 1.48]], 1.55), '#1d262c', I], [pr([[-1.3, 1.46], [.28, 1.46], [.1, 1.53], [-1.15, 1.54]], 1.45), '#ffffff', I],
    ...[[-.82, 1.3], [.82, 1.3], [-.82, -1.3], [.82, -1.3]].map(([x, z]) => [w, '#17181a', mv(x, .33, z)]), [new T.BoxGeometry(1.4, .13, .05), '#fff6d8', mv(0, .74, 2.13)], [new T.BoxGeometry(1.5, .13, .05), '#a01712', mv(0, .8, -2.13)]]);
}
let G;
const geos = () => G ||= { tree: treeGeo(), trunk: new T.CylinderGeometry(.13, .22, 4, 8).translate(0, 2, 0), car: carGeo(), post: new T.CylinderGeometry(.05, .08, 5, 8).translate(0, 2.5, 0), lamp: new T.SphereGeometry(.24, 12, 8).translate(0, 5.15, 0) };

class Buf { constructor() { this.p = []; this.n = []; this.u = []; this.c = []; } mesh(m, o) { if (!this.p.length) return; const g = new T.BufferGeometry(); for (const [k, a, s] of [['position', this.p, 3], ['normal', this.n, 3], ['uv', this.u, 2], ['color', this.c, 3]]) g.setAttribute(k, new T.Float32BufferAttribute(a, s)); const q = new T.Mesh(g, m); q.castShadow = q.receiveShadow = true; o.add(q); } }
const inPoly = (r, x, y) => { let k = false; for (const q of r) for (let i = 0, j = q.length - 1; i < q.length; j = i++) if (q[i][1] > y !== q[j][1] > y && x < (q[j][0] - q[i][0]) * (y - q[i][1]) / (q[j][1] - q[i][1]) + q[i][0]) k = !k; return k; };
const area = r => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] - r[i][0]) * (r[j][1] + r[i][1]); return a / 2; }; // >0: horario con y al norte

export class City {
  constructor(world, load, toM) { this.world = world; this.load = load; this.toM = toM; this.reset(); this.queue = Promise.resolve(); }
  reset() { for (const c of this.tiles?.values() || []) c.g && this.drop(c); this.tiles = new Map(); this.cells = new Map(); this.run = {}; }
  drop(c) { this.world.remove(c.g); c.g.traverse(o => { if (o.isMesh && !o.isInstancedMesh) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); }); }
  tileAt(lng, lat) { const n = 2 ** Z; return [(lng + 180) / 360 * n, (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * n]; }
  update(lng, lat, px, py, side) {
    const [fx, fy] = this.tileAt(lng, lat), r = 520 / side, want = new Set(), run = this.run;
    for (let x = Math.floor(fx - r); x <= Math.floor(fx + r); x++) for (let y = Math.floor(fy - r); y <= Math.floor(fy + r); y++) want.add(x + '/' + y);
    const first = Math.floor(fx) + '/' + Math.floor(fy);
    for (const k of [first, ...want]) if (!this.tiles.has(k)) { const c = { k }; this.tiles.set(k, c); c.ready = this.queue = this.queue.then(() => run === this.run ? this.build(c, run) : 0).catch(e => { console.warn('tesela', k, e.message); this.tiles.delete(k); }); }
    for (const [k, c] of this.tiles) { if (c.g) { c.g.position.set(c.x - px, 0, -(c.y - py)); this.near(c, px, py); } const [x, y] = k.split('/').map(Number); if (!want.has(k) && c.g && Math.hypot(x + .5 - fx, y + .5 - fy) > 2.2) { this.drop(c); this.tiles.delete(k); for (const q of this.cells.values()) { q.b = q.b.filter(z => z.k !== k); q.r = q.r.filter(z => z.k !== k); } } }
  }
  near(c, px, py) { // solo se dibuja el mobiliario cercano, para no cargar el móvil
    if (!c.inst || (c.at && Math.hypot(c.at[0] - px, c.at[1] - py) < 35)) return; c.at = [px, py];
    for (const { o, list, f, far } of c.inst) { let n = 0; for (const q of list) if (n < 900 && Math.hypot(q[0] + c.x - px, q[1] + c.y - py) < far) f(o, q, n++); o.count = n; o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true; }
  }
  cell(x, y) { return this.cells.get((x / CELL | 0) + (x < 0 ? -1 : 0) + ',' + ((y / CELL | 0) + (y < 0 ? -1 : 0))); }
  put(kind, o, x0, y0, x1, y1) { for (let a = Math.floor(x0 / CELL); a <= Math.floor(x1 / CELL); a++) for (let b = Math.floor(y0 / CELL); b <= Math.floor(y1 / CELL); b++) { const k = a + ',' + b; let c = this.cells.get(k); if (!c) this.cells.set(k, c = { b: [], r: [] }); c[kind].push(o); } }
  inside(x, y) { const c = this.cell(x, y); return !!c && c.b.some(o => inPoly(o.r, x, y)) && !this.onRoad(x, y, 1.6); }
  onRoad(x, y, m) { const c = this.cell(x, y); return !!c && c.r.some(({ a, b, w }) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t) < (m ?? w / 2 + .6); }); }
  async build(c, run) {
    const [x, y] = c.k.split('/').map(Number), data = await this.load(x, y); if (run !== this.run) return;
    const n = 2 ** Z, ll = (a, b) => [a / n * 360 - 180, Math.atan(Math.sinh(Math.PI * (1 - 2 * b / n))) * 180 / Math.PI];
    const [ox, oy] = this.toM(...ll(x, y)), [ex, ey] = this.toM(...ll(x + 1, y + 1)), k = (ex - ox) / E; Object.assign(c, { x: ox, y: oy, lines: [] });
    const g = new T.Group(); if (!data.byteLength) { c.g = g; return; }
    const vt = new VectorTile(new PbfReader(new Uint8Array(data))), wait = () => new Promise(r => setTimeout(r)), W = q => [q.x * k, -q.y * k]; // local: x este, y norte
    // calles
    const cars = [], posts = [], tl = vt.layers.transportation;
    for (let i = 0; i < (tl?.length || 0); i++) { const f = tl.feature(i), cl = f.properties.class, w = ROADW[cl]; if (!w || f.properties.brunnel === 'tunnel' || f.type !== 2) continue;
      for (const r of f.loadGeometry()) { const p = r.map(W); let len = 0; for (let j = 1; j < p.length; j++) { const a = [p[j - 1][0] + ox, p[j - 1][1] + oy], b = [p[j][0] + ox, p[j][1] + oy]; this.put('r', { a, b, w, k: c.k }, Math.min(a[0], b[0]) - 8, Math.min(a[1], b[1]) - 8, Math.max(a[0], b[0]) + 8, Math.max(a[1], b[1]) + 8); len += Math.hypot(b[0] - a[0], b[1] - a[1]); }
        c.lines.push({ p: p.map(q => [q[0] + ox, q[1] + oy]), len, w, cl });
        if (/minor|tertiary|secondary/.test(cl) && len > 40) { let d = 0, nc = 14, np = 9; for (let j = 1; j < p.length; j++) { const dx = p[j][0] - p[j - 1][0], dy = p[j][1] - p[j - 1][1], s = Math.hypot(dx, dy), nx = dy / s, ny = -dx / s; if (!s) continue;
          while (nc < d + s && nc < len - 14) { const t = (nc - d) / s, X = p[j - 1][0] + dx * t, Y = p[j - 1][1] + dy * t; for (const q of [1, -1]) if (cl !== 'secondary' && rand(X + q, Y) < .42) cars.push([X + nx * q * (w / 2 - .75), Y + ny * q * (w / 2 - .75), Math.atan2(dx, dy) + (q < 0 ? Math.PI : 0)]); nc += 5.6; }
          while (np < d + s) { const t = (np - d) / s, q = np / 26 % 2 < 1 ? 1 : -1; posts.push([p[j - 1][0] + dx * t + nx * q * (w / 2 + .7), p[j - 1][1] + dy * t + ny * q * (w / 2 + .7)]); np += 26; } d += s; } } } }
    await wait();
    // edificios
    const m = mats(), F = m.f.map(() => new Buf()), S = new Buf(), R = new Buf(), bl = vt.layers.building, edge = (a, b) => (a.x === b.x && (a.x <= 0 || a.x >= E)) || (a.y === b.y && (a.y <= 0 || a.y >= E)); let count = 0;
    for (let i = 0; i < (bl?.length || 0); i++) { const f = bl.feature(i); if (f.properties.hide_3d) continue; const H = Math.max(3.4, +f.properties.render_height || 5), y0 = Math.max(0, +f.properties.render_min_height || 0);
      for (const poly of classifyRings(f.loadGeometry())) {
        const rings = poly.map(r => { const o = r.slice(); if (o.length > 1 && o[0].x === o[o.length - 1].x && o[0].y === o[o.length - 1].y) o.pop(); return o; }).filter(r => r.length > 2); if (!rings.length) continue;
        const L = rings.map(r => r.map(W)), A = Math.abs(area(L[0])); if (A < 3) continue; const [sx, sy] = L[0][0], u = rand(sx, sy), v = rand(sy, sx);
        const kind = H > 60 ? 3 : H > 26 ? (u < .6 ? 2 : 1) : u < .5 ? 0 : u < .75 ? 2 : 1, col = kind === 1 ? BRICK[v * 4 | 0] : kind === 3 ? GREY[v * 3 | 0] : PAL[v * 10 | 0], rc = ROOF[H < 26 && A < 900 ? v * 3 | 0 : 3 + (v * 2 | 0)];
        if (y0 < 2.5) { const wr = L.map(r => r.map(q => [q[0] + ox, q[1] + oy])), xs = wr[0].map(q => q[0]), ys = wr[0].map(q => q[1]); this.put('b', { r: wr, k: c.k }, Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)); }
        const top = H, base = y0 < 1 && H > 7 && A > 40 ? BASE : y0, fl = Math.max(1, Math.round((top - base) / FLOOR));
        rings.forEach((r, ri) => { const p = L[ri], cw = area(p) > 0, inv = ri ? cw : !cw; for (let j = 0; j < p.length; j++) { const j2 = (j + 1) % p.length; if (edge(r[j], r[j2])) continue; let a = p[j], b = p[j2]; if (!inv) [a, b] = [b, a]; const len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < .1) continue; const nx = (b[1] - a[1]) / len, nz = (b[0] - a[0]) / len;
          const nb = len < 2 ? 0 : Math.max(1, Math.round(len / BAY)), quad = (B, lo, hi, u0, u1, v0, v1, cc) => { B.p.push(a[0], lo, -a[1], b[0], lo, -b[1], b[0], hi, -b[1], a[0], lo, -a[1], b[0], hi, -b[1], a[0], hi, -a[1]); B.u.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1); for (let q = 0; q < 6; q++) { B.n.push(nx, 0, nz); B.c.push(cc.r, cc.g, cc.b); } };
          const o = (rand(a[0], a[1]) * 8 | 0); quad(F[kind], base, top, nb ? o / 4 : .002, nb ? (o + nb) / 4 : .01, 0, fl / 4, col); if (base === BASE) quad(S, 0, BASE, nb ? o / 8 : .001, nb ? (o + nb) / 8 : .004, 0, 1, PAL[3]); } });
        const v2 = L.map(r => r.map(q => new T.Vector2(q[0], q[1]))), all = v2.flat(); for (const t of T.ShapeUtils.triangulateShape(v2[0], v2.slice(1))) { let [a, b, d] = t.map(q => all[q]); if ((b.x - a.x) * (d.y - a.y) - (b.y - a.y) * (d.x - a.x) < 0) [b, d] = [d, b]; for (const q of [a, b, d]) { R.p.push(q.x, top, -q.y); R.n.push(0, 1, 0); R.u.push(q.x / 6, q.y / 6); R.c.push(rc.r, rc.g, rc.b); } }
        if (++count % 500 === 0) { await wait(); if (run !== this.run) return; }
      } }
    F.forEach((b, i) => b.mesh(m.f[i], g)); S.mesh(m.s, g); R.mesh(m.r, g); await wait();
    // árboles en zonas verdes reales
    const trees = [], lc = vt.layers.landcover; for (let i = 0; i < (lc?.length || 0) && trees.length < 6000; i++) { const f = lc.feature(i), wood = f.properties.class === 'wood'; if (!wood && f.properties.class !== 'grass') continue;
      for (const poly of classifyRings(f.loadGeometry())) { const L = poly.map(r => r.map(W)), xs = L[0].map(q => q[0]), ys = L[0].map(q => q[1]), st = wood ? 9 : 13; for (let X = Math.max(0, Math.min(...xs)) + 3; X < Math.min(E * k, Math.max(...xs)); X += st) for (let Y = Math.min(0, Math.max(...ys)) - 3; Y > Math.max(-E * k, Math.min(...ys)); Y -= st) { const a = X + (rand(X, Y) - .5) * st * .8, b = Y + (rand(Y, X) - .5) * st * .8; if (trees.length < 6000 && inPoly(L, a, b) && !this.onRoad(a + ox, b + oy) && !this.inside(a + ox, b + oy)) trees.push([a, b, rand(a, b)]); } } }
    c.inst = []; const inst = (ge, ma, list, f, sh, far = 230) => { if (!list.length) return; const o = new T.InstancedMesh(ge, ma, Math.min(list.length, 900)); o.castShadow = sh; o.frustumCulled = false; o.count = 0; g.add(o); c.inst.push({ o, list, f, far }); }, d = new T.Object3D(), kc = new T.Color(), ge = geos();
    const tf = (tint) => (o, q, i) => { d.position.set(q[0], 0, -q[1]); d.rotation.set(0, q[2] * 6.28, 0); d.scale.setScalar(.75 + q[2] * .75); d.updateMatrix(); o.setMatrixAt(i, d.matrix); if (tint) o.setColorAt(i, kc.setHSL(.2 + q[2] * .07, .3, .78 + q[2] * .2)); }; inst(ge.tree, m.leaf, trees, tf(1), true, 300); inst(ge.trunk, m.trunk, trees, tf(0), true, 300);
    const free = q => !this.inside(q[0] + ox, q[1] + oy), CC = ['#e9eaeb', '#c4c8cb', '#7d8388', '#24272b', '#8d1f1f', '#27446b', '#e9eaeb', '#4b5054'];
    inst(ge.car, m.car, cars.filter(q => { const X = q[0] + ox, Y = q[1] + oy, ce = this.cell(X, Y); return !ce?.b.some(o => inPoly(o.r, X, Y)); }), (o, q, i) => { d.position.set(q[0], 0, -q[1]); d.rotation.set(0, Math.PI - q[2], 0); d.scale.setScalar(1); d.updateMatrix(); o.setMatrixAt(i, d.matrix); o.setColorAt(i, kc.set(CC[rand(q[0], q[1] + 3) * 8 | 0])); }, true);
    const pf = (o, q, i) => { d.position.set(q[0], 0, -q[1]); d.rotation.set(0, 0, 0); d.scale.setScalar(1); d.updateMatrix(); o.setMatrixAt(i, d.matrix); }, ps = posts.filter(free); inst(ge.post, m.post, ps, pf, false); inst(ge.lamp, m.trunk, ps, pf, false);
    c.g = g; this.world.add(g); this.changed = true;
  }
  get lines() { const o = []; for (const c of this.tiles.values()) if (c.g && c.lines) o.push(...c.lines); return o; }
}
export function floor() { // grano del suelo y sombras, sobre el mapa plano
  const o = new T.Group(), t = groundTex(); t.repeat.set(70, 70);
  const a = new T.Mesh(new T.PlaneGeometry(420, 420), new T.MeshBasicMaterial({ map: t, blending: T.CustomBlending, blendSrc: T.DstColorFactor, blendDst: T.SrcColorFactor, toneMapped: false, transparent: true, depthWrite: false, fog: false })); t.colorSpace = T.NoColorSpace; a.material.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <colorspace_fragment>', ''); };
  const b = new T.Mesh(new T.PlaneGeometry(320, 320), new T.ShadowMaterial({ opacity: .42, depthWrite: false })); b.receiveShadow = true; b.position.y = .03; a.position.y = .02; a.rotation.x = b.rotation.x = -Math.PI / 2; a.renderOrder = -5; b.renderOrder = -4; o.add(a, b);
  o.userData.move = (x, y) => t.offset.set(x / 6 % 1, y / 6 % 1); return o;
}
