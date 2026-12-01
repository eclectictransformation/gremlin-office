/* Desks main admin: Add person with role tiles + the "Mall & roles" tab. LOCAL BUILD (Bryan's go: t1154u, Nov 30 2026).
   Tiles (pick any): Employee (their desk + the employee office), Sponsor (the existing Sponsor switch), Artist (art gallery
   walls), Investor (employee office access + a mall ceiling panel, t1165u).
   Live needs, before it does anything new: db-not-applied/20261130200000_desks_roles_gallery.sql and the
   admin-create-account edge function (functions-not-deployed/). NEITHER IS APPLIED OR DEPLOYED. Until they are:
     - "Make account" and the Employee / Artist / Investor tiles say "isn't set up on Desks yet" and change nothing;
     - the Sponsor tile, spots, and train promo / shop screen "Show it" use what is already live (admin_set_access_category,
       admin_set_mall_spot, admin_show_train);
     - the old setup-link way of adding an Office person is still there, unchanged.
   Demo (localhost ?demo=1&as=bryan&screen=admin only): a mock in this browser. No password is ever stored. */
(function () {
  "use strict";
  var TILES = [
    { key: "employee", label: "Employee", note: "Their own desk and the employee office" },
    { key: "sponsor", label: "Sponsor", note: "Turns on the Sponsor switch: the mall and a shop spot" },
    { key: "artist", label: "Artist", note: "Wall sections in the art gallery" },
    { key: "investor", label: "Investor", note: "Employee office access and a mall ceiling panel" }
  ];
  var CIRCLES = [{ key: "contractors", first: 1 }, { key: "retail", first: 11 }, { key: "food", first: 21 }];
  var SPOT = /^(contractors|retail|food)-([1-9]|10)$/;
  function spotLabel(id) { var m = String(id || "").match(SPOT); if (!m) return id; var c = CIRCLES.find(function (z) { return z.key === m[1]; }); return "Spot " + (c.first + +m[2] - 1); }
  function spotsSeed() { var o = []; CIRCLES.forEach(function (c) { for (var i = 1; i <= 10; i++) o.push({ id: c.key + "-" + i, circle: c.key, n: i, owner: null }); }); return o; }
  function makePassword() { var cs = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789", r = crypto.getRandomValues(new Uint32Array(16)); return [].map.call(r, function (x) { return cs[x % cs.length]; }).join(""); }
  var GL = function () { return window.DesksGallery; };
  var DOMAIN = "@eclectictransformation.com";
  function normLogin(s) { s = String(s || "").trim().toLowerCase(); if (s && s.indexOf("@") < 0) s += DOMAIN; return /^[a-z0-9._-]{1,40}@eclectictransformation\.com$/.test(s) ? s : null; }
  var NOT_SET_UP = "isn't set up on Desks yet (it needs the new database step and the admin-create-account function, neither is applied yet). Nothing was changed.";

  /* ---------------- live api ---------------- */
  function liveApi(sb, fn) {
    async function q(p) { var r = await p; if (r.error) throw new Error(r.error.message); return r.data; }
    var rolesReady = null;
    return {
      demo: false,
      people: async function () {
        var r = await sb.rpc("admin_people");
        if (!r.error) { rolesReady = true; return { list: r.data || [], rolesReady: true }; }
        rolesReady = false; // the new SQL isn't applied: build the list from what exists today
        var profs = (await sb.from("profiles").select("*")).data || [], mem = (await sb.rpc("admin_list_members")).data || [], cats = (await sb.rpc("admin_list_access_categories")).data || [], spots = (await sb.from("mall_spots").select("*")).data || [];
        var by = {};
        profs.forEach(function (p) { by[p.id] = { user_id: p.id, name: p.display_name, email: p.login_id, login_id: p.login_id, is_admin: p.is_admin, office: p.active, member: null, employee: null, artist: null, investor: null, sponsor: false, walls: [] }; });
        mem.forEach(function (m) { var x = by[m.user_id] || (by[m.user_id] = { user_id: m.user_id, name: m.display_name, login_id: null, is_admin: false, office: false, employee: null, artist: null, investor: null, sponsor: false, walls: [] }); x.email = m.email || x.email; x.member = m.status; });
        cats.forEach(function (c) { if (by[c.user_id]) by[c.user_id].sponsor = !!c.sponsor; });
        spots.forEach(function (s) { if (s.owner && by[s.owner]) by[s.owner].spot = s.id; });
        return { list: Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); }), rolesReady: false };
      },
      createAccount: async function (b) {
        var r = await fn("admin-create-account", Object.assign({ action: "create" }, b));
        if (r.status === 404) throw new Error("Make account " + NOT_SET_UP); if (!r.data.ok) throw new Error(r.data.error || "Couldn't make the account"); return r.data.user_id;
      },
      setRoles: async function (person, roles, login_id) {
        if (rolesReady) { var r = await fn("admin-create-account", { action: "set_roles", user_id: person.user_id, roles: roles, login_id: login_id || null });
          if (r.status === 404) throw new Error("Saving roles " + NOT_SET_UP); if (!r.data.ok) throw new Error(r.data.error || "Couldn't save"); return; }
        // today: only the Sponsor switch exists on live
        var other = ["employee", "artist", "investor"].filter(function (k) { return !!roles[k] !== !!person[k]; });
        if (other.length) throw new Error("The " + other.map(function (k) { return k[0].toUpperCase() + k.slice(1); }).join(" / ") + " tile " + NOT_SET_UP);
        if (!!roles.sponsor !== !!person.sponsor) await q(sb.rpc("admin_set_access_category", { p_user: person.user_id, p_category: "sponsor", p_on: !!roles.sponsor }));
      },
      spots: async function () { try { return (await q(sb.from("mall_spots").select("*").order("circle").order("n"))) || []; } catch (e) { return spotsSeed(); } },
      setSpot: async function (spot, owner) { await q(sb.rpc("admin_set_mall_spot", { p_spot: spot, p_owner: owner || null })); },
      trainQueue: async function () {
        var out = [], ps = (await sb.from("mall_train_promos").select("*")).data || [], ss = (await sb.from("mall_shop_screens").select("*")).data || [];
        ps.forEach(function (p) { if (p.pending != null) out.push({ owner: p.owner, kind: "promo", pending: p.pending, live: p.text || "" }); });
        ss.forEach(function (s) { if (s.pending) out.push({ owner: s.owner, kind: "screen", pending: s.pending, live: s.live }); });
        return out;
      },
      showTrain: async function (o, k) { await q(sb.rpc("admin_show_train", { p_owner: o, p_kind: k })); },
      takeDownTrain: async function (o, k) { await q(sb.rpc("admin_take_down_train", { p_owner: o, p_kind: k })); },
      gallery: async function () { try { return await GL().live.adminAll(sb); } catch (e) { return null; } },
      galleryAssign: function (s, a) { return GL().live.adminAssign(s, a, sb); },
      galleryShow: function (id) { return GL().live.adminShow(id, sb); },
      galleryTakeDown: function (id) { return GL().live.adminTakeDown(id, sb); },
      galleryTrust: function (a, on) { return GL().live.adminTrust(a, on, sb); },
      galleryEvent: function (id, l) { return GL().live.adminEventLabel(id, l, sb); },
      picturesNote: "Office hangings and shop pictures aren't set up on Desks yet (they need the mall database step). When they are, their Show it buttons go here too."
    };
  }

  /* ---------------- demo api (localhost only; nothing leaves this browser) ---------------- */
  function demoApi() {
    var KEY = "desksAdminRoles.mock.v1";
    function db() { try { var x = JSON.parse(localStorage.getItem(KEY)); if (x && x.people) return x; } catch (e) {} return { people: [{ user_id: "b", name: "Bryan Nolan", email: "bryan@example.com", login_id: "bryan@example.com", is_admin: true, office: true, member: "approved", employee: true, artist: false, investor: false, sponsor: false, walls: [] }], spots: spotsSeed() }; }
    function put(x) { localStorage.setItem(KEY, JSON.stringify(x)); }
    function apply(x, p, roles, login) {
      var office = roles.employee || roles.investor;
      if (office && !p.login_id) { var l = normLogin(login); if (!l) throw new Error("Employee and Investor need an Office login ID like name" + DOMAIN); if (x.people.some(function (z) { return z.login_id === l; })) throw new Error("That login ID already exists"); p.login_id = l; }
      if (!p.is_admin) p.office = office;
      p.employee = !!roles.employee; p.investor = !!roles.investor; p.sponsor = !!roles.sponsor; p.artist = !!roles.artist;
      if (!p.sponsor) x.spots.forEach(function (s) { if (s.owner === p.user_id) s.owner = null; });
      GL().mock.mockSetArtistRole(p.user_id, p.name, p.artist);
    }
    return {
      demo: true,
      people: async function () { var x = db(), g = await GL().mock.adminAll(); x.people.forEach(function (p) { p.spot = (x.spots.find(function (s) { return s.owner === p.user_id; }) || {}).id || null;
        p.walls = g.sections.filter(function (s) { return s.artist === p.user_id; }).map(function (s) { return s.id; }); p.post_without_approval = !!(g.artists[p.user_id] && g.artists[p.user_id].post_without_approval); }); return { list: x.people, rolesReady: true }; },
      createAccount: async function (b) {
        var x = db(), name = String(b.display_name || "").trim().slice(0, 60), email = String(b.email || "").trim().toLowerCase();
        if (!name) throw new Error("Name is required"); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error("That email looks wrong");
        if (String(b.password || "").length < 8 || String(b.password).length > 72) throw new Error("The password needs 8 to 72 characters");
        if (!TILES.some(function (t) { return b.roles[t.key]; })) throw new Error("Pick at least one tile");
        if (x.people.some(function (p) { return p.email === email; })) throw new Error("There's already an account for that email");
        if (b.spot && !b.roles.sponsor) throw new Error("Only a sponsor gets a mall spot");
        var p = { user_id: "u-" + Math.random().toString(36).slice(2, 9), name: name, email: email, login_id: null, is_admin: false, office: false, member: "approved", walls: [] };
        apply(x, p, b.roles, b.login_id); x.people.push(p);
        if (b.spot) { x.spots.forEach(function (s) { if (s.owner === p.user_id) s.owner = null; }); var s = x.spots.find(function (z) { return z.id === b.spot; }); if (s) s.owner = p.user_id; }
        put(x); return p.user_id; // the password is only length-checked, then dropped
      },
      setRoles: async function (person, roles, login) { var x = db(), p = x.people.find(function (z) { return z.user_id === person.user_id; }); apply(x, p, roles, login); put(x); },
      spots: async function () { return db().spots; },
      setSpot: async function (spot, owner) { var x = db(); if (owner) x.spots.forEach(function (s) { if (s.owner === owner) s.owner = null; }); x.spots.find(function (s) { return s.id === spot; }).owner = owner || null; put(x); },
      trainQueue: async function () { return []; },
      showTrain: async function () {}, takeDownTrain: async function () {},
      gallery: function () { return GL().mock.adminAll(); },
      galleryAssign: function (s, a) { return GL().mock.adminAssign(s, a); },
      galleryShow: function (id) { return GL().mock.adminShow(id); },
      galleryTakeDown: function (id) { return GL().mock.adminTakeDown(id); },
      galleryTrust: function (a, on) { return GL().mock.adminTrust(a, on); },
      galleryEvent: function (id, l) { return GL().mock.adminEventLabel(id, l); },
      previewAs: function (id) { GL().mock.mockPreviewAs(id); },
      picturesNote: "Local preview: office hangings and shop pictures are on the Access page mock. On live they aren't set up yet."
    };
  }

  /* ---------------- shared bits ---------------- */
  function tilesHtml(esc, name, sel, disabled) {
    return '<div class="role-tiles" role="group" aria-label="Roles">' + TILES.map(function (t) {
      var on = !!sel[t.key];
      return '<button type="button" class="role-tile' + (on ? " on" : "") + '" data-tile="' + t.key + '" data-for="' + esc(name) + '" aria-pressed="' + on + '"' + (disabled && disabled[t.key] ? " disabled" : "") + "><b>" + t.label + "</b><span>" + t.note + "</span></button>";
    }).join("") + "</div>";
  }
  function readTiles(root, name) { var r = {}; TILES.forEach(function (t) { var b = root.querySelector('[data-tile="' + t.key + '"][data-for="' + name + '"]'); r[t.key] = !!(b && b.getAttribute("aria-pressed") === "true"); }); return r; }
  function wireTiles(root, onChange) {
    root.querySelectorAll("[data-tile]").forEach(function (b) { b.onclick = function () { var on = b.getAttribute("aria-pressed") !== "true"; b.setAttribute("aria-pressed", String(on)); b.classList.toggle("on", on); onChange && onChange(b.dataset.for); }; });
  }

  /* ---------------- Add person ---------------- */
  async function addHtml(ctx) {
    var esc = ctx.esc, spots = (await ctx.api.spots()).slice().sort(function (x, y) { return +spotLabel(x.id).slice(5) - +spotLabel(y.id).slice(5); }), g = await ctx.api.gallery();
    var openSpots = spots.filter(function (s) { return !s.owner; }), openWalls = g ? g.sections.filter(function (s) { return !s.artist; }) : [];
    return '<div class="card"><h2>Add person</h2>' + (ctx.api.demo ? '<p class="muted"><b>Local preview only.</b> Nothing here is saved to the Desks database. The password is only checked for length.</p>' : "") +
      '<p class="muted">Pick one or more tiles. You set their password; they can change it later. No invite email.</p>' +
      '<form id="rf" autocomplete="off"><label>Name</label><input id="r_name" required maxlength="60">' +
      '<label>Email (their login)</label><input id="r_email" type="email" required>' +
      '<label>Password you set for them</label><div class="row"><input id="r_pw" type="text" minlength="8" maxlength="72" required spellcheck="false" autocomplete="off" style="flex:1;font-family:ui-monospace,monospace"><button class="ghost" type="button" id="r_gen">Make one for me</button></div>' +
      '<label>What are they?</label>' + tilesHtml(esc, "new", {}) +
      '<div id="r_office" hidden><label>Office login ID (Employee and Investor)</label><input id="r_lid" placeholder="name' + esc(DOMAIN) + '"></div>' +
      '<div id="r_spotw" hidden><label>Mall spot (Sponsor)</label><select id="r_spot"><option value="">No spot yet</option>' + openSpots.map(function (s) { return '<option value="' + esc(s.id) + '">' + esc(spotLabel(s.id)) + "</option>"; }).join("") + "</select></div>" +
      '<div id="r_wallw" hidden><label>Gallery walls (Artist)</label>' + (g ? '<div class="chips">' + openWalls.map(function (s) { return '<label><input type="checkbox" name="r_wall" value="' + esc(s.id) + '">' + esc(GL().sectionLabel(s)) + "</label>"; }).join("") + "</div>" : '<p class="muted">The art gallery isn\'t set up on Desks yet. You can give walls later in Mall &amp; roles.</p>') + "</div>" +
      '<p id="r_msg" aria-live="polite"></p><button type="submit">Make account</button></form></div>';
  }
  function wireAdd(root, ctx) {
    var f = root.querySelector("#rf"); if (!f) return;
    var sync = function () { var r = readTiles(root, "new"); root.querySelector("#r_office").hidden = !(r.employee || r.investor); root.querySelector("#r_spotw").hidden = !r.sponsor; root.querySelector("#r_wallw").hidden = !r.artist; };
    wireTiles(root, sync);
    root.querySelector("#r_gen").onclick = function () { var i = root.querySelector("#r_pw"); i.value = makePassword(); i.focus(); i.select(); };
    f.onsubmit = async function (e) {
      e.preventDefault(); var msg = root.querySelector("#r_msg"), r = readTiles(root, "new"), btn = f.querySelector("button[type=submit]");
      if (!TILES.some(function (t) { return r[t.key]; })) return (msg.innerHTML = '<span class="err">Pick at least one tile.</span>');
      btn.disabled = true;
      try {
        var uid = await ctx.api.createAccount({ display_name: root.querySelector("#r_name").value, email: root.querySelector("#r_email").value, password: root.querySelector("#r_pw").value,
          login_id: (r.employee || r.investor) ? root.querySelector("#r_lid").value : null, roles: r, spot: r.sponsor ? root.querySelector("#r_spot").value || null : null });
        var walls = r.artist ? [].map.call(root.querySelectorAll("[name=r_wall]:checked"), function (c) { return c.value; }) : [];
        for (var i = 0; i < walls.length; i++) { try { await ctx.api.galleryAssign(walls[i], uid); } catch (er) { ctx.toast(er.message); } }
        root.querySelector("#r_pw").readOnly = true;
        msg.innerHTML = "<b>Account made.</b> Copy the password now and send it to them yourself. It won't be shown again." + (ctx.api.demo ? " (Local preview: nothing was saved to Desks.)" : "");
      } catch (er) { msg.innerHTML = '<span class="err">' + ctx.esc(er.message) + "</span>"; btn.disabled = false; }
    };
  }

  /* ---------------- Mall & roles ---------------- */
  async function mallHtml(ctx) {
    var esc = ctx.esc, api = ctx.api, P = await api.people(), people = P.list, spots = (await api.spots()).slice().sort(function (x, y) { return +spotLabel(x.id).slice(5) - +spotLabel(y.id).slice(5); }), tq = [], g = await api.gallery();
    try { tq = await api.trainQueue(); } catch (e) {}
    var by = {}; people.forEach(function (p) { by[p.user_id] = p; });
    var sponsors = people.filter(function (p) { return p.sponsor; }), artists = people.filter(function (p) { return p.artist; });
    var h = (api.demo ? '<p class="muted"><b>Local preview only.</b> Nothing here is saved to the Desks database.</p>' : "") +
      (P.rolesReady ? "" : '<p class="muted"><b>Live today:</b> the Sponsor tile, spots and the train promo / shop screen Show it work. The Employee, Artist and Investor tiles, Make account and the art gallery need the new database step and the admin-create-account function. Neither is applied yet, so those say so and change nothing.</p>');
    // 1. people + roles
    h += '<div class="card"><h2>People and roles</h2><p class="muted">Tap tiles, then Save roles. Employee or Investor gives Office access. Investors can also put up a mall ceiling panel (it waits for your Show it). With both off, Office access goes off. Your own Office access never goes off here.</p>';
    h += people.map(function (p) {
      var sel = { employee: p.employee, sponsor: p.sponsor, artist: p.artist, investor: p.investor };
      return '<div class="role-person" data-person="' + esc(p.user_id) + '"><div class="row" style="justify-content:space-between"><div><b>' + esc(p.name) + "</b>" + (p.is_admin ? " (you)" : "") + '<br><span class="muted">' + esc(p.email || p.login_id || "") + "</span></div>" +
        '<div class="muted">' + (p.office ? "Office access on" : "Office access off") + (p.spot ? " &middot; " + esc(spotLabel(p.spot)) : "") + (p.walls && p.walls.length ? " &middot; " + p.walls.length + " gallery wall" + (p.walls.length > 1 ? "s" : "") : "") + "</div></div>" +
        tilesHtml(esc, p.user_id, sel) +
        (p.login_id ? "" : '<div data-lidw hidden><label>Office login ID (Employee and Investor)</label><input data-lid placeholder="name' + esc(DOMAIN) + '"></div>') +
        '<div class="row"><button type="button" class="small" data-saveroles="' + esc(p.user_id) + '">Save roles</button>' + (api.demo && p.artist ? ' <button type="button" class="ghost small" data-previewas="' + esc(p.user_id) + '">Preview as this artist (local only)</button>' : "") + ' <span class="muted" data-rmsg aria-live="polite"></span></div></div>';
    }).join("") + "</div>";
    // 2. spots
    h += '<div class="card"><h2>Who is in which spot</h2><p class="muted">All spots start empty. Pick a sponsor for a spot.</p><div class="spot-grid">' + spots.map(function (s) {
      return '<label class="spot"><span>' + esc(spotLabel(s.id)) + '</span><select data-spot="' + esc(s.id) + '"><option value="">Empty</option>' + sponsors.map(function (p) { return '<option value="' + esc(p.user_id) + '"' + (s.owner === p.user_id ? " selected" : "") + ">" + esc(p.name) + "</option>"; }).join("") + "</select></label>";
    }).join("") + "</div></div>";
    // 3. Show it
    var waiting = g ? g.pieces.filter(function (p) { return p.status === "waiting"; }) : [];
    // t1165u: investor ceiling panels (one per investor; the mall rotates up to 3 shown ones over the fountains)
    var CE = window.DesksCeiling, ceilHtml = "", cl = null;
    if (!CE) ceilHtml = '<p class="muted">Ceiling panels didn\'t load.</p>';
    else { try { cl = await (api.demo ? CE.mock : CE.live).adminList(); } catch (e) { ceilHtml = '<p class="muted">' + esc(e.message) + "</p>"; }
      if (cl) ceilHtml = (cl.length ? cl.map(function (c) {
        return '<div class="pin-row"><span class="thumb" style="background-image:url(&quot;' + esc(c.src || "") + '&quot;)"></span><div><b>' + esc((by[c.investor] && by[c.investor].name) || c.name || "Investor") + "</b> " +
          (c.status === "showing" ? "(showing)" : "(waiting)") + '<br><span class="muted">' + (c.w ? c.w + " &times; " + c.h + " px" : "") + (c.link ? " &middot; " + esc(c.link) : "") + "</span>" +
          '<div class="row">' + (c.status === "showing" ? "" : '<button type="button" class="small" data-cshow="' + esc(c.id) + '">Show it</button>') + '<button type="button" class="warn small" data-cdown="' + esc(c.id) + '">Take down and delete</button></div></div></div>';
      }).join("") : '<p class="muted">Nothing waiting.</p>') + '<p class="muted">Up to ' + CE.MAX_SHOWN + " shown panels take turns on the ceilings over the fountains.</p>"; }
    var name = function (id) { return (by[id] && by[id].name) || (g && g.artists[id] && g.artists[id].display_name) || "Someone"; };
    var scr = function (x) { if (!x) return "Nothing"; var a = []; if (x.podcast) a.push("Podcast: " + esc(x.podcast)); if (x.website) a.push("Website: " + esc(x.website)); (x.links || []).forEach(function (l) { a.push(esc(l.label || "Link") + ": " + esc(l.url)); }); return a.join("<br>") || "Nothing"; };
    h += '<div class="card"><h2>Waiting for you (Show it)</h2>' +
      "<h3>Gallery pieces</h3>" + (!g ? '<p class="muted">The art gallery isn\'t set up on Desks yet.</p>' : waiting.length ? waiting.map(function (p) {
        var sec = g.sections.find(function (s) { return s.id === p.section; });
        return '<div class="pin-row"><span class="thumb" style="background-image:url(&quot;' + esc(p.src || "") + '&quot;)"></span><div><b>' + esc(p.title || "Untitled") + "</b> by " + esc(name(p.artist)) + '<br><span class="muted">' + esc(GL().sectionLabel(sec)) + " &middot; " + (p.kind === "link" ? "link" : "upload") + " &middot; " + p.width + " &times; " + p.height + " px" + (p.glare ? " &middot; glass glare" : "") + "</span>" +
          '<div class="row"><button type="button" class="small" data-gshow="' + esc(p.id) + '">Show it</button><button type="button" class="warn small" data-gdown="' + esc(p.id) + '">Take down and delete</button></div></div></div>';
      }).join("") : '<p class="muted">Nothing waiting.</p>') +
      "<h3>Train promos and shop screens</h3>" + (tq.length ? tq.map(function (q) {
        return '<div class="pin-row"><div><b>' + esc(name(q.owner)) + "</b> " + (q.kind === "promo" ? "train promo" : "shop screen") + '<div class="notice" style="white-space:pre-wrap">' + (q.kind === "promo" ? esc(q.pending) : scr(q.pending)) + "</div>" +
          '<div class="row"><button type="button" class="small" data-tshow="' + esc(q.owner) + '" data-tkind="' + q.kind + '">Show it</button><button type="button" class="warn small" data-tdown="' + esc(q.owner) + '" data-tkind="' + q.kind + '">Take down and delete</button></div></div></div>';
      }).join("") : '<p class="muted">Nothing waiting.</p>') +
      "<h3>Investor ceiling panels</h3>" + ceilHtml + 
      "<h3>Pictures people put up</h3><p class=\"muted\">" + esc(api.picturesNote) + "</p></div>";
    // 4. gallery walls
    h += '<div class="card"><h2>Art gallery walls</h2>' + (!g ? '<p class="muted">The art gallery isn\'t set up on Desks yet.</p>' :
      '<p class="muted">Give each artist one or more wall sections. Only people with the Artist tile are in the list. <a href="../sponsor-wing/gallery/" target="_blank" rel="noopener">Open the gallery</a></p>' +
      GL().LEVELS.map(function (L) {
        return "<h3>" + esc(L.label) + '</h3><div class="spot-grid">' + g.sections.filter(function (s) { return s.level === L.key; }).map(function (s) {
          var shown = g.pieces.filter(function (p) { return p.section === s.id && p.status === "showing"; }).length;
          return '<label class="spot"><span>' + esc(GL().sectionLabel(s)) + (shown ? ' <span class="muted">(' + shown + " up)</span>" : "") + '</span><select data-wall="' + esc(s.id) + '"><option value="">Open wall</option>' +
            artists.map(function (p) { return '<option value="' + esc(p.user_id) + '"' + (s.artist === p.user_id ? " selected" : "") + ">" + esc(p.name) + "</option>"; }).join("") + "</select></label>";
        }).join("") + "</div>";
      }).join("") +
      "<h3>Post without approval</h3>" + (artists.length ? '<div class="chips">' + artists.map(function (p) { var a = g.artists[p.user_id]; return '<label><input type="checkbox" data-gtrust="' + esc(p.user_id) + '"' + (a && a.post_without_approval ? " checked" : "") + (a ? "" : " disabled") + ">" + esc(p.name) + "</label>"; }).join("") + '</div><p class="muted">On: their new pieces show right away. Off: they wait for your Show it. Needs a wall first.</p>' : '<p class="muted">No artists yet.</p>') +
      "<h3>Showing now</h3>" + (g.pieces.filter(function (p) { return p.status === "showing"; }).map(function (p) { return '<div class="pin-row"><span class="thumb" style="background-image:url(&quot;' + esc(p.src || "") + '&quot;)"></span><div><b>' + esc(p.title || "Untitled") + "</b> by " + esc(name(p.artist)) + '<div class="row"><button type="button" class="warn small" data-gdown="' + esc(p.id) + '">Take down and delete</button></div></div></div>'; }).join("") || '<p class="muted">Nothing up yet.</p>') +
      "<h3>Event areas</h3><p class=\"muted\">Name each themed area. Blank shows \"Event area 1\", 2 or 3.</p>" + g.events.map(function (e, i) { return '<div class="row"><label style="flex:1">Event area ' + (i + 1) + ' name<input data-ev="' + esc(e.id) + '" maxlength="60" value="' + esc(e.label || "") + '"></label><button type="button" class="ghost small" data-evsave="' + esc(e.id) + '">Save</button></div>'; }).join("")) + "</div>";
    return h;
  }
  function wireMall(root, ctx, people) {
    var api = ctx.api, redo = function () { ctx.rerender("mall"); }, err = function (e) { ctx.toast(e.message); };
    wireTiles(root, function (uid) { var w = root.querySelector('[data-person="' + uid + '"] [data-lidw]'); if (!w) return; var r = readTiles(root, uid); w.hidden = !(r.employee || r.investor); });
    root.querySelectorAll("[data-saveroles]").forEach(function (b) { b.onclick = async function () {
      var uid = b.dataset.saveroles, box = root.querySelector('[data-person="' + uid + '"]'), m = box.querySelector("[data-rmsg]"), lid = box.querySelector("[data-lid]");
      var P = (await api.people()).list.find(function (p) { return p.user_id === uid; });
      try { await api.setRoles(P, readTiles(root, uid), lid ? lid.value : null); ctx.toast("Roles saved"); redo(); } catch (e) { m.innerHTML = '<span class="err">' + ctx.esc(e.message) + "</span>"; } }; });
    root.querySelectorAll("[data-previewas]").forEach(function (b) { b.onclick = function () { api.previewAs(b.dataset.previewas); location.href = "../sponsor-wing/gallery/studio/"; }; });
    root.querySelectorAll("[data-spot]").forEach(function (s) { s.onchange = async function () { try { await api.setSpot(s.dataset.spot, s.value || null); ctx.toast("Spot saved"); } catch (e) { err(e); } redo(); }; });
    root.querySelectorAll("[data-gshow]").forEach(function (b) { b.onclick = async function () { try { await api.galleryShow(b.dataset.gshow); ctx.toast("It's on the wall"); } catch (e) { err(e); } redo(); }; });
    root.querySelectorAll("[data-gdown]").forEach(function (b) { b.onclick = async function () { if (!confirm("Take this piece down and delete it?")) return; try { await api.galleryTakeDown(b.dataset.gdown); } catch (e) { err(e); } redo(); }; });
    var CEa = window.DesksCeiling ? (api.demo ? window.DesksCeiling.mock : window.DesksCeiling.live) : null;
    root.querySelectorAll("[data-cshow]").forEach(function (b) { b.onclick = async function () { try { await CEa.adminShow(b.dataset.cshow); ctx.toast("It's on the ceiling"); } catch (e) { err(e); } redo(); }; });
    root.querySelectorAll("[data-cdown]").forEach(function (b) { b.onclick = async function () { if (!confirm("Take this panel down and delete it?")) return; try { await CEa.adminTakeDown(b.dataset.cdown); } catch (e) { err(e); } redo(); }; });
    root.querySelectorAll("[data-tshow]").forEach(function (b) { b.onclick = async function () { try { await api.showTrain(b.dataset.tshow, b.dataset.tkind); } catch (e) { err(e); } redo(); }; });
    root.querySelectorAll("[data-tdown]").forEach(function (b) { b.onclick = async function () { if (!confirm("Take this down and delete it?")) return; try { await api.takeDownTrain(b.dataset.tdown, b.dataset.tkind); } catch (e) { err(e); } redo(); }; });
    root.querySelectorAll("[data-wall]").forEach(function (s) { s.onchange = async function () { try { await api.galleryAssign(s.dataset.wall, s.value || null); ctx.toast("Wall saved"); } catch (e) { err(e); } redo(); }; });
    root.querySelectorAll("[data-gtrust]").forEach(function (c) { c.onchange = async function () { try { await api.galleryTrust(c.dataset.gtrust, c.checked); ctx.toast("Saved"); } catch (e) { err(e); } redo(); }; });
    root.querySelectorAll("[data-evsave]").forEach(function (b) { b.onclick = async function () { try { await api.galleryEvent(b.dataset.evsave, root.querySelector('[data-ev="' + b.dataset.evsave + '"]').value); ctx.toast("Saved"); } catch (e) { err(e); } redo(); }; });
  }
  window.DesksAdminRoles = { TILES: TILES, liveApi: liveApi, demoApi: demoApi, addHtml: addHtml, wireAdd: wireAdd, mallHtml: mallHtml, wireMall: wireMall, spotLabel: spotLabel };
})();
