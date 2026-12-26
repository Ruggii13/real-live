// Conexión entre jugadores reales, sin servidor propio ni coste: pasa por repetidores públicos MQTT, así funciona en cualquier red
// y nadie ve la dirección IP de los demás. Se usan dos a la vez por si uno falla. Chat y voz van cifrados de persona a persona.
const HOSTS = ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt'];
const LAT = .09, LNG = .12, KM = 1 / 111;   // cada zona mide unos 10 km
const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).get('relay');   // solo para pruebas en local
const enc = new TextEncoder(), dec = new TextDecoder(), C = crypto.subtle, AES = { name: 'AES-GCM', length: 256 }, EC = { name: 'ECDH', namedCurve: 'P-256' };
const hex = b => [...new Uint8Array(b)].map(v => v.toString(16).padStart(2, '0')).join(''), b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))), raw = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const sha = s => C.digest('SHA-256', typeof s === 'string' ? enc.encode(s) : s), idOf = async pub => hex(await sha(pub)).slice(0, 24);
const seal = async (key, o) => { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await C.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(o)))), r = new Uint8Array(12 + c.length); r.set(iv); r.set(c, 12); return r; };
const unseal = async (key, b) => JSON.parse(dec.decode(await C.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, key, b.slice(12))));

const cell = (lng, lat) => Math.floor(lng / LNG) + '_' + Math.floor(lat / LAT);
export const zonesAt = (lng, lat, km) => { const s = new Set(), a = km * KM, b = a / Math.cos(lat / 57.2958); for (const y of [lat - a, lat, lat + a]) for (const x of [lng - b, lng, lng + b]) s.add(cell(x, y)); return s; };

// Cliente MQTT 3.1.1 mínimo: conectar, suscribirse y publicar sin confirmación
class Link {
  constructor(url, topics, on) { this.url = url; this.topics = topics; this.on = on; this.wait = 1500; this.open(); }
  open() {
    if (this.dead) return; let buf = new Uint8Array(0), ws; try { ws = this.ws = new WebSocket(this.url, 'mqtt'); } catch { return this.again(); } ws.binaryType = 'arraybuffer';
    const slow = setTimeout(() => ws.close(), 12000);
    ws.onopen = () => this.send(0x10, [...this.str('MQTT'), 4, 2, 0, 50, ...this.str('rl' + hex(crypto.getRandomValues(new Uint8Array(9))))]);
    ws.onmessage = e => {
      const n = new Uint8Array(e.data), j = new Uint8Array(buf.length + n.length); j.set(buf); j.set(n, buf.length); buf = j;
      for (;;) {
        let len = 0, k = 1, m = 1, v; do { if (k >= buf.length) return; v = buf[k++]; len += (v & 127) * m; m *= 128; } while (v & 128 && k < 5);
        if (len > 65536) return ws.close(); if (buf.length < k + len) return; const type = buf[0] >> 4, q = buf[0] >> 1 & 3, p = buf.slice(k, k + len); buf = buf.slice(k + len);
        if (type === 2) { if (p[1]) return ws.close(); clearTimeout(slow); this.up = true; this.wait = 1500; if (this.topics.size) this.sub([...this.topics]); clearInterval(this.beat); this.beat = setInterval(() => this.send(0xc0, []), 25000); this.on.status(); }
        if (type === 3) { const t = p[0] << 8 | p[1]; this.on.message(dec.decode(p.slice(2, 2 + t)), p.slice(2 + t + (q ? 2 : 0))); }
      }
    };
    ws.onclose = () => { clearTimeout(slow); clearInterval(this.beat); this.up = false; this.on.status(); this.again(); };
  }
  again() { if (!this.dead) setTimeout(() => this.open(), this.wait = Math.min(this.wait * 1.6, 20000)); }
  str(s) { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; }
  send(head, body) { if (this.ws?.readyState !== 1) return; const l = []; let n = body.length; do { let b = n % 128; n = n / 128 | 0; l.push(n ? b | 128 : b); } while (n); const o = new Uint8Array(1 + l.length + body.length); o[0] = head; o.set(l, 1); o.set(body, 1 + l.length); this.ws.send(o); }
  sub(ts) { if (this.up) this.send(0x82, [0, 1, ...ts.flatMap(t => [...this.str(t), 0])]); }
  unsub(ts) { if (this.up) this.send(0xa2, [0, 2, ...ts.flatMap(t => this.str(t))]); }
  pub(topic, data) { if (!this.up || this.ws.bufferedAmount > 60000) return; const t = this.str(topic), b = new Uint8Array(t.length + data.length); b.set(t); b.set(data, t.length); this.send(0x30, b); }
  close() { this.dead = true; clearInterval(this.beat); this.ws?.close(); }
}

