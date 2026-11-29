// PIECES — test level. Original code + code-drawn pixel art. ET / Bryan personal. Local only.
'use strict';
const W = 400, H = 224, GROUND = 150, DEPTH = 62, ACTOR = 1.5; // ACTOR = sprite scale (Saturn-ish ~65px fighters)
const cv = document.getElementById('game');
let ctx = cv.getContext('2d');
ctx.imageSmoothingEnabled = false;

// ---------- tiny 3x5 pixel font (original) ----------
const FONT_SRC = {
A:'.#. #.# ### #.# #.#',B:'##. #.# ##. #.# ##.',C:'.## #.. #.. #.. .##',D:'##. #.# #.# #.# ##.',
E:'### #.. ##. #.. ###',F:'### #.. ##. #.. #..',G:'.## #.. #.# #.# .##',H:'#.# #.# ### #.# #.#',
I:'### .#. .#. .#. ###',J:'..# ..# ..# #.# .#.',K:'#.# #.# ##. #.# #.#',L:'#.. #.. #.. #.. ###',
M:'#.# ### ### #.# #.#',N:'##. #.# #.# #.# #.#',O:'.#. #.# #.# #.# .#.',P:'##. #.# ##. #.. #..',
Q:'.#. #.# #.# ##. .##',R:'##. #.# ##. #.# #.#',S:'.## #.. .#. ..# ##.',T:'### .#. .#. .#. .#.',
U:'#.# #.# #.# #.# ###',V:'#.# #.# #.# #.# .#.',W:'#.# #.# ### ### #.#',X:'#.# #.# .#. #.# #.#',
Y:'#.# #.# .#. .#. .#.',Z:'### ..# .#. #.. ###','0':'### #.# #.# #.# ###','1':'.#. ##. .#. .#. ###',
'2':'##. ..# .#. #.. ###','3':'##. ..# .#. ..# ##.','4':'#.# #.# ### ..# ..#','5':'### #.. ##. ..# ##.',
'6':'.## #.. ### #.# ###','7':'### ..# .#. .#. .#.','8':'### #.# ### #.# ###','9':'### #.# ### ..# ##.',
' ':'... ... ... ... ...','.':'... ... ... ... .#.',',':'... ... ... .#. #..','!':'.#. .#. .#. ... .#.',
'?':'##. ..# .#. ... .#.','-':'... ... ### ... ...','+':'... .#. ### .#. ...','/':'..# ..# .#. #.. #..',
':':'... .#. ... .#. ...','>':'#.. .#. ..# .#. #..','<':'..# .#. #.. .#. ..#','(':'.#. #.. #.. #.. .#.',
')':'.#. ..# ..# ..# .#.',"'":'.#. .#. ... ... ...','%':'#.# ..# .#. #.. #.#','=':'... ### ... ### ...',
'^':'.#. #.# ... ... ...','*':'... #.# .#. #.# ...' };
const G = {}; for (const k in FONT_SRC) G[k] = FONT_SRC[k].replace(/ /g, '');
let X = ctx; // current draw target for text()
function text(str, x, y, s = 1, col = '#fff', align = 'left', shadow = '#000') {
  str = String(str).toUpperCase();
  const w = str.length * 4 * s - s;
  if (align === 'center') x -= Math.floor(w / 2); else if (align === 'right') x -= w;
  x = Math.round(x); y = Math.round(y);
  for (let pass = shadow ? 0 : 1; pass < 2; pass++) {
    X.fillStyle = pass === 0 ? shadow : col;
    const o = pass === 0 ? s : 0;
    for (let i = 0; i < str.length; i++) {
      const g = G[str[i]] || G['?'];
      for (let p = 0; p < 15; p++) if (g[p] === '#') X.fillRect(x + i * 4 * s + (p % 3) * s + o, y + ((p / 3) | 0) * s + o, s, s);
    }
  }
  return w;
}
function ctxSwap(g, fn) { const keep = X; X = g; try { fn(); } finally { X = keep; } }

// ---------- audio: SFX + music (all original, synthesized live with WebAudio) ----------
let ac = null, muted = false, sfxBus = null, musicBus = null, noiseBuf = null;
const MUSIC_VOL = 0.3; // music bus level; SFX bus is 1.3 so hits stay on top
function audioInit() { // only ever called from a user gesture (iOS rule)
  if (!ac) {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    sfxBus = ac.createGain(); sfxBus.gain.value = 1.3; sfxBus.connect(ac.destination);
    musicBus = ac.createGain(); musicBus.gain.value = MUSIC_VOL; musicBus.connect(ac.destination); // music sits under SFX
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ac.state === 'suspended' && !document.hidden) ac.resume();
  if (!Music.playing && !muted) Music.play(Music.wanted);
}
function snd(f = 440, d = 0.06, type = 'square', v = 0.05, slide = 0) {
  if (muted || !ac || !f) return; try {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f;
    if (slide) o.frequency.linearRampToValueAtTime(f + slide, ac.currentTime + d);
    g.gain.value = v; g.gain.linearRampToValueAtTime(0, ac.currentTime + d);
    o.connect(g); g.connect(sfxBus); o.start(); o.stop(ac.currentTime + d);
  } catch (e) {}
}
function setMuted(m) { muted = m; if (ac) { musicBus.gain.setTargetAtTime(m ? 0 : MUSIC_VOL, ac.currentTime, 0.05); if (!m && !Music.playing) Music.play(Music.wanted); } const b = document.getElementById('bM'); if (b) b.textContent = m ? 'SOUND OFF' : 'SOUND ON'; }

// ---- music tracks are pure data; a later stage just adds a TRACKS entry and calls Music.play('name') ----
const mtof = n => 440 * Math.pow(2, (n - 69) / 12);
const TRACKS = {
  // Stage 1 "Last Block on Main St." — D minor, 90s brawler drive + spacey pad/arp with echo
  downtown: {
    bpm: 122,
    chords: [[38,[62,65,69]],[34,[58,62,65]],[36,[60,64,67]],[33,[57,60,64]], [38,[62,65,69]],[34,[58,62,65]],[36,[60,64,67]],[33,[57,61,64]]],
    // lead: per bar, [step, midi, lengthInSteps]
    lead: [
      [[0,74,4],[4,77,2],[6,81,2],[8,79,4],[12,77,2],[14,76,2]],
      [[0,74,6],[6,72,2],[8,74,8]],
      [[0,76,4],[4,79,2],[6,84,2],[8,81,4],[12,79,4]],
      [[0,81,8],[8,76,4],[12,77,2],[14,79,2]],
      [[0,81,2],[2,86,6],[8,84,2],[10,81,6]],
      [[0,77,4],[4,81,4],[8,82,8]],
      [[0,79,4],[4,76,4],[8,84,4],[12,86,4]],
      [[0,85,8],[8,81,8]],
    ],
    drums: { kick: 'x.....x.x.....x.', snare: '....x.......x..x', hat: 'x.x.x.x.x.x.x.x.', open: '..............x.' },
    leadVoice: { type: 'fm', ratio: 2, index: 1.6, vol: 0.05, echo: 0.35 },
    arp: { vol: 0.016, oct: 12 }, pad: { vol: 0.018, cutoff: 1400 }, bass: { vol: 0.07 },
  },
  // underground: { ... }  <- future reptile-tunnel stage drops in here
};
const Music = {
  wanted: 'downtown', playing: false, track: null, step: 0, nextT: 0, timer: null, delay: null,
  play(name) {
    if (!ac || muted) { this.wanted = name; return; }
    this.stop(); this.wanted = name; this.track = TRACKS[name]; if (!this.track) return;
    if (!this.delay) { // spacey echo send
      this.delay = ac.createDelay(1); const fb = ac.createGain(), lp = ac.createBiquadFilter(), wet = ac.createGain();
      lp.type = 'lowpass'; lp.frequency.value = 2200; fb.gain.value = 0.38; wet.gain.value = 0.6;
      this.delay.connect(lp); lp.connect(fb); fb.connect(this.delay); lp.connect(wet); wet.connect(musicBus);
    }
    this.delay.delayTime.value = (60 / this.track.bpm) * 0.75; // dotted-8th echo
    this.step = 0; this.nextT = ac.currentTime + 0.08; this.playing = true;
    this.timer = setInterval(() => this.tick(), 25); // lookahead scheduler: light on phones
  },
  stop() { if (this.timer) clearInterval(this.timer); this.timer = null; this.playing = false; },
  tick() {
    if (!ac || ac.state !== 'running') return;
    const T = this.track, sd = 60 / T.bpm / 4;
    while (this.nextT < ac.currentTime + 0.12) { this.playStep(this.step, this.nextT, sd); this.step = (this.step + 1) % (T.chords.length * 16); this.nextT += sd; }
  },
  playStep(i, t, sd) {
    const T = this.track, bar = (i / 16) | 0, st = i % 16, [root, ch] = T.chords[bar];
    const D = T.drums;
    if (D.kick[st] === 'x') this.kick(t);
    if (D.snare[st] === 'x' && !(st === 15 && bar % 2 === 0)) this.noise(t, 0.12, 1800, 'bandpass', 0.09);
    if (D.hat[st] === 'x') this.noise(t, 0.03, 8000, 'highpass', 0.025);
    if (D.open[st] === 'x' && bar >= 4) this.noise(t, 0.16, 7000, 'highpass', 0.025);
    if (st % 2 === 0) this.tone(t, mtof(root + (st % 8 === 6 ? 12 : 0)), sd * 1.6, 'square', T.bass.vol, 500); // driving bass 8ths
    this.tone(t, mtof(ch[st % 3] + T.arp.oct + (st % 6 >= 3 ? 12 : 0)), sd * 0.9, 'triangle', T.arp.vol, 4000, true); // sparkle arp -> echo
    if (st === 0) for (const n of ch) { this.pad(t, mtof(n), sd * 16, T.pad); }
    for (const [s0, n, len] of T.lead[bar]) if (s0 === st) this.fm(t, mtof(n), sd * len, T.leadVoice);
  },
  out(g, echo) { g.connect(musicBus); if (echo && this.delay) { const s = ac.createGain(); s.gain.value = echo; g.connect(s); s.connect(this.delay); } },
  tone(t, f, d, type, v, cut, echo) {
    const o = ac.createOscillator(), g = ac.createGain(), lp = ac.createBiquadFilter();
    o.type = type; o.frequency.value = f; lp.type = 'lowpass'; lp.frequency.value = cut;
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0005, t + d);
    o.connect(lp); lp.connect(g); this.out(g, echo ? 0.5 : 0); o.start(t); o.stop(t + d + 0.02);
  },
  fm(t, f, d, V) { // 2-op FM lead: Saturn/Genesis-ish chunk
    const c = ac.createOscillator(), m = ac.createOscillator(), mg = ac.createGain(), g = ac.createGain();
    c.type = 'sine'; m.type = 'sine'; c.frequency.value = f; m.frequency.value = f * V.ratio;
    mg.gain.setValueAtTime(f * V.index, t); mg.gain.exponentialRampToValueAtTime(f * 0.2, t + d);
    m.connect(mg); mg.connect(c.frequency);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(V.vol, t + 0.01); g.gain.setValueAtTime(V.vol * 0.8, t + d * 0.6); g.gain.exponentialRampToValueAtTime(0.0005, t + d);
    // gentle vibrato for "space"
    const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = 5.5; lg.gain.value = f * 0.006; lfo.connect(lg); lg.connect(c.frequency);
    c.connect(g); this.out(g, V.echo); [c, m, lfo].forEach(o => { o.start(t); o.stop(t + d + 0.03); });
  },
  pad(t, f, d, P) {
    const g = ac.createGain(), lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = P.cutoff;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(P.vol, t + 0.5); g.gain.setValueAtTime(P.vol, t + d - 0.3); g.gain.linearRampToValueAtTime(0, t + d);
    for (const det of [-7, 7]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det; o.connect(lp); o.start(t); o.stop(t + d + 0.05); }
    lp.connect(g); this.out(g, 0.3);
  },
  kick(t) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.12);
    g.gain.setValueAtTime(0.16, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18); o.connect(g); g.connect(musicBus); o.start(t); o.stop(t + 0.2); },
  noise(t, d, f, type, v) { const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseBuf; fl.type = type; fl.frequency.value = f;
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d); s.connect(fl); fl.connect(g); g.connect(musicBus); s.start(t); s.stop(t + d + 0.02); },
};
document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) ac.suspend(); else ac.resume(); }); // pause when tab hidden
['pointerdown', 'pointerup', 'keydown', 'touchend'].forEach(ev => addEventListener(ev, audioInit, { capture: true }));

