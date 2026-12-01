/* Office Admin > Mall controls (Not Everything Matters mall, Dec 1 2026, Bryan t1211u). LOCAL BUILD.
   - Multiplex scheduler: screen, title, link, start, optional end. "Play now" starts it right away (a test).
   - Lead inbox: every "Leave a message" from the mall. Mark read, delete, email status.
   - Controls: what each screen is showing, stop all, the email sender's status, open the mall.
   Live: mall_theater_schedule (anyone reads; only admins with a two-step code write) and mall_leads (owner or admin reads).
   The email sender (edge function mall-lead-notify) is written but NOT deployed yet; "Send waiting emails" says so. */
(function () {
  "use strict";
  var T = function () { return window.DesksTheater; }, LD = function () { return window.DesksLeads; };
  function pad(n) { return String(n).padStart(2, "0"); }
  function localInput(ms) { var d = new Date(ms); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + "T" + pad(d.getHours()) + ":" + pad(d.getMinutes()); }
  function when(iso) { return iso ? new Date(iso).toLocaleString([], { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : ""; }

  async function html(ctx) {
    var esc = ctx.esc, th = T(), rows = [], leads = [], errT = "", errL = "";
    try { rows = await ctx.theater.list(); } catch (e) { errT = e.message; }
    try { leads = await ctx.leads.list(); } catch (e) { errL = e.message; }
    var now = Date.now();
    var status = th.SCREENS.map(function (s) { var nn = th.nowNext(rows, s.n, now);
      return "<tr><td><b>" + esc(s.label) + "</b></td><td>" + (nn.now ? "Now playing: <b>" + esc(nn.now.row.title) + "</b> <span class='muted'>since " + esc(th.fmt(nn.now.start)) + "</span>" : "<span class='muted'>Nothing playing</span>") +
        (nn.next ? "<br><span class='muted'>Next: " + esc(nn.next.row.title) + " at " + esc(th.fmt(nn.next.start)) + "</span>" : "") + "</td></tr>"; }).join("");
    var list = rows.slice().sort(function (a, b) { return new Date(a.starts_at) - new Date(b.starts_at); }).map(function (r) {
      var e = th.endOf(r, rows), on = new Date(r.starts_at).getTime() <= now && now < e, past = e <= now, k = th.parse(r.url);
      return "<tr" + (past ? " class='muted'" : "") + "><td>Screen " + esc(r.screen) + "</td><td><b>" + esc(r.title) + "</b><br><span class='muted' style='word-break:break-all'>" + esc(k.label || "Link") + " &middot; " + esc(r.url) + "</span></td><td>" + esc(when(r.starts_at)) +
        (r.ends_at ? "<br><span class='muted'>to " + esc(when(r.ends_at)) + "</span>" : "<br><span class='muted'>until the next one</span>") + "</td><td>" + (on ? "<b>Playing</b>" : past ? "Over" : "Waiting") + "</td><td>" +
        (on || !past ? "<button class='ghost' type='button' data-mc-stop='" + esc(r.id) + "'>Stop</button> " : "") + "<button class='ghost' type='button' data-mc-del='" + esc(r.id) + "'>Delete</button></td></tr>"; }).join("");
    var unread = leads.filter(function (l) { return !l.read_at; }).length, waiting = leads.filter(function (l) { return !l.email_sent_at; }).length;
    var inbox = leads.map(function (l) {
      var mail = l.email_sent_at ? "Emailed " + when(l.email_sent_at) : l.email_error ? "Email failed: " + l.email_error : "Not emailed yet";
      return "<div class='card' style='margin:.5rem 0;padding:.7rem .9rem" + (l.read_at ? ";opacity:.75" : "") + "'><div class='row' style='justify-content:space-between'><b>" + esc(LD().spotLabel(l.spot)) + "</b><span class='muted'>" + esc(when(l.created_at)) + "</span></div>" +
        "<p style='margin:.3rem 0;white-space:pre-wrap'>" + esc(l.message) + "</p><p class='muted' style='margin:.2rem 0'>" + esc(l.name || "No name") + (l.email ? " &middot; <a href='mailto:" + esc(l.email) + "'>" + esc(l.email) + "</a>" : "") + (l.phone ? " &middot; " + esc(l.phone) : "") + " &middot; " + esc(mail) + "</p>" +
        "<div class='row'><button class='ghost' type='button' data-mc-read='" + esc(l.id) + "' data-on='" + (l.read_at ? "0" : "1") + "'>" + (l.read_at ? "Mark unread" : "Mark read") + "</button><button class='ghost' type='button' data-mc-ldel='" + esc(l.id) + "'>Delete</button></div></div>"; }).join("");
    return "<div class='card'><h2>Mall controls</h2><p class='muted'>The Not Everything Matters mall. " + (ctx.live ? "Live data." : "Local preview: TEST data in this browser only.") + "</p>" +
      "<table>" + status + "</table><div class='row' style='margin-top:.6rem'><button class='ghost' type='button' id='mc-stopall'>Stop everything playing now</button><a class='btn ghost' href='" + esc(ctx.mallHref) + "' target='_blank' rel='noopener'>Open the mall</a></div></div>" +
      "<div class='card' id='mc-sched'><h2>Multiplex schedule</h2><p class='muted'>Put a streaming link on a screen at a time. People who sit down in that screen see it. Links must start with https://. YouTube, Vimeo and Twitch play inside the mall; a direct video file (.mp4, .webm) plays in the mall's own player; other sites may refuse to be shown inside the mall.</p>" +
      "<form id='mc-form' class='grid' novalidate style='display:grid;gap:.5rem;grid-template-columns:repeat(auto-fit,minmax(13rem,1fr))'>" +
      "<label>Screen<select id='mc-screen'>" + th.SCREENS.map(function (s) { return "<option value='" + s.n + "'>" + esc(s.label) + "</option>"; }).join("") + "</select></label>" +
      "<label>Title<input id='mc-title' maxlength='120' placeholder='What it is'></label>" +
      "<label style='grid-column:1/-1'>Link<input id='mc-url' maxlength='2000' inputmode='url' placeholder='https://'><span class='muted' id='mc-kind'></span></label>" +
      "<label>Starts<input id='mc-start' type='datetime-local' value='" + localInput(now + 15 * 60000 - (now % (15 * 60000))) + "'></label>" +
      "<label>Ends (optional)<input id='mc-end' type='datetime-local'></label></form>" +
      "<div class='row' style='margin-top:.5rem'><button type='button' id='mc-add'>Schedule it</button><button class='ghost' type='button' id='mc-playnow'>Play now (test)</button></div>" +
      "<p class='muted' id='mc-msg' aria-live='polite'>" + esc(errT) + "</p>" + (list ? "<table>" + list + "</table>" : "<p class='muted'>Nothing scheduled yet.</p>") + "</div>" +
      "<div class='card' id='mc-leads'><h2>Lead inbox <span class='muted' style='font-size:.9rem'>" + unread + " unread</span></h2><p class='muted'>Messages people leave at shops and booths. Empty spots come to you. " + esc(errL) + "</p>" + (inbox || "<p class='muted'>No messages yet.</p>") + "</div>" +
      "<div class='card' id='mc-sender'><h2>Email sender</h2><p>Messages are saved first, then emailed. The sender (Resend, the same one the tickets use) is written as the edge function <b>mall-lead-notify</b> but is <b>not deployed yet</b>. Until it is, read messages here." +
      " It sends from Resend's test address, which only reaches Bryan's own Resend inbox; to email vendors it needs a verified domain in Resend and the MALL_LEAD_FROM setting.</p><p class='muted'>" + waiting + " message(s) waiting to be emailed.</p>" +
      "<div class='row'><button class='ghost' type='button' id='mc-sendnow'>Send waiting emails</button></div><p class='muted' id='mc-sendmsg' aria-live='polite'></p></div>";
  }

  function wire(app, ctx) {
    var th = T(), $ = function (s) { return app.querySelector(s); };
    var kind = function () { var u = $("#mc-url").value.trim(); var k = th.parse(u); $("#mc-kind").textContent = !u ? "" : k.kind === "bad" ? "This link can't play: it has to start with https://" : "Plays as: " + k.label; };
    $("#mc-url").addEventListener("input", kind);
    var read = function (nowStart) { var s = nowStart ? new Date().toISOString() : ($("#mc-start").value ? new Date($("#mc-start").value).toISOString() : "");
      return { screen: +$("#mc-screen").value, title: $("#mc-title").value, url: $("#mc-url").value, starts_at: s, ends_at: !nowStart && $("#mc-end").value ? new Date($("#mc-end").value).toISOString() : null }; };
    var save = async function (nowStart) { var msg = $("#mc-msg"); msg.textContent = "";
      try { var r = read(nowStart); th.clean(r); if (th.parse(r.url).kind === "bad") throw new Error("The link has to start with https://");
        if (nowStart) { var all = await ctx.theater.list(), cur = th.nowNext(all, r.screen, Date.now()).now; if (cur) await ctx.theater.stop(cur.row.id); } // Play now replaces what's on that screen
        await ctx.theater.add(r); ctx.toast(nowStart ? "Playing now on Screen " + r.screen : "Scheduled on Screen " + r.screen); ctx.rerender("mallctl");
      } catch (e) { msg.textContent = e.message; } };
    $("#mc-add").onclick = function () { save(false); }; $("#mc-playnow").onclick = function () { save(true); };
    app.querySelectorAll("[data-mc-stop]").forEach(function (b) { b.onclick = async function () { try { await ctx.theater.stop(+b.dataset.mcStop); ctx.rerender("mallctl"); } catch (e) { ctx.toast(e.message); } }; });
    app.querySelectorAll("[data-mc-del]").forEach(function (b) { b.onclick = async function () { if (!confirm("Delete this showing?")) return; try { await ctx.theater.remove(+b.dataset.mcDel); ctx.rerender("mallctl"); } catch (e) { ctx.toast(e.message); } }; });
    $("#mc-stopall").onclick = async function () { try { var all = await ctx.theater.list(), n = Date.now(); for (var i = 0; i < th.SCREENS.length; i++) { var c = th.nowNext(all, th.SCREENS[i].n, n).now; if (c) await ctx.theater.stop(c.row.id); } ctx.toast("Stopped"); ctx.rerender("mallctl"); } catch (e) { ctx.toast(e.message); } };
    app.querySelectorAll("[data-mc-read]").forEach(function (b) { b.onclick = async function () { try { await ctx.leads.markRead(+b.dataset.mcRead, b.dataset.on === "1"); ctx.rerender("mallctl"); } catch (e) { ctx.toast(e.message); } }; });
    app.querySelectorAll("[data-mc-ldel]").forEach(function (b) { b.onclick = async function () { if (!confirm("Delete this message?")) return; try { await ctx.leads.remove(+b.dataset.mcLdel); ctx.rerender("mallctl"); } catch (e) { ctx.toast(e.message); } }; });
    $("#mc-sendnow").onclick = async function () { var m = $("#mc-sendmsg");
      if (!ctx.fn) { m.textContent = "Local preview: nothing is sent from here."; return; }
      try { var r = await ctx.fn("mall-lead-notify", {}); m.textContent = r.status === 404 ? "The sender isn't deployed yet (mall-lead-notify). Messages are safe in the inbox." : r.status === 200 ? "Sent " + ((r.data && r.data.sent) || 0) + ", failed " + ((r.data && r.data.failed) || 0) + "." : "The sender answered " + r.status + "."; ctx.rerender && r.status === 200 && ctx.rerender("mallctl"); }
      catch (e) { m.textContent = "The sender isn't reachable (not deployed yet)."; } };
  }
  window.DesksAdminMall = { html: html, wire: wire };
})();
