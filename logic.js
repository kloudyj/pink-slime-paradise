// Rules and level. No graphics in here, so a bigger game can reuse it as a "cartridge":
//   const run = new Run({ mode: 'full' }); run.input.x = 1; run.tick(dt); run.jump(); run.duck(true)
// Units are metres. s = distance along the line. The belt carries the gnome (and the slime
// around him) forward; f is how far he has walked up (+) or down (-) the belt, x is sideways.
export const LENGTH = 1530, HALF = 2.65, F_MIN = -3.2, F_MAX = 4.6, WALK = 8.2, JUMP = .64;
export const STAGES = [
  { at: 0,   name: 'NUGGIE-O-METER',     line: 'Extruding you',      kinds: ['pour', 'gutter', 'pipe', 'pour', 'pipe', 'pour2'], every: 2.3 },
  { at: .15, name: 'MSG-ERATOR',         line: 'Adding flavor',      kinds: ['needles', 'gutter', 'jets', 'needles', 'mist', 'pipe'], every: 2.3 },
  { at: .29, name: 'FORM-LOCK PRESS',    line: 'Making you uniform', kinds: ['halves', 'press', 'pipe', 'halves', 'press'], every: 1.95 },
  { at: .43, name: 'CHROMA-SPEC 7000',   line: 'Applying color',     kinds: ['mist', 'jets', 'needles', 'mist', 'press', 'jets'], every: 1.6 },
  { at: .57, name: 'THERM-LOCK FRYER',   line: 'Cooking you',        kinds: ['fryer', 'roller', 'halves', 'fryer', 'jets', 'roller'], every: 1.45 },
  { at: .71, name: 'CRYO-FREEZE TUNNEL', line: 'Flash freezing',     kinds: ['pipe', 'jets', 'gutter', 'pipe', 'mist', 'press'], every: 1.35 },
  { at: .85, name: 'AUTO-PACK MODULE',   line: 'Boxing you up',      kinds: ['ram', 'pipe', 'roller', 'ram', 'press', 'fryer', 'pipe', 'halves'], every: 1.2 },
];
// first word shouted for each hazard
export const SHOUT = { pour: 'DODGE', pour2: 'DODGE', gutter: 'JUMP', fryer: 'JUMP', mist: 'DUCK', roller: 'DUCK', pipe: 'GO AROUND', needles: 'SLIP BETWEEN', jets: 'SWITCH SIDES', halves: 'SWITCH SIDES', press: 'TIME IT', ram: 'DODGE' };
export const stageAt = s => { let k = 0; STAGES.forEach((g, i) => { if (s >= g.at * LENGTH) k = i }); return k };
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) };
export const OVERDRIVE = .74;                                       // the belt starts to bolt here
export const beltSpeed = (s, mul = 1) => { const p = s / LENGTH; return (10 + 4 * p + 9.5 * ss(OVERDRIVE, .97, p)) * mul };
function rng(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }

export const cyc = (o, t, k = 0) => (((t + o.ph) / o.per + k) % 1 + 1) % 1;
export const plate = c => c < .15 ? 0 : c < .38 ? 3.3 * ss(.15, .38, c) : c < .92 ? 3.3 : 3.3 * (1 - ((c - .92) / .08) ** 2); // press height
export const stab = c => c < .2 ? 0 : c < .42 ? 3.8 * ss(.2, .42, c) : c < .9 ? 3.8 : 3.8 * (1 - ((c - .9) / .1) ** 2);         // needle height
export const NEEDLE_X = [-2.4, -1.2, 0, 1.2, 2.4], NEEDLE_R = .435, NEEDLE_DEPTH = .52;
export const needlePhase = (o,t,i) => cyc(o,t,(i%2)*.5);
export const needleTip = (o,t,i) => .11 + stab(needlePhase(o,t,i));

