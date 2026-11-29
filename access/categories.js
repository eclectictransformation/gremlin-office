/* Desks access switches (Desks / Eclectic Transformation).
   Bryan's three per-person switches, set from the Desks admin People tab:
     Explorer        Gremlin World, Learn (the learning, not the sponsor tools), Pip's Workshop.
     Business tools  ONE box: Business Planning (signed in, beyond the guest free plan), Saji Tori (full), Send tickets.
     Sponsor         The Learn sponsor tools: splash ad form and video link form. Both wait for Bryan.
   Not part of any switch (left exactly as they are): Recipe Shelf, Parks, Things to Do, Meet the Gremlins,
   the Elsewhere Annex, the Game Nook, Moth's Design Studio, the Gremlin Office (Office login), Wren's Room.
   Page-side checks are for a friendly experience only. On live, the database is the real check
   (db/20261129180000_access_categories.sql, NOT APPLIED). In this local preview the mock store is used. */
(function () {
  "use strict";
  var CATS = [
    { key: "explorer", label: "Explorer", covers: "Gremlin World, Learn (the learning, not the sponsor tools), Pip's Workshop" },
    { key: "business_tools", label: "Business tools", covers: "Business Planning (signed in, beyond the guest free plan), Saji Tori (full), Send tickets" },
    { key: "sponsor", label: "Sponsor", covers: "Learn sponsor tools: splash ad form and video link form (both wait for Bryan)" }
  ];
  function A() { return window.DesksAccess || null; }
  function live() { var a = A(); return !!(a && a.config && a.config.MODE === "live"); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  /* ---- live path (only used after the access SQL is applied; untested until then) ---- */
  var clientP = null;
  function client() {
    if (clientP) return clientP;
    var cfg = (A() && A().config) || {};
    clientP = new Promise(function (ok, bad) {
      function make() { ok(window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY)); }
      if (window.supabase && window.supabase.createClient) return make();
      var s = document.createElement("script"); s.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"; s.onload = make;
      s.onerror = function () { bad(new Error("Could not load the live library.")); }; document.head.appendChild(s);
    });
    return clientP;
  }
  async function rpc(name, args) { var c = await client(); var r = await c.rpc(name, args || {}); if (r.error) throw r.error; return r.data; }

  async function mine() {
    var a = A(); if (!a) return {};
    var me = await a.ready;
    if (!live()) return (me && me.cats) || {};
    try { return (await rpc("my_access_categories")) || {}; } catch (e) { return {}; }
  }
  async function setCat(userId, cat, on) {
    var a = A();
    if (!live()) return a.api.adminSetCategory(userId, cat, on);
    return rpc("admin_set_access_category", { p_user: userId, p_category: cat, p_on: !!on });
  }

  /* v6: the one sponsor door into the employee office. Default closed. */
  async function officeDoor() {
    var a = A(); if (!a) return false;
    if (!live()) return a.api.officeDoor();
    try { return !!(await rpc("sponsor_office_door_open")); } catch (e) { return false; }
  }
  async function setOfficeDoor(on) {
    var a = A();
    if (!live()) return a.api.adminSetOfficeDoor(!!on);
    return rpc("admin_set_sponsor_office_door", { p_open: !!on });
  }

  /* What a person can open, for the friendly page-side view. me = DesksAccess.ready result. */
  function can(me, thing, cats, door) {
    me = me || { role: "guest", areas: [] }; cats = cats || me.cats || {};
    var admin = me.role === "admin", ok = me.role === "member", areas = me.areas || [];
    switch (thing) {
      case "gremlin_world": case "workshop": return true;                 // open to everyone, unchanged
      case "learn": return true;                                          // still follows Learn's renovation switch (Bryan always sees it)
      case "learn_sponsor_tools": return admin || (ok && !!cats.sponsor);
      case "business_planning_signed_in": return admin || (ok && !!cats.business_tools && me.bp_level !== "example");
      case "saji_full": return admin || areas.indexOf("saji_room") > -1;
      case "send_tickets": return admin || areas.indexOf("send_tickets") > -1;
      case "business_planning_guest_free": case "saji_guest_sample": return true; // the existing guest free plan stays
      case "sponsor_wing": return admin || (ok && !!cats.sponsor);
      case "employee_office_visit": return admin || (ok && !!cats.sponsor && !!door); // visitor look only: no Clock in, cubicle, tickets, admin, presence, notes
      case "gremlin_world_from_wing": return true;
      default: return false;
    }
  }

  /* Admin People tab: the three switches per person. Local preview adds sample-person buttons. */
  var DOOR_STATE = false;
  function peopleHtml(members) {
    var h = '<div class="card" id="cats-card" style="margin:0 0 1rem;border:2px dashed #3A4A33">' +
      '<h3 style="margin-top:0">Access switches</h3>' +
      '<p class="small">Three switches per person. <b>Explorer</b>: ' + esc(CATS[0].covers) + '. <b>Business tools</b> (one box): ' + esc(CATS[1].covers) + '. <b>Sponsor</b>: ' + esc(CATS[2].covers) + '.</p>' +
      '<p class="small">Each switch is separate. Sponsor does not turn on Business tools or Explorer. Approving an account does not turn any switch on. Wren\'s Room is not in Business tools. Guests keep everything they can open today, including the Business Planning and Saji free plan.</p>' +
      (live() ? "" : '<p class="small"><b>Local preview only.</b> Nothing here is saved to the Desks database.</p>');
    h += '<div class="person" id="door-control"><b>Sponsor door to the employee office</b> ' +
      '<label class="tg"><input type="checkbox" id="office-door"' + (DOOR_STATE ? " checked" : "") + '> ' + (DOOR_STATE ? "Open" : "Closed") + '</label>' +
      '<p class="small" style="margin:.3rem 0 0">One door for everyone with the Sponsor switch. ' + (live() ? 'Saved on Desks. The Sponsor Wing shows it as open or closed. A visitor look into the employee office is not built yet; the staff office still needs Clock in. ' : 'When open, they can take a visitor look at the employee office. ') + 'No Clock in, no cubicle, no tickets, no admin, no staff presence, no desk notes. Starts closed.</p></div>';
    var ppl = (members || []).filter(function (m) { return m.status !== "pending"; });
    h += ppl.length ? ppl.map(function (m) {
      var c = m.cats || {}, dis = m.status !== "approved" ? " disabled" : "";
      return '<div class="person" data-cat-person="' + esc(m.user_id) + '"><b>' + esc(m.display_name) + '</b> <span class="pill ' + esc(m.status) + '">' + esc(m.status) + '</span> <span class="small">' + esc(m.email) + "</span>" +
        '<div class="toggles">' + CATS.map(function (k) {
          return '<label class="tg"><input type="checkbox" data-cat="' + k.key + '" data-u="' + esc(m.user_id) + '"' + (c[k.key] ? " checked" : "") + dis + "> " + esc(k.label) + "</label>";
        }).join("") + "</div>" +
        (live() || !m.sample ? "" : '<div class="row" style="margin-top:.4rem"><button class="da-btn ghost" data-preview-as="' + esc(m.user_id) + '" type="button">Preview as this sample</button></div>') +
        "</div>";
    }).join("") : '<p class="small" id="cats-empty">No approved accounts yet.</p>';
    if (!live()) h += '<div class="row" style="margin-top:.8rem"><button class="da-btn ghost" id="cats-add-sample" type="button">Add a sample person (Sample, replace me)</button> <button class="da-btn ghost" id="cats-clear-samples" type="button">Clear sample people</button></div>';
    return h + "</div>";
  }
  function wirePeople(root, redraw) {
    var dc = root.querySelector("#office-door");
    if (dc) dc.onchange = async function () { try { await setOfficeDoor(dc.checked); } catch (e) { alert(e.message || "Could not save."); } redraw(); };
    root.querySelectorAll("[data-cat]").forEach(function (b) {
      b.onchange = async function () { try { await setCat(b.dataset.u, b.dataset.cat, b.checked); } catch (e) { alert(e.message || "Could not save."); } redraw(); };
    });
    var a = A();
    var add = root.querySelector("#cats-add-sample"); if (add) add.onclick = async function () { await a.api.adminAddSample(); redraw(); };
    var clr = root.querySelector("#cats-clear-samples"); if (clr) clr.onclick = async function () { await a.api.adminClearSamples(); redraw(); };
    root.querySelectorAll("[data-preview-as]").forEach(function (b) {
      b.onclick = async function () { await a.api.previewSignInAs(b.dataset.previewAs); location.href = (a.root || "../") + "access/my-access/"; };
    });
  }

  /* Live: merge each person's switches from admin_list_access_categories(). Local: the mock already has them. */
  async function decorate(members) {
    DOOR_STATE = await officeDoor();
    if (!live()) return members || [];
    var rows = []; try { rows = (await rpc("admin_list_access_categories")) || []; } catch (e) { rows = []; }
    var by = {}; rows.forEach(function (r) { by[r.user_id] = r; });
    return (members || []).map(function (m) { var r = by[m.user_id] || {}; return Object.assign({}, m, { cats: { explorer: !!r.explorer, business_tools: !!r.business_tools, sponsor: !!r.sponsor } }); });
  }

  window.DesksAccessCats = { CATS: CATS, can: can, officeDoor: officeDoor, setOfficeDoor: setOfficeDoor, mine: mine, setCat: setCat, decorate: decorate, peopleHtml: peopleHtml, wirePeople: wirePeople };
})();