// Identidad: un par de claves guardado en el navegador. Una segunda ventana del mismo navegador recibe otra, para que se vean entre sí
async function identity() {
  const first = !navigator.locks || await new Promise(ok => navigator.locks.request('real-live-id', { ifAvailable: true }, l => { ok(!!l); return l && new Promise(() => {}); }).catch(() => ok(true)));
  const load = async j => ({ priv: await C.importKey('jwk', j, EC, false, ['deriveKey']), pub: await C.exportKey('raw', await C.importKey('jwk', { kty: j.kty, crv: j.crv, x: j.x, y: j.y }, EC, true, [])) });
  if (first) try { return await load(JSON.parse(localStorage.getItem('real-live:id'))); } catch {}
  const j = await C.exportKey('jwk', (await C.generateKey(EC, true, ['deriveKey'])).privateKey); delete j.key_ops; if (first) try { localStorage.setItem('real-live:id', JSON.stringify(j)); } catch {} return load(j);
}

export class Net {
  // on: { state(id, datos), bye(id), talk(id, datos), chat(id, datos), voice(id, datos), status() }
  constructor(group, on) { this.group = group; this.on = on; this.zones = new Map(); this.byTopic = new Map(); this.keys = new Map(); this.last = new Map(); this.seen = new Set(); this.blocked = new Set(); this.hidden = new Set(); this.told = new Map(); this.topics = new Set(); this.links = []; this.n = Date.now(); this.start(); }
  async start() {
    const me = this.me = await identity(); this.id = await idOf(me.pub); this.pub = b64(me.pub); if (this.dead) return; this.inbox = `rl2/u/${this.id}`; this.topics.add(this.inbox);
    const on = { status: () => this.on.status(), message: (t, b) => this.read(t, b).catch(() => {}) }; this.links = (local ? [local] : HOSTS).map(u => new Link(u, this.topics, on));
  }
  get up() { return this.links.some(l => l.up); }
  async zone(z) { let q = this.zones.get(z); if (!q) { q = { on: false }; this.zones.set(z, q); const h = await sha(`real-live|${this.group}|${z}`); q.topic = 'rl2/z/' + hex(await sha(h)).slice(0, 24); q.key = await C.importKey('raw', h, AES, false, ['encrypt', 'decrypt']); this.byTopic.set(q.topic, q); if (q.on) this.listen(q, true); } return q; }
  listen(q, on) { q.on = on; if (!q.topic) return; if (on) this.topics.add(q.topic); else this.topics.delete(q.topic); for (const l of this.links) l[on ? 'sub' : 'unsub']([q.topic]); }
  move(lng, lat) {
    this.here = cell(lng, lat); const want = zonesAt(lng, lat, 4), keep = zonesAt(lng, lat, 6);
    for (const [z, q] of this.zones) if (q.on && !keep.has(z)) this.listen(q, false);
    for (const z of want) { const q = this.zones.get(z); if (!q) { this.zone(z); this.zones.get(z).on = true; } else if (!q.on) this.listen(q, true); }
  }
  async key(id, pub) { // clave compartida con otra persona; el identificador sale de su clave, así que nadie puede hacerse pasar por ella en el chat
    let k = this.keys.get(id); if (k || !pub) return k; const p = raw(pub); if (await idOf(p) !== id) return; k = await C.deriveKey({ name: 'ECDH', public: await C.importKey('raw', p, EC, false, []) }, this.me.priv, AES, false, ['encrypt', 'decrypt']); if (this.keys.size > 400) this.keys.delete(this.keys.keys().next().value); this.keys.set(id, k); return k;
  }
  async read(topic, b) {
    if (b.length > 9000) return;
    if (topic === this.inbox) {
      const id = hex(b.slice(0, 12)), k = this.keys.get(id); if (!k || this.blocked.has(id)) return; const { m, w, t, d } = await unseal(k, b.slice(12)), tag = id + m;
      if (Math.abs(Date.now() - t) > 6e5 || this.seen.has(tag) || !d || typeof d !== 'object') return; this.seen.add(tag); if (this.seen.size > 600) this.seen.delete(this.seen.values().next().value); if (w === 'h' || w === 'c' || w === 'v') this.on[{ h: 'talk', c: 'chat', v: 'voice' }[w]](id, d); return;
    }
    const z = this.byTopic.get(topic); if (!z?.on) return; const d = await unseal(z.key, b); if (typeof d.i !== 'string' || d.i === this.id || this.hidden.has(d.i) || !(d.q > (this.last.get(d.i) || 0))) return;
    if (!await this.key(d.i, d.k) || !(d.q > (this.last.get(d.i) || 0))) return; if (this.last.size > 800) this.last.clear(); this.last.set(d.i, d.q);
    if (this.blocked.has(d.i)) { if (Date.now() - (this.told.get(d.i) || 0) > 30000) { this.told.set(d.i, Date.now()); this.to(d.i, 'h', { k: 'block' }, true); } return; }   // así el bloqueado también deja de verte
    d.x ? this.on.bye(d.i) : this.on.state(d.i, d);
  }
  async cast(d) { if (!this.up || !this.here) return; const q = await this.zone(this.here); if (!q.key) return; const b = await seal(q.key, { ...d, i: this.id, k: this.pub, q: this.n = Math.max(this.n + 1, Date.now()) }); for (const l of this.links) l.pub(q.topic, b); }
  async to(id, w, d, force) { const k = this.keys.get(id); if (!k || this.blocked.has(id) && !force) return; const b = await seal(k, { m: this.n = Math.max(this.n + 1, Date.now()), w, t: Date.now(), d }), o = new Uint8Array(12 + b.length); o.set(this.id.match(/../g).map(h => parseInt(h, 16))); o.set(b, 12); for (const l of this.links) l.pub(`rl2/u/${id}`, o); }
  close() { this.dead = true; this.cast({ x: 1 }).finally(() => this.links.forEach(l => l.close())); }
}

