import './bend.js';
import * as THREE from 'three';
import { loadAssets } from './assets.js';
import { World } from './world.js';
import { Run, STAGES, SHOUT, LENGTH, OVERDRIVE, stageAt, HALF } from './logic.js';
const $ = id => document.getElementById(id), store = { get: k => { try { return localStorage.getItem('psp-' + k) } catch { return null } }, set: (k, v) => { try { localStorage.setItem('psp-' + k, v) } catch {} } };
const canvas = $('c'), song = $('song'); let world, A, run = new Run(), mode = 'menu', kind = 'full', round = 0,  last = 0, stage = -1, seen = {}, muted = false, slow = 0, deathAt = 0, wall = 0;
let ac; const sfx = (f0, f1, d, type = 'sine', v = .2, noise = 0) => { if (!ac || muted) return; const n = ac.currentTime, g = ac.createGain(); g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(.001, n + d); g.connect(ac.destination);
  if (noise) { const b = ac.createBuffer(1, ac.sampleRate * d, ac.sampleRate), x = b.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; const s = ac.createBufferSource(), l = ac.createBiquadFilter(); l.type = 'lowpass'; l.frequency.setValueAtTime(f0, n); l.frequency.exponentialRampToValueAtTime(f1, n + d); s.buffer = b; s.connect(l).connect(g); s.start() }
  else { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, n); o.frequency.exponentialRampToValueAtTime(f1, n + d); o.connect(g); o.start(); o.stop(n + d) } };
const buzz = p => { try { navigator.vibrate?.(p) } catch {} };
let bolted = false, shoutT; function shout(s, cls = '') { const e = $('shout'); const b = document.createElement('b'); b.textContent = b.dataset.t = s; e.replaceChildren(b); e.className = cls; void e.offsetWidth; e.classList.add('go'); clearTimeout(shoutT); shoutT = setTimeout(() => e.classList.remove('go'), 720) }
function show(id) { for (const e of ['menu', 'end', 'pause']) $(e).hidden = e !== id; $('hud').hidden = id === 'menu' || id === 'end'; $('pads').hidden = id !== null }
function hud() {
  if ($('score').textContent !== String(run.score)) $('score').textContent = run.score;
  const dots = $('layers'), state = run.lives + '/' + run.layers;
  if (dots.dataset.state !== state) {
    dots.dataset.state = state;
    dots.innerHTML = Array.from({ length: run.lives }, (_, i) => `<i class="${i < run.layers ? 'l' + (i + 1) : ''}"></i>`).join(''); } $('bar').style.width = 100 * (run.s - run.from) / (run.to - run.from) + '%' }
function play() { song.playbackRate = 1; song.muted = muted; song.play()?.catch(() => {}) }
function begin(k, from = 0) { kind = k; round = 0; seen = {}; ac ??= new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); k === 'full' ? start({ mode: 'full', from }) : rush() }
const SPOTS = [.03, .17, .31, .45, .59, .73, .8, .88]; let lastSpot = -1;
function rush() { let s; do s = Math.random() * SPOTS.length | 0; while (s === lastSpot); lastSpot = s; start({ mode: 'rush', from: SPOTS[s] * LENGTH, lives: 1, mul: 1 + round * .07, seed: Math.random() * 1e6 | 0 }); run.score = round; shout(round ? 'FASTER!' : 'SURVIVE!', 'big') }
function start(o) { document.body.classList.remove('film'); const keep = run.input; run = new Run(o); run.input = keep; bolted = false; stage = -1; slow = 0; mode = 'run'; world.clear(); show(null); $('hud').classList.toggle('rush', o.mode === 'rush'); song.preservesPitch = true; if (o.mode === 'full' || round === 0) try { song.currentTime = o.mode === 'full' ? 120 * o.from / LENGTH : 27 } catch {} play(); hud() }
function over(won) { mode = won ? 'won' : 'dead'; slow = 0; if (!won) song.pause(); const s = kind === 'rush' ? round : run.score, b = Math.max(+store.get('best-' + kind) || 0, s); store.set('best-' + kind, b);
  const q = kind === 'rush' ? 1 : Math.round(100 * Math.min(1, run.s / LENGTH)); $('end').classList.toggle('won', won); $('endTop').textContent = won ? 'You escaped' : 'Earth, circa 2066';
  $('endTitle').textContent = won ? 'Still 100% you' : 'You are a nugget'; $('endLine').textContent = won ? `${run.eaten} strawberries eaten. ${run.layers ? 'Some coating remains.' : 'Not a crumb on you.'}` : kind === 'rush' ? `Processed after ${round} ${round === 1 ? 'shift' : 'shifts'}.` : `${world.spec.name}, processed by the ${STAGES[stageAt(run.s)].name}. ${q}% of the way out.`;
  $('endScore').textContent = s; $('endBest').textContent = 'Best ' + b; $('stage').textContent = ''; const at = stageAt(run.s); $('cont').hidden = won || kind === 'rush' || !at; $('cont').textContent = 'Continue at ' + STAGES[at].name; $('cont').onclick = () => begin('full', at ? STAGES[at].at * LENGTH - 20 : 0); show('end'); $('again').focus({ preventScroll: true }) }
