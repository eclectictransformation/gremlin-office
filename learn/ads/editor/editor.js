/* Splash ad editor for Learn (Desks / Eclectic Transformation). LOCAL PREVIEW.
   Two paths: upload a finished 16:9, or choose one of Moth's ten DRAFT layouts
   (copied from /workspace/shared-projects/sponsor-ad-layouts-01/, still pending Bryan's approval; not published).
   The layout path renders straight from each layout's template.json (1920x1080). No new layout art is drawn here.
   Three sponsor colors (CSS tokens): background, border, text. Terracotta is a fixed Learn accent.
   Drag the logo and the other picture; Reset goes back to that layout's template positions.
   Submitted ads wait for Bryan. Approving does not turn an ad on. */
(function () {
  "use strict";
  var L = window.DesksLearn;
  var app = document.getElementById("app");
  var LAYOUT_BASE = "../layouts/";
  /* Live: Moth's ten layouts are not on the live list yet (Bryan has not yessed them), so only the upload path is offered. */
  var LAYOUTS_ON = false;
  var LAYOUTS = [
    { n: 1, id: "splash-classic-01", name: "Classic stack", dir: "01-classic-stack" },
    { n: 2, id: "splash-logo-row-01", name: "Logo and name in a row", dir: "02-logo-name-row" },
    { n: 3, id: "splash-split-left-01", name: "Text left, picture right", dir: "03-split-text-left" },
    { n: 4, id: "splash-split-right-01", name: "Picture left, text right", dir: "04-split-text-right" },
    { n: 5, id: "splash-top-band-01", name: "Top band", dir: "05-top-band" },
    { n: 6, id: "splash-footer-band-01", name: "Footer band", dir: "06-footer-band" },
    { n: 7, id: "splash-frame-01", name: "Inner frame", dir: "07-inner-frame" },
    { n: 8, id: "splash-corner-01", name: "Corner logo", dir: "08-corner-logo" },
    { n: 9, id: "splash-mid-row-01", name: "Logo beside picture", dir: "09-logo-picture-row" },
    { n: 10, id: "splash-header-left-01", name: "Left header", dir: "10-header-left" }
  ];
  var DEFAULT_COLORS = { background: "#F1EDE2", border: "#1A1A18", text: "#3A4A33" };
  var ACCENT = "#B8775A"; /* fixed Learn terracotta, not one of the three */
  var TITLE_SAFE = { x: 96, y: 54, w: 1728, h: 972 };
  var KICKER_FALLBACK = "This video is brought to you by";
  var HINT_FALLBACK = "This continues in a moment. You do not have to click.";

  var path = LAYOUTS_ON ? "" : "upload";  /* "upload" | "layout" */
  var layout = 0;           /* 1..10 */
  var tpl = null;           /* template.json of the chosen layout */
  var tplCache = {};
  var name = "", special = "", url = "", sponsorId = "";
  var showSpecial = false, showUrl = false;   /* optional slots, OFF by default */
  var pictureFit = "cover";                    /* cover by default, contain as an option */
  var colors = Object.assign({}, DEFAULT_COLORS);
  var positions = { logo: null, picture: null }; /* px at 1920x1080 */
  var files = { finished: null, logo: null, picture: null };
  var urls = { finished: "", logo: "", picture: "" };
  var imgs = { logo: null, picture: null };
  var moveMode = false, sel = null, drag = null;
  var err = "", sent = false, not16 = "", fitNotes = [];

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function L_(n) { return LAYOUTS[n - 1]; }
  function layer(id) { return tpl ? tpl.layers.filter(function (l) { return l.id === id; })[0] : null; }

  function loadTemplate(n) {
    if (tplCache[n]) return Promise.resolve(tplCache[n]);
    return fetch(LAYOUT_BASE + L_(n).dir + "/template.json").then(function (r) {
      if (!r.ok) throw new Error("Could not load that layout.");
      return r.json();
    }).then(function (j) { tplCache[n] = j; return j; });
  }
  function resetPositions() {
    var lg = layer("logo"), pc = layer("picture");
    positions = { logo: lg ? Object.assign({}, lg.px) : null, picture: pc ? Object.assign({}, pc.px) : null };
  }

  /* ---------- contrast ---------- */
  function lum(hex) {
    var m = /^#?([0-9a-f]{6})$/i.exec(hex || ""); if (!m) return 0;
    var v = parseInt(m[1], 16), rgb = [(v >> 16) & 255, (v >> 8) & 255, v & 255].map(function (c) { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); });
    return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  }
  function contrast(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  function contrastHtml() {
    var r = contrast(colors.text, colors.background);
    return r < 4.5
      ? '<p class="err" id="contrast-note">Text on this background is ' + r.toFixed(2) + ':1, below 4.5:1. It may be hard to read. Try a darker text color or a lighter background.</p>'
      : '<p class="ed-note" id="contrast-note">Text on background: ' + r.toFixed(2) + ':1 (at least 4.5:1).</p>';
  }

  /* ---------- canvas renderer from template.json ---------- */
  function stack(fam) { var st = (tpl && tpl.fonts && tpl.fonts.css_stacks) || {}; return st[fam] || (fam === "libre" ? "Georgia, serif" : "system-ui, sans-serif"); }
  function rr(ctx, x, y, w, h, r) {
    r = Math.max(0, Math.min(r || 0, w / 2, h / 2));
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function tokenColor(tok) {
    if (tok === "color.background") return colors.background;
    if (tok === "color.border") return colors.border;
    if (tok === "color.text") return colors.text;
    if (tok === "learn.accent") return ACCENT;
    return colors.border;
  }
  function font(t, size) { return (t.italic ? "italic " : "") + (t.weight || 400) + " " + size + "px " + stack(t.family); }
  function wrapLines(ctx, text, maxW) {
    var words = String(text).split(/\s+/).filter(Boolean), lines = [], cur = "";
    words.forEach(function (w) {
      var t = cur ? cur + " " + w : w;
      if (ctx.measureText(t).width <= maxW || !cur) cur = t; else { lines.push(cur); cur = w; }
    });
    if (cur) lines.push(cur);
    return lines;
  }
  /* Returns {size, lines, note}. Never clips: shrink, then wrap, then smaller still with a note. */
  function fit(ctx, l, text, mode, boxH) {
    var t = l.text, ov = l.overflow || {}, b = l.px;
    var sh = ov.shrink || {}, wr = ov.wrap || {};
    var start = sh.start_px || t.size_px || 40, floor = Math.min(sh.min_px || start, start), step = sh.step_px || 2;
    var lh = t.line_height || 1.25, maxH = boxH || b.h;
    if (mode === "wrap") {
      var maxLines = wr.max_lines || 2, size = t.size_px || start;
      for (; size >= 18; size -= 2) {
        ctx.font = font(t, size);
        var ls = wrapLines(ctx, text, b.w);
        var widest = Math.max.apply(null, ls.map(function (x) { return ctx.measureText(x).width; }).concat([0]));
        if (ls.length <= maxLines && ls.length * size * lh <= maxH + 0.5 && widest <= b.w) return { size: size, lines: ls, note: size < (t.size_px || start) ? "smaller" : "" };
      }
      ctx.font = font(t, 18);
      return { size: 18, lines: wrapLines(ctx, text, b.w), note: "too long" };
    }
    for (var s = start; s >= floor; s -= step) {
      ctx.font = font(t, s);
      if (ctx.measureText(text).width <= b.w && s * lh <= maxH + 0.5) return { size: s, lines: [text], note: "" };
    }
    /* still too wide at the floor: wrap (per Moth's policy), else keep shrinking with a note */
    var w2 = fit(ctx, Object.assign({}, l, { overflow: { wrap: { max_lines: wr.max_lines || 2 } }, text: Object.assign({}, t, { size_px: floor }) }), text, "wrap", maxH);
    w2.note = w2.note || "wrapped";
    return w2;
  }
  function drawText(ctx, l, text, mode, opts) {
    if (!text) return;
    var t = l.text, b = l.px, lh = t.line_height || 1.25;
    var boxH = (opts && opts.boxH) || b.h;
    var f = fit(ctx, l, text, mode, boxH);
    if (f.note && opts && opts.label) fitNotes.push(opts.label + (f.note === "too long" ? ": too long to fit. Please shorten it." : f.note === "wrapped" ? ": wrapped to fit." : ": made smaller to fit."));
    ctx.font = font(t, f.size);
    ctx.fillStyle = tokenColor(t.token || "color.text");
    ctx.globalAlpha = opts && opts.muted ? 0.62 : 1;
    ctx.textBaseline = "middle";
    var align = t.align || "left";
    ctx.textAlign = align === "center" ? "center" : align === "right" ? "right" : "left";
    var x = align === "center" ? b.x + b.w / 2 : align === "right" ? b.x + b.w : b.x;
    var blockH = f.lines.length * f.size * lh;
    var y0 = (opts && opts.top) ? b.y : b.y + (b.h - blockH) / 2;
    if (y0 < TITLE_SAFE.y) y0 = TITLE_SAFE.y;
    f.lines.forEach(function (line, i) { ctx.fillText(line, x, y0 + (i + 0.5) * f.size * lh); });
    ctx.globalAlpha = 1;
    return f;
  }
  function drawImageFit(ctx, im, box, mode, radius) {
    ctx.save(); rr(ctx, box.x, box.y, box.w, box.h, radius || 0); ctx.clip();
    var sc = mode === "contain" ? Math.min(box.w / im.width, box.h / im.height) : Math.max(box.w / im.width, box.h / im.height);
    var dw = im.width * sc, dh = im.height * sc;
    ctx.drawImage(im, box.x + (box.w - dw) / 2, box.y + (box.h - dh) / 2, dw, dh);
    ctx.restore();
  }
  function drawPlaceholder(ctx, box, label, radius) {
    rr(ctx, box.x, box.y, box.w, box.h, radius || 0);
    ctx.globalAlpha = 0.06; ctx.fillStyle = colors.text; ctx.fill(); ctx.globalAlpha = 0.45;
    ctx.setLineDash([14, 10]); ctx.lineWidth = 3; ctx.strokeStyle = colors.border; ctx.stroke(); ctx.setLineDash([]);
    ctx.globalAlpha = 0.55; ctx.fillStyle = colors.text; ctx.font = "500 40px " + stack("plex"); ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(label, box.x + box.w / 2, box.y + box.h / 2); ctx.globalAlpha = 1;
  }
  function displayUrl(u) { return String(u || "").replace(/^https?:\/\//i, "").replace(/\/$/, ""); }

  /* compose=true: the finished 1920x1080 (no placeholders). No drop shadow on the fill. */
  function paint(cv, compose) {
    if (!tpl) return;
    var ctx = cv.getContext("2d"); fitNotes = [];
    ctx.clearRect(0, 0, 1920, 1080);
    tpl.layers.forEach(function (l) {
      if (l.visible === false && l.id !== "special" && l.id !== "url") return;
      if (l.type === "background") { ctx.fillStyle = colors.background; ctx.fillRect(0, 0, 1920, 1080); return; }
      if (l.type === "shape") {
        var b = l.px; rr(ctx, b.x, b.y, b.w, b.h, l.corner_radius || 0);
        if (l.stroke_width) { ctx.lineWidth = l.stroke_width; ctx.strokeStyle = tokenColor(l.stroke_token || l.token); ctx.stroke(); }
        else { ctx.fillStyle = tokenColor(l.fill_token || l.token); ctx.fill(); }
        return;
      }
      if (l.id === "logo" || l.id === "picture") {
        var box = positions[l.id] || l.px, im = imgs[l.id];
        if (im) drawImageFit(ctx, im, box, l.id === "picture" ? pictureFit : "contain", l.corner_radius);
        else if (!compose) drawPlaceholder(ctx, box, l.id === "logo" ? "Logo" : "Picture", l.corner_radius);
        return;
      }
      if (l.id === "kicker") { drawText(ctx, l, (tpl.platform_chrome && tpl.platform_chrome.kicker_default) || KICKER_FALLBACK, "shrink", { muted: true, label: "Kicker" }); return; }
      if (l.id === "hint") { drawText(ctx, l, (tpl.platform_chrome && tpl.platform_chrome.hint_default) || HINT_FALLBACK, "shrink", { muted: true }); return; }
      if (l.id === "name") {
        if (name.trim()) drawText(ctx, l, name.trim(), "shrink", { label: "Name" });
        else if (!compose) drawPlaceholder(ctx, l.px, "Sponsor name", 8);
        return;
      }
      if (l.id === "special") {
        if (!showSpecial) return;
        if (special.trim()) {
          var urlL = layer("url"), hint = layer("hint");
          var bottom = (showUrl && urlL && urlL.px.y > l.px.y ? urlL.px.y : (hint ? hint.px.y : TITLE_SAFE.y + TITLE_SAFE.h)) - 8;
          drawText(ctx, Object.assign({}, l, { overflow: { wrap: { max_lines: 3 } } }), special.trim(), "wrap", { top: true, boxH: Math.max(l.px.h, bottom - l.px.y), label: "Special" });
        } else if (!compose) drawPlaceholder(ctx, l.px, "Special", 8);
        return;
      }
      if (l.id === "url") {
        if (!showUrl) return;
        if (url.trim()) drawText(ctx, l, displayUrl(url.trim()), "shrink", { label: "Website" });
        else if (!compose) drawPlaceholder(ctx, l.px, "Website", 8);
      }
    });
  }

  /* ---------- UI ---------- */
  function chooserHtml() {
    return LAYOUTS.map(function (x) {
      return '<button type="button" class="layout-slot has-art" data-layout="' + x.n + '" aria-pressed="' + (layout === x.n ? "true" : "false") + '" title="' + esc(x.id) + '">' +
        '<img class="slot-art" alt="" src="' + LAYOUT_BASE + x.dir + '/preview-draft.png">' +
        '<span class="slot-cap"><strong>' + x.n + ". " + esc(x.name) + "</strong><span>" + esc(x.id) + "</span></span></button>";
    }).join("");
  }
  function stageHtml() {
    function handle(k) {
      var p = positions[k]; if (!p) return "";
      return '<div class="piece' + (sel === k ? " sel" : "") + '" data-piece="' + k + '" aria-label="' + (k === "logo" ? "Logo" : "Picture") + '" style="left:' + (p.x / 19.2) + "%;top:" + (p.y / 10.8) + "%;width:" + (p.w / 19.2) + "%;height:" + (p.h / 10.8) + '%"></div>';
    }
    return '<div class="stage-wrap"><div class="stage' + (moveMode ? " moving" : "") + '" id="stage">' +
      '<canvas id="stage-canvas" width="1920" height="1080" aria-label="Splash preview"></canvas>' + handle("logo") + handle("picture") + "</div></div>" +
      '<div id="fit-notes"></div>';
  }
  function basicsHtml() {
    var opts = '<option value="">Not tied to a listed sponsor</option>';
    (L.sponsors() || []).forEach(function (s) { opts += '<option value="' + esc(s.id) + '"' + (sponsorId === s.id ? " selected" : "") + ">" + esc(s.name) + "</option>"; });
    return '<p class="f"><label for="ad-name">Name</label><input id="ad-name" type="text" maxlength="120" value="' + esc(name) + '" required></p>' +
      '<p class="f"><label for="ad-special">Special, in their own words <span style="font-weight:400">(optional — do not invent this)</span></label><textarea id="ad-special" maxlength="500">' + esc(special) + "</textarea></p>" +
      '<p class="f"><label for="ad-url">Website <span style="font-weight:400">(optional)</span></label><input id="ad-url" type="url" maxlength="400" value="' + esc(url) + '" placeholder="https://"></p>' +
      '<p class="ed-note">If a website is set, the whole splash opens it in a new tab when clicked. With no website, the splash is not clickable.</p>' +
      ((L.sponsors() || []).length
        ? '<p class="f"><label for="ad-sponsor">Sponsor, if Bryan has already added them</label><select id="ad-sponsor">' + opts + "</select></p>"
        : '<p class="ed-note">If Bryan has added a sponsor in the Learn tab, that name can be tied here later. Do not invent a name.</p>');
  }
  function header() {
    return '<div class="ed-wrap"><p class="crumb"><a href="../../">← Back to Learn</a> · <a href="../../sponsors/">Sponsors</a></p>' +
      '<p class="kicker">Working with</p><h1>Make a splash ad</h1>';
  }

  function render() {
    if (sent) {
      app.innerHTML = header() +
        '<p class="ok">Thank you. That splash ad is waiting for Bryan’s OK. It is not on, and it will not appear in front of a video until he approves it and turns it on, and only if splash ads are on.</p>' +
        '<p><a class="link" href="../../">Back to Learn</a> · <a class="link" href="../../sponsors/">Sponsors</a></p></div>';
      return;
    }
    var inner = header() +
      '<p class="lead">A short 16:9 picture that can appear before a video, with the line “This video is brought to you by.” It will not go public. Bryan has to approve it first, and even then it stays off until he turns that ad on and the master splash switch is on.</p>' +
      basicsHtml() +
      "<h2>How would you like to make it?</h2>" +
      '<div class="paths">' +
      '<button type="button" class="path-card" data-path="upload" aria-pressed="' + (path === "upload" ? "true" : "false") + '"><h3>Upload a finished 16:9 image</h3><p>Use a picture that is already done, ideally 1920×1080. It should already include the words you want people to see.</p></button>' +
      (LAYOUTS_ON ? '<button type="button" class="path-card" data-path="layout" aria-pressed="' + (path === "layout" ? "true" : "false") + '"><h3>Choose a layout</h3><p>Pick one of ten layouts, add a logo and one other picture, and set three colors. You can move the logo and the picture around.</p></button>' : "") +
      "</div>";
    if (path === "upload") {
      inner += "<h2>Finished picture</h2>" +
        '<p class="ed-note">A 16:9 picture, 1920×1080, to match a YouTube video. A warning is shown if it is not 16:9, but you can still use it.</p>' +
        '<p class="f"><input id="file-finished" type="file" accept="image/jpeg,image/png,image/webp,image/gif"></p>' +
        (not16 ? '<p class="err">' + esc(not16) + "</p>" : "") +
        (urls.finished ? '<p><img alt="Finished preview" src="' + esc(urls.finished) + '" style="width:100%;max-width:36rem;aspect-ratio:16/9;object-fit:contain;border:2px solid #1A1A18;background:#fff"></p>' : "");
    }
    if (LAYOUTS_ON && path === "layout") {
      inner += "<h2>Layouts</h2>" +
        '<p class="ed-note">Moth’s ten layouts. These are drafts for this preview only: not published, not on Desks. The small pictures show the default colors; your three colors apply in the preview below.</p>' +
        '<div class="slots" id="slots">' + chooserHtml() + "</div>";
      if (layout && tpl) {
        inner += "<h2>" + layout + ". " + esc(L_(layout).name) + "</h2>" +
          "<h3>Logo and one other picture</h3>" +
          '<p class="f"><label for="file-logo">Logo</label><input id="file-logo" type="file" accept="image/jpeg,image/png,image/webp,image/gif"></p>' +
          '<p class="f"><label for="file-pic">The other picture</label><input id="file-pic" type="file" accept="image/jpeg,image/png,image/webp,image/gif"></p>' +
          '<p class="f"><label for="pic-fit">How the other picture fits its area</label><select id="pic-fit"><option value="cover"' + (pictureFit === "cover" ? " selected" : "") + '>Fill the area (may trim the edges)</option><option value="contain"' + (pictureFit === "contain" ? " selected" : "") + ">Show the whole picture</option></select></p>" +
          "<h3>Optional lines</h3>" +
          '<p class="opt-row"><label><input type="checkbox" id="show-special"' + (showSpecial ? " checked" : "") + "> Show the special on the splash</label> " +
          '<label><input type="checkbox" id="show-url"' + (showUrl ? " checked" : "") + "> Show the website on the splash</label></p>" +
          '<p class="ed-note">Both are off unless you turn them on. They use the Special and Website you typed above.</p>' +
          "<h3>Colors</h3><p class=\"ed-note\">Just these three: background, border, and text.</p>" +
          '<div class="colors">' +
          '<label>Background <input id="c-bg" type="color" value="' + esc(colors.background) + '"></label>' +
          '<label>Border <input id="c-border" type="color" value="' + esc(colors.border) + '"></label>' +
          '<label>Text <input id="c-text" type="color" value="' + esc(colors.text) + '"></label>' +
          "</div>" + '<div id="contrast">' + contrastHtml() + "</div>" +
          stageHtml() +
          '<div class="row">' +
          '<button type="button" class="btn" id="move" aria-pressed="' + (moveMode ? "true" : "false") + '">' + (moveMode ? "Done moving" : "Move things around") + "</button>" +
          '<button type="button" class="btn ghost" id="reset">Reset back to the layout</button>' +
          "</div>" +
          '<p class="move-hint" ' + (moveMode ? "" : "hidden") + '>Drag the logo or the other picture. The line at the top stays “This video is brought to you by.”</p>';
      }
    }
    inner += '<p class="err" id="ed-err">' + esc(err) + "</p>" +
      '<div class="row"><button type="button" class="enter" id="submit" style="max-width:14rem">Send for Bryan to review</button></div>' +
      '<p class="ed-note">This is not a teacher form, and it does not create an account.</p></div>';
    app.innerHTML = inner;
    bind();
    repaint();
  }
  function repaint() {
    var cv = document.getElementById("stage-canvas"); if (!cv) return;
    paint(cv, false);
    var fn = document.getElementById("fit-notes");
    if (fn) fn.innerHTML = fitNotes.length ? fitNotes.map(function (n) { return '<p class="ed-note">' + esc(n) + "</p>"; }).join("") : "";
    var c = document.getElementById("contrast"); if (c) c.innerHTML = contrastHtml();
  }

  function readBasics() {
    var n = document.getElementById("ad-name"), s = document.getElementById("ad-special"), u = document.getElementById("ad-url"), sp = document.getElementById("ad-sponsor");
    if (n) name = n.value; if (s) special = s.value; if (u) url = u.value; if (sp) sponsorId = sp.value;
  }
  function bindFile(id, key, checkRatio) {
    var inp = document.getElementById(id); if (!inp) return;
    inp.onchange = function () {
      var file = inp.files && inp.files[0]; if (!file) return;
      if (urls[key] && urls[key].indexOf("blob:") === 0) URL.revokeObjectURL(urls[key]);
      files[key] = file; urls[key] = URL.createObjectURL(file); not16 = "";
      var im = new Image();
      im.onload = function () {
        if (checkRatio && im.height && Math.abs(im.width / im.height - 16 / 9) > 0.05) not16 = "This picture is not 16:9 (" + im.width + "×" + im.height + "). You can still use it. Spec is 16:9, 1920×1080.";
        if (key === "logo" || key === "picture") imgs[key] = im;
        readBasics(); render();
      };
      im.src = urls[key];
    };
  }
  function bind() {
    document.querySelectorAll("[data-path]").forEach(function (b) { b.onclick = function () { readBasics(); path = b.getAttribute("data-path"); err = ""; render(); }; });
    ["ad-name", "ad-special", "ad-url", "ad-sponsor"].forEach(function (id) {
      var el = document.getElementById(id); if (!el) return;
      el.addEventListener("change", readBasics);
      el.addEventListener("input", function () { readBasics(); repaint(); });
    });
    document.querySelectorAll("[data-layout]").forEach(function (b) {
      b.onclick = async function () {
        readBasics();
        var n = +b.getAttribute("data-layout");
        try { tpl = await loadTemplate(n); layout = n; resetPositions(); err = ""; } catch (e) { err = e.message; }
        render();
      };
    });
    bindFile("file-finished", "finished", true);
    bindFile("file-logo", "logo", false);
    bindFile("file-pic", "picture", false);
    var pf = document.getElementById("pic-fit"); if (pf) pf.onchange = function () { pictureFit = pf.value === "contain" ? "contain" : "cover"; repaint(); };
    var ss = document.getElementById("show-special"); if (ss) ss.onchange = function () { showSpecial = ss.checked; repaint(); };
    var su = document.getElementById("show-url"); if (su) su.onchange = function () { showUrl = su.checked; repaint(); };
    [["c-bg", "background"], ["c-border", "border"], ["c-text", "text"]].forEach(function (pair) {
      var el = document.getElementById(pair[0]); if (!el) return;
      el.addEventListener("input", function () { colors[pair[1]] = el.value; repaint(); });
    });
    var mv = document.getElementById("move"); if (mv) mv.onclick = function () { readBasics(); moveMode = !moveMode; if (!moveMode) sel = null; render(); };
    var rs = document.getElementById("reset"); if (rs) rs.onclick = function () { readBasics(); resetPositions(); render(); };
    var stage = document.getElementById("stage"); if (stage) wireDrag(stage);
    var sub = document.getElementById("submit"); if (sub) sub.onclick = submit;
  }
  function wireDrag(stage) {
    function at(ev) { var r = stage.getBoundingClientRect(); return { x: (ev.clientX - r.left) / r.width * 1920, y: (ev.clientY - r.top) / r.height * 1080 }; }
    stage.addEventListener("pointerdown", function (ev) {
      if (!moveMode) return;
      var piece = ev.target.closest("[data-piece]");
      if (!piece) { sel = null; stage.querySelectorAll(".piece").forEach(function (p) { p.classList.remove("sel"); }); return; }
      ev.preventDefault(); sel = piece.getAttribute("data-piece");
      var p = positions[sel], a = at(ev);
      drag = { key: sel, x0: a.x, y0: a.y, sx: p.x, sy: p.y };
      try { stage.setPointerCapture(ev.pointerId); } catch (e) {}
      stage.querySelectorAll(".piece").forEach(function (q) { q.classList.toggle("sel", q === piece); });
    });
    stage.addEventListener("pointermove", function (ev) {
      if (!drag) return;
      var a = at(ev), p = positions[drag.key];
      /* keep pictures inside the frame (28px inset) */
      p.x = Math.round(Math.max(28, Math.min(1892 - p.w, drag.sx + (a.x - drag.x0))));
      p.y = Math.round(Math.max(28, Math.min(1052 - p.h, drag.sy + (a.y - drag.y0))));
      var el = stage.querySelector('[data-piece="' + drag.key + '"]');
      if (el) { el.style.left = (p.x / 19.2) + "%"; el.style.top = (p.y / 10.8) + "%"; }
      repaint();
    });
    function end() { drag = null; }
    stage.addEventListener("pointerup", end); stage.addEventListener("pointercancel", end);
  }
  function composeFinished() {
    return new Promise(function (ok, bad) {
      var cv = document.createElement("canvas"); cv.width = 1920; cv.height = 1080;
      paint(cv, true);
      if (fitNotes.some(function (n) { return /too long/.test(n); })) return bad(new Error(fitNotes.filter(function (n) { return /too long/.test(n); }).join(" ")));
      cv.toBlob(function (blob) { if (!blob) return bad(new Error("Could not make the finished picture.")); ok(new File([blob], "finished.png", { type: "image/png" })); }, "image/png");
    });
  }

  async function myAccountId() { try { var me = await window.DesksAccess.ready; return (me && me.user_id) || ""; } catch (e) { return ""; } }
  async function submit() {
    readBasics(); err = "";
    if (!String(name).trim()) { err = "Please add a name. Use their name; do not invent one."; render(); return; }
    if (!path) { err = "Please choose whether to upload a finished picture or use a layout."; render(); return; }
    var btn = document.getElementById("submit"); if (btn) btn.disabled = true;
    try {
      if (!L) throw new Error("Learn is not ready.");
      if (L.hydrate) await L.hydrate();
      var logoPath = "", picPath = "", imagePath = "";
      if (path === "upload") {
        if (!files.finished) throw new Error("Please add a finished 16:9 picture.");
        imagePath = (await L.uploadAdImage(files.finished)).path;
      } else {
        if (!layout || !tpl) throw new Error("Please choose a layout.");
        var composed = await composeFinished();
        if (files.logo) logoPath = (await L.uploadAdImage(files.logo)).path;
        if (files.picture) picPath = (await L.uploadAdImage(files.picture)).path;
        imagePath = (await L.uploadAdImage(composed)).path;
      }
      await L.saveAd({
        name: String(name).trim(), special: String(special).trim(), url: url,
        image: imagePath, logo: logoPath, extraImage: picPath,
        on: false, status: "waiting",
        source: path === "layout" ? "layout" : "upload",
        layoutSlot: path === "layout" ? layout : null,
        colors: path === "layout" ? Object.assign({}, colors) : {},
        positions: path === "layout" ? { units: "px1920", layout_id: L_(layout).id, layout_name: L_(layout).name, logo: positions.logo, picture: positions.picture, picture_fit: pictureFit, show_special: showSpecial, show_url: showUrl } : {},
        sponsorId: sponsorId || "", placement: "everywhere",
        createdBy: await myAccountId(), forReview: true
      });
      sent = true; render();
    } catch (e) { err = e.message || "Could not send this for review."; render(); }
  }

  async function start() {
    if (L && L.hydrate) await L.hydrate();
    /* v5 local: only Bryan or an account switched to Sponsor may use the editor. */
    var sg = L && L.sponsorGate ? await L.sponsorGate() : "ok";
    if (sg !== "ok") {
      app.innerHTML = sg === "splash"
        ? '<div class="ed-wrap"><div class="splash" style="text-align:center;padding:3rem 1rem"><h1>Sorry, coming soon.</h1></div></div>'
        : '<div class="ed-wrap"><h1>This form is for sponsors</h1><p>Bryan turns the sponsor forms on for a sponsor\'s account. If you are working with Bryan, ask him.</p><p><a class="link" href="../../">Back to Learn</a></p></div>';
      return;
    }
    render();
  }
  window.DesksAdEditorDebug = { state: function () { return { layout: layout, colors: colors, positions: positions, showSpecial: showSpecial, showUrl: showUrl, pictureFit: pictureFit, fitNotes: fitNotes.slice() }; } };
  start();
})();
