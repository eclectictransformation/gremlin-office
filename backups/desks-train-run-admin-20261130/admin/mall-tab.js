/* Access page -> "Mall & accounts" tab (Bryan only). LOCAL BUILD.
   Make an account and set its password, Employee or Sponsor, also-a-sponsor, who is in which mall spot,
   and Bryan's on/off check for pictures. Live Desks is not set up for this yet (see db-not-applied/). */
(function () {
  "use strict";
  var A = window.DesksAccess, M = window.DesksMall, esc = A.esc;
  async function draw(p, redraw) {
    var me = await A.ready; if (!M.isAdmin(me) && !M.isLocal) { p.innerHTML = "<p>This tab is for Bryan.</p>"; return; }
    var api = A.api, members = []; try { members = (await api.adminMembers()).filter(function (m) { return m.status === "approved"; }); } catch (e) {}
    var spots = await M.api.spots(), st = await M.api.settings(), ups = await M.api.adminUploads(), shops = await M.api.adminShops();
    var byId = {}; members.forEach(function (m) { byId[m.user_id] = m; });
    var canShop = members.filter(function (m) { return m.account === "sponsor" || (m.account === "employee" && m.also_sponsor) || (m.cats && m.cats.sponsor); });
    var h = "<h2>Mall &amp; accounts</h2>" + (M.isLocal ? '<p class="small"><b>Local preview only.</b> Nothing here is saved to the Desks database.</p>' : '<p class="small"><b>Not set up on Desks yet.</b> This needs the mall database setup first.</p>');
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
    p.querySelectorAll("[data-as]").forEach(function (b) { b.onclick = async function () { await api.previewSignInAs(b.dataset.as); location.href = "../sponsor-wing/"; }; });
  }
  window.DesksMallAdmin = { draw: draw };
})();
