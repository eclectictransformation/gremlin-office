/* "Leave a message" on every shop and booth in the Not Everything Matters mall (Dec 1 2026, Bryan t1211u). LOCAL BUILD.
   Live: visitors call public.mall_leave_message() on eclectic-desks (applied Dec 1 2026): honeypot, too-fast check,
   rate limits (3 per 10 min and 10 a day per network, 25 a day per shop, 300 a day in all). Bryan reads every lead in
   Office Admin > Mall controls; a shop owner can read their own (RLS). Emails go out through the mall-lead-notify edge
   function once it is deployed (NOT deployed yet), so for now leads wait in the inbox.
   Mock (local preview): this browser's localStorage "desksMall.leads.v1". */
(function () {
  "use strict";
  var KEY = "desksMall.leads.v1";
  function A() { return window.DesksAccess || null; }
  function live() { var a = A(); return !!(a && a.config && a.config.MODE === "live"); }
  function norm(o) {
    var r = { spot: String(o.spot || "").toLowerCase().trim(), name: String(o.name || "").trim().slice(0, 80), email: String(o.email || "").trim().toLowerCase().slice(0, 200),
      phone: String(o.phone || "").trim().slice(0, 40), message: String(o.message || "").trim().slice(0, 1500), website: String(o.website || ""), elapsed: +o.elapsed || 0 };
    if (!r.message) throw new Error("Please write a message.");
    if (!r.email && !r.phone) throw new Error("Please leave an email or a phone number so they can reply.");
    if (r.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(r.email)) throw new Error("That email doesn't look right.");
    return r;
  }
  function db() { try { var x = JSON.parse(localStorage.getItem(KEY)); if (x && Array.isArray(x.rows)) return x; } catch (e) {} return { rows: [], n: 1 }; }
  function put(x) { localStorage.setItem(KEY, JSON.stringify(x)); }
  var mock = {
    send: async function (o) { var r = norm(o); if (r.website || r.elapsed < 2500) return "ok"; var x = db(), now = Date.now();
      if (x.rows.filter(function (q) { return now - new Date(q.created_at).getTime() < 600000; }).length >= 3) throw new Error("Too many messages from here. Please try again a little later.");
      x.rows.push({ id: x.n++, spot: r.spot, name: r.name || null, email: r.email || null, phone: r.phone || null, message: r.message, created_at: new Date().toISOString(), read_at: null, email_sent_at: null, email_error: null }); put(x); return "ok"; },
    list: async function () { return db().rows.slice().reverse(); },
    markRead: async function (id, on) { var x = db(), r = x.rows.find(function (q) { return q.id === id; }); if (r) r.read_at = on === false ? null : new Date().toISOString(); put(x); },
    remove: async function (id) { var x = db(); x.rows = x.rows.filter(function (q) { return q.id !== id; }); put(x); }
  };
  function liveApi(getClient) {
    async function c() { return typeof getClient === "function" ? await getClient() : getClient; }
    async function q(p) { var r = await p; if (r.error) throw new Error(r.error.message); return r.data; }
    return {
      send: async function (o) { var r = norm(o), s = await c();
        return q(s.rpc("mall_leave_message", { p_spot: r.spot, p_name: r.name || null, p_email: r.email || null, p_phone: r.phone || null, p_message: r.message, p_website: r.website || null, p_elapsed_ms: Math.round(r.elapsed) })); },
      list: async function () { var s = await c(); return (await q(s.from("mall_leads").select("id,spot,owner,name,email,phone,message,created_at,read_at,email_sent_at,email_error,email_attempts").order("created_at", { ascending: false }).limit(200))) || []; },
      markRead: async function (id, on) { var s = await c(); await q(s.from("mall_leads").update({ read_at: on === false ? null : new Date().toISOString() }).eq("id", id)); },
      remove: async function (id) { var s = await c(); await q(s.from("mall_leads").delete().eq("id", id)); }
    };
  }
  function spotLabel(id) { var w = String(id).match(/^wellness-(\d+)$/); if (w) return "Wellness booth " + w[1];
    var m = String(id).match(/^(contractors|retail|food)-(\d+)$/); if (!m) return id; return "Spot " + ({ contractors: 0, retail: 10, food: 20 }[m[1]] + +m[2]); }
  window.DesksLeads = { isLive: live(), api: live() ? liveApi(function () { return A().client(); }) : mock, mock: mock, liveApi: liveApi, spotLabel: spotLabel };
})();
