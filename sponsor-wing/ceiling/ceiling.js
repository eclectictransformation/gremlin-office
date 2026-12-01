/* "My ceiling panel": an investor's own page (Bryan t1165u). LOCAL BUILD. One picture (a link or an upload, with the
   same size check as the gallery) plus an optional link. It waits for Bryan's Show it; then the mall rotates it on the
   ceilings over the fountains (up to 3 investors). */
(function () {
  "use strict";
  var C = window.DesksCeiling, GL = window.DesksGallery, A = window.DesksAccess, esc = A.esc, box = document.getElementById("st");
  function msg(el, t, bad) { el.className = bad ? "bad" : "ok"; el.textContent = t; }
  async function draw() {
    var me = await A.ready, ok = false, p = null;
    try { ok = await C.api.amInvestor(me); if (ok) p = await C.api.mine(); } catch (e) { box.innerHTML = '<p><a href="../">&larr; Back to the mall</a></p><div class="card"><h1>My ceiling panel</h1><p>' + esc(e.message) + "</p></div>"; return; }
    var h = '<p><a href="../">&larr; Back to the mall</a></p><h1>My ceiling panel</h1>' + (C.isLocal ? '<p class="small"><b>Local preview only.</b> Nothing here is saved to the Desks database.</p>' : "");
    if (!ok) { box.innerHTML = h + '<div class="card"><p>This page is for investors.</p></div>'; return; }
    h += '<p class="small">Your picture shows on the ceilings over the fountains, taking turns with up to two other investors. It waits for Bryan before anyone else sees it.</p>';
    if (p) h += '<div class="card"><div class="pc" style="border:0"><span class="th" style="background-image:url(&quot;' + esc(p.data || p.url || "") + '&quot;)"></span><div style="flex:1"><b>My panel</b>' +
      '<span class="tag ' + (p.status === "showing" ? "show" : "wait") + '">' + (p.status === "showing" ? "showing" : "waiting for Bryan") + "</span>" +
      '<div class="small">' + (p.kind === "link" ? "Link" : "Upload") + " &middot; " + p.width + " &times; " + p.height + " px" + (p.link ? " &middot; " + esc(p.link) : "") + '</div></div>' +
      '<button class="da-btn ghost" type="button" id="rm">Remove</button></div></div>';
    h += '<form class="card" id="add"><h2 style="margin-top:0">' + (p ? "Replace my panel" : "Put up my panel") + "</h2>" +
      '<div style="margin:.5rem 0"><label class="tg" style="display:inline;font-weight:400"><input type="radio" name="k" value="upload" checked> Upload a picture</label> ' +
      '<label class="tg" style="display:inline;font-weight:400"><input type="radio" name="k" value="link"> Link to a picture</label></div>' +
      '<div data-up><input type="file" name="f" accept="image/jpeg,image/png,image/webp"></div>' +
      '<div data-lk hidden><input type="url" name="u" placeholder="https://"></div>' +
      '<label>Link (optional)</label><input type="url" name="l" placeholder="https://">' +
      '<p class="small">Size check: JPEG, PNG or WebP, up to ' + GL.MAX_MB + " MB, and the short side at least " + GL.MIN_SIDE + " px. A wide picture (16:9) fills the panel best.</p>" +
      '<p><button class="da-btn" type="submit">Put it up</button> <span id="add-m" aria-live="polite"></span></p></form>';
    box.innerHTML = h;
    var f = document.getElementById("add");
    f.querySelectorAll('input[name=k]').forEach(function (r) { r.onchange = function () { var lk = f.k.value === "link"; f.querySelector("[data-up]").hidden = lk; f.querySelector("[data-lk]").hidden = !lk; }; });
    f.onsubmit = async function (e) { e.preventDefault(); var m = document.getElementById("add-m"); msg(m, "Size check\u2026");
      try { await C.api.save({ kind: f.k.value, file: f.f.files[0], url: f.u.value, link: f.l.value }); msg(m, "Put up. Waiting for Bryan."); setTimeout(draw, 700); } catch (err) { msg(m, err.message, true); } };
    var rm = document.getElementById("rm"); if (rm) rm.onclick = async function () { try { await C.api.remove(); draw(); } catch (err) { alert(err.message); } };
  }
  draw();
})();