// ---------- ZOOM LOCK (iOS ignores user-scalable=no; these stop pinch, double-tap and gesture zoom) ----------
(function zoomLock() {
  const stop = e => { if (e.cancelable) e.preventDefault(); };
  const opt = { passive: false, capture: true };
  ['gesturestart', 'gesturechange', 'gestureend'].forEach(ev => document.addEventListener(ev, stop, opt)); // iOS Safari pinch gestures
  document.addEventListener('touchmove', stop, opt);                       // no scroll/pinch moves anywhere (the game never scrolls)
  document.addEventListener('touchstart', e => { if (e.touches.length > 1) stop(e); }, opt); // 2+ finger start = pinch
  let lastEnd = 0;
  document.addEventListener('touchend', e => { const now = e.timeStamp || performance.now(); if (now - lastEnd < 350) stop(e); lastEnd = now; stop(e); }, opt); // kills double-tap-to-zoom (and the 300ms synthetic click; we only use pointer events)
  document.addEventListener('dblclick', stop, opt);
  document.addEventListener('wheel', e => { if (e.ctrlKey) stop(e); }, opt);   // trackpad pinch on desktop
  addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && ['+', '-', '=', '0'].includes(e.key)) e.preventDefault(); });
  // if a zoom ever slips through, snap it back by re-applying the viewport meta
  const meta = document.querySelector('meta[name=viewport]'), base = meta && meta.content;
  if (window.visualViewport && meta) visualViewport.addEventListener('resize', () => {
    if (visualViewport.scale > 1.01) { meta.content = base + ',minimum-scale=1'; setTimeout(() => { meta.content = base; }, 60); }
  });
})();

// ---------- input ----------
const held = {}, prev = {};
const KEYMAP = { ArrowLeft:'l', a:'l', A:'l', ArrowRight:'r', d:'r', D:'r', ArrowUp:'u', w:'u', W:'u', ArrowDown:'dn', s:'dn', S:'dn',
  j:'atk', J:'atk', z:'atk', Z:'atk', k:'jmp', K:'jmp', x:'jmp', X:'jmp', l:'spc', L:'spc', c:'spc', C:'spc', Escape:'pause', Enter:'ok', ' ':'ok', m:'mute', M:'mute' };
const latch = {};
addEventListener('keydown', e => { const k = KEYMAP[e.key]; if (k) { if (!e.repeat) latch[k] = true; held[k] = true; e.preventDefault(); } });
addEventListener('keyup', e => { const k = KEYMAP[e.key]; if (k) { held[k] = false; e.preventDefault(); } });
addEventListener('blur', () => { for (const k in held) held[k] = false; });
const touchHeld = {};
const isHeld = k => !!(held[k] || touchHeld[k] || latch[k] || touchLatch[k]);
const touchLatch = {};
const cur = {};
const pressed = k => cur[k] && !prev[k];

