// The payoff: the belt dumps the order into a fast-food joint, the gnome falls out after it, and dances to the hook.
// A separate small set with its own camera cuts. ending.t is seconds; ending.beat follows the song.
import * as THREE from 'three';
import { mesh, box, cyl, nuggetBox, nuggetGeo, puff, liquid } from './actors.js';
const { sin, cos, PI, abs, floor, min, max, exp } = Math, cl = (v, a = 0, b = 1) => max(a, min(b, v)), ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t) }, mixv = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const BEAT = .65937, FIRST = .281, BAR = BEAT * 4; export const DANCE = 6.2, SONG0 = FIRST + BAR * 4 - DANCE, LOOP = [FIRST + BAR * 4, FIRST + BAR * 16]; // hook starts as the dance does
function board(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t }
export class Ending {
  constructor(world) {
    this.w = world; const A = world.A, M = A.mats, s = this.scene = new THREE.Scene(), S = (c, r = .6, m = 0, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...o }), add = (...a) => { s.add(...a); return a[0] };
    s.background = new THREE.Color(0x2a1710); s.fog = new THREE.Fog(0x3a2116, 16, 42); s.environment = world.scene.environment; s.environmentIntensity = .5; this.cam = new THREE.PerspectiveCamera(38, 1, .1, 80);
    // room
    const tiles = (a, b, n, g) => board(512, 512, x => { const k = 512 / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { x.fillStyle = (i + j) % 2 ? a : b; x.fillRect(i * k, j * k, k, k); x.strokeStyle = g; x.lineWidth = 3; x.strokeRect(i * k, j * k, k, k) } }), rep = (t, x, y) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(x, y); return t };
    const wallT = S(0xffffff, .28, 0, { map: rep(tiles('#efe0c4', '#e9d6b4', 8, '#c9b18a'), 4, 2) }), floorT = S(0xffffff, .25, 0, { map: rep(tiles('#c23a5e', '#f3e6cf', 8, '#8a6a55'), 5, 4) }), plane = (w, h, m, x, y, z, rx = 0, ry = 0) => { const p = mesh(new THREE.PlaneGeometry(w, h), m, x, y, z, false); p.rotation.set(rx, ry, 0); return add(p) };
    plane(34, 16, wallT, 0, 3.6, -5.4); plane(34, 30, floorT, 0, -4.2, 6, -PI / 2); for (const q of [-1, 1]) { plane(26, 16, wallT, q * 15, 3.6, 6, 0, -q * PI / 2); const g = S(0, 1, 0, { emissive: 0xffc070, emissiveIntensity: 1.9 }); for (const z of [-1, 6]) { plane(5, 6, g, q * 14.9, 3.4, z, 0, -q * PI / 2); for (const d of [-2.5, 0, 2.5]) add(mesh(box(.2, 6.2, .2), M.brass, q * 14.8, 3.4, z + d)) } }
    add(mesh(box(34, .5, .3), M.brass, 0, .4, -5.3), mesh(box(34, .8, .5), S(0xc23a5e, .4), 0, 10, -5.2));
    // counter
    add(mesh(box(22, .3, 6.2), M.steel, 0, -.15, 0), mesh(box(22.2, .34, .24), M.brass, 0, -.16, 3.12)); for (let i = 0; i < 11; i++) add(mesh(box(1.96, 3.7, .3), S(i % 2 ? 0xf3e6cf : 0xe0688c, .35), -10 + i * 2, -2.2, 2.9)); for (const x of [-7, -3.5, 3.5, 7]) add(mesh(cyl(.85, .3), S(0xc23a5e, .35), x, -1.6, 6), mesh(cyl(.12, 2.6), M.brass, x, -2.9, 6), mesh(cyl(.7, .12), M.brass, x, -4.1, 6));
    // menu boards and neon
    const glow = (t, w, h, x, y, i = 1.1) => { const m = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(i, i, i) }), x, y, -5.2, false); add(m, mesh(box(w + .3, h + .3, .16), M.brass, x, y, -5.32)); return m };
    const menu = (head, rows) => board(512, 400, x => { x.fillStyle = '#2a120c'; x.fillRect(0, 0, 512, 400); x.fillStyle = '#ffb84a'; x.font = '800 58px Oswald,Impact,sans-serif'; x.textAlign = 'center'; x.fillText(head, 256, 70); x.font = '500 38px Oswald,Impact,sans-serif'; rows.forEach(([a, b], i) => { const y = 140 + i * 62; x.textAlign = 'left'; x.fillStyle = '#ffe9c4'; x.fillText(a, 34, y); x.textAlign = 'right'; x.fillStyle = '#ff86a8'; x.fillText(b, 478, y) }) });
    glow(menu('NUGGIES', [['6 piece', '3.99'], ['20 piece', '7.99'], ['2,000 piece', '8.49'], ['1 gnome', 'ask'], ['Real chicken', 'sold out']]), 5, 3.9, -7.6, 6); glow(menu('ON THE SIDE', [['Slime shake', '2.99'], ['Mystery sauce', 'free'], ['More sauce', '4.00'], ['Fries, probably', '2.49'], ['Napkins', '1.00']]), 5, 3.9, 7.6, 6);
    this.neon = glow(board(1024, 256, x => { x.fillStyle = '#1c0a0c'; x.fillRect(0, 0, 1024, 256); x.textAlign = 'center'; x.font = '400 118px "Rubik Wet Paint",Impact,sans-serif'; x.shadowColor = '#ff3f7f'; x.shadowBlur = 34; x.fillStyle = '#ff9dbd'; for (let i = 0; i < 3; i++) x.fillText('Pink Slime Paradise', 512, 168) }), 8.4, 2.1, 0, 8.3, 1.5);
    // the hatch and the end of the line
    add(mesh(box(5.4, 3.6, .5), M.steel, 0, 4.7, -5.3), mesh(box(4.4, 2.6, .3), S(0x0a0605, 1), 0, 4.8, -5.02)); for (const x of [-2.5, 2.5]) add(mesh(box(.3, 3.8, .5), M.brass, x, 4.7, -5)); add(mesh(box(5.4, .3, .5), M.brass, 0, 6.5, -5));
    this.belt = M.belt.clone(); for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap']) if (M.belt[k]) this.belt[k] = M.belt[k].clone(); const b = new THREE.PlaneGeometry(4, 3.4), u = b.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, u.getX(i) * 2.4, u.getY(i) * 2.1); const bt = add(mesh(b, this.belt, 0, 3.75, -3.7)); bt.rotation.x = -PI / 2 + .06; const nose = add(mesh(cyl(.24, 4), M.steel, 0, 3.45, -2)); nose.rotation.z = PI / 2; for (const x of [-2.1, 2.1]) add(mesh(box(.2, .5, 3.4), M.steel, x, 3.6, -3.7)); for (const x of [-1.8, 1.8]) add(mesh(cyl(.13, 4), M.brass, x, 1.7, -2.6));
    // heat lamps, tubes
    for (const x of [-6, -3, 3, 6]) { add(mesh(cyl(.03, 5), S(0x222222), x, 9.4, .4)); const c = add(mesh(new THREE.CylinderGeometry(.18, .85, .8, 24, 1, true), M.copper, x, 6.6, .4)); c.material = M.copper.clone(); c.material.side = THREE.DoubleSide; add(mesh(cyl(.3, .12), S(0, 1, 0, { emissive: 0xffa040, emissiveIntensity: 4 }), x, 6.4, .4, false)) } for (const x of [-10.4, 10.4]) add(mesh(cyl(.3, 12), liquid(), x, 3, -5), mesh(cyl(.42, .3), M.brass, x, 1, -5), mesh(cyl(.42, .3), M.brass, x, 6, -5));
    s.add(new THREE.HemisphereLight(0xffe2bd, 0x5a2a20, .75)); const k = new THREE.SpotLight(0xffdca8, 340, 34, .62, .55, 1.7); k.position.set(5, 12, 11); k.target.position.set(0, .8, 0); k.castShadow = true; k.shadow.mapSize.set(1024, 1024); k.shadow.bias = -.0008; k.shadow.normalBias = .03; s.add(k, k.target); this.key = k; const pk = new THREE.PointLight(0xff4f8c, 60, 20, 1.6); pk.position.set(-5, 5.5, -3); s.add(pk); this.pink = pk; const am = new THREE.PointLight(0xff9a3a, 40, 16, 1.7); am.position.set(5, 5, -2.5); s.add(am);
    // the order: boxes and loose nuggets on canned arcs
    const P = [[-3.6, 0, -.9], [3.7, 0, -1], [-5.5, 0, .3], [5.6, 0, .2], [-1.7, 0, -1.9], [1.9, 0, -1.9], [-4.4, .92, -.5], [4.5, .92, -.6], [-7.4, 0, -.6], [7.4, 0, -.5], [-3.9, 0, 1.5], [4.1, 0, 1.5], [-6.3, .92, -.2], [6.3, .92, -.1], [.1, 0, -2.2], [-5, 1.84, -.3], [5.1, 1.84, -.3]];
    this.boxes = P.map((to, i) => { const g = nuggetBox(A); s.add(g); return { g, to, at: .25 + i * .155, dur: .62 + .035 * to[0] ** 2 ** .5, from: [sin(i * 7) * 1.2, 3.8, -2.1], yaw: sin(i * 4.3) * .55, spin: (i % 2 ? 1 : -1) * (1.2 + i % 3) * PI } });
    this.loose = new THREE.InstancedMesh(nuggetGeo(26), M.breading, 60); this.loose.castShadow = true; this.loose.frustumCulled = false; s.add(this.loose); this.o = new THREE.Object3D(); this.bits = Array.from({ length: 60 }, (_, i) => { const a = i * 2.4, r = 1.6 + (i * .618 % 1) * 7, x = cos(a) * r, z = sin(a) * 2.2; return { at: .4 + (i * .37 % 3), to: [abs(x) < 1.7 && z > -1 ? x + 2.6 * Math.sign(x || 1) : x, .13, z], from: [sin(i) * 1.6, 4, -2], r: i * 1.7 } });
    this.steam = Array.from({ length: 8 }, (_, i) => { const p = puff(0xffd9b0, 3, .1); s.add(p); return p }); s.traverse(o => { o.frustumCulled = false }) }
  start() { this.t = 0; this.song = SONG0; this.loop = LOOP; this.panelAt = DANCE + BAR * 6; this.on = true; this.hero = this.w.hero; this.scene.add(this.hero.g); this.key.castShadow = this.w.quality > 0; this.hop = { x: 0, z: 0, vx: 0, vz: 0 } }
  stop() { if (!this.on) return; this.on = false; this.w.scene.add(this.hero.g); const H = this.hero; H.body.position.set(0, 0, 0); H.body.rotation.set(0, 0, 0); H.head.rotation.set(0, 0, 0); H.g.rotation.set(0, 0, 0) }
  skip() { if (this.t < DANCE) { this.song += DANCE - this.t; this.t = DANCE; return true } return false }
  tick(dt, song) { this.t += dt; this.song += dt; if (song !== null) { const d = song - this.song; this.song += abs(d) > .25 ? d : d * .06 } }
  get beat() { return (this.song - LOOP[0]) / BEAT }
  draw(dt) { const t = this.t, W = this.w, arc = (q, lt) => { const p = cl(lt / q.dur), y = q.from[1] + (q.to[1] - q.from[1]) * p + 4 * .9 * p * (1 - p), b = lt > q.dur ? abs(sin((lt - q.dur) * 11)) * .34 * exp(-(lt - q.dur) * 7) : 0; return [q.from[0] + (q.to[0] - q.from[0]) * p, y + b, q.from[2] + (q.to[2] - q.from[2]) * p, p] };
    for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap']) if (this.belt[k]) this.belt[k].offset.y = -(t * 1.6 % 1);
    for (const q of this.boxes) { const lt = t - q.at; q.g.visible = lt > -.5; if (lt < 0) { q.g.position.set(q.from[0], 3.8, q.from[2] + lt * 3.6); q.g.rotation.set(0, q.yaw, 0); q.g.scale.setScalar(1); continue } const [x, y, z, p] = arc(q, lt), sq = lt > q.dur ? exp(-(lt - q.dur) * 9) * .3 * cos((lt - q.dur) * 24) : 0; q.g.position.set(x, y, z); q.g.rotation.set(sin(p * PI) * .7, q.yaw + q.spin * (1 - p) * .5, sin(p * PI) * .4 * Math.sign(q.spin)); q.g.scale.set(1 + sq * .6, 1 - sq, 1 + sq * .6) }
    this.bits.forEach((q, i) => { q.dur = .8; const lt = t - q.at, o = this.o; if (lt < 0) o.position.set(0, -30, 0); else { const [x, y, z, p] = arc(q, lt); o.position.set(x, y, z); o.rotation.set(-PI / 2 + (1 - p) * 9, (1 - p) * 7, q.r) } o.scale.setScalar(.36); o.updateMatrix(); this.loose.setMatrixAt(i, o.matrix) }); this.loose.instanceMatrix.needsUpdate = true;
    this.steam.forEach((p, i) => { const q = (t * .16 + i / 8) % 1; p.position.set(-8 + i * 2.3, q * 6, -2.5); p.scale.setScalar(2 + q * 3); p.material.opacity = .12 * sin(q * PI) }); const bp = ((this.beat % 1) + 1) % 1; this.pink.intensity = 45 + (t > DANCE ? 45 * exp(-bp * 5) : 0);
    this.act(t, dt); this.shoot(t); return [this.scene, this.cam] }
  // ---- performance ----
  act(t, dt) { const H = this.hero, B = H.body, A = H.arms, L = H.legs, F = H.fore || [new THREE.Object3D(), new THREE.Object3D()], fall = 3.0, land = 3.75; H.g.visible = t > 2.7; H.g.rotation.set(0, PI, 0); B.rotation.set(0, 0, 0); B.position.set(0, 0, 0); B.scale.set(1, 1, 1); H.head.rotation.set(0, 0, 0); let y = 0;
    A.forEach((a, i) => a.rotation.set(0, 0, (i ? 1 : -1) * .45)); F.forEach((a, i) => a.rotation.set(.3, 0, (i ? -1 : 1) * .2)); L.forEach((l, i) => l.rotation.set(0, 0, (i ? 1 : -1) * .12)); H.g.position.set(0, 0, .7);
    if (t < land) { const p = cl((t - fall) / (land - fall)); if (t < fall) H.g.position.set(0, 3.8, -2.1 + (t - fall) * 3.6); else H.g.position.set(0, 3.8 * (1 - p) + 4.4 * p * (1 - p), -2.1 + 2.8 * p); B.rotation.x = -p * PI * 2; B.position.y = 1.2 * sin(p * PI); A.forEach((a, i) => { a.rotation.x = 2.6 + .5 * sin(t * 26 + i * 2); a.rotation.z = (i ? 1 : -1) * .8 }); L.forEach((l, i) => { l.rotation.x = sin(t * 24 + i * PI) * .9 }) }
    else if (t < DANCE) { const q = t - land, sq = exp(-q * 5) * cos(q * 17) * .5; B.scale.set(1 + sq * .7, 1 - sq, 1 + sq * .7); const dz = ss(.25, .6, q) * (1 - ss(1.0, 1.4, q)); B.rotation.z = sin(q * 9) * .1 * dz; H.head.rotation.set(0, dz * .5 * sin(q * 9) + .75 * (ss(1.3, 1.45, q) - 2 * ss(1.65, 1.8, q) + ss(2, 2.15, q)), 0); y = 0 }
    else y = this.dance(this.beat, H, B, A, F, L);
    H.g.position.y += y; if (H.pose) { const f = this.hop, h = min(dt, .033), hx = H.g.position.x + B.position.x, ay = H.g.position.y; const vx = (hx - (f.px ?? hx)) / max(h, .001), vy = (ay - (f.py ?? ay)) / max(h, .001); f.px = hx; f.py = ay; f.vz += ((cl(vx * .13, -.6, .6) - f.z) * 110 - f.vz * 7) * h; f.vx += ((cl(-vy * .07, -.5, .5) - f.x) * 110 - f.vx * 7) * h; f.x += f.vx * h; f.z += f.vz * h; H.hat.rotation.set(cl(f.x, -.5, .5) * .5, 0, cl(f.z, -.6, .6) * .6 - B.rotation.z * .5); H.tip.rotation.set(cl(f.x, -.6, .6), 0, cl(f.z, -.7, .7)); H.pose() } else if (H.hat) H.hat.rotation.set(-.1, 0, -B.rotation.z) }
  dance(b, H, B, A, F, L) {
    // Two variations of the same step, then a kick-through on each hand.
    // The score appears after 24 beats and the soundtrack wraps after 48.
    const t = ((b % 24) + 24) % 24, p = t % 8;
    const window = (a, h, k, d) => ss(a, h, p) * (1 - ss(k, d, p));
    const mix = (a, z, k) => a + (z - a) * k;
    const step = sin(2 * PI * p), lift = step * step, sway = sin(PI * p / 2);
    const second = t >= 8 && t < 16, last = t >= 16;
    const scoop = last ? 0 : window(1.35, 1.95, 2.08, 2.55);
    const reach = last ? 0 : window(2, 2.5, 2.82, 3.36);
    const kick = last ? 0 : window(2.8, 3.18, 3.28, 3.65);
    const fold = last ? window(.5, 1.1, 1.22, 1.85) + window(6, 6.55, 6.68, 7.45)
                      : window(3.23, 3.76, 3.88, 4.5);
    const low = last ? window(1.1, 2, 5.84, 6.65) : 0;
    const side = window(1.1, 2, 2.6, 3.9) - window(4, 5.2, 5.85, 6.65);
    const turn = second ? 2 * PI * (ss(4.3, 5.25, p) + ss(6.55, 7.65, p)) / 2 : 0;
    const shuffle = (1 - low) * (1 - fold) * (1 - kick);
    const pitch = mix(-.12 + .06 * lift + .32 * reach + .36 * kick - .85 * fold,
                      .56 - .63 * abs(side), low);
    const roll = mix(.13 * sway - .08 * step, -.81 * side, low);
    H.g.rotation.y = PI + turn + .36 * sway + .19 * step * shuffle - .32 * side * low;
    B.rotation.set(pitch, 0, roll);
    B.position.x = .38 * sway * (1 - low) - .28 * side * low;
    H.head.rotation.set(-.45 * pitch + .09 * step, -.25 * sway, -.44 * roll);

    // Estimate the lowest contact on the shared rig. The body pivots at the
    // floor, so a deep lean needs a height correction even on a planted foot.
    const point = this.contactPoint ??= new THREE.Vector3();
    let floorY = point.set(0, .92, 0).applyEuler(B.rotation).y - .54;
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1, up = max(0, s * step);
      const plant = max(0, s * side), free = max(0, -s * side);
      const boot = (second ? i === 0 : i === 1) ? kick : 0;
      const stride = .88 * up - .15 * max(0, -s * step);
      const leg = stride * shuffle + 1.32 * boot - pitch * (1 - low);
      L[i].rotation.set(mix(leg, 1.04 + .4 * free - .5 * plant, low),
        s * .2 * up * shuffle, s * mix(.12 + .29 * fold + .16 * up, .48 + 1.27 * plant + .52 * free, low));
      const swing = .38 - s * .85 * sin(2 * PI * p - .32);
      const arm = mix(mix(swing, 1.26, scoop), 2.8, reach);
      const spread = .55 + .48 * abs(sway) - .58 * scoop + .48 * kick;
      A[i].rotation.set(mix(mix(arm, .88, fold), .12 + .6 * free, low), 0,
        s * mix(mix(spread, .32, reach), .55 + .26 * plant + 1.64 * free, low));
      F[i].rotation.set(mix(.38 + .85 * scoop - .26 * reach, .1, low), 0, -s * .52 * scoop);
      point.set(0, -.42, -.08).applyEuler(L[i].rotation);
      point.x += s * .24; point.y += .55;
      floorY = min(floorY, point.applyEuler(B.rotation).y - .14);
      point.set(0, -.56, 0).applyEuler(A[i].rotation);
      point.x += s * .48; point.y += 1.3;
      floorY = min(floorY, point.applyEuler(B.rotation).y - .16);
    }
    return .105 * lift * shuffle - floorY;
  }
  // ---- camera ----
  shoot(t) { const c = this.cam, a = innerWidth / innerHeight, tall = a < .8, H = this.hero.g.position; let p, l, f, roll = 0;
    if (t < 2.65) { const k = ss(0, 2.65, t); p = mixv([-6.5, .9, tall ? 13 : 9.5], [-3.6, 1.7, tall ? 11 : 8], k); l = [0, 2.6 - k * .5, -1.6]; f = 44; roll = -.05 * (1 - k) }
    else if (t < 4.35) { const k = (t - 2.65) / 1.7; p = mixv([4.8, .7, 5.4], [3.7, 1.1, 5], k); l = [H.x, H.y * .85 + 1.5, H.z]; f = 40; roll = .05 }
    else if (t < DANCE) { const k = ss(4.35, DANCE, t); p = mixv([.5, 2.5, 6.6], [0, 2.0, 4.3], k); l = [0, 1.75, .5]; f = 36 }
    else { const b = this.beat, n = ((floor(b / 4) % 8) + 8) % 8, k = ((b % 4) + 4) % 4 / 4, W = tall ? 1.18 : 1; const shots = [[[0, .45, 7.6], [0, .7, 6.4], [0, 1.75, .6], 38], [[-5.6, 1.4, 5], [-3.2, 1.7, 6.2], [0, 1.6, .5], 38, .06], [[1.7, .25, 4.6], [-1.5, .25, 4.6], [0, .95, .6], 40, -.06], [[0, 7.6, 7], [0, 5.2, 7.4], [0, 1.2, .3], 40], [[4.6, 1.0, 5.4], [2, 1.2, 6.2], [0, 1.7, .5], 36, -.05], [[0, 2.1, 9.8], [0, 1.8, 7.2], [0, 1.9, 0], 40], [[-2.2, 2.3, 4.6], [-.8, 2.0, 4.4], [0, 2.0, .5], 36, .04], [[3.4, .5, 6.6], [-3.4, .5, 6.6], [0, 1.7, .4], 40]]; const phraseBar = ((floor(b / 4) % 6) + 6) % 6;
      const s = phraseBar === 4 ? [[2.4, .65, 7.4], [.4, .55, 6.7], [0, 1.32, .7], 41]
        : phraseBar === 5 ? [[-2.6, 2.8, 7.1], [0, 1.3, 7.6], [0, 1.42, .7], 41] : shots[n];
      p = mixv(s[0], s[1], k); p[2] = (p[2] - .5) * W + .5; p[0] *= W; l = s[2]; f = s[3] - 1.2 * exp(-(((b % 1) + 1) % 1) * 6); roll = (s[4] || 0) * (1 - k * .5) }
    c.position.set(...p); c.up.set(sin(roll), cos(roll), 0); c.lookAt(...l); const fv = tall ? 2 * Math.atan(Math.tan(f * PI / 360) * 1.42) * 180 / PI : f; c.aspect = a; c.fov = fv; c.updateProjectionMatrix() }
}
