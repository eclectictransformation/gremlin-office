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
let ac = null, muted = false, sfxBus = null, musicBus = null, noiseBuf = null, master = null;
// Levels (Nov 29 PM): the old mix was MUSIC_VOL 0.3 x voice levels of 0.016-0.07 = peaks ~0.02 on the lead,
// and most energy sat in a 40-140Hz kick + 73Hz bass that phone speakers can't reproduce -> "barely audible".
const MUSIC_VOL = 1.0, SFX_VOL = 1.6;
function buildAudioGraph(c) { // shared by the live game and the offline preview renderer
  master = c.createDynamicsCompressor(); // glue + stops clipping now that everything is louder
  master.threshold.value = -14; master.knee.value = 8; master.ratio.value = 4; master.attack.value = 0.004; master.release.value = 0.2;
  const out = c.createGain(); out.gain.value = 1.1; master.connect(out);
  const lim = c.createDynamicsCompressor(); // brickwall-ish safety limiter: loud but never clips
  lim.threshold.value = -3; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.08;
  out.connect(lim); lim.connect(c.destination);
  sfxBus = c.createGain(); sfxBus.gain.value = SFX_VOL; sfxBus.connect(master);
  musicBus = c.createGain(); musicBus.gain.value = muted ? 0 : MUSIC_VOL; musicBus.connect(master);
  noiseBuf = c.createBuffer(1, c.sampleRate * 0.5, c.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
function audioInit() { // only ever called from a user gesture (iOS rule)
  if (!ac) {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (_) {} // iOS 17+: don't let the ringer switch silence Web Audio
    ac = new (window.AudioContext || window.webkitAudioContext)();
    buildAudioGraph(ac);
  }
  if (ac.state !== 'running' && !document.hidden) ac.resume();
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
function setMuted(m) { muted = m; if (ac) { musicBus.gain.setTargetAtTime(m ? 0 : MUSIC_VOL, ac.currentTime, 0.03); if (!m && !Music.playing) Music.play(Music.wanted); } const b = document.getElementById('bM'); if (b) b.textContent = m ? 'SOUND OFF' : 'SOUND ON'; }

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
    leadVoice: { type: 'fm', ratio: 2, index: 1.8, vol: 0.2, echo: 0.35 },
    arp: { vol: 0.055, oct: 12 }, pad: { vol: 0.04, cutoff: 1800 }, bass: { vol: 0.17, cut: 1200, wave: 'sawtooth' },
    mix: { kick: 0.42, snare: 0.26, hat: 0.075, open: 0.06 },
  },
  // Stage 2 "Deck 7" space station — E minor, slower float, big echo arp, sparse lead. Same loudness as downtown.
  station: {
    bpm: 108,
    chords: [[40,[64,67,71]],[36,[60,64,67]],[38,[62,66,69]],[35,[59,62,66]], [40,[64,67,71]],[33,[57,60,64]],[36,[60,64,67]],[35,[59,63,66]]],
    lead: [
      [[0,76,6],[6,79,2],[8,83,8]],
      [[0,84,4],[4,83,4],[8,79,8]],
      [[0,81,6],[6,78,2],[8,74,4],[12,76,4]],
      [[0,78,12],[12,79,4]],
      [[0,88,4],[4,86,4],[8,83,8]],
      [[0,84,6],[6,81,2],[8,76,8]],
      [[0,79,4],[4,81,4],[8,83,4],[12,84,4]],
      [[0,83,8],[8,87,8]],
    ],
    drums: { kick: 'x.......x.x.....', snare: '....x.......x...', hat: '..x...x...x...x.', open: '......x.......x.' },
    leadVoice: { type: 'fm', ratio: 3, index: 1.2, vol: 0.19, echo: 0.5 },
    arp: { vol: 0.065, oct: 12 }, pad: { vol: 0.05, cutoff: 2200 }, bass: { vol: 0.16, cut: 900, wave: 'square' },
    mix: { kick: 0.4, snare: 0.22, hat: 0.07, open: 0.055 },
  },
  // Station "creepy zones": same family (same tempo, root and bar grid, so it crossfades in phase) but darker:
  // flattened/diminished chords, lead dropped an octave and thinned out, heartbeat kick, no snare, ticking hats, colder pad.
  station_creepy: {
    bpm: 108,
    chords: [[40,[64,67,70]],[36,[60,63,66]],[38,[62,65,68]],[35,[59,62,65]], [40,[64,67,70]],[33,[57,60,63]],[36,[60,63,66]],[35,[59,62,65]]],
    lead: [
      [[0,64,8],[12,63,4]],
      [[0,60,12]],
      [[4,62,4],[8,58,8]],
      [[0,59,16]],
      [[0,71,6],[8,70,8]],
      [[0,67,12]],
      [[4,66,4],[8,63,8]],
      [[0,64,8],[8,63,8]],
    ],
    drums: { kick: 'x..x............', snare: '................', hat: '.......x.......x', open: '............x...' },
    leadVoice: { type: 'fm', ratio: 3.5, index: 2.4, vol: 0.2, echo: 0.65 },
    arp: { vol: 0.05, oct: 24, sparse: true }, pad: { vol: 0.06, cutoff: 900 }, bass: { vol: 0.17, cut: 600, wave: 'triangle' },
    mix: { kick: 0.45, snare: 0, hat: 0.06, open: 0.07 },
  },
  // underground: { ... }  <- future reptile-tunnel stage drops in here
};
// One MusicPlayer per playing track, each with its own gain so two can overlap during a crossfade.
function MusicPlayer(track, startT, startStep) {
  this.track = track; this.step = startStep || 0; this.nextT = startT; this.timer = null;
  this.bus = ac.createGain(); this.bus.gain.value = 1; this.bus.connect(musicBus);
  this.delay = ac.createDelay(1); const fb = ac.createGain(), lp = ac.createBiquadFilter(), wet = ac.createGain();
  lp.type = 'lowpass'; lp.frequency.value = 2200; fb.gain.value = 0.38; wet.gain.value = 0.6; this.delay.delayTime.value = (60 / track.bpm) * 0.75; // dotted-8th echo
  this.delay.connect(lp); lp.connect(fb); fb.connect(this.delay); lp.connect(wet); wet.connect(this.bus);
}
MusicPlayer.prototype = {
  start() { this.timer = setInterval(() => this.tick(), 25); }, // lookahead scheduler: light on phones
  stop() { if (this.timer) clearInterval(this.timer); this.timer = null; },
  tick() {
    if (!ac || ac.state !== 'running') return;
    const T = this.track, sd = 60 / T.bpm / 4;
    if (this.nextT < ac.currentTime - 0.5) this.nextT = ac.currentTime + 0.05; // resumed after a pause: don't machine-gun missed notes
    while (this.nextT < ac.currentTime + 0.12) { this.playStep(this.step, this.nextT, sd); this.step = (this.step + 1) % (T.chords.length * 16); this.nextT += sd; }
  },
  playStep(i, t, sd) {
    const T = this.track, bar = (i / 16) | 0, st = i % 16, [root, ch] = T.chords[bar];
    const D = T.drums, X = T.mix;
    if (D.kick[st] === 'x') this.kick(t, X.kick);
    if (X.snare && D.snare[st] === 'x' && !(st === 15 && bar % 2 === 0)) this.noise(t, 0.13, 1800, 'bandpass', X.snare);
    if (D.hat[st] === 'x') this.noise(t, 0.03, 8000, 'highpass', X.hat);
    if (D.open[st] === 'x' && bar >= 4) this.noise(t, 0.16, 7000, 'highpass', X.open);
    if (st % 2 === 0) this.tone(t, mtof(root + 12 + (st % 8 === 6 ? 12 : 0)), sd * 1.6, T.bass.wave, T.bass.vol, T.bass.cut); // driving bass 8ths, an octave up so phone speakers carry it
    if (!T.arp.sparse || st % 4 === 0) this.tone(t, mtof(ch[st % 3] + T.arp.oct + (st % 6 >= 3 ? 12 : 0)), sd * 0.9, 'triangle', T.arp.vol, 4000, true); // sparkle arp -> echo
    if (st === 0) for (const n of ch) { this.pad(t, mtof(n), sd * 16, T.pad); }
    for (const [s0, n, len] of T.lead[bar]) if (s0 === st) this.fm(t, mtof(n), sd * len, T.leadVoice);
  },
  out(g, echo) { g.connect(this.bus); if (echo && this.delay) { const s = ac.createGain(); s.gain.value = echo; g.connect(s); s.connect(this.delay); } },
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
    const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = 5.5; lg.gain.value = f * 0.006; lfo.connect(lg); lg.connect(c.frequency); // vibrato for "space"
    c.connect(g); this.out(g, V.echo); [c, m, lfo].forEach(o => { o.start(t); o.stop(t + d + 0.03); });
  },
  pad(t, f, d, P) {
    const g = ac.createGain(), lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = P.cutoff;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(P.vol, t + 0.5); g.gain.setValueAtTime(P.vol, t + d - 0.3); g.gain.linearRampToValueAtTime(0, t + d);
    for (const det of [-7, 7]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det; o.connect(lp); o.start(t); o.stop(t + d + 0.05); }
    lp.connect(g); this.out(g, 0.3);
  },
  kick(t, v) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(180, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.12);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18); o.connect(g); g.connect(this.bus); o.start(t); o.stop(t + 0.2);
    this.noise(t, 0.012, 3000, 'bandpass', v * 0.5); }, // click so the kick is audible on phone speakers
  noise(t, d, f, type, v) { const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseBuf; fl.type = type; fl.frequency.value = f;
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d); s.connect(fl); fl.connect(g); g.connect(this.bus); s.start(t); s.stop(t + d + 0.02); },
};
// Music manager. A stage calls Music.play('name'); zones can call Music.play('variant', 1.5) to crossfade in phase.
const Music = {
  wanted: 'downtown', playing: false, cur: null, curName: null, old: [],
  get track() { return this.cur && this.cur.track; },
  play(name, fade = 0) {
    this.wanted = name; if (!ac || muted) return;
    if (this.curName === name && this.playing) return;
    const T = TRACKS[name]; if (!T) return;
    const prev = this.cur; let t0 = ac.currentTime + 0.08, step = 0;
    if (prev && fade && prev.track.bpm === T.bpm && prev.track.chords.length === T.chords.length) { t0 = prev.nextT; step = prev.step; } // same grid: stay in phase
    const p = new MusicPlayer(T, t0, step); p.start(); this.cur = p; this.curName = name; this.playing = true;
    const now = ac.currentTime;
    if (prev) {
      if (fade) { p.bus.gain.setValueAtTime(0.0001, now); p.bus.gain.linearRampToValueAtTime(1, now + fade);
        prev.bus.gain.setValueAtTime(prev.bus.gain.value, now); prev.bus.gain.linearRampToValueAtTime(0.0001, now + fade);
        setTimeout(() => prev.stop(), fade * 1000 + 300); }
      else prev.stop();
    }
  },
  stop() { if (this.cur) this.cur.stop(); this.cur = null; this.curName = null; this.playing = false; },
};
Music.renderOffline = async function (name, loops = 2, withHits = true) { // preview: same code path, rendered to a WAV (used by the test script)
  const T = TRACKS[name], sd = 60 / T.bpm / 4, steps = T.chords.length * 16, sr = 44100, len = Math.ceil((steps * loops * sd + 2) * sr);
  const keep = [ac, master, sfxBus, musicBus, noiseBuf, muted];
  const off = new OfflineAudioContext(1, len, sr); ac = off; muted = false; buildAudioGraph(off);
  const mp = new MusicPlayer(T, 0.05, 0);
  for (let i = 0; i < steps * loops; i++) mp.playStep(i % steps, 0.05 + i * sd, sd);
  if (withHits) for (let k = 0; k < 6; k++) { const t = 4 + k * 1.3, o = off.createOscillator(), g = off.createGain(); o.type = 'square'; o.frequency.value = 220; g.gain.setValueAtTime(0.05, t); g.gain.linearRampToValueAtTime(0, t + 0.05); o.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + 0.06); } // a few "hit" SFX for level comparison
  const buf = await off.startRendering(); const ch = buf.getChannelData(0);
  [ac, master, sfxBus, musicBus, noiseBuf, muted] = keep;
  let peak = 0, sum = 0; for (const v of ch) { peak = Math.max(peak, Math.abs(v)); sum += v * v; }
  const n = ch.length, out = new DataView(new ArrayBuffer(44 + n * 2)); const W2 = (o, s) => { for (let i = 0; i < s.length; i++) out.setUint8(o + i, s.charCodeAt(i)); };
  W2(0, 'RIFF'); out.setUint32(4, 36 + n * 2, true); W2(8, 'WAVEfmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true);
  out.setUint32(24, sr, true); out.setUint32(28, sr * 2, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true); W2(36, 'data'); out.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, ch[i])) * 32767, true);
  let bin = ''; const u8 = new Uint8Array(out.buffer); for (let i = 0; i < u8.length; i += 32768) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 32768));
  return { b64: btoa(bin), peak, rms: Math.sqrt(sum / n), secs: n / sr };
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
const ENEMY = { // ai: melee | ranged | boss ; hop: can jump onto boxes
  grunt:    { hp:30,  dmg:8,  spd:0.75, reach:20, wind:18, cd:80,  pieces:3,  score:100,  scale:1,    ai:'melee',  hop:true },
  spitter:  { hp:24,  dmg:7,  spd:0.65, reach:0,  wind:26, cd:120, pieces:4,  score:150,  scale:1,    ai:'ranged' },
  brute:    { hp:200, dmg:16, spd:0.45, reach:36, wind:40, cd:110, pieces:14, score:1000, scale:1.35, ai:'boss', armor:true },
  worm:     { hp:28,  dmg:8,  spd:0.8,  reach:20, wind:16, cd:80,  pieces:3,  score:120,  scale:1,    ai:'melee',  hop:true },
  spitworm: { hp:22,  dmg:7,  spd:0.65, reach:0,  wind:26, cd:120, pieces:4,  score:160,  scale:1,    ai:'ranged' },
  tim:      { hp:460, dmg:11, spd:0.55, reach:34, wind:30, cd:90,  pieces:20, score:3000, scale:1.3,  ai:'tim', armor:true, name:'SPACE WORM TIM' }, // station end boss (original)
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
let ROT = 0; // set by lyingRot() right before a flush: knocked-down / KO bodies lie flat
function lyingRot(e) {
  if (e.st === 'down' || e.st === 'dead' || e.st === 'ko') { const air = e.z > groundAt(e.x || 0, e.d || 0) + 1; return -e.face * Math.PI / 2 * (air ? Math.min(1, (e.t || 0) / 12) : 1); }
  if (e.st === 'getup') return -e.face * Math.PI / 2 * Math.max(0, 1 - e.t / 16);
  return 0;
}
function flush(sx, sy, face, scale = 1, flash = false, alpha = 1) {
  ctx.save(); ctx.globalAlpha = alpha; ctx.translate(sx, sy - (ROT ? Math.abs(Math.sin(ROT)) * 6 * scale : 0)); if (ROT) ctx.rotate(ROT); ctx.scale(face * scale, scale); ROT = 0;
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
  if (e.st === 'climb') return { sw: ((e.z >> 2) % 2) ? 2 : -2, bob: (e.z >> 2) % 2, arm: 1, air: false, hurt: false, wind: false, spc: false };
  return { sw: Math.round(walk * 3), bob, arm, air: e.z > (e.gh || 0) + 0.5 && e.st !== 'down', hurt: e.st === 'hurt' || e.st === 'stun', wind: e.st === 'wind', spc: e.st === 'spc' };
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
  const rot = lyingRot(e);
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
  ROT = rot; flush(sx, sy, face, ACTOR, flash, alpha);
}
function drawEnemy(e, sx, sy, face, flash, alpha) {
  const rot = lyingRot(e); if (e.st === 'hurt' && e.t < 6) sx += (e.t % 4 < 2 ? 1 : -1); // flinch shake
  if (WORMS[e.type]) { WORMS[e.type](e, pose(e)); ROT = rot; return flush(sx, sy, face, ENEMY[e.type].scale * ACTOR, flash, alpha); }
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
  ROT = rot; flush(sx, sy, face, ENEMY[e.type].scale * ACTOR, flash, alpha);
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

// ---------- station sprites (original, code-drawn) ----------
// Space worms: segmented violet worms that stand up like cobras, one eye-stalk, a round toothy mouth.
function wormBody(e, k, body, belly, spot, eye) {
  const a = e.anim || 0, lunge = k.arm ? 6 : 0, rear = k.wind ? -3 : 0;
  const segs = 6;
  for (let i = 0; i < segs; i++) { // bottom coil -> neck
    const w = 13 - i, y = -5 - i * 5, wig = Math.round(Math.sin(a * 0.22 + i * 0.9) * (k.hurt ? 2.5 : 1.4)) + Math.round((lunge + rear) * i / segs);
    P(-w / 2 + wig - (i === 0 ? 3 : 0), y, w + (i === 0 ? 6 : 0), 6, body); P(-w / 2 + wig + 2, y + 1, Math.max(2, w - 6), 3, belly);
    if (i % 2) P(-w / 2 + wig + 1, y + 2, 2, 2, spot);
  }
  const hx = Math.round(Math.sin(a * 0.22 + 6 * 0.9) * 1.4) + lunge + rear;
  P(-5 + hx, -42, 13, 11, body); // head
  P(4 + hx, -40 + (k.arm ? -1 : 0), 6, k.arm ? 9 : 6, '#2a0a1a'); // round mouth
  P(5 + hx, -40 + (k.arm ? -1 : 0), 1, 1, '#fff'); P(8 + hx, -40 + (k.arm ? -1 : 0), 1, 1, '#fff'); P(5 + hx, (k.arm ? -33 : -36), 1, 1, '#fff'); P(8 + hx, (k.arm ? -33 : -36), 1, 1, '#fff'); // teeth
  P(-1 + hx, -49, 2, 7, body); P(-3 + hx, -53, 6, 5, eye); P(0 + hx, -52, 2, 2, '#111'); // eye stalk
}
const WORMS = {
  worm: (e, k) => wormBody(e, k, '#8a5ad0', '#c9a8f0', '#f6c', '#ff4'),
  spitworm: (e, k) => { wormBody(e, k, '#e8822a', '#f8c890', '#7f3', '#bff'); if (k.wind) P(5, -40, 6 + ((e.t >> 2) % 2), 4, '#9f4'); }, // goo bubbling in its mouth
  // SPACE WORM TIM: pink worm with a walrus moustache inside a glass bubble helmet, riding a mustard/olive janitor mech
  // with a green foam tank and hose, hazard stripes, claw hands. (Deliberately not the classic hero suit/head/blaster.)
  tim: (e, k) => {
    const a = e.anim || 0, b = k.bob, crouch = k.wind && e.move === 'flop' ? 3 : 0, stomp = k.sw;
    const MU = '#e0a82a', MD = '#b07e18', OL = '#6e7a3a', GR = '#4cbf6a', ST = '#9aa0b0';
    P(-17, -38 + b + crouch, 6, 18, GR); P(-16, -44 + b + crouch, 3, 6, '#888'); P(-16, -46 + b + crouch, 3, 2, (a >> 3) % 2 ? '#ccc' : '#999'); // foam tank + exhaust
    P(-9 - stomp, -16 + crouch, 6, 11, OL); P(3 + stomp, -16 + crouch, 6, 11, OL);              // piston legs
    P(-11 - stomp, -6, 9, 6, MD); P(2 + stomp, -6, 10, 6, MD); P(-11 - stomp, -2, 9, 2, '#333'); P(2 + stomp, -2, 10, 2, '#333'); // big boots
    P(-12, -38 + b + crouch, 24, 23, MU);                                                         // chunky body
    for (let i = 0; i < 6; i++) P(-12 + i * 4, -19 + b + crouch, 2, 3, i % 2 ? '#222' : '#fd4');  // hazard band
    P(-4, -34 + b + crouch, 8, 8, '#9fe8ff'); P(-3, -31 + b + crouch, 6, 2, '#f59ab0');        // porthole with his tail coiled inside
    P(-15, -41 + b + crouch, 8, 7, MD); P(8, -41 + b + crouch, 8, 7, MD);                      // shoulder pads
    P(-6, -42 + b + crouch, 12, 3, ST);                                                          // collar ring
    // glass bubble helmet + worm head
    P(-5, -62 + b + crouch, 10, 2, 'rgba(170,230,255,0.38)'); P(-7, -60 + b + crouch, 14, 2, 'rgba(170,230,255,0.38)'); P(-8, -58 + b + crouch, 16, 14, 'rgba(170,230,255,0.38)'); P(-7, -44 + b + crouch, 14, 2, 'rgba(170,230,255,0.38)'); // glass dome
    P(-3, -58 + b + crouch, 7, 15, '#f08aa0'); P(-3, -53 + b + crouch, 7, 1, '#c86078'); P(-3, -48 + b + crouch, 7, 1, '#c86078');
    P(-2, -57 + b + crouch, 3, 3, '#fff'); P(2, -57 + b + crouch, 3, 3, '#fff'); P(-1, -56 + b + crouch, 1, 1, '#000'); P(3, -55 + b + crouch, 1, 1, '#000'); // googly eyes (mismatched)
    P(-4, -52 + b + crouch, 9, 2, '#7a4a20'); P(-5, -51 + b + crouch, 2, 2, '#7a4a20'); P(4, -51 + b + crouch, 2, 2, '#7a4a20'); // walrus moustache
    P(4, -59 + b + crouch, 2, 5, '#fff');                                                        // glass glint
    // claw arm + foam hose nozzle
    const ext = k.arm || (k.wind && e.move === 'hose') ? 6 : 0;
    P(10, -36 + b + crouch, 5, 10, ST); P(12 + ext, -27 + b + crouch, 7, 4, ST); P(18 + ext, -29 + b + crouch, 3, 3, '#555'); P(18 + ext, -24 + b + crouch, 3, 3, '#555');
    P(-12, -24 + b + crouch, 26 + ext, 2, GR);                                                   // hose from tank to nozzle
    P(14 + ext, -27 + b + crouch, 10, 4, '#ddd'); P(23 + ext, -29 + b + crouch, 3, 8, '#bbb');
    if (k.wind && e.move === 'hose') P(26 + ext, -27 + b + crouch, 3 + ((e.t >> 2) % 3), 4, '#eff'); // foam building up
    if (k.wind && e.move === 'charge') P(-19, -30 + b, 3, 3, (e.t >> 1) % 2 ? '#fff' : '#f84');  // engine revving
  },
};
// Station back wall: hull panels, portholes with Earth + stars, neon strips, pipes, worm holes, deck signs.
const STATION = mk(2340, GROUND, g => {
  g.fillStyle = '#0c0c24'; g.fillRect(0, 0, 2340, GROUND);
  g.fillStyle = '#16163a'; g.fillRect(0, 22, 2340, GROUND - 22);
  for (let x = 0; x < 2340; x += 48) { g.fillStyle = '#24245a'; g.fillRect(x, 22, 1, GROUND - 22); for (let y = 30; y < GROUND; y += 24) { g.fillStyle = '#3a3a7a'; g.fillRect(x + 3, y, 1, 1); g.fillRect(x + 44, y, 1, 1); } }
  for (let wx = 120; wx < 2300; wx += 380) { // portholes
    g.fillStyle = '#3a3a6a'; g.fillRect(wx - 3, 31, 126, 62); g.fillStyle = '#050518'; g.fillRect(wx, 34, 120, 56);
    for (let i = 0; i < 40; i++) { g.fillStyle = rnd() > 0.6 ? '#fff' : '#8af'; g.fillRect(wx + (rnd() * 120) | 0, 34 + (rnd() * 56) | 0, 1, 1); }
    if ((wx / 380 | 0) % 2 === 0) { for (let r = 0; r < 26; r++) { const hw = Math.sqrt(70 * 70 - (70 - r) * (70 - r)) | 0; g.fillStyle = r < 3 ? '#9cf' : (r % 7 < 3 ? '#3c9a5a' : '#2a6ad8'); g.fillRect(wx + 60 - hw, 90 - r, hw * 2, 1); } g.fillStyle = '#050518'; g.fillRect(wx - 30, 34, 30, 60); g.fillRect(wx + 120, 34, 40, 60); }
    else { g.fillStyle = '#2a1848'; g.fillRect(wx + 20, 56, 80, 5); g.fillRect(wx + 36, 52, 48, 4); g.fillStyle = '#7ff'; for (let x = wx + 24; x < wx + 96; x += 7) g.fillRect(x, 59, 2, 1); }
    g.fillStyle = '#6a6aa0'; g.fillRect(wx - 3, 31, 126, 2); g.fillRect(wx - 3, 91, 126, 2);
  }
  g.fillStyle = '#3a4a6a'; g.fillRect(0, 112, 2340, 6); g.fillRect(0, 122, 2340, 4); g.fillStyle = '#5a6a8a'; g.fillRect(0, 112, 2340, 1); g.fillRect(0, 122, 2340, 1); // pipes
  for (let x = 60; x < 2340; x += 230) { g.fillStyle = '#3a4a6a'; g.fillRect(x, 22, 6, 90); g.fillStyle = '#5a6a8a'; g.fillRect(x, 22, 1, 90); }
  g.fillStyle = '#f4c'; g.fillRect(0, 24, 2340, 2); g.fillStyle = '#4ff'; g.fillRect(0, GROUND - 6, 2340, 2);   // neon strips (same colour language)
  for (const [x, t, c] of [[40, 'DECK 7', '#4ff'], [520, 'HYDROPONICS', '#7f6'], [900, 'SHOCK FLOOR', '#f84'], [1380, 'CARGO BAY C', '#fd4'], [1880, 'JANITORIAL', '#f4c']]) {
    g.fillStyle = '#0a0a1a'; g.fillRect(x - 3, 98, t.length * 8 + 6, 12); ctxSwap(g, () => text(t, x, 100, 2, c, 'left', '#000')); }
  for (const x of [560, 760, 1450, 1650]) { g.fillStyle = '#0a0410'; g.fillRect(x, 128, 22, 14); g.fillRect(x + 3, 126, 16, 2); g.fillStyle = '#7f6'; g.fillRect(x - 4, 140, 30, 2); g.fillRect(x + 6, 120, 2, 8); g.fillStyle = '#fff'; for (let i = 0; i < 5; i++) g.fillRect(x + 3 + i * 4, 128, 1, 2); } // worm holes + slime
  for (const x of [930, 1330, 1830]) { for (let y = 26; y < GROUND; y += 8) { g.fillStyle = (y / 8 | 0) % 2 ? '#222' : '#fd4'; g.fillRect(x, y, 6, 8); } } // bulkhead frames
});
function drawStationBG(cx) {
  ctx.drawImage(STATION, -Math.floor(cx), 0);
  for (let x = 10 - (cx % 96); x < W; x += 96) { ctx.fillStyle = ((frame >> 5) + Math.floor((x + cx) / 96)) % 3 ? '#4ff' : '#f4c'; ctx.fillRect(Math.floor(x), 19, 6, 2); } // blinking ceiling lights
  ctx.fillStyle = '#34345a'; ctx.fillRect(0, GROUND - 2, W, H - GROUND + 2);                  // metal floor
  ctx.fillStyle = '#2a2a4a'; for (let x = -(cx % 24); x < W; x += 24) ctx.fillRect(Math.floor(x), GROUND - 2, 1, H); for (let y = GROUND + 10; y < H; y += 12) ctx.fillRect(0, y, W, 1);
  ctx.fillStyle = '#4a4a78'; for (let x = -(cx % 24) + 2; x < W; x += 24) for (let y = GROUND + 4; y < H; y += 12) ctx.fillRect(Math.floor(x), y, 1, 1);
  for (let x = -(cx % 16); x < W; x += 16) { ctx.fillStyle = '#fd4'; ctx.fillRect(Math.floor(x), GROUND - 2, 8, 3); ctx.fillStyle = '#222'; ctx.fillRect(Math.floor(x) + 8, GROUND - 2, 8, 3); } // hazard edge
  ctx.fillStyle = 'rgba(80,255,255,.25)'; for (let x = -(cx % 40); x < W; x += 40) ctx.fillRect(Math.floor(x), GROUND + 44, 20, 1);
}
function drawCreepy(cx) { // darker lights + red emergency pulse in creepy zones
  const S = STAGE(); if (!S.creepy) return;
  for (const [a, b] of S.creepy) { const x0 = a - cx, x1 = b - cx; if (x1 < 0 || x0 > W) continue;
    const pulse = 0.08 + 0.06 * Math.sin(frame * 0.05); ctx.fillStyle = 'rgba(4,0,16,.42)'; ctx.fillRect(Math.max(0, x0), 0, Math.min(W, x1) - Math.max(0, x0), H);
    ctx.fillStyle = `rgba(255,30,60,${pulse.toFixed(3)})`; ctx.fillRect(Math.max(0, x0), 0, Math.min(W, x1) - Math.max(0, x0), H);
    if ((frame >> 3) % 9 === 0) { ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(Math.max(0, x0), 0, Math.min(W, x1) - Math.max(0, x0), H); } } // light flicker
}
function drawLadder(b, cx) { // original pixel ladder on the box's front face: 2 rails, rungs every 6 px, handrail hoops over the top
  const lx = Math.round(b.ladder - cx), base = GROUND + b.d1 + 1, top = base - b.h - 9, st = b.kind === 'mtower';
  const rail = st ? '#c8d4e0' : '#d84a2a', rung = st ? '#fd4' : '#e8a070';
  ctx.fillStyle = '#120a1c'; ctx.fillRect(lx - 7, top - 1, 3, base - top + 1); ctx.fillRect(lx + 4, top - 1, 3, base - top + 1);
  for (let y = base - 4; y > top + 2; y -= 6) ctx.fillRect(lx - 6, y - 1, 12, 3);
  ctx.fillStyle = rail; ctx.fillRect(lx - 6, top, 1, base - top); ctx.fillRect(lx + 5, top, 1, base - top);
  ctx.fillStyle = rung; for (let y = base - 4; y > top + 2; y -= 6) ctx.fillRect(lx - 5, y, 10, 1);
  if (st) { ctx.fillStyle = '#fd4'; ctx.fillRect(lx - 8, base - 2, 16, 2); ctx.fillStyle = '#222'; for (let i = 0; i < 16; i += 4) ctx.fillRect(lx - 8 + i, base - 2, 2, 2); }
  if ((frame >> 5) % 2 && !player.lad) { ctx.fillStyle = '#fff'; ctx.fillRect(lx - 1, base - 12, 2, 1); ctx.fillRect(lx - 2, base - 11, 4, 1); } // little "climb" hint arrow
}
function drawBox(b, cx) {
  const x = Math.round(b.x0 - cx), w = b.x1 - b.x0, dep = b.d1 - b.d0, topY = GROUND + b.d0 - b.h, frontY = GROUND + b.d1 - b.h;
  if (x > W || x + w < 0) return;
  const C = { dumpster: ['#4a9a5a', '#2a5a3a', '#1e4028'], steel: ['#a8aec4', '#6a7090', '#4a5070'], dock: ['#9a8aaa', '#6a5a7a', '#4a3a5a'], cargo: ['#5a6aa0', '#33406a', '#232c4a'], catwalk: ['#6a6a98', '#3a3a5a', '#2a2a40'], scaffold: ['#b07a3a', '#6a4a2a', '#3a2818'], mtower: ['#5a7088', '#2e3e52', '#1c2836'] }[b.kind];
  ctx.fillStyle = 'rgba(10,0,20,.45)'; ctx.fillRect(x + 2, GROUND + b.d1, w, 3);
  ctx.fillStyle = '#120a1c'; ctx.fillRect(x - 1, topY - 1, w + 2, dep + b.h + 2);
  ctx.fillStyle = C[0]; ctx.fillRect(x, topY, w, dep);
  ctx.fillStyle = C[1]; ctx.fillRect(x, frontY, w, b.h);
  ctx.fillStyle = C[2]; ctx.fillRect(x, frontY, w, 1); ctx.fillRect(x, frontY, 1, b.h); ctx.fillRect(x + w - 1, frontY, 1, b.h);
  if (b.kind === 'steel') { ctx.fillStyle = C[2]; for (let i = 0; i < b.h; i++) { ctx.fillRect(x + Math.round(i * w / b.h), frontY + i, 1, 1); ctx.fillRect(x + w - 1 - Math.round(i * w / b.h), frontY + i, 1, 1); } }
  if (b.kind === 'dumpster') { ctx.fillStyle = '#1e4028'; ctx.fillRect(x, topY + 2, w, 1); ctx.fillStyle = '#ddd'; ctx.fillRect(x + 4, frontY + 4, 10, 4); }
  if (b.kind === 'dock') { ctx.fillStyle = '#fd4'; for (let i = 0; i < w; i += 8) ctx.fillRect(x + i, frontY, 4, 2); }
  if (b.kind === 'cargo') { for (let i = 0; i < w; i += 8) { ctx.fillStyle = (i / 8) % 2 ? '#222' : '#fd4'; ctx.fillRect(x + i, frontY + b.h - 4, Math.min(8, w - i), 3); } ctx.fillStyle = (frame >> 4) % 2 ? '#4ff' : '#2aa'; ctx.fillRect(x + 3, frontY + 3, 3, 2); }
  if (b.kind === 'scaffold') { // construction scaffold: planks on top, cross-braced pipe frame
    ctx.fillStyle = '#c8924a'; for (let i = 0; i < w; i += 9) ctx.fillRect(x + i, topY, 7, dep);
    ctx.fillStyle = '#2a1a10'; ctx.fillRect(x + 2, frontY + 3, w - 4, b.h - 3);
    ctx.fillStyle = '#e8803a'; ctx.fillRect(x, frontY, 3, b.h); ctx.fillRect(x + w - 3, frontY, 3, b.h); ctx.fillRect(x, frontY, w, 3); ctx.fillRect(x, frontY + (b.h >> 1), w, 2);
    for (let i = 0; i < b.h - 4; i++) { ctx.fillRect(x + 3 + Math.round(i * (w - 6) / (b.h - 4)), frontY + 3 + i, 1, 1); }
    ctx.fillStyle = '#fd4'; ctx.fillRect(x + w - 22, frontY + 8, 18, 6); ctx.fillStyle = '#222'; ctx.fillRect(x + w - 20, frontY + 10, 14, 2); }
  if (b.kind === 'mtower') { // maintenance tower: riveted plates, warning light, vent
    ctx.fillStyle = C[2]; for (let j = 8; j < b.h; j += 12) ctx.fillRect(x, frontY + j, w, 1);
    ctx.fillStyle = '#8aa0b8'; for (let j = 4; j < b.h; j += 12) for (let i = 4; i < w; i += 10) ctx.fillRect(x + i, frontY + j, 1, 1);
    ctx.fillStyle = (frame >> 3) % 2 ? '#f44' : '#822'; ctx.fillRect(x + w - 8, topY - 3, 4, 3);
    ctx.fillStyle = '#12202c'; ctx.fillRect(x + w - 20, frontY + 18, 14, 10); ctx.fillStyle = C[1]; for (let i = 0; i < 4; i++) ctx.fillRect(x + w - 20, frontY + 19 + i * 2.5, 14, 1); }
  if (b.ladder != null) drawLadder(b, cx);
  if (b.kind === 'catwalk') { ctx.fillStyle = '#5a5a88'; for (let i = 2; i < w; i += 5) ctx.fillRect(x + i, topY, 1, dep); ctx.fillStyle = '#4ff'; ctx.fillRect(x, frontY + 2, w, 1); ctx.fillStyle = C[1]; ctx.fillRect(x, frontY, w, b.h); ctx.fillStyle = '#16163a'; ctx.fillRect(x + 4, frontY + 4, w - 8, b.h - 4); ctx.fillStyle = C[1]; for (let i = 8; i < w - 8; i += 20) ctx.fillRect(x + i, frontY + 4, 3, b.h - 4); }
}
function drawTrap(cx) {
  if (!trap) return;
  const T = trap;
  // wall panel: 5 columns x 3 rows, rows coloured like the floor lanes (top row = back lane)
  const px = T.panelX - cx, py = 50;
  ctx.fillStyle = '#120a1c'; ctx.fillRect(px - 3, py - 13, 74, 62); ctx.fillStyle = '#2a2a50'; ctx.fillRect(px - 2, py - 12, 72, 60);
  text('WATCH', px + 35, py - 9, 1, '#fd4', 'center');
  for (let c = 0; c < T.cols; c++) { text(String(c + 1), px + 6 + c * 14, py - 1, 1, '#aaa', 'center', null);
    for (let l = 0; l < 3; l++) { const on = !T.solved && panelCell(c) === l; ctx.fillStyle = '#0a0a1a'; ctx.fillRect(px + 1 + c * 14, py + 6 + l * 13, 11, 10); ctx.fillStyle = on ? LANE_COL[l] : '#33335a'; ctx.fillRect(px + 2 + c * 14, py + 7 + l * 13, 9, 8); if (on) { ctx.fillStyle = '#fff'; ctx.fillRect(px + 3 + c * 14, py + 8 + l * 13, 2, 2); } } }
  // floor plates
  for (let c = 0; c < T.cols; c++) for (let l = 0; l < 3; l++) {
    const x = Math.round(T.x0 + c * T.colW - cx), y = GROUND + l * (DEPTH / 3), h = DEPTH / 3 - 1;
    if (x > W || x + T.plate < 0) continue;
    const flash = T.flash && T.flash.c === c && T.flash.l === l && (T.flash.t >> 1) % 2, safeLit = T.lit[c] && T.path[c] === l;
    ctx.fillStyle = '#120a1c'; ctx.fillRect(x - 1, y, T.plate + 2, h + 1);
    ctx.fillStyle = flash ? '#fff' : safeLit ? '#2a6a4a' : '#3a2a4a'; ctx.fillRect(x, y + 1, T.plate, h - 1);
    ctx.fillStyle = LANE_COL[l]; ctx.fillRect(x, y + 1, 3, h - 1); // lane colour strip
    ctx.fillStyle = 'rgba(255,60,80,.35)'; ctx.fillRect(x + 4, y + 3, T.plate - 6, 1); ctx.fillRect(x + 4, y + h - 3, T.plate - 6, 1); // shock seams (same on every plate)
    if (!T.solved && ((frame + c * 13 + l * 7) % 97) < 3) { ctx.fillStyle = '#bff'; ctx.fillRect(x + 8 + ((frame * 3) % 14), y + 4, 2, 2); } // random sparks on ALL plates
  }
  for (let c = 0; c <= T.cols; c++) { const x = Math.round(T.x0 + c * T.colW - T.seam - cx); ctx.fillStyle = '#5a5a80'; ctx.fillRect(x, GROUND, T.seam, DEPTH); ctx.fillStyle = '#7a7aa8'; ctx.fillRect(x + 1, GROUND, 1, DEPTH); } // safe rails
  // gate + exit door
  const gx = T.x0 - 12 - cx;
  if (!T.on && !T.solved) { ctx.fillStyle = (frame >> 2) % 2 ? '#4ff' : '#2cc'; for (let d = 0; d < DEPTH; d += 4) ctx.fillRect(Math.round(gx + d * 0.0), GROUND + d - 40, 2, 40); }
  const ex = T.exit + 6 - cx; ctx.fillStyle = '#120a1c'; ctx.fillRect(ex - 1, GROUND - 60, 18, 62); ctx.fillStyle = T.solved ? '#2a6a4a' : '#6a2a3a'; ctx.fillRect(ex, GROUND - 59, 16, 60); ctx.fillStyle = T.solved ? '#6f6' : '#f44'; ctx.fillRect(ex + 6, GROUND - 54, 4, 4);
}
function drawBubble(txt, x, y) { // speech bubble in the pixel font
  const words = txt.split(' '), lines = []; let ln = '';
  for (const w of words) { if ((ln + ' ' + w).trim().length > 20) { lines.push(ln.trim()); ln = w; } else ln += ' ' + w; } if (ln.trim()) lines.push(ln.trim());
  const bw = Math.max(...lines.map(l => l.length)) * 4 + 6, bh = lines.length * 7 + 5;
  let bx = clamp(Math.round(x - bw / 2), 2, W - bw - 2), by = Math.max(24, Math.round(y - bh - 6));
  ctx.fillStyle = '#120a1c'; ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2); ctx.fillStyle = '#fff'; ctx.fillRect(bx, by, bw, bh);
  ctx.fillRect(clamp(Math.round(x), bx + 3, bx + bw - 6), by + bh, 3, 3);
  lines.forEach((l, i) => text(l, bx + 3, by + 3 + i * 7, 1, '#222', 'left', null));
}

// ---------- game state ----------
let scene = 'title', selIdx = 0, diffIdx = 1, pauseIdx = 0, frame = 0;
const DIFFS = ['easy', 'normal', 'hard'];
let D = DIFF.normal, F = FIGHTERS[0];
let player, enemies, props, items, shots, fx, zones, zoneI, camX, hitstop, shake, banner, stats, deadTimer, clearTimer;
let boxes = [], trap = null, cameo = null, stageId = 'downtown', creepyNow = false;
let level = 1, pieces = 0, score = 0, tries = 0, dmgMul = 1, bonusHp = 0;
const need = () => 10 + 5 * (level - 1);
// Test shortcut: index.html?stage=station goes title -> select -> difficulty -> straight into the space station.
const START_STAGE = (/[?&]stage=(\w+)/.exec(location.search) || [])[1] === 'station' ? 'station' : 'downtown';
// Stage data. zones: m = melee foe, r = ranged foe, b = boss (mapped per stage by `foes`). trap:true = puzzle room, no enemies.
const STAGES = {
  downtown: { name: 'LAST BLOCK ON MAIN ST.', world: 1900, music: 'downtown', bg: () => drawBG, foes: { m: 'grunt', r: 'spitter', b: 'brute' },
    zones: [{ cam: 180, list: 'mmm' }, { cam: 600, list: 'mrmm' }, { cam: 1050, list: 'mrmrm' }, { cam: 1500, list: 'bmr' }],
    props: [[520, 8], [560, 40], [850, 44], [1240, 50], [1290, 20], [1600, 34]],
    boxes: [ { x0: 395, x1: 440, d0: 2, d1: 18, h: 22, kind: 'dumpster' }, { x0: 735, x1: 765, d0: 34, d1: 50, h: 20, kind: 'steel' }, { x0: 765, x1: 795, d0: 34, d1: 50, h: 40, kind: 'steel' },
      { x0: 1130, x1: 1250, d0: 0, d1: 14, h: 24, kind: 'dock' }, { x0: 1385, x1: 1415, d0: 42, d1: 58, h: 20, kind: 'steel' }, { x0: 1660, x1: 1710, d0: 4, d1: 20, h: 26, kind: 'dumpster' },
      { x0: 890, x1: 960, d0: 0, d1: 12, h: 58, kind: 'scaffold', ladder: 912, bonus: 4 } ] }, // ladder scaffold (too tall to jump onto)
  station: { name: 'DECK 7 - ORBITAL STATION', world: 2300, music: 'station', bg: () => drawStationBG, foes: { m: 'worm', r: 'spitworm', b: 'tim' }, creepy: [[460, 900], [1330, 1800]], // creepy zones: darker lights + creepy music variant
    zones: [{ cam: 150, list: 'mmm' }, { cam: 550, list: 'mrmm' }, { cam: 950, trap: true }, { cam: 1350, list: 'mmrmr' }, { cam: 1850, list: 'bmm', boss: true }],
    props: [[480, 10], [700, 46], [1500, 30], [1980, 12]],
    boxes: [ { x0: 300, x1: 345, d0: 4, d1: 22, h: 24, kind: 'cargo' }, { x0: 610, x1: 740, d0: 0, d1: 12, h: 20, kind: 'catwalk' }, { x0: 815, x1: 850, d0: 40, d1: 58, h: 22, kind: 'cargo' },
      { x0: 1420, x1: 1455, d0: 38, d1: 56, h: 22, kind: 'cargo' }, { x0: 1455, x1: 1490, d0: 38, d1: 56, h: 44, kind: 'cargo' }, { x0: 1570, x1: 1710, d0: 0, d1: 12, h: 20, kind: 'catwalk' }, { x0: 1960, x1: 2000, d0: 44, d1: 60, h: 24, kind: 'cargo' },
      { x0: 1505, x1: 1560, d0: 0, d1: 12, h: 60, kind: 'mtower', ladder: 1522, bonus: 4 } ], // maintenance tower + ladder (after the trap room)
    trap: { x0: 1060, cols: 5, plate: 30, seam: 12, panelX: 968 } },
};
const STAGE = () => STAGES[stageId];

function newGame() { level = 1; pieces = 0; score = 0; tries = 0; dmgMul = 1; bonusHp = 0; stats = { ko: 0, t: 0 }; stageId = START_STAGE; resetStage(); }
function resetStage() {
  const S = STAGE();
  player = { x: 60, d: 30, z: 0, gh: 0, vx: 0, vd: 0, vz: 0, face: 1, st: 'idle', t: 0, anim: 0, hp: 0, sp: 50, inv: 60, combo: 0, comboT: 0, buf: false, swing: 0, hitSet: new Set() };
  player.maxHp = F.hp + bonusHp; player.hp = player.maxHp;
  enemies = []; items = []; shots = []; fx = []; cameo = null;
  boxes = S.boxes.map(b => ({ ...b }));
  for (const b of boxes) for (let i = 0; i < (b.bonus || 0); i++) items.push({ kind: 'piece', x: b.x0 + 14 + i * ((b.x1 - b.x0 - 28) / Math.max(1, b.bonus - 1)), d: (b.d0 + b.d1) / 2, z: b.h, vz: 0, vx: 0, life: 1e9, spin: i * 7 });
  props = S.props.map(([x, d]) => ({ x, d, z: 0, hp: 10, type: stageId === 'station' ? 'pod' : (Math.random() < 0.5 ? 'crate' : 'tvbox'), flash: 0 }));
  zones = S.zones.map(z => ({ ...z, list: z.list ? z.list.split('').map(c => S.foes[c]) : [], on: false, done: false, queue: [], spawnT: 0 }));
  trap = S.trap ? { ...S.trap, path: Array.from({ length: S.trap.cols }, () => (Math.random() * 3) | 0), lit: [], on: false, solved: false, flash: null, t: 0 } : null;
  if (trap) { trap.colW = trap.plate + trap.seam; trap.exit = trap.x0 + trap.cols * trap.colW + 14; }
  zoneI = 0; camX = 0; hitstop = 0; shake = 0; deadTimer = 0; clearTimer = 0;
  banner = { txt: S.name, t: 120, col: '#ff4' };
  Music.play(S.music); creepyNow = false;
}

// ---------- helpers ----------
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
function spark(x, d, z, col = '#fff', n = 6) { for (let i = 0; i < n; i++) fx.push({ k: 'p', x, d, z, vx: (Math.random() - .5) * 4, vz: Math.random() * 3 + 1, t: 20 + Math.random() * 10, col }); }
function pop(x, d, z, txt, col) { fx.push({ k: 'n', x, d, z, txt, col, t: 40 }); }
function ring(x, d, r, col) { fx.push({ k: 'r', x, d, r: 4, max: r, col, t: 20 }); }
function dropItem(kind, x, d) { items.push({ kind, x: x + (Math.random() - .5) * 16, d: clamp(d + (Math.random() - .5) * 10, 0, DEPTH), z: groundAt(x, d) + 6, vz: 2 + Math.random() * 2, vx: (Math.random() - .5) * 2, life: D.life, spin: Math.random() * 10 }); }
function drops(x, d, n) { for (let i = 0; i < n; i++) dropItem('piece', x, d); } // only PIECES (EXP) drop; no potions, GH-style

function spawnEnemy(type, side) {
  const s = ENEMY[type]; const lvl = 1 + zoneI * 0.12;
  const hp = Math.round(s.hp * D.hp * lvl);
  const x = side < 0 ? camX - 24 : camX + W + 24, d = 6 + Math.random() * (DEPTH - 12);
  enemies.push({ type, x, d, z: groundAt(x, d), gh: 0, vx: 0, vz: 0, face: -side, st: 'walk', t: 0, anim: Math.random() * 50,
    hp, maxHp: hp, cd: 60 + Math.random() * 60, hitT: 0, armorHits: 0, swingHit: false, poise: 0, guard: 0, chain: 0, stompCD: 0 });
}

// ---------- player ----------
function startAttack() {
  const p = player;
  if (airborne(p)) { if (p.st !== 'airatk') { p.st = 'airatk'; p.t = 0; p.swing++; p.hitSet = new Set(); snd(320, .04); } return; }
  if (p.comboT > 0 && p.combo < F.combo.length - 1) p.combo++; else p.combo = 0;
  p.st = 'atk'; p.t = 0; p.swing++; p.hitSet = new Set(); p.buf = false; snd(260 + p.combo * 60, .04);
}
function startSpecial() {
  const p = player;
  if (p.sp < 100) { pop(p.x, p.d, 50, 'NEED SP', '#8af'); snd(110, .1, 'sawtooth', .03); return; }
  p.sp -= 100; p.st = 'spc'; p.t = 0; p.inv = Math.max(p.inv, 30); p.swing++; p.hitSet = new Set(); shake = 6; hitstop = 4;
  if (F.id === 'human') { ring(p.x, p.d, 60, '#f84'); snd(90, .3, 'sawtooth', .07, -40); areaHit(60, 22, 18, true); }
  if (F.id === 'andro') { shots.push({ own: 'p', x: p.x + p.face * 14, d: p.d, z: 16, vx: p.face * 4.2, dmg: 16, life: 70, pierce: true, hit: new Set(), col: '#7ff' }); snd(600, .3, 'sine', .07, -400); }
  if (F.id === 'arctu') { ring(p.x, p.d, 70, '#e8f'); snd(800, .4, 'triangle', .06, 400); areaHit(70, 26, 8, true);
    const h = Math.round(p.maxHp * 0.15); p.hp = Math.min(p.maxHp, p.hp + h); pop(p.x, p.d, 70, '+' + h, '#6f6'); }
  if (F.id === 'nordic') { p.vx = p.face * 9; p.dash = 14; p.inv = 30; snd(1200, .2, 'square', .05, -900); }
}
function areaHit(rx, rd, dmg, crit) {
  for (const e of enemies) if (e.st !== 'dead' && Math.abs(e.x - player.x) < rx && Math.abs(e.d - player.d) < rd) hitEnemy(e, dmg, crit, Math.sign(e.x - player.x) || 1);
  for (const o of props) if (o.hp > 0 && Math.abs(o.x - player.x) < rx && Math.abs(o.d - player.d) < rd) hitProp(o, 99);
}
// ---- Hit reactions (Nov 29 pm rework; there is no "stun" any more) ----
// FLINCH: a normal hit makes the foe flinch for FLINCH_T frames (it still slides with the hit). 3 flinches in a row
//   and it shrugs off flinching for POISE_T frames, so mashing can never lock a foe in place.
// CRIT = knockdown: every combo finisher, every special, the Blue Wave, and 1 in 8 ordinary hits (lucky crit). The foe
//   falls over, lies on the floor for DOWN_T frames (+ getup), and its attack cooldown restarts when it stands up, so it
//   loses about two of its own turns. Hits on a downed foe do half damage and NEVER extend the down. On getting up it has
//   GUARD_T frames (x2 for armored foes) where it can't be flinched or knocked down again, so it always gets back into the fight.
// Armored foes (Crusher, Space Worm Tim) never flinch; only every other crit knocks them down.
const FLINCH_T = 10, DOWN_T = 56, GETUP_T = 16, POISE_T = 50, GUARD_T = 70, LUCKY_CRIT = 0.125;
function hitEnemy(e, dmg, crit, dir, launch = false, noLuck = false) {
  if (e.st === 'dead' || e.st === 'getup') return false;
  const S = ENEMY[e.type], downed = e.st === 'down';
  if (!crit && !downed && !noLuck && Math.random() < LUCKY_CRIT) crit = true;
  dmg = Math.max(1, Math.round(dmg * dmgMul * (downed ? 0.5 : 1)));
  e.hp -= dmg; e.hitT = 6; e.entered = true; if (!downed) e.face = -dir;
  player.sp = Math.min(100, player.sp + (F.id === 'arctu' ? 5 : 7)); // GH-style: landing hits refills the special meter
  score += dmg * 2;
  const bigHit = crit && !downed;
  pop(e.x, e.d, e.z + 60 * S.scale, dmg, bigHit ? '#ff4' : '#fff');
  spark(e.x - dir * 4, e.d, e.z + 32, bigHit ? '#ff4' : '#ffe', bigHit ? 9 : 5);
  if (e.hp <= 0) {
    e.st = 'dead'; e.t = 0; e.vz = 3.5; e.vx = dir * 3; e.lad = null; hitstop = Math.max(hitstop, 7); shake = 5; snd(140, .2, 'square', .06, -80);
    stats.ko++; score += S.score;
    drops(e.x, e.d, S.pieces);
    return true;
  }
  if (downed) { snd(160, .04); return true; } // chip damage only: no re-launch, no extra down time
  if (e.st === 'climb') { knockDown(e, dir, false, 40); pop(e.x, e.d, e.z + 40, 'FELL!', '#fd4'); return true; } // knocked off a ladder
  if (crit && !(e.guard > 0) && !(S.armor && e.armorHits++ % 2 === 0)) {
    knockDown(e, dir, launch, DOWN_T); pop(e.x, e.d, e.z + 74 * S.scale, 'CRIT!', '#ff4');
    hitstop = Math.max(hitstop, 6); shake = 3; snd(180, .1, 'square', .06, -60); snd(900, .06, 'square', .04, -500);
  } else if (!S.armor && !(e.poise > 0) && !(e.guard > 0)) {
    e.chain = (e.chain || 0) + 1; e.chainT = 45;
    if (e.chain >= 3) { e.poise = POISE_T; e.chain = 0; } // shrugs off the next hits for a bit
    e.st = 'hurt'; e.t = 0; e.ht = FLINCH_T; e.vx = dir * 1.8; hitstop = Math.max(hitstop, 3); snd(220, .05);
  } else { e.vx = (e.vx || 0) * 0.5 + dir * (S.armor ? 0.3 : 0.8); hitstop = Math.max(hitstop, 1); snd(160, .04); } // armored / poised: takes damage, keeps going
  return true;
}
function knockDown(e, dir, launch, t) {
  const S = ENEMY[e.type];
  e.st = 'down'; e.t = 0; e.gt = 0; e.vz = launch ? 4.5 : 2.6; e.vx = dir * 2.5; e.downT = t; e.dizzy = true; e.lad = null; e.chain = 0;
  e.cd = Math.max(e.cd || 0, S.cd * D.cd * 0.8); // cooldown restarts: it has to wait a whole turn again after standing up
}
function hitProp(o, dmg) {
  o.hp -= dmg; o.flash = 6; snd(200, .05, 'triangle');
  if (o.hp <= 0) { spark(o.x, o.d, 10, '#a86', 10); score += 50; drops(o.x, o.d, 5); }
}
function hurtPlayer(dmg, dir, heavy) {
  const p = player; if (p.inv > 0 || p.st === 'ko' || scene !== 'play') return;
  dmg = Math.max(1, Math.round(dmg * D.dmg)); p.hp -= dmg; pop(p.x, p.d, p.z + 70, '-' + dmg, '#f66'); spark(p.x, p.d, p.z + 24, '#f88', 6);
  hitstop = Math.max(hitstop, 5); shake = heavy ? 6 : 3; snd(120, .12, 'sawtooth', .07);
  if (p.hp <= 0) { p.hp = 0; p.st = 'ko'; p.t = 0; p.vz = 3.5; p.vx = dir * 2; deadTimer = 120; banner = { txt: 'K.O.', t: 120, col: '#f44' }; return; }
  if (p.st === 'climb') { p.lad = null; p.st = 'down'; p.t = 0; p.vz = 1; p.vx = dir * 1.2; pop(p.x, p.d, p.z + 56, 'FELL!', '#fd4'); p.inv = 40; return; } // knocked off the ladder
  if (heavy) { p.st = 'down'; p.t = 0; p.vz = 3; p.vx = dir * 2.5; } else { p.st = 'hurt'; p.t = 6; p.vx = dir * 1.8; } // ~8-frame stagger
  p.inv = 40;
}

// ---------- boxes & platforms (solid blocks in the 2.5D plane: x0..x1 across, d0..d1 in depth, h tall) ----------
function groundAt(x, d) { let g = 0; if (boxes) for (const b of boxes) if (x >= b.x0 && x <= b.x1 && d >= b.d0 && d <= b.d1 && b.h > g) g = b.h; return g; }
function blockedAt(x, d, z) { if (boxes) for (const b of boxes) if (x >= b.x0 && x <= b.x1 && d >= b.d0 && d <= b.d1 && b.h > z + 4) return true; return false; }
function moveBy(e, dx, dd) { // axis-separated so you slide along box edges
  let hit = false;
  if (dx) { const nx = e.x + dx; if (blockedAt(nx, e.d, e.z)) hit = true; else e.x = nx; }
  if (dd) { const nd = clamp(e.d + dd, 0, DEPTH); if (blockedAt(e.x, nd, e.z)) hit = true; else e.d = nd; }
  return hit;
}
function gravity(e, g) { // returns landing speed (<=0) on the frame it lands, else false
  const gh = groundAt(e.x, e.d); e.gh = gh;
  if (e.z > gh + 0.01 || e.vz > 0) { e.z += e.vz; e.vz -= g; if (e.z <= gh && e.vz <= 0) { const v = e.vz; e.z = gh; e.vz = 0; return v; } return false; }
  e.z = gh; e.vz = 0; return false;
}
const airborne = e => e.z > groundAt(e.x, e.d) + 0.5 || e.vz > 0;

// ---------- ladders: a box with `ladder: x` has a climbable ladder on its front face at that x ----------
// Rules: stand at the foot and HOLD UP to climb (slow, 0.75 px/frame). Let go of UP and you hang there. DOWN climbs down.
// Pressing LEFT/RIGHT or JUMP while climbing = you let go and fall. Getting hit while climbing knocks you off.
// At the top you step onto the platform; from there, walk or jump off. On the top, hold DOWN at the ladder to climb down.
const CLIMB_UP = 0.75, CLIMB_DN = 1.2;
const ladderBoxes = () => boxes.filter(b => b.ladder != null);
function ladderAtFoot(p) { return ladderBoxes().find(b => Math.abs(p.x - b.ladder) < 7 && p.d >= b.d1 - 1 && p.d <= b.d1 + 8 && p.z < b.h - 8); }
function ladderAtTop(p) { return ladderBoxes().find(b => Math.abs(p.x - b.ladder) < 7 && p.d >= b.d1 - 6 && p.d <= b.d1 && Math.abs(p.z - b.h) < 1); }
function ladderTopUnder(p) { return ladderBoxes().find(b => p.x >= b.x0 && p.x <= b.x1 && p.d >= b.d0 && p.d <= b.d1 && Math.abs(p.z - b.h) < 1); }
function updateClimb(p, mx) {
  const L = p.lad;
  if (pressed('jmp') || mx) { // let go: slip off backwards and fall
    p.st = 'air'; p.vz = 0.6; p.d = L.d1 + 3; p.lad = null; p.slipT = 10; p.slipX = mx || -p.face; snd(300, .1, 'square', .04, -200);
    if (p.z > 12) pop(p.x, p.d, p.z + 56, 'SLIP!', '#fd4');
    return;
  }
  if (cur.u) { p.z += CLIMB_UP; if ((p.anim++ & 15) === 0) snd(900, .02, 'square', .02); }
  else if (cur.dn) p.z -= CLIMB_DN;
  p.vz = 0; p.x = L.ladder; p.d = L.d1 + 1.5;
  if (p.z <= groundAt(p.x, p.d)) { p.z = groundAt(p.x, p.d); p.st = 'idle'; p.lad = null; }
  else if (p.z >= L.h) { p.z = L.h; p.d = L.d1 - 4; p.st = 'idle'; p.lad = null; snd(660, .06, 'square', .04, 200); }
}
function checkStomp(p, pz) { // land on top of a foe's head while falling = STOMP + small hop off
  if (!(p.vz < 0 || p.z < pz)) return;
  for (const e of enemies) {
    if (e.st === 'dead' || e.st === 'down' || e.st === 'getup' || e.stompCD > 0) continue;
    const S = ENEMY[e.type], head = e.z + 26 * S.scale;
    if (pz >= head && p.z <= head + 0.01 && Math.abs(p.x - e.x) < 7 * S.scale + 3 && Math.abs(p.d - e.d) < 6 && head > groundAt(p.x, p.d) + 4) {
      const boss = S.ai === 'tim';
      e.stompCD = boss ? 120 : 30;
      hitEnemy(e, boss ? 5 : 9, false, Math.sign(e.x - p.x) || p.face, false, true);
      if (!boss && e.st === 'hurt') e.ht = FLINCH_T + 6; // squashed
      pop(e.x, e.d, e.z + 70 * S.scale, 'STOMP!', '#7ff'); snd(160, .08, 'square', .05, 400); spark(p.x, p.d, head, '#7ff', 6);
      p.z = head; p.vz = 3.1; p.st = 'air'; p.slipT = 12; p.slipX = Math.sign(p.x - e.x) || -p.face; stats.stomps = (stats.stomps || 0) + 1;
      return;
    }
  }
}
function updatePlayer() {
  const p = player; p.anim++; p.t++; if (p.inv > 0) p.inv--; if (p.comboT > 0) p.comboT--;
  const mx = (cur.r ? 1 : 0) - (cur.l ? 1 : 0), md = (cur.dn ? 1 : 0) - (cur.u ? 1 : 0);
  const free = p.st === 'idle' || p.st === 'walk';
  if (p.st === 'ko') { physics(p, F.grav); return; }
  if (p.st === 'down') { physics(p, F.grav); if (!airborne(p) && p.t > 40) { p.st = 'idle'; p.inv = 50; } return; }
  if (p.st === 'climb') { updateClimb(p, mx); clampPlayer(); return; }
  if ((p.st === 'idle' || p.st === 'walk') && !airborne(p)) {
    const foot = cur.u && ladderAtFoot(p), top = cur.dn && ladderAtTop(p);
    if (foot || top) { p.lad = foot || top; p.st = 'climb'; p.x = p.lad.ladder; p.d = p.lad.d1 + 1.5; p.combo = 0; return; }
  }
  { const perch = ladderTopUnder(p); p.upT = perch && !airborne(p) ? (p.upT || 0) + 1 : 0; }
  if (p.slipT > 0) { p.slipT--; if (airborne(p)) moveBy(p, p.slipX * 1.3, 0); }
  if (p.st === 'hurt') { moveBy(p, p.vx, 0); p.vx *= 0.85; gravity(p, F.grav); if (p.t >= 14) p.st = airborne(p) ? 'air' : 'idle'; clampPlayer(); return; }
  if (free || p.st === 'air' || p.st === 'airatk') {
    const sp = F.spd * (airborne(p) ? 0.9 : 1);
    if (mx || md) moveBy(p, mx * sp, md * sp * 0.6);
    if (mx && p.st !== 'airatk') p.face = mx;
    if (free) p.st = (mx || md) ? 'walk' : 'idle';
  }
  if (pressed('jmp') && free && !airborne(p)) { p.vz = F.jump; p.st = 'air'; snd(500, .06, 'square', .04, 200); }
  if (pressed('atk')) { if (free || p.st === 'air') startAttack(); else if (p.st === 'atk') p.buf = true; }
  if (pressed('spc') && (free || p.st === 'atk')) startSpecial();
  if (p.st === 'atk') {
    const m = F.combo[p.combo];
    const act0 = Math.floor(m.dur * 0.25), act1 = Math.floor(m.dur * 0.6);
    if (p.t >= act0 && p.t <= act1) swingHit(m.reach, m.dmg, !!m.fin, !!m.launch);
    if (p.t >= m.dur) { if (p.buf && p.combo < F.combo.length - 1) startAttack(); else { p.st = 'idle'; p.comboT = 14; if (m.fin) p.comboT = 0; } }
  }
  if (p.st === 'airatk' && p.t > 3 && p.t < 16) swingHit(22, 8, false, false); // air kick (normal hit; lucky crit possible)
  if (p.st === 'spc') {
    if (p.dash > 0) { p.dash--; moveBy(p, p.vx, 0); for (const e of enemies) if (!p.hitSet.has(e) && e.st !== 'dead' && Math.abs(e.x - p.x) < 16 && Math.abs(e.d - p.d) < 14) { p.hitSet.add(e); hitEnemy(e, 18, true, p.face); }
      fx.push({ k: 'ghost', x: p.x, d: p.d, z: p.z, face: p.face, t: 12 }); }
    if (p.t > 22) { p.st = 'idle'; p.vx = 0; p.dash = 0; }
  }
  const pz = p.z, landed = gravity(p, F.grav);
  if (p.st === 'air' || p.st === 'airatk') checkStomp(p, pz);
  if (landed !== false && (p.st === 'air' || p.st === 'airatk') && !(p.vz > 0)) p.st = 'idle';
  if (free && p.st !== 'air' && p.z > p.gh + 0.5) p.st = 'air'; // stepped off a box: fall
  clampPlayer();
  updateTrap();
}
function clampPlayer() {
  const p = player; let lo = camX + 10, hi = camX + W - 10;
  if (trap && !trap.solved && !trap.on) hi = Math.min(hi, trap.x0 - 12); // energy gate until you've reached the trap room
  if (blockedAt(clamp(p.x, lo, hi), p.d, p.z)) return; p.x = clamp(p.x, lo, hi);
}
function swingHit(reach, dmg, fin, launch) {
  const p = player;
  for (const e of enemies) {
    if (p.hitSet.has(e) || e.st === 'dead') continue;
    const dx = (e.x - p.x) * p.face;
    if (dx > -6 && dx < reach * ACTOR + 6 * ENEMY[e.type].scale && Math.abs(e.d - p.d) < 11 && Math.abs(e.z - p.z) < 30) { p.hitSet.add(e); hitEnemy(e, dmg, fin, p.face, launch); }
  }
  for (const o of props) { if (o.hp <= 0 || p.hitSet.has(o)) continue; const dx = (o.x - p.x) * p.face; if (dx > -4 && dx < reach * ACTOR + 8 && Math.abs(o.d - p.d) < 12 && p.z < 20) { p.hitSet.add(o); hitProp(o, 5); } }
}
function physics(e, g = 0.25) {
  if (e.vx) { if (blockedAt(e.x + e.vx, e.d, e.z)) e.vx = 0; else e.x += e.vx; } e.vx *= 0.92;
  const v = gravity(e, g);
  if (v !== false && v < -2.5 && e.st !== 'ko') { e.vz = 1.2; shake = Math.max(shake, 1); } // little bounce when slammed down
}

// ---------- enemies ----------
function attackersNow() { return enemies.filter(e => e.st === 'wind' || e.st === 'eatk').length; }
function updateEnemy(e) {
  updateEnemyInner(e);
  if (e.st !== 'dead') {
    // safety net: no foe may sit in a reaction / attack state for more than ~5 s, ever
    if (e.st === e.prevSt) e.stT = (e.stT || 0) + 1; else { e.stT = 0; e.prevSt = e.st; }
    if (e.stT > 300 && e.st !== 'walk' && e.st !== 'idle') { e.st = 'walk'; e.t = 0; e.vz = 0; e.vx = 0; e.z = groundAt(e.x, e.d); e.lad = null; e.dizzy = false; e.poise = POISE_T; e.guard = GUARD_T; }
    if (e.x > camX + 12 && e.x < camX + W - 12) e.entered = true;
    if (e.entered && !blockedAt(clamp(e.x, camX + 10, camX + W - 10), e.d, e.z)) e.x = clamp(e.x, camX + 10, camX + W - 10);
  }
}
function updateEnemyInner(e) {
  const s = ENEMY[e.type], p = player; e.anim++; e.t++; if (e.hitT > 0) e.hitT--;
  if (e.poise > 0) e.poise--; if (e.guard > 0) e.guard--; if (e.chainT > 0 && --e.chainT <= 0) e.chain = 0; if (e.stompCD > 0) e.stompCD--;
  if (e.st === 'dead') { physics(e); if (e.t > 50) e.gone = true; return; }
  if (e.st === 'down') { // knocked over -> lie on the floor (dizzy stars) -> get up. Hits while down never reset this.
    physics(e); e.gt = airborne(e) ? 0 : (e.gt || 0) + 1;
    if (e.gt > (e.downT || DOWN_T) || e.t > 200) { e.st = 'getup'; e.t = 0; e.dizzy = false; } return;
  }
  if (e.st === 'getup') { gravity(e, 0.25); if (e.t > GETUP_T) { e.st = 'walk'; e.t = 0; e.poise = POISE_T; e.guard = s.armor ? GUARD_T * 2 : GUARD_T; } return; }
  if (e.st === 'hurt') { moveBy(e, e.vx, 0); e.vx *= 0.85; gravity(e, 0.25); if (e.t >= (e.ht || FLINCH_T)) { e.st = 'walk'; e.t = 0; } return; } // (the old code did t++ then --t here, so a flinch never ended: the freeze)
  if (e.st === 'climb') { // slow ladder climb; a hit knocks it off (see hitEnemy)
    const L = e.lad; if (!L) { e.st = 'walk'; return; }
    e.z += 0.5; e.vz = 0; e.face = 1;
    if (e.z >= L.h) { e.z = L.h; e.d = L.d1 - 4; e.st = 'walk'; e.t = 0; e.lad = null; }
    return;
  }
  if (!(s.ai === 'tim' && e.st === 'eatk' && e.move === 'flop')) gravity(e, 0.25); else gravity(e, 0.22);
  if (e.cd > 0) e.cd--;
  if (s.ai === 'tim') return updateTim(e, s, p);
  const dx = p.x - e.x, dd = p.d - e.d, dz = p.z - e.z;
  if (e.st === 'wind') {
    if (e.t >= s.wind) {
      if (s.ai === 'ranged') { shots.push({ own: 'e', x: e.x + e.face * 10, d: e.d, z: e.z + 22, vx: e.face * 2.3, vz: clamp((p.z + 16 - (e.z + 22)) / Math.max(20, Math.abs(dx) / 2.3), 0, 1.5), dmg: s.dmg, life: 140, hit: new Set(), col: '#9f4' }); snd(300, .1, 'square', .04, -150); e.st = 'rec'; e.t = 0; }
      else { e.st = 'eatk'; e.t = 0; snd(s.ai === 'boss' ? 80 : 180, .08, 'sawtooth', .04); }
    }
    return;
  }
  if (e.st === 'eatk') {
    const reach = s.reach * s.scale * ACTOR;
    if (e.t === 3) { const rx = (p.x - e.x) * e.face;
      if (rx > -4 && rx < reach && Math.abs(p.d - e.d) < (s.ai === 'boss' ? 16 : 10) && dz > -10 && dz < 24) hurtPlayer(s.dmg, e.face, s.ai === 'boss');
      if (s.ai === 'boss') { shake = 6; ring(e.x + e.face * 24, e.d, 30, '#ca8'); } }
    if (e.t > 10) { e.st = 'rec'; e.t = 0; }
    return;
  }
  if (e.st === 'rec') { if (e.t > 22) { e.st = 'walk'; e.cd = s.cd * D.cd * (0.7 + Math.random() * 0.6); } return; }
  // walk / approach. Enemies waiting for an attack slot circle and strafe instead of standing frozen.
  e.face = dx > 0 ? 1 : -1;
  if (p.st === 'ko') { e.st = 'idle'; return; }
  const idx = enemies.indexOf(e), wob = Math.sin(frame * 0.035 + idx * 1.7);
  let tx, td = p.d;
  if (s.ai === 'ranged') { tx = p.x - Math.sign(dx || 1) * (110 + wob * 12); td = p.d + wob * 3; }
  else { const slotOK = attackersNow() < D.maxAtk; tx = p.x - Math.sign(dx || 1) * (slotOK && e.cd <= 0 ? s.reach * s.scale * ACTOR - 4 : 60 + (idx % 3) * 10 + wob * 10); td = slotOK && e.cd <= 0 ? p.d : p.d + ((idx % 2) ? 14 : -14) + wob * 6; }
  if (e.detT > 0) { e.detT--; td = e.detD; } // walking around a box it bumped into
  const perch = p.lad ? null : ladderTopUnder(p);
  if (perch && s.hop && p.upT > 90 && !enemies.some(o => o !== e && (o.st === 'climb' || o.goLad))) e.goLad = perch;
  if (e.goLad && (!perch || perch !== e.goLad)) e.goLad = null;
  if (e.goLad) { const L = e.goLad; tx = L.ladder; td = L.d1 + 2;
    if (Math.abs(e.x - tx) < 3 && Math.abs(e.d - td) < 3 && !airborne(e)) { e.st = 'climb'; e.lad = L; e.goLad = null; e.x = L.ladder; e.d = L.d1 + 1.5; e.t = 0; return; } }
  { const c = clamp(tx, camX + 20, camX + W - 20); if (c !== tx) td += Math.sin(frame * 0.05 + idx * 2.3) * 16; tx = c; } td = clamp(td, 3, DEPTH - 3); // pinned at the screen edge: strafe in depth instead of standing still
  const spd = s.spd * D.spd;
  const mx = tx - e.x, md = td - e.d; let moving = false, hitBox = false;
  const ddx = Math.abs(mx) > 3 ? Math.sign(mx) * spd : 0, ddd = Math.abs(md) > 2 ? Math.sign(md) * spd * 0.6 : 0;
  if (ddx || ddd) { const ox = e.x, od = e.d; hitBox = moveBy(e, ddx, ddd); moving = Math.abs(e.x - ox) + Math.abs(e.d - od) > 0.05; } // no walking in place
  const wall = hitBox ? boxes.find(b => e.x + ddx >= b.x0 - 1 && e.x + ddx <= b.x1 + 1 && e.d + ddd >= b.d0 - 1 && e.d + ddd <= b.d1 + 1 && b.h > e.z + 4) : null;
  if (wall && (!s.hop || wall.h - e.z > 34) && !(e.detT > 0)) { const b = wall;
    if (b) { const up = b.d0 - 4, dn = b.d1 + 4; e.detD = up < 0 ? dn : dn > DEPTH ? up : (Math.abs(e.d - up) < Math.abs(e.d - dn) ? up : dn); e.detT = 50; } }
  const grounded = !airborne(e);
  // sensible hoppers jump onto boxes when blocked, or when you're standing on one right above them
  if (s.hop && grounded && !e.goLad && !(e.detT > 0) && ((wall && wall.h - e.z <= 34) || (!airborne(p) && dz > 10 && dz < 34 && Math.abs(dx) < 40 && Math.abs(dd) < 10))) { e.vz = 4.3; }
  e.st = moving ? 'walk' : 'idle';
  if (e.cd <= 0 && attackersNow() < D.maxAtk && grounded) {
    if (s.ai === 'ranged' && Math.abs(dd) < 6 && Math.abs(dx) > 50 && Math.abs(dx) < 180) { e.st = 'wind'; e.t = 0; }
    else if (s.ai !== 'ranged' && Math.abs(dx) < s.reach * s.scale * ACTOR + 2 && Math.abs(dd) < 7 && dz > -10 && dz < 24) { e.st = 'wind'; e.t = 0; }
  }
}

// ---------- stage flow ----------
function updateStage() {
  const S = STAGE(), z = zones[zoneI];
  const limit = z && !z.done ? z.cam : S.world - W;
  let target = clamp(player.x - W * 0.4, 0, limit);
  if (z && z.trap && z.on && !z.done) target = z.cam; // puzzle room: show the whole room
  if (!z || !z.on || z.trap) camX += (target - camX) * 0.12;
  const arrive = z && !z.on && (z.trap ? player.x >= z.cam + 40 : camX >= z.cam - 1);
  if (arrive) {
    z.on = true; if (!z.trap) camX = z.cam;
    if (z.trap) { trap.on = true; banner = { txt: 'TRAP AHEAD - WATCH THE PANEL', t: 150, col: '#4ff' }; }
    else {
      const list = z.list.slice(); for (let i = 0; i < D.extra; i++) list.push(S.foes.m);
      z.queue = list.map((t, i) => ({ t, side: i % 2 ? -1 : 1, at: i * 35 })); z.spawnT = 0;
      banner = { txt: 'WAVE ' + (zoneI + 1) + '/' + zones.length, t: 70, col: '#fff' };
      if (z.boss) banner = { txt: 'BOSS: SPACE WORM TIM', t: 120, col: '#fd4' };
    }
  }
  if (z && z.on && !z.done) {
    z.spawnT++;
    while (z.queue.length && z.queue[0].at <= z.spawnT) { const q = z.queue.shift(); spawnEnemy(q.t, q.side); }
    const cleared = z.trap ? trap.solved : (!z.queue.length && enemies.every(e => e.st === 'dead' || e.gone));
    if (cleared) {
      z.done = true; zoneI++;
      if (zoneI >= zones.length) { clearTimer = 90; banner = { txt: 'ALL CLEAR!', t: 90, col: '#ff4' }; }
      else { banner = { txt: 'GO >', t: 120, col: '#ff4', go: true };
        if (D.breather > 0) { const h = Math.round(player.maxHp * D.breather); player.hp = Math.min(player.maxHp, player.hp + h); pop(player.x, player.d, player.z + 54, '+' + h + ' HP', '#6f6'); snd(660, .15, 'triangle', .05, 300); } }
    }
  }
  // creepy zones: crossfade to the creepy variant of the station track while you're inside one
  if (S.creepy) { const inC = S.creepy.some(([a, b]) => player.x >= a && player.x <= b); if (inC !== creepyNow) { creepyNow = inC; Music.play(inC ? S.music + '_creepy' : S.music, 1.6); } }
}

// ---------- the trap room (Myst-ish): shock plates + a wall panel that keeps replaying the safe path ----------
// Plates are in 5 columns x 3 lanes. Between columns are safe metal rails where you can change lanes.
// The panel lights one cell per column, column by column, then all at once, forever. Lane colours on the floor match panel rows.
const LANE_COL = ['#4ff', '#f6f', '#fd4'];
const laneOf = d => clamp(Math.floor(d / (DEPTH / 3 + 0.001)), 0, 2);
function plateAt(x) { if (!trap) return -1; const rx = x - trap.x0; if (rx < 0) return -1; const c = Math.floor(rx / trap.colW); if (c >= trap.cols) return -1; return (rx - c * trap.colW) < trap.plate ? c : -1; }
function updateTrap() {
  if (!trap || trap.solved) return;
  trap.t++; if (trap.flash) { trap.flash.t--; if (trap.flash.t <= 0) trap.flash = null; }
  if (!trap.on) return;
  const p = player, c = plateAt(p.x);
  if (c >= 0 && p.st !== 'hurt') {
    const l = laneOf(p.d);
    if (trap.path[c] === l) trap.lit[c] = true;
    else { // wrong plate: zap, sting, bounce back to the start. Never lethal, so it can't soft-lock you.
      trap.flash = { c, l, t: 30 }; trap.lit = [];
      const dmg = Math.max(2, Math.round(p.maxHp * 0.06 * D.dmg)); p.hp = Math.max(1, p.hp - dmg);
      pop(p.x, p.d, p.z + 70, 'ZAP! -' + dmg, '#4ff'); spark(p.x, p.d, p.z + 30, '#bff', 12); shake = 5; hitstop = 6;
      snd(1800, .15, 'sawtooth', .06, -1500); snd(90, .25, 'square', .05);
      fx.push({ k: 'bolt', x: p.x, d: p.d, t: 14 });
      p.x = trap.x0 - 18; p.z = 0; p.vz = 0; p.st = 'hurt'; p.t = 0; p.vx = 0; p.inv = 30;
    }
  }
  if (p.x >= trap.exit) { trap.solved = true; banner = { txt: 'TRAP CLEARED!', t: 90, col: '#6f6' }; snd(660, .1, 'square', .05); setTimeout(() => snd(990, .2, 'square', .05), 100); }
}
function panelCell(c) { // which lane is lit on the panel for column c right now (or -1)
  const T = trap.t % 210; if (T < 125) return Math.floor(T / 25) === c ? trap.path[c] : -1; if (T < 190) return trap.path[c]; return -1;
}

// ---------- SPACE WORM TIM (station end boss, original): a worm in a bubble helmet driving a mustard janitor mech.
// Moves: FOAM HOSE (3 foam globs fanned across the lanes), MOP CHARGE (telegraphed dash across the room), BELLY FLOP (big jump that lands on you + shockwave).
const TIM_LINES = ['NOBODY WORMS MY DECK!', 'TIM CLEANS UP!', 'MOP TIME!', 'YOU TRACKED MUD IN HERE!', 'SPLISH SPLASH!', 'CLEAN-UP ON AISLE YOU!', 'I JUST WAXED THIS FLOOR!'];
function updateTim(e, s, p) {
  const dx = p.x - e.x, dd = p.d - e.d;
  if (e.sayT > 0) e.sayT--;
  if (!e.intro) { e.intro = true; e.say = 'NOBODY WORMS MY DECK!'; e.sayT = 120; e.cd = 90; }
  if (e.st === 'wind') {
    if (e.move === 'flop' && e.t === 28) { e.vz = 6.2; e.st = 'eatk'; e.t = 0; snd(200, .3, 'square', .05, 400); }
    else if (e.t >= (e.move === 'charge' ? 52 : 38) && e.move !== 'flop') { e.st = 'eatk'; e.t = 0;
      if (e.move === 'hose') { for (const o of [-14, 0, 14]) shots.push({ own: 'e', x: e.x + e.face * 26, d: clamp(e.d + o, 0, DEPTH), z: e.z + 30, vx: e.face * 2.6, dmg: Math.round(s.dmg * 0.5), life: 150, hit: new Set(), col: '#eff', foam: true }); snd(700, .25, 'triangle', .06, -400); }
      if (e.move === 'charge') { e.vx = e.face * 4.6; snd(90, .4, 'sawtooth', .06, 60); } }
    return;
  }
  if (e.st === 'eatk') {
    if (e.move === 'hose') { if (e.t > 20) { e.st = 'rec'; e.t = 0; } return; }
    if (e.move === 'charge') {
      const hit = moveBy(e, e.vx, 0); if (e.t % 4 === 0) fx.push({ k: 'p', x: e.x - e.face * 20, d: e.d, z: e.z + 4, vx: -e.face, vz: 1, t: 16, col: '#ccc' });
      if (Math.abs(p.x - e.x) < 22 && Math.abs(p.d - e.d) < 13 && Math.abs(p.z - e.z) < 24) hurtPlayer(s.dmg, e.face, true);
      if (hit || e.t > 60 || e.x < camX + 24 || e.x > camX + W - 24) { e.vx = 0; e.st = 'rec'; e.t = 0; shake = 4; }
      return;
    }
    if (e.move === 'flop') { // airborne: drift toward where you are, then slam
      if (airborne(e)) { moveBy(e, clamp(p.x - e.x, -2.2, 2.2), clamp(p.d - e.d, -1.2, 1.2)); }
      else if (e.t > 4) { shake = 9; ring(e.x, e.d, 48, '#fd4'); snd(60, .4, 'square', .08, -20);
        if (Math.abs(p.x - e.x) < 40 && Math.abs(p.d - e.d) < 16 && !airborne(p)) hurtPlayer(s.dmg, Math.sign(p.x - e.x) || 1, true);
        e.st = 'rec'; e.t = 0; }
      return;
    }
  }
  if (e.st === 'rec') { if (e.t > 36) { e.st = 'walk'; e.cd = s.cd * D.cd * (0.7 + Math.random() * 0.6); } return; }
  e.face = dx > 0 ? 1 : -1;
  if (p.st === 'ko') { e.st = 'idle'; return; }
  // walk: keep a medium distance, line up in depth
  const want = 70, tx = p.x - Math.sign(dx || 1) * want;
  const mvx = Math.abs(tx - e.x) > 4 ? Math.sign(tx - e.x) * s.spd * D.spd : 0, mvd = Math.abs(dd) > 3 ? Math.sign(dd) * s.spd * D.spd * 0.6 : 0;
  if (mvx || mvd) { moveBy(e, mvx, mvd); e.st = 'walk'; } else e.st = 'idle';
  if (e.cd <= 0 && !airborne(e)) {
    const r = Math.random(); e.move = Math.abs(dx) > 110 ? (r < 0.5 ? 'charge' : 'hose') : (r < 0.45 ? 'flop' : r < 0.75 ? 'hose' : 'charge');
    if (e.move === 'charge') e.d += clamp(dd, -4, 4);
    e.st = 'wind'; e.t = 0; e.say = TIM_LINES[(Math.random() * TIM_LINES.length) | 0]; e.sayT = 70;
  }
}

function updateItems() {
  const p = player;
  for (const it of items) {
    it.spin++; it.life--;
    const ig = groundAt(it.x, it.d); if (it.z > ig || it.vz > 0) { it.z += it.vz; it.vz -= 0.2; if (!blockedAt(it.x + it.vx, it.d, it.z)) it.x += it.vx; if (it.z <= ig) { it.z = ig; it.vz = it.vz < -1 ? -it.vz * 0.4 : 0; it.vx = 0; } } else it.z = ig;
    const dx = p.x - it.x, dd = p.d - it.d;
    if (it.kind === 'piece' && Math.abs(dx) < 34 && Math.abs(dd) < 18 && Math.abs(p.z - it.z) < 30 && p.st !== 'ko') { it.x += dx * 0.12; it.d += dd * 0.12; } // magnet
    if (Math.abs(dx) < 10 && Math.abs(dd) < 9 && Math.abs(p.z - it.z) < 14 && p.st !== 'ko') {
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
    s.x += s.vx; if (s.vz) s.z += s.vz; s.life--;
    if (s.own === 'p') { for (const e of enemies) if (!s.hit.has(e) && e.st !== 'dead' && Math.abs(e.x - s.x) < 12 && Math.abs(e.d - s.d) < 12 && Math.abs(e.z + 16 - s.z) < 24) { s.hit.add(e); hitEnemy(e, s.dmg, true, Math.sign(s.vx)); if (!s.pierce) s.life = 0; }
      for (const o of props) if (o.hp > 0 && Math.abs(o.x - s.x) < 10 && Math.abs(o.d - s.d) < 12) hitProp(o, 99); }
    else if (Math.abs(player.x - s.x) < 8 && Math.abs(player.d - s.d) < 8 && Math.abs(player.z + 16 - s.z) < 16 && player.inv <= 0) { hurtPlayer(s.dmg, Math.sign(s.vx), false); s.life = 0; spark(s.x, s.d, s.z, '#9f4', 6); }
    if (s.x < camX - 40 || s.x > camX + W + 40 || blockedAt(s.x, s.d, s.z)) s.life = 0;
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
  } else if (scene === 'clear') { if (ok || tap) { if (stageId === 'downtown') { stageId = 'station'; resetStage(); scene = 'play'; snd(880, .15); } else scene = 'select'; } }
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
  else if (o.type === 'pod') { ctx.fillStyle = f ? '#fff' : '#5a6aa0'; ctx.fillRect(x - 9, y - 18, 18, 17); ctx.fillStyle = '#fd4'; ctx.fillRect(x - 9, y - 12, 18, 2); ctx.fillStyle = '#4ff'; ctx.fillRect(x - 2, y - 16, 4, 2); }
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
  STAGE().bg()(cx);
  drawTrap(cx);
  const list = [];
  for (const b of boxes) list.push([b.d0 - 0.5, () => drawBox(b, cx)]);
  for (const o of props) list.push([o.d, () => { shadow(o.x - cx, GROUND + o.d, 22); drawProp(o, o.x - cx, GROUND + o.d); }]);
  for (const it of items) list.push([it.d, () => { shadow(it.x - cx, GROUND + it.d - groundAt(it.x, it.d), 8); drawItem(it, it.x - cx, sy(it)); }]);
  for (const e of enemies) if (ENEMY[e.type].ai === 'tim' && e.move === 'flop' && (e.st === 'eatk' || (e.st === 'wind' && e.t > 8)) && e.st !== 'dead') list.push([-1, () => { const gx = Math.round(e.x - cx), gy = GROUND + e.d; ctx.fillStyle = (frame >> 2) % 2 ? 'rgba(255,60,60,.55)' : 'rgba(255,200,60,.4)'; ctx.fillRect(gx - 40, gy - 3, 80, 6); ctx.fillRect(gx - 30, gy - 5, 60, 10); }]);
  for (const e of enemies) list.push([e.d, () => { shadow(e.x - cx, GROUND + e.d - groundAt(e.x, e.d), 22 * ENEMY[e.type].scale); const fl = e.hitT > 3 || (e.st === 'wind' && (e.t >> 2) % 2 && ENEMY[e.type].ai !== 'melee' && ENEMY[e.type].ai !== 'ranged');
    const a = e.st === 'dead' ? ((e.t >> 2) % 2 ? 0.3 : 1) : 1; drawEnemy(e, Math.round(e.x - cx), Math.round(sy(e)), e.face, fl, a);
    if (e.st === 'down' && e.dizzy && !airborne(e)) for (let i = 0; i < 3; i++) { const a = frame * 0.15 + i * 2.1; text('*', e.x - cx + Math.cos(a) * 12, sy(e) - 22 + Math.sin(a) * 3, 1, '#ff4', 'center', null); } // dizzy stars over the laid-out body
    if (e.type === 'brute' && e.st !== 'dead') bar(Math.round(e.x - cx - 20), Math.round(sy(e) - 92), 40, 2, e.hp / e.maxHp, '#f44');
    if (e.say && e.sayT > 0) drawBubble(e.say, e.x - cx, sy(e) - 100); }]);
  const p = player;
  list.push([p.d, () => { shadow(p.x - cx, GROUND + p.d - groundAt(p.x, p.d), 22); if (!(p.inv > 0 && (p.inv >> 2) % 2 && p.st !== 'ko')) drawFighter(F.id, p, Math.round(p.x - cx), Math.round(sy(p)), p.face, false); }]);
  for (const s of shots) list.push([s.d, () => { shadow(s.x - cx, GROUND + s.d, 8); ctx.fillStyle = '#120a1c'; const x = Math.round(s.x - cx), y = Math.round(sy(s));
    if (s.own === 'p') { ctx.fillRect(x - 7, y - 10, 14, 20); ctx.fillStyle = s.col; ctx.fillRect(x - 6, y - 9, 12, 18); ctx.fillStyle = '#fff'; ctx.fillRect(x - 2, y - 7, 4, 14); }
    else if (s.foam) { ctx.fillRect(x - 6, y - 5, 12, 10); ctx.fillStyle = s.col; ctx.fillRect(x - 5, y - 4, 10, 8); ctx.fillStyle = '#9cd'; ctx.fillRect(x - 2, y - 1, 3, 3); ctx.fillRect(x + 2, y - 3, 2, 2); }
    else { ctx.fillRect(x - 4, y - 4, 8, 8); ctx.fillStyle = s.col; ctx.fillRect(x - 3, y - 3, 6, 6); } }]);
  for (const f of fx) if (f.k === 'ghost') list.push([f.d - 0.1, () => drawFighter(F.id, { st: 'atk', anim: 0, z: f.z, t: 0 }, Math.round(f.x - cx), Math.round(GROUND + f.d - f.z), f.face, true, f.t / 24)]);
  list.sort((a, b) => a[0] - b[0]).forEach(l => l[1]());
  drawCreepy(cx);
  for (const f of fx) {
    const x = Math.round(f.x - cx);
    if (f.k === 'p') { ctx.fillStyle = f.col; ctx.fillRect(x, Math.round(GROUND + f.d - f.z), 2, 2); }
    if (f.k === 'n') text(f.txt, x, Math.round(GROUND + f.d - f.z), 1, f.col, 'center');
    if (f.k === 'bolt') { ctx.fillStyle = (f.t >> 1) % 2 ? '#fff' : '#4ff'; let bx = x; for (let y = 22; y < GROUND + f.d - 10; y += 8) { const nx = x + ((y * 7 + f.t * 13) % 9) - 4; ctx.fillRect(Math.min(bx, nx), y, Math.abs(nx - bx) + 2, 8); bx = nx; } }
    if (f.k === 'r') { ctx.strokeStyle = f.col; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, GROUND + f.d - 10, f.r, f.r * 0.35, 0, 0, 7); ctx.stroke(); }
  }
  drawHUD();
  const boss = enemies.find(e => ENEMY[e.type].ai === 'tim' && e.st !== 'dead');
  if (boss) { text(ENEMY[boss.type].name, W / 2, 30, 1, '#fd4', 'center'); bar(W / 2 - 80, 37, 160, 4, boss.hp / boss.maxHp, '#f84'); }
  if (scene === 'pause') { ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(0, 0, W, H); text('PAUSED', W / 2, 60, 3, '#fff', 'center');
    ['RESUME', 'RESTART STAGE', 'CHARACTER SELECT'].forEach((s, i) => text((pauseIdx === i ? '> ' : '  ') + s, W / 2, 90 + i * 22, 1, pauseIdx === i ? '#ff4' : '#ccc', 'center')); }
  if (scene === 'clear') { ctx.fillStyle = 'rgba(0,0,0,.65)'; ctx.fillRect(0, 0, W, H);
    text(stageId === 'downtown' ? 'STAGE CLEAR - TEST' : 'STATION CLEAR - TEST', W / 2, 50, 3, '#ff4', 'center');
    const secs = Math.floor(stats.t / 60);
    ['FIGHTER  ' + F.name, 'MODE     ' + D.name, 'TIME     ' + Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0'), 'KOS      ' + stats.ko, 'LEVEL    ' + level, 'TRIES    ' + tries, 'SCORE    ' + score]
      .forEach((s, i) => text(s, W / 2 - 60, 84 + i * 11, 1, '#fff'));
    if ((frame >> 4) % 2) text(stageId === 'downtown' ? 'PRESS J / TAP: NEXT STAGE - SPACE STATION >' : 'PRESS J / TAP TO RETURN', W / 2, 172, 1, '#4ff', 'center'); }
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
window.__pieces = { get cam() { return camX; }, get ladders() { return ladderBoxes(); }, get stats() { return stats; }, hit(i, crit) { const e = enemies[i]; return e && hitEnemy(e, 1, !!crit, 1, false, true); }, showcase(g, scale) { const keep = ctx; ctx = g; g.imageSmoothingEnabled = false; g.fillStyle = '#2a1a44'; g.fillRect(0, 0, g.canvas.width, g.canvas.height);
    const poses = [['IDLE', { st: 'idle', anim: 0, z: 0 }], ['WALK', { st: 'walk', anim: 5, z: 0 }], ['ATTACK', { st: 'atk', anim: 0, z: 0, combo: 2 }], ['JUMP', { st: 'air', anim: 0, z: 2 }], ['HURT', { st: 'hurt', anim: 0, z: 0 }], ['SPECIAL', { st: 'spc', anim: 0, z: 0 }]];
    poses.forEach(([n, e], i) => { g.save(); g.translate(110 + i * 210, g.canvas.height - 30); g.scale(scale, scale); drawFighter('nordic', e, 0, 0, 1, false); g.restore(); });
    ctx = keep; }, get scene() { return scene; }, set scene(v) { scene = v; }, get player() { return player; }, get enemies() { return enemies; }, start(f = 0, d = 1, stage) { selIdx = f; diffIdx = d; D = DIFF[DIFFS[d]]; F = FIGHTERS[f]; newGame(); if (stage) { stageId = stage; resetStage(); } scene = 'play'; }, get trap() { return trap; }, get boxes() { return boxes; }, get stage() { return stageId; }, get zoneI() { return zoneI; }, get creepy() { return creepyNow; }, get music() { return Music.curName; }, groundAt: (x, d) => groundAt(x, d), tp(x, d) { player.x = x; player.d = d; camX = Math.max(0, x - 160); }, zoneSkip(i) { for (let k = 0; k < i; k++) { zones[k].on = zones[k].done = true; } zoneI = i; if (trap && i > 2) trap.solved = true; enemies = []; camX = zones[i] ? zones[i].cam - 10 : camX; player.x = (zones[i] ? zones[i].cam : camX) + 175; player.z = groundAt(player.x, player.d); }, setCam(x) { camX = x; } };