// Sala de una partida: solo se lee y se escribe con su código, que viaja en el QR. Funciona sin entrar al mapa
export class Room {
  constructor(code, on) { this.code = code; this.links = []; this.start(on); }
  async start(on) {
    const h = await sha('real-live|sala|' + this.code); this.topic = 'rl2/g/' + hex(await sha(h)).slice(0, 24); this.key = await C.importKey('raw', h, AES, false, ['encrypt', 'decrypt']); if (this.dead) return; const seen = new Set();
    const read = async (t, b) => { if (b.length > 9000) return; const d = await unseal(this.key, b); if (!d || typeof d !== 'object' || typeof d.m !== 'string' || seen.has(d.m)) return; seen.add(d.m); if (seen.size > 900) seen.delete(seen.values().next().value); on.message(d); };
    this.links = (local ? [local] : HOSTS).map(u => new Link(u, new Set([this.topic]), { status: () => on.status(), message: (t, b) => read(t, b).catch(() => {}) }));
  }
  get up() { return this.links.some(l => l.up); }
  async send(d) { if (!this.up) return; const b = await seal(this.key, { ...d, m: hex(crypto.getRandomValues(new Uint8Array(6))) }); for (const l of this.links) l.pub(this.topic, b); }
  close() { this.dead = true; setTimeout(() => this.links.forEach(l => l.close()), 400); }   // da tiempo a que salga la despedida
}
export const newCode = () => b64(crypto.getRandomValues(new Uint8Array(16))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
