/* Access page -> "Mall & accounts" tab (Bryan only). LOCAL BUILD.
   Bryan t1154u: making accounts (role tiles), who is in which spot, and Show it moved to the main Desks admin
   (desks-preview-q7m4/admin-roles.js). The broken Type dropdown, "Also a sponsor" and "Make an account" are removed.
   What stays here: the accounts list with Post without approval, Set password, Delete person, and what sponsors
   want their shop to look like. */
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
    var shops = await M.api.adminShops(), trusted = await M.api.trusted();
    var byId = {}; members.forEach(function (m) { byId[m.user_id] = m; });
    var canShop = members.filter(function (m) { return m.account === "sponsor" || (m.account === "employee" && m.also_sponsor) || (m.cats && m.cats.sponsor); });
    var h = "<h2>Mall &amp; accounts</h2>" + (M.isLocal ? '<p class="small"><b>Local preview only.</b> Nothing here is saved to the Desks database.</p>' : '<p class="small"><b>Live on Desks:</b> Post without approval, Set password and Delete person.</p>');
    // Bryan t1154u: "Make an account", the Type dropdown and "Also a sponsor" are gone from here. Accounts are made in the
    // main Desks admin (Office Admin > Add person, with the Employee / Sponsor / Artist / Investor tiles).
    h += '<div class="card" style="margin:0 0 1rem;border:2px dashed #3A4A33"><h3 style="margin-top:0">Making accounts, roles, spots and Show it</h3>' +
      '<p class="small">These moved to the main Desks admin: <a href="../' + esc((A.config && A.config.OFFICE_PATH) || "desks-preview-q7m4/") + '#/admin">Office Admin</a> &gt; Add person (the Employee, Sponsor, Artist and Investor tiles) and Mall &amp; roles (who is in which spot, and Show it).</p></div>';
    // 2. accounts
    h += '<div class="card" style="margin:0 0 1rem"><h3 style="margin-top:0">Accounts</h3>' + (members.length ? members.map(function (m) {
      var emp = m.account === "employee";
      return '<div class="person"><b>' + esc(m.display_name) + '</b> <span class="small">' + esc(m.email) + "</span>" +
        (canShop.indexOf(m) > -1 ? '<div class="toggles"><label class="tg"><input type="checkbox" data-trust="' + esc(m.user_id) + '"' + (trusted[m.user_id] ? " checked" : "") + "> Post without approval</label></div>" : "") +
        (m.user_id === me.user_id ? "" : '<div class="row" style="margin-top:.4rem;gap:.4rem;flex-wrap:wrap"><button class="da-btn ghost" type="button" data-setpw="' + esc(m.user_id) + '">Set password</button> <button class="da-btn ghost" type="button" data-delp="' + esc(m.user_id) + '" style="border-color:#8a2d1d;color:#8a2d1d">Delete person</button></div>') +
        '<div class="setpw" data-pwbox="' + esc(m.user_id) + '" hidden style="margin-top:.5rem;border:2px dashed #3A4A33;border-radius:10px;padding:.6rem">' +
          '<label>New password<br><input class="input" type="text" data-pwin="' + esc(m.user_id) + '" autocomplete="off" spellcheck="false" minlength="8" style="width:100%;font-family:ui-monospace,monospace"></label>' +
          '<div class="row" style="margin-top:.4rem;gap:.4rem"><button class="da-btn ghost" type="button" data-pwgen="' + esc(m.user_id) + '">Make one for me</button> <button class="da-btn" type="button" data-pwgo="' + esc(m.user_id) + '">Set password</button></div>' +
          '<p class="small" data-pwmsg="' + esc(m.user_id) + '" aria-live="polite"></p></div>' +
        (M.isLocal ? '<div class="row" style="margin-top:.4rem"><button class="da-btn ghost" type="button" data-as="' + esc(m.user_id) + '">Preview as this account (local only)</button></div>' : "") + "</div>";
    }).join("") : '<p class="small">No accounts yet.</p>') + "</div>";
    // 5. what sponsors want their shop to look like (their words, for Moth to design from later)
    var looks = Object.keys(shops).filter(function (k) { return shops[k].look_request; });
    h += '<div class="card" style="margin:0 0 1rem"><h3 style="margin-top:0">What sponsors want their shop to look like</h3>' + (looks.length ? looks.map(function (k) {
      return '<div class="person"><b>' + esc((byId[k] && byId[k].display_name) || k) + '</b><div class="note" style="white-space:pre-wrap">' + esc(shops[k].look_request) + "</div></div>"; }).join("") : '<p class="small">Nothing yet.</p>') +
      '<p class="small">Their own words. Nothing is sent to Moth from here.</p></div>';
    p.innerHTML = h;
    // wiring
    p.querySelectorAll("[data-trust]").forEach(function (c) { c.onchange = async function () { try { await M.api.adminSetPostWithoutApproval(c.dataset.trust, c.checked); } catch (e) { alert(e.message); } redraw(); }; });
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
