// Juegos en grupo. Cada móvil enseña la partida y uno hace de anfitrión: reparte el estado a los demás. Si se va, le sustituye otro.
import { Room, newCode } from './net.js?v=12';
import { TEMAS, cuantas, frase, conNombre, alAzar } from './frases.js?v=12';
import qrcode from './lib/qrcode.js';

const LATIDO = 2500, FUERA = 13000, MAX = 20, RONDAS = 20, PREDICE = 30000, PROPIAS = 10, COD = /^[\w-]{22}$/;
const texto = (v, n) => typeof v === 'string' ? v.slice(0, n) : '', entero = v => Number.isInteger(v) && v >= 0 ? v : 0, clave = v => typeof v === 'string' && /^[0-9a-f]{12}$/.test(v), claves = v => Array.isArray(v) ? [...new Set(v.filter(clave))].slice(0, MAX) : [];
const llano = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9ñ]+/g, ' ').trim();   // para comparar nombres sin mayúsculas, acentos ni signos
const propia = t => { t = texto(t, 130).replace(/\s+/g, ' ').trim().replace(/^yo\s+nunca[\s,.…]*/i, '').replace(/[.\s…]+$/, '').slice(0, 100); return t ? t[0].toLowerCase() + t.slice(1) : ''; };

class Partida {
  constructor(code, nombre, anfitrion, libre, cambia) {
    this.code = code; this.cambia = cambia; this.visto = new Map(); this.usadas = new Set(); this.nace = performance.now();
    let id; try { id = sessionStorage.getItem('rl:sala:' + code); } catch {} if (!clave(id)) id = [...crypto.getRandomValues(new Uint8Array(6))].map(v => v.toString(16).padStart(2, '0')).join(''); try { sessionStorage.setItem('rl:sala:' + code, id); } catch {}   // al recargar se vuelve al mismo puesto
    this.yo = { id, n: nombre, listo: 0, r: 0, a: -1, mayor: 0, sig: 0, pv: 0, pr: [], fr: [] }; this.preds = new Map(); this.propias = new Map(); this.dichas = new Set(); this.cola = []; this.e = anfitrion ? { v: 1, h: id, f: 'sala', libre, js: [this.ficha(id, nombre)], fuera: [], t: '', r: 0, q: 0, w: -1, x: '', c: 0, i: 0, tope: RONDAS, sinp: 0 } : null;
    this.room = new Room(code, { status: () => { this.manda(); this.cambia(); }, message: d => this.recibe(d) }); this.reloj = setInterval(() => this.late(), LATIDO); this.rapido = setInterval(() => this.revisa(), 700);
  }
  ficha(id, n) { return { id, n, listo: 0, d: 0, a: -1, off: 0, v: 0, p: [], ac: 0, fa: 0, so: 0 }; }   // d tragos, v ya ha predicho, p su predicción, ac y fa aciertos y fallos, so veces que nadie lo vio venir
  get host() { return this.e?.h === this.yo.id; }
  get puesto() { return this.e?.js.find(j => j.id === this.yo.id); }
  late() { this.manda(); const e = this.e; if (!e || this.host) return; const t = performance.now(), vivo = id => id === this.yo.id || t - (this.visto.get(id) || this.nace) < FUERA; if (!vivo(e.h) && this.puesto) { const s = e.js.filter(j => j.id !== e.h && vivo(j.id)).map(j => j.id).sort()[0]; if (s === this.yo.id) { e.h = s; e.v += 10; this.publica(); } } }   // el anfitrión ya no está
  manda() { this.room.send({ k: 'p', ...this.yo }); if (this.host) this.room.send({ k: 's', e: this.e }); }
  mio(o) { Object.assign(this.yo, o); this.manda(); if (this.host) this.anota(this.yo); this.cambia(); }
  publica() { this.e.v++; this.room.send({ k: 's', e: this.e }); this.cambia(); }
  recibe(d) {
    if (d.k === 'p' && clave(d.id) && d.id !== this.yo.id) { this.visto.set(d.id, performance.now()); if (this.host) this.anota(d); }
    if (d.k === 'x' && clave(d.id) && this.host) { this.e.js = this.e.js.filter(j => j.id !== d.id); this.publica(); this.revisa(); }
    if (d.k === 's' && d.e && typeof d.e === 'object') { const e = this.limpia(d.e); if (!e) return; if (e.x) this.dicha(e.x); const a = this.e; if (a && (e.v < a.v || e.v === a.v && e.h >= a.h)) return; this.visto.set(e.h, performance.now()); if (!a) this.nace = performance.now(); this.e = e; if (e.f === 'sala' && a && a.f !== 'sala') Object.assign(this.yo, { listo: 0 }); if (!a || JSON.stringify({ ...a, v: 0 }) !== JSON.stringify({ ...e, v: 0 })) this.cambia(); }
  }
  limpia(e) { // lo que llega de otro móvil nunca se da por bueno
    if (!clave(e.h) || !Array.isArray(e.js) || !['sala', 'tema', 'edad', 'predice', 'frase', 'ver', 'fin'].includes(e.f)) return null;
    return { v: entero(e.v), h: e.h, f: e.f, libre: !!e.libre, js: e.js.slice(0, MAX).filter(j => clave(j?.id)).map(j => ({ id: j.id, n: texto(j.n, 18) || 'Alguien', listo: j.listo ? 1 : 0, d: entero(j.d), a: [0, 1].includes(j.a) ? j.a : -1, off: j.off ? 1 : 0, v: j.v ? 1 : 0, p: claves(j.p), ac: entero(j.ac), fa: entero(j.fa), so: entero(j.so) })), fuera: Array.isArray(e.fuera) ? e.fuera.filter(clave).slice(0, 40) : [], t: Object.hasOwn(TEMAS, e.t) ? e.t : '', r: entero(e.r), q: entero(e.q), w: Number.isInteger(e.w) ? e.w : -1, x: e.libre ? '' : propia(e.x), c: entero(e.c), i: entero(e.i), tope: entero(e.tope), sinp: e.sinp ? 1 : 0 };
  }
  anota(d) { // solo el anfitrión: apunta lo que dice cada jugador
    const e = this.e; if (e.fuera.includes(d.id)) return; let j = e.js.find(q => q.id === d.id), toca = false;
    if (!j) { if (e.f !== 'sala' || e.js.length >= MAX) return this.puerta(); let n = texto(d.n, 14).trim() || 'Alguien', k = 2; const b = n; while (e.js.some(q => q.n === n)) n = `${b} ${k++}`; j = this.ficha(d.id, n); e.js.push(j); toca = true; }
    if (j.off) { j.off = 0; toca = true; } if (e.f === 'sala' && !!d.listo !== !!j.listo) { j.listo = d.listo ? 1 : 0; toca = true; }
    if (!e.libre && Array.isArray(d.fr)) { this.propias.set(d.id, d.fr.slice(0, PROPIAS).map(propia).filter(Boolean)); if (this.encola()) toca = true; }
    if ((e.f === 'predice' || e.f === 'frase') && d.r === e.r && d.pv) { this.preds.set(d.id, claves(d.pr).filter(q => q !== d.id)); if (!j.v) { j.v = 1; toca = true; } }
    if (e.f === 'edad' && d.r === e.r && [1, 2].includes(d.mayor)) (this.edades ||= new Map()).set(d.id, d.mayor);
    if (e.f === 'frase' && d.r === e.r && [0, 1].includes(d.a) && j.a !== d.a) { j.a = d.a; toca = true; } if (e.f === 'ver' && d.sig === e.r) return this.otra(); if (toca) this.publica(); this.revisa();
  }
  encola() { // la cola va por orden de llegada; quien retira una frase la quita también de aquí
    const l = new Map(this.propias).set(this.yo.id, this.yo.fr.map(propia)), e = this.e; this.cola = this.cola.filter(c => l.get(c.id)?.includes(c.t) && !this.dichas.has(c.t));
    for (const [id, fr] of l) if (!e.fuera.includes(id)) for (const t of fr) if (!this.dichas.has(t) && !this.cola.some(c => c.t === t)) this.cola.push({ id, t });
    const cambia = e.c !== this.cola.length; e.c = this.cola.length; return cambia;
  }
  dicha(t) { this.dichas.add(t); if (this.yo.fr.includes(t)) this.yo.fr = this.yo.fr.filter(q => q !== t); }   // ya ha salido: deja sitio para otra
  puerta() { const t = performance.now(); if (t - (this.pt || 0) > 1500) { this.pt = t; this.room.send({ k: 's', e: this.e }); } }   // a quien llega tarde se le enseña que ya ha empezado
  revisa() {
    const e = this.e; if (!this.host || this.fin) return; const t = performance.now(); let toca = false;
    for (const j of [...e.js]) if (j.id !== this.yo.id) { const off = t - (this.visto.get(j.id) || this.nace) > FUERA ? 1 : 0; if (off && e.f === 'sala') { e.js = e.js.filter(q => q !== j); toca = true; } else if (off !== j.off) { j.off = off; toca = true; } }
    const on = e.js.filter(j => !j.off);
    if (e.f === 'sala' && on.length > 1 && on.every(j => j.listo)) { e.f = 'tema'; toca = true; }
    if (e.f === 'edad' && this.edades) { const m = on.map(j => this.edades.get(j.id)); if (m.includes(2)) { e.f = 'tema'; e.t = ''; e.sinp = 1; toca = true; } else if (m.every(v => v === 1)) { this.empieza(); return; } }
    if (e.f === 'predice') { if (this.plazoR !== e.r) { this.plazoR = e.r; this.plazo = t + PREDICE + 1500; } if (on.length && on.every(j => j.v) || t > this.plazo) { e.f = 'frase'; toca = true; } }
    if (e.f === 'frase' && on.length && on.every(j => j.a >= 0)) { this.puntua(); toca = true; }
    if (toca) this.publica();
  }
  puntua() { // al contestar todos: tragos, aciertos y sorpresas
    const e = this.e, beben = new Set(e.js.filter(j => j.a === 1).map(j => j.id)), vistos = new Set();
    for (const j of e.js) { j.p = this.preds.get(j.id) || []; j.v = this.preds.has(j.id) ? 1 : 0; if (!j.v) continue; if (!j.p.length) beben.size === (beben.has(j.id) ? 1 : 0) ? j.ac++ : j.fa++; for (const q of j.p) { vistos.add(q); beben.has(q) ? j.ac++ : j.fa++; } }
    for (const j of e.js) if (j.a === 1) { j.d++; if (!vistos.has(j.id) && this.preds.size) j.so++; } e.f = 'ver';
  }
  // ---------- Órdenes del anfitrión ----------
  tema(t) { const e = this.e; if (!this.host || t === 'picante' && (e.sinp || e.libre)) return; e.t = t; if (t === 'picante') { e.f = 'edad'; e.r++; this.edades = new Map(); this.publica(); } else this.empieza(); }
  empieza() { const e = this.e; for (const j of e.js) j.d = j.ac = j.fa = j.so = 0; e.i = 0; e.tope = RONDAS; this.nueva(); }
  nueva() {
    const e = this.e, K = 'rl:yn:' + e.t; let u; try { u = new Set(JSON.parse(localStorage.getItem(K) || '[]')); } catch { u = new Set(); } if (u.size > cuantas(e.t) * .7) u.clear();
    if (!e.libre) this.encola(); e.x = this.cola.shift()?.t || ''; e.c = this.cola.length;   // primero la cola; las del juego, solo si está vacía
    if (e.x) this.dicha(e.x); else { e.q = alAzar(e.t, u); u.add(e.q); try { localStorage.setItem(K, JSON.stringify([...u])); } catch {} }
    const on = e.js.filter(j => !j.off); e.w = !e.x && conNombre(e.t, e.q) && on.length ? e.js.indexOf(on[Math.floor(Math.random() * on.length)]) : -1; e.r++; e.i++; for (const j of e.js) { j.a = -1; j.v = 0; j.p = []; } this.preds = new Map(); e.f = 'predice'; this.publica();
  }
  otra() { const e = this.e; if (e.f !== 'ver') return; if (e.i >= e.tope) { e.f = 'fin'; this.publica(); } else this.nueva(); }
  salta() { if (this.host && ['predice', 'frase'].includes(this.e.f)) { this.e.i--; this.nueva(); } }
  acaba() { if (this.host) { this.e.f = 'fin'; this.publica(); } }
  sigue() { if (this.host) { this.e.tope = this.e.i + RONDAS; this.nueva(); } }
  temas() { if (this.host) { this.e.f = 'tema'; this.publica(); } }
  echa(id) { if (this.host) { this.e.fuera.push(id); this.propias.delete(id); this.encola(); this.e.js = this.e.js.filter(j => j.id !== id); this.publica(); this.revisa(); } }
  cierra() { this.fin = true; clearInterval(this.reloj); clearInterval(this.rapido); if (this.host && this.e.js.length > 1) { const s = this.e.js.filter(j => j.id !== this.yo.id && !j.off).map(j => j.id).sort()[0]; if (s) { this.e.js = this.e.js.filter(j => j.id !== this.yo.id); this.e.h = s; this.e.v += 5; this.room.send({ k: 's', e: this.e }); } } else this.room.send({ k: 'x', id: this.yo.id }); this.room.close(); }
}