// touch UI
const touchEl = document.getElementById('touch');
const TOUCH = matchMedia('(pointer:coarse)').matches || /[?&]touch=1/.test(location.search);
if (TOUCH) touchEl.classList.add('on');
const dpad = document.getElementById('dpad');
const dpadPtrs = new Map();
function dpadDir(e) {
  const r = dpad.getBoundingClientRect();
  const dx = (e.clientX - r.left) / r.width - 0.5, dy = (e.clientY - r.top) / r.height - 0.5;
  const dir = { l: false, r: false, u: false, dn: false };
  if (Math.hypot(dx, dy) < 0.12) return dir; // centre dead zone
  const a = Math.atan2(dy, dx), sec = Math.round(a / (Math.PI / 4)); // 8 discrete directions
  const m = { 0:['r'], 1:['r','dn'], 2:['dn'], 3:['l','dn'], 4:['l'], '-4':['l'], '-3':['l','u'], '-2':['u'], '-1':['r','u'] }[sec] || [];
  for (const k of m) dir[k] = true; return dir;
}
function applyDpad() {
  const agg = { l: false, r: false, u: false, dn: false };
  for (const d of dpadPtrs.values()) for (const k in d) agg[k] = agg[k] || d[k];
  for (const k in agg) { if (agg[k] && !touchHeld[k]) touchLatch[k] = true; touchHeld[k] = agg[k]; }
  dpad.querySelector('.lf').classList.toggle('on', agg.l); dpad.querySelector('.rt').classList.toggle('on', agg.r);
  dpad.querySelector('.up').classList.toggle('on', agg.u); dpad.querySelector('.dn').classList.toggle('on', agg.dn);
}
dpad.addEventListener('pointerdown', e => { try { dpad.setPointerCapture(e.pointerId); } catch (_) {} dpadPtrs.set(e.pointerId, dpadDir(e)); applyDpad(); e.preventDefault(); });
dpad.addEventListener('pointermove', e => { if (dpadPtrs.has(e.pointerId)) { dpadPtrs.set(e.pointerId, dpadDir(e)); applyDpad(); } });
const dEnd = e => { dpadPtrs.delete(e.pointerId); applyDpad(); };
dpad.addEventListener('pointerup', dEnd); dpad.addEventListener('pointercancel', dEnd);
document.getElementById('bM').addEventListener('pointerdown', e => { e.preventDefault(); audioInit(); setMuted(!muted); });
for (const [id, k] of [['bA','atk'],['bB','jmp'],['bS','spc'],['bP','pause']]) {
  const b = document.getElementById(id);
  b.addEventListener('pointerdown', e => { touchHeld[k] = true; touchLatch[k] = true; b.classList.add('on'); try { b.setPointerCapture(e.pointerId); } catch (_) {} e.preventDefault(); });
  const up = () => { touchHeld[k] = false; b.classList.remove('on'); };
  b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
}
let tap = null; // canvas tap in internal coords (menus)
cv.addEventListener('pointerdown', e => {
  const r = cv.getBoundingClientRect();
  tap = { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
  e.preventDefault();
});
const inBox = (t, x, y, w, h) => t && t.x >= x && t.x <= x + w && t.y >= y && t.y <= y + h;

function resize() {
  const vw = document.documentElement.clientWidth, vh = document.documentElement.clientHeight, portrait = vh > vw; // layout viewport, not pinch-zoom
  const availH = TOUCH && portrait ? Math.max(vh - 320, vh * 0.4) : vh;
  let s = Math.min(vw / W, availH / H); if (s >= 2) s = Math.floor(s * 2) / 2;
  const cw = Math.floor(W * s), ch = Math.floor(H * s);
  cv.style.width = cw + 'px'; cv.style.height = ch + 'px';
  cv.style.left = Math.floor((vw - cw) / 2) + 'px';
  // portrait touch: centre the game in the space above the controls (~300px tall)
  cv.style.top = (TOUCH && portrait ? Math.max(8, Math.floor((vh - 300 - ch) / 2)) : Math.floor((vh - ch) / 2)) + 'px';
}
addEventListener('resize', resize); resize();

// ---------- data tables ----------
const DIFF = {
  easy:   { name:'EASY',   col:'#6f6', hp:0.7,  dmg:0.5, cd:1.6, spd:0.8,  maxAtk:1, breather:0.6,  extra:0, life:900 },
  normal: { name:'NORMAL', col:'#fd4', hp:1.0,  dmg:1.0, cd:1.0, spd:1.0,  maxAtk:2, breather:0.35, extra:0, life:600 },
  hard:   { name:'HARD',   col:'#f55', hp:1.35, dmg:1.5, cd:0.65,spd:1.2,  maxAtk:3, breather:0.15, extra:1, life:360 },
};
const ENEMY = {
  grunt:   { hp:30,  dmg:8,  spd:0.75, reach:20, wind:18, cd:80,  pieces:3,  score:100, scale:1 },
  spitter: { hp:24,  dmg:7,  spd:0.65, reach:0,  wind:26, cd:120, pieces:4,  score:150, scale:1 },
  brute:   { hp:200, dmg:16, spd:0.45, reach:36, wind:40, cd:110, pieces:14, score:1000, scale:1.35, armor:true },
};
const FIGHTERS = [
  { id:'human', name:'EARTHLING', sub:'HUMAN', spd:1.3, jump:4.4, grav:0.26, hp:100, pow:3, rng:2, sp:'BOOMBOX BLAST', col:'#e33',
    combo:[{dmg:6,reach:22,dur:13},{dmg:7,reach:22,dur:13},{dmg:11,reach:26,dur:22,fin:true}] },
  { id:'andro', name:'ANDROMEDAN', sub:'STAFF SAGE', spd:1.0, jump:4.0, grav:0.26, hp:115, pow:4, rng:4, sp:'BLUE WAVE', col:'#4af',
    combo:[{dmg:8,reach:36,dur:17},{dmg:9,reach:38,dur:17},{dmg:13,reach:40,dur:26,fin:true}] },
  { id:'arctu', name:'ARCTURIAN', sub:'PSYCHIC', spd:1.45, jump:4.6, grav:0.19, hp:85, pow:2, rng:1, sp:'MIND RING', col:'#b7f',
    combo:[{dmg:4,reach:18,dur:9},{dmg:4,reach:18,dur:9},{dmg:5,reach:18,dur:9},{dmg:9,reach:22,dur:18,fin:true}] },
  { id:'nordic', name:'NORDIC ET', sub:'BLADE ACE', spd:1.55, jump:4.5, grav:0.26, hp:95, pow:3, rng:3, sp:'LIGHT DASH', col:'#7fe',
    combo:[{dmg:6,reach:28,dur:12},{dmg:7,reach:28,dur:12},{dmg:10,reach:30,dur:22,fin:true,launch:true}] },
];

// ---------- sprite builder (two-pass outline) ----------
let PARTS = [];
const P = (x, y, w, h, c) => PARTS.push([x, y, w, h, c]);
function flush(sx, sy, face, scale = 1, flash = false, alpha = 1) {
  ctx.save(); ctx.globalAlpha = alpha; ctx.translate(sx, sy); ctx.scale(face * scale, scale);
  ctx.fillStyle = '#120a1c';
  for (const p of PARTS) ctx.fillRect(p[0] - 1, p[1] - 1, p[2] + 2, p[3] + 2);
  for (const p of PARTS) { ctx.fillStyle = flash ? '#fff' : p[4]; ctx.fillRect(p[0], p[1], p[2], p[3]); }
  ctx.restore(); PARTS = [];
}
// pose helper: returns leg swing, bob, arm extension from entity state
function pose(e) {
  const walk = (e.st === 'walk') ? Math.sin(e.anim * 0.35) : 0;
  const bob = e.st === 'idle' ? (Math.sin(e.anim * 0.08) > 0 ? 0 : 1) : (e.st === 'walk' ? (Math.abs(walk) > 0.7 ? 1 : 0) : 0);
  let arm = 0; // 0 rest, 1 extended
  if (e.st === 'atk' || e.st === 'airatk' || e.st === 'eatk') arm = 1;
  return { sw: Math.round(walk * 3), bob, arm, air: e.z > 0.5, hurt: e.st === 'hurt' || e.st === 'stun', wind: e.st === 'wind', spc: e.st === 'spc' };
}
function legs(o, k, colL, colS, legH, gap, w = 3) {
  if (k.air) { P(-gap - w + 1, -legH + 2, w, legH - 4, colL); P(gap, -legH + 1, w, legH - 5, colL); P(-gap - w, -4, w + 2, 2, colS); P(gap + 1, -5, w + 2, 2, colS); return; }
  P(-gap - w - k.sw, -legH, w, legH - 2, colL); P(gap + k.sw, -legH, w, legH - 2, colL);
  P(-gap - w - k.sw - 1, -2, w + 2, 2, colS); P(gap + k.sw, -2, w + 3, 2, colS);
}
// ---- NORDIC ET: hand-placed original pixel map (upper body) + posed limbs. Adult woman, hourglass, long platinum hair. ----
// origin: x = col - 13, y = row - 50 (feet at y=0). Facing right.
const NORDIC_PAL = { H:'#fff6d0', h:'#e6d48e', k:'#b89c58', S:'#f6d2b6', s:'#dca688', E:'#2f7ae8', e:'#ffffff', L:'#5a3828', R:'#d8486a',
  W:'#eef3fb', M:'#bcc6d8', D:'#7d88a4', T:'#3cd0bc', t:'#21957f', G:'#ffe27a' };
const NORDIC_MAP = [
  '..........hHHHH.....',  // -50
  '........hHHHHHHH....',
  '.......hHHHHHHHHH...',
  '......hHHHHHHHHHHH..',
  '......hHHHHHHHHHHHh.',
  '.....hHHHHHHHHSHHHH.',  // -45 bangs
  '.....hHHHHHHSSSSSHh.',
  '.....hHHHHHSSLLSSSL.',  //      brows
  '.....hHHHHHSeEESSES.',  //      eyes (white + blue, far eye)
  '....hhHHHHHSSESSSSS.',
  '....hHHHHHHsSSSSSSSS',  // -40  nose tip
  '....hHHHHHHHsSSSRRS.',  //      lips
  '....hHHHHHHHhsSSSS..',
  '...hHHHHHHHhh.sSS...',  //      neck
  '...hHHHHHHDTTsSSTTD.',  // -36  open teal collar (V neckline)
  '...hHHHHHDMWTsSSTWMD',
  '...hHHHHhDWWWTSSTWWD',
  '..hHHHHHhDWWWWTTWWWD',
  '..hHHHHHhDMWWWWWWWMD',  // -32  bust, contoured by darker sides
  '..hHHHHHhDMWWWWWWWMD',
  '..hHHHHHhDMMWWWWWMMD',
  '..hHHHHH..DMMWWWMMD.',  //      under-bust
  '..hHHHHk...DTWWWTD..',  //      waist cinches in (teal side seams)
  '..hHHHk....DTWWTD...',
  '...hHHk....DTWWTD...',  // -26  narrowest
  '...hHk....DTWWWWTD..',
  '....hk...tTTTGTTTTt.',  // -24  belt + buckle
  '.........DTWWWWWWTD.',  //      hips flare
  '........DTWWWWWWWWTD',
  '........DTWWWWWWWWTD',  // -21
];
const NORDIC_RUNS = (() => { const out = []; NORDIC_MAP.forEach((row, r) => { let c = 0; while (c < row.length) { const ch = row[c]; if (ch === '.') { c++; continue; } let e = c; while (row[e + 1] === ch) e++; out.push([c - 13, r - 50, e - c + 1, ch]); c = e + 1; } }); return out; })();
function drawNordic(e, k) {
  const C = NORDIC_PAL; const b = k.bob; const lean = k.hurt ? -2 : (k.arm ? 1 : 0);
  const sway = Math.round(Math.sin(e.anim * 0.12) * 1); // hair + hip sway
  const hairLift = k.air ? -2 : 0;
  // back arm (mostly hidden behind body/hair)
  if (k.arm) { P(-4 + lean, -35 + b, 3, 7, C.D); P(-5 + lean, -29 + b, 3, 3, C.s); }
  else P(-5 + lean, -35 + b, 3, 9, C.D), P(-5 + lean, -26 + b, 3, 3, C.s);
  // legs: long, thighs full at the hip tapering to the knee, teal boots; close "model" stance
  const leg = (x, swing, front) => {
    const lc = front ? C.W : C.M, sh = front ? C.M : C.D;
    if (k.air) { const kx = front ? 3 : -2; P(x + kx, -21 + b, 5, 7, lc); P(x + kx + (front ? 2 : 0), -14 + b, 4, 6, lc); P(x + kx + (front ? 2 : 0), -8 + b, 4, 5, C.T); return; }
    const sw = front ? swing : -swing;
    P(x + Math.round(sw / 3), -21 + b, 5, 7, lc); P(x + Math.round(sw / 3) + (front ? 4 : 0), -20 + b, 1, 6, sh); // thigh + outer shade
    P(x + Math.round(sw / 2) + 1, -14 + b, 4, 5, lc);                                                          // knee/calf
    P(x + sw + 1, -9, 4, 7, C.T); P(x + sw + 1, -9, 4, 1, '#9ff');                                             // boot shaft
    P(x + sw + (front ? 1 : 0), -2, 5, 2, '#f4f8ff');                                                          // boot foot
  };
  leg(-4, k.sw, false); leg(0, k.sw, true);
  // upper body pixel map
  for (const [x, y, w, ch] of NORDIC_RUNS) {
    let c = C[ch]; if (k.hurt && (ch === 'E' || ch === 'e')) c = C.L; // eyes shut when hit
    const hairCol = ch === 'H' || ch === 'h' || ch === 'k';
    const dx = lean + (hairCol && x < -6 ? -sway + (k.arm ? -1 : 0) : 0) + (y > -27 && !hairCol ? sway * 0 : 0);
    P(x + dx, y + b + (hairCol && x < -6 ? hairLift : 0), w, 1, c);
  }
  // front arm + light blade
  if (k.arm) {
    P(4 + lean, -34 + b, 7, 3, C.W); P(10 + lean, -34 + b, 3, 3, C.S);           // arm out
    P(12 + lean, -36 + b, 2, 6, C.D);                                              // hilt
    P(14 + lean, -35 + b, 20, 2, '#bff'); P(14 + lean, -35 + b, 20, 1, '#fff');  // blade
    if (e.combo === 2 || e.st === 'airatk') { P(16 + lean, -42 + b, 14, 1, '#7ff'); P(18 + lean, -28 + b, 12, 1, '#7ff'); } // slash arcs on finisher/kick
  } else if (k.spc) {
    P(4, -40 + b, 3, 8, C.W); P(4, -43 + b, 3, 3, C.S); P(5, -62 + b, 2, 19, '#fff'); P(4, -62 + b, 4, 1, '#7ff'); // blade raised overhead
  } else if (k.air) {
    P(5 + lean, -36 + b, 6, 3, C.W); P(10 + lean, -38 + b, 3, 3, C.S); P(12 + lean, -46 + b, 2, 10, '#bff'); // blade up while airborne
  } else {
    // hand on hip: elbow out leaves a gap that shows the waist curve
    P(6 + lean, -35 + b, 3, 4, C.W); P(8 + lean, -32 + b, 3, 4, C.W); P(7 + lean, -28 + b, 3, 2, C.W); P(5 + lean, -27 + b, 3, 3, C.S);
    P(5 + lean, -24 + b, 1, 15, '#bff'); P(4 + lean, -25 + b, 3, 2, C.D);       // blade hanging from the hip hand
  }
}
function drawFighter(id, e, sx, sy, face, flash, alpha = 1) {
  const k = pose(e); const b = k.bob; const lean = k.hurt ? -2 : (k.arm ? 1 : 0);
  if (id === 'human') {
    const skin = '#e0a878', jean = '#2c4a9a', jacket = '#4a78d0';
    P(-6 + lean, -34 + b, 3, 9, jacket); // back arm
    legs(e, k, jean, '#e22', 14, 1);
    P(-5 + lean, -27 + b, 11, 14, jacket); P(-2 + lean, -27 + b, 4, 10, '#eee'); // jacket + shirt
    P(-4 + lean, -36 + b, 9, 9, skin); P(-5 + lean, -38 + b, 10, 3, '#5a3418'); P(-5 + lean, -35 + b, 10, 2, '#e22'); // head, hair, headband
    P(2 + lean, -33 + b, 2, 1, '#222');
    if (k.arm) { P(3 + lean, -25 + b, 10, 3, jacket); P(13 + lean, -26 + b, 4, 4, skin); }
    else if (k.spc) { P(3, -32 + b, 3, 8, jacket); P(-3, -40, 12, 6, '#333'); P(-1, -39, 3, 3, '#aaa'); P(5, -39, 3, 3, '#aaa'); }
    else P(3 + lean, -26 + b, 3, 9, jacket), P(3 + lean, -17 + b, 3, 3, skin);
  } else if (id === 'andro') {
    const skin = '#58a8e8', robe = '#eef2ff', trim = '#d8b040';
    // staff behind if resting
    if (!k.arm) { P(7, -48 + b, 2, 46, '#7a5a30'); P(6, -52 + b, 4, 5, '#7ff'); }
    legs(e, k, robe, '#c8c8e0', 12, 1);
    P(-7 + lean, -30 + b, 14, 20, robe); P(-7 + lean, -14 + b, 14, 2, trim); P(-1 + lean, -30 + b, 2, 16, trim);
    P(-4 + lean, -40 + b, 9, 10, skin); P(-1 + lean, -39 + b, 3, 1, '#ff8'); P(2 + lean, -36 + b, 2, 1, '#113');
    P(-5 + lean, -31 + b, 12, 2, trim);
    if (k.arm) { P(4 + lean, -25 + b, 8, 3, robe); P(10, -26 + b, 34, 2, '#7a5a30'); P(42, -28 + b, 5, 6, '#7ff'); }
    else { P(4 + lean, -28 + b, 3, 12, robe); P(4 + lean, -17 + b, 3, 3, skin); }
    if (k.spc) P(8, -50, 8, 8, '#bff');
  } else if (id === 'arctu') {
    const skin = '#9db4c8', tunic = '#7a4ac0';
    legs(e, k, '#5a3a90', '#ddd', 8, 1, 2);
    P(-4 + lean, -18 + b, 9, 11, tunic); P(-4 + lean, -12 + b, 9, 1, '#e6c'); 
    P(-8 + lean, -33 + b, 16, 15, skin); P(-7 + lean, -34 + b, 14, 1, skin); // huge head
    P(1 + lean, -28 + b, 5, 3, '#000'); P(-5 + lean, -28 + b, 4, 3, '#000'); P(3 + lean, -28 + b, 1, 1, '#fff');
    P(0 + lean, -22 + b, 3, 1, '#678');
    if (k.arm) { P(4 + lean, -16 + b, 8, 2, skin); P(12 + lean, -18 + b, 4, 5, '#e8f'); }
    else P(4 + lean, -17 + b, 2, 7, skin);
  } else if (id === 'nordic') { drawNordic(e, k); }
  flush(sx, sy, face, ACTOR, flash, alpha);
}
function drawEnemy(e, sx, sy, face, flash, alpha) {
  const k = pose(e); const b = k.bob; const lean = k.hurt ? -2 : k.wind ? -1 : (k.arm ? 2 : 0);
  if (e.type === 'grunt') {
    const sc = '#4caa3c', dk = '#2d6e2a';
    P(-11 + lean, -14 + b, 7, 3, sc); P(-13 + lean, -12 + b, 3, 3, dk); // tail
    legs(e, k, dk, '#333', 11, 1, 3);
    P(-5 + lean, -25 + b, 11, 14, sc); P(-3 + lean, -22 + b, 7, 9, '#c8d878'); // body + belly
    P(-2 + lean, -33 + b, 9, 8, sc); P(5 + lean, -30 + b, 5, 4, sc); P(-1 + lean, -32 + b, 8, 2, '#ff3'); // head snout visor
    P(6 + lean, -27 + b, 4, 1, '#922');
    if (k.arm) { P(4 + lean, -22 + b, 10, 3, sc); P(14 + lean, -23 + b, 3, 4, '#ddd'); }
    else if (k.wind) P(-6, -28 + b, 3, 8, sc);
    else P(4 + lean, -22 + b, 3, 9, sc);
  } else if (e.type === 'spitter') {
    const sc = '#9a4ac8', dk = '#5e2a80'; const sac = k.wind ? 3 + (e.t % 6 < 3 ? 1 : 0) : 0;
    P(-10 + lean, -12 + b, 6, 2, sc);
    legs(e, k, dk, '#222', 12, 1, 2);
    P(-4 + lean, -26 + b, 9, 15, sc);
    P(-1 + lean, -36 + b, 8, 9, sc); P(6 + lean, -33 + b, 4, 3, sc); P(3 + lean, -34 + b, 2, 2, '#ff0');
    P(1 + lean, -28 + b, 6 + sac, 4 + sac, '#f8a'); // throat sac
    P(3 + lean, -22 + b, 2, 8, sc);
  } else if (e.type === 'brute') {
    const sc = '#3a6a34', ar = '#8a8ea0', dk = '#22401e';
    const up = k.wind ? -6 : 0;
    P(-14 + lean, -14 + b, 8, 4, sc);
    legs(e, k, dk, '#555', 12, 2, 5);
    P(-8 + lean, -30 + b, 16, 19, sc); P(-7 + lean, -30 + b, 14, 8, ar); P(-6 + lean, -21 + b, 12, 2, ar);
    P(-3 + lean, -38 + b, 11, 9, sc); P(7 + lean, -35 + b, 4, 5, sc); P(-2 + lean, -41 + b, 2, 3, '#ddc'); P(5 + lean, -41 + b, 2, 3, '#ddc');
    P(3 + lean, -36 + b, 3, 2, '#f40');
    if (k.arm) { P(5 + lean, -24 + b, 12, 5, sc); P(16 + lean, -26 + b, 6, 8, ar); }
    else { P(5 + lean, -28 + b + up, 5, 12, sc); P(5 + lean, -18 + b + up * 2, 6, 6, ar); }
  }
  flush(sx, sy, face, ENEMY[e.type].scale * ACTOR, flash, alpha);
}

// ---------- background (pre-rendered, original) ----------
function mk(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); fn(g); return c; }
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const WORLD = 1900;
const SKY = mk(W, GROUND, g => {
  const gr = g.createLinearGradient(0, 0, 0, GROUND); gr.addColorStop(0, '#120a30'); gr.addColorStop(0.45, '#4a2470'); gr.addColorStop(0.8, '#c04c78'); gr.addColorStop(1, '#f0907a');
  g.fillStyle = gr; g.fillRect(0, 0, W, GROUND);
  for (let i = 0; i < 70; i++) { g.fillStyle = rnd() > 0.5 ? '#fff' : '#a8c8ff'; g.fillRect((rnd() * W) | 0, (rnd() * 70) | 0, 1, 1); }
  // banded sun
  g.fillStyle = '#ffd890'; for (let y = 0; y < 26; y++) { if (y > 14 && y % 3 === 0) continue; const hw = Math.sqrt(26 * 26 - (y - 26) * (y - 26)) | 0; g.fillRect(300 - hw, 74 + y, hw * 2, 1); }
  // distant federation mothership
  g.fillStyle = '#2a1848'; g.fillRect(40, 30, 120, 6); g.fillRect(60, 26, 80, 4); g.fillRect(85, 22, 30, 4);
  g.fillStyle = '#7ff'; for (let x = 48; x < 156; x += 8) g.fillRect(x, 33, 2, 1);
});
const FAR = mk(800, GROUND, g => {
  for (let x = 0; x < 800;) { const w = 14 + (rnd() * 30) | 0, h = 30 + (rnd() * 60) | 0; g.fillStyle = '#2a1640'; g.fillRect(x, GROUND - h, w, h);
    g.fillStyle = '#f8c860'; for (let wy = GROUND - h + 4; wy < GROUND - 4; wy += 5) for (let wx = x + 2; wx < x + w - 2; wx += 4) if (rnd() > 0.7) g.fillRect(wx, wy, 1, 2);
    x += w + 2; }
});
const SIGNS = ['ARCADE', 'VIDEO', 'PIZZA', 'PAGERS', 'LAUNDRO', 'CDS', 'TV', 'COMICS', 'TACOS', 'ARCADE'];
const NEON = ['#f4c', '#4ff', '#ff4', '#4f8', '#f84', '#8af'];
let TVX = 0;
const FRONT = mk(WORLD + 40, GROUND, g => {
  let x = 230, i = 0;
  const pal = ['#5a3a5a', '#3a4a6a', '#6a4a3a', '#4a3a6a', '#3a5a5a', '#5a4a6a'];
  while (x < WORLD - 220) {
    const w = 110 + (rnd() * 70) | 0, top = 30 + (rnd() * 40) | 0, c = pal[i % pal.length];
    g.fillStyle = c; g.fillRect(x, top, w, GROUND - top);
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x, top, w, 3); g.fillRect(x + w - 4, top, 4, GROUND - top);
    for (let wy = top + 8; wy < GROUND - 50; wy += 14) for (let wx = x + 8; wx < x + w - 14; wx += 16) { g.fillStyle = rnd() > 0.4 ? '#f8d878' : '#2a2238'; g.fillRect(wx, wy, 8, 8); g.fillStyle = '#1a1424'; g.fillRect(wx + 3, wy, 1, 8); }
    const label = SIGNS[i % SIGNS.length], n = NEON[i % NEON.length];
    // storefront
    g.fillStyle = '#1a1424'; g.fillRect(x + 6, GROUND - 40, w - 12, 40);
    g.fillStyle = '#3a6a8a'; g.fillRect(x + 10, GROUND - 34, w - 40, 26);
    g.fillStyle = '#222'; g.fillRect(x + w - 26, GROUND - 34, 14, 34);
    // awning stripes
    for (let ax = x + 4; ax < x + w - 4; ax += 6) { g.fillStyle = (ax / 6 | 0) % 2 ? n : '#eee'; g.fillRect(ax, GROUND - 46, 6, 6); }
    // sign
    g.fillStyle = '#111'; g.fillRect(x + 10, GROUND - 62, label.length * 8 + 8, 13);
    ctxSwap(g, () => text(label, x + 14, GROUND - 59, 2, n, 'left', '#000'));
    if (label === 'TV') TVX = x;
    x += w + 6; i++;
  }
  // billboard at the end
  const bx = WORLD - 210; g.fillStyle = '#333'; g.fillRect(bx + 20, 60, 4, 90); g.fillRect(bx + 160, 60, 4, 90);
  g.fillStyle = '#f0e8d0'; g.fillRect(bx, 20, 190, 50); g.fillStyle = '#2a8a3a'; g.fillRect(bx + 4, 24, 46, 42);
  g.fillStyle = '#ff3'; g.fillRect(bx + 14, 34, 30, 5);
  ctxSwap(g, () => { text('SCALE-COLA', bx + 56, 30, 2, '#c22', 'left', '#000'); text('NOW 50% MORE LIZARD', bx + 56, 50, 1, '#333', 'left', null); });
});

