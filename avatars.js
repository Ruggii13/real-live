// Personajes, vehículos y objetos 3D. Unidades en metros; eje Y hacia arriba.
import * as T from './lib/three.module.min.js';

export const SKIN = ['#ffd9b8', '#eab38a', '#c68658', '#8d5534', '#57321f'];
export const HAIR = ['#2b1a17', '#6b3a1e', '#c8762c', '#f0cf6b', '#b8b4c4', '#d23c77'];
export const mat = (c, o) => new T.MeshStandardMaterial({ color: c, roughness: .8, ...o });
const geo = {};
const g = (k, f) => geo[k] ||= f();
const cap = (r, h) => g(`c${r}_${h}`, () => new T.CapsuleGeometry(r, h, 5, 14));
export const sph = r => g(`s${r}`, () => new T.SphereGeometry(r, 22, 16));
export const cyl = (a, b, h, n = 22) => g(`y${a}_${b}_${h}_${n}`, () => new T.CylinderGeometry(a, b, h, n));
export const box = (x, y, z) => g(`b${x}_${y}_${z}`, () => {
  const r = Math.min(x, y, z) * .28, s = new T.Shape(), w = x / 2 - r, h = y / 2 - r;
  s.moveTo(-w, -h - r); s.lineTo(w, -h - r); s.quadraticCurveTo(w + r, -h - r, w + r, -h); s.lineTo(w + r, h);
  s.quadraticCurveTo(w + r, h + r, w, h + r); s.lineTo(-w, h + r); s.quadraticCurveTo(-w - r, h + r, -w - r, h);
  s.lineTo(-w - r, -h); s.quadraticCurveTo(-w - r, -h - r, -w, -h - r);
  const e = new T.ExtrudeGeometry(s, { depth: z - r, bevelSize: r / 2, bevelThickness: r / 2, bevelSegments: 2, curveSegments: 5 });
  e.translate(0, 0, -(z - r) / 2); return e;
});
export const add = (p, ge, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(ge, m); o.castShadow = o.receiveShadow = true; o.position.set(x, y, z); p.add(o); return o; };

