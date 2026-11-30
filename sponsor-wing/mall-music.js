// Mall audio engine. LOCAL BUILD. Bryan (Nov 30 2026, radio everywhere): NO mall background music any more.
// Only the short original fall tune uses this engine now; the radio (stations.js) is the mall's sound.
// The audio engine below is COPIED from workshop/pieces/game.js (buildAudioGraph + MusicPlayer + Music:
// FM lead, triangle arp with dotted-8th echo, detuned-saw pad, bass 8ths, synthesized kick/snare/hats).
// game.js itself is not modified, and none of its tracks (downtown / station / station_creepy) are used here.
// The one track left is new and original: "fall". The old "mall" loop is removed. Starts only from a user gesture.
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
  // "Fall" - NEW and original (Bryan: a "do do do do do do do" while you fall off the upstairs edge). Seven plain "do"s
  // stepping down, a breath, seven more a little lower, then back up. Not any game-show or TV theme.
  fall: {
    bpm: 132,
    chords: [[45,[69,72,76]],[41,[65,69,72]],[43,[67,71,74]],[40,[64,67,71]]],
    lead: [
      [[0,81,1],[2,79,1],[4,77,1],[6,76,1],[8,74,1],[10,72,1],[12,71,2]],
      [[0,77,1],[2,76,1],[4,74,1],[6,72,1],[8,71,1],[10,69,1],[12,67,2]],
      [[0,79,1],[2,77,1],[4,76,1],[6,74,1],[8,72,1],[10,71,1],[12,69,2]],
      [[0,76,1],[2,74,1],[4,72,1],[6,71,1],[8,69,1],[10,67,1],[12,64,3]],
    ],
    drums: { kick: 'x.......x.......', snare: '................', hat: 'x.x.x.x.x.x.x...', open: '................' },
    leadVoice: { type: 'fm', ratio: 1, index: 0.6, vol: 0.2, echo: 0.15 },
    arp: { vol: 0.012, oct: 12, sparse: true }, pad: { vol: 0.02, cutoff: 1200 }, bass: { vol: 0.1, cut: 700, wave: 'triangle' },
    mix: { kick: 0.18, snare: 0, hat: 0.03, open: 0 },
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

let stopped = false;
// the fall tune: its own small player (the radio, if on, keeps playing under it)
let fallPlayer = null;
function fallTune(on) {
  if (on) {
    if (!ac || fallPlayer || stopped) return;
    if (ac.state !== 'running' && !document.hidden) { try { ac.resume(); } catch (e) {} }
    fallPlayer = new MusicPlayer(TRACKS.fall, ac.currentTime + 0.05, 0); fallPlayer.start();
  } else if (fallPlayer) {
    const p = fallPlayer; fallPlayer = null;
    try { p.bus.gain.setValueAtTime(p.bus.gain.value, ac.currentTime); p.bus.gain.linearRampToValueAtTime(0.0001, ac.currentTime + 0.2); } catch (e) {}
    setTimeout(() => p.stop(), 300);
  }
}
export const MallMusic = {
  // call only from a real user gesture (iOS rule). Only gets the audio context ready for the fall tune; plays nothing.
  start() {
    if (stopped) return;
    try {
      if (!ac) { try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (_) {} ac = new (window.AudioContext || window.webkitAudioContext)(); buildAudioGraph(ac); }
      if (ac.state !== 'running' && !document.hidden) ac.resume();
    } catch (e) {}
  },
  fall(on) { fallTune(!!on); }, // falling off the upstairs edge: the short "do do do" tune
  get falling() { return !!fallPlayer; },
  get playing() { return false; }, get started() { return !!ac; }, // there is no mall music player at all
  get state() { return ac ? ac.state : 'none'; },
};
addEventListener('pagehide', () => MallMusic.stop());
document.addEventListener('visibilitychange', () => { if (!ac || stopped) return; if (document.hidden) ac.suspend(); else ac.resume(); });
addEventListener('pageshow', (e) => { if (e.persisted) { stopped = false; ac = null; } }); // back-button cache: allow a fresh start on the next tap