// ---------- game state ----------
let scene = 'title', selIdx = 0, diffIdx = 1, pauseIdx = 0, frame = 0;
const DIFFS = ['easy', 'normal', 'hard'];
let D = DIFF.normal, F = FIGHTERS[0];
let player, enemies, props, items, shots, fx, zones, zoneI, camX, hitstop, shake, banner, stats, deadTimer, clearTimer;
let level = 1, pieces = 0, score = 0, tries = 0, dmgMul = 1, bonusHp = 0;
const need = () => 10 + 5 * (level - 1);

function newGame() { level = 1; pieces = 0; score = 0; tries = 0; dmgMul = 1; bonusHp = 0; stats = { ko: 0, t: 0 }; resetStage(); }
function resetStage() {
  player = { x: 60, d: 30, z: 0, vx: 0, vd: 0, vz: 0, face: 1, st: 'idle', t: 0, anim: 0, hp: 0, sp: 50, inv: 60, combo: 0, comboT: 0, buf: false, swing: 0, hitSet: new Set() };
  player.maxHp = F.hp + bonusHp; player.hp = player.maxHp;
  enemies = []; items = []; shots = []; fx = [];
  props = [[520, 8], [560, 40], [900, 12], [1240, 50], [1290, 20], [1600, 34]].map(([x, d]) => ({ x, d, z: 0, hp: 10, type: Math.random() < 0.5 ? 'crate' : 'tvbox', flash: 0 }));
  zones = [
    { cam: 180, list: ['grunt', 'grunt', 'grunt'] },
    { cam: 600, list: ['grunt', 'spitter', 'grunt', 'grunt'] },
    { cam: 1050, list: ['grunt', 'spitter', 'grunt', 'spitter', 'grunt'] },
    { cam: 1500, list: ['brute', 'grunt', 'spitter'] },
  ].map(z => ({ ...z, on: false, done: false, queue: [], spawnT: 0 }));
  zoneI = 0; camX = 0; hitstop = 0; shake = 0; deadTimer = 0; clearTimer = 0;
  banner = { txt: 'GO!', t: 90, col: '#ff4' };
}

