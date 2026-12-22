import { NEEDLE_X, NEEDLE_R, NEEDLE_DEPTH, needlePhase, needleTip } from './logic.js';
import { customize45 } from './charm.js';
// Built-in stand-in shapes: gnomes, machines, the nugget. A .glb in the manifest replaces any of them.
import * as THREE from 'three';
import { clone as cloneRig } from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const { sin, cos, PI, abs, floor } = Math;
const hook = (m, fn) => { const base = THREE.Material.prototype.onBeforeCompile; m.onBeforeCompile = function (sh, rr) { base.call(this, sh, rr); fn(sh) }; m.customProgramCacheKey = () => fn.toString(); return m };
// jelly: solid, glossy slime. Deep pink in the folds, a soft lighter glow at the rim. (clone() drops shader hooks, so re-apply it to clones.)
export const jelly = m => { m.transparent = false; m.opacity = 1; return hook(m, sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `float nvJ = saturate(dot(normal, normalize(vViewPosition))), rimJ = pow(1. - nvJ, 2.4);
  outgoingLight = outgoingLight * mix(1., .84 + .16 * nvJ, material.clearcoat) + vec3(.9, .34, .52) * rimJ * .22 * material.clearcoat;
  #include <opaque_fragment>`) }) };
// crumbs: projects the breading from three sides so it never smears, (colour only: no screen-space bumps, they turn to blocks up close)
export const crumbly = m => { m.normalMap = m.roughnessMap = m.metalnessMap = m.aoMap = null; m.roughness = .6; m.metalness = 0; m.needsUpdate = true; return hook(m, sh => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCP; varying vec3 vCN;').replace('#include <project_vertex>', 'vCP = transformed; vCN = objectNormal;\n#include <project_vertex>');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCP; varying vec3 vCN; float hC;').replace('#include <map_fragment>', `vec3 wC = pow(abs(normalize(vCN)), vec3(5.)); wC /= wC.x + wC.y + wC.z; vec3 qC = vCP * .72; vec4 cC = texture2D(map, qC.zy) * wC.x + texture2D(map, qC.xz) * wC.y + texture2D(map, qC.xy) * wC.z; hC = dot(cC.rgb, vec3(.35, .5, .15)); diffuseColor.rgb *= cC.rgb * vec3(1., .87, .74) * (.72 + .75 * smoothstep(.05, .5, hC));`) }) };
export const mesh = (g, m, x = 0, y = 0, z = 0, cast = true) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; o.frustumCulled = false; return o };
const cache = {}; const geo = (k, f) => cache[k] ??= f();
// boxes and pipes with real-world tiling, so textures never stretch; long pieces are cut up so they can bend
export const box = (w, h, d, s = .4) => geo(`b${w},${h},${d},${s}`, () => {
  const g = new THREE.BoxGeometry(w, h, d, w > 5 ? 6 : 1, 1, d > 4 ? Math.ceil(d / 1.4) : 1), u = g.attributes.uv, n = g.attributes.normal;
  for (let i = 0; i < u.count; i++) { const [a, b] = abs(n.getX(i)) > .5 ? [d, h] : abs(n.getY(i)) > .5 ? [w, d] : [w, h]; u.setXY(i, u.getX(i) * a * s, u.getY(i) * b * s) } return g });
export const cyl = (r, h, r2 = r, seg = 20) => geo(`c${r},${h},${r2},${seg}`, () => {
  const g = new THREE.CylinderGeometry(r2, r, h, seg, h > 4 ? Math.ceil(h / 1.4) : 1), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * Math.max(1, Math.round(r * 3)), u.getY(i) * Math.max(.4, h * .4)); return g });
const hash = (x, y, z) => { const s = sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - floor(s) };
export function noise(x, y, z) { const a = floor(x), b = floor(y), c = floor(z), f = t => t * t * (3 - 2 * t), u = f(x - a), v = f(y - b), w = f(z - c), L = (p, q, t) => p + (q - p) * t;
  const e = k => L(L(hash(a, b, c + k), hash(a + 1, b, c + k), u), L(hash(a, b + 1, c + k), hash(a + 1, b + 1, c + k), u), v); return L(e(0), e(1), w) }
function lump(seg, fn, uv = 3, flat = false) { const g = new THREE.SphereGeometry(1, seg, floor(seg * .7)), p = g.attributes.position, v = new THREE.Vector3(), u = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); fn(v); p.setXYZ(i, v.x, v.y, v.z); flat ? u.setXY(i, v.x * .62 + v.z * .3, v.y * .62 + v.z * .3) : u.setXY(i, u.getX(i) * uv, u.getY(i) * uv * .6) }
  g.computeVertexNormals(); const n = g.attributes.normal, row = seg + 1; // stitch the seam
  for (let r = 0; r <= floor(seg * .7); r++) { const a = r * row, b = a + seg; const x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1; n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l) } return g }
const nugShape = v => {
  const th = Math.atan2(v.y, v.x), r = Math.hypot(v.x, v.y), bump = (a, w) => Math.exp(-(((th - a + PI * 3) % (PI * 2) - PI) ** 2) / w), out = .9 + .2 * bump(1.9, .5) + .16 * bump(.75, .3) + .42 * bump(-.75, .22) + .1 * bump(-2.2, .4) - .1 * bump(3.1, .2) - .1 * bump(.1, .12), q = Math.pow(r, .7) * out;
  const x = cos(th) * q * .92, y = sin(th) * q * 1.12, z = Math.sign(v.z) * Math.pow(abs(v.z), .62) * .42;
  const d = 1 + .09 * (noise(x * 5 + 9, y * 5, z * 6 + 4) - .5) + .07 * (noise(x * 13, y * 13 + 5, z * 13) - .5); v.set(x * d, y * d, z * (d + .1 * (noise(x * 4, y * 4, 3) - .5))) };