// Clip the gnome's path to each needle column before sampling its moving tip.
function needleSweep(o, x0, z0, y0, t0, run) {
  const dx=run.x-x0, dz=run.s+run.f-z0, dt=run.t-t0;
  for (let i=0;i<NEEDLE_X.length;i++) {
    let lo=0, hi=1;
    for (const [v,d,r] of [[z0-o.s,dz,NEEDLE_DEPTH],[x0-NEEDLE_X[i],dx,NEEDLE_R]]) {
      if (Math.abs(d)<1e-8) { if (Math.abs(v)>r) hi=-1; continue }
      const a=(-r-v)/d,b=(r-v)/d;
      lo=Math.max(lo,Math.min(a,b)); hi=Math.min(hi,Math.max(a,b));
    }
    if(lo>hi) continue;
    const count=Math.max(1,Math.ceil((hi-lo)*dt*120));
    for(let j=0;j<=count;j++) {
      const u=lo+(hi-lo)*j/count;
      if(touches(o,x0+dx*u,y0+(run.y-y0)*u,z0+dz*u-o.s,run.ducking,t0+dt*u)) return true;
    }
  }
  return false;
}
export const pourX = (o, t, i = 0) => (i ? -1 : 1) * 1.85 * Math.sin((t + o.ph) * o.w) ;
export const ramX = (o, t) => { const c = cyc(o, t); return c < .1 ? ss(0, .1, c) : c < .42 ? 1 : c < .7 ? 1 - ss(.42, .7, c) : 0 };       // 0 in, 1 across
// Is a gnome at (x, height y, dz metres before/after the machine) being processed?
export function touches(o, x, y, dz, duck, t) {
  const near = d => Math.abs(dz) < d, tall = duck ? 1.0 : 2.1;
  switch (o.kind) {
    case 'pour': return Math.hypot(x - pourX(o, t), dz) < 1.0;
    case 'pour2': return Math.hypot(x - pourX(o, t), dz) < .92 || Math.hypot(x - pourX(o, t, 1), dz + 5) < .92;
    case 'gutter': return near(.85) && y < .32;
    case 'fryer': return near(1.1) && y < .3;
    case 'mist': return near(.8) && y + tall > 1.35;
    case 'roller': return near(.6) && y + tall > 1.4;
    case 'pipe': return y < .75 && ((near(.62) && x * o.side < .35) || (o.twin && Math.abs(dz - 7) < .62 && x * o.side > -.35)); // reaches in from one wall, stops past the middle
    case 'needles': return Math.abs(dz) <= NEEDLE_DEPTH + 1e-7 && NEEDLE_X.some((nx,i) => Math.abs(x-nx) <= NEEDLE_R + 1e-7 && y+tall >= needleTip(o,t,i));
    case 'jets': return near(.7) && (cyc(o, t) < .44 ? x < .1 : cyc(o, t) > .5 && cyc(o, t) < .94 ? x > -.1 : false);
    case 'halves': return near(1.15) && ((x < .2 && plate(cyc(o, t)) < y + tall) || (x > -.2 && plate(cyc(o, t, .5)) < y + tall));
    case 'press': return near(1.15) && plate(cyc(o, t)) < y + tall;
    case 'ram': return near(.95) && y < 1.6 && o.side * x < -3.2 + ramX(o, t) * 4.2;
  }
}
export const morph = s => { const p = s / LENGTH; return { shape: ss(.03, .42, p), tan: ss(.065, .64, p), frost: ss(.71, .8, p) } }; // how far along a blob is, by where it is on the line
export const FORMS = ['slime', 'slime', 'slime', 'slime', 'slime', 'slime', 'box'];  // what the slime beside you has become after each stage
const RIDERS = [[-2.15, 1.0], [2.2, .1], [-.2, 7.4], [2.1, 5.2], [-2.1, 6.0], [1.7, 9.6], [-1.9, 11.2], [.4, 13.8], [2.2, 15], [-2.2, 17], [0, 20], [2, 23], [-2, 25], [.3, 29], [-2.2, -4.4], [2.1, -5.2], [.3, -6.4]];

