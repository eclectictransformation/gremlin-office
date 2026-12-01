/* Gremlin Desks dance game: the little synth. It renders a song.json (note data written in tools/compose-songs.mjs) with
   OfflineAudioContexts, in 4-second chunks, so every note sits exactly at offset + beat * 60 / bpm seconds. The game starts
   each chunk at exactly t0 + its start time on the one audio clock and reads the arrows from chart.json, made from the same
   notes.
   Every sound is made here from plain oscillators and noise. No samples, no recordings. (Pip, Dec 1 2026) */
(function () {
  "use strict";
  var OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  function hz(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function noiseBuf(ctx) { var n = ctx.sampleRate, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0), s = 12345;
    for (var i = 0; i < n; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; d[i] = (s / 0x3fffffff) - 1; } return b; } // seeded: same song, same sound
  function env(g, t, a, peak, dec, sus, rel, end) { // attack, decay to sustain, release at end
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.setTargetAtTime(peak * sus, t + a, dec); g.gain.setValueAtTime(peak * sus, Math.max(end, t + a)); // approx hold
    g.gain.setTargetAtTime(0.0001, Math.max(end, t + a), rel); }
  function pulseWave(ctx, duty) { var N = 32, re = new Float32Array(N), im = new Float32Array(N);
    for (var k = 1; k < N; k++) im[k] = (2 / (k * Math.PI)) * Math.sin(Math.PI * k * duty); return ctx.createPeriodicWave(re, im); }

  // One chunk: only the notes that START in [a, b) seconds, rendered into their own small OfflineAudioContext that runs long
  // enough for their tails. Small graphs render far faster than one huge one. The chunks are played back (or stitched)
  // at exactly t0 + a on the same clock, so overlapping tails simply add up and every note keeps its exact time.
  function plan(song) {
    var spb = 60 / song.bpm, off = song.offset || 0, all = [];
    Object.keys(song.tracks).forEach(function (name) { var ins = song.instruments[name] || { type: name };
      song.tracks[name].forEach(function (n) { all.push({ name: name, ins: ins, t: off + n[0] * spb, end: off + (n[0] + (n[1] || 0)) * spb, n: n }); }); });
    all.sort(function (a, b) { return a.t - b.t; });
    return { spb: spb, all: all, kicks: all.filter(function (e) { return e.ins.type === "kick"; }).map(function (e) { return e.t; }),
      duration: off + song.lengthBeats * spb + (song.tailSeconds || 2) };
  }
  function renderChunk(song, P, a, b, sr) {
    var spb = P.spb, evs = P.all.filter(function (e) { return e.t >= a && e.t < b; });
    var lastEnd = evs.reduce(function (m, e) { return Math.max(m, e.end); }, b);
    var len = Math.min(P.duration + 2.5, lastEnd + 2.6) - a;
    var ctx = new OAC(1, Math.max(1, Math.ceil(len * sr)), sr);
    var noise = noiseBuf(ctx), T = function (t) { return t - a; };
    var out = ctx.createGain(); out.gain.value = 0.62;
    var shaper = ctx.createWaveShaper(), curve = new Float32Array(1024); for (var i = 0; i < 1024; i++) { var x = i / 511.5 - 1; curve[i] = Math.tanh(1.4 * x) / Math.tanh(1.4); }
    shaper.curve = curve; out.connect(shaper); shaper.connect(ctx.destination); var master = out; // soft limiter, no memory between chunks
    var delay = ctx.createDelay(1.5); delay.delayTime.value = spb * 0.75; var fb = ctx.createGain(); fb.gain.value = 0.3; var dlp = ctx.createBiquadFilter(); dlp.frequency.value = 2500;
    delay.connect(dlp); dlp.connect(fb); fb.connect(delay); dlp.connect(master);
    var buses = {};
    function bus(name, ins) { if (buses[name]) return buses[name]; var g = ctx.createGain(); g.gain.value = ins.gain == null ? 0.3 : ins.gain; g.connect(master);
      if (ins.delay) { var s = ctx.createGain(); s.gain.value = ins.delay; g.connect(s); s.connect(delay); }
      if (ins.pump) P.kicks.forEach(function (t) { if (t < a - spb || t > a + len) return; var lt = Math.max(0, T(t)); g.gain.setValueAtTime(ins.gain * 0.35, lt); g.gain.linearRampToValueAtTime(ins.gain, lt + spb * 0.6); }); // trance "pumping"
      return (buses[name] = g); }
    function noiseHit(dst, t, dur, type, f, q, peak, decay) { var s = ctx.createBufferSource(); s.buffer = noise; s.loop = true;
      var fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q || 0.7; var g = ctx.createGain();
      g.gain.setValueAtTime(peak, t); g.gain.exponentialRampToValueAtTime(0.0008, t + decay);
      s.connect(fl); fl.connect(g); g.connect(dst); s.start(t, ((t + a) * 7.31) % 0.5); s.stop(t + decay + 0.02); }
    var waves = {};
    var play = {
      kick: function (d, t, n, ins) { var o = ctx.createOscillator(), g = ctx.createGain(), p = ins.punch || 1; o.frequency.setValueAtTime(160 * p, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.11);
        g.gain.setValueAtTime(n[3], t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.32); o.connect(g); g.connect(d); o.start(t); o.stop(t + 0.35);
        noiseHit(d, t, 0.01, "highpass", 3000, 0.7, 0.25 * n[3], 0.012); },
      snare: function (d, t, n, ins) { if (ins.chip) { noiseHit(d, t, 0.1, "bandpass", 3000, 0.6, n[3], 0.09); return; }
        noiseHit(d, t, 0.18, "bandpass", 1900, 0.8, n[3], 0.16); var o = ctx.createOscillator(), g = ctx.createGain(); o.type = "triangle"; o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(160, t + 0.08);
        g.gain.setValueAtTime(0.5 * n[3], t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.1); o.connect(g); g.connect(d); o.start(t); o.stop(t + 0.12); },
      clap: function (d, t, n) { [0, 0.011, 0.022].forEach(function (k, i) { noiseHit(d, t + k, 0.03, "bandpass", 1300, 1.2, n[3] * (i === 2 ? 1 : 0.7), i === 2 ? 0.15 : 0.02); }); },
      chat: function (d, t, n) { noiseHit(d, t, 0.04, "highpass", 7500, 0.7, n[3], 0.04); },
      ohat: function (d, t, n, ins) { noiseHit(d, t, 0.2, "highpass", 6500, 0.7, n[3], ins.short ? 0.07 : 0.17); },
      click: function (d, t, n) { var b = ctx.createBuffer(1, 2, sr); b.getChannelData(0)[0] = n[3]; var s = ctx.createBufferSource(); s.buffer = b; s.connect(d); s.start(t); }, // metronome / timing probe
      crash: function (d, t, n) { noiseHit(d, t, 1.6, "highpass", 4500, 0.5, n[3], 1.6); },
      riser: function (d, t, n) { var s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; var f = ctx.createBiquadFilter(); f.type = "bandpass"; f.Q.value = 2;
        var len = n[1] * spb; f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(7000, t + len); var g = ctx.createGain();
        g.gain.setValueAtTime(0.001, t); g.gain.exponentialRampToValueAtTime(n[3], t + len); g.gain.setValueAtTime(0.0001, t + len + 0.01);
        s.connect(f); f.connect(g); g.connect(d); s.start(t); s.stop(t + len + 0.05); },
      bass: function (d, t, n, ins) { var len = n[1] * spb, o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = ins.wave || "sawtooth"; o.frequency.value = hz(n[2]);
        f.type = "lowpass"; f.Q.value = 4; f.frequency.setValueAtTime((ins.cutoff || 900) * 2.2, t); f.frequency.setTargetAtTime(ins.cutoff || 900, t, 0.04);
        env(g, t, 0.004, n[3], 0.08, 0.7, 0.02, t + len); o.connect(f); f.connect(g); g.connect(d); o.start(t); o.stop(t + len + 0.15); },
      reese: function (d, t, n, ins) { var len = n[1] * spb, f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = "lowpass"; f.Q.value = 2; f.frequency.setValueAtTime(ins.cutoff || 500, t);
        f.frequency.linearRampToValueAtTime((ins.cutoff || 500) * 1.8, t + len); env(g, t, 0.01, n[3], 0.2, 0.85, 0.04, t + len);
        [-9, 9].forEach(function (c) { var o = ctx.createOscillator(); o.type = "sawtooth"; o.frequency.value = hz(n[2]); o.detune.value = c; o.connect(f); o.start(t); o.stop(t + len + 0.25); });
        var sub = ctx.createOscillator(); sub.frequency.value = hz(n[2]); var sg = ctx.createGain(); sg.gain.value = 0.8; sub.connect(sg); sg.connect(g); sub.start(t); sub.stop(t + len + 0.25);
        f.connect(g); g.connect(d); },
      pad: function (d, t, n, ins) { var len = n[1] * spb, f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = "lowpass"; f.frequency.value = ins.cutoff || 1400;
        env(g, t, Math.min(0.25, len / 3), n[3], 0.5, 0.8, 0.25, t + len);
        [-7, 7].forEach(function (c) { var o = ctx.createOscillator(); o.type = "sawtooth"; o.frequency.value = hz(n[2]); o.detune.value = c; o.connect(f); o.start(t); o.stop(t + len + 1.2); });
        f.connect(g); g.connect(d); },
      pluck: function (d, t, n, ins) { var len = n[1] * spb, o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = ins.wave || "square"; o.frequency.value = hz(n[2]);
        f.type = "lowpass"; f.Q.value = 3; f.frequency.setValueAtTime((ins.cutoff || 2600) * 1.6, t); f.frequency.setTargetAtTime((ins.cutoff || 2600) * 0.35, t, ins.long ? 0.18 : 0.06);
        env(g, t, 0.003, n[3], ins.long ? 0.25 : 0.09, ins.long ? 0.5 : 0.25, 0.05, t + len); o.connect(f); f.connect(g); g.connect(d); o.start(t); o.stop(t + len + 0.4); },
      supersaw: function (d, t, n, ins) { var len = n[1] * spb, f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = "lowpass"; f.Q.value = 1.5;
        f.frequency.setValueAtTime((ins.cutoff || 4000) * 1.4, t); f.frequency.setTargetAtTime(ins.cutoff || 4000, t, 0.08);
        env(g, t, 0.005, n[3], 0.15, 0.75, 0.06, t + len);
        [-14, 0, 14].forEach(function (c) { var o = ctx.createOscillator(); o.type = "sawtooth"; o.frequency.value = hz(n[2]); o.detune.value = c; o.connect(f); o.start(t); o.stop(t + len + 0.5); });
        f.connect(g); g.connect(d); },
      chip: function (d, t, n, ins) { var len = n[1] * spb, o = ctx.createOscillator(), g = ctx.createGain(), k = "p" + (ins.duty || 0.5);
        o.setPeriodicWave(waves[k] || (waves[k] = pulseWave(ctx, ins.duty || 0.5))); o.frequency.value = hz(n[2]);
        env(g, t, 0.002, n[3], 0.12, 0.6, 0.03, t + len); o.connect(g); g.connect(d); o.start(t); o.stop(t + len + 0.25); }
    };
    evs.forEach(function (e) { var fn = play[e.ins.type]; if (fn) fn(bus(e.name, e.ins), T(e.t), e.n, e.ins); });
    return new Promise(function (res, rej) { var p = ctx.startRendering(); if (p && p.then) p.then(res, rej); else ctx.oncomplete = function (ev) { res(ev.renderedBuffer); }; });
  }
  // prepare(): starts rendering the chunks in order (a few at a time) and reports each one as it lands.
  function prepare(song, opts) {
    opts = opts || {}; var sr = opts.sampleRate || 32000, size = opts.chunkSeconds || 4, P = plan(song), chunks = [], listeners = [], t0 = performance.now();
    for (var a = 0; a < P.duration; a += size) chunks.push({ start: a, buffer: null });
    var R = { duration: P.duration, sampleRate: sr, chunkSeconds: size, chunks: chunks, renderMs: 0,
      onChunk: function (cb) { listeners.push(cb); chunks.forEach(function (c) { if (c.buffer) cb(c); }); },
      offChunk: function (cb) { listeners = listeners.filter(function (x) { return x !== cb; }); },
      readyUntil: function () { var u = 0; for (var i = 0; i < chunks.length; i++) { if (!chunks[i].buffer) break; u = Math.min(P.duration, chunks[i].start + size); } return u; },
      speed: function () { var u = R.readyUntil(), ms = performance.now() - t0; return u > 0 ? u / (ms / 1000) : 0; } };
    var next = 0, conc = opts.concurrency || 2;
    R.done = new Promise(function (resolve, reject) { var left = chunks.length;
      function pump() { if (next >= chunks.length) return; var c = chunks[next++];
        renderChunk(song, P, c.start, c.start + size, sr).then(function (buf) { c.buffer = buf; listeners.slice().forEach(function (cb) { cb(c); });
          if (--left === 0) { R.renderMs = Math.round(performance.now() - t0); resolve(R); } else pump(); }, reject); }
      for (var k = 0; k < conc; k++) pump(); });
    return R;
  }
  // render(): the whole song as ONE buffer (chunks added together at their exact start sample). Used by tests and tools.
  function render(song, opts) {
    var R = prepare(song, opts);
    return R.done.then(function () { var sr = R.sampleRate, n = Math.ceil(R.duration * sr), ctx = new OAC(1, n, sr), out = ctx.createBuffer(1, n, sr), d = out.getChannelData(0);
      R.chunks.forEach(function (c) { var s = c.buffer.getChannelData(0), at = Math.round(c.start * sr); for (var i = 0; i < s.length && at + i < n; i++) d[at + i] += s[i]; });
      return out; });
  }
  window.DanceSynth = { render: render, prepare: prepare };
})();