export const nuggetGeo = (seg = 110) => geo('nug' + seg, () => lump(seg, nugShape, 4, true));
const puddle = () => geo('pud', () => lump(56, v => { const n = .8 + .45 * noise(v.x * 3 + 7, 2, v.z * 2.2); v.x *= 3.15 * (.94 + .06 * n); v.z *= 1.05 * n; v.y = Math.max(0, v.y) * .42 * (.7 + .6 * noise(v.x * 1.7, 5, v.z * 2)) }, 3));
const mat = (k, f) => cache['m' + k] ??= f();
const std = (c, r = .6, m = 0, o = {}) => mat([c, r, m, JSON.stringify(o)].join(), () => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...o }));
const glow = (c, i = 2) => std(0x000000, 1, 0, { emissive: c, emissiveIntensity: i });
const pipeArc = (R, r, arc = PI) => geo(`t${R},${r},${arc}`, () => new THREE.TorusGeometry(R, r, 10, 28, arc));
let puffTex; const puffMap = () => { if (puffTex) return puffTex; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(.4, '#ffffff88'); g.addColorStop(1, '#ffffff00'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return puffTex = new THREE.CanvasTexture(c) };
const shadeMap = () => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(.58, '#ffffffe6'); g.addColorStop(.8, '#ffffff55'); g.addColorStop(1, '#ffffff00'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c) };
// soft contact shadows: one draw call for everything standing on the belt, so even slow phones keep them
export const contacts = n => { const g = new THREE.PlaneGeometry(1, 1, 4, 4); g.rotateX(-PI / 2); const im = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ map: shadeMap(), color: 0x080302, transparent: true, opacity: .92, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), n), o = new THREE.Object3D(); im.frustumCulled = false; im.renderOrder = 1; im.count = 0;
  return { im, reset() { im.count = 0 }, put(x, z, w, d = w, y = .025) { o.position.set(x, y, z); o.scale.set(w, 1, d); o.updateMatrix(); im.setMatrixAt(im.count++, o.matrix); im.instanceMatrix.needsUpdate = true } } };
export const puff = (color, size, op = .5, add = false) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffMap(), color, transparent: true, opacity: op, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending })); s.scale.setScalar(size); s.frustumCulled = false; return s };
export function sign(title, sub) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#e8b52c'; x.fillRect(0, 0, 1024, 256); x.fillStyle = '#16120d'; x.fillRect(12, 12, 1000, 232);
  x.fillStyle = '#e8b52c'; for (let i = -1; i < 26; i++) { x.beginPath(); x.moveTo(i * 44, 244); x.lineTo(i * 44 + 22, 244); x.lineTo(i * 44 + 44, 214); x.lineTo(i * 44 + 22, 214); x.fill() }
  x.textAlign = 'center'; x.fillStyle = '#ffe9c4'; let f = 108; do { x.font = `800 ${f}px Oswald, Impact, sans-serif`; f -= 4 } while (x.measureText(title).width > 930); x.fillText(title, 512, 126);
  x.font = '500 46px Oswald, sans-serif'; x.fillStyle = '#ff9bbb'; x.fillText(sub, 512, 190);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t }

