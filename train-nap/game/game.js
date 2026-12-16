// Don't Miss Your Stop: the rules, the eyelids and the HUD. The 3D world (world.js) only needs `dist`.
import { buildWorld, STATIONS, L } from './world.js?v=1';
import { Sfx, T, lang, initLang, clamp, lerp, damp, smooth } from '../../assets/papercraft/stage.js';

const $ = (s) => document.querySelector(s), root = document.documentElement, Q = new URLSearchParams(location.search), REEL = Q.has('reel');
const MOVE = 1.75, DWELL = 1.0, SQUEEZE = 0.42, EARLY = 0.86;       // seconds between stations, at the platform, as the doors close; share of the run-in that counts
const NAPS = [{ stops: 5, mood: 'morning', clock: '7:42' }, { stops: 5, mood: 'dusk', clock: '18:15' }, { stops: 6, mood: 'night', clock: '0:21' }];
const sfx = new Sfx(), G = { mode: 'title', t: 0, idx: 14, phase: 'dwell', pt: 0, nap: 0, target: 19, late: 0, loops: 0, false: 0, retry: 0, peek: 0, lid: 0, plays: 0, stopsSeen: 0, results: [] };
const ui = { lidT: $('#lid-t'), lidB: $('#lid-b'), zz: $('#zz'), ding: $('#ding'), pill: $('#pill'), pillT: $('#pill-t'), pillS: $('#pill-s'), toast: $('#toast'), card: $('#brief'), cardH: $('#brief-h'), cardP: $('#brief-p'), cardK: $('#brief-k'), wake: $('#wake'), title: $('#title'), start: $('#start'), end: $('#end'), bar: $('#bar'), ring: $('#ring'), naps: $('#naps'), sign: $('#sign') };
let W, bed = () => {}, mood = ['morning', 'morning', 1], best = null; try { best = JSON.parse(localStorage.getItem('tn-game-best')); } catch {}
const mod = (i) => ((i % 30) + 30) % 30, name = (i) => (lang.now === 'ja' ? STATIONS[mod(i)][1] : STATIONS[mod(i)][0]), both = (i) => STATIONS[mod(i)][1] + ' ' + STATIONS[mod(i)][0];
const setMood = (m) => { mood = [mood[1], m, 0]; };

// ---- loop map: 30 dots, your stop in orange; it fades with your eyes --------------------------------------------------------------
const NS = 'http://www.w3.org/2000/svg', dot = [];
const ringXY = (i) => { const a = -i / 30 * Math.PI * 2 - Math.PI / 3; return [50 + Math.cos(a) * 34, 50 + Math.sin(a) * 41]; };
for (let i = 0; i < 30; i++) { const c = document.createElementNS(NS, 'circle'), [x, y] = ringXY(i); c.setAttribute('cx', x); c.setAttribute('cy', y); c.setAttribute('r', 1.9); ui.ring.append(c); dot.push(c); }
const me = document.createElementNS(NS, 'circle'); me.setAttribute('r', 4.4); me.setAttribute('class', 'me'); ui.ring.append(me);

const toast = (html, kind = '') => { ui.toast.innerHTML = html; ui.toast.className = 'toast on ' + kind; G.toastT = 1.7; };
const show = (el, on) => { el.classList.toggle('on', on); el.inert = !on; };
const paintNaps = () => { ui.naps.innerHTML = NAPS.map((n, i) => `<i class="${G.results[i] || (i === G.nap && G.mode !== 'end' ? 'now' : '')}"></i>`).join(''); };