// ---------- helpers ----------
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
function spark(x, d, z, col = '#fff', n = 6) { for (let i = 0; i < n; i++) fx.push({ k: 'p', x, d, z, vx: (Math.random() - .5) * 4, vz: Math.random() * 3 + 1, t: 20 + Math.random() * 10, col }); }
function pop(x, d, z, txt, col) { fx.push({ k: 'n', x, d, z, txt, col, t: 40 }); }
function ring(x, d, r, col) { fx.push({ k: 'r', x, d, r: 4, max: r, col, t: 20 }); }
function dropItem(kind, x, d) { items.push({ kind, x: x + (Math.random() - .5) * 16, d: clamp(d + (Math.random() - .5) * 10, 0, DEPTH), z: 6, vz: 2 + Math.random() * 2, vx: (Math.random() - .5) * 2, life: D.life, spin: Math.random() * 10 }); }
function drops(x, d, n) { for (let i = 0; i < n; i++) dropItem('piece', x, d); } // only PIECES (EXP) drop; no potions, GH-style

function spawnEnemy(type, side) {
  const s = ENEMY[type]; const lvl = 1 + zoneI * 0.12;
  const hp = Math.round(s.hp * D.hp * lvl);
  enemies.push({ type, x: side < 0 ? camX - 24 : camX + W + 24, d: 6 + Math.random() * (DEPTH - 12), z: 0, vx: 0, vz: 0, face: -side, st: 'walk', t: 0, anim: Math.random() * 50,
    hp, maxHp: hp, cd: 60 + Math.random() * 60, hitT: 0, armorHits: 0, swingHit: false });
}

// ---------- player ----------
function startAttack() {
  const p = player;
  if (p.z > 0.5) { if (p.st !== 'airatk') { p.st = 'airatk'; p.t = 0; p.swing++; p.hitSet = new Set(); snd(320, .04); } return; }
  if (p.comboT > 0 && p.combo < F.combo.length - 1) p.combo++; else p.combo = 0;
  p.st = 'atk'; p.t = 0; p.swing++; p.hitSet = new Set(); p.buf = false; snd(260 + p.combo * 60, .04);
}
function startSpecial() {
  const p = player;
  if (p.sp < 100) { pop(p.x, p.d, 50, 'NEED SP', '#8af'); snd(110, .1, 'sawtooth', .03); return; }
  p.sp -= 100; p.st = 'spc'; p.t = 0; p.inv = Math.max(p.inv, 30); p.swing++; p.hitSet = new Set(); shake = 6; hitstop = 4;
  if (F.id === 'human') { ring(p.x, p.d, 60, '#f84'); snd(90, .3, 'sawtooth', .07, -40); areaHit(60, 22, 18, true); }
  if (F.id === 'andro') { shots.push({ own: 'p', x: p.x + p.face * 14, d: p.d, z: 16, vx: p.face * 4.2, dmg: 16, life: 70, pierce: true, hit: new Set(), col: '#7ff' }); snd(600, .3, 'sine', .07, -400); }
  if (F.id === 'arctu') { ring(p.x, p.d, 70, '#e8f'); snd(800, .4, 'triangle', .06, 400); areaHit(70, 26, 8, false, 100);
    const h = Math.round(p.maxHp * 0.15); p.hp = Math.min(p.maxHp, p.hp + h); pop(p.x, p.d, 70, '+' + h, '#6f6'); }
  if (F.id === 'nordic') { p.vx = p.face * 9; p.dash = 14; p.inv = 30; snd(1200, .2, 'square', .05, -900); }
}
function areaHit(rx, rd, dmg, knock, stun = 0) {
  for (const e of enemies) if (e.st !== 'dead' && Math.abs(e.x - player.x) < rx && Math.abs(e.d - player.d) < rd) hitEnemy(e, dmg, knock, Math.sign(e.x - player.x) || 1, stun);
  for (const o of props) if (o.hp > 0 && Math.abs(o.x - player.x) < rx && Math.abs(o.d - player.d) < rd) hitProp(o, 99);
}
function hitEnemy(e, dmg, knock, dir, stun = 0, launch = false) {
  if (e.st === 'dead' || (e.st === 'getup')) return false;
  dmg = Math.max(1, Math.round(dmg * dmgMul));
  e.hp -= dmg; e.hitT = 6; e.face = -dir; e.entered = true;
  player.sp = Math.min(100, player.sp + (F.id === 'arctu' ? 5 : 7)); // GH-style: landing hits refills the special meter
  score += dmg * 2;
  pop(e.x, e.d, 60 * ENEMY[e.type].scale, dmg, '#fff');
  spark(e.x - dir * 4, e.d, 32, '#ffe', 5);
  const armor = ENEMY[e.type].armor && !knock && e.hp > 0;
  if (e.hp <= 0) {
    e.st = 'dead'; e.t = 0; e.vz = 3.5; e.vx = dir * 3; hitstop = Math.max(hitstop, 7); shake = 5; snd(140, .2, 'square', .06, -80);
    stats.ko++; score += ENEMY[e.type].score;
    drops(e.x, e.d, ENEMY[e.type].pieces);
  } else if (stun) { e.st = 'stun'; e.t = stun; snd(500, .08); }
  else if (knock && !(ENEMY[e.type].armor && e.armorHits++ % 2 === 0)) { e.st = 'down'; e.t = 0; e.vz = launch ? 4.5 : 2.6; e.vx = dir * 2.5; hitstop = Math.max(hitstop, 6); shake = 3; snd(180, .1, 'square', .06, -60); }
  else if (!armor) { e.st = 'hurt'; e.t = 16; e.vx = dir * 1.6; hitstop = Math.max(hitstop, 4); snd(220, .05); }
  else { hitstop = Math.max(hitstop, 3); snd(160, .04); }
  return true;
}
function hitProp(o, dmg) {
  o.hp -= dmg; o.flash = 6; snd(200, .05, 'triangle');
  if (o.hp <= 0) { spark(o.x, o.d, 10, '#a86', 10); score += 50; drops(o.x, o.d, 5); }
}
function hurtPlayer(dmg, dir, heavy) {
  const p = player; if (p.inv > 0 || p.st === 'ko' || scene !== 'play') return;
  dmg = Math.max(1, Math.round(dmg * D.dmg)); p.hp -= dmg; pop(p.x, p.d, 70, '-' + dmg, '#f66'); spark(p.x, p.d, 24, '#f88', 6);
  hitstop = Math.max(hitstop, 5); shake = heavy ? 6 : 3; snd(120, .12, 'sawtooth', .07);
  if (p.hp <= 0) { p.hp = 0; p.st = 'ko'; p.t = 0; p.vz = 3.5; p.vx = dir * 2; deadTimer = 120; banner = { txt: 'K.O.', t: 120, col: '#f44' }; return; }
  if (heavy) { p.st = 'down'; p.t = 0; p.vz = 3; p.vx = dir * 2.5; } else { p.st = 'hurt'; p.t = 14; p.vx = dir * 1.8; }
  p.inv = 40;
}
function updatePlayer() {
  const p = player; p.anim++; p.t++; if (p.inv > 0) p.inv--; if (p.comboT > 0) p.comboT--;
  const mx = (cur.r ? 1 : 0) - (cur.l ? 1 : 0), md = (cur.dn ? 1 : 0) - (cur.u ? 1 : 0);
  const free = p.st === 'idle' || p.st === 'walk';
  if (p.st === 'ko') { physics(p); return; }
  if (p.st === 'down') { physics(p); if (p.z <= 0 && p.t > 40) { p.st = 'idle'; p.inv = 50; } return; }
  if (p.st === 'hurt') { p.x += p.vx; p.vx *= 0.85; if (p.t >= 14) p.st = 'idle'; return; }
  if (free || p.st === 'air' || p.st === 'airatk') {
    const sp = F.spd * (p.z > 0 ? 0.9 : 1);
    if (mx) { p.x += mx * sp; if (p.st !== 'airatk') p.face = mx; }
    if (md) p.d = clamp(p.d + md * sp * 0.6, 0, DEPTH);
    if (free) p.st = (mx || md) ? 'walk' : 'idle';
  }
  if (pressed('jmp') && free) { p.vz = F.jump; p.st = 'air'; snd(500, .06, 'square', .04, 200); }
  if (pressed('atk')) { if (free || p.st === 'air') startAttack(); else if (p.st === 'atk') p.buf = true; }
  if (pressed('spc') && (free || p.st === 'atk')) startSpecial();
  // attack frames
  if (p.st === 'atk') {
    const m = F.combo[p.combo];
    const act0 = Math.floor(m.dur * 0.25), act1 = Math.floor(m.dur * 0.6);
    if (p.t >= act0 && p.t <= act1) swingHit(m.reach, m.dmg, !!m.fin, !!m.launch);
    if (p.t >= m.dur) { if (p.buf && p.combo < F.combo.length - 1) startAttack(); else { p.st = 'idle'; p.comboT = 14; if (m.fin) p.comboT = 0; } }
  }
  if (p.st === 'airatk' && p.t > 3 && p.t < 16) swingHit(22, 8, true, false); // air kick
  if (p.st === 'spc') {
    if (p.dash > 0) { p.dash--; p.x += p.vx; for (const e of enemies) if (!p.hitSet.has(e) && e.st !== 'dead' && Math.abs(e.x - p.x) < 16 && Math.abs(e.d - p.d) < 14) { p.hitSet.add(e); hitEnemy(e, 18, true, p.face); }
      fx.push({ k: 'ghost', x: p.x, d: p.d, z: p.z, face: p.face, t: 12 }); }
    if (p.t > 22) { p.st = 'idle'; p.vx = 0; p.dash = 0; }
  }
  if (p.z > 0 || p.vz > 0) { p.z += p.vz; p.vz -= F.grav; if (p.z <= 0) { p.z = 0; p.vz = 0; if (p.st === 'air' || p.st === 'airatk') p.st = 'idle'; } }
  p.x = clamp(p.x, camX + 10, camX + W - 10);
}
function swingHit(reach, dmg, fin, launch) {
  const p = player;
  for (const e of enemies) {
    if (p.hitSet.has(e) || e.st === 'dead') continue;
    const dx = (e.x - p.x) * p.face;
    if (dx > -6 && dx < reach * ACTOR + 6 * ENEMY[e.type].scale && Math.abs(e.d - p.d) < 11 && Math.abs(e.z - p.z) < 40) { p.hitSet.add(e); hitEnemy(e, dmg, fin, p.face, 0, launch); }
  }
  for (const o of props) { if (o.hp <= 0 || p.hitSet.has(o)) continue; const dx = (o.x - p.x) * p.face; if (dx > -4 && dx < reach * ACTOR + 8 && Math.abs(o.d - p.d) < 12) { p.hitSet.add(o); hitProp(o, 5); } }
}
function physics(e) {
  e.x += e.vx; e.vx *= 0.92;
  if (e.z > 0 || e.vz > 0) { e.z += e.vz; e.vz -= 0.25; if (e.z <= 0) { e.z = 0; e.vz = e.vz < -2.5 && e.st !== 'ko' ? 1.2 : 0; if (e.vz) { shake = Math.max(shake, 1); } } }
}

