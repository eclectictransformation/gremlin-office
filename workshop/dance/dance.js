/* Gremlin Desks dance game (Dec 1 2026, Bryan t1178u). Four lanes: left, down, up, right.
   Timing: everything is judged on the AUDIO clock (AudioContext), never on setTimeout or frame time.
   - The song starts at context time t0. Its audio (made by dance-synth.js from song.json in 4-second chunks, or later a real
     audio file) is started at exactly t0 + chunk start. A chart note at beat b is due at  t0 + chart.timing.offset + b * 60 / bpm.
   - "What is being heard right now" comes from getOutputTimestamp() (falls back to currentTime - outputLatency).
   - Key and pad presses use the event's own timestamp, mapped onto that same clock.
   - The player's timing offset (ms, kept on this device only) shifts both the arrows and the judging.
   Charts are data: songs/<id>/chart.json next to songs/<id>/song.json (or a song's own audio file). Nothing is saved. */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  // No pinch-zoom or double-tap zoom on the play surface (it would throw off a dance-pad press).
  ["gesturestart", "gesturechange", "gestureend"].forEach(function (k) {
    document.addEventListener(k, function (e) { e.preventDefault(); }, { passive: false });
  });
  document.addEventListener("dblclick", function (e) {
    if (e.target.closest && e.target.closest("#play, #pads, #stage, #lanes")) e.preventDefault();
  }, { passive: false });
  var lastTapEnd = 0;
  document.addEventListener("touchend", function (e) {
    if (!(e.target.closest && e.target.closest("#play, #pads, #stage, #lanes"))) { lastTapEnd = 0; return; }
    var now = Date.now();
    if (now - lastTapEnd < 320 && e.touches.length === 0) e.preventDefault();
    lastTapEnd = now;
  }, { passive: false });
  var WIN = { perfect: 0.045, great: 0.09, good: 0.135, miss: 0.18 };
  var POINTS = { perfect: 1000, great: 600, good: 250, miss: 0 };
  var LANE_KEYS = { ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3, KeyD: 0, KeyF: 1, KeyJ: 2, KeyK: 3 };
  var LANE_COL = ["#B8775A", "#A6B89A", "#A6B89A", "#B8775A"];
  var OFF_KEY = "gd-dance-offset-ms";
  var ac = null, index = null, cache = {}, run = null, raf = 0;
  var offsetMs = 0; try { offsetMs = +(localStorage.getItem(OFF_KEY) || 0) || 0; } catch (e) {}
  var touch = matchMedia("(pointer: coarse)").matches || ("ontouchstart" in window && innerWidth < 900);
  if (touch) document.body.classList.add("touch");

  function audio() { if (!ac) { var AC = window.AudioContext || window.webkitAudioContext; ac = new AC({ latencyHint: "interactive" }); } return ac; }
  // context time that is coming out of the speakers at performance-clock time `perf` (ms)
  function heard(perf) {
    var p = perf == null ? performance.now() : perf;
    var ts = ac.getOutputTimestamp ? ac.getOutputTimestamp() : null;
    if (ts && ts.performanceTime > 0 && ts.contextTime > 0) return ts.contextTime + Math.min(0.25, (p - ts.performanceTime) / 1000);
    return ac.currentTime - (ac.outputLatency || ac.baseLatency || 0) + (p - performance.now()) / 1000;
  }
  // song time (seconds into the audio) as the player experiences it, offset applied
  function songTime(perf) { return heard(perf) - run.t0 - offsetMs / 1000; }

  // ---------- song list ----------
  function fetchJSON(u) { return fetch(u, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error(u + " " + r.status); return r.json(); }); }
  var DIFF_NAMES = { easy: "Easy", medium: "Medium", hard: "Hard" };
  function showSongs() {
    var ul = $("songs"); ul.innerHTML = "";
    index.songs.forEach(function (s) {
      var li = document.createElement("li"); li.className = "song";
      var m = Math.floor(s.seconds / 60), sec = Math.round(s.seconds % 60);
      li.innerHTML = "<h3></h3><p class='meta'></p><div class='diffs'></div>";
      li.querySelector("h3").textContent = s.title;
      li.querySelector(".meta").textContent = s.style + " · " + s.bpm + " BPM · " + m + ":" + (sec < 10 ? "0" : "") + sec;
      Object.keys(s.difficulties).forEach(function (k) { var b = document.createElement("button"); b.type = "button";
        b.innerHTML = DIFF_NAMES[k] + "<b>" + s.difficulties[k].level + "</b>"; b.title = DIFF_NAMES[k] + ", level " + s.difficulties[k].level + " of 10, " + s.difficulties[k].notes + " arrows";
        b.dataset.song = s.id; b.dataset.diff = k; b.onclick = function () { start(s.id, k); }; li.querySelector(".diffs").appendChild(b); });
      ul.appendChild(li);
    });
  }
  // A song is either note data played by dance-synth.js (rendered in chunks while you wait, and while you play if needed)
  // or, later, a real audio file named in song.json ("audio": "track.mp3") with its chart.json next to it.
  function loadSong(id) {
    if (cache[id]) return cache[id];
    var meta = index.songs.find(function (s) { return s.id === id; }), dir = "songs/" + meta.dir;
    cache[id] = Promise.all([fetchJSON(dir + "song.json"), fetchJSON(dir + "chart.json")]).then(function (r) {
      var song = r[0], chart = r[1], S = { meta: meta, song: song, chart: chart };
      if (song.audio) return fetch(dir + song.audio).then(function (x) { return x.arrayBuffer(); })
        .then(function (ab) { return new Promise(function (res, rej) { var p = audio().decodeAudioData(ab, res, rej); if (p && p.then) p.then(res, rej); }); })
        .then(function (buf) { var c = { start: 0, buffer: buf }; S.audio = { duration: buf.duration, chunks: [c], readyUntil: function () { return buf.duration; }, speed: function () { return 99; },
          onChunk: function (cb) { cb(c); }, offChunk: function () {}, done: Promise.resolve() }; return S; });
      var sr = audio().sampleRate >= 44100 ? 32000 : Math.max(22050, audio().sampleRate);
      S.audio = window.DanceSynth.prepare(song, { sampleRate: sr, chunkSeconds: 4, concurrency: 2 });
      S.audio.done.catch(function () { delete cache[id]; });
      return S;
    });
    cache[id].catch(function () { delete cache[id]; });
    return cache[id];
  }
  // start once enough is rendered that the rest will be ready before the music gets there
  function whenReady(A, onProgress) { return new Promise(function (res) { (function check() {
    var u = A.readyUntil(), D = A.duration, r = A.speed(), need = Math.min(D, Math.max(A.chunkSeconds ? 2 * A.chunkSeconds : 0, r > 0 ? D * (1 - r * 0.85) + 4 : D));
    if (u >= need - 1e-6 || u >= D - 1e-6) return res(); onProgress(Math.min(99, Math.round(100 * u / need))); setTimeout(check, 100); })(); }); }

  // ---------- playing ----------
  function noteTimes(chart, diff) {
    var tm = chart.timing, spb = 60 / tm.bpm, list = chart.charts[diff].notes.map(function (n) { return { t: tm.offset + n[0] * spb, beat: n[0], lane: n[1], j: null, dt: 0 }; });
    list.sort(function (a, b) { return a.t - b.t || a.lane - b.lane; }); return list;
  }
  function start(id, diff) {
    var ctx = audio(); if (ctx.state !== "running") ctx.resume();
    $("load").hidden = false; $("load-h").textContent = "Getting the music ready…";
    var t0p = performance.now();
    loadSong(id).then(function (S) {
      return whenReady(S.audio, function (pct) { $("load-h").textContent = "Getting the music ready… " + pct + "%"; }).then(function () { return S; });
    }).then(function (S) {
      var waitMs = Math.round(performance.now() - t0p);
      $("load").hidden = true; $("pick").hidden = true; $("play").hidden = false;
      var notes = noteTimes(S.chart, diff);
      run = { id: id, diff: diff, S: S, notes: notes, next: 0, score: 0, combo: 0, best: 0, tally: { perfect: 0, great: 0, good: 0, miss: 0 },
        flash: [0, 0, 0, 0], judge: null, held: [false, false, false, false], spb: 60 / S.chart.timing.bpm, beat0: S.chart.timing.offset,
        speed: +$("speed").value || 1.5, waitMs: waitMs, srcs: [], t0: 0, ended: false, log: [], dur: S.audio.duration, lateChunks: 0 };
      $("hud-song").textContent = S.meta.title + " · " + DIFF_NAMES[diff];
      $("hud-score").textContent = "0";
      resize();
      var R = run, go = function () {
        R.t0 = ctx.currentTime + 0.6;
        // every chunk starts at exactly t0 + its own start time on the audio clock (late chunks join at the right point)
        R.onChunkCb = function (c) { if (R.ended) return; var when = R.t0 + c.start, src = ctx.createBufferSource(); src.buffer = c.buffer; src.connect(ctx.destination);
          var now = ctx.currentTime; if (when >= now) src.start(when); else { R.lateChunks++; if (now - when < c.buffer.duration) src.start(now, now - when); else return; }
          R.srcs.push(src); };
        S.audio.onChunk(R.onChunkCb);
        cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); };
      if (ctx.state !== "running") ctx.resume().then(go); else go();
    }).catch(function (e) { $("load-h").textContent = "That song didn't load. Try again?"; setTimeout(function () { $("load").hidden = true; }, 2500); console.error(e); });
  }
  function stopAudio(R) { if (!R) return; if (R.S && R.S.audio && R.onChunkCb) R.S.audio.offChunk(R.onChunkCb); R.srcs.forEach(function (s) { try { s.stop(); } catch (e) {} }); R.srcs = []; }
  function judge(n, dt) {
    var a = Math.abs(dt), j = a <= WIN.perfect ? "perfect" : a <= WIN.great ? "great" : a <= WIN.good ? "good" : "miss";
    n.j = j; n.dt = dt; run.tally[j]++; run.score += POINTS[j];
    if (j === "miss") run.combo = 0; else { run.combo++; run.best = Math.max(run.best, run.combo); }
    run.judge = { j: j, dt: dt, at: performance.now() };
    $("hud-score").textContent = shownScore();
    run.log.push([n.t, n.lane, j, Math.round(dt * 1000)]);
  }
  function shownScore() { return String(Math.round((run.score / (POINTS.perfect * run.notes.length)) * 1000000)); }
  function press(lane, perf) {
    if (!run || run.ended || ac.state !== "running") return;
    run.flash[lane] = performance.now();
    var s = songTime(perf), best = null;
    for (var i = run.next; i < run.notes.length; i++) { var n = run.notes[i]; if (n.t - s > WIN.miss) break;
      if (n.j || n.lane !== lane) continue; if (Math.abs(n.t - s) <= WIN.miss && (!best || Math.abs(n.t - s) < Math.abs(best.t - s))) best = n; }
    if (best) judge(best, s - best.t);
  }
  function finish() {
    if (!run || run.ended) return; run.ended = true; cancelAnimationFrame(raf); stopAudio(run);
    run.notes.forEach(function (n) { if (!n.j) judge(n, WIN.miss + 0.01); });
    var t = run.tally, hits = run.log.filter(function (l) { return l[2] !== "miss"; });
    $("end-k").textContent = run.S.meta.title + " · " + DIFF_NAMES[run.diff];
    $("end-score").textContent = shownScore();
    ["perfect", "great", "good", "miss"].forEach(function (k) { $("n-" + k).textContent = t[k]; }); $("n-combo").textContent = run.best;
    if (hits.length >= 8) { var avg = hits.reduce(function (a, l) { return a + l[3]; }, 0) / hits.length;
      $("end-timing").textContent = "On average you hit " + Math.abs(Math.round(avg)) + " ms " + (avg >= 0 ? "late" : "early") + "." + (Math.abs(avg) > 25 ? " Find my offset can fix that." : "");
    } else $("end-timing").textContent = "";
    $("end").hidden = false; setTimeout(function () { $("again").focus(); }, 50);
  }
  function quit() { if (run) { run.ended = true; stopAudio(run); } cancelAnimationFrame(raf);
    if (ac && ac.state === "suspended") ac.resume(); $("paused").hidden = true; $("end").hidden = true; $("play").hidden = true; $("pick").hidden = false; run = null; }
  function pause() { if (!run || run.ended || ac.state !== "running") return; ac.suspend(); $("paused").hidden = false; setTimeout(function () { $("resume").focus(); }, 30); }
  function resume() { if (!run) return; $("paused").hidden = true; ac.resume(); }

  // ---------- drawing ----------
  var cv = $("lanes"), g = cv.getContext("2d"), W = 0, H = 0, dpr = 1;
  function resize() { var r = cv.getBoundingClientRect(); dpr = Math.min(2, window.devicePixelRatio || 1); W = r.width; H = r.height; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  addEventListener("resize", function () { if (!$("play").hidden) resize(); });
  function arrow(x, y, s, lane, fill, line) { // vector arrow pointing up, turned for its lane
    var rot = [-Math.PI / 2, Math.PI, 0, Math.PI / 2][lane];
    g.save(); g.translate(x, y); g.rotate(rot); g.beginPath();
    g.moveTo(0, -s * 0.5); g.lineTo(s * 0.46, -s * 0.04); g.lineTo(s * 0.2, -s * 0.04); g.lineTo(s * 0.2, s * 0.46); g.lineTo(-s * 0.2, s * 0.46); g.lineTo(-s * 0.2, -s * 0.04); g.lineTo(-s * 0.46, -s * 0.04); g.closePath();
    if (fill) { g.fillStyle = fill; g.fill(); } g.lineJoin = "round"; g.lineWidth = Math.max(2, s * 0.06); g.strokeStyle = line || "#1A1A18"; g.stroke(); g.restore(); }
  function frame() {
    if (!run || run.ended) return; raf = requestAnimationFrame(frame);
    if (ac.state !== "running") return;
    var s = songTime(), now = performance.now();
    for (var i = run.next; i < run.notes.length; i++) { var n = run.notes[i]; if (n.j) { if (i === run.next) run.next++; continue; } if (s - n.t > WIN.miss) judge(n, s - n.t); else break; }
    while (run.next < run.notes.length && run.notes[run.next].j) run.next++;
    if (s > run.dur + 0.3) { finish(); return; }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    var lw = Math.min(W / 4, 120), x0 = (W - lw * 4) / 2, size = Math.min(lw * 0.78, 92), recY = Math.max(size * 0.75, H * 0.13);
    var pxs = (H - recY + size) / (1.9 / run.speed); // pixels per second
    // lanes and the measure lines (they scroll with the beat, so they show the sync)
    for (var l = 0; l < 4; l++) { g.fillStyle = l % 2 ? "rgba(241,237,226,.04)" : "rgba(241,237,226,.07)"; g.fillRect(x0 + l * lw, 0, lw, H); }
    var beatNow = (s - run.beat0) / run.spb;
    for (var b = Math.ceil(beatNow); ; b++) { var y = recY + (run.beat0 + b * run.spb - s) * pxs; if (y > H + 10) break;
      g.fillStyle = b % 4 === 0 ? "rgba(243,217,139,.35)" : "rgba(241,237,226,.10)"; g.fillRect(x0, y - (b % 4 === 0 ? 1.5 : 0.5), lw * 4, b % 4 === 0 ? 3 : 1); }
    // receptors: they pulse on every beat
    var ph = beatNow - Math.floor(beatNow), pulse = beatNow >= 0 ? Math.max(0, 1 - ph * 4) : 0;
    for (l = 0; l < 4; l++) { var cx = x0 + lw * (l + 0.5), hit = now - run.flash[l] < 110;
      arrow(cx, recY, size * (1 + pulse * 0.06), l, hit ? "rgba(243,217,139,.9)" : "rgba(241,237,226," + (0.12 + pulse * 0.18) + ")", "#F1EDE2"); }
    // arrows
    for (i = run.next; i < run.notes.length; i++) { n = run.notes[i]; var yy = recY + (n.t - s) * pxs; if (yy > H + size) break;
      if (n.j) continue; var jump = (i > 0 && run.notes[i - 1].t === n.t) || (i + 1 < run.notes.length && run.notes[i + 1].t === n.t);
      arrow(x0 + lw * (n.lane + 0.5), yy, size, n.lane, jump ? "#f3d98b" : LANE_COL[n.lane]); }
    // judgement + combo
    if (run.judge && now - run.judge.at < 600) { var J = run.judge, a = 1 - (now - J.at) / 600;
      g.globalAlpha = Math.max(0, a); g.textAlign = "center"; g.font = "800 " + Math.round(Math.min(44, W / 9)) + "px Georgia, serif";
      g.lineWidth = 5; g.strokeStyle = "#1A1A18"; var label = { perfect: "Perfect", great: "Great", good: "Good", miss: "Miss" }[J.j];
      var ty = H * 0.48; g.strokeText(label, W / 2, ty); g.fillStyle = J.j === "perfect" ? "#f3d98b" : J.j === "great" ? "#A6B89A" : J.j === "good" ? "#F1EDE2" : "#B8775A"; g.fillText(label, W / 2, ty);
      if (J.j !== "miss" && J.j !== "perfect") { g.font = "600 15px system-ui, sans-serif"; g.fillStyle = "#F1EDE2"; g.fillText(J.dt < 0 ? "early" : "late", W / 2, ty + 24); }
      g.globalAlpha = 1; }
    if (run.combo >= 4) { g.textAlign = "center"; g.font = "800 " + Math.round(Math.min(34, W / 12)) + "px Georgia, serif"; g.fillStyle = "#F1EDE2"; g.fillText(run.combo + " combo", W / 2, H * 0.62); }
    // song progress
    g.fillStyle = "rgba(241,237,226,.25)"; g.fillRect(0, H - 4, W, 4); g.fillStyle = "#A6B89A"; g.fillRect(0, H - 4, W * Math.max(0, Math.min(1, s / run.dur)), 4);
    if (window.__danceProbe) window.__danceProbe(s, recY, pxs);
  }

  // ---------- input ----------
  addEventListener("keydown", function (e) {
    if (!$("calib").hidden) { if (e.code === "Space") { e.preventDefault(); if (!e.repeat) calibTap(e.timeStamp); } else if (e.key === "Escape") calibClose(); return; }
    if (!run) return;
    if (e.key === "Escape" || e.code === "KeyP") { e.preventDefault(); if ($("paused").hidden) pause(); else resume(); return; }
    var lane = LANE_KEYS[e.code] != null ? LANE_KEYS[e.code] : LANE_KEYS[e.key];
    if (lane == null) return; e.preventDefault(); if (e.repeat || run.held[lane]) return; run.held[lane] = true; press(lane, e.timeStamp);
  });
  addEventListener("keyup", function (e) { var lane = LANE_KEYS[e.code] != null ? LANE_KEYS[e.code] : LANE_KEYS[e.key]; if (run && lane != null) run.held[lane] = false; });
  // Dance pad (t1192u): multi-touch from the first touchstart, like two feet. One finger never hits two pads
  // (gaps and the center are dead space). A finger that lands on a pad stays on that pad until it lifts.
  (function setupPads() {
    var root = $("pads"); if (!root) return;
    var held = {}, nOn = [0, 0, 0, 0];
    function padAt(x, y) {
      var els = root.querySelectorAll(".pad");
      for (var i = 0; i < els.length; i++) {
        var r = els[i].getBoundingClientRect();
        if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return +els[i].dataset.lane;
      }
      return null;
    }
    function light(lane, on) {
      var el = root.querySelector('.pad[data-lane="' + lane + '"]');
      if (el) el.classList.toggle("on", on);
    }
    function down(lane, id, ts) {
      if (lane == null || held[id] != null) return;
      held[id] = lane; nOn[lane]++;
      if (nOn[lane] === 1) { light(lane, true); press(lane, ts); }
    }
    function up(id) {
      var lane = held[id]; if (lane == null) return;
      delete held[id]; nOn[lane]--;
      if (nOn[lane] <= 0) { nOn[lane] = 0; light(lane, false); }
    }
    root.addEventListener("touchstart", function (e) {
      e.preventDefault();
      for (var i = 0; i < e.changedTouches.length; i++) {
        var t = e.changedTouches[i];
        down(padAt(t.clientX, t.clientY), "t" + t.identifier, e.timeStamp);
      }
    }, { passive: false });
    root.addEventListener("touchmove", function (e) { e.preventDefault(); }, { passive: false });
    function touchEnd(e) {
      e.preventDefault();
      for (var i = 0; i < e.changedTouches.length; i++) up("t" + e.changedTouches[i].identifier);
    }
    root.addEventListener("touchend", touchEnd, { passive: false });
    root.addEventListener("touchcancel", touchEnd, { passive: false });
    root.addEventListener("pointerdown", function (e) {
      if (e.pointerType === "touch") return; // already handled on touchstart (and first, with no click delay)
      if (e.button != null && e.button !== 0) return;
      e.preventDefault();
      down(padAt(e.clientX, e.clientY), "p" + e.pointerId, e.timeStamp);
      try { root.setPointerCapture(e.pointerId); } catch (x) {}
    });
    function pointerEnd(e) { if (e.pointerType === "touch") return; up("p" + e.pointerId); }
    root.addEventListener("pointerup", pointerEnd);
    root.addEventListener("pointercancel", pointerEnd);
    root.addEventListener("lostpointercapture", pointerEnd);
    root.addEventListener("contextmenu", function (e) { e.preventDefault(); });
  })();
  $("pause-btn").onclick = pause; $("resume").onclick = resume; $("quit").onclick = quit;
  $("again").onclick = function () { var id = run.id, d = run.diff; $("end").hidden = true; start(id, d); };
  $("other").onclick = quit;
  document.addEventListener("visibilitychange", function () { if (document.hidden) pause(); });
  addEventListener("blur", function () { if (run && !run.ended && !touch) pause(); });

  // ---------- timing offset ----------
  function showOff() { $("off").value = offsetMs; $("off-v").textContent = (offsetMs > 0 ? "+" : "") + offsetMs + " ms"; }
  $("off").addEventListener("input", function () { offsetMs = +$("off").value; showOff(); try { localStorage.setItem(OFF_KEY, String(offsetMs)); } catch (e) {} });
  showOff();
  var cal = null;
  function calibOpen() { $("calib").hidden = false; $("calib-msg").textContent = "You'll hear 16 clicks. Tap the button (or press Space) on each click, starting from the fifth."; $("calib-start").disabled = false; $("calib-start").focus(); }
  function calibClose() { $("calib").hidden = true; cal = null; }
  function calibStart() {
    var ctx = audio(); var go = function () { var spb = 0.6, t0 = ctx.currentTime + 0.5, clicks = [];
      for (var i = 0; i < 16; i++) { var t = t0 + i * spb, o = ctx.createOscillator(), gg = ctx.createGain(); o.frequency.value = i % 4 ? 880 : 1320;
        gg.gain.setValueAtTime(0.5, t); gg.gain.exponentialRampToValueAtTime(0.001, t + 0.06); o.connect(gg); gg.connect(ctx.destination); o.start(t); o.stop(t + 0.08); clicks.push(t); }
      cal = { clicks: clicks, taps: [] }; $("calib-start").disabled = true; $("calib-msg").textContent = "Listen… then tap on each click.";
      setTimeout(function () { if (!cal) return; calibDone(); }, (0.5 + 16 * spb + 0.6) * 1000); };
    if (ctx.state !== "running") ctx.resume().then(go); else go();
  }
  function calibTap(perf) { if (!cal) return; var tb = $("calib-tap"); tb.classList.add("on"); setTimeout(function () { tb.classList.remove("on"); }, 90);
    var h = heard(perf), best = null; cal.clicks.forEach(function (c, i) { if (i < 4) return; if (best === null || Math.abs(h - c) < Math.abs(h - best)) best = c; });
    if (best !== null && Math.abs(h - best) < 0.3) cal.taps.push(h - best); }
  function calibDone() { var d = cal.taps.slice().sort(function (a, b) { return a - b; }); cal = null; $("calib-start").disabled = false;
    if (d.length < 6) { $("calib-msg").textContent = "Not enough taps to tell. Try again?"; return; }
    var med = d[Math.floor(d.length / 2)], ms = Math.max(-250, Math.min(250, Math.round(med * 1000 / 5) * 5));
    offsetMs = ms; showOff(); try { localStorage.setItem(OFF_KEY, String(ms)); } catch (e) {}
    $("calib-msg").textContent = "You tap about " + Math.abs(ms) + " ms " + (ms >= 0 ? "after" : "before") + " the click, so the offset is now " + (ms > 0 ? "+" : "") + ms + " ms."; }
  $("calib-go").onclick = calibOpen; $("calib-x").onclick = calibClose; $("calib-start").onclick = calibStart;
  $("calib-tap").addEventListener("pointerdown", function (e) { e.preventDefault(); calibTap(e.timeStamp); });

  // ---------- go ----------
  fetchJSON("songs/index.json").then(function (ix) { index = ix; showSongs(); })
    .catch(function () { $("songs").innerHTML = "<li class='loading'>The song list didn't load. Try reloading the page.</li>"; });
  // local tests only: read-only peek at the state (no saving, no network)
  window.__dance = { get run() { return run; }, get ac() { return ac; }, get cal() { return cal; }, heard: function (p) { return heard(p); }, songTime: function (p) { return songTime(p); }, start: start, press: press, loadSong: loadSong, finish: finish,
    setOffset: function (ms) { offsetMs = ms; showOff(); } };
})();
