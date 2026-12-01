/* Desks mall art gallery store (Eclectic Transformation). LOCAL BUILD (Bryan's go: t1154u, Nov 30 2026).
   Mock mode (local preview): everything stays in this browser (localStorage "desksGallery.mock.v1").
   Live mode: NOT set up. It needs db-not-applied/20261130200000_desks_roles_gallery.sql (NOT APPLIED) and
   GALLERY_LIVE = true. Until then live visitors see the empty gallery (every wall open) and nothing is written.
   No artists, art, bios or links are made up here: the gallery starts empty. */
(function () {
  "use strict";
  var GALLERY_LIVE = true; /* roles/gallery SQL applied on eclectic-desks Nov 30 2026 after Bryan's yes */
  var KEY = "desksGallery.mock.v1", AS_KEY = "desksGallery.mock.as", BUCKET = "mall-gallery";
  var MIN_SIDE = 600, MAX_MB = 10, PER_WALL = 6, MAX_LINKS = 8, BIO_MAX = 600;
  var LEVELS = [{ key: "ground", label: "Ground floor", n: 8, prefix: "g" }, { key: "loft", label: "Loft", n: 8, prefix: "l" }, { key: "centerpiece", label: "Centerpiece wall", n: 1, prefix: "c" }];
  function A() { return window.DesksAccess || null; }
  function cfgLive() { var a = A(); return !!(a && a.config && a.config.MODE === "live"); }
  function sectionsSeed() { var out = []; LEVELS.forEach(function (L) { for (var i = 1; i <= L.n; i++) out.push({ id: L.prefix + "-" + i, level: L.key, n: i, artist: null }); }); return out; }
  function seed() { return { sections: sectionsSeed(), events: [{ id: "e-1", label: null }, { id: "e-2", label: null }, { id: "e-3", label: null }], artists: {}, pieces: [] }; }
  function db() { try { var x = JSON.parse(localStorage.getItem(KEY)); if (x && x.sections) return x; } catch (e) {} return seed(); }
  function put(x) { try { localStorage.setItem(KEY, JSON.stringify(x)); } catch (e) { throw new Error("This browser is out of room for pictures. Remove one and try again."); } }
  function uid() { return "p-" + Math.random().toString(36).slice(2, 10); }
  function sectionLabel(s) { if (!s) return ""; var L = LEVELS.find(function (z) { return z.key === s.level; }); return s.level === "centerpiece" ? "Centerpiece wall" : (L ? L.label : s.level) + " wall " + s.n; }
  function cleanUrl(u) { u = String(u || "").trim(); return /^https:\/\/\S+$/i.test(u) ? u : null; }
  function cleanLinks(list) {
    return (list || []).map(function (l) { return { label: String(l.label || "").trim().slice(0, 40), url: cleanUrl(l.url) }; }).filter(function (l) { return l.url; }).slice(0, MAX_LINKS);
  }

  /* ---------- size check: read the real pixel size (upload or link) ---------- */
  function sizeOf(src) {
    return new Promise(function (ok, bad) {
      var im = new Image(); im.decoding = "async"; im.referrerPolicy = "no-referrer";
      im.onload = function () { ok({ w: im.naturalWidth, h: im.naturalHeight, img: im }); };
      im.onerror = function () { bad(new Error("That link didn't open as a picture. Use a direct link to a JPEG, PNG or WebP image.")); };
      im.src = src;
    });
  }
  function checkSize(w, h) {
    if (Math.min(w, h) < MIN_SIDE) throw new Error("That picture is too small: " + w + " \u00d7 " + h + " px. The short side needs at least " + MIN_SIDE + " px so it stays sharp full screen.");
  }
  async function checkFile(file) {
    if (!file || !/^image\/(png|jpeg|webp)$/.test(file.type)) throw new Error("Pick a JPEG, PNG or WebP picture.");
    if (file.size > MAX_MB * 1048576) throw new Error("That picture is over " + MAX_MB + " MB.");
    var url = URL.createObjectURL(file);
    try { var s = await sizeOf(url); checkSize(s.w, s.h); return s; } finally { setTimeout(function () { URL.revokeObjectURL(url); }, 4000); }
  }
  async function checkLink(u) { var c = cleanUrl(u); if (!c) throw new Error("Links must start with https://"); var s = await sizeOf(c); checkSize(s.w, s.h); return { w: s.w, h: s.h, url: c }; }
  /* re-encode through a canvas: strips location data and caps the long side (mock keeps it small for localStorage) */
  function reencode(img, max, q) {
    var k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)), cv = document.createElement("canvas");
    cv.width = Math.round(img.naturalWidth * k); cv.height = Math.round(img.naturalHeight * k);
    cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
    return { cv: cv, w: cv.width, h: cv.height, q: q };
  }
  async function fileImage(file) { var url = URL.createObjectURL(file); try { return (await sizeOf(url)).img; } finally { setTimeout(function () { URL.revokeObjectURL(url); }, 4000); } }

  /* ---------- mock (local preview) ---------- */
  function mockMe() { try { return localStorage.getItem(AS_KEY) || null; } catch (e) { return null; } }
  function pub(x, a) { return { id: a.user_id, name: a.display_name, bio: a.bio || "", website: a.website || null, socials: a.socials || [], avatar: a.avatar || null,
    count: x.pieces.filter(function (p) { return p.artist === a.user_id && p.status === "showing"; }).length }; }
  function liveArtistIds(x) { return Object.keys(x.artists).filter(function (k) { return x.artists[k].role !== false; }); }
  var mock = {
    showing: async function () {
      var x = db(), ids = liveArtistIds(x), shown = x.pieces.filter(function (p) { return p.status === "showing" && ids.indexOf(p.artist) > -1; });
      return { sections: x.sections.map(function (s) { return { id: s.id, level: s.level, n: s.n, artist: ids.indexOf(s.artist) > -1 ? s.artist : null }; }), events: x.events,
        artists: ids.filter(function (k) { return x.sections.some(function (s) { return s.artist === k; }) || shown.some(function (p) { return p.artist === k; }); }).map(function (k) { return pub(x, x.artists[k]); }),
        pieces: shown.map(function (p) { return { id: p.id, artist: p.artist, section: p.section, title: p.title, kind: p.kind, src: p.kind === "link" ? p.url : p.data, width: p.width, height: p.height, glare: !!p.glare }; }) };
    },
    me: async function () { var id = mockMe(), x = db(); return id && x.artists[id] && x.artists[id].role !== false ? { id: id, name: x.artists[id].display_name } : null; },
    studio: async function () {
      var id = mockMe(), x = db(), a = id && x.artists[id]; if (!a || a.role === false) throw new Error("This page is for artists.");
      return { artist: { name: a.display_name, bio: a.bio || "", website: a.website || "", socials: a.socials || [], avatar: a.avatar || null, post_without_approval: !!a.post_without_approval },
        walls: x.sections.filter(function (s) { return s.artist === id; }),
        pieces: x.pieces.filter(function (p) { return p.artist === id; }).map(function (p) { return Object.assign({}, p, { src: p.kind === "link" ? p.url : p.data }); }) };
    },
    saveProfile: async function (o) {
      var id = mockMe(), x = db(), a = id && x.artists[id]; if (!a) throw new Error("This page is for artists.");
      if (o.website && !cleanUrl(o.website)) throw new Error("The website must start with https://");
      a.display_name = String(o.name || a.display_name).trim().slice(0, 60) || a.display_name; a.bio = String(o.bio || "").slice(0, BIO_MAX);
      a.website = cleanUrl(o.website); a.socials = cleanLinks(o.socials);
      if (o.avatarFile) { var im = await fileImage(o.avatarFile), r = reencode(im, 320, 0.85); a.avatar = r.cv.toDataURL("image/jpeg", 0.85); }
      if (o.removeAvatar) a.avatar = null;
      put(x);
    },
    addPiece: async function (o) {
      var id = mockMe(), x = db(), a = id && x.artists[id]; if (!a) throw new Error("This page is for artists.");
      var s = x.sections.find(function (z) { return z.id === o.section && z.artist === id; }); if (!s) throw new Error("That wall is not yours.");
      if (x.pieces.filter(function (p) { return p.section === s.id; }).length >= PER_WALL) throw new Error("That wall is full (" + PER_WALL + " pieces).");
      var p = { id: uid(), artist: id, section: s.id, title: String(o.title || "").trim().slice(0, 80), kind: o.kind, glare: !!o.glare, status: a.post_without_approval ? "showing" : "waiting", created_at: new Date().toISOString() };
      if (o.kind === "link") { var c = await checkLink(o.url); p.url = c.url; p.width = c.w; p.height = c.h; }
      else { var sz = await checkFile(o.file), r = reencode(sz.img, 1400, 0.82); p.data = r.cv.toDataURL("image/jpeg", 0.82); p.width = sz.w; p.height = sz.h; }
      x.pieces.push(p); put(x); return p.status;
    },
    setGlare: async function (pid, on) { var x = db(), p = x.pieces.find(function (z) { return z.id === pid; }); if (p) { p.glare = !!on; put(x); } },
    removePiece: async function (pid) { var x = db(); x.pieces = x.pieces.filter(function (z) { return z.id !== pid; }); put(x); },
    /* admin */
    adminAll: async function () { var x = db(); return { sections: x.sections, events: x.events, artists: x.artists, pieces: x.pieces.map(function (p) { return Object.assign({}, p, { src: p.kind === "link" ? p.url : p.data }); }) }; },
    adminAssign: async function (sec, artist) { var x = db(), s = x.sections.find(function (z) { return z.id === sec; }); if (!s) throw new Error("no such wall");
      if (artist && !x.artists[artist]) throw new Error("Turn on the Artist tile for them first."); s.artist = artist || null; put(x); },
    adminShow: async function (pid) { var x = db(), p = x.pieces.find(function (z) { return z.id === pid; }); if (p) { p.status = "showing"; put(x); } },
    adminTakeDown: async function (pid) { return mock.removePiece(pid); },
    adminTrust: async function (artist, on) { var x = db(); if (!x.artists[artist]) throw new Error("Give them a wall first."); x.artists[artist].post_without_approval = !!on; put(x); },
    adminEventLabel: async function (eid, label) { var x = db(), e = x.events.find(function (z) { return z.id === eid; }); if (e) { e.label = String(label || "").trim().slice(0, 60) || null; put(x); } },
    /* local preview only: the admin demo's Artist tile mirrors into here */
    mockSetArtistRole: function (id, name, on) { var x = db(); if (on) { x.artists[id] = Object.assign({ user_id: id, display_name: name, bio: "", website: null, socials: [], avatar: null, post_without_approval: false }, x.artists[id] || {}, { role: true }); }
      else if (x.artists[id]) { x.artists[id].role = false; x.sections.forEach(function (s) { if (s.artist === id) s.artist = null; }); } put(x); },
    mockForget: function (id) { var x = db(); delete x.artists[id]; x.pieces = x.pieces.filter(function (p) { return p.artist !== id; }); x.sections.forEach(function (s) { if (s.artist === id) s.artist = null; }); put(x); },
    mockPreviewAs: function (id) { try { id ? localStorage.setItem(AS_KEY, id) : localStorage.removeItem(AS_KEY); } catch (e) {} },
    mockReset: function () { try { localStorage.removeItem(KEY); localStorage.removeItem(AS_KEY); } catch (e) {} }
  };

  /* ---------- live (only when GALLERY_LIVE is true; the SQL is NOT applied yet) ---------- */
  function cl() { var a = A(); return a && a.client ? a.client() : Promise.reject(new Error("Not connected to Desks.")); }
  async function q(p) { var r = await p; if (r.error) throw new Error(r.error.message); return r.data; }
  async function signed(c, paths) { paths = paths.filter(Boolean); if (!paths.length) return {}; var r = await c.storage.from(BUCKET).createSignedUrls(paths, 900), m = {}; (r.data || []).forEach(function (d) { m[d.path] = d.signedUrl; }); return m; }
  var live = {
    showing: async function () {
      if (!GALLERY_LIVE) return { sections: sectionsSeed(), events: seed().events, artists: [], pieces: [], notSetUp: true };
      var c = await cl(), g = await q(c.rpc("gallery_showing")), u = await signed(c, g.pieces.map(function (p) { return p.image_path; }).concat(g.artists.map(function (a) { return a.avatar_path; })));
      return { sections: g.sections, events: g.events,
        artists: g.artists.map(function (a) { return { id: a.id, name: a.name, bio: a.bio, website: a.website, socials: a.socials || [], avatar: a.avatar_path ? u[a.avatar_path] : null, count: a.count }; }),
        pieces: g.pieces.map(function (p) { return { id: p.id, artist: p.artist, section: p.section, title: p.title, kind: p.kind, src: p.kind === "link" ? p.url : u[p.image_path], width: p.width, height: p.height, glare: p.glare }; }) };
    },
    me: async function () { if (!GALLERY_LIVE) return null; var c = await cl(), ok = await q(c.rpc("gallery_is_artist")); if (!ok) return null; var m = await A().ready; return { id: m.user_id, name: m.display_name }; },
    studio: async function () {
      if (!GALLERY_LIVE) throw new Error("The gallery isn't set up on Desks yet.");
      var c = await cl(), s = await q(c.rpc("gallery_my_studio")), a = s.artist || {}, u = await signed(c, s.pieces.map(function (p) { return p.image_path; }).concat([a.avatar_path]));
      return { artist: { name: a.display_name, bio: a.bio || "", website: a.website || "", socials: a.socials || [], avatar: a.avatar_path ? u[a.avatar_path] : null, avatar_path: a.avatar_path || null, post_without_approval: !!a.post_without_approval },
        walls: s.walls, pieces: s.pieces.map(function (p) { return Object.assign({}, p, { src: p.kind === "link" ? p.url : u[p.image_path] }); }) };
    },
    saveProfile: async function (o) {
      var c = await cl(), me = await A().ready, path = o.keepAvatarPath || null;
      if (o.removeAvatar) path = null;
      if (o.avatarFile) { var im = await fileImage(o.avatarFile), r = reencode(im, 320, 0.85), blob = await new Promise(function (ok) { r.cv.toBlob(ok, "image/jpeg", 0.85); });
        path = me.user_id + "/avatar-" + Date.now() + ".jpg"; await q(c.storage.from(BUCKET).upload(path, blob, { contentType: "image/jpeg" })); }
      await q(c.rpc("gallery_save_profile", { p_name: o.name, p_bio: o.bio, p_website: o.website || null, p_socials: cleanLinks(o.socials), p_avatar_path: path }));
    },
    addPiece: async function (o) {
      var c = await cl(), me = await A().ready, w, h, url = null, path = null;
      if (o.kind === "link") { var k = await checkLink(o.url); w = k.w; h = k.h; url = k.url; }
      else { var sz = await checkFile(o.file), r = reencode(sz.img, 2400, 0.9), blob = await new Promise(function (ok) { r.cv.toBlob(ok, "image/jpeg", 0.9); });
        w = r.w; h = r.h; path = me.user_id + "/" + (crypto.randomUUID ? crypto.randomUUID() : uid()) + ".jpg"; await q(c.storage.from(BUCKET).upload(path, blob, { contentType: "image/jpeg" })); }
      try { return await q(c.rpc("gallery_add_piece", { p_section: o.section, p_title: o.title || "", p_kind: o.kind, p_url: url, p_path: path, p_w: w, p_h: h, p_glare: !!o.glare })); }
      catch (e) { if (path) await c.storage.from(BUCKET).remove([path]); throw e; }
    },
    setGlare: async function (pid, on) { var c = await cl(); await q(c.rpc("gallery_set_glare", { p_piece: pid, p_on: !!on })); },
    removePiece: async function (pid) { var c = await cl(), path = await q(c.rpc("gallery_remove_piece", { p_piece: pid })); if (path) await c.storage.from(BUCKET).remove([path]); },
    adminAll: async function (c) {
      c = c || await cl();
      var s = await q(c.from("gallery_sections").select("*").order("id")), e = await q(c.from("gallery_event_areas").select("*").order("id")),
        a = await q(c.from("gallery_artists").select("*")), p = await q(c.from("gallery_pieces").select("*").order("created_at")), u = await signed(c, p.map(function (z) { return z.image_path; })), am = {};
      a.forEach(function (z) { am[z.user_id] = z; });
      return { sections: s, events: e, artists: am, pieces: p.map(function (z) { return Object.assign({}, z, { src: z.kind === "link" ? z.url : u[z.image_path] }); }) };
    },
    adminAssign: async function (sec, artist, c) { c = c || await cl(); await q(c.rpc("admin_gallery_assign", { p_section: sec, p_artist: artist || null })); },
    adminShow: async function (pid, c) { c = c || await cl(); await q(c.rpc("admin_gallery_show", { p_piece: pid })); },
    adminTakeDown: async function (pid, c) { c = c || await cl(); var path = await q(c.rpc("gallery_remove_piece", { p_piece: pid })); if (path) await c.storage.from(BUCKET).remove([path]); },
    adminTrust: async function (artist, on, c) { c = c || await cl(); await q(c.rpc("admin_gallery_set_post_without_approval", { p_artist: artist, p_on: !!on })); },
    adminEventLabel: async function (eid, label, c) { c = c || await cl(); await q(c.rpc("admin_gallery_event_label", { p_id: eid, p_label: label || "" })); }
  };

  window.DesksGallery = {
    api: cfgLive() ? live : mock, live: live, mock: mock, liveReady: GALLERY_LIVE, isLocal: !cfgLive(),
    LEVELS: LEVELS, MIN_SIDE: MIN_SIDE, MAX_MB: MAX_MB, PER_WALL: PER_WALL, MAX_LINKS: MAX_LINKS, BIO_MAX: BIO_MAX,
    sectionLabel: sectionLabel, cleanUrl: cleanUrl, checkFile: checkFile, checkLink: checkLink
  };
})();
