// Conexión entre jugadores reales, sin servidor propio: los navegadores se hablan directamente (WebRTC, cifrado).
// Para encontrarse usan repetidores públicos (Nostr), que solo ven avisos cifrados. Librería: Trystero (MIT).
import { joinRoom } from './lib/trystero.js';
const LAT = .04, LNG = .05, KM = 1 / 111;   // cada zona mide unos 4,4 × 4,2 km
const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).get('relay');   // solo para pruebas en local

// Zonas que hay que escuchar: la propia y las vecinas si se está cerca del borde
export const zonesAt = (lng, lat, km) => { const s = new Set(), a = km * KM, b = a / Math.cos(lat / 57.2958); for (const y of [lat - a, lat, lat + a]) for (const x of [lng - b, lng, lng + b]) s.add(Math.floor(x / LNG) + '_' + Math.floor(y / LAT)); return s; };

export class Net {
  // on: { state(id, datos), gone(id), talk(id, datos), chat(id, datos), voice(id, datos), status() }
  constructor(group, on) { this.group = group; this.on = on; this.rooms = new Map(); this.where = new Map(); this.blocked = new Set(); this.failed = 0; }
  move(lng, lat) {
    const want = zonesAt(lng, lat, 1), keep = zonesAt(lng, lat, 1.7);
    for (const [z, r] of this.rooms) if (!keep.has(z)) this.leave(z, r);
    for (const z of want) if (!this.rooms.has(z)) this.join(z);
  }
  join(zone) {
    let room; try { room = joinRoom({ appId: 'ruggii13.github.io/real-live', maxReceiveBytes: 262144, relayConfig: local ? { urls: [local], warnOnRelayFailure: false } : { redundancy: 6, warnOnRelayFailure: false } }, `v1-${this.group}-${zone}`); } catch { return; }   // aún se está cerrando: se reintenta luego
    const act = n => room.makeAction(n), r = { room, s: act('s'), h: act('h'), c: act('c'), v: act('v') }; this.rooms.set(zone, r);
    const hear = (a, f) => a.onMessage((d, { userId }) => { if (!this.blocked.has(userId) && d && typeof d === 'object') f(userId, d); });
    hear(r.s, this.on.state); hear(r.h, this.on.talk); hear(r.c, this.on.chat); hear(r.v, this.on.voice);
    room.onUserJoin(({ userId }) => { let w = this.where.get(userId); if (!w) this.where.set(userId, w = new Set()); w.add(zone); this.on.status(); }, { replay: true });
    room.onUserLeave(({ userId }) => this.drop(userId, zone));
    room.onError(e => { if (e.code === 'peer-connect-failed') this.failed++; if (e.code === 'relay-failed') { this.down = true; this.on.status(); } });
  }
  drop(id, zone) { const w = this.where.get(id); w?.delete(zone); if (w && !w.size) { this.where.delete(id); this.on.gone(id); this.on.status(); } }
  leave(zone, r) { this.rooms.delete(zone); r.room.leave().catch(() => {}); for (const id of [...this.where.keys()]) this.drop(id, zone); }
  close() { for (const [z, r] of [...this.rooms]) this.leave(z, r); }
  get size() { let n = 0; for (const id of this.where.keys()) if (!this.blocked.has(id)) n++; return n; }
  cast(d) { // estado del avatar a toda la zona, menos a quien esté bloqueado; una sola vez a cada persona
    const done = new Set(this.blocked); for (const [z, r] of this.rooms) { const to = [...this.where].filter(([id, w]) => w.has(z) && !done.has(id)).map(q => q[0]); if (!to.length) continue; to.forEach(q => done.add(q)); r.s.send(d, { target: to }).catch(() => {}); }
  }
  to(id, what, d) { if (this.blocked.has(id)) return; for (const z of this.where.get(id) || []) { const r = this.rooms.get(z); if (r) return void r[what].send(d, { target: id }).catch(() => {}); } }
}
