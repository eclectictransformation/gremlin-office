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
  function seed() { return { spots: spotsSeed(), settings: { hold_office_uploads: false, hold_shop_uploads: false }, uploads: [], offices: {}, shops: {} }; }
  function db() { try { var x = JSON.parse(localStorage.getItem(KEY)); if (x && x.spots) return x; } catch (e) {} return seed(); }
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
    reset: function () { localStorage.removeItem(KEY); }
  };

  /* Live: deliberately inert until the SQL exists (MALL_LIVE stays false). Empty spots, checks off, no uploads. */
  var notYet = function () { return Promise.reject(new Error("The mall isn't set up on Desks yet.")); };
  var inert = {
    spots: async function () { return spotsSeed(); }, adminSetSpot: notYet, settings: async function () { return { hold_office_uploads: false, hold_shop_uploads: false }; },
    adminSetHold: notYet, upload: notYet, uploadsFor: async function () { return []; }, upload1: async function () { return null; }, adminUploads: async function () { return []; },
    adminShowUpload: notYet, removeUpload: notYet, office: async function () { return { desk: "office-desk", deskPos: { x: 0, z: 0.4 }, hangings: [] }; },
    saveOffice: notYet, shop: async function () { return { banner: { text: "", upload: null }, items: [], look_request: "" }; }, saveShop: notYet, adminShops: async function () { return {}; }
  };

  window.DesksMall = {
    api: live() ? inert : mock, /* MALL_LIVE: a live adapter gets written only after the SQL is applied */
    liveReady: MALL_LIVE,
    isLocal: !live(), CIRCLES: CIRCLES, DESK_TYPES: DESK_TYPES, MAX_HANGINGS: MAX_HANGINGS, MAX_SHOP_ITEMS: MAX_SHOP_ITEMS,
    isAdmin: isAdmin, isEmployee: isEmployee, officeAccess: officeAccess, isSponsor: isSponsor, walkTarget: walkTarget,
    spotLabel: function (s) { var c = CIRCLES.find(function (z) { return z.key === s.circle; }); return "Spot " + (c ? c.first + s.n - 1 : s.n); }
  };
})();
