// Personajes, vehículos y objetos 3D. Unidades en metros; eje Y hacia arriba.
import * as T from './lib/three.module.min.js';

// El muñeco y su ropa están en doll.js
export * from './doll.js?v=10';
export const mat = (c, o) => new T.MeshStandardMaterial({ color: c, roughness: .8, ...o });
const geo = {};
const g = (k, f) => geo[k] ||= f();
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

export function vehicle(id) {
  const v = new T.Group(), wheels = [], tyre = mat('#2b1a17'), hub = mat('#e8e4ee'), glass = mat('#a9e3f2'), lamp = mat('#fff3b0', { emissive: '#8a6a10' }), red = mat('#ff3b30', { emissive: '#7a0a05' });
  const wheel = (x, z, r, w = .24) => { const o = new T.Group(); o.position.set(x, r, z); const a = add(o, cyl(r, r, w), tyre); a.rotation.z = Math.PI / 2; const b = add(o, cyl(r * .55, r * .55, w + .03, 6), hub); b.rotation.z = Math.PI / 2; v.add(o); wheels.push(o); };
  let seat = 0, open = false;
  if (id === 'patinete') {
    const m = mat('#0f8fb3'); add(v, box(.34, .1, 1.25), m, 0, .22, 0); const p = add(v, cyl(.04, .04, .86, 10), m, 0, .64, .57); p.rotation.x = -.2; add(v, box(.6, .06, .06), tyre, 0, 1.06, .48);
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
