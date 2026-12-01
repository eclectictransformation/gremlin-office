/* "My gallery wall": an artist's own page. LOCAL BUILD (Bryan's go: t1154u). Artists edit their side card and put
   pieces on the wall sections Bryan gave them: a link or an upload, with a size check and a glass glare switch.
   New pieces wait for Bryan's "Show it" unless he turned on "Post without approval" for this artist. */
(function () {
  "use strict";
  var GL = window.DesksGallery, A = window.DesksAccess, esc = A.esc, box = document.getElementById("st");
  function msg(el, t, bad) { el.className = bad ? "bad" : "ok"; el.textContent = t; }
  async function draw() {
    var s;
    try { s = await GL.api.studio(); } catch (e) {
      box.innerHTML = '<p><a href="../">&larr; Back to the gallery</a></p><div class="card"><h1>My gallery wall</h1><p>' + esc(e.message) + "</p>" +
        (GL.isLocal ? '<p class="small">Local preview: open the Office admin demo, give someone the Artist tile and a wall, then use "Preview as this artist".</p>' : "") + "</div>"; return; }
    var a = s.artist, h = '<p><a href="../">&larr; Back to the gallery</a></p><h1>My gallery wall</h1>' + (GL.isLocal ? '<p class="small"><b>Local preview only.</b> Nothing here is saved to the Desks database.</p>' : "");
    h += '<p class="small">' + (a.post_without_approval ? "New pieces show right away." : "New pieces wait for Bryan before anyone else sees them.") + "</p>";
    // side card
    h += '<div class="card"><h2 style="margin-top:0">My side card</h2><p class="small">This shows next to your pieces when someone opens one.</p>' +
      '<div><span class="av" id="av"></span><input type="file" id="av-f" accept="image/jpeg,image/png,image/webp"> <button class="da-btn ghost" type="button" id="av-x">Remove picture</button></div>' +
      '<label for="nm">Name</label><input type="text" id="nm" maxlength="60" value="' + esc(a.name || "") + '">' +
      '<label for="bio">Short bio</label><textarea id="bio" maxlength="' + GL.BIO_MAX + '">' + esc(a.bio || "") + "</textarea>" +
      '<label for="web">Website</label><input type="url" id="web" placeholder="https://" value="' + esc(a.website || "") + '">' +
      '<label>Social and other links</label><div id="lks"></div><button class="da-btn ghost" type="button" id="lk-add">Add a link</button>' +
      '<p class="small">Links open in a new tab. They must start with https://. Up to ' + GL.MAX_LINKS + ".</p>" +
      '<p><button class="da-btn" type="button" id="save">Save my side card</button> <span id="save-m" aria-live="polite"></span></p></div>';
    // walls
    if (!s.walls.length) h += '<div class="card"><p>Bryan hasn\'t given you a wall yet.</p></div>';
    s.walls.forEach(function (w) {
      var ps = s.pieces.filter(function (p) { return p.section === w.id; });
      h += '<div class="card"><h2 style="margin-top:0">' + esc(GL.sectionLabel(w)) + '</h2><p class="small">' + ps.length + " of " + GL.PER_WALL + " pieces</p>" +
        ps.map(function (p) {
          return '<div class="pc"><span class="th" style="background-image:url(&quot;' + esc(p.src || "") + '&quot;)"></span><div style="flex:1"><b>' + esc(p.title || "Untitled") + "</b>" +
            '<span class="tag ' + (p.status === "showing" ? "show" : "wait") + '">' + (p.status === "showing" ? "showing" : "waiting for Bryan") + "</span>" +
            '<div class="small">' + (p.kind === "link" ? "Link" : "Upload") + " &middot; " + p.width + " &times; " + p.height + " px</div>" +
            '<label class="tg" style="font-weight:400"><input type="checkbox" data-glare="' + esc(p.id) + '"' + (p.glare ? " checked" : "") + "> Glass glare</label></div>" +
            '<button class="da-btn ghost" type="button" data-rm="' + esc(p.id) + '">Remove</button></div>';
        }).join("") +
        (ps.length < GL.PER_WALL ? '<form class="add" data-wall="' + esc(w.id) + '" style="border-top:2px dashed #3A4A33;margin-top:.6rem;padding-top:.4rem"><h3 style="margin:.3rem 0">Put up a piece</h3>' +
          '<label>Title</label><input type="text" name="t" maxlength="80">' +
          '<div style="margin:.5rem 0"><label class="tg" style="display:inline;font-weight:400"><input type="radio" name="k" value="upload" checked> Upload a picture</label> ' +
          '<label class="tg" style="display:inline;font-weight:400"><input type="radio" name="k" value="link"> Link to a picture</label></div>' +
          '<div data-up><input type="file" name="f" accept="image/jpeg,image/png,image/webp"></div>' +
          '<div data-ln hidden><input type="url" name="u" placeholder="https://... (a direct link to a JPEG, PNG or WebP)"></div>' +
          '<p class="small" data-size>Size check: JPEG, PNG or WebP, up to ' + GL.MAX_MB + " MB, short side at least " + GL.MIN_SIDE + " px.</p>" +
          '<label class="tg" style="font-weight:400"><input type="checkbox" name="g"> Glass glare (a soft reflection, like a framed print behind glass)</label>' +
          '<p><button class="da-btn" type="submit">Put it up</button> <span data-m aria-live="polite"></span></p></form>' : '<p class="small">This wall is full.</p>') + "</div>";
    });
    box.innerHTML = h;
    // wiring: side card
    var av = document.getElementById("av"), newAv = null, rmAv = false;
    var showAv = function (src) { if (src) { av.style.backgroundImage = 'url("' + src + '")'; av.textContent = ""; } else { av.style.backgroundImage = ""; av.textContent = (a.name || "?")[0].toUpperCase(); } };
    showAv(a.avatar);
    document.getElementById("av-f").onchange = function (e) { newAv = e.target.files[0] || null; rmAv = false; if (newAv) showAv(URL.createObjectURL(newAv)); };
    document.getElementById("av-x").onclick = function () { newAv = null; rmAv = true; showAv(null); };
    var lks = document.getElementById("lks");
    var addLk = function (l) { if (lks.children.length >= GL.MAX_LINKS) return; var d = document.createElement("div"); d.className = "lk";
      d.innerHTML = '<input type="text" placeholder="Label" maxlength="40" value="' + esc((l && l.label) || "") + '"><input type="url" placeholder="https://" value="' + esc((l && l.url) || "") + '"><button class="da-btn ghost" type="button">Remove</button>';
      d.querySelector("button").onclick = function () { d.remove(); }; lks.appendChild(d); };
    (a.socials || []).forEach(addLk);
    document.getElementById("lk-add").onclick = function () { addLk(null); };
    document.getElementById("save").onclick = async function () {
      var m = document.getElementById("save-m"), socials = [].map.call(lks.children, function (d) { var i = d.querySelectorAll("input"); return { label: i[0].value, url: i[1].value }; });
      var bad = socials.filter(function (l) { return l.url && !GL.cleanUrl(l.url); }); if (bad.length) return msg(m, "Links must start with https://", true);
      try { await GL.api.saveProfile({ name: document.getElementById("nm").value, bio: document.getElementById("bio").value, website: document.getElementById("web").value.trim(), socials: socials,
          avatarFile: newAv, removeAvatar: rmAv, keepAvatarPath: a.avatar_path || null }); msg(m, "Saved."); setTimeout(draw, 600); } catch (e) { msg(m, e.message, true); }
    };
    // wiring: pieces
    box.querySelectorAll("[data-glare]").forEach(function (c) { c.onchange = async function () { try { await GL.api.setGlare(c.dataset.glare, c.checked); } catch (e) { alert(e.message); } }; });
    box.querySelectorAll("[data-rm]").forEach(function (b) { b.onclick = async function () { if (!confirm("Take this piece down and delete it?")) return; try { await GL.api.removePiece(b.dataset.rm); } catch (e) { alert(e.message); } draw(); }; });
    box.querySelectorAll("form.add").forEach(function (f) {
      var size = f.querySelector("[data-size]"), m = f.querySelector("[data-m]");
      f.querySelectorAll("[name=k]").forEach(function (r) { r.onchange = function () { var ln = f.querySelector("[name=k]:checked").value === "link"; f.querySelector("[data-ln]").hidden = !ln; f.querySelector("[data-up]").hidden = ln; }; });
      f.querySelector("[name=f]").onchange = async function (e) { var file = e.target.files[0]; if (!file) return; try { var s2 = await GL.checkFile(file); msg(size, "Size check: " + s2.w + " \u00d7 " + s2.h + " px. Good."); } catch (er) { msg(size, er.message, true); } };
      f.querySelector("[name=u]").onchange = async function (e) { if (!e.target.value) return; msg(size, "Checking the link\u2026"); try { var s2 = await GL.checkLink(e.target.value); msg(size, "Size check: " + s2.w + " \u00d7 " + s2.h + " px. Good."); } catch (er) { msg(size, er.message, true); } };
      f.onsubmit = async function (e) {
        e.preventDefault(); var k = f.querySelector("[name=k]:checked").value, btn = f.querySelector("button[type=submit]"); btn.disabled = true; msg(m, "Checking\u2026");
        try {
          var st = await GL.api.addPiece({ section: f.dataset.wall, title: f.querySelector("[name=t]").value, kind: k, file: f.querySelector("[name=f]").files[0], url: f.querySelector("[name=u]").value, glare: f.querySelector("[name=g]").checked });
          msg(m, st === "showing" ? "It's up." : "Sent to Bryan. It shows once he says Show it."); setTimeout(draw, 900);
        } catch (er) { msg(m, er.message, true); btn.disabled = false; }
      };
    });
  }
  draw();
})();
