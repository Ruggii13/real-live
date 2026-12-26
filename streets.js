// Red de calles real (OpenStreetMap): un grafo por el que se mueven el avatar y los vecinos.
import { VectorTile, PbfReader } from './lib/vector-tile.js';
import { KIND, hash } from './venue.js?v=13';
const Z = 14, E = 4096, CELL = 40;
export const ROADW = { motorway: 15, trunk: 14, primary: 13, secondary: 11, tertiary: 9, minor: 7, service: 4.5, path: 3 };
const near = (e, x, y) => { const dx = e.b.x - e.a.x, dy = e.b.y - e.a.y, t = Math.max(0, Math.min(1, ((x - e.a.x) * dx + (y - e.a.y) * dy) / (dx * dx + dy * dy || 1))), px = e.a.x + dx * t, py = e.a.y + dy * t; return { e, x: px, y: py, d: Math.hypot(x - px, y - py) }; };
const cells = (x0, y0, x1, y1, f) => { for (let u = Math.floor(Math.min(x0, x1) / CELL); u <= Math.floor(Math.max(x0, x1) / CELL); u++) for (let v = Math.floor(Math.min(y0, y1) / CELL); v <= Math.floor(Math.max(y0, y1) / CELL); v++) f(u + ',' + v); };

export class Streets {
  constructor(load, toM) { this.load = load; this.toM = toM; this.reset(); }
  reset() { this.tiles = new Map(); this.cells = new Map(); this.nodes = new Map(); this.border = new Map(); this.solid = new Map(); this.venues = new Map(); this.side = 1; this.run = {}; this.stop(); this.edge = null; this.free = false; }
  stop() { this.plan = null; }
  update(lng, lat, side) {
    const n = 2 ** Z, fx = (lng + 180) / 360 * n, fy = (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * n, r = 800 / side, run = this.run;
    for (let x = Math.floor(fx - r); x <= Math.floor(fx + r); x++) for (let y = Math.floor(fy - r); y <= Math.floor(fy + r); y++) { const k = x + '/' + y; if (!this.tiles.has(k)) { const c = { lines: [] }; this.tiles.set(k, c); this.read(x, y, c, run).catch(() => setTimeout(() => run === this.run && this.tiles.delete(k), 3000)); } }
  }
  async read(tx, ty, c, run) {
    const data = await this.load(tx, ty); if (run !== this.run || !data.byteLength) return;
    const n = 2 ** Z, ll = (a, b) => [a / n * 360 - 180, Math.atan(Math.sinh(Math.PI * (1 - 2 * b / n))) * 180 / Math.PI], [ox, oy] = this.toM(...ll(tx, ty)), k = (this.toM(...ll(tx + 1, ty))[0] - ox) / E, L = new VectorTile(new PbfReader(new Uint8Array(data))).layers, l = L.transportation;
    const segs = [], lines = [], grid = new Map(); let t0 = performance.now(); const pause = async () => { if (performance.now() - t0 > 6) { await new Promise(r => setTimeout(r)); t0 = performance.now(); } return run !== this.run; };   // por trozos, para no parar la imagen
    for (let i = 0; i < (l?.length || 0); i++) {
      if (await pause()) return; const f = l.feature(i), cl = f.properties.class, w = ROADW[cl]; if (!w || f.type !== 2) continue; const air = !!f.properties.brunnel;
      for (const r of f.loadGeometry()) {
        let len = 0; const p = r.map(q => [ox + q.x * k, oy - q.y * k]); for (let j = 1; j < r.length; j++) {
          len += Math.hypot(p[j][0] - p[j - 1][0], p[j][1] - p[j - 1][1]);
          let t0 = 0, t1 = 1; const a = r[j - 1], b = r[j]; // cada tesela aporta solo lo que cae dentro de ella
          for (const [s, d] of [[a.x, b.x - a.x], [a.y, b.y - a.y]]) { if (!d) { if (s < 0 || s >= E) t1 = -1; continue; } const u = -s / d, v = (E - s) / d; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); }
          if (t1 - t0 < 1e-6) continue; const at = t => [(a.x + (b.x - a.x) * t) * k, -(a.y + (b.y - a.y) * t) * k], A = at(t0), B = at(t1), s = { A, B, air, w, cut: [0, 1], len: Math.hypot(B[0] - A[0], B[1] - A[1]) }; if (s.len < .01) continue;
          segs.push(s); cells(A[0], A[1], B[0], B[1], q => { let e = grid.get(q); if (!e) grid.set(q, e = []); e.push(s); });
        }
        if (f.properties.brunnel !== 'tunnel') lines.push({ p, len, w, cl });
      }
    }
    for (const name of ['building', 'water']) for (let i = 0; i < (L[name]?.length || 0); i++) {   // lo que no se puede atravesar
      const f = L[name].feature(i), q = f.properties; if (f.type !== 3 || q.render_min_height > 3 || q.brunnel === 'tunnel' || q.intermittent) continue;
      const id = {};   // una entrada por contorno: en el centro de una ciudad un solo elemento junta miles de edificios
      for (const g of f.loadGeometry()) {
        if (await pause()) return;
        const r = new Float32Array(g.length * 2); let a = 1e9, b = 1e9, c = -1e9, d = -1e9; g.forEach((q, j) => { const X = r[2 * j] = ox + q.x * k, Y = r[2 * j + 1] = oy - q.y * k; a = Math.min(a, X); c = Math.max(c, X); b = Math.min(b, Y); d = Math.max(d, Y); });
        cells(a, b, c, d, u => { let z = this.solid.get(u); if (!z) this.solid.set(u, z = []); z.push({ id, r, a, b, c, d }); });
      }
    }
    for (let i = 0; i < (L.poi?.length || 0); i++) {   // locales en los que se puede entrar
      const f = L.poi.feature(i), q = f.properties, kind = KIND[q.subclass] || KIND[q.class], name = q['name:es'] || q.name; if (!kind || !name || f.type !== 1) continue;
      const g = f.loadGeometry()[0][0], e = f.extent || E; if (g.x < 0 || g.y < 0 || g.x >= e || g.y >= e) continue; const [lng, lat] = ll(tx + g.x / e, ty + g.y / e), [x, y] = this.toM(lng, lat), key = hash(name + lng.toFixed(4) + lat.toFixed(4)).toString(36); this.venues.set(key, { key, kind, name, x, y });
    }
    // cruces: donde dos calles se tocan, aunque el mapa no traiga un vértice ahí
    const seen = new Set(); let id = 0; for (const s of segs) s.i = id++;
    for (const g of grid.values()) { if (await pause()) return; for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) {
      const s = g[i], q = g[j], key = s.i * 1e6 + q.i; if (seen.has(key)) continue; seen.add(key);
      const dx = s.B[0] - s.A[0], dy = s.B[1] - s.A[1], ex = q.B[0] - q.A[0], ey = q.B[1] - q.A[1], det = dx * ey - dy * ex; if (Math.abs(det) < .02 * s.len * q.len) continue;
      const fx = q.A[0] - s.A[0], fy = q.A[1] - s.A[1], t = (fx * ey - fy * ex) / det, u = (fx * dy - fy * dx) / det, et = .7 / s.len, eu = .7 / q.len; if (t < -et || t > 1 + et || u < -eu || u > 1 + eu) continue;
      const end = t < et || t > 1 - et || u < eu || u > 1 - eu; if (s.air !== q.air && !end || s.air && q.air && !end) continue; // por un puente no se baja a la calle de debajo
      s.cut.push(Math.max(0, Math.min(1, t))); q.cut.push(Math.max(0, Math.min(1, u)));
    } }
    const node = (x, y) => { const X = x + ox, Y = y + oy; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const m = this.nodes.get((Math.round(X) + a) + ',' + (Math.round(Y) + b)); if (m && Math.hypot(m.x - X, m.y - Y) < .75) return m; } const m = { x: X, y: Y, to: [] }; this.nodes.set(Math.round(X) + ',' + Math.round(Y), m); return m; }, S = E * k;
    const link = (a, b, w) => { const e = { a, b, w, len: Math.hypot(a.x - b.x, a.y - b.y) }; a.to.push({ n: b, len: e.len, e }); b.to.push({ n: a, len: e.len, e }); cells(a.x, a.y, b.x, b.y, q => { let z = this.cells.get(q); if (!z) this.cells.set(q, z = []); z.push(e); }); };
    for (const s of segs) { if (await pause()) return; s.cut.sort((a, b) => a - b); let p = null; for (const t of s.cut) { const x = s.A[0] + (s.B[0] - s.A[0]) * t, y = s.A[1] + (s.B[1] - s.A[1]) * t, m = node(x, y); if (p && p !== m) link(p, m, s.w); p = m;
      const side = x < .3 ? 'v' + tx + '/' + ty : x > S - .3 ? 'v' + (tx + 1) + '/' + ty : y > -.3 ? 'h' + tx + '/' + ty : y < -S + .3 ? 'h' + tx + '/' + (ty + 1) : ''; if (side) { let z = this.border.get(side); if (!z) this.border.set(side, z = new Set()); for (const o of z) if (o !== m && Math.hypot(o.x - m.x, o.y - m.y) < 2 && !m.to.some(q => q.n === o)) link(m, o, s.w); z.add(m); } } }
    c.lines = lines; this.changed = true; this.stop();
  }
  get lines() { const o = []; for (const c of this.tiles.values()) o.push(...c.lines); return o; }
  big(n) { const s = new Set([n]), q = [n]; while (q.length && s.size < 250) for (const t of q.pop().to) if (!s.has(t.n)) { s.add(t.n); q.push(t.n); } return s.size >= 250; }
  snap(x, y) { // punto de calle más cercano, evitando trozos sueltos sin salida
    const u0 = Math.floor(x / CELL), v0 = Math.floor(y / CELL), c = new Map(); for (let r = 0; r < 14; r++) { for (let u = -r; u <= r; u++) for (let v = -r; v <= r; v++) if (Math.max(Math.abs(u), Math.abs(v)) === r) for (const e of this.cells.get((u0 + u) + ',' + (v0 + v)) || []) c.set(e, near(e, x, y)); if (r < 1) continue; const b = [...c.values()].filter(q => q.d < r * CELL).sort((a, b) => a.d - b.d).find(q => this.big(q.e.a)); if (b) return b; }
    return [...c.values()].sort((a, b) => a.d - b.d)[0] || null;
  }
  // ¿Hay un edificio o agua aquí? Las calles, puentes y pasajes siempre están abiertos
  blocked(x, y) {
    const u = Math.floor(x / CELL), v = Math.floor(y / CELL);
    const ins = new Set(); for (const { id, r, a, b, c, d } of this.solid.get(u + ',' + v) || []) {
      if (x < a || x > c || y < b || y > d) continue; let k = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > y !== r[j + 1] > y && x < (r[j] - r[i]) * (y - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) k = !k;
      if (k) ins.has(id) ? ins.delete(id) : ins.add(id);   // un contorno dentro de otro es un patio
    }
    if (!ins.size) return false;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const e of this.cells.get((u + a) + ',' + (v + b)) || []) if (near(e, x, y).d < Math.max(e.w / 2, 2.5)) return false;
    return true;
  }
  // A pie: libre en cualquier dirección; al tocar una pared o el agua se resbala por el borde
  roam(x, y, vx, vy, dist) {
    this.free = true; const p = this.plan;
    if (p?.detour && p.path.length && p.vx * vx + p.vy * vy > .95) return this.follow(x, y, dist);
    this.stop(); this.edge = null;
    if (this.blocked(x, y)) return { x: x + vx * dist, y: y + vy * dist };   // si se empieza dentro de un edificio, se puede salir
    for (let a = 0; a <= 64; a += 4) for (const s of a ? [this.side, -this.side] : [1]) {
      const t = s * a / 57.2958, c = Math.cos(t), n = Math.sin(t), wx = vx * c - vy * n, wy = vx * n + vy * c, d = dist * Math.max(c, .35);
      if (this.blocked(x + wx * d, y + wy * d) || this.blocked(x + wx * (d + 2), y + wy * (d + 2))) continue; if (a) this.side = s; return { x: x + wx * d, y: y + wy * d };
    }
    const q = this.snap(x, y); if (!q || q.d > 70) return { x, y };   // pared de frente: se rodea por la calle más cercana
    for (let t = 3; t < q.d; t += 2) if (this.blocked(x + (q.x - x) * t / q.d, y + (q.y - y) * t / q.d)) return { x, y };
    this.edge = q.e; const path = this.route(q.x, q.y, vx, vy); if (!path) return { x, y };
    this.plan = { path: [{ x: q.x, y: q.y, e: q.e }, ...path], vx, vy, detour: true }; return this.follow(x, y, dist);
  }
  // Busca el mejor recorrido por calles hacia (vx, vy) y devuelve los puntos por los que pasar
  route(x, y, vx, vy) {
    if (!this.edge) { const q = this.snap(x, y); if (!q) return null; this.edge = q.e; }
    const dist = new Map(), prev = new Map(), open = [], done = new Set(); let best = null;
    const add = (n, d, p) => { if (d < (dist.get(n) ?? 1e9)) { dist.set(n, d); prev.set(n, p); open.push(n); } };
    for (const n of [this.edge.a, this.edge.b]) { const d = Math.hypot(n.x - x, n.y - y); if (d < .05) for (const t of n.to) { if (((t.n.x - n.x) * vx + (t.n.y - n.y) * vy) > -.25 * t.len) add(t.n, t.len, { e: t.e, n: null }); } else if ((n.x - x) * vx + (n.y - y) * vy > -.25 * d) add(n, d, { e: this.edge, n: null }); }
    while (open.length) {
      let m = 0; for (let i = 1; i < open.length; i++) if (dist.get(open[i]) < dist.get(open[m])) m = i; const n = open.splice(m, 1)[0]; if (done.has(n)) continue; done.add(n);
      const d = dist.get(n), dx = n.x - x, dy = n.y - y, f = dx * vx + dy * vy, g = f - .35 * Math.abs(dx * vy - dy * vx) - .2 * d; if (f > .5 && (!best || g > best.g)) best = { n, g };
      if (d < 340 && done.size < 900) for (const t of n.to) if (!done.has(t.n)) add(t.n, d + t.len, { e: t.e, n });
    }
    if (!best || best.g < -6) return null; const path = []; for (let n = best.n; n; n = prev.get(n).n) path.unshift({ n, e: prev.get(n).e, x: n.x, y: n.y }); return path;
  }
  walk(x, y, vx, vy, dist) { // avanza `dist` metros
    const p = this.plan; if (!p || p.detour || !p.path.length || p.vx * vx + p.vy * vy < .985 || p.left < 0) { const path = this.route(x, y, vx, vy); this.plan = path && { path, vx, vy, left: 90 }; if (!path) { if (this.edge) return { x, y }; this.free = true; return { x: x + vx * dist, y: y + vy * dist }; } }   // sin calles cerca se anda campo a través
    this.plan.left -= dist; return this.follow(x, y, dist);
  }
  follow(x, y, dist) {
    const q = this.plan;
    while (dist > 1e-6 && q.path.length) { const t = q.path[0], d = Math.hypot(t.x - x, t.y - y); this.edge = t.e; if (d > dist) { x += (t.x - x) / d * dist; y += (t.y - y) / d * dist; dist = 0; } else { x = t.x; y = t.y; dist -= d; q.path.shift(); } }
    return { x, y };
  }
}

