/* Desks mall: investor ceiling panels (Eclectic Transformation). LOCAL BUILD (Bryan's go: t1165u, Nov 30 2026).
   Over every fountain in the mall there is a ceiling panel. It rotates up to 3 investors' pictures, once Bryan shows them.
   Nothing shown = plain ceilings (the panels aren't drawn at all).
   Mock mode (local preview): everything stays in this browser (localStorage "desksCeiling.mock.v1").
   Live mode: ON. 20261130210000_desks_investor_ceilings.sql was applied on eclectic-desks (Nov 30 2026, Bryan's yes 10:13 PM ET).
   Nothing shown = plain ceilings.
   Uses the size check in gallery-store.js (load that first). No investors, ads or copy are made up here. */
(function () {
  "use strict";
  var CEILING_LIVE = true; /* ceiling SQL applied on eclectic-desks, Bryan's yes (Nov 30 2026, 10:13 PM ET) */
  var KEY = "desksCeiling.mock.v1", AS_KEY = "desksCeiling.mock.as", BUCKET = "mall-ceiling", MAX_SHOWN = 3;
  function A() { return window.DesksAccess || null; }
  function G() { return window.DesksGallery || null; }
  function cfgLive() { var a = A(); return !!(a && a.config && a.config.MODE === "live"); }
  function cleanUrl(u) { u = String(u || "").trim(); return /^https:\/\/\S+$/i.test(u) ? u : null; }
  function notSetUp() { return new Error("Ceiling panels aren't set up on Desks yet. Nothing was changed."); }
  function sizeOf(src) { return new Promise(function (ok, bad) { var im = new Image(); im.onload = function () { ok(im); }; im.onerror = function () { bad(new Error("That picture didn't open.")); }; im.src = src; }); }
  async function shrink(file, max, q) { var url = URL.createObjectURL(file); try { var im = await sizeOf(url), k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), cv = document.createElement("canvas");
    cv.width = Math.round(im.naturalWidth * k); cv.height = Math.round(im.naturalHeight * k); cv.getContext("2d").drawImage(im, 0, 0, cv.width, cv.height); return cv; } finally { setTimeout(function () { URL.revokeObjectURL(url); }, 4000); } }
  async function check(o) { var g = G(); if (!g) throw new Error("The size check didn't load.");
    if (o.kind === "link") return await g.checkLink(o.url); var s = await g.checkFile(o.file); return { w: s.w, h: s.h }; }

  /* ---------- mock (local preview) ---------- */
  function db() { try { var x = JSON.parse(localStorage.getItem(KEY)); if (x && x.panels) return x; } catch (e) {} return { panels: [] }; }
  function put(x) { try { localStorage.setItem(KEY, JSON.stringify(x)); } catch (e) { throw new Error("This browser is out of room for pictures. Remove one and try again."); } }
  function mockMe() { try { return localStorage.getItem(AS_KEY) || null; } catch (e) { return null; } }
  var mock = {
    showing: async function () { return db().panels.filter(function (p) { return p.status === "showing"; }).slice(0, MAX_SHOWN).map(function (p) { return { id: p.id, src: p.data || p.url, link: p.link || null }; }); },
    amInvestor: async function (me) { return !!mockMe() || !!(me && me.role === "admin"); },
    mine: async function () { var id = mockMe() || "me"; return db().panels.find(function (p) { return p.investor === id; }) || null; },
    save: async function (o) {
      var id = mockMe() || "me", sz = await check(o), x = db(), p = x.panels.find(function (z) { return z.investor === id; });
      if (!p) { p = { id: "c-" + Math.random().toString(36).slice(2, 9), investor: id, name: id }; x.panels.push(p); }
      p.kind = o.kind; p.width = sz.w; p.height = sz.h; p.link = cleanUrl(o.link); p.status = "waiting";
      if (o.kind === "link") { p.url = sz.url; delete p.data; } else { p.data = (await shrink(o.file, 1600, 0.85)).toDataURL("image/jpeg", 0.85); delete p.url; }
      put(x); return "waiting";
    },
    remove: async function () { var id = mockMe() || "me", x = db(); x.panels = x.panels.filter(function (p) { return p.investor !== id; }); put(x); },
    adminList: async function () { return db().panels.map(function (p) { return { id: p.id, name: p.name || "Investor", status: p.status, src: p.data || p.url, link: p.link || null, w: p.width, h: p.height }; }); },
    adminShow: async function (id) { var x = db(); x.panels.forEach(function (p) { if (p.id === id) p.status = "showing"; }); put(x); },
    adminTakeDown: async function (id) { var x = db(); x.panels = x.panels.filter(function (p) { return p.id !== id; }); put(x); }
  };

  /* ---------- live (Supabase; only when CEILING_LIVE) ---------- */
  function cl() { var a = A(); return a && a.client ? a.client() : Promise.reject(new Error("Not connected to Desks.")); }
  async function q(p) { var r = await p; if (r.error) throw new Error(r.error.message); return r.data; }
  async function signed(c, paths) { paths = paths.filter(Boolean); if (!paths.length) return {}; var r = await c.storage.from(BUCKET).createSignedUrls(paths, 900), m = {}; (r.data || []).forEach(function (d) { m[d.path] = d.signedUrl; }); return m; }
  var live = {
    showing: async function () { if (!CEILING_LIVE) return [];
      var c = await cl(), rows = (await q(c.rpc("mall_ceiling_showing"))) || [], u = await signed(c, rows.map(function (p) { return p.image_path; }));
      return rows.slice(0, MAX_SHOWN).map(function (p) { return { id: p.id, src: p.kind === "upload" ? u[p.image_path] : p.url, link: p.link || null }; }).filter(function (p) { return p.src; }); },
    amInvestor: async function (me) { if (!CEILING_LIVE || !me || !me.user_id) return false; var c = await cl(), r = await q(c.from("desk_roles").select("investor").eq("user_id", me.user_id).maybeSingle()); return !!(r && r.investor); },
    mine: async function () { if (!CEILING_LIVE) throw notSetUp(); var c = await cl(), p = await q(c.rpc("ceiling_my_panel")); if (p && p.image_path) { var u = await signed(c, [p.image_path]); p.data = u[p.image_path]; } return p; },
    save: async function (o) { if (!CEILING_LIVE) throw notSetUp();
      var c = await cl(), sz = await check(o), path = null, url = null, me = await A().ready;
      if (o.kind === "link") url = sz.url;
      else { var cv = await shrink(o.file, 2400, 0.9), blob = await new Promise(function (ok) { cv.toBlob(ok, "image/jpeg", 0.9); });
        path = me.user_id + "/" + Date.now().toString(36) + ".jpg"; var up = await c.storage.from(BUCKET).upload(path, blob, { contentType: "image/jpeg", upsert: false }); if (up.error) throw new Error(up.error.message); }
      var old = await q(c.rpc("ceiling_save_panel", { p_kind: o.kind, p_url: url, p_path: path, p_w: sz.w, p_h: sz.h, p_link: cleanUrl(o.link) || "" }));
      if (old) await c.storage.from(BUCKET).remove([old]); return "waiting"; },
    remove: async function () { if (!CEILING_LIVE) throw notSetUp(); var c = await cl(), path = await q(c.rpc("ceiling_remove_panel")); if (path) await c.storage.from(BUCKET).remove([path]); },
    adminList: async function () { if (!CEILING_LIVE) throw notSetUp(); var c = await cl(), rows = await q(c.rpc("admin_ceiling_list")), u = await signed(c, rows.map(function (p) { return p.image_path; }));
      return rows.map(function (p) { return { id: p.id, name: p.name, status: p.status, src: p.kind === "upload" ? u[p.image_path] : p.url, link: p.link || null, w: p.width, h: p.height, investorOn: p.investor_on }; }); },
    adminShow: async function (id) { if (!CEILING_LIVE) throw notSetUp(); var c = await cl(); await q(c.rpc("admin_ceiling_show", { p_id: id })); },
    adminTakeDown: async function (id) { if (!CEILING_LIVE) throw notSetUp(); var c = await cl(), path = await q(c.rpc("admin_ceiling_take_down", { p_id: id })); if (path) await c.storage.from(BUCKET).remove([path]); }
  };

  window.DesksCeiling = { api: cfgLive() ? live : mock, live: live, mock: mock, liveReady: CEILING_LIVE, isLocal: !cfgLive(), MAX_SHOWN: MAX_SHOWN, cleanUrl: cleanUrl };
})();