function begin() {
  sfx.unlock(); bed = sfx.bed(); Object.assign(G, { nap: 0, late: 0, loops: 0, false: 0, results: [], plays: G.plays + 1 });
  if (G.plays > 1) G.idx = Math.floor(Math.random() * 30);                          // the first ride goes to Shibuya; later ones start anywhere
  else G.idx = 14; G.phase = 'dwell'; G.pt = 0; W.dist = G.idx * L; W.sleep(); W.shiftTo = 0; show(ui.title, false); show(ui.end, false); root.classList.add('playing'); brief();
  if (!REEL) $('#stage').scrollIntoView({ block: 'start' });
}
function brief() {
  const n = NAPS[G.nap]; G.mode = 'brief'; G.t = 0; G.retry = 0; G.stopsSeen = 0; G.target = G.idx + n.stops; setMood(n.mood); paintNaps();
  ui.cardK.textContent = T(`Nap ${G.nap + 1} of 3 · ${n.clock}`, `うたた寝 ${G.nap + 1}/3 · ${n.clock}`); ui.cardH.textContent = both(G.target);
  ui.cardP.textContent = [T(`Wake up in ${n.stops} stops. Train Nap is counting for you.`, `${n.stops}駅先で起きる。Train Nap が数えてくれます。`), T(`${n.stops} stops. Heavy eyelids, so listen for the door chime.`, `${n.stops}駅先。まぶたが重い。ドアチャイムを聞いて。`), T(`${n.stops} stops on the last train. Phone is dead. Count the chimes.`, `終電で${n.stops}駅先。電池切れ。チャイムを数えて。`)][G.nap];
  show(ui.card, true); W.zoomTo = 1.12; sfx.flap(0.6, true);
}
function arrive() {
  G.phase = 'dwell'; G.pt = 0; if (G.mode !== 'ride') return; G.stopsSeen++;
  sfx.chime([988, 784], 0.2, { vel: 0.11, dur: 0.8 }); ui.ding.classList.remove('go'); void ui.ding.offsetWidth; ui.ding.classList.add('go');
}
function wake() {
  if (G.mode !== 'ride') return; sfx.unlock();
  const at = G.phase === 'dwell' ? G.idx : G.pt < SQUEEZE ? G.idx : G.pt / MOVE > EARLY ? G.idx + 1 : null, n = NAPS[G.nap];
  if (at === G.target) {
    const squeezed = G.phase === 'move' && G.idx === G.target, quick = !squeezed && (G.phase === 'move' || G.pt < 0.45), late = squeezed ? 3 : quick ? 0 : 1;
    G.late += late; G.results[G.nap] = G.retry ? 'loop' : quick ? 'gold' : 'ok'; G.mode = 'caught'; G.t = 0; G.phase = squeezed ? G.phase : 'dwell'; if (!squeezed) { G.idx = G.target; G.pt = 0; }
    W.wake(true); W.zoomTo = 1.22; sfx.chime([523, 659, 784, 1047], 0.09, { vel: 0.12 }); navigator.vibrate?.(40); paintNaps();
    toast(squeezed ? T('Through the closing doors!', 'ギリギリ、駆け降り！') : quick ? T('Perfect wake-up!', '完璧な目覚め！') : T('Made it!', 'セーフ！'), 'good');
  } else {
    G.false++; G.late += 2; G.peek = 1.25; W.wake(false); sfx.thunk(0.25); navigator.vibrate?.([20, 40, 20]);
    const left = G.target - (at ?? G.idx);
    toast(at == null ? T('Still between stations. +2 min', 'まだ駅の間。+2分') : T(`That's ${name(at)}. ${left} to go. +2 min`, `ここは${name(at)}。あと${left}駅。+2分`), 'bad');
  }
}
function missed() {
  G.mode = 'loop'; G.t = 0; G.loops++; G.late += 60; G.retry++; G.from = W.dist; G.to = (G.target + 28) * L; W.zoomTo = 0.9;
  toast(T(`You slept through ${name(G.target)}.<small>Once around the loop. +60 min</small>`, `${name(G.target)}、寝過ごした。<small>もう一周。+60分</small>`), 'bad big'); sfx.chime([392, 330, 262], 0.16, { vel: 0.12 });
}
const RANK = () => (G.loops === 0 && G.late <= 2 ? [T('Station master', '駅長クラス'), T('You could nap professionally.', '寝るプロです。')] : G.loops === 0 ? [T('Seasoned commuter', '通勤の達人'), T('One eye open, as it should be.', '片目を開けて寝るタイプ。')] : G.loops === 1 ? [T('One loop later', 'もう一周の人'), T('The seat was warm. We understand.', 'シートが暖かかったから、仕方ない。')] : [T('Yamanote resident', '山手線の住人'), T('Mail can be forwarded to seat 3.', '郵便は3番の席まで。')]);
const lateText = () => { const h = Math.floor(G.late / 60), m = G.late % 60; return h ? T(`${h}h ${String(m).padStart(2, '0')}m late`, `${h}時間${m}分の遅刻`) : T(`${m} min late`, `${m}分の遅刻`); };
function finish() {
  G.mode = 'end'; G.t = 0; root.classList.remove('playing'); const [r, p] = RANK(); $('#end-rank').textContent = r; $('#end-line').textContent = p;
  $('#end-late').textContent = G.late ? lateText() : T('Right on time', '定刻どおり'); $('#end-loops').textContent = T(`${G.loops} extra ${G.loops === 1 ? 'loop' : 'loops'} · ${G.false} false alarm${G.false === 1 ? '' : 's'}`, `余分な周回 ${G.loops} · 早とちり ${G.false}`);
  if (!best || G.late < best.late) { best = { late: G.late }; try { localStorage.setItem('tn-game-best', JSON.stringify(best)); } catch {} $('#end-best').textContent = T('Your best ride yet', '自己ベスト'); } else $('#end-best').textContent = T(`Best: ${best.late} min late`, `ベスト: ${best.late}分`);
  show(ui.end, true); paintNaps(); W.zoomTo = 1; if (!REEL) $('#again').focus({ preventScroll: true });
}