// ---------- enemies ----------
function attackersNow() { return enemies.filter(e => e.st === 'wind' || e.st === 'eatk').length; }
function updateEnemy(e) { updateEnemyInner(e); if (e.st !== 'dead') { if (e.x > camX + 12 && e.x < camX + W - 12) e.entered = true; if (e.entered) e.x = clamp(e.x, camX + 10, camX + W - 10); } }
function updateEnemyInner(e) {
  const s = ENEMY[e.type], p = player; e.anim++; e.t++; if (e.hitT > 0) e.hitT--;
  if (e.st === 'dead') { physics(e); if (e.t > 50) e.gone = true; return; }
  if (e.st === 'down') { physics(e); if (e.z <= 0 && e.t > 50) { e.st = 'getup'; e.t = 0; } return; }
  if (e.st === 'getup') { if (e.t > 20) e.st = 'walk'; return; }
  if (e.st === 'hurt' || e.st === 'stun') { e.x += e.vx; e.vx *= 0.85; if (--e.t <= 0 || e.t > 999) { e.st = 'walk'; e.t = 0; } if (e.st === 'stun') e.t = e.t; return; }
  if (e.cd > 0) e.cd--;
  const dx = p.x - e.x, dd = p.d - e.d;
  if (e.st === 'wind') {
    if (e.t >= s.wind) {
      if (e.type === 'spitter') { shots.push({ own: 'e', x: e.x + e.face * 10, d: e.d, z: 22, vx: e.face * 2.3, dmg: s.dmg, life: 140, hit: new Set(), col: '#9f4' }); snd(300, .1, 'square', .04, -150); e.st = 'rec'; e.t = 0; }
      else { e.st = 'eatk'; e.t = 0; snd(e.type === 'brute' ? 80 : 180, .08, 'sawtooth', .04); }
    }
    return;
  }
  if (e.st === 'eatk') {
    const reach = s.reach * s.scale * ACTOR;
    if (e.t === 3) { const rx = (p.x - e.x) * e.face;
      if (rx > -4 && rx < reach && Math.abs(p.d - e.d) < (e.type === 'brute' ? 16 : 10) && p.z < 22) hurtPlayer(s.dmg, e.face, e.type === 'brute');
      if (e.type === 'brute') { shake = 6; ring(e.x + e.face * 24, e.d, 30, '#ca8'); } }
    if (e.t > 10) { e.st = 'rec'; e.t = 0; }
    return;
  }
  if (e.st === 'rec') { if (e.t > 22) { e.st = 'walk'; e.cd = s.cd * D.cd * (0.7 + Math.random() * 0.6); } return; }
  // walk / approach
  e.face = dx > 0 ? 1 : -1;
  if (p.st === 'ko') { e.st = 'idle'; return; }
  let tx, td = p.d;
  if (e.type === 'spitter') tx = p.x - Math.sign(dx || 1) * 110;
  else { const slotOK = attackersNow() < D.maxAtk; tx = p.x - Math.sign(dx || 1) * (slotOK && e.cd <= 0 ? s.reach * s.scale * ACTOR - 4 : 60 + (enemies.indexOf(e) % 3) * 10); td = slotOK ? p.d : p.d + ((enemies.indexOf(e) % 2) ? 14 : -14); }
  tx = clamp(tx, camX + 20, camX + W - 20);
  const spd = s.spd * D.spd;
  const mx = tx - e.x, md = td - e.d; let moving = false;
  if (Math.abs(mx) > 3) { e.x += Math.sign(mx) * spd; moving = true; }
  if (Math.abs(md) > 2) { e.d = clamp(e.d + Math.sign(md) * spd * 0.6, 0, DEPTH); moving = true; }
  e.st = moving ? 'walk' : 'idle';
  if (e.cd <= 0 && attackersNow() < D.maxAtk) {
    if (e.type === 'spitter' && Math.abs(dd) < 6 && Math.abs(dx) > 50 && Math.abs(dx) < 180) { e.st = 'wind'; e.t = 0; }
    else if (e.type !== 'spitter' && Math.abs(dx) < s.reach * s.scale * ACTOR + 2 && Math.abs(dd) < 7) { e.st = 'wind'; e.t = 0; }
  }
}

// ---------- stage flow ----------
function updateStage() {
  const z = zones[zoneI];
  const limit = z && !z.done ? z.cam : WORLD - W;
  const target = clamp(player.x - W * 0.4, 0, limit);
  if (!z || !z.on) camX += (target - camX) * 0.12; 
  if (z && !z.on && camX >= z.cam - 1) {
    z.on = true; camX = z.cam;
    const list = z.list.slice(); for (let i = 0; i < D.extra; i++) list.push('grunt');
    z.queue = list.map((t, i) => ({ t, side: i % 2 ? -1 : 1, at: i * 35 })); z.spawnT = 0;
    banner = { txt: 'WAVE ' + (zoneI + 1) + '/' + zones.length, t: 70, col: '#fff' };
  }
  if (z && z.on && !z.done) {
    z.spawnT++;
    while (z.queue.length && z.queue[0].at <= z.spawnT) { const q = z.queue.shift(); spawnEnemy(q.t, q.side); }
    if (!z.queue.length && enemies.every(e => e.st === 'dead' || e.gone)) {
      z.done = true; zoneI++;
      if (zoneI >= zones.length) { clearTimer = 90; banner = { txt: 'ALL CLEAR!', t: 90, col: '#ff4' }; }
      else { banner = { txt: 'GO >', t: 120, col: '#ff4', go: true };
        if (D.breather > 0) { const h = Math.round(player.maxHp * D.breather); player.hp = Math.min(player.maxHp, player.hp + h); pop(player.x, player.d, 54, '+' + h + ' HP', '#6f6'); snd(660, .15, 'triangle', .05, 300); } }
    }
  }
}

function updateItems() {
  const p = player;
  for (const it of items) {
    it.spin++; it.life--;
    if (it.z > 0 || it.vz > 0) { it.z += it.vz; it.vz -= 0.2; it.x += it.vx; if (it.z <= 0) { it.z = 0; it.vz = it.vz < -1 ? -it.vz * 0.4 : 0; it.vx = 0; } }
    const dx = p.x - it.x, dd = p.d - it.d;
    if (it.kind === 'piece' && Math.abs(dx) < 34 && Math.abs(dd) < 18 && p.st !== 'ko') { it.x += dx * 0.12; it.d += dd * 0.12; } // magnet
    if (Math.abs(dx) < 10 && Math.abs(dd) < 9 && p.z < 12 && p.st !== 'ko') {
      it.got = true;
      if (it.kind === 'piece') { pieces++; score += 10; snd(1200 + (pieces % 5) * 120, .04, 'square', .03); if (pieces >= need()) levelUp(); }
    }
  }
  items = items.filter(i => !i.got && i.life > 0);
}
function levelUp() {
  pieces -= need(); level++; bonusHp += 10; dmgMul += 0.08;
  player.maxHp = F.hp + bonusHp; player.hp = player.maxHp;
  banner = { txt: 'LEVEL UP! LV ' + level, t: 80, col: '#4ff' }; ring(player.x, player.d, 40, '#4ff');
  snd(523, .1, 'square', .05); setTimeout(() => snd(659, .1, 'square', .05), 90); setTimeout(() => snd(784, .2, 'square', .05), 180);
}
function updateShots() {
  for (const s of shots) {
    s.x += s.vx; s.life--;
    if (s.own === 'p') { for (const e of enemies) if (!s.hit.has(e) && e.st !== 'dead' && Math.abs(e.x - s.x) < 12 && Math.abs(e.d - s.d) < 12) { s.hit.add(e); hitEnemy(e, s.dmg, true, Math.sign(s.vx)); if (!s.pierce) s.life = 0; }
      for (const o of props) if (o.hp > 0 && Math.abs(o.x - s.x) < 10 && Math.abs(o.d - s.d) < 12) hitProp(o, 99); }
    else if (Math.abs(player.x - s.x) < 8 && Math.abs(player.d - s.d) < 8 && player.z < 26 && player.inv <= 0) { hurtPlayer(s.dmg, Math.sign(s.vx), false); s.life = 0; spark(s.x, s.d, s.z, '#9f4', 6); }
    if (s.x < camX - 40 || s.x > camX + W + 40) s.life = 0;
  }
  shots = shots.filter(s => s.life > 0);
}
function updateFx() {
  for (const f of fx) { f.t--; if (f.k === 'p') { f.x += f.vx; f.z += f.vz; f.vz -= 0.25; if (f.z < 0) { f.z = 0; f.vz *= -0.4; } } if (f.k === 'n') f.z += 0.5; if (f.k === 'r') f.r += (f.max - f.r) * 0.25; }
  fx = fx.filter(f => f.t > 0);
}