export function shadow(r) {
  const m = new T.Mesh(g('sh', () => new T.CircleGeometry(1, 28)), new T.MeshBasicMaterial({ color: '#8fd3ff', transparent: true, opacity: .45, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = .06; m.scale.setScalar(r); return m;
}

// Muñeco bajito y rechoncho: un cuerpo en forma de judía con brazos y piernas cortos. Mide 1,47 de alto.
// look: {body,skin,hair,style,shirt,pants,hat,extra}; body: 0 hombre, 1 mujer, 2 hombre con barba
const lathe = (k, pts) => g(k, () => new T.LatheGeometry(pts.map(q => new T.Vector2(...q)), 32));
export function person(look) {
  const root = new T.Group(), body = new T.Group(); root.add(body); const fem = look.body === 1;
  const skin = mat(SKIN[look.skin] || SKIN[1]), hair = mat(HAIR[look.hair] || HAIR[0]);
  const suit = look.shirt === 'traje', shirt = mat(suit ? '#2a2348' : look.shirt === 'rayas' ? '#ffffff' : look.shirt || '#f2553d');
  const pants = mat(suit ? '#2a2348' : look.pants || '#284b8f'), shoe = mat('#ffffff'), dark = mat('#2b1a17');
  const limb = (x, y, len, r, m, end, em, z = 0) => { const j = new T.Group(); j.position.set(x, y, 0); add(j, cap(r, len), m, 0, -len / 2 - r * .4, 0); add(j, end, em, 0, -len - r * 1.1, z); body.add(j); return j; };
  const lL = limb(-.17, .31, .08, .125, pants, box(.22, .13, .32), shoe, .04), lR = limb(.17, .31, .08, .125, pants, box(.22, .13, .32), shoe, .04);
  add(body, lathe('panta', [[0, .23], [.2, .23], [.31, .28], [.362, .38], [.374, .5], [0, .5]]), pants);
  add(body, fem ? lathe('camF', [[0, .44], [.392, .44], [.384, .52], [.362, .64], [.362, .76], [.352, .86], [.335, .89], [0, .89]]) : lathe('camH', [[0, .45], [.386, .45], [.392, .54], [.386, .68], [.37, .8], [.355, .87], [.335, .89], [0, .89]]), shirt);
  if (look.shirt === 'rayas') for (const y of [.53, .65, .77]) add(body, cyl(.395, .397, .045, 32), mat('#0f8fb3'), 0, y, 0).scale.set(fem ? .955 : y > .7 ? .975 : 1, 1, fem ? .955 : y > .7 ? .975 : 1);
  if (suit) { add(body, box(.2, .26, .05), mat('#fff'), 0, .73, .355); add(body, box(.07, .22, .04), mat('#f2553d'), 0, .71, .385); }
  const aL = limb(-.37, .8, .15, .085, shirt, sph(.1), skin), aR = limb(.37, .8, .15, .085, shirt, sph(.1), skin);
  const head = new T.Group(); head.position.y = .78; body.add(head);
  add(head, sph(.36), skin, 0, .3, 0); add(head, cyl(.36, .345, .24, 32), skin, 0, .18, 0);
  for (const x of [-.125, .125]) { const e = add(head, sph(.05), dark, x, .31, .325); e.scale.set(.95, 1.5, .5); add(head, sph(.016), shoe, x + .014, .345, .35); const b = add(head, box(.1, .022, .03), hair, x, .44, .32); b.rotation.z = x > 0 ? -.16 : .16; }
  if (fem) { const m = add(head, sph(.045), mat('#b8434f'), 0, .17, .35); m.scale.set(1.15, .42, .5); for (const x of [-.125, .125]) { const l = add(head, box(.05, .018, .03), dark, x * 1.44, .372, .315); l.rotation.z = x > 0 ? .5 : -.5; } }
  if (look.body === 2) add(head, g('barba', () => new T.CylinderGeometry(.374, .362, .2, 24, 1, true, -1.35, 2.7)), mat(HAIR[look.hair] || HAIR[0], { side: T.DoubleSide }), 0, .14, 0);
  if (!fem) { const m = add(head, g('boca', () => new T.TorusGeometry(.055, .012, 6, 14, 2.2)), dark, 0, .235, look.body === 2 ? .372 : .358); m.rotation.z = Math.PI + .47; }
  const top = add(head, g('hc', () => new T.SphereGeometry(.39, 24, 14, 0, 6.2832, 0, 1.45)), hair, 0, .32, -.025); top.rotation.x = -.28;
  if (look.style === 1) { const l = add(head, sph(.36), hair, 0, .14, -.13); l.scale.set(1.06, 1.2, .78); }
  if (look.style === 2) add(head, sph(.17), hair, 0, .74, -.1);
  if (look.style === 3) for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; add(head, sph(.15), hair, Math.cos(a) * .27, .52 + (i % 2) * .08, Math.sin(a) * .25 - .05); }
  const hy = .5;
  if (look.hat === 'gorra') { add(head, g('gc', () => new T.SphereGeometry(.41, 22, 12, 0, 6.283, 0, 1.4)), mat('#0f8fb3'), 0, .36, -.02); add(head, cyl(.24, .24, .04), mat('#0f8fb3'), 0, .45, .4); }
  if (look.hat === 'cordobes') { add(head, cyl(.68, .68, .05, 32), dark, 0, hy, 0); add(head, cyl(.33, .37, .26), dark, 0, hy + .15, 0); add(head, cyl(.38, .38, .06), mat('#f2553d'), 0, hy + .06, 0); }
  if (look.hat === 'corona') { const m = mat('#ffc21f', { emissive: '#7a4a00' }); add(head, cyl(.32, .29, .15), m, 0, hy + .13, 0); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; add(head, cyl(.001, .08, .18, 8), m, Math.cos(a) * .27, hy + .28, Math.sin(a) * .27); } }
  if (look.extra === 'gafas') { for (const x of [-.14, .14]) add(head, box(.21, .15, .05), dark, x, .32, .36); add(head, box(.12, .03, .04), dark, 0, .34, .37); }
  if (look.extra === 'mochila') { add(body, box(.42, .42, .2), mat('#ffd23f'), 0, .68, -.42); add(body, box(.3, .17, .08), mat('#e29a00'), 0, .6, -.54); }
  root.userData = { lL, lR, aL, aR, body, head, t: Math.random() * 9 };
  return root;
}

// pose: 'coche' (manos al volante) o 'silla' (sentado); sip: de 0 a 1, cuánto se acerca la mano a la boca
export function animate(o, dt, speed, emote, pose, sip = 0) {
  const u = o.userData; u.t += dt; const out = .42;
  const k = Math.min(1, speed / 3), q0 = u.t * (8 + Math.min(speed, 9) * .6), s = Math.sin(q0) * k;
  u.lL.rotation.x = s * 1.1; u.lR.rotation.x = -s * 1.1; u.aL.rotation.set(-s * .9, 0, -out); u.aR.rotation.set(s * .9, 0, out);
  u.body.position.y = Math.abs(s) * .07 + Math.sin(u.t * 2.2) * .01; u.body.rotation.set(k * .08, 0, s * .09); u.head.rotation.set(0, Math.sin(u.t * .7) * .16 * (1 - k), 0);
  if (pose === true || pose === 'coche') { u.lL.rotation.x = u.lR.rotation.x = 0; u.aL.rotation.x = u.aR.rotation.x = -1.15; u.body.rotation.set(.06, 0, 0); }
  if (pose === 'silla') { u.lL.rotation.x = u.lR.rotation.x = -1.35; u.aL.rotation.set(-.55, 0, -.25); u.aR.rotation.set(-.55 - 1.5 * sip, 0, .25 - .75 * sip); u.body.rotation.set(-.06 * sip, 0, 0); }
  if (emote === 'wave') { u.aR.rotation.set(0, 0, 2.6 + Math.sin(u.t * 11) * .35); }
  if (emote === 'dance') { const q = u.t * 8; u.body.position.y = Math.abs(Math.sin(q)) * .12; u.body.rotation.set(0, Math.sin(q / 2) * .7, Math.sin(q) * .1); u.aL.rotation.set(0, 0, -1.7 - Math.sin(q) * .8); u.aR.rotation.set(0, 0, 1.7 - Math.sin(q) * .8); u.lL.rotation.x = Math.sin(q) * .5; u.lR.rotation.x = -Math.sin(q) * .5; }
  if (emote === 'jump') { u.body.position.y = Math.abs(Math.sin(u.t * 6)) * .8; u.aL.rotation.z = -2.4; u.aR.rotation.z = 2.4; }
}

export function vehicle(id) {
  const v = new T.Group(), wheels = [], tyre = mat('#2b1a17'), hub = mat('#e8e4ee'), glass = mat('#a9e3f2'), lamp = mat('#fff3b0', { emissive: '#8a6a10' }), red = mat('#ff3b30', { emissive: '#7a0a05' });
  const wheel = (x, z, r, w = .24) => { const o = new T.Group(); o.position.set(x, r, z); const a = add(o, cyl(r, r, w), tyre); a.rotation.z = Math.PI / 2; const b = add(o, cyl(r * .55, r * .55, w + .03, 6), hub); b.rotation.z = Math.PI / 2; v.add(o); wheels.push(o); };
  let seat = 0, open = false;
  if (id === 'patinete') {
    const m = mat('#0f8fb3'); add(v, box(.34, .1, 1.25), m, 0, .22, 0); const p = add(v, cyl(.04, .04, 1.1, 10), m, 0, .78, .6); p.rotation.x = -.12; add(v, box(.72, .07, .07), tyre, 0, 1.32, .54);
    wheel(0, .62, .15, .1); wheel(0, -.62, .15, .1); seat = .27; open = true;
  } else {
    const c = { utilitario: ['#ffd23f', 1.7, 3.3, .62, 1.75, .34], suv: ['#2f8f63', 1.95, 4.2, .85, 2.5, .44], deportivo: ['#f2553d', 1.95, 4.4, .46, 1.7, .37] }[id];
    if (!c) return null;
    const [col, w, l, h, cab, r] = c, m = mat(col), sport = id === 'deportivo', y = r + h / 2;
    add(v, box(w, h, l), m, 0, y, 0);
    add(v, box(w * .84, sport ? .44 : .62, cab), glass, 0, y + h / 2 + (sport ? .18 : .27), sport ? -.35 : -.25);
    add(v, box(w * .8, .1, cab * .82), m, 0, y + h / 2 + (sport ? .42 : .6), sport ? -.38 : -.28);
    if (sport) { add(v, box(w * .95, .07, .35), tyre, 0, y + .55, -l / 2 + .25); add(v, box(.32, .03, l * .96), mat('#fff'), 0, y + h / 2 + .005, 0); }
    if (id === 'suv') { add(v, box(1.3, .12, 1.7), tyre, 0, y + h / 2 + .74, -.3); const s = add(v, cyl(.36, .36, .2), tyre, 0, y + .15, -l / 2 - .12); s.rotation.x = Math.PI / 2; }
    for (const x of [-1, 1]) { add(v, sph(.13), lamp, x * w * .34, y + .05, l / 2 + .02); add(v, box(.3, .12, .06), red, x * w * .34, y + .08, -l / 2 - .02); for (const z of [-1, 1]) wheel(x * (w / 2 - .06), z * l * .31, r); }
  }
  v.userData = { wheels, seat, open }; return v;
}

export function coinMesh(n) {
  const ge = new T.CylinderGeometry(.34, .34, .07, 22); ge.rotateX(Math.PI / 2);
  const i = new T.InstancedMesh(ge, mat('#ffcf33', { emissive: '#8a5200' }), n); i.frustumCulled = false; i.count = 0; return i;
}
export function beacon() {
  const b = new T.Group(), m = new T.MeshBasicMaterial({ color: '#ffd166', transparent: true, opacity: .4, side: T.DoubleSide, depthWrite: false });
  const ray = new T.Mesh(new T.CylinderGeometry(.35, .35, 9, 24, 1, true), m); ray.position.y = 4.5; b.add(ray);
  const ring = new T.Mesh(new T.TorusGeometry(4, .18, 8, 40), new T.MeshBasicMaterial({ color: '#ffd166' })); ring.rotation.x = Math.PI / 2; ring.position.y = .5; b.add(ring); b.userData.ring = ring; return b;
}
export { T };