// ---- the clock: one step of the whole game --------------------------------------------------------------------------------------------
const ease = (u) => u * u * u * (u * (6 * u - 15) + 10);
function lidTarget(t) {
  if (G.mode === 'brief') return 0.06; if (G.mode === 'caught' || G.mode === 'end') return 0; if (G.mode === 'loop') return G.t < 0.5 ? 1 : 0.28; if (G.mode !== 'ride') return 0; if (G.peek > 0) return 0.05;
  const help = G.retry ? 0.3 : 0, s = 0.5 + 0.5 * Math.sin(t * 1.7);
  return clamp([0.2 + 0.42 * s * s, G.stopsSeen < 1 ? 0.4 : 0.58 + 0.42 * smooth(s * 1.5), G.stopsSeen < 1 ? 0.5 : 0.97 + 0.03 * s][G.nap] - help, 0, 1);
}
function step(t, dt) {
  G.t += dt; G.peek = Math.max(0, G.peek - dt); if (G.toastT > 0 && (G.toastT -= dt) <= 0) ui.toast.classList.remove('on');
  const go = G.mode === 'title' || G.mode === 'ride' || G.mode === 'end' || (G.mode === 'caught' && G.phase === 'move');
  if (go) {
    G.pt += dt;
    if (G.phase === 'dwell') { W.dist = G.idx * L; if (G.pt >= (G.mode === 'title' || G.mode === 'end' ? 2.4 : DWELL)) { G.phase = 'move'; G.pt = 0; } }
    else { const mt = G.mode === 'title' || G.mode === 'end' ? 4.4 : MOVE; if (G.mode === 'ride' && G.idx === G.target && G.pt > SQUEEZE) { missed(); return hud(t, dt); } if (G.pt >= mt) { G.idx++; W.dist = G.idx * L; arrive(); } else W.dist = (G.idx + ease(G.pt / mt)) * L; }
  }
  if (G.mode === 'brief' && G.t > 2.1) { show(ui.card, false); G.mode = 'ride'; G.phase = 'move'; G.pt = 0; W.sleep(); W.zoomTo = 1; sfx.flap(0.5, false); }
  if (G.mode === 'loop') { const D = 4.6, u = clamp(G.t / D); W.dist = lerp(G.from, G.to, ease(u)); const k = NAPS[G.nap].mood, cyc = ['morning', 'dusk', 'night', k], q = Math.min(2.999, u * 3); W.mood(cyc[Math.floor(q)], cyc[Math.floor(q) + 1], smooth(q % 1)); if (Math.floor(W.dist / L / 3) !== G.tk) { G.tk = Math.floor(W.dist / L / 3); sfx.note(620 + (G.tk % 4) * 60, { vel: 0.035, dur: 0.12 }); } if (u >= 1) { G.target += 30; G.idx = G.target - 2; G.mode = 'ride'; G.phase = 'dwell'; G.pt = 0; G.stopsSeen = 1; W.zoomTo = 1; mood = [k, k, 1]; toast(T(`Second chance: ${name(G.target)} in 2`, `もう一度: ${name(G.target)}まで2駅`)); } }
  else if (mood[2] < 1) { mood[2] = Math.min(1, mood[2] + dt / 1.6); W.mood(mood[0], mood[1], smooth(mood[2])); }
  if (G.mode === 'caught' && G.t > 1.9) { if (G.phase === 'move') G.idx = G.target + (G.pt > 0.1 ? 1 : 0); G.phase = 'dwell'; G.pt = 0; W.dist = G.idx * L; G.nap++; if (G.nap >= NAPS.length) finish(); else { W.sleep(); brief(); } }
  if (REEL) autoplay(); hud(t, dt);
}
let lastPill = '';
function hud(t, dt) {
  G.lid = damp(G.lid, lidTarget(t), G.peek > 0 || G.mode === 'caught' ? 16 : 5, dt); const l = G.lid; ui.lidT.style.transform = `translateY(${(-118 * (1 - l)).toFixed(2)}%)`; ui.lidB.style.transform = `translateY(${(118 * (1 - l)).toFixed(2)}%)`;
  ui.zz.style.opacity = G.mode === 'ride' ? clamp((l - 0.8) * 5) : 0; ui.ring.style.opacity = 1 - clamp(l * 1.15 - 0.15);
  const f = W.dist / L, a = Math.floor(f), [x0, y0] = ringXY(a), [x1, y1] = ringXY(a + 1), k = f - a; me.setAttribute('cx', x0 + (x1 - x0) * k); me.setAttribute('cy', y0 + (y1 - y0) * k);
  const left = G.target - G.idx, ride = G.mode === 'ride' || G.mode === 'brief' || G.mode === 'loop'; let p = ['', '', ''];
  if (ride && G.mode !== 'loop') p = G.nap === 0 || (G.nap === 1 && left <= 2) ? [name(G.target), left <= 0 ? T('Wake up now', '起きて！') : T(`${left} stop${left > 1 ? 's' : ''} away`, `あと${left}駅`), left <= 1 ? 'hot' : ''] : G.nap === 1 ? [name(G.target), T('Alert 2 stops before', '2駅前にお知らせ'), ''] : [name(G.target), T('Battery 0%', '電池 0%'), 'dead']; else if (G.mode === 'loop') p = [T(`Loop ${G.loops + 1}`, `${G.loops + 1}周目`), T('Zzz', 'すやすや'), ''];
  const key = p.join('|') + G.target; if (key !== lastPill) { lastPill = key; ui.pillT.textContent = p[0]; ui.pillS.textContent = p[1]; ui.pill.className = 'pill ' + (p[0] ? 'on ' : '') + p[2]; dot.forEach((d, i) => d.setAttribute('class', ride && i === mod(G.target) ? 'goal' : '')); if (p[2] === 'hot' && G.mode === 'ride') sfx.note(1318, { vel: 0.05, dur: 0.3 }); }
  ui.wake.disabled = G.mode !== 'ride'; bed(clamp(Math.abs(W.speed || 0) / 60) * 0.16 * (document.hidden ? 0 : 1), 180 + clamp((W.speed || 0) / 80) * 520);
  if (ui.sign.offsetParent) ui.sign.innerHTML = G.phase === 'dwell' || G.mode === 'title' ? `<b>${STATIONS[mod(G.idx)][1]}</b><span>JY${String(mod(G.idx) + 1).padStart(2, '0')} ${STATIONS[mod(G.idx)][0]}</span>` : '<b>· · ·</b><span></span>';
}
// ?reel: the game plays itself once for a screen recording: a clean first nap, a missed second one, a save on the last train
function autoplay() { if (G.mode === 'title' && G.t > 1.6) begin(); if (G.mode === 'ride' && G.idx === G.target && G.phase === 'dwell' && G.pt > 0.2 && !(G.nap === 1 && !G.retry)) { ui.wake.classList.add('press'); wake(); } if (G.mode !== 'caught' || G.t > 0.3) ui.wake.classList.remove('press'); }