// ---------- scenes ----------
function update() {
  frame++;
  for (const k of ['l','r','u','dn','atk','jmp','spc','pause','ok','mute']) { cur[k] = isHeld(k); latch[k] = false; touchLatch[k] = false; }
  if (pressed('mute')) setMuted(!muted);
  const ok = pressed('atk') || pressed('ok'), back = pressed('jmp');
  if (scene === 'title') { if (ok || pressed('spc') || tap) { scene = 'select'; snd(660, .1); } }
  else if (scene === 'select') {
    if (pressed('l')) { selIdx = (selIdx + 3) % 4; snd(400, .03); } if (pressed('r')) { selIdx = (selIdx + 1) % 4; snd(400, .03); }
    for (let i = 0; i < 4; i++) if (inBox(tap, 8 + i * 98, 34, 90, 150)) { if (selIdx === i) { scene = 'diff'; snd(660, .1); } else { selIdx = i; snd(400, .03); } tap = null; }
    if (inBox(tap, 150, 192, 100, 22)) { scene = 'diff'; snd(660, .1); }
    if (ok) { scene = 'diff'; snd(660, .1); }
    if (back || pressed('pause')) scene = 'title';
  } else if (scene === 'diff') {
    if (pressed('u')) { diffIdx = (diffIdx + 2) % 3; snd(400, .03); } if (pressed('dn')) { diffIdx = (diffIdx + 1) % 3; snd(400, .03); }
    let go = ok;
    for (let i = 0; i < 3; i++) if (inBox(tap, 70, 48 + i * 46, 260, 40)) { if (diffIdx === i) go = true; else diffIdx = i; tap = null; }
    if (inBox(tap, 4, 4, 60, 18) || back || pressed('pause')) scene = 'select';
    else if (go) { D = DIFF[DIFFS[diffIdx]]; F = FIGHTERS[selIdx]; newGame(); scene = 'play'; snd(880, .15); }
  } else if (scene === 'play') {
    if (pressed('pause') || inBox(tap, 180, 0, 40, 16)) { scene = 'pause'; pauseIdx = 0; tap = null; return; }
    stats.t++;
    if (banner) { banner.t--; if (banner.t <= 0) banner = null; }
    if (shake > 0) shake -= 0.5;
    if (hitstop > 0) { hitstop--; updateFx(); prevCopy(); return; }
    updatePlayer(); enemies.forEach(updateEnemy); enemies = enemies.filter(e => !e.gone);
    props.forEach(o => { if (o.flash > 0) o.flash--; }); props = props.filter(o => o.hp > 0);
    updateShots(); updateItems(); updateFx(); updateStage();
    if (deadTimer > 0 && --deadTimer === 0) { tries++; resetStage(); banner = { txt: 'TRY AGAIN!', t: 90, col: '#ff4' }; }
    if (clearTimer > 0 && --clearTimer === 0) { scene = 'clear'; banner = null; snd(784, .3, 'square', .05); }
  } else if (scene === 'pause') {
    if (pressed('u')) pauseIdx = (pauseIdx + 2) % 3; if (pressed('dn')) pauseIdx = (pauseIdx + 1) % 3;
    let pick = ok ? pauseIdx : -1;
    for (let i = 0; i < 3; i++) if (inBox(tap, 140, 86 + i * 22, 120, 18)) pick = i;
    if (pressed('pause')) pick = 0;
    if (pick === 0) scene = 'play'; if (pick === 1) { resetStage(); scene = 'play'; } if (pick === 2) scene = 'select';
  } else if (scene === 'clear') { if ((ok || tap) && frame % 1 === 0) scene = 'select'; }
  tap = null; prevCopy();
}
function prevCopy() { for (const k in cur) prev[k] = cur[k]; tap = null; }

// ---------- render ----------
function sy(e) { return GROUND + e.d - e.z; }
function drawBG(cx) {
  ctx.drawImage(SKY, 0, 0);
  const fo = -((cx * 0.25) % 800); ctx.drawImage(FAR, Math.floor(fo), 0); ctx.drawImage(FAR, Math.floor(fo) + 800, 0);
  ctx.drawImage(FRONT, -Math.floor(cx), 0);
  // animated TV store screens (lizard infomercial)
  if (TVX) { const x0 = TVX - Math.floor(cx) + 12; for (let i = 0; i < 4; i++) { const x = x0 + i * 16, y = GROUND - 31; ctx.fillStyle = '#111'; ctx.fillRect(x, y, 14, 11);
    ctx.fillStyle = (frame + i * 7) % 40 < 3 ? '#fff' : '#3c8a3c'; ctx.fillRect(x + 1, y + 1, 12, 9); ctx.fillStyle = '#ff3'; ctx.fillRect(x + 7, y + 3, 3, 2); ctx.fillStyle = '#922'; ctx.fillRect(x + 4, y + 7, 7, 1); } }
  // shuttle (Federation craft, landed nose-down)
  const sx = 40 - Math.floor(cx);
  if (sx > -200) { ctx.fillStyle = '#120a1c'; ctx.fillRect(sx - 1, 95, 162, 52); ctx.fillStyle = '#d8dce8'; ctx.fillRect(sx, 96, 160, 50); ctx.fillStyle = '#9aa0b8'; ctx.fillRect(sx, 130, 160, 16);
    ctx.fillStyle = '#4ff'; for (let i = 0; i < 6; i++) ctx.fillRect(sx + 14 + i * 22, 108, 12, 6); ctx.fillStyle = '#e33'; ctx.fillRect(sx, 120, 160, 3);
    ctx.fillStyle = '#5a6078'; ctx.fillRect(sx + 120, 130, 30, 20); ctx.fillStyle = (frame >> 4) % 2 ? '#ff4' : '#f84'; ctx.fillRect(sx + 4, 98, 4, 4); }
  // ground: sidewalk, curb, road
  ctx.fillStyle = '#8a7a9a'; ctx.fillRect(0, GROUND - 2, W, 18);
  ctx.fillStyle = '#6a5a7a'; for (let x = -((cx) % 24); x < W; x += 24) ctx.fillRect(Math.floor(x), GROUND - 2, 1, 18);
  ctx.fillRect(0, GROUND + 7, W, 1);
  ctx.fillStyle = '#c8c0d0'; ctx.fillRect(0, GROUND + 16, W, 3);
  ctx.fillStyle = '#3a3448'; ctx.fillRect(0, GROUND + 19, W, H - GROUND - 19);
  ctx.fillStyle = '#2e2a3c'; for (let y = GROUND + 22; y < H; y += 4) ctx.fillRect(0, y, W, 1);
  ctx.fillStyle = '#e8c040'; for (let x = -((cx * 1.0) % 40); x < W; x += 40) ctx.fillRect(Math.floor(x), GROUND + 44, 20, 2);
}
function shadow(x, y, w) { ctx.fillStyle = 'rgba(10,0,20,.45)'; ctx.fillRect(x - w / 2, y - 1, w, 3); ctx.fillRect(x - w / 2 + 2, y - 2, w - 4, 5); }
function drawItem(it, x, y) {
  if (it.life < 120 && (it.life >> 2) % 2) return;
  const b = Math.round(Math.sin(it.spin * 0.15) * 1.5);
  if (it.kind === 'piece') { const w = [4, 3, 1, 3][(it.spin >> 3) % 4]; ctx.fillStyle = '#120a1c'; ctx.fillRect(x - w / 2 - 1, y - 9 + b, w + 2, 8);
    ctx.fillStyle = (it.spin >> 4) % 2 ? '#4ff' : '#f4f'; ctx.fillRect(x - w / 2, y - 8 + b, w, 6); ctx.fillStyle = '#fff'; ctx.fillRect(x - w / 2, y - 8 + b, 1, 2); }
}
function drawProp(o, x, y) {
  const f = o.flash > 0;
  ctx.fillStyle = '#120a1c'; ctx.fillRect(x - 10, y - 19, 20, 19);
  if (o.type === 'crate') { ctx.fillStyle = f ? '#fff' : '#a8743c'; ctx.fillRect(x - 9, y - 18, 18, 17); ctx.fillStyle = '#6a4420'; ctx.fillRect(x - 9, y - 10, 18, 1); ctx.fillRect(x - 1, y - 18, 2, 17); }
  else { ctx.fillStyle = f ? '#fff' : '#555'; ctx.fillRect(x - 9, y - 18, 18, 17); ctx.fillStyle = '#3c8a3c'; ctx.fillRect(x - 7, y - 16, 14, 10); ctx.fillStyle = '#ff3'; ctx.fillRect(x - 1, y - 14, 3, 2); }
}
function bar(x, y, w, h, v, col, back = '#300') { ctx.fillStyle = '#000'; ctx.fillRect(x - 1, y - 1, w + 2, h + 2); ctx.fillStyle = back; ctx.fillRect(x, y, w, h); ctx.fillStyle = col; ctx.fillRect(x, y, Math.round(w * clamp(v, 0, 1)), h); }
function drawHUD() {
  const p = player;
  ctx.fillStyle = 'rgba(10,4,24,.7)'; ctx.fillRect(2, 2, 142, 32);
  ctx.fillStyle = F.col; ctx.fillRect(4, 4, 20, 20);
  ctx.save(); ctx.beginPath(); ctx.rect(4, 4, 20, 20); ctx.clip();
  drawFighter(F.id, { st: 'idle', anim: 0, z: 0, t: 0 }, 14, { human: 61, andro: 65, arctu: 56, nordic: 76 }[F.id], 1, false); ctx.restore(); // face crop
  text(F.name, 30, 5, 1, '#fff'); text('LV' + level, 140, 5, 1, '#4ff', 'right');
  bar(30, 12, 110, 5, p.hp / p.maxHp, p.hp / p.maxHp < 0.3 ? '#f44' : '#fd3');
  bar(30, 19, 110, 3, p.sp / 100, p.sp >= 100 && (frame >> 3) % 2 ? '#fff' : '#48f', '#112');
  bar(30, 25, 110, 1, pieces / need(), '#f4f', '#202');
  text('SP', 6, 27, 1, '#8af'); text(pieces + '/' + need(), 140, 28, 1, '#f4f', 'right', null);
  text(D.name, W - 4, 4, 1, D.col, 'right');
  text('SCORE ' + score, W - 4, 11, 1, '#fff', 'right');
  text('WAVE ' + Math.min(zoneI + 1, zones.length) + '/' + zones.length + (tries ? '  TRIES ' + tries : ''), W - 4, 18, 1, '#ccc', 'right');
  text('II', 200, 4, 1, '#fff', 'center'); // tap-to-pause hint area
  if (!TOUCH) text('MOVE ARROWS/WASD  ATK J/Z  JUMP K/X  SPECIAL L/C  PAUSE ESC', W / 2, H - 7, 1, '#ddd', 'center');
  if (banner) { const s = banner.txt.length > 10 ? 2 : 3; if (!banner.go || (banner.t >> 3) % 2) text(banner.txt, banner.go ? W - 30 : W / 2, 60, s, banner.col, banner.go ? 'right' : 'center'); }
}
function render() {
  ctx.save();
  if (scene === 'title') return drawTitle(), ctx.restore();
  if (scene === 'select') return drawSelect(), ctx.restore();
  if (scene === 'diff') return drawDiff(), ctx.restore();
  const sh = shake > 0 ? (Math.random() - .5) * shake : 0; ctx.translate(Math.round(sh), 0);
  const cx = Math.floor(camX);
  drawBG(cx);
  const list = [];
  for (const o of props) list.push([o.d, () => { shadow(o.x - cx, GROUND + o.d, 22); drawProp(o, o.x - cx, GROUND + o.d); }]);
  for (const it of items) list.push([it.d, () => { shadow(it.x - cx, GROUND + it.d, 8); drawItem(it, it.x - cx, sy(it)); }]);
  for (const e of enemies) list.push([e.d, () => { shadow(e.x - cx, GROUND + e.d, 22 * ENEMY[e.type].scale); const fl = e.hitT > 3 || (e.st === 'wind' && (e.t >> 2) % 2 && e.type === 'brute');
    const a = e.st === 'dead' ? ((e.t >> 2) % 2 ? 0.3 : 1) : 1; drawEnemy(e, Math.round(e.x - cx), Math.round(sy(e)), e.face, fl, a);
    if (e.st === 'stun') text('*', e.x - cx, sy(e) - 62, 1, '#ff4', 'center');
    if (e.type === 'brute' && e.st !== 'dead') bar(Math.round(e.x - cx - 20), Math.round(sy(e) - 92), 40, 2, e.hp / e.maxHp, '#f44'); }]);
  const p = player;
  list.push([p.d, () => { shadow(p.x - cx, GROUND + p.d, 22); if (!(p.inv > 0 && (p.inv >> 2) % 2 && p.st !== 'ko')) drawFighter(F.id, p.st === 'ko' || p.st === 'down' ? { ...p, st: 'hurt' } : p, Math.round(p.x - cx), Math.round(sy(p)), p.face, false); }]);
  for (const s of shots) list.push([s.d, () => { shadow(s.x - cx, GROUND + s.d, 8); ctx.fillStyle = '#120a1c'; const x = Math.round(s.x - cx), y = Math.round(sy(s));
    if (s.own === 'p') { ctx.fillRect(x - 7, y - 10, 14, 20); ctx.fillStyle = s.col; ctx.fillRect(x - 6, y - 9, 12, 18); ctx.fillStyle = '#fff'; ctx.fillRect(x - 2, y - 7, 4, 14); }
    else { ctx.fillRect(x - 4, y - 4, 8, 8); ctx.fillStyle = s.col; ctx.fillRect(x - 3, y - 3, 6, 6); } }]);
  for (const f of fx) if (f.k === 'ghost') list.push([f.d - 0.1, () => drawFighter(F.id, { st: 'atk', anim: 0, z: f.z, t: 0 }, Math.round(f.x - cx), Math.round(GROUND + f.d - f.z), f.face, true, f.t / 24)]);
  list.sort((a, b) => a[0] - b[0]).forEach(l => l[1]());
  for (const f of fx) {
    const x = Math.round(f.x - cx);
    if (f.k === 'p') { ctx.fillStyle = f.col; ctx.fillRect(x, Math.round(GROUND + f.d - f.z), 2, 2); }
    if (f.k === 'n') text(f.txt, x, Math.round(GROUND + f.d - f.z), 1, f.col, 'center');
    if (f.k === 'r') { ctx.strokeStyle = f.col; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, GROUND + f.d - 10, f.r, f.r * 0.35, 0, 0, 7); ctx.stroke(); }
  }
  drawHUD();
  if (scene === 'pause') { ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(0, 0, W, H); text('PAUSED', W / 2, 60, 3, '#fff', 'center');
    ['RESUME', 'RESTART STAGE', 'CHARACTER SELECT'].forEach((s, i) => text((pauseIdx === i ? '> ' : '  ') + s, W / 2, 90 + i * 22, 1, pauseIdx === i ? '#ff4' : '#ccc', 'center')); }
  if (scene === 'clear') { ctx.fillStyle = 'rgba(0,0,0,.65)'; ctx.fillRect(0, 0, W, H);
    text('STAGE CLEAR - TEST', W / 2, 50, 3, '#ff4', 'center');
    const secs = Math.floor(stats.t / 60);
    ['FIGHTER  ' + F.name, 'MODE     ' + D.name, 'TIME     ' + Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0'), 'KOS      ' + stats.ko, 'LEVEL    ' + level, 'TRIES    ' + tries, 'SCORE    ' + score]
      .forEach((s, i) => text(s, W / 2 - 60, 84 + i * 11, 1, '#fff'));
    if ((frame >> 4) % 2) text('PRESS J / TAP TO RETURN', W / 2, 172, 1, '#4ff', 'center'); }
  ctx.restore();
}
const LOGO = { P:['####.','#...#','#...#','####.','#....','#....','#....'], I:['#####','..#..','..#..','..#..','..#..','..#..','#####'],
  E:['#####','#....','#....','####.','#....','#....','#####'], C:['.####','#....','#....','#....','#....','#....','.####'], S:['.####','#....','#....','.###.','....#','....#','####.'] };
