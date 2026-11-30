// Mall background music (Bryan t1037u). LOCAL BUILD.
// The audio engine below is COPIED from workshop/pieces/game.js (buildAudioGraph + MusicPlayer + Music:
// FM lead, triangle arp with dotted-8th echo, detuned-saw pad, bass 8ths, synthesized kick/snare/hats).
// game.js itself is not modified, and none of its tracks (downtown / station / station_creepy) are used here.
// The one track is new and original: "mall", a light, happy little C-major loop (not a battle track).
// Quieter than PIECES (PIECES MUSIC_VOL is 1.0; the mall uses 0.4). Starts only from a user gesture.
let ac = null, musicBus = null, noiseBuf = null, master = null;
const MUSIC_VOL = 0.4;
function buildAudioGraph(c) {
  master = c.createDynamicsCompressor();
  master.threshold.value = -14; master.knee.value = 8; master.ratio.value = 4; master.attack.value = 0.004; master.release.value = 0.2;
  const out = c.createGain(); out.gain.value = 1.1; master.connect(out);
  const lim = c.createDynamicsCompressor();
  lim.threshold.value = -3; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.08;
  out.connect(lim); lim.connect(c.destination);
  musicBus = c.createGain(); musicBus.gain.value = MUSIC_VOL; musicBus.connect(master);
  noiseBuf = c.createBuffer(1, c.sampleRate * 0.5, c.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
const mtof = (n) => 440 * Math.pow(2, (n - 69) / 12);
const TRACKS = {
  // "Mall" - C major, easy mid-tempo bounce: C, Am, F, G, C, Am, Dm, G7. Bright FM lead, soft kick, light snare, offbeat hats.
  mall: {
    bpm: 112,
    chords: [[36,[64,67,71]],[33,[60,64,69]],[41,[65,69,72]],[43,[62,67,71]], [36,[64,67,71]],[33,[60,64,69]],[38,[62,65,69]],[43,[65,67,71]]],
    lead: [
      [[0,76,2],[2,79,2],[4,84,4],[8,83,2],[10,79,2],[12,76,4]],
      [[0,81,4],[4,79,2],[6,76,2],[8,72,6],[14,74,2]],
      [[0,77,2],[2,81,2],[4,84,4],[8,86,2],[10,84,2],[12,81,4]],
      [[0,79,6],[6,77,2],[8,74,4],[12,71,4]],
      [[0,76,2],[2,79,2],[4,84,2],[6,88,6],[12,86,2],[14,84,2]],
      [[0,84,4],[4,81,4],[8,76,8]],
      [[0,77,2],[2,81,2],[4,86,4],[8,84,2],[10,81,2],[12,77,4]],
      [[0,79,4],[4,83,4],[8,86,4],[12,84,4]],
    ],
    drums: { kick: 'x.......x.......', snare: '....x.......x...', hat: '..x...x...x...x.', open: '................' },
    leadVoice: { type: 'fm', ratio: 2, index: 0.9, vol: 0.15, echo: 0.3 },
    arp: { vol: 0.04, oct: 12 }, pad: { vol: 0.03, cutoff: 1600 }, bass: { vol: 0.12, cut: 800, wave: 'square' },
    mix: { kick: 0.28, snare: 0.12, hat: 0.05, open: 0 },
  },
};
function MusicPlayer(track, startT, startStep) {
  this.track = track; this.step = startStep || 0; this.nextT = startT; this.timer = null;
  this.bus = ac.createGain(); this.bus.gain.value = 1; this.bus.connect(musicBus);
  this.delay = ac.createDelay(1); const fb = ac.createGain(), lp = ac.createBiquadFilter(), wet = ac.createGain();
  lp.type = 'lowpass'; lp.frequency.value = 2200; fb.gain.value = 0.38; wet.gain.value = 0.6; this.delay.delayTime.value = (60 / track.bpm) * 0.75;
  this.delay.connect(lp); lp.connect(fb); fb.connect(this.delay); lp.connect(wet); wet.connect(this.bus);
}
MusicPlayer.prototype = {
  start() { this.timer = setInterval(() => this.tick(), 25); },
  stop() { if (this.timer) clearInterval(this.timer); this.timer = null; },
  tick() {
    if (!ac || ac.state !== 'running') return;
    const T = this.track, sd = 60 / T.bpm / 4;
    if (this.nextT < ac.currentTime - 0.5) this.nextT = ac.currentTime + 0.05;
    while (this.nextT < ac.currentTime + 0.12) { this.playStep(this.step, this.nextT, sd); this.step = (this.step + 1) % (T.chords.length * 16); this.nextT += sd; }
  },
  playStep(i, t, sd) {
    const T = this.track, bar = (i / 16) | 0, st = i % 16, [root, ch] = T.chords[bar];
    const D = T.drums, X = T.mix;
    if (D.kick[st] === 'x') this.kick(t, X.kick);
    if (X.snare && D.snare[st] === 'x' && !(st === 15 && bar % 2 === 0)) this.noise(t, 0.13, 1800, 'bandpass', X.snare);
    if (D.hat[st] === 'x') this.noise(t, 0.03, 8000, 'highpass', X.hat);
    if (X.open && D.open[st] === 'x' && bar >= 4) this.noise(t, 0.16, 7000, 'highpass', X.open);
    if (st % 2 === 0) this.tone(t, mtof(root + 12 + (st % 8 === 6 ? 12 : 0)), sd * 1.6, T.bass.wave, T.bass.vol, T.bass.cut);
    if (!T.arp.sparse || st % 4 === 0) this.tone(t, mtof(ch[st % 3] + T.arp.oct + (st % 6 >= 3 ? 12 : 0)), sd * 0.9, 'triangle', T.arp.vol, 4000, true);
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
  fm(t, f, d, V) {
    const c = ac.createOscillator(), m = ac.createOscillator(), mg = ac.createGain(), g = ac.createGain();
    c.type = 'sine'; m.type = 'sine'; c.frequency.value = f; m.frequency.value = f * V.ratio;
    mg.gain.setValueAtTime(f * V.index, t); mg.gain.exponentialRampToValueAtTime(f * 0.2, t + d);
    m.connect(mg); mg.connect(c.frequency);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(V.vol, t + 0.01); g.gain.setValueAtTime(V.vol * 0.8, t + d * 0.6); g.gain.exponentialRampToValueAtTime(0.0005, t + d);
    const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = 5.5; lg.gain.value = f * 0.006; lfo.connect(lg); lg.connect(c.frequency);
    c.connect(g); this.out(g, V.echo); [c, m, lfo].forEach((o) => { o.start(t); o.stop(t + d + 0.03); });
  },
  pad(t, f, d, P) {
    const g = ac.createGain(), lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = P.cutoff;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(P.vol, t + 0.5); g.gain.setValueAtTime(P.vol, t + d - 0.3); g.gain.linearRampToValueAtTime(0, t + d);
    for (const det of [-7, 7]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det; o.connect(lp); o.start(t); o.stop(t + d + 0.05); }
    lp.connect(g); this.out(g, 0.3);
  },
  kick(t, v) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(180, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.12);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18); o.connect(g); g.connect(this.bus); o.start(t); o.stop(t + 0.2);
    this.noise(t, 0.012, 3000, 'bandpass', v * 0.5); },
  noise(t, d, f, type, v) { const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseBuf; fl.type = type; fl.frequency.value = f;
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d); s.connect(fl); fl.connect(g); g.connect(this.bus); s.start(t); s.stop(t + d + 0.02); },
};

