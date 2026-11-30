/* Access page -> "Mall & accounts" tab (Bryan only). LOCAL BUILD.
   Make an account and set its password, Employee or Sponsor, also-a-sponsor, who is in which mall spot,
   and Bryan's on/off check for pictures. Live Desks is not set up for this yet (see db-not-applied/). */
(function () {
  "use strict";
  var A = window.DesksAccess, M = window.DesksMall, esc = A.esc;
  /* "Make one for me": 16 characters from the browser's secure random source, no look-alike characters */
  function makePassword() { var cs = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789", r = new Uint32Array(16), out = ""; crypto.getRandomValues(r); for (var i = 0; i < 16; i++) out += cs[r[i] % cs.length]; return out; }
  async function draw(p, redraw) {
    var me = await A.ready; if (!M.isAdmin(me) && !M.isLocal) { p.innerHTML = "<p>This tab is for Bryan.</p>"; return; }
    var api = A.api, members = []; try { members = (await api.adminMembers()).filter(function (m) { return m.status === "approved"; }); } catch (e) {}
    /* live: the Sponsor switch comes from desk_access_categories (my_access / admin_list_members don't carry it) */
    if (!M.isLocal && window.DesksAccessCats) { try { members = await window.DesksAccessCats.decorate(members); } catch (e) {} }
    var spots = await M.api.spots(), st = await M.api.settings(), ups = await M.api.adminUploads(), shops = await M.api.adminShops();
    var tq = await M.api.adminTrainQueue(), trusted = await M.api.trusted();
    var byId = {}; members.forEach(function (m) { byId[m.user_id] = m; });
    var canShop = members.filter(function (m) { return m.account === "sponsor" || (m.account === "employee" && m.also_sponsor) || (m.cats && m.cats.sponsor); });
    var h = "<h2>Mall &amp; accounts</h2>" + (M.isLocal ? '<p class="small"><b>Local preview only.</b> Nothing here is saved to the Desks database.</p>' : '<p class="small"><b>Live on Desks:</b> who is in which spot, train promos, shop screens, Post without approval, Set password and Delete person. The rest of this tab isn\'t set up on Desks yet.</p>');
    // 1. make an account
    h += '<div class="card" style="margin:0 0 1rem;border:2px dashed #3A4A33"><h3 style="margin-top:0">Make an account</h3>' +
      '<form id="mk" autocomplete="off"><p><label>Name<br><input class="input" id="mk-name" type="text" maxlength="60" required style="width:100%"></label></p>' +
      '<p><label>Email (their login)<br><input class="input" id="mk-email" type="email" required style="width:100%"></label></p>' +
      '<p><label>Password you set for them<br><input class="input" id="mk-pw" type="password" autocomplete="new-password" minlength="8" required style="width:100%"></label></p>' +
      '<p class="small">They can change it later if they want. No invite email.' + (M.isLocal ? " In this preview the password is only checked for length and then thrown away. It is not saved anywhere." : "") + "</p>" +
      '<fieldset style="border:0;padding:0;margin:.4rem 0"><legend><b>What are they?</b></legend>' +
      '<label class="tg"><input type="radio" name="mk-kind" value="employee"> Employee</label> <label class="tg"><input type="radio" name="mk-kind" value="sponsor"> Sponsor</label></fieldset>' +
      '<p class="small">Employee: the full main office and a real desk. Investors go here too. Sponsor: the mall and their shop, not the employee office.</p>' +
      '<p><button class="da-btn" type="submit">Make account</button> <span id="mk-msg" class="small" aria-live="polite"></span></p></form></div>';
    // 2. accounts
    h += '<div class="card" style="margin:0 0 1rem"><h3 style="margin-top:0">Accounts</h3>' + (members.length ? members.map(function (m) {
      var emp = m.account === "employee";
      return '<div class="person"><b>' + esc(m.display_name) + '</b> <span class="small">' + esc(m.email) + "</span>" +
        '<div class="toggles"><label class="tg">Type <select data-acct="' + esc(m.user_id) + '"><option value=""' + (!m.account ? " selected" : "") + '>Not set</option><option value="employee"' + (emp ? " selected" : "") + '>Employee</option><option value="sponsor"' + (m.account === "sponsor" ? " selected" : "") + ">Sponsor</option></select></label>" +
        (emp ? '<label class="tg"><input type="checkbox" data-also="' + esc(m.user_id) + '"' + (m.also_sponsor ? " checked" : "") + "> Also a sponsor</label>" : "") + "</div>" +
        (emp && m.also_sponsor ? '<p class="small" style="margin:.2rem 0 0">Employee is the main account. Walk into the office still goes to their desk office.</p>' : "") +
        (canShop.indexOf(m) > -1 ? '<div class="toggles"><label class="tg"><input type="checkbox" data-trust="' + esc(m.user_id) + '"' + (trusted[m.user_id] ? " checked" : "") + "> Post without approval</label></div>" : "") +
        (m.user_id === me.user_id ? "" : '<div class="row" style="margin-top:.4rem;gap:.4rem;flex-wrap:wrap"><button class="da-btn ghost" type="button" data-setpw="' + esc(m.user_id) + '">Set password</button> <button class="da-btn ghost" type="button" data-delp="' + esc(m.user_id) + '" style="border-color:#8a2d1d;color:#8a2d1d">Delete person</button></div>') +
        '<div class="setpw" data-pwbox="' + esc(m.user_id) + '" hidden style="margin-top:.5rem;border:2px dashed #3A4A33;border-radius:10px;padding:.6rem">' +
          '<label>New password<br><input class="input" type="text" data-pwin="' + esc(m.user_id) + '" autocomplete="off" spellcheck="false" minlength="8" style="width:100%;font-family:ui-monospace,monospace"></label>' +
          '<div class="row" style="margin-top:.4rem;gap:.4rem"><button class="da-btn ghost" type="button" data-pwgen="' + esc(m.user_id) + '">Make one for me</button> <button class="da-btn" type="button" data-pwgo="' + esc(m.user_id) + '">Set password</button></div>' +
          '<p class="small" data-pwmsg="' + esc(m.user_id) + '" aria-live="polite"></p></div>' +
        (M.isLocal ? '<div class="row" style="margin-top:.4rem"><button class="da-btn ghost" type="button" data-as="' + esc(m.user_id) + '">Preview as this account (local only)</button></div>' : "") + "</div>";
    }).join("") : '<p class="small">No accounts yet.</p>') + "</div>";
    // 3. mall spots
    h += '<div class="card" style="margin:0 0 1rem"><h3 style="margin-top:0">Who is in which spot</h3><p class="small">All spots start empty. Pick a sponsor for a spot.</p>';
    M.CIRCLES.forEach(function (c) {
      h += "<h4 style=\"margin:.7rem 0 .3rem\">" + esc(c.label) + "</h4>";
      spots.filter(function (s) { return s.circle === c.key; }).forEach(function (s) {
        h += '<div class="row" style="align-items:center;gap:.5rem;margin:.2rem 0"><span style="min-width:9rem">' + esc(M.spotLabel(s)) + '</span><select data-spot="' + esc(s.id) + '"><option value="">Empty</option>' +
          canShop.map(function (m) { return '<option value="' + esc(m.user_id) + '"' + (s.owner === m.user_id ? " selected" : "") + ">" + esc(m.display_name) + "</option>"; }).join("") + "</select></div>";
      });
    });
    h += "</div>";
    // 4. Bryan's check for pictures
    h += '<div class="card" style="margin:0 0 1rem"><h3 style="margin-top:0">Pictures people put up</h3>' +
      '<p class="small">Off: pictures show right away. On: new pictures wait for you before anyone else sees them.</p>' +
      '<label class="tg"><input type="checkbox" data-hold="hold_office_uploads"' + (st.hold_office_uploads ? " checked" : "") + "> Check office hangings first</label> " +
      '<label class="tg"><input type="checkbox" data-hold="hold_shop_uploads"' + (st.hold_shop_uploads ? " checked" : "") + "> Check shop pictures first</label>" +
      '<p class="small">Take down and delete removes the picture from every wall and does not keep it.</p>' +
      (ups.length ? ups.map(function (u) {
        return '<div class="person" style="display:flex;gap:.6rem;align-items:center"><img src="' + u.data + '" alt="" style="width:72px;height:54px;object-fit:cover;border:2px solid #1A1A18;border-radius:6px">' +
          "<div><b>" + esc((byId[u.owner] && byId[u.owner].display_name) || u.owner_name || "Someone") + "</b> <span class=\"small\">" + (u.kind === "office" ? "office" : "shop") + " &middot; " + (u.status === "showing" ? "showing" : "waiting for you") + "</span><div class=\"row\" style=\"margin-top:.3rem\">" +
          (u.status !== "showing" ? '<button class="da-btn" type="button" data-show="' + u.id + '">Show it</button> ' : "") + '<button class="da-btn ghost" type="button" data-rm="' + u.id + '">Take down and delete</button></div></div></div>';
      }).join("") : '<p class="small">No pictures yet.</p>') + "</div>";
    // 4b. train promos + shop screens (the same check-first idea as pictures; "Post without approval" owners skip it)
    var showScr = function (x) { if (!x) return '<span class="small">Nothing</span>'; var a = []; if (x.podcast) a.push("Podcast: " + esc(x.podcast)); if (x.website) a.push("Website: " + esc(x.website)); (x.links || []).forEach(function (l) { a.push(esc(l.label || "Link") + ": " + esc(l.url)); }); return a.length ? a.join("<br>") : '<span class="small">Nothing</span>'; };
    h += '<div class="card" style="margin:0 0 1rem" id="train-q"><h3 style="margin-top:0">Train promos and shop screens</h3>' +
      '<p class="small">A sponsor\'s train promo and "Stay here and hear more" screen wait for you, unless you switched on Post without approval for them above.</p>' +
      (tq.length ? tq.map(function (q) {
        var who = esc((byId[q.owner] && byId[q.owner].display_name) || q.owner), what = q.kind === "promo" ? "train promo" : "shop screen";
        var live = q.kind === "promo" ? (q.live ? esc(q.live) : '<span class="small">Nothing</span>') : showScr(q.live), wait = q.pending == null ? null : q.kind === "promo" ? esc(q.pending) : showScr(q.pending);
        return '<div class="person"><b>' + who + '</b> <span class="small">' + what + " &middot; " + (wait != null ? "waiting for you" : "showing") + '</span>' +
          (wait != null ? '<div class="note" style="white-space:pre-wrap;margin:.3rem 0"><b>Waiting:</b><br>' + wait + "</div>" : "") +
          '<div class="small" style="margin:.2rem 0"><b>Showing now:</b><br>' + live + "</div>" +
          '<div class="row" style="margin-top:.3rem">' + (wait != null ? '<button class="da-btn" type="button" data-tshow="' + esc(q.owner) + '" data-tkind="' + q.kind + '">Show it</button> ' : "") +
          '<button class="da-btn ghost" type="button" data-tdown="' + esc(q.owner) + '" data-tkind="' + q.kind + '">Take down and delete</button></div></div>';
      }).join("") : '<p class="small">Nothing yet.</p>') + "</div>";
    // 5. what sponsors want their shop to look like (their words, for Moth to design from later)
    var looks = Object.keys(shops).filter(function (k) { return shops[k].look_request; });
    h += '<div class="card" style="margin:0 0 1rem"><h3 style="margin-top:0">What sponsors want their shop to look like</h3>' + (looks.length ? looks.map(function (k) {
      return '<div class="person"><b>' + esc((byId[k] && byId[k].display_name) || k) + '</b><div class="note" style="white-space:pre-wrap">' + esc(shops[k].look_request) + "</div></div>"; }).join("") : '<p class="small">Nothing yet.</p>') +
      '<p class="small">Their own words. Nothing is sent to Moth from here.</p></div>';
    p.innerHTML = h;
    // wiring
    p.querySelector("#mk").onsubmit = async function (e) {
      e.preventDefault(); var pw = p.querySelector("#mk-pw"), k = p.querySelector('input[name="mk-kind"]:checked'), msg = p.querySelector("#mk-msg");
      try { await api.adminCreateAccount({ name: p.querySelector("#mk-name").value, email: p.querySelector("#mk-email").value, password: pw.value, account: k ? k.value : null });
        pw.value = ""; redraw(); } catch (err) { pw.value = ""; msg.textContent = err.message; }
    };
    p.querySelectorAll("[data-acct]").forEach(function (s) { s.onchange = async function () { try { await api.adminSetAccount(s.dataset.acct, s.value || null); } catch (e) { alert(e.message); } redraw(); }; });
    p.querySelectorAll("[data-also]").forEach(function (c) { c.onchange = async function () { try { await api.adminSetAlsoSponsor(c.dataset.also, c.checked); } catch (e) { alert(e.message); } redraw(); }; });
    p.querySelectorAll("[data-spot]").forEach(function (s) { s.onchange = async function () { try { await M.api.adminSetSpot(s.dataset.spot, s.value || null); } catch (e) { alert(e.message); } redraw(); }; });
    p.querySelectorAll("[data-hold]").forEach(function (c) { c.onchange = async function () { try { await M.api.adminSetHold(c.dataset.hold, c.checked); } catch (e) { alert(e.message); } redraw(); }; });
    p.querySelectorAll("[data-show]").forEach(function (b) { b.onclick = async function () { await M.api.adminShowUpload(b.dataset.show); redraw(); }; });
    p.querySelectorAll("[data-rm]").forEach(function (b) { b.onclick = async function () { if (!confirm("Take this picture down and delete it?")) return; await M.api.removeUpload(b.dataset.rm); redraw(); }; });
    p.querySelectorAll("[data-trust]").forEach(function (c) { c.onchange = async function () { try { await M.api.adminSetPostWithoutApproval(c.dataset.trust, c.checked); } catch (e) { alert(e.message); } redraw(); }; });
    p.querySelectorAll("[data-tshow]").forEach(function (b) { b.onclick = async function () { try { await M.api.adminShowTrain(b.dataset.tshow, b.dataset.tkind); } catch (e) { alert(e.message); } redraw(); }; });
    p.querySelectorAll("[data-tdown]").forEach(function (b) { b.onclick = async function () { if (!confirm("Take this down and delete it?")) return; try { await M.api.adminTakeDownTrain(b.dataset.tdown, b.dataset.tkind); } catch (e) { alert(e.message); } redraw(); }; });
    // Delete person: confirm first; removes their login and access; their shop goes back to an empty shuttered spot
    p.querySelectorAll("[data-delp]").forEach(function (b) { b.onclick = async function () {
      var m = byId[b.dataset.delp], name = (m && m.display_name) || "this person";
      if (!confirm("Delete " + name + "?\n\nThis removes their login and access for good. If they have a shop, it goes back to an empty shuttered spot.")) return;
      try { await api.adminDeletePerson(b.dataset.delp); await M.api.adminForgetPerson(b.dataset.delp); } catch (e) { alert(e.message); } redraw(); }; });
    // Set password: type one or tap "Make one for me". It's shown here once so you can copy it and send it yourself.
    p.querySelectorAll("[data-setpw]").forEach(function (b) { b.onclick = function () { var bx = p.querySelector('[data-pwbox="' + b.dataset.setpw + '"]'); bx.hidden = !bx.hidden; }; });
    p.querySelectorAll("[data-pwgen]").forEach(function (b) { b.onclick = function () { var i = p.querySelector('[data-pwin="' + b.dataset.pwgen + '"]'); i.value = makePassword(); i.focus(); i.select(); }; });
    p.querySelectorAll("[data-pwgo]").forEach(function (b) { b.onclick = async function () {
      var id = b.dataset.pwgo, i = p.querySelector('[data-pwin="' + id + '"]'), msg = p.querySelector('[data-pwmsg="' + id + '"]'), pw = i.value;
      try { await api.adminSetPassword(id, pw); i.readOnly = true; b.disabled = true; p.querySelector('[data-pwgen="' + id + '"]').disabled = true;
        msg.innerHTML = "<b>Password set.</b> Copy it now and send it to them yourself. It won't be shown again." + (M.isLocal ? " (Local preview: nothing was changed or saved.)" : "");
      } catch (e) { msg.textContent = e.message; } }; });
    p.querySelectorAll("[data-as]").forEach(function (b) { b.onclick = async function () { await api.previewSignInAs(b.dataset.as); location.href = "../sponsor-wing/"; }; });
  }
  window.DesksMallAdmin = { draw: draw };
})();