export class Run {
  constructor({ mode = 'full', from = 0, lives = 3, seed = 9, mul = 1 } = {}) {
    Object.assign(this, { mode, from, lives, mul, s: from, t: 0, x: 0, f: 0, y: 0, vx: 0, vf: 0, tx: null, tf: null, input: { x: 0, f: 0 }, held: false, tapDuck: -9, jumpAt: -9, hurtAt: -9, layers: 0, score: 0, eaten: 0, dead: false, won: false, events: [] });
    this.build(rng(seed), mode === 'rush'); this.riders = RIDERS.map(([x, f], i) => ({ x, f, id: i, form: stageAt(Math.max(0, from + f)), pop: -9 }));
  }
  build(r, rush) {
    const obs = this.obs = [], food = this.food = []; let s = this.from, t = 0; const adv = d => { const e = s + d; while (s < e) { s += .25; t += .25 / beltSpeed(s, this.mul) } }, use = {};
    adv(rush ? 24 : 62); const end = rush ? this.from + beltSpeed(this.from, this.mul) * 10 : LENGTH; this.to = end;
    while (s < end - 26) {
      const g = STAGES[stageAt(s)], n = use[g.name] = (use[g.name] ?? (rush ? r() * 9 | 0 : -1)) + 1, kind = g.kinds[n % g.kinds.length], o = { id: obs.length, kind, s, tA: t, per: 1.7, ph: r() * 5, side: r() < .5 ? -1 : 1, w: 2.1 + s / LENGTH, done: false };
      if (kind === 'press') { o.per = 1.8; const early = r() < .5; o.ph = -(t + (early ? -.03 : -.55)) + .96 * o.per } // slams just as you would arrive standing still: walk up, or hang back
      if (kind === 'needles') {
        o.per = 2.3;
        // Alternate banks. The first bank lands just before a stationary player arrives.
        const bank = obs.filter(q=>q.kind==='needles').length % 2;
        o.ph = (.045 + .5*bank)*o.per - t;
      } if (kind === 'pipe') o.twin = s > .29 * LENGTH && r() < .55; if (kind === 'jets') o.per = 1.9; if (kind === 'halves') o.per = 2; if (kind === 'ram') o.per = 1.9;
      obs.push(o); const gap = beltSpeed(s, this.mul) * (rush ? 1.5 : g.every) + (o.twin ? 7 : kind === 'pour2' ? 5 : 0);
      if (!rush && r() < .8) food.push({ s: s + gap * .55, x: (r() - .5) * 4.2, got: false });
      adv(gap);
    }
  }
  get speed() { return beltSpeed(this.s, this.mul) } get over() { return this.dead || this.won } get ducking() { return this.y === 0 && (this.held || this.t - this.tapDuck < .5) }
  emit(type, data = {}) { this.events.push({ type, ...data }) }
  jump() { if (this.over || this.t - this.jumpAt < JUMP) return; this.jumpAt = this.t; this.held = false; this.tapDuck = -9; this.emit('jump') }
  duck(on = true) { if (this.over) return; if (on && !this.held) this.emit('duck'); this.held = on; if (on) this.tapDuck = this.t }
  aim(x, f) { this.tx = Math.max(-HALF, Math.min(HALF, x)); this.tf = Math.max(F_MIN, Math.min(F_MAX, f)) }   // touch: walk to this spot on the belt
  tick(dt) {
    if (this.over) return; const x0=this.x, z0=this.s+this.f, y0=this.y, t0=this.t; const t = this.t += dt, sp = WALK * (this.ducking ? .6 : 1); this.s += this.speed * dt; let wx = this.input.x, wf = this.input.f;
    if (wx || wf) { this.tx = this.tf = null; const l = Math.max(1, Math.hypot(wx, wf)); wx *= sp / l; wf *= sp / l } else if (this.tx !== null) { wx = (this.tx - this.x) * 16; wf = (this.tf - this.f) * 16; const l = Math.hypot(wx, wf), m = sp * 1.25; if (l > m) { wx *= m / l; wf *= m / l } }
    const k = 1 - Math.exp(-dt * 26); this.vx += (wx - this.vx) * k; this.vf += (wf - this.vf) * k; this.x = Math.max(-HALF, Math.min(HALF, this.x + this.vx * dt)); this.f = Math.max(F_MIN, Math.min(F_MAX, this.f + this.vf * dt));
    const p = (t - this.jumpAt) / JUMP, was = this.y; this.y = p > 0 && p < 1 ? 4 * 2.2 * p * (1 - p) : 0; if (was > 0 && !this.y) this.emit('land');
    for (const r of this.riders) { const g = stageAt(this.s + r.f - 34); if (g > r.form) { r.form = g; if (g === 2 || g === 6) { r.pop = t; this.emit('form', { r }) } } // they get processed; you try not to
      const dx = this.x - r.x, df = this.f - r.f, d = Math.hypot(dx, df), R = .82; if (this.y < .35 && d < R && d > .001) { this.x = Math.max(-HALF, Math.min(HALF, this.x + dx / d * (R - d))); this.f += df / d * (R - d) } }
    const me = this.s + this.f;
    for (const o of this.obs) { const dz = me - o.s; if (o.done || dz < -9 ) continue; if (dz > 9) { o.done = true; continue }
      if (t - this.hurtAt > 1.3 && (o.kind==='needles' ? needleSweep(o,x0,z0,y0,t0,this) : touches(o, this.x, this.y, dz, this.ducking, t))) { this.hit(o); o.done = true } else if (dz > 8.5) { o.done = true; this.score += 10; this.emit('clear', { o }) } }
    for (const e of this.food) if (!e.got && this.y < 1.7 && Math.hypot(e.s - me, e.x - this.x) < 1) { e.got = true; this.score += 25; this.eaten++; this.emit('eat', { e }); if (this.layers && this.eaten % 5 === 0) { this.layers--; this.emit('heal') } }
    if (!this.dead && this.s >= this.to) { this.won = true; this.emit('win') }
  }
  hit(o) { this.hurtAt = this.t; this.layers++; this.emit('hit', { o }); if (this.layers >= this.lives) { this.dead = true; this.emit('dead', { o }) } }
}
