/* Desks mall store (Eclectic Transformation). LOCAL BUILD.
   Mock mode (local preview): everything stays in this browser (localStorage "desksMall.mock.v1").
   Live mode: NOT set up. It needs db-not-applied/20261130000000_desks_mall.sql (NOT APPLIED) and a private
   uploads bucket. Until then live calls return empty defaults, so nothing on live changes by accident.
   Loads after access/access.js. */
(function () {
  "use strict";
  var MALL_LIVE = false; /* stays false until the mall SQL is applied on eclectic-desks and Bryan yeses it */
  var KEY = "desksMall.mock.v1", MAX_HANGINGS = 5, MAX_SHOP_ITEMS = 5;
  /* Bryan (Nov 30 2026): the three circles are no longer Contractors / Retail / Food. 30 mixed spots, numbered 1-30.
     The keys stay only because spot ids (e.g. "retail-5") are stored data. */
  var CIRCLES = [
    { key: "contractors", label: "Spots 1\u201310", first: 1 },
    { key: "retail", label: "Spots 11\u201320", first: 11 },
    { key: "food", label: "Spots 21\u201330", first: 21 }
  ];
  /* Desk types: ONLY desks already drawn in the employee office code (desks-preview-q7m4). Nothing new is drawn. */
  var DESK_TYPES = [
    { key: "office-desk", label: "Office desk", from: "desks-preview-q7m4/office3d.js furnishRoom() cubicle desk" },
    { key: "annex-desk", label: "Annex desk", from: "desks-preview-q7m4/annex.js furnish() type \"desk\"" },
    { key: "annex-table", label: "Annex table", from: "desks-preview-q7m4/annex.js furnish() type \"table\"" }
  ];
  function A() { return window.DesksAccess || null; }
  function live() { var a = A(); return !!(a && a.config && a.config.MODE === "live"); }
  function spotsSeed() {
    var out = [];
    CIRCLES.forEach(function (c) { for (var i = 1; i <= 10; i++) out.push({ id: c.key + "-" + i, circle: c.key, n: i, owner: null }); });
    return out;
  }
  function seed() { return { spots: spotsSeed(), settings: { hold_office_uploads: false, hold_shop_uploads: false }, uploads: [], offices: {}, shops: {}, promos: {}, screens: {}, trusted: {} }; }
  function db() { try { var x = JSON.parse(localStorage.getItem(KEY)); if (x && x.spots) { x.promos = x.promos || {}; x.screens = x.screens || {}; x.trusted = x.trusted || {}; return x; } } catch (e) {} return seed(); }
  function put(x) { try { localStorage.setItem(KEY, JSON.stringify(x)); } catch (e) { throw new Error("This browser is out of room for pictures. Remove one and try again."); } }
  function uid() { return "m-" + Math.random().toString(36).slice(2, 10); }

  /* ---------- who is what ---------- */
  function isAdmin(me) { return !!me && me.role === "admin"; }
  function isEmployee(me) { return !!me && me.role === "member" && me.account === "employee"; }
  function officeAccess(me) {
    if (!me) return false;
    if (isAdmin(me) || isEmployee(me)) return true;
    if (me.role === "staff") return true;                              /* existing Office login */
    return (me.areas || []).indexOf("office") > -1 && me.role !== "guest"; /* existing Office area */
  }
  function isSponsor(me) {
    if (!me || me.role !== "member") return isAdmin(me);
    return me.account === "sponsor" || (me.account === "employee" && !!me.also_sponsor) || !!(me.cats && me.cats.sponsor);
  }
  function walkTarget(me) {
    var a = A(), office = (a && a.config && a.config.OFFICE_PATH) || "desks-preview-q7m4/";
    if (officeAccess(me)) return office;   /* employee / investor / Bryan: their desk office (Clock in), not the painted World office */
    if (isSponsor(me)) return "sponsor-wing/";
    return null;
  }

  /* ---------- pictures: shrink in the browser, keep only a small JPEG ---------- */
  function shrink(file, max) {
    max = max || 1024;
    return new Promise(function (ok, bad) {
      if (!file || !/^image\/(png|jpeg|webp|gif)$/.test(file.type)) return bad(new Error("Pick a PNG, JPEG, WebP, or GIF picture."));
      if (file.size > 15 * 1048576) return bad(new Error("That picture is too big (over 15 MB)."));
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        var s = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(img.width * s)); c.height = Math.max(1, Math.round(img.height * s));
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
        ok({ data: c.toDataURL("image/jpeg", 0.82), w: c.width, h: c.height });
      };
      img.onerror = function () { URL.revokeObjectURL(url); bad(new Error("That file didn't open as a picture.")); };
      img.src = url;
    });
  }


  /* ---------- train promos + shop screens (Bryan t1105u-t1109u). Owner posts, Bryan approves, unless Bryan switched on
     "Post without approval" for that owner. What shows is only ever the approved copy; a waiting change never shows. ---------- */
  var PROMO_MAX = 140, MAX_LINKS = 5;
  function cleanUrl(u) {
    u = String(u || "").trim(); if (!u) return "";
    if (!/^https?:\/\//i.test(u)) u = "https://" + u;
    try { var x = new URL(u); if (x.protocol !== "https:" && x.protocol !== "http:") return ""; return x.href; } catch (e) { return ""; }
  }
  function cleanScreen(o) {
    o = o || {};
    var links = (o.links || []).slice(0, MAX_LINKS).map(function (l) { return { label: String((l && l.label) || "").trim().slice(0, 60), url: cleanUrl(l && l.url) }; }).filter(function (l) { return l.url; });
    return { podcast: cleanUrl(o.podcast), website: cleanUrl(o.website), links: links };
  }
  function emptyScreen(s) { return !s || (!s.podcast && !s.website && !(s.links && s.links.length)); }

  var mock = {
    spots: async function () { return db().spots; },
    adminSetSpot: async function (spotId, userId) {
      var me = await A().ready; if (!isAdmin(me)) throw new Error("Only Bryan picks who is in which spot.");
      var x = db(), s = x.spots.find(function (z) { return z.id === spotId; }); if (!s) return;
      if (userId) x.spots.forEach(function (z) { if (z.owner === userId && z.id !== spotId) z.owner = null; }); /* one spot per person for now */
      s.owner = userId || null; put(x);
    },
    settings: async function () { return db().settings; },
    adminSetHold: async function (which, on) {
      var me = await A().ready; if (!isAdmin(me)) throw new Error("Only Bryan can change this.");
      if (["hold_office_uploads", "hold_shop_uploads"].indexOf(which) < 0) return;
      var x = db(); x.settings[which] = !!on; put(x);
    },
    /* kind: "office" | "shop". Shows right away unless Bryan's check for that kind is on. */
    upload: async function (kind, file) {
      var me = await A().ready; if (!me || !me.user_id) throw new Error("Sign in first.");
      if (kind === "office" && !officeAccess(me)) throw new Error("Office pictures are for people with a desk.");
      if (kind === "shop" && !isSponsor(me)) throw new Error("Shop pictures are for sponsors.");
      var pic = await shrink(file), x = db();
      var hold = kind === "office" ? x.settings.hold_office_uploads : x.settings.hold_shop_uploads;
      var u = { id: uid(), owner: me.user_id, owner_name: me.display_name || "", kind: kind, status: isAdmin(me) || !hold ? "showing" : "waiting", data: pic.data, w: pic.w, h: pic.h, created: new Date().toISOString() };
      x.uploads.push(u); put(x); return u;
    },
    uploadsFor: async function (ownerId, viewer) {
      var x = db(), admin = isAdmin(viewer), mine = viewer && viewer.user_id === ownerId;
      return x.uploads.filter(function (u) { return u.owner === ownerId && (u.status === "showing" || admin || mine); });
    },
    upload1: async function (id) { return db().uploads.find(function (u) { return u.id === id; }) || null; },
    adminUploads: async function () { var me = await A().ready; if (!isAdmin(me)) return []; return db().uploads.slice().reverse(); },
    adminShowUpload: async function (id) { var me = await A().ready; if (!isAdmin(me)) return; var x = db(), u = x.uploads.find(function (z) { return z.id === id; }); if (u) { u.status = "showing"; put(x); } },
    /* Take down AND delete: the picture is removed from every wall and not kept anywhere in this store. */
    removeUpload: async function (id) {
      var me = await A().ready, x = db(), u = x.uploads.find(function (z) { return z.id === id; }); if (!u) return;
      if (!isAdmin(me) && u.owner !== me.user_id) throw new Error("Only Bryan or the person who put it up can take it down.");
      x.uploads = x.uploads.filter(function (z) { return z.id !== id; });
      Object.keys(x.offices).forEach(function (k) { var o = x.offices[k]; o.hangings = (o.hangings || []).filter(function (h) { return h.upload !== id; }); });
      Object.keys(x.shops).forEach(function (k) { var o = x.shops[k]; o.items = (o.items || []).filter(function (h) { return h.upload !== id; }); if (o.banner && o.banner.upload === id) o.banner.upload = null; });
      put(x);
    },
    office: async function (userId) { var o = db().offices[userId]; return o || { desk: "office-desk", deskPos: { x: 0, z: 0.4 }, hangings: [] }; },
    saveOffice: async function (o) {
      var me = await A().ready; if (!officeAccess(me)) throw new Error("This editor is for people with a desk.");
      if (DESK_TYPES.every(function (d) { return d.key !== o.desk; })) throw new Error("Pick one of the desks.");
      var hs = (o.hangings || []).slice(0, MAX_HANGINGS), x = db();
      x.offices[me.user_id] = { desk: o.desk, deskPos: o.deskPos, hangings: hs, updated: new Date().toISOString() }; put(x);
    },
    shop: async function (userId) { var o = db().shops[userId]; return o || { banner: { text: "", upload: null }, items: [], look_request: "" }; },
    saveShop: async function (o) {
      var me = await A().ready; if (!isSponsor(me)) throw new Error("This editor is for sponsors.");
      var x = db();
      x.shops[me.user_id] = { banner: { text: String((o.banner && o.banner.text) || "").slice(0, 60), upload: (o.banner && o.banner.upload) || null }, items: (o.items || []).slice(0, MAX_SHOP_ITEMS), look_request: String(o.look_request || "").slice(0, 2000), updated: new Date().toISOString() };
      put(x);
    },
    adminShops: async function () { var me = await A().ready; if (!isAdmin(me)) return {}; return db().shops; },
    /* train promo: the approved line shows on the train panel above the shopfront */
    trainPromo: async function (ownerId) { var p = db().promos[ownerId]; return p && p.text ? { text: p.text, test: !!p.test } : null; },
    myTrainPromo: async function () { var me = await A().ready; var p = me && db().promos[me.user_id]; return { text: (p && p.text) || "", pending: p && p.pending != null ? p.pending : null, trusted: !!(me && db().trusted[me.user_id]) }; },
    saveTrainPromo: async function (text) {
      var me = await A().ready; if (!isSponsor(me) || !me.user_id) throw new Error("This is for sponsors.");
      text = String(text || "").trim().slice(0, PROMO_MAX); var x = db(), p = x.promos[me.user_id] || { text: "", pending: null };
      var direct = isAdmin(me) || !!x.trusted[me.user_id];
      if (direct) { p.text = text; p.pending = null; p.test = false; } else p.pending = text;
      p.updated = new Date().toISOString(); x.promos[me.user_id] = p; put(x); return { status: direct ? "showing" : "waiting" };
    },
    /* shop screen ("Stay here and hear more"): their intro podcast episode, website and other links */
    shopScreen: async function (ownerId) { var s = db().screens[ownerId]; return s && s.live && !emptyScreen(s.live) ? s.live : null; },
    myShopScreen: async function () { var me = await A().ready; var s = me && db().screens[me.user_id]; return { live: (s && s.live) || cleanScreen({}), pending: (s && s.pending) || null, trusted: !!(me && db().trusted[me.user_id]) }; },
    saveShopScreen: async function (o) {
      var me = await A().ready; if (!isSponsor(me) || !me.user_id) throw new Error("This is for sponsors.");
      var c = cleanScreen(o), x = db(), s = x.screens[me.user_id] || { live: null, pending: null }, direct = isAdmin(me) || !!x.trusted[me.user_id];
      if (direct) { s.live = c; s.pending = null; } else s.pending = c;
      s.updated = new Date().toISOString(); x.screens[me.user_id] = s; put(x); return { status: direct ? "showing" : "waiting" };
    },
    adminTrainQueue: async function () {
      var me = await A().ready; if (!isAdmin(me)) return []; var x = db(), out = [];
      Object.keys(x.promos).forEach(function (k) { var p = x.promos[k]; if (p.pending != null || p.text) out.push({ owner: k, kind: "promo", live: p.text || "", pending: p.pending, test: !!p.test }); });
      Object.keys(x.screens).forEach(function (k) { var s = x.screens[k]; if (s.pending || (s.live && !emptyScreen(s.live))) out.push({ owner: k, kind: "screen", live: s.live, pending: s.pending }); });
      return out;
    },
    adminShowTrain: async function (ownerId, kind) {
      var me = await A().ready; if (!isAdmin(me)) throw new Error("Only Bryan can approve this."); var x = db();
      if (kind === "promo") { var p = x.promos[ownerId]; if (p && p.pending != null) { p.text = p.pending; p.pending = null; p.test = false; } }
      else { var s = x.screens[ownerId]; if (s && s.pending) { s.live = s.pending; s.pending = null; } }
      put(x);
    },
    adminTakeDownTrain: async function (ownerId, kind) {
      var me = await A().ready; if (!isAdmin(me)) throw new Error("Only Bryan can take this down."); var x = db();
      if (kind === "promo") delete x.promos[ownerId]; else delete x.screens[ownerId];
      put(x);
    },
    trusted: async function () { var me = await A().ready; if (!isAdmin(me)) return {}; return db().trusted; },
    adminSetPostWithoutApproval: async function (ownerId, on) {
      var me = await A().ready; if (!isAdmin(me)) throw new Error("Only Bryan can change this."); var x = db();
      if (on) x.trusted[ownerId] = true; else delete x.trusted[ownerId]; put(x);
    },
    /* after "Delete person": their spot goes back to an empty shuttered spot and nothing of theirs is kept here */
    adminForgetPerson: async function (ownerId) {
      var me = await A().ready; if (!isAdmin(me)) throw new Error("Only Bryan can do this."); var x = db();
      x.spots.forEach(function (z) { if (z.owner === ownerId) z.owner = null; });
      x.uploads = x.uploads.filter(function (u) { return u.owner !== ownerId; });
      delete x.offices[ownerId]; delete x.shops[ownerId]; delete x.promos[ownerId]; delete x.screens[ownerId]; delete x.trusted[ownerId];
      put(x);
    },
    reset: function () { localStorage.removeItem(KEY); }
  };

  /* Live: deliberately inert until the SQL exists (MALL_LIVE stays false). Empty spots, checks off, no uploads. */
  var notYet = function () { return Promise.reject(new Error("The mall isn't set up on Desks yet.")); };
  var inert = {
    spots: async function () { return spotsSeed(); }, adminSetSpot: notYet, settings: async function () { return { hold_office_uploads: false, hold_shop_uploads: false }; },
    adminSetHold: notYet, upload: notYet, uploadsFor: async function () { return []; }, upload1: async function () { return null; }, adminUploads: async function () { return []; },
    adminShowUpload: notYet, removeUpload: notYet, office: async function () { return { desk: "office-desk", deskPos: { x: 0, z: 0.4 }, hangings: [] }; },
    saveOffice: notYet, shop: async function () { return { banner: { text: "", upload: null }, items: [], look_request: "" }; }, saveShop: notYet, adminShops: async function () { return {}; },
    /* train promos + shop screens: nothing shows on live until the SQL in db-not-applied/ is applied (panels stay blank) */
    trainPromo: async function () { return null; }, myTrainPromo: async function () { return { text: "", pending: null, trusted: false }; }, saveTrainPromo: notYet,
    shopScreen: async function () { return null; }, myShopScreen: async function () { return { live: cleanScreen({}), pending: null, trusted: false }; }, saveShopScreen: notYet,
    adminTrainQueue: async function () { return []; }, adminShowTrain: notYet, adminTakeDownTrain: notYet, trusted: async function () { return {}; }, adminSetPostWithoutApproval: notYet,
    adminForgetPerson: async function () { /* live: the admin-person edge function empties their spot (mall_spots.owner on delete set null) */ }
  };

  /* Live train promos (Bryan t1119u): the spots, train promos, shop screens, approval and "Post without approval" use
     the eclectic-desks database (20261130150000_desks_train_promos.sql, applied Nov 30 2026). Everything else in the mall
     stays inert on live and MALL_LIVE stays false. RLS: visitors only ever get approved copy; owners see their own
     waiting change; only Bryan (admin + two-step code) approves, takes down, assigns spots or flips the switch. */
  function cl() { var a = A(); return a && a.client ? a.client() : Promise.reject(new Error("Not connected to Desks.")); }
  async function q(p) { var r = await p; if (r.error) throw new Error(r.error.message); return r.data; }
  var showingP = null;
  function showing() { if (!showingP) showingP = cl().then(function (c) { return q(c.rpc("mall_train_promos_showing")); }).then(function (rows) { var m = {}; (rows || []).forEach(function (r) { m[r.owner] = r.text; }); return m; }).catch(function () { return {}; }); return showingP; }
  async function myId() { var me = await A().ready; if (!me || !me.user_id) throw new Error("Sign in first."); return me.user_id; }
  async function amTrusted(c, id) { var r = await q(c.from("mall_post_without_approval").select("owner").eq("owner", id).maybeSingle()); return !!r; }
  var liveTrain = Object.assign({}, inert, {
    spots: async function () {
      try { var c = await cl(), rows = await q(c.from("mall_spots").select("id,owner")), by = {}; (rows || []).forEach(function (r) { by[r.id] = r.owner; });
        return spotsSeed().map(function (z) { z.owner = by[z.id] || null; return z; }); } catch (e) { return spotsSeed(); }
    },
    adminSetSpot: async function (spotId, userId) { var c = await cl(); await q(c.rpc("admin_set_mall_spot", { p_spot: spotId, p_owner: userId || null })); },
    trainPromo: async function (ownerId) { var m = await showing(); return m[ownerId] ? { text: m[ownerId], test: false } : null; },
    myTrainPromo: async function () {
      var c = await cl(), id = await myId(), r = await q(c.from("mall_train_promos").select("text,pending").eq("owner", id).maybeSingle());
      return { text: (r && r.text) || "", pending: r && r.pending != null ? r.pending : null, trusted: await amTrusted(c, id) };
    },
    saveTrainPromo: async function (text) { var c = await cl(); var st = await q(c.rpc("mall_save_train_promo", { p_text: String(text || "").trim().slice(0, PROMO_MAX) })); showingP = null; return { status: st }; },
    shopScreen: async function (ownerId) { var c = await cl(), s = await q(c.rpc("mall_shop_screen_showing", { p_owner: ownerId })); s = s ? cleanScreen(s) : null; return s && !emptyScreen(s) ? s : null; },
    myShopScreen: async function () {
      var c = await cl(), id = await myId(), r = await q(c.from("mall_shop_screens").select("live,pending").eq("owner", id).maybeSingle());
      return { live: cleanScreen((r && r.live) || {}), pending: r && r.pending ? cleanScreen(r.pending) : null, trusted: await amTrusted(c, id) };
    },
    saveShopScreen: async function (o) { var c = await cl(); return { status: await q(c.rpc("mall_save_shop_screen", { p_screen: cleanScreen(o) })) }; },
    adminTrainQueue: async function () {
      var me = await A().ready; if (!isAdmin(me)) return [];
      var c = await cl(), ps = await q(c.from("mall_train_promos").select("owner,text,pending")), ss = await q(c.from("mall_shop_screens").select("owner,live,pending")), out = [];
      (ps || []).forEach(function (p) { if (p.pending != null || p.text) out.push({ owner: p.owner, kind: "promo", live: p.text || "", pending: p.pending, test: false }); });
      (ss || []).forEach(function (s) { var lv = s.live ? cleanScreen(s.live) : null; if (s.pending || (lv && !emptyScreen(lv))) out.push({ owner: s.owner, kind: "screen", live: lv, pending: s.pending ? cleanScreen(s.pending) : null }); });
      return out;
    },
    adminShowTrain: async function (ownerId, kind) { var c = await cl(); await q(c.rpc("admin_show_train", { p_owner: ownerId, p_kind: kind })); showingP = null; },
    adminTakeDownTrain: async function (ownerId, kind) { var c = await cl(); await q(c.rpc("admin_take_down_train", { p_owner: ownerId, p_kind: kind })); showingP = null; },
    trusted: async function () { var me = await A().ready; if (!isAdmin(me)) return {}; var c = await cl(), rows = await q(c.from("mall_post_without_approval").select("owner")), m = {}; (rows || []).forEach(function (r) { m[r.owner] = true; }); return m; },
    adminSetPostWithoutApproval: async function (ownerId, on) { var c = await cl(); await q(c.rpc("admin_set_post_without_approval", { p_owner: ownerId, p_on: !!on })); }
  });

  window.DesksMall = {
    api: live() ? liveTrain : mock, /* MALL_LIVE stays false: on live only the train-promo pieces + spots read/write the database */
    trainLive: live(),
    liveReady: MALL_LIVE,
    isLocal: !live(), CIRCLES: CIRCLES, DESK_TYPES: DESK_TYPES, MAX_HANGINGS: MAX_HANGINGS, MAX_SHOP_ITEMS: MAX_SHOP_ITEMS, PROMO_MAX: PROMO_MAX, MAX_LINKS: MAX_LINKS,
    isAdmin: isAdmin, isEmployee: isEmployee, officeAccess: officeAccess, isSponsor: isSponsor, walkTarget: walkTarget,
    spotLabel: function (s) { var c = CIRCLES.find(function (z) { return z.key === s.circle; }); return "Spot " + (c ? c.first + s.n - 1 : s.n); }
  };
})();
