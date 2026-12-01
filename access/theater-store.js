/* Multiplex theater schedule (Not Everything Matters mall, Dec 1 2026, Bryan t1211u). LOCAL BUILD.
   Live: table public.mall_theater_schedule on eclectic-desks (applied Dec 1 2026). Anyone reads; only Bryan
   (public.is_admin(): admin + two-step code) adds, changes or removes rows (RLS).
   Mock (local preview): this browser's localStorage "desksMall.theater.v1".
   A row: { id, screen, title, url, starts_at, ends_at }. A showing runs from starts_at until ends_at, or if there is no
   end, until the next showing on that screen starts, or 6 hours (whichever comes first). Loads after access/access.js. */
(function () {
  "use strict";
  var KEY = "desksMall.theater.v1", OPEN_END_MS = 6 * 3600 * 1000;
  var SCREENS = [1, 2, 3].map(function (n) { return { n: n, label: "Screen " + n }; });
  function A() { return window.DesksAccess || null; }
  function live() { var a = A(); return !!(a && a.config && a.config.MODE === "live"); }
  function t(x) { return x ? new Date(x).getTime() : null; }
  function clean(r) {
    var title = String(r.title || "").trim().slice(0, 120), url = String(r.url || "").trim().slice(0, 2000), screen = Math.max(1, Math.min(12, parseInt(r.screen, 10) || 1));
    if (!title) throw new Error("Give it a title.");
    if (!/^https:\/\/\S+$/i.test(url)) throw new Error("The link has to start with https://");
    var s = t(r.starts_at); if (!s || isNaN(s)) throw new Error("Pick a start time.");
    var e = r.ends_at ? t(r.ends_at) : null; if (e != null && (isNaN(e) || e <= s)) throw new Error("The end has to be after the start.");
    return { screen: screen, title: title, url: url, starts_at: new Date(s).toISOString(), ends_at: e ? new Date(e).toISOString() : null };
  }
  /* ---- what is on a screen at time `now` ---- */
  function endOf(r, rows) {
    var s = t(r.starts_at), e = r.ends_at ? t(r.ends_at) : s + OPEN_END_MS;
    if (!r.ends_at) rows.forEach(function (q) { if (q !== r && q.screen === r.screen) { var qs = t(q.starts_at); if (qs > s && qs < e) e = qs; } });
    return e;
  }
  function nowNext(rows, screen, now) {
    now = now || Date.now(); var mine = (rows || []).filter(function (r) { return +r.screen === +screen; }).sort(function (a, b) { return t(a.starts_at) - t(b.starts_at); });
    var cur = null, next = null;
    mine.forEach(function (r) { var s = t(r.starts_at), e = endOf(r, mine); if (s <= now && now < e) cur = { row: r, start: s, end: e, offset: Math.max(0, Math.floor((now - s) / 1000)) }; else if (s > now && !next) next = { row: r, start: s, end: e }; });
    return { now: cur, next: next };
  }
  /* ---- links: YouTube / Vimeo / Twitch embeds, direct video files, anything else in a frame ---- */
  function parse(url) {
    var u; try { u = new URL(url); } catch (e) { return { kind: "bad" }; }
    if (u.protocol !== "https:") return { kind: "bad" };
    var h = u.hostname.replace(/^www\.|^m\./, ""), id = null, list = u.searchParams.get("list");
    if (h === "youtu.be") id = u.pathname.slice(1).split("/")[0];
    else if (/(^|\.)youtube(-nocookie)?\.com$/.test(h)) { var m = u.pathname.match(/^\/(?:embed|shorts|live|v)\/([\w-]{6,})/); id = m ? m[1] : u.searchParams.get("v"); }
    if (id || (list && /youtube\.com$/.test(h))) return { kind: "youtube", label: "YouTube", embed: function (off) { var q = "autoplay=1&playsinline=1&rel=0" + (off ? "&start=" + off : ""); return id ? "https://www.youtube-nocookie.com/embed/" + encodeURIComponent(id) + "?" + q + (list ? "&list=" + encodeURIComponent(list) : "") : "https://www.youtube-nocookie.com/embed/videoseries?list=" + encodeURIComponent(list) + "&" + q; } };
    var vm = h === "vimeo.com" || h === "player.vimeo.com" ? u.pathname.match(/(\d{5,})/) : null;
    if (vm) return { kind: "vimeo", label: "Vimeo", embed: function (off) { return "https://player.vimeo.com/video/" + vm[1] + "?autoplay=1&playsinline=1" + (off ? "#t=" + off + "s" : ""); } };
    if (h === "twitch.tv" && /^\/[\w]+\/?$/.test(u.pathname)) { var ch = u.pathname.replace(/\//g, ""); return { kind: "twitch", label: "Twitch (live)", embed: function () { return "https://player.twitch.tv/?channel=" + encodeURIComponent(ch) + "&parent=" + encodeURIComponent(location.hostname) + "&autoplay=true"; } }; }
    if (/\.(mp4|webm|ogv|ogg|mov|m4v|m3u8)$/i.test(u.pathname)) return { kind: "video", label: "Video file", src: u.href };
    return { kind: "page", label: "Web page (it may not allow being shown inside the mall)", embed: function () { return u.href; } };
  }
  /* ---- mock ---- */
  function db() { try { var x = JSON.parse(localStorage.getItem(KEY)); if (x && Array.isArray(x.rows)) return x; } catch (e) {} return { rows: [], n: 1 }; }
  function put(x) { localStorage.setItem(KEY, JSON.stringify(x)); }
  var mock = {
    list: async function () { return db().rows.slice(); },
    add: async function (r) { var x = db(), c = clean(r); c.id = x.n++; x.rows.push(c); put(x); return c; },
    update: async function (id, r) { var x = db(), i = x.rows.findIndex(function (q) { return q.id === id; }); if (i < 0) throw new Error("Not found"); var c = clean(Object.assign({}, x.rows[i], r)); c.id = id; x.rows[i] = c; put(x); return c; },
    remove: async function (id) { var x = db(); x.rows = x.rows.filter(function (q) { return q.id !== id; }); put(x); },
    stop: async function (id) { var x = db(), r = x.rows.find(function (q) { return q.id === id; }); if (!r) return; var now = Date.now(); if (t(r.starts_at) >= now) x.rows = x.rows.filter(function (q) { return q !== r; }); else r.ends_at = new Date(now).toISOString(); put(x); }
  };
  /* ---- live (sb = a supabase client; the mall page passes DesksAccess.client(), Office Admin passes its own) ---- */
  function liveApi(getClient) {
    async function c() { return typeof getClient === "function" ? await getClient() : getClient; }
    async function q(p) { var r = await p; if (r.error) throw new Error(r.error.message); return r.data; }
    var COLS = "id,screen,title,url,starts_at,ends_at";
    return {
      list: async function () { var s = await c(), since = new Date(Date.now() - 36 * 3600 * 1000).toISOString();
        return (await q(s.from("mall_theater_schedule").select(COLS).or("ends_at.is.null,ends_at.gt." + since).gt("starts_at", new Date(Date.now() - 7 * 86400000).toISOString()).order("starts_at").limit(200))) || []; },
      add: async function (r) { var s = await c(); return (await q(s.from("mall_theater_schedule").insert(clean(r)).select(COLS).single())); },
      update: async function (id, r) { var s = await c(), x = clean(r); x.updated_at = new Date().toISOString(); return (await q(s.from("mall_theater_schedule").update(x).eq("id", id).select(COLS).single())); },
      remove: async function (id) { var s = await c(); await q(s.from("mall_theater_schedule").delete().eq("id", id)); },
      stop: async function (id) { var s = await c(), r = await q(s.from("mall_theater_schedule").select(COLS).eq("id", id).maybeSingle()); if (!r) return;
        if (t(r.starts_at) >= Date.now()) await q(s.from("mall_theater_schedule").delete().eq("id", id));
        else await q(s.from("mall_theater_schedule").update({ ends_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq("id", id)); }
    };
  }
  window.DesksTheater = {
    SCREENS: SCREENS, isLive: live(), nowNext: nowNext, parse: parse, clean: clean, endOf: endOf,
    api: live() ? liveApi(function () { return A().client(); }) : mock, mock: mock, liveApi: liveApi,
    fmt: function (ms) { var d = new Date(ms), today = new Date(); var tt = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
      return d.toDateString() === today.toDateString() ? tt : d.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" }) + " " + tt; }
  };
})();