let film = null; function ending() { film = world.playEnding(); mode = 'ending'; show('none'); $('hud').hidden = $('pads').hidden = true; document.body.classList.add('film'); song.preservesPitch = true; song.playbackRate = 1; song.muted = muted; try { song.currentTime = film.song } catch {} song.play()?.catch(() => {}) }
function filmTick(dt) { let s = null; if (!song.paused && !song.seeking && !window.__manual) { s = song.currentTime; if (s >= film.loop[1]) { s -= film.loop[1] - film.loop[0]; song.currentTime = s; film.song = s } } else if (film.song >= film.loop[1]) film.song -= film.loop[1] - film.loop[0]; film.tick(dt, s); if (mode === 'ending' && film.t > film.panelAt) endFilm() }
function endFilm() {
  document.body.classList.remove('film');
  if (replay) return $('home').onclick();
  over(true)
}
const skipFilm = () => { if (mode !== 'ending') return; if (film.skip()) { try { song.currentTime = film.song } catch {} film.panelAt = film.t + 8 } else endFilm() };
function pause() { if (mode !== 'run') return; mode = 'paused'; song.pause(); show('pause'); $('hud').hidden = false } function resume() { if (mode !== 'paused') return; mode = 'run'; show(null); last = performance.now(); play() }
function events() { for (const e of run.events.splice(0)) { world.on(e, run); if (e.type === 'jump') sfx(220, 620, .2, 'triangle', .12); if (e.type === 'duck') sfx(420, 140, .16, 'triangle', .12); if (e.type === 'form' && e.r.f > 0 && e.r.f < 9) sfx(240, 90, .12, 'triangle', .07); if (e.type === 'eat') sfx(700, 1400, .12, 'sine', .14); if (e.type === 'heal') { sfx(500, 1500, .4, 'triangle', .16); shout('SCRAPED OFF!') }
    if (e.type === 'hit') { sfx(1800, 120, .45, '', .5, 1); sfx(150, 40, .4, 'sine', .5); buzz([60, 30, 90]); if (!run.dead) shout(['SLIMED!', 'BREADED!'][run.layers - 1]) } if (e.type === 'dead') { mode = 'dying'; deathAt = wall; shout('NUGGET!', 'big'); buzz([120, 50, 220]) }
    if (e.type === 'win') { if (kind === 'rush') { round++; rush(); return } ending() } } }