export function gnome(A, spec) {
  const g = new THREE.Group(), M = A.mats, body = new THREE.Group(); g.add(body);
  const custom = spec.model && A.models['avatar:' + spec.id];
  const P = { g, body, custom: null, legs: [], arms: [] };
  if (custom) { P.custom = cloneRig(custom); P.custom.traverse(o => { o.frustumCulled = false }); body.add(P.custom); if (spec.id === 'fortyfive') customize45(P.custom,body) }
  const skin = std(spec.skin, .5), cloth = c => mat('felt' + c, () => { const m = M.felt.clone(); m.color.set(c); return m }), strapM = std(0x4a2c1a, .55), shirt = cloth(spec.shirt), boot = std(0x2a1a12, .38), hat = cloth(spec.hat), C = P.custom ? new THREE.Group() : body;
  const torso = mesh(geo('torso', () => new THREE.SphereGeometry(.56, 28, 20)), M.overalls, 0, .92); torso.scale.set(1, 1.02, .88); C.add(torso);
  const top = mesh(geo('chest', () => new THREE.SphereGeometry(.47, 24, 16)), shirt, 0, 1.2); C.add(top);
  for (const s of [-1, 1]) {
    const strap = mesh(box(.12, .4, .05), strapM, s * .24, 1.28, .4); strap.rotation.x = -.45; const s2 = strap.clone(); s2.position.z = -.4; s2.rotation.x = .45; C.add(strap, s2);
    const leg = new THREE.Group(); leg.position.set(s * .24, .55, 0); leg.add(mesh(cyl(.17, .42, .2), M.overalls, 0, -.18), (() => { const b = mesh(geo('boot', () => new THREE.SphereGeometry(.23, 18, 12)), boot, 0, -.42, -.08); b.scale.set(.85, .62, 1.35); return b })()); C.add(leg); P.legs.push(leg);
    const arm = new THREE.Group(); arm.position.set(s * .48, 1.3, 0); const a = mesh(cyl(.12, .52, .15), shirt, 0, -.24); arm.add(a, mesh(geo('hand', () => new THREE.SphereGeometry(.16, 16, 12)), skin, 0, -.56)); arm.rotation.z = s * .5; C.add(arm); P.arms.push(arm);
  }
  const head = P.head = new THREE.Group(); head.position.y = 1.76; C.add(head);
  head.add(mesh(geo('head', () => new THREE.SphereGeometry(.4, 28, 20)), skin)); const nose = mesh(geo('nose', () => new THREE.SphereGeometry(.13, 16, 12)), std(spec.skin, .4), 0, -.02, -.43); head.add(nose);
  P.eyes = []; for (const s of [-1, 1]) { const e = mesh(geo('eye', () => new THREE.SphereGeometry(.13, 18, 14)), std(0xffffff, .15), s * .165, .1, -.34), p = mesh(geo('pup', () => new THREE.SphereGeometry(.055, 12, 10)), std(0x0b0705, .1), 0, 0, -.1, false); e.add(p); head.add(e); P.eyes.push(e);
    const ear = mesh(geo('ear', () => new THREE.SphereGeometry(.12, 12, 10)), skin, s * .41, .02, 0); ear.scale.set(.5, 1, .8); head.add(ear) }
  if (spec.beard) { const b = mesh(geo('beard', () => lump(36, v => { const n = 1 + .16 * sin(v.x * 16) * (1 - v.y) * .5; v.x *= .4 * n; v.z *= .24 * n; v.y = v.y > 0 ? v.y * .2 : v.y * .72 })), std(spec.beard, .95), 0, -.18, -.33); head.add(b);
    for (const s of [-1, 1]) { const w = mesh(geo('stache', () => new THREE.SphereGeometry(.17, 14, 10)), std(spec.beard, .95), s * .14, -.12, -.43); w.scale.set(1.15, .5, .6); w.rotation.z = -s * .35; head.add(w) } }
  if (spec.braids) for (const s of [-1, 1]) for (let i = 0; i < 4; i++) head.add(mesh(geo('br' + i, () => new THREE.SphereGeometry(.14 - i * .018, 12, 10)), std(spec.braids, .9), s * (.42 + i * .02), -.12 - i * .19, .06));
  const h = P.hat = new THREE.Group(); h.position.y = .27; head.add(h);
  const cone = mesh(geo('cone', () => { const c = new THREE.ConeGeometry(.47, 1.35, 28, 12), p = c.attributes.position; for (let i = 0; i < p.count; i++) { const y = (p.getY(i) + .675) / 1.35; p.setX(i, p.getX(i) * (1 + .06 * sin(y * 22)) + .22 * y * y); p.setZ(i, p.getZ(i) * (1 + .06 * sin(y * 22)) + .34 * y * y * y) } c.computeVertexNormals(); return c }), hat, 0, .66); h.add(cone, (() => { const b = mesh(geo('brim', () => new THREE.TorusGeometry(.43, .09, 10, 28)), hat, 0, .02); b.rotation.x = PI / 2; return b })());
  // what the factory does to you
  P.goo = mesh(geo('goo', () => lump(44, v => { const n = .9 + .3 * noise(v.x * 3, v.y * 3 + 3, v.z * 3), low = v.y < 0 ? 1.12 : 1; v.set(v.x * .7 * n * low, v.y * .66 * n, v.z * .66 * n * low) }, 2)), M.slime, 0, .82);
  P.crumb = mesh(geo('crumb', () => lump(56, v => { const n = .92 + .2 * noise(v.x * 4 + 3, v.y * 4, v.z * 4) + .06 * noise(v.x * 14, v.y * 14, v.z * 14); v.set(v.x * .8 * n, v.y * .8 * n, v.z * .72 * n) }, 3)), M.breading, 0, .92);
  body.add(P.goo, P.crumb); if (custom) puppet(P, spec.model.bones); 
  // Keep the wet base solid as a dry shell builds up over it.
  const wet = P.goo.material = jelly(M.slime.clone());
  const dry = P.crumb.material = crumbly(M.breading.clone());
  dry.transparent = true; dry.depthWrite = false; P.crumb.renderOrder = 3;
  const startColor = wet.color.clone(), toasted = new THREE.Color(0xe9ac76);
  const coatingGlow = wet.emissive.clone();
  let level = 0, target = 0;
  P.setLayers = n => { target = Math.min(n, 2); if (!n) level = 0 };
  P.updateCoating = dt => {
    level += THREE.MathUtils.clamp(target-level,-dt*1.6,dt*(level<1?2.6:.68));
    const k = THREE.MathUtils.smoothstep(level,1,2);
    P.goo.visible = level > 0 && k < 1;
    P.crumb.visible = k > 0;
    dry.opacity = k;
    wet.color.lerpColors(startColor,toasted,k);
    wet.clearcoat = 1-k; wet.emissive.copy(coatingGlow).multiplyScalar(1-k);
    const size = THREE.MathUtils.smoothstep(level,0,1);
    P.goo.scale.set(.92*size,.90*size,.98*size);
    P.crumb.scale.set(.79+.07*k,.76+.10*k,.90+.05*k);
  };
  P.updateCoating(0); return P;
}
// Drives a Tripo-rigged model with the same joints the built-in gnome uses, so every avatar moves alike.
function puppet(P, names = {}) { // names: {armU_p: 'mixamorig:RightArm', ...} from avatars.json, for rigs that did not go through gnomify.py. _p = his right, _n = his left
  const root = P.custom, B = {}; root.updateMatrixWorld(true); root.traverse(o => { if (o.isBone) B[o.name.replace(/^tripo:*/, '')] = o }); const plain = n => n.replace(/[^a-z0-9]/gi, '').toLowerCase(); for (const k in names) root.traverse(o => { if (o.isBone && plain(o.name) === plain(names[k])) B[k] = o }); const inv = root.getWorldQuaternion(new THREE.Quaternion()).invert(), Q = () => new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1), links = [];
  const link = (bone, base) => { const o = B[bone]; const ctl = new THREE.Object3D(); if (!o) return ctl; const pr = o.parent.getWorldQuaternion(Q()).premultiply(inv); links.push({ o, ctl, base, rest: o.quaternion.clone(), pr, pi: pr.clone().invert() }); return ctl };
  const down = s => Q().setFromAxisAngle(Z, -s * PI / 2); // T-pose to arms hanging
  P.arms = [link('armU_n', down(-1)), link('armU_p', down(1))]; P.fore = [link('armF_n'), link('armF_p')]; P.legs = [link('leg_n'), link('leg_p')]; P.head = link('headB'); P.hat = link('Hat1'); P.tip = link('Hat2');
  const q = Q(); P.pose = () => { for (const l of links) { q.copy(l.ctl.quaternion); if (l.base) q.multiply(l.base); l.o.quaternion.copy(l.pi).multiply(q).multiply(l.pr).multiply(l.rest) } };
  // belly collision: measure the torso once, then push elbows, wrists and fingers out of it in every pose
  P.goo.position.set(0, .8, 0); P.goo.scale.set(.92, .9, .98); P.crumb.position.set(0, .82, 0); P.crumb.scale.set(.86, .86, .95);
  let sk; root.traverse(o => { if (o.isSkinnedMesh) sk ??= o }); if (!sk || !['armU_n', 'armU_p', 'armF_n', 'armF_p'].every(k => B[k])) return; // unrigged or partly named model: it still plays, just stiffer
  const rel = new THREE.Matrix4(), v = new THREE.Vector3(), T = [], y0 = .45, dy = .12, geoS = sk.geometry, gp = geoS.attributes.position, si = geoS.attributes.skinIndex, sw = geoS.attributes.skinWeight, armSet = new Set(); for (const s of 'np') B['armU_' + s]?.traverse(o => armSet.add(o)); const skip = sk.skeleton.bones.map(b => armSet.has(b) || b === B.headB || b === B.Hat1 || b === B.Hat2);
  rel.copy(root.matrixWorld).invert().multiply(sk.matrixWorld); for (let i = 0; i < gp.count; i++) { let w = 0; for (let k = 0; k < 4; k++) if (skip[si.getComponent(i, k)]) w += sw.getComponent(i, k); if (w > .2) continue; v.fromBufferAttribute(gp, i).applyMatrix4(rel); const b = Math.round((v.y - y0) / dy); if (b < 0 || b > 14) continue; const t = T[b] ??= { x: 0, a: 9, b: -9 }; t.x = Math.max(t.x, abs(v.x)); t.a = Math.min(t.a, v.z); t.b = Math.max(t.b, v.z) }
  const shY = new THREE.Vector3().setFromMatrixPosition(B.armU_p.matrixWorld).applyMatrix4(new THREE.Matrix4().copy(root.matrixWorld).invert()).y; T.length = Math.min(T.length, floor((shY - .06 - y0) / dy) + 1); const top = T.length - 1, wrist = s => { let o = B['armF_' + s]; return o.children.find(c => c.isBone) || o }, ARM = ['n', 'p'].map(s => ({ U: B['armU_' + s], F: B['armF_' + s], W: wrist(s) })), inv4 = new THREE.Matrix4(), at = o => new THREE.Vector3().setFromMatrixPosition(o.matrixWorld).applyMatrix4(inv4), qp = Q(), qd = Q();
  const out = (p, rad, way) => { // way: +1 leave by the front, -1 by the back, 0 shortest
    const h = (p.y - y0) / dy; if (h < -.5 || h > top + .3) return null; const i = Math.max(0, Math.min(top - 1, floor(h))), f = Math.max(0, Math.min(1, h - i)), a = T[i], b = T[i + 1] || a; if (!a) return null; const X = a.x + (b.x - a.x) * f + rad, za = a.a + (b.a - a.a) * f - rad, zb = a.b + (b.b - a.b) * f + rad, c = (za + zb) / 2, Z = (zb - za) / 2, d = Math.pow(Math.pow(abs(p.x / X), 2.6) + Math.pow(abs((p.z - c) / Z), 2.6), 1 / 2.6); if (d >= 1) return null; if (way) { const u = Math.min(.96, abs(p.x / X)); return new THREE.Vector3(p.x, p.y, c - way * Z * Math.pow(1 - Math.pow(u, 2.6), 1 / 2.6) * 1.02) } return new THREE.Vector3(p.x / Math.max(d, .15), p.y, c + (p.z - c) / Math.max(d, .15)) };
  const turn = (bone, piv, from, to, k) => { qd.setFromUnitVectors(from.clone().sub(piv).normalize(), to.clone().sub(piv).normalize()); if (k < 1) qd.slerp(Q(), 1 - k); bone.parent.getWorldQuaternion(qp).premultiply(root.getWorldQuaternion(Q()).invert()); bone.quaternion.premultiply(qd.premultiply(qp.clone().invert()).multiply(qp)); bone.updateWorldMatrix(false, true) };
  const base = P.pose; P.pose = () => { base(); root.updateWorldMatrix(true, true); inv4.copy(root.matrixWorld).invert(); ARM.forEach(({ U, F, W }, i) => { const ax = P.arms[i].rotation.x, way = ax > .3 ? 1 : ax < -.3 ? -1 : 0; for (let n = 0; n < 8; n++) { let hit = false; const S = at(U), E = at(F), t1 = out(E, .15, way); if (t1) { hit = true; turn(U, S, E, t1, 1) }
      const E2 = at(F), H = at(W), dir = H.clone().sub(E2).normalize(); for (const [p, rad] of [[H.clone().addScaledVector(dir, .26), .14], [H, .17], [E2.clone().lerp(H, .5), .17]]) { const t2 = out(p, rad, way); if (!t2) continue; hit = true; turn(F, E2, p, t2, .55); turn(U, at(U), p, t2, .55); break } if (!hit) break } }) };
}
// Front projection only. The crust continues around the rim and back.
function imprint(A, spec) {
  const slot = {nio:0,boo:1,fortyfive:2,red:3}[spec.id] ?? 0;
  const key = 'pressed-' + spec.id;
  const form = geo(key, () => {
    const g=nuggetGeo(138).clone(), p=g.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i), y=p.getY(i), z=p.getZ(i);
      if(z<=0) continue;
      const mound=(cx,cy,w,h)=>Math.exp(-Math.pow((x-cx)/w,2)-Math.pow((y-cy)/h,2));
      const lift=.105*mound(0,.27,.43,.57)+.049*mound(0,.29,.09,.14)
        +.069*(mound(-.48,-.5,.19,.22)+mound(.48,-.5,.19,.22));
      p.setZ(i,z+lift*THREE.MathUtils.smoothstep(z,.1,.33));
    }
    g.computeVertexNormals(); return g;
  });
  const material = mat(key, () => {
    const m=(A.mats.trophy || A.mats.breading).clone();
    m.normalScale.multiplyScalar(.3);
    const atlas=A.imprintAtlas ??= new THREE.TextureLoader().load('imprints.jpg?v=50');
    atlas.colorSpace=THREE.SRGBColorSpace; atlas.anisotropy=4;
    return hook(m,sh=>{
      sh.uniforms.imprintAtlas={value:atlas}; sh.uniforms.faceSlot={value:slot};
      sh.vertexShader='varying vec3 nugPos;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nnugPos=position;');
      sh.fragmentShader='varying vec3 nugPos; uniform sampler2D imprintAtlas; uniform float faceSlot;\n'+sh.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        vec2 p = vec2(nugPos.x/1.63+.5,nugPos.y/2.10+.50);
        vec3 art=texture2D(imprintAtlas,vec2((faceSlot+clamp(p.x,.005,.995))/4.,clamp(p.y,.005,.995))).rgb;
        float edge = smoothstep(.015,.15,min(p.x,1.-p.x))*smoothstep(.035,.165,min(p.y,1.-p.y));
        float mask = edge*smoothstep(.14,.32,nugPos.z);
        float value=dot(art,vec3(.32,.56,.12));
        vec3 toast=vec3(1.,.49,.125)*min(1.12,value*1.85+.009);
        diffuseColor.rgb=mix(diffuseColor.rgb,toast,.916*mask);
      `);
    });
  });
  return mesh(form,material);
}
export function nugget(A,spec) {
  const g=new THREE.Group();
  g.add(spec ? imprint(A,spec) : mesh(nuggetGeo(),A.mats.trophy || A.mats.breading));
  if(spec){
    const hat=gnome(A,{...spec,model:null}).hat;
    hat.position.set(-.045,1.01,0);hat.rotation.set(0,Math.PI,-.085);
    hat.scale.set(1.13,1.27,1.13);g.add(hat);
  }
  return g;
}

// ---- glass, tubes, boxes ----
export const glassM = (c = 0xfff4e8, o = .16) => mat('gl' + c + o, () => new THREE.MeshPhysicalMaterial({ color: c, transparent: true, opacity: o, roughness: .06, metalness: 0, clearcoat: 1, depthWrite: false, side: THREE.DoubleSide }));
export const liquid = (c = 0xff6f9f, e = 0x9a1c48) => mat('lq' + c, () => new THREE.MeshPhysicalMaterial({ color: c, roughness: .12, clearcoat: 1, emissive: e, emissiveIntensity: .55 }));
export const uTube = (h, w, r = .16) => geo(`u${h},${w},${r}`, () => { const p = new THREE.CurvePath(), v = (x, y) => new THREE.Vector3(x, y, 0), q = .5; p.add(new THREE.LineCurve3(v(0, h), v(w - q, h))); p.add(new THREE.QuadraticBezierCurve3(v(w - q, h), v(w, h), v(w, h - q))); p.add(new THREE.LineCurve3(v(w, h - q), v(w, q))); p.add(new THREE.QuadraticBezierCurve3(v(w, q), v(w, 0), v(w - q, 0))); p.add(new THREE.LineCurve3(v(w - q, 0), v(0, 0))); return new THREE.TubeGeometry(p, 44, r, 10) });
function frustum(w, d, w2, d2, h, open) { // tapered carton shell, w/d at the bottom, w2/d2 at the top
  const P = [], U = [], q = (a, b, c, e, uw, uh) => { P.push(...a, ...b, ...c, ...a, ...c, ...e); U.push(0, 0, uw, 0, uw, uh, 0, 0, uw, uh, 0, uh) }, a = w / 2, b = d / 2, c = w2 / 2, e = d2 / 2;
  q([-a, 0, b], [a, 0, b], [c, h, e], [-c, h, e], w * .5, h * .5); q([a, 0, -b], [-a, 0, -b], [-c, h, -e], [c, h, -e], w * .5, h * .5); q([a, 0, b], [a, 0, -b], [c, h, -e], [c, h, e], d * .5, h * .5); q([-a, 0, -b], [-a, 0, b], [-c, h, e], [-c, h, -e], d * .5, h * .5); q([-a, 0, -b], [a, 0, -b], [a, 0, b], [-a, 0, b], w * .5, d * .5); if (!open) q([-c, h, e], [c, h, e], [c, h, -e], [-c, h, -e], w * .5, d * .5);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.computeVertexNormals(); return g }
export const closedBox = () => geo('clam', () => { const g = frustum(1.3, 1.1, 1.62, 1.4, .5, false), t = frustum(1.62, 1.4, 1.3, 1.1, .36, false); t.translate(0, .5, 0); const o = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv']) { const A = g.attributes[k], B = t.attributes[k], z = new Float32Array(A.array.length + B.array.length); z.set(A.array); z.set(B.array, A.array.length); o.setAttribute(k, new THREE.BufferAttribute(z, A.itemSize)) } return o });
const heap = [[-.36, .5, .24], [.33, .48, .25], [0, .48, -.2], [-.42, .55, -.2], [.44, .54, -.14], [-.14, .78, .08], [.27, .8, -.06], [.02, 1.0, .0]];
export function nuggetBox(A) { // the open kraft clamshell from the video: flared tray, lid tipped back, nuggets piled in
  if (A.models.nuggetBox) return A.models.nuggetBox.clone(); const K = mat('kraft2', () => { const m = A.mats.kraft.clone(); m.side = THREE.DoubleSide; return m });
  const shell = geo('shell', () => { const t = frustum(1.36, 1.1, 1.76, 1.48, .62, true), l = frustum(1.36, 1.1, 1.76, 1.48, .44, true); l.rotateX(PI); l.translate(0, .44, .74); l.rotateX(-1.95); l.translate(0, .62, -.74); const o = mergeGeometries([t, l]); o.computeVertexNormals(); return o });
  const pile = geo('pile', () => mergeGeometries(heap.map((p, i) => { const g = nuggetGeo(26).clone(), o = new THREE.Object3D(); o.position.set(...p); o.scale.setScalar(.33); o.rotation.set(-1.25 + sin(i * 5) * .45, sin(i * 9) * .5, i * 1.7); o.updateMatrix(); return g.applyMatrix4(o.matrix) })));
  const g = new THREE.Group(); g.add(mesh(shell, K), mesh(pile, A.mats.breading)); return g }
// ---- the slime riding beside you, in each stage of becoming a nugget ----
// One mesh morphs from raw blob to nugget while its skin cross-fades from slime to breading, so the change is slow and continuous.
const morphGeo = () => geo('morph', () => { const seg = 48, A = [], B = [], g = lump(seg, v => { A.push(v.clone()); const n = .82 + .4 * noise(v.x * 2 + 5, v.y * 2, v.z * 2); v.x *= .95 * n; v.z *= .9 * n; v.y = v.y > 0 ? v.y * .72 * n : v.y * .06 }, 2);
  let k = 0; const t = lump(seg, v => { const d = A[k++]; v.set(d.x, -d.z, d.y); nugShape(v); v.set(v.x * .8, v.z * .7 + .2, -v.y * .76) }, 2); g.morphAttributes.position = [t.attributes.position]; g.morphAttributes.normal = [t.attributes.normal]; const u = g.attributes.uv, q = t.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, q.getX(i) * .62 + q.getY(i) * .4, q.getZ(i) * .62 + q.getY(i) * .4); return g });
export function rider(A) { const g = new THREE.Group(), M = A.mats, raw = jelly(M.slime.clone()), crust = crumbly(M.breading.clone()); crust.transparent = true; const a = mesh(morphGeo(), raw), b = mesh(morphGeo(), crust, 0, .004, 0, false); b.scale.setScalar(1.012); b.renderOrder = 2; const box = nuggetBox(A); g.add(a, b, box);
  const pink = new THREE.Color(0xffffff), tanC = new THREE.Color(0xf0c48c), white = new THREE.Color(0xffffff), ice = new THREE.Color(0xcfe2ea), glowC = raw.emissive.clone();
  return { g, set(form, m) { const boxed = form === 'box'; box.visible = boxed; a.visible = !boxed && m.tan < 1; b.visible = !boxed && m.tan > 0; if (boxed) return; a.morphTargetInfluences[0] = b.morphTargetInfluences[0] = m.shape; raw.color.lerpColors(pink, tanC, m.tan); raw.emissive.copy(glowC).multiplyScalar(1 - m.tan); raw.clearcoat = 1 - m.tan; crust.opacity = m.tan; crust.depthWrite = false; crust.color.lerpColors(white, ice, m.frost) } } }

const HAZ = () => mat('haz', () => new THREE.MeshBasicMaterial({ color: 0xff1c2a, transparent: true, opacity: .34, depthWrite: false }));
const smooth = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x) };
export function machine(A, o) { // builds one hazard; returns {g, anim(songTime)}. Danger zones match logic.js touches()
  const g = new THREE.Group(), M = A.mats, k = o.kind, F = []; const W = 6.9;
  const zone = (x, z, w, d) => { const m = mesh(geo(`hz${w},${d}`, () => new THREE.PlaneGeometry(w, d)), HAZ(), x, .04, z, false); m.rotation.x = -PI / 2; g.add(m); return m };
  const post = (h, z = 0, m = M.brass, r = .26) => { for (const s of [-1, 1]) g.add(mesh(cyl(r, h), m, s * 3.62, h / 2, z), mesh(cyl(r + .16, .26), M.brass, s * 3.62, .13, z), mesh(cyl(r + .1, .2), M.copper, s * 3.62, h * .62, z)) };
  const booth = (h, d, tint) => { // brass frame, glass sides, glowing tubes looping out of the walls
    for (const z of [-d / 2, d / 2]) { for (const s of [-1, 1]) g.add(mesh(box(.3, h, .3), M.brass, s * 3.5, h / 2, z)); g.add(mesh(box(7.3, .38, .3), M.brass, 0, h, z)) }
    for (const s of [-1, 1]) { g.add(mesh(box(.26, .3, d), M.brass, s * 3.5, h, 0), mesh(box(.3, .34, d), M.brass, s * 3.5, .16, 0), mesh(box(.05, h - .5, d - .3), glassM(), s * 3.5, h / 2, 0, false));
      for (const [z, hh, c, e] of [[-d * .22, 2.3, tint[0], tint[1]], [d * .22, 1.7, 0xe09a30, 0x6a3c06]]) { const u = mesh(uTube(hh, 1.25), liquid(c, e), s * 3.5, h * .28, z, false); if (s < 0) u.rotation.y = PI; g.add(u); for (const y of [h * .28, h * .28 + hh]) { const f = mesh(cyl(.27, .22), M.brass, s * 3.7, y, z); f.rotation.z = PI / 2; g.add(f) } } } };
  const cloud = (n, c, op, place) => { const L = []; for (let i = 0; i < n; i++) { const s = puff(c, 1, op); s.userData.i = i; g.add(s); L.push(s) } F.push(t => L.forEach((s, i) => place(s, i, (t * 1.6 + i / n) % 1, t))); return L };
  const own = A.models[k]; if (own) { g.add(own.clone()) ; return { g, anim() {} } }
  if (k === 'pour' || k === 'pour2') { for (let i = 0; i < (k === 'pour' ? 1 : 2); i++) { const z = i * 5, col = new THREE.Group(); col.position.z = z; g.add(mesh(box(8, .5, .6), M.brass, 0, 7.4, z)); for (const s of [-1, 1]) g.add(mesh(cyl(.24, 7.4), M.copper, s * 3.7, 3.7, z));
      const st = mesh(geo('stream', () => { const c = new THREE.CylinderGeometry(.34, .52, 6.6, 20, 16), p = c.attributes.position; for (let j = 0; j < p.count; j++) { const n = .85 + .4 * noise(p.getX(j) * 3, p.getY(j) * 1.3, p.getZ(j) * 3); p.setX(j, p.getX(j) * n); p.setZ(j, p.getZ(j) * n) } c.computeVertexNormals(); return c }), M.slime, 0, 3.3), pl = mesh(geo('pool', () => lump(40, v => { const n = .85 + .3 * noise(v.x * 3, 1, v.z * 3); v.x *= n; v.z *= n; v.y = Math.max(0, v.y) * .3 })), M.slime, 0, .02);
      col.add(st, pl, mesh(cyl(.62, .9, .9), M.brass, 0, 6.8), mesh(cyl(.95, 1.3), M.copper, 0, 7.7), mesh(cyl(1.02, .16), M.brass, 0, 7.2)); g.add(col); F.push(t => { col.position.x = (i ? -1 : 1) * 1.85 * sin((t + o.ph) * o.w); st.rotation.y = t * 2; st.scale.x = st.scale.z = 1 + .07 * sin(t * 11); pl.scale.setScalar(1 + .06 * sin(t * 9)); pl.scale.y = 1 }) } }
  if (k === 'gutter') { const b = mesh(geo('pud', () => lump(56, v => { const n = .8 + .45 * noise(v.x * 3 + 7, 2, v.z * 2.2); v.x *= 3.25; v.z *= .95 * n; v.y = Math.max(0, v.y) * .44 * (.7 + .6 * noise(v.x * 1.7, 5, v.z * 2)) }, 3)), M.slime, 0, .01); g.add(b); for (const s of [-1, 1]) { const p = mesh(cyl(.42, 1.5), M.copper, s * 3.9, .7); p.rotation.z = PI / 2 - s * .4; g.add(p, mesh(cyl(.5, .24), M.brass, s * 3.35, .5)) } F.push(t => { b.scale.y = 1 + .2 * sin(t * 7 + o.id) }) }
  if (k === 'fryer') { const oil = mat('oil', () => new THREE.MeshStandardMaterial({ color: 0xe08a18, roughness: .1, metalness: .1, emissive: 0xff6a00, emissiveIntensity: .7, normalMap: M.slime.normalMap })); g.add(mesh(box(6.4, .1, 2), oil, 0, .07, 0, false)); for (const z of [-1.12, 1.12]) g.add(mesh(box(6.9, .3, .24), M.steel, 0, .15, z)); for (let i = 0; i < 3; i++) { const c = mesh(cyl(.07, 6), glow(0xffa030, 2.4), 0, .12, -.6 + i * .6, false); c.rotation.z = PI / 2; g.add(c) }
    const B = []; for (let i = 0; i < 14; i++) { const m = mesh(geo('bub', () => new THREE.SphereGeometry(.15, 10, 8)), oil, -2.9 + i * .44, .12, sin(i * 7) * .8, false); g.add(m); B.push(m) } for (const x of [-1.7, .2, 1.9]) { const n = mesh(nuggetGeo(30), M.breading, x, .18, sin(x * 9) * .4); n.scale.setScalar(.46); n.rotation.x = -PI / 2; g.add(n) } F.push(t => B.forEach((m, i) => m.scale.setScalar(.3 + abs(sin(t * 5 + i * 2.1))))); cloud(5, 0xffd9a8, .16, (s, i, p) => { s.position.set(-2.4 + i * 1.2, .5 + p * 2.6, 0); s.scale.setScalar(1.2 + p * 2); s.material.opacity = .2 * (1 - p) }) }
  if (k === 'mist') { const cold = o.s > 1080, or = !cold && o.s > 650, c = cold ? 0xd8f1ff : or ? 0xff8a34 : 0xff9dbd, t2 = cold ? [0xa8e2ff, 0x1c5a7a] : or ? [0xff8a2a, 0x9a3a00] : [0xff6f9f, 0x9a1c48]; booth(5, 4.4, t2);
    for (const z of [-1.4, 0, 1.4]) { const bar = mesh(cyl(.11, 6.6), M.brass, 0, 4.7, z); bar.rotation.z = PI / 2; g.add(bar); for (const x of [-2.2, 0, 2.2]) g.add(mesh(cyl(.19, .26), M.brass, x, 4.55, z), mesh(cyl(.07, .4, .15), M.brass, x, 4.25, z)) } g.add(mesh(box(6.6, .1, .12), glow(c, 1.5), 0, 1.4, .8, false));
    cloud(24, c, .3, (s, i, p) => { const x = [-2.2, 0, 2.2][i % 3], z = [-1.2, 0, 1.2][floor(i / 3) % 3]; s.position.set(x + sin(i * 4) * p * .9, 4.1 - p * 2.1, z * .8); s.scale.setScalar(.5 + p * 2.3); s.material.opacity = .5 * (1 - p * .55) }) }
  if (k === 'jets') { const cold = o.s > 1080, or = !cold && o.s > 650, c = cold ? 0xd8f1ff : or ? 0xff8a34 : 0xff9dbd; booth(4.6, 3.4, cold ? [0xa8e2ff, 0x1c5a7a] : or ? [0xff8a2a, 0x9a3a00] : [0xff6f9f, 0x9a1c48]);
    for (const s of [-1, 1]) { const zn = zone(s * 1.6, 0, 3.1, 1.5); for (const y of [.8, 1.6, 2.5]) { const n = mesh(cyl(.13, .9, .06), M.brass, s * 3.05, y, 0); n.rotation.z = s * PI / 2; g.add(n, mesh(cyl(.24, .2), M.brass, s * 3.35, y, 0)) } const on = t => { const q = (((t + o.ph) / o.per) % 1 + 1) % 1; return s < 0 ? q < .44 : q > .5 && q < .94 };
      F.push(t => { zn.visible = on(t) || on(t + .28) }); cloud(15, c, .4, (sp, i, p, t) => { sp.visible = on(t); sp.position.set(s * (2.9 - p * 2.8), [.8, 1.6, 2.5][i % 3] + sin(i * 3) * p * .3, sin(i * 5) * p * .5); sp.scale.setScalar(.25 + p * 1.5); sp.material.opacity = .75 * (1 - p * .7) }) } }
  if (k === 'needles') { booth(5.6, 5, [0xff6f9f, 0x9a1c48]); NEEDLE_X.forEach((x, i) => [0].forEach(r => { const s = new THREE.Group(), z = 0; s.position.set(x, 0, z); const zn = zone(x, z, 2*NEEDLE_R, 2*NEEDLE_DEPTH), gold = (i + r) % 2;
      s.add(mesh(cyl(.17, 1.1), gold ? liquid(0xe09a30, 0x6a3c06) : liquid(), 0, 3.0), mesh(cyl(.25, 1.35), glassM(0xffeef2, .3), 0, 3.05, 0, false), mesh(cyl(.3, .16), M.brass, 0, 3.75), mesh(cyl(.31, .2), M.brass, 0, 2.35), mesh(cyl(.09, .5, .26), M.brass, 0, 2.05), mesh(cyl(.012, 1.8, .06, 10), std(0xf0f0f2, .12, 1), 0, .95), mesh(cyl(.12, 3), M.brass, 0, 5.2)); g.add(s);
      F.push(t => { const c=needlePhase(o,t,i); s.position.y=needleTip(o,t,i)-.05; zn.visible=c>.66 || c<.42 }) })) }
  if (k === 'press' || k === 'halves') { const H = 7.2; for (const z of [-1, 1]) { post(H, z, M.steel, .3); g.add(mesh(box(8.2, .6, .5), M.steel, 0, H, z)) } g.add(mesh(box(5.2, 1.1, 1.9), M.brass, 0, H + .4)); const plates = k === 'press' ? [[0, 6.1, 0]] : [[-1.58, 2.95, 0], [1.58, 2.95, .5]];
    for (const [x, w, ph] of plates) { const s = new THREE.Group(); s.position.x = x; s.add(mesh(box(w, .75, 2.1), M.steel, 0, .5), mesh(box(w + .12, .2, 2.24), M.brass, 0, .97)); for (const px of w > 4 ? [-1.8, 0, 1.8] : [0]) { s.add(mesh(cyl(.3, 5.4), std(0xe4e4e6, .1, 1), px, 3.7), mesh(cyl(.46, .4), M.brass, px, 1.25)); const m = mesh(nuggetGeo(48), M.steel, px, .14); m.scale.set(.75, .7, .24); m.rotation.x = PI / 2; s.add(m) } g.add(s); const zn = zone(x, 0, w, 2.3);
      F.push(t => { const c = (((t + o.ph) / o.per + ph) % 1 + 1) % 1; s.position.y = c < .15 ? 0 : c < .38 ? 3.3 * smooth(.15, .38, c) : c < .92 ? 3.3 - (c > .8 ? .12 * abs(sin(c * 160)) : 0) : 3.3 * (1 - ((c - .92) / .08) ** 2); zn.visible = c > .66 || c < .3 }) } }
  if (k === 'roller') { const r = new THREE.Group(); r.position.y = 2.2; const c = mesh(cyl(.5, 6.6, .5, 24), M.steel); c.rotation.z = PI / 2; r.add(c); const im = new THREE.InstancedMesh(geo('spike', () => new THREE.ConeGeometry(.13, .36, 8)), M.brass, 66), q = new THREE.Object3D(); for (let i = 0; i < 66; i++) { const a = (i % 6) * PI / 3 + floor(i / 6) * .5; q.position.set(-3 + floor(i / 6) * .6, cos(a) * .64, sin(a) * .64); q.rotation.set(a, 0, 0); q.updateMatrix(); im.setMatrixAt(i, q.matrix) } im.castShadow = true; im.frustumCulled = false; r.add(im); g.add(r); post(3.1); g.add(mesh(box(6.6, .1, .1), glow(0xffb020, 2), 0, 1.38, .6, false)); F.push(t => { r.rotation.x = t * 7 }) }
  if (k === 'pipe') { // a burst main shoved in from the wall: walk round the open end, or jump it
    const cold = o.s > 1080, arm = (sd, z) => { const q = new THREE.Group(), end = .1, wall = -8.4, L = end - wall, m = M.copper; q.position.z = z; q.scale.x = sd; const run = mesh(cyl(.36, L, .36, 22), m, (end + wall) / 2, .46); run.rotation.z = PI / 2; q.add(run);
      for (const x of [end - .02, -1.7, -3.7, -6]) { const f = mesh(cyl(.5, .2), M.brass, x, .46); f.rotation.z = PI / 2; q.add(f); for (let i = 0; i < 8; i++) { const a = i * PI / 4, b = mesh(cyl(.045, .28, .045, 6), M.steel, x, .46 + cos(a) * .43, sin(a) * .43); b.rotation.z = PI / 2; q.add(b) } }
      q.add(mesh(cyl(.36, 7, .36, 22), m, wall, 3.6), mesh(geo('knee', () => new THREE.SphereGeometry(.46, 20, 14)), M.brass, wall, .46)); for (const y of [2.4, 5]) q.add(mesh(cyl(.5, .24), M.brass, wall, y)); q.add(mesh(cyl(.12, .5), M.brass, -2.7, .95), (() => { const w = mesh(geo('valve', () => new THREE.TorusGeometry(.3, .05, 8, 22)), std(0xb3202a, .4, .3), -2.7, 1.22); w.rotation.x = PI / 2; return w })());
      const hole = mesh(cyl(.27, .04), cold ? glow(0x9fdcff, 1.2) : liquid(), end + .09, .46, 0, false); hole.rotation.z = PI / 2; q.add(hole); if (cold) for (let i = 0; i < 9; i++) { const c = mesh(geo('icl', () => new THREE.ConeGeometry(.09, .5, 6)), mat('icM', () => new THREE.MeshPhysicalMaterial({ color: 0xd8f4ff, roughness: .08, clearcoat: 1 })), -.2 - i * .37, .86, 0); c.scale.y = .6 + (i * 5 % 4) * .25; q.add(c) }
      const zn = zone(0, 0, 1, 1); g.remove(zn); zn.scale.set(3.45, 1.2, 1); zn.position.x = -1.45; q.add(zn); g.add(q);
      const S = []; for (let i = 0; i < 7; i++) { const c = puff(cold ? 0xe4f6ff : 0xffd6e2, 1, .3); q.add(c); S.push(c) } F.push(t => S.forEach((c, i) => { const p = (t * 1.5 + i / 7) % 1; c.position.set(end + .15 + p * .75, .5 + p * .9, sin(i * 5) * .15); c.scale.setScalar(.3 + p * .8); c.material.opacity = .4 * (1 - p) })) };
    arm(o.side, 0); if (o.twin) arm(-o.side, -7) }
  if (k === 'ram') { const s = o.side, r = new THREE.Group(); r.add(mesh(box(.5, 1.3, 2), M.steel, 0, .75), mesh(box(.14, 1.44, 2.14), M.brass, -s * .3, .75)); const rod = mesh(cyl(.26, 5), std(0xe4e4e6, .1, 1), s * -2.7, .8); rod.rotation.z = PI / 2; const b = nuggetBox(A); b.position.set(s * 1.05, 0, 0); b.rotation.y = -s * .2; r.add(rod, b); g.add(r, mesh(box(2.6, 1.9, 2.6), M.brass, -s * 5.6, .8)); const zn = zone(-s * 1.05, 0, 4.1, 2); F.push(t => { const c = (((t + o.ph) / o.per) % 1 + 1) % 1, e = c < .1 ? smooth(0, .1, c) : c < .42 ? 1 : c < .7 ? 1 - smooth(.42, .7, c) : 0; r.position.x = s * (-3.2 + e * 4.2 - 1.9); zn.visible = c > .74 || c < .5 }) }
  g.traverse(m => m.frustumCulled = false); return { g, anim: t => F.forEach(f => f(t)) } }
export function berry(A) { if (A.models.berry) return A.models.berry.clone(); const g = new THREE.Group(); g.add(mesh(geo('berry', () => lump(24, v => { const y = v.y; const w = y < 0 ? 1 - .55 * y * y : 1; v.set(v.x * .36 * w, y * .44, v.z * .36 * w) })), std(0xd8121f, .22, 0, { emissive: 0x7a0008, emissiveIntensity: .7 }))); for (let i = 0; i < 6; i++) { const l = mesh(geo('leaf', () => new THREE.ConeGeometry(.09, .34, 6)), std(0x4d9a2c, .7), cos(i * PI / 3) * .16, .42, sin(i * PI / 3) * .16); l.rotation.set(sin(i * PI / 3) * 1.25, 0, -cos(i * PI / 3) * 1.25); g.add(l) } return g }