// ---- the mall's own small controller: start on a gesture, pause for the radio, stop on leaving ----
let player = null, held = false, stopped = false, allowed = true;
function play() {
  if (!ac || player || held || stopped || !allowed) return;
  player = new MusicPlayer(TRACKS.mall, ac.currentTime + 0.08, 0); player.start();
  player.bus.gain.setValueAtTime(0.0001, ac.currentTime); player.bus.gain.linearRampToValueAtTime(1, ac.currentTime + 0.8);
}
function quiet() {
  if (!player) return; const p = player; player = null;
  try { p.bus.gain.setValueAtTime(p.bus.gain.value, ac.currentTime); p.bus.gain.linearRampToValueAtTime(0.0001, ac.currentTime + 0.25); } catch (e) {}
  setTimeout(() => p.stop(), 350);
}
export const MallMusic = {
  // call only from a real user gesture (iOS rule)
  start() {
    if (stopped) return;
    try {
      if (!ac) { try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (_) {} ac = new (window.AudioContext || window.webkitAudioContext)(); buildAudioGraph(ac); }
      if (ac.state !== 'running' && !document.hidden) ac.resume();
      play();
    } catch (e) {}
  },
  hold(on) { held = !!on; if (held) quiet(); else play(); }, // the radio is playing -> music pauses; radio stops -> music comes back
  allow(on) { allowed = !!on; if (allowed) play(); else quiet(); }, // only on the mall floor, not on a ride or upstairs
  stop() { stopped = true; quiet(); try { if (ac) setTimeout(() => ac && ac.close(), 400); } catch (e) {} },
  get playing() { return !!player; }, get started() { return !!ac; }, get held() { return held; }, get allowed() { return allowed; },
  get state() { return ac ? ac.state : 'none'; },
};
addEventListener('pagehide', () => MallMusic.stop());
document.addEventListener('visibilitychange', () => { if (!ac || stopped) return; if (document.hidden) ac.suspend(); else ac.resume(); });
addEventListener('pageshow', (e) => { if (e.persisted) { stopped = false; ac = null; player = null; } }); // back-button cache: allow a fresh start on the next tap