// ---- wiring --------------------------------------------------------------------------------------------------------------------------------
initLang(); paintNaps(); if (REEL) { root.classList.add('reel'); window.__sfx = sfx; }
ui.start.addEventListener('click', begin); $('#again').addEventListener('click', begin);
ui.wake.addEventListener('pointerdown', (e) => { e.preventDefault(); wake(); }); ui.wake.addEventListener('click', (e) => { if (e.detail === 0) wake(); });
addEventListener('keydown', (e) => { if ((e.code === 'Space' || e.code === 'Enter') && G.mode === 'ride' && !e.repeat) { e.preventDefault(); wake(); } });
const mute = $('#mute'), paintMute = () => { mute.setAttribute('aria-pressed', String(!sfx.muted)); mute.textContent = sfx.muted ? T('Sound off', '音 オフ') : T('Sound on', '音 オン'); }; mute.addEventListener('click', () => { if (sfx.ctx) sfx.setMuted(!sfx.muted); else { sfx.muted = !sfx.muted; try { localStorage.setItem('paper-muted', sfx.muted ? '1' : '0'); } catch {} } paintMute(); }); paintMute(); addEventListener('paper:lang', () => { paintMute(); lastPill = ''; });
$('#share').addEventListener('click', async () => {
  const url = 'https://relsirc.github.io/train-nap/game/', text = T(`I napped on a paper Yamanote Line. ${G.late ? lateText() : 'Right on time'}, ${G.loops} extra ${G.loops === 1 ? 'loop' : 'loops'}. Can you wake up at your stop?`, `紙の山手線でうたた寝。${G.late ? lateText() : '定刻どおり'}、余分に${G.loops}周。あなたは起きられる？`);
  try { if (navigator.share) await navigator.share({ text, url }); else { await navigator.clipboard.writeText(text + ' ' + url); $('#share').textContent = T('Copied', 'コピーしました'); } } catch {}
});
const ready = () => { window.__ready = true; root.classList.add('gl-ready'); ui.bar.style.transform = 'scaleX(1)'; ui.start.disabled = false; ui.start.textContent = T('Start napping', 'うたた寝する'); addEventListener('paper:lang', () => { ui.start.textContent = T('Start napping', 'うたた寝する'); }); };
function flat() { let last = performance.now(), t = 0; W = { dist: G.idx * L, speed: 0, zoomTo: 1, wake() {}, sleep() {}, mood() {} }; root.classList.remove('gl'); root.classList.add('no-gl'); const loop = (n) => { const dt = clamp((n - last) / 1000, 0, 0.05); last = n; t += dt; step(t, dt); requestAnimationFrame(loop); }; requestAnimationFrame(loop); ready(); }
if (!root.classList.contains('gl')) flat();
else buildWorld($('#c'), (p) => { ui.bar.style.transform = `scaleX(${p})`; }).then((w) => { if (root.classList.contains('no-gl')) return; W = w; W.dist = G.idx * L; W.S.onStep(step); ready(); window.__game = G; }).catch((e) => { console.error(e); if (!W) flat(); });
window.__fail = () => { if (!W) flat(); };