export class Juegos {
  constructor(app) { this.app = app; this.p = null; this.vista = this.inicio = app.solo ? 'modo' : 'lista'; setInterval(() => this.cuenta(), 250); app.$('jc').addEventListener('pointerdown', () => { clearTimeout(this.suelta); this.dedo = true; }); for (const q of ['pointerup', 'pointercancel']) addEventListener(q, () => { if (this.dedo) this.suelta = setTimeout(() => { this.dedo = false; if (this.luego) { this.luego = false; this.pinta(); } }, 60); });   // no se repinta a mitad de un toque
    if (app.$('jx')) app.$('jx').onclick = () => this.ocultar(); addEventListener('pagehide', () => this.p && !this.p.host && this.p.e?.f === 'sala' && this.p.room.send({ k: 'x', id: this.p.yo.id })); }
  abierta() { const p = this.p; return p?.host && p.e.libre && p.e.f === 'sala' ? [p.code, p.e.js.length] : null; }
  boton() { if (!this.p) this.vista = this.inicio; this.app.abrir(); }
  ocultar() { if (this.p) this.app.toast('La partida sigue. Vuelve con el botón Juegos.'); this.vista = this.p ? this.vista : this.inicio; this.app.cerrar(); }
  enlace() { const g = new URLSearchParams(location.search).get('g'); if (!g || !COD.test(g)) return; this.invita = g; this.vista = 'entrar'; this.app.abrir(); }
  url() { return `${location.origin}${location.pathname}?g=${this.p.code}`; }
  crea(libre) { if (!this.conNombre()) return; this.entra(newCode(), true, libre); }
  conNombre() { const i = this.app.$('jnombre'), n = (i ? i.value : this.app.nombre()).trim().slice(0, 14); if (!n) { i?.focus(); this.app.toast('Escribe tu nombre'); return false; } if (n !== this.app.nombre()) this.app.ponNombre(n); return true; }
  entra(code, anfitrion, libre) { this.p?.cierra(); this.p = new Partida(code, this.app.nombre(), anfitrion, libre, () => this.pinta()); this.pinta(); this.app.cambio(); }
  sal() { this.p?.cierra(); this.p = null; this.firma = ''; this.escribe = false; this.vista = this.inicio; if (new URLSearchParams(location.search).has('g')) history.replaceState(null, '', location.pathname); this.app.cambio(); this.pinta(); this.app.cerrar(); }
  cuenta() { // reloj de la predicción; si se acaba, vale lo que haya marcado
    const p = this.p, e = p?.e; if (e?.f !== 'predice' || !p.puesto) return; this.ronda();
    const s = Math.max(0, Math.ceil((this.fin - performance.now()) / 1000)), c = this.app.$('jreloj'); if (c) c.textContent = s; if (!s && !(p.yo.r === e.r && p.yo.pv) && (this.elige.size || this.nadie)) this.predice();
  }
  ronda() { const c = this.p.code + this.p.e.r; if (this.finR === c) return; this.finR = c; this.fin = performance.now() + PREDICE; this.elige = new Set(); this.nadie = false; }
  van() { const on = this.p.e.js.filter(j => !j.off); return `${on.filter(j => j.v).length}/${on.length} han predicho`; }
  predice() { const p = this.p; document.activeElement?.blur?.(); p.mio({ r: p.e.r, pv: 1, pr: [...this.elige] }); }
  vacia() { const i = this.app.$('jquien'); if (i) i.value = ''; }
  marca(id) { this.vacia(); this.nadie = false; this.elige.has(id) ? this.elige.delete(id) : this.elige.add(id); this.pinta(true); }
  escrito(i) { // nombre escrito a mano, tal como salga
    const v = llano(i.value); if (!v) return; const l = this.p.e.js.filter(j => j.id !== this.p.yo.id), j = l.find(q => llano(q.n) === v) || (q => q.length === 1 ? q[0] : null)(l.filter(q => llano(q.n).startsWith(v)));
    if (!j) return this.app.toast(`No hay nadie en el grupo que se llame «${i.value.trim()}»`); i.value = ''; this.nadie = false; this.elige.add(j.id); this.pinta(true); this.app.$('jquien')?.focus();
  }
  pinta(forzar) {
    const { $, el } = this.app, p = this.p, e = p?.e; const bot = $('juegob'); if (bot) { bot.classList.toggle('on', !!p); bot.lastElementChild.textContent = p ? 'En juego' : 'Juegos'; } if (this.fAnt !== (e?.f || '')) { this.fAnt = e?.f || ''; this.app.cambio(); }
    if (!this.app.abierto()) return; if (this.dedo && !forzar) { this.luego = true; return; } const llave = this.escribe ? 'escribe' + !!p?.puesto : [this.vista, !!p?.puesto, e?.f, e?.r].join();
    if (!forzar && llave === this.vAnt && document.activeElement?.tagName === 'INPUT' && $('jc').contains(document.activeElement)) { const c = $('jvan'); if (c && e?.f === 'predice') c.textContent = this.van(); return; }   // no se repinta mientras alguien escribe
    this.vAnt = llave; const out = [], C = $('jc'); let titulo = 'Juegos';
    const pon = (...n) => out.push(...n), P = (t, c = 'jnota') => el('p', c, t), B = (t, f, c = 'main') => { const b = el('button', c, t); b.type = 'button'; b.onclick = f; return b; }, op = (icon, t, s, f, off) => { const b = el('button', 'jop'), q = el('span'); b.type = 'button'; q.append(el('b', '', t), el('small', '', s)); b.append(el('i', '', icon), q); b.disabled = !!off; b.onclick = f; return b; };
    const caja = (...n) => { const d = el('div', 'jbaja'); d.append(...n); return d; }, nombre = () => { if (this.app.nombre() && !this.app.solo) return []; const i = el('input'); i.id = 'jnombre'; i.maxLength = 14; i.placeholder = 'Tu nombre'; i.setAttribute('aria-label', 'Tu nombre'); i.autocomplete = 'off'; i.value = $('jnombre')?.value ?? this.app.nombre(); return [i]; };
    const gente = (f, quita) => { const d = el('div', 'jgente'); for (const j of e.js) { const s = el('span', (f(j) ? 'si' : '') + (j.off ? ' off' : ''), (f(j) ? '✓ ' : '') + j.n + (j.off ? ' (sin conexión)' : '')); if (quita && p.host && j.id !== p.yo.id) { const x = B('×', () => p.echa(j.id), ''); x.setAttribute('aria-label', 'Quitar a ' + j.n); s.append(x); } d.append(s); } return d; };
    const encola = () => e.c ? (e.c === 1 ? '1 frase en la cola' : `${e.c} frases en la cola`) : 'Salen antes que las del juego, sin decir de quién son';
    const tuya = () => e.libre ? [] : [op('✍️', 'Añadir frases a la cola', encola(), () => { this.escribe = true; this.pinta(true); })];
    const salir = () => B('Salir de la partida', () => this.sal(), ''), jefe = e && (e.js.find(j => j.id === e.h)?.n || 'quien creó la partida');
    if (!p) {
      if (this.vista === 'lista') pon(op('🤫', 'Yo nunca', 'Confiesa con un trago o quédate sin beber', () => { this.vista = 'modo'; this.pinta(); }), op('🕵️', 'Quién es quién', 'Muy pronto', null, true));
      if (this.vista === 'modo' && this.app.solo) { titulo = 'Yo nunca'; pon(...this.app.portada(), ...nombre(), B('Crear grupo', () => this.crea(false)), P('Te saldrá un QR para que tus amigos entren desde su móvil. Si el grupo ya está creado, escanea su QR.')); }
      else if (this.vista === 'modo') { titulo = 'Yo nunca'; pon(...nombre(), op('🔒', 'Grupo con QR', 'Solo tus amigos: entra quien escanee tu código', () => this.crea(false)), op('🌍', 'Partida normal', this.app.conectado() ? 'Con cualquier jugador que esté cerca de ti' : 'Entra primero en el mapa para jugar con gente cercana', () => this.crea(true), !this.app.conectado())); const c = this.app.cerca(); if (c.length) { pon(el('h3', '', 'Partidas normales cerca')); for (const q of c) pon(op('🤫', 'Partida de ' + q.nombre, q.n === 1 ? '1 persona esperando' : `${q.n} personas esperando`, () => this.conNombre() && this.entra(q.code, false, true))); } pon(caja(B('Volver', () => { this.vista = 'lista'; this.pinta(); }, ''))); }
      if (this.vista === 'entrar') { titulo = 'Yo nunca'; pon(P('Te han invitado a una partida con tus amigos.', ''), ...nombre(), B('Unirme', () => this.conNombre() && this.entra(this.invita, false, false)), P(this.app.solo ? 'No hace falta instalar nada ni crear una cuenta.' : 'Para jugar no hace falta dar tu ubicación ni el micrófono.')); }
    } else {
      titulo = 'Yo nunca'; const yo = p.puesto, tarde = performance.now() - p.nace > 9000;
      if (!e) pon(P(tarde ? 'No encuentro la partida. Puede que haya terminado o que no haya conexión. Sigo probando…' : 'Buscando la partida…', ''), caja(salir()));
      else if (!yo) pon(P(e.fuera.includes(p.yo.id) ? 'Quien creó la partida te ha quitado del grupo.' : e.f === 'sala' ? 'Entrando…' : 'Esta partida ya ha empezado, así que no se puede entrar. Pide un QR nuevo para la siguiente.', ''), caja(salir()));
      else if (this.escribe) {
        titulo = 'Añadir a la cola'; const i = el('input'), mete = () => { const t = propia(i.value); if (!t) return i.focus(); if (p.yo.fr.includes(t)) return this.app.toast('Esa ya está en la cola'); if (p.dichas.has(t)) return this.app.toast('Esa ya ha salido'); i.value = ''; p.mio({ fr: [...p.yo.fr, t] }); this.pinta(true); $('jfr')?.focus(); }; i.value = $('jfr')?.value || ''; i.id = 'jfr'; i.maxLength = 110; i.placeholder = 'he hecho…'; i.autocomplete = 'off'; i.setAttribute('aria-label', 'Tu frase: Yo nunca…'); i.onkeydown = q => q.key === 'Enter' && mete();
        pon(P('Las frases de la cola salen antes que las del juego, por orden de llegada y sin decir de quién son.')); if (p.yo.fr.length < PROPIAS) pon(el('h3', '', 'Yo nunca…'), i, B('Añadir', mete)); else pon(P(`Tienes ${PROPIAS} esperando, el máximo. Cuando salga una podrás añadir otra.`)); if (p.yo.fr.length) pon(el('h3', '', 'Las tuyas en la cola')); for (const t of p.yo.fr) { const f = el('div', 'jfila'), x = B('×', () => { p.mio({ fr: p.yo.fr.filter(q => q !== t) }); this.pinta(true); }, ''); x.setAttribute('aria-label', 'Quitar'); f.append(el('span', '', `Yo nunca ${t}.`), x); pon(f); } pon(caja(B(['predice', 'frase', 'ver'].includes(e.f) ? 'Volver a la partida' : 'Volver', () => { this.escribe = false; this.pinta(true); }, '')));
      } else if (e.f === 'sala') {
        if (!e.libre) { const q = el('div'); q.id = 'jqr'; if (this.qrDe !== p.code) { const c = qrcode(0, 'M'); c.addData(this.url()); c.make(); this.qrDe = p.code; this.qr = c.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); } q.innerHTML = this.qr; q.setAttribute('role', 'img'); q.setAttribute('aria-label', 'Código QR para entrar en la partida'); pon(P('Que tus amigos escaneen este código con la cámara del móvil.'), q); } else pon(P(`Partida abierta${this.app.sitio() ? ' en ' + this.app.sitio() : ''}. Quien esté cerca puede unirse desde Juegos.`, ''));
        const n = el('div', 'jnum', `${e.js.filter(j => j.listo).length}/${e.js.length}`); n.append(el('small', '', 'han pulsado JUGAR')); pon(n, gente(j => j.listo, true), B(p.yo.listo ? '✓ Listo. Toca para esperar' : 'JUGAR', () => p.mio({ listo: p.yo.listo ? 0 : 1 })), P(e.js.length < 2 ? 'Hacen falta al menos dos personas.' : 'Empieza cuando todos pulsen JUGAR. Después no entra nadie más.'), ...tuya()); if (!p.room.up) pon(P('Conectando…')); const c = B('Copiar enlace', async () => { try { await navigator.clipboard.writeText(this.url()); this.app.toast('Enlace copiado'); } catch { prompt('Copia este enlace:', this.url()); } }, ''); pon(caja(...(e.libre ? [] : [c]), salir()));
      } else if (e.f === 'tema') {
        if (p.host) { pon(P('Elige la temática', '')); for (const t in TEMAS) { const [n, i, s] = TEMAS[t], no = t === 'picante' && (e.sinp || e.libre); pon(op(i, n, no ? (e.libre ? 'Solo en grupos con QR' : 'No disponible en este grupo') : s, () => p.tema(t), no)); } } else pon(P(`${jefe} está eligiendo la temática…`, 'jfrase')); pon(...tuya(), caja(salir()));
      } else if (e.f === 'edad') {
        const d = p.yo.r === e.r ? p.yo.mayor : 0; pon(P('Han elegido Picante. ¿Tienes 18 años o más?', 'jfrase'), P('Nadie ve tu respuesta. Si alguien no los tiene, se elige otra temática.')); const q = el('div', 'jdos'); for (const [t, v] of [['Sí, 18 o más', 1], ['No', 2]]) { const b = B(t, () => p.mio({ r: e.r, mayor: v }), d === v ? 'on' : ''); b.disabled = !!d; q.append(b); } pon(q, caja(salir()));
      } else if (['predice', 'frase', 'ver'].includes(e.f)) {
        const mio = p.yo.r === e.r, on = e.js.filter(j => !j.off), nom = id => e.js.find(j => j.id === id)?.n || 'alguien'; titulo = `${TEMAS[e.t]?.[1] || ''} Yo nunca · ${e.i}/${e.tope}`; pon(P(e.x ? `Yo nunca ${e.x}.` : frase(e.t, e.q, e.js[e.w]?.n), 'jfrase')); if (e.x) pon(P('✍️ Frase del grupo'));
        if (e.f === 'predice' && !(mio && p.yo.pv)) {
          this.ronda(); const cab = el('div', 'jcab'), k = el('b', '', String(Math.max(0, Math.ceil((this.fin - performance.now()) / 1000)))); k.id = 'jreloj'; cab.append(el('span', '', '¿Quién crees que sí lo ha hecho?'), k); const i = el('input'); i.id = 'jquien'; i.autocomplete = 'off'; i.placeholder = 'Escribe un nombre o tócalo'; i.setAttribute('aria-label', 'Nombre de quien crees que lo ha hecho'); i.value = $('jquien')?.value || ''; i.onkeydown = q => q.key === 'Enter' && this.escrito(i);
          const d = el('div', 'jgente toca'), eleg = this.elige; for (const j of e.js) if (j.id !== p.yo.id) { const b = B(j.n, () => this.marca(j.id), eleg.has(j.id) ? 'si' : ''); b.setAttribute('aria-pressed', eleg.has(j.id)); d.append(b); } d.append(B('Nadie', () => { this.vacia(); this.elige.clear(); this.nadie = !this.nadie; this.pinta(true); }, this.nadie ? 'si' : ''));
          const l = B('Listo', () => { if (i.value.trim()) { this.escrito(i); if ($('jquien')?.value) return; } if (!this.elige.size && !this.nadie) return this.app.toast('Marca a alguien, o «Nadie»'); this.predice(); }); pon(cab, d, i, l);
        } else if (e.f === 'predice') pon(P('Predicción guardada. Esperando a los demás…', ''), gente(j => j.v));
        if (e.f === 'predice') { const c = P(this.van()); c.id = 'jvan'; pon(c); }
        if (e.f === 'frase') { const mia = mio ? p.yo.a : -1, q = el('div', 'jdos'); for (const [t, a, c] of [['🥤 Trago', 1, 'trago'], ['😇 Nada', 0, '']]) q.append(B(t, () => p.mio(mio ? { a } : { r: e.r, a, pv: 0, pr: [] }), c + (mia === a ? ' on' : ''))); pon(P('Ahora tú. ¿Lo has hecho?', ''), q, P(`${on.filter(j => j.a >= 0).length}/${on.length} han contestado`), gente(j => j.a >= 0)); }
        if (e.f === 'ver') {
          const b = e.js.filter(j => j.a === 1); pon(el('h3', '', b.length ? (b.length === 1 ? 'Un trago para' : 'Trago para') : 'Nadie bebe. ¡Qué inocentes!')); if (b.length) { const d = el('div', 'jgente'); for (const j of b) d.append(el('span', 'si', '🥤 ' + j.n)); pon(d); }
          pon(el('h3', '', 'Predicciones')); for (const j of e.js) { const f = el('div', 'jpred'); f.append(el('b', '', j.n)); if (!j.v) f.append(el('span', '', 'sin predicción')); else if (!j.p.length) f.append(el('span', b.some(q => q.id !== j.id) ? 'no' : 'bien', (b.some(q => q.id !== j.id) ? '✗' : '✓') + ' Nadie')); else for (const q of j.p) { const ok = b.some(w => w.id === q); f.append(el('span', ok ? 'bien' : 'no', (ok ? '✓ ' : '✗ ') + nom(q))); } pon(f); }
          for (const j of b) if (e.js.some(q => q.v) && !e.js.some(q => q.p.includes(j.id))) pon(P(`🎁 Nadie lo vio venir: ${j.n}`)); pon(B(e.i >= e.tope ? 'Ver el recuento' : 'Siguiente', () => p.mio({ sig: e.r })));
        }
        pon(...tuya(), caja(...(p.host ? [...(e.f === 'ver' ? [] : [B('Cambiar frase', () => p.salta(), '')]), B('Acabar', () => p.acaba(), '')] : []), salir()));
      } else {
        titulo = 'Final de la partida'; const mejor = (f) => { const m = Math.max(0, ...e.js.map(f)); return m ? e.js.filter(j => f(j) === m).map(j => j.n).join(' y ') : ''; }, adivino = mejor(j => j.ac && j.ac * 1000 - j.fa), caja2 = mejor(j => j.so);
        for (const [i, t, n, s] of [['🔮', 'El adivino', adivino, 'quien más ha acertado'], ['🎁', 'La caja de sorpresas', caja2, 'a quien nadie vio venir']]) if (n) { const d = el('div', 'jtit'); d.append(el('i', '', i), el('small', '', t), el('b', '', n), el('small', '', s)); pon(d); }
        pon(el('h3', '', 'Tragos')); for (const j of [...e.js].sort((a, b) => b.d - a.d)) { const f = el('div', 'jfila'), n = el('span', '', j.n); n.append(el('small', '', j.ac + j.fa ? `${j.ac} de ${j.ac + j.fa} predicciones acertadas` : 'sin predicciones')); f.append(n, el('b', '', `${j.d} 🥤`)); pon(f); }
        pon(P(`${e.i} ${e.i === 1 ? 'frase' : 'frases'} de ${TEMAS[e.t]?.[0] || 'Yo nunca'}`)); pon(...tuya()); if (p.host) pon(B(`Otras ${RONDAS} frases`, () => p.sigue()), caja(B('Cambiar de temática', () => p.temas(), ''), salir())); else pon(P(`${jefe} decide si seguís.`), caja(salir()));
      }
      if (e?.f === 'sala' || e?.f === 'tema') pon(P('Un trago es de lo que quieras: agua, refresco, zumo…'));
    }
    $('jt').textContent = titulo; const y = C.scrollTop, k = titulo + (e?.f || this.vista) + (e?.r || 0); C.replaceChildren(...out); C.scrollTop = this.firma === k ? y : 0; this.firma = k;
  }
}