function logo(cx, cy, s) {
  const word = 'PIECES'; const cols = ['#dff', '#9ef', '#6df', '#fff', '#fbf', '#f7f', '#c5f'];
  const total = word.length * 6 * s - s; const x0 = Math.round(cx - total / 2);
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < word.length; i++) {
    const g = LOGO[word[i]]; const bob = Math.round(Math.sin(frame * 0.06 + i * 0.9) * 2);
    for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) if (g[r][c] === '#') {
      const px = x0 + i * 6 * s + c * s, py = cy + r * s + bob;
      if (pass === 0) { ctx.fillStyle = '#120a1c'; ctx.fillRect(px - 2, py - 2, s + 4, s + 6); }
      else { ctx.fillStyle = cols[r]; ctx.fillRect(px, py, s - 1, s - 1); ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.fillRect(px, py, s - 1, 1); } // 1px seams = "pieces"
    }
  }
}
function drawTitle() {
  drawBG((frame * 0.5) % 1200);
  ctx.fillStyle = 'rgba(10,4,30,.45)'; ctx.fillRect(0, 0, W, H);
  logo(W / 2, 40, 10);
  if ((frame >> 5) % 2) text(TOUCH ? 'TAP TO START' : 'PRESS J OR ENTER', W / 2, 140, 2, '#ff4', 'center');
  text('TEST LEVEL', W / 2, 166, 1, '#ccc', 'center');
  text('ET PROTOTYPE - LOCAL BUILD', W / 2, H - 10, 1, '#888', 'center');
}
function drawSelect() {
  ctx.fillStyle = '#140a2a'; ctx.fillRect(0, 0, W, H);
  for (let y = 0; y < H; y += 8) { ctx.fillStyle = (y / 8) % 2 ? '#1a0e34' : '#140a2a'; ctx.fillRect(0, y, W, 4); }
  text('CHOOSE YOUR FIGHTER', W / 2, 10, 2, '#fff', 'center');
  FIGHTERS.forEach((f, i) => {
    const x = 8 + i * 98, y = 34, on = i === selIdx;
    ctx.fillStyle = on ? f.col : '#3a2a5a'; ctx.fillRect(x - 2, y - 2, 94, 154);
    ctx.fillStyle = '#0c0618'; ctx.fillRect(x, y, 90, 150);
    ctx.fillStyle = on ? '#2a1a4a' : '#1a1030'; ctx.fillRect(x + 4, y + 4, 82, 70);
    ctx.save(); ctx.beginPath(); ctx.rect(x + 4, y + 4, 82, 70); ctx.clip(); ctx.translate(x + 45, y + 72); if (f.id === 'nordic') ctx.scale(0.88, 0.88); // taller sprite: fit the existing card
    drawFighter(f.id, { st: on ? (Math.floor(frame / 40) % 3 === 2 ? 'atk' : 'idle') : 'idle', anim: frame, z: 0, t: 0 }, 0, 0, 1, false);
    ctx.restore();
    text(f.name, x + 45, y + 80, 1, on ? '#ff4' : '#fff', 'center');
    text(f.sub, x + 45, y + 88, 1, '#aaa', 'center', null);
    [['POW', f.pow], ['SPD', Math.round(f.spd * 3 - 1)], ['RNG', f.rng]].forEach(([n, v], j) => { text(n, x + 6, y + 100 + j * 8, 1, '#ccc', 'left', null); for (let k = 0; k < 4; k++) { ctx.fillStyle = k < v ? f.col : '#333'; ctx.fillRect(x + 22 + k * 8, y + 100 + j * 8, 6, 5); } });
    text('SPECIAL', x + 45, y + 128, 1, '#8af', 'center', null);
    text(f.sp, x + 45, y + 137, 1, '#fff', 'center', null);
  });
  ctx.fillStyle = '#3a2a6a'; ctx.fillRect(150, 192, 100, 22); text(TOUCH ? 'TAP AGAIN / OK' : 'J = OK', 200, 199, 1, '#ff4', 'center');
}
function drawDiff() {
  ctx.fillStyle = '#140a2a'; ctx.fillRect(0, 0, W, H);
  text('< BACK', 6, 8, 1, '#aaa');
  text('PICK A MODE', W / 2, 16, 2, '#fff', 'center');
  const desc = { easy: ['FRIENDLY. ENEMIES WAIT THEIR TURN,', 'HIT SOFT. BIG HP REFILL AFTER WAVES.'], normal: ['THE REAL DEAL. YOU CAN LOSE,', 'BUT IT PLAYS FAIR.'], hard: ['A TEST. MORE LIZARDS, HARDER HITS,', 'TINY HP REFILL BETWEEN WAVES.'] };
  DIFFS.forEach((k, i) => { const d = DIFF[k], y = 48 + i * 46, on = i === diffIdx;
    ctx.fillStyle = on ? d.col : '#3a2a5a'; ctx.fillRect(68, y - 2, 264, 44); ctx.fillStyle = '#0c0618'; ctx.fillRect(70, y, 260, 40);
    text(d.name, 80, y + 6, 2, on ? d.col : '#fff'); text(desc[k][0], 80, y + 20, 1, '#ccc', 'left', null); text(desc[k][1], 80, y + 28, 1, '#ccc', 'left', null); });
  text(FIGHTERS[selIdx].name + ' READY', W / 2, H - 12, 1, FIGHTERS[selIdx].col, 'center');
}

// ---------- loop ----------
let last = performance.now(), acc = 0;
function loop(now) {
  acc += Math.min(100, now - last); last = now;
  while (acc >= 1000 / 60) { update(); acc -= 1000 / 60; }
  render(); requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
window.__pieces = { get cam() { return camX; }, showcase(g, scale) { const keep = ctx; ctx = g; g.imageSmoothingEnabled = false; g.fillStyle = '#2a1a44'; g.fillRect(0, 0, g.canvas.width, g.canvas.height);
    const poses = [['IDLE', { st: 'idle', anim: 0, z: 0 }], ['WALK', { st: 'walk', anim: 5, z: 0 }], ['ATTACK', { st: 'atk', anim: 0, z: 0, combo: 2 }], ['JUMP', { st: 'air', anim: 0, z: 2 }], ['HURT', { st: 'hurt', anim: 0, z: 0 }], ['SPECIAL', { st: 'spc', anim: 0, z: 0 }]];
    poses.forEach(([n, e], i) => { g.save(); g.translate(110 + i * 210, g.canvas.height - 30); g.scale(scale, scale); drawFighter('nordic', e, 0, 0, 1, false); g.restore(); });
    ctx = keep; }, get scene() { return scene; }, set scene(v) { scene = v; }, get player() { return player; }, get enemies() { return enemies; }, start(f = 0, d = 1) { selIdx = f; diffIdx = d; D = DIFF[DIFFS[d]]; F = FIGHTERS[f]; newGame(); scene = 'play'; }, setCam(x) { camX = x; } };