export function step(dt) { wall += dt; if (mode === 'run') { run.tick(dt); events(); // the game keeps its own clock; the song just plays
    if (mode === 'run') { const s = stageAt(run.s + 8); if (s !== stage) { stage = s; $('stage').textContent = STAGES[s].name } if (!bolted && kind === 'full' && run.s > OVERDRIVE * LENGTH) { bolted = true; shout('OVERDRIVE!', 'big'); sfx(90, 700, 1.1, 'sawtooth', .12); buzz([40, 40, 40, 40, 160]) }
      for (const o of run.obs) if (!o.said && (o.s - run.s) / run.speed < 1.25 && o.s > run.s) { o.said = true; const w = SHOUT[o.kind]; if (kind === 'rush' || (seen[o.kind] = (seen[o.kind] || 0) + 1) <= 1) shout(w + '!', w.length > 7 ? 'long' : '') } hud() } }
  else if (mode === 'dying') { const k = (wall - deathAt) / 1.1; slow = Math.max(0, 1 - k); song.preservesPitch = false; try { song.playbackRate = Math.max(.25, slow) } catch {} run.t += dt * slow; run.s += run.speed * dt * slow; run.hurtAt = run.t; if (k >= 1) over(false) }
  else if (world.ending?.on && (mode === 'ending' || mode === 'won')) filmTick(dt);
  else if (mode === 'menu' || mode === 'won') { run.t += dt; run.s += dt * 3; run.vx = run.vf = 0; if (mode === 'menu' && run.s > 50) run.s -= 0 } }