// Población más cercana a un punto, sacada del propio mapa. A distancias parecidas gana la más grande.
export async function nearestTown(url, lng, lat, ok = () => true) {
  const z = 10, n = 2 ** z, fx = (lng + 180) / 360 * n, fy = (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * n, W = { city: 2.5, town: 1.6, village: 1 };
  const look = async (x, y) => {
    const r = await fetch(url.replace('{z}', z).replace('{x}', x).replace('{y}', y)); if (!r.ok) return []; const l = new VectorTile(new PbfReader(new Uint8Array(await r.arrayBuffer()))).layers.place, out = [];
    for (let i = 0; i < (l?.length || 0); i++) {
      const f = l.feature(i), w = W[f.properties.class], name = f.properties['name:es'] || f.properties.name; if (!w || !name || f.type !== 1) continue;
      const q = f.loadGeometry()[0][0], a = x + q.x / f.extent, b = y + q.y / f.extent, p = { name, lng: a / n * 360 - 180, lat: Math.atan(Math.sinh(Math.PI * (1 - 2 * b / n))) * 180 / Math.PI };
      if (ok(p.lng, p.lat)) out.push({ p, d: Math.hypot(a - fx, b - fy) / w });
    }
    return out;
  };
  const X = Math.floor(fx), Y = Math.floor(fy), best = a => a.sort((s, t) => s.d - t.d)[0]?.p || null, own = best(await look(X, Y)); if (own) return own;
  const all = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (i || j) all.push(look(X + i, Y + j).catch(() => [])); return best((await Promise.all(all)).flat());
}