let sampleTime = 0, frames = 0, slowWindows = 0; function loop(now) { requestAnimationFrame(loop); if (window.__manual) return; const elapsed = last ? (now-last)/1000 : .016, dt = Math.min(.05, Math.max(0,elapsed)); last = now; if (document.hidden || mode === 'paused') return;
  // Keep the belt on time with bounded simulation steps on slower screens.
  let remaining = Math.min(.15, Math.max(0, elapsed));
  while (remaining > .025 && mode === 'run') { step(.02); remaining -= .02 }
  step(Math.min(.05, remaining)); world.draw(run, dt, now / 1000, mode); 
  if ((mode === 'run' || mode === 'menu') && world.quality && elapsed > 0 && elapsed < .5) {
    sampleTime += elapsed;
    frames++;
    if (sampleTime >= 1) {
      const target = [0, 30, 39, 48][world.quality];
      slowWindows = frames / sampleTime < target ? slowWindows + 1 : 0;
      if (slowWindows >= 2) { world.lower(); slowWindows = 0 }
      frames = sampleTime = 0;
    }
  }
}
const go = k => { if (mode !== 'run') return; k === 'jump' ? run.jump() : run.duck(true); events() };
// touch: drag anywhere to walk him around the belt, tap to jump. Keys: WASD or arrows, Space, Shift.
let p = null; const reach = () => [7.4 / Math.min(innerWidth, 560), 9.5 / Math.min(innerHeight * .5, 420)];
canvas.addEventListener('pointerdown', skipFilm); canvas.addEventListener('pointerdown', e => { if (p) return go('jump'); p = { id: e.pointerId, x: e.clientX, y: e.clientY, gx: run.x, gf: run.f, at: performance.now(), moved: false }; try { canvas.setPointerCapture(e.pointerId) } catch {} });
canvas.addEventListener('pointermove', e => { if (!p || e.pointerId !== p.id || mode !== 'run') return; const dx = e.clientX - p.x, dy = e.clientY - p.y; if (!p.moved && Math.hypot(dx, dy) < 9) return; p.moved = true; const [a, b] = reach(), x = p.gx + dx * a, f = p.gf - dy * b; run.aim(x, f); if (x !== run.tx) p.x = e.clientX - (run.tx - p.gx) / a; if (f !== run.tf) p.y = e.clientY + (run.tf - p.gf) / b });
const lift = e => { if (!p || e.pointerId !== p.id) return; if (!p.moved && e.type === 'pointerup' && performance.now() - p.at < 260) go('jump'); if (p.moved && mode === 'run') run.aim(run.x, run.f); p = null }; canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift);
$('jumpB').addEventListener('pointerdown', e => { e.preventDefault(); go('jump') }); $('duckB').addEventListener('pointerdown', e => { e.preventDefault(); $('duckB').setPointerCapture(e.pointerId); go('duck') }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) $('duckB').addEventListener(n, () => run.duck(false));
const down = new Set(), KEY = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd' }, steer = () => { const h = k => +down.has(k); run.input = { x: h('r') - h('l'), f: h('u') - h('d') } };
addEventListener('keydown', e => { const k = KEY[e.code]; if (k) { down.add(k); steer(); if (mode === 'run') e.preventDefault() } if (mode === 'run' && !e.repeat) { if (e.code === 'Space') { e.preventDefault(); go('jump') } if (/^Shift|^KeyC|^Control/.test(e.code)) go('duck') } if (mode === 'ending' && !e.repeat && /Space|Enter|Escape/.test(e.code)) { e.preventDefault(); return skipFilm() } if (e.key === 'Escape') mode === 'paused' ? resume() : pause() });
addEventListener('keyup', e => { const k = KEY[e.code]; if (k) { down.delete(k); steer(); if (!down.size) run.tx = run.tf = null } if (/^Shift|^KeyC|^Control/.test(e.code)) run.duck(false) }); addEventListener('blur', () => { down.clear(); steer(); run.duck(false) });
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); if (world?.ending?.on) song.pause() } else if (world?.ending?.on && (mode === 'ending' || mode === 'won')) song.play()?.catch(() => {}) }); addEventListener('resize', () => world?.resize());
$('full').onclick = () => begin('full'); $('rush').onclick = () => begin('rush'); $('again').onclick = () => begin(kind); $('home').onclick = () => { mode = 'menu'; song.pause(); run = new Run(); world.clear(); show('menu') }; $('resume').onclick = resume; $('pauseBtn').onclick = pause; $('quit').onclick = $('home').onclick;
$('mute').onclick = () => { muted = !muted; song.muted = muted; $('mute').textContent = muted ? 'Sound off' : 'Sound on' };
function pick(i) { const a = A.avatars[i]; world.setAvatar(a); store.set('gnome', a.id); [...$('gnomes').children].forEach((b, j) => b.setAttribute('aria-pressed', i === j)) }
(async () => { try {
  const renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' }); const fonts = document.fonts?.load('800 60px Oswald').catch(() => {});
  let pa = 0, ps = 0; const prog = () => $('load').style.width = 100 * (pa * .5 + ps * .5) + '%';
  const audio = (async () => { try { const r = await fetch('song.mp3'), rd = r.body.getReader(), ch = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; ch.push(value); n += value.length; ps = Math.min(1, n / 3126069); prog() } song.src = URL.createObjectURL(new Blob(ch, { type: 'audio/mpeg' })) } catch (e) { console.warn('no song', e); ps = 1 } })();
  A = await loadAssets(renderer, v => { pa = v; prog() }); await Promise.race([fonts, new Promise(r => setTimeout(r, 1500))]); world = new World(canvas, renderer, A);
  $('gnomes').innerHTML = ''; A.avatars.forEach((a, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = a.name; b.style.setProperty('--hat', a.hat); b.onclick = () => pick(i); $('gnomes').append(b) }); world.warm(); pick(Math.max(0, A.avatars.findIndex(a => a.id === store.get('gnome'))));
  requestAnimationFrame(loop); await audio; $('menu').classList.add('ready'); $('full').disabled = $('rush').disabled = false; window.__game = { step, world, begin, get run() { return run }, get mode() { return mode }, get t() { return run.t }, draw: (dt, tt) => world.draw(run, dt, tt, mode), pick };
} catch (e) { console.error(e); $('err').hidden = false } })();
if (new URLSearchParams(location.search).has('fps')) {
  const meter = document.createElement('output');
  meter.style.cssText = 'position:fixed;bottom:2px;left:2px;background:#000c;color:white;font:13px monospace;z-index:9999;pointer-events:none;padding:4px';
  document.body.append(meter);
  let start = performance.now(), count = 0;
  function measure(now) {
    count++;
    if (now-start >= 1500) {
      meter.textContent = Math.round(count*1000/(now-start))+' FPS | '+canvas.width+'x'+canvas.height+' | Q'+world?.quality;
      count = 0; start = now;
    }
    requestAnimationFrame(measure);
  }
  requestAnimationFrame(measure);
}

const replay = new URLSearchParams(location.search).has('movie');
if (replay) {
  $('rush').hidden = true;
  $('full').textContent = 'Play winning movie';
  document.querySelector('.foot p').textContent = 'Choose a gnome, then press R to play. The movie returns here after 22 seconds.';
  $('full').onclick = () => {
    if (mode !== 'menu') return;
    world.clear();
    last = performance.now();
    ending();
  };
  addEventListener('keydown', e => {
    if (e.code === 'KeyR' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) $('full').click();
  });
}
