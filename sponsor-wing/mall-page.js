// Mall page wiring. LOCAL BUILD. Anyone can walk the mall.
import { webglOK, startMall } from "./mall3d.js";
import * as L from "./layout.js";
import { startPresence, makeOnlineCounter } from "./presence.js";
import { MallMusic } from "./mall-music.js";
import { drawSign, downloadSign } from "./restroom-signs.js"; // Dec 1 2026 NEM build

const $ = (id) => document.getElementById(id);
const TH = window.DesksTheater || null, LEADS = window.DesksLeads || null; // Dec 1 2026: the Multiplex schedule + Leave a message
const A = window.DesksAccess, M = window.DesksMall, GH = window.GHSprites, esc = A.esc, CEIL = window.DesksCeiling || null;
const qs = new URLSearchParams(location.search);
const me = await A.ready;
const admin = M.isAdmin(me), officeOpen = M.officeAccess(me);
$("ed-office").hidden = !officeOpen; $("ed-shop").hidden = !M.isSponsor(me);
const officeHref = "../" + ((A.config && A.config.OFFICE_PATH) || "desks-preview-q7m4/");

// ---- shops: who is in which spot, and what they put up (only what's showing, unless it's yours or you're Bryan) ----
let spots = await M.api.spots();
const looks = new Map();
async function loadLooks() {
  looks.clear();
  for (const sp of spots) if (sp.owner) {
    const shop = await M.api.shop(sp.owner), ups = await M.api.uploadsFor(sp.owner, me), byId = new Map(ups.map((u) => [u.id, u]));
    const visible = (id) => { const u = byId.get(id); return u && (u.status === "showing" || admin || me.user_id === sp.owner) ? u : null; };
    const bu = shop.banner && shop.banner.upload ? visible(shop.banner.upload) : null;
    looks.set(sp.id, { bannerText: (shop.banner && shop.banner.text) || "", bannerImg: bu ? bu.data : null,
      items: (shop.items || []).map((it) => { const u = visible(it.upload); return u ? { src: u.data, slot: it.slot } : null; }).filter(Boolean) });
  }
}
await loadLooks();
// train promos: only each shop's APPROVED promo (mall-store adapter; mock in the local preview, blank on live until the SQL is applied)
const promos = {};
async function loadPromos() { for (const k of Object.keys(promos)) delete promos[k]; for (const sp of spots) if (sp.owner) { const p = await M.api.trainPromo(sp.owner); if (p && p.text) promos[sp.id] = p; } }
await loadPromos();

// ---- avatar (GH sprites) ----
const AV_KEY = "desksMall.avatar";
let avatar = localStorage.getItem(AV_KEY) || (GH ? GH.FIGHTERS[0].id : null);
function drawAv(cv, id) { const g = cv.getContext("2d"); g.clearRect(0, 0, cv.width, cv.height); if (GH && id) GH.render(g, id, { st: "idle", anim: 0, z: 0, gh: 0, x: 0, d: 0, t: 0 }, cv.width / 2, cv.height - 4, 1); }
function picker() {
  return new Promise((done) => {
    const box = $("picks"); box.innerHTML = "";
    if (!GH) { box.innerHTML = '<p class="small">The PIECES sprites did not load, so there is nothing to pick.</p>'; }
    else GH.FIGHTERS.forEach((f) => {
      const b = document.createElement("button"); b.type = "button"; b.setAttribute("aria-pressed", String(f.id === avatar)); b.dataset.id = f.id;
      const cv = document.createElement("canvas"); cv.width = 96; cv.height = 112; drawAv(cv, f.id); b.appendChild(cv); b.appendChild(document.createTextNode(f.name));
      b.onclick = () => { avatar = f.id; box.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.id === avatar))); };
      box.appendChild(b);
    });
    $("m-av").hidden = false;
    $("av-go").onclick = () => { $("m-av").hidden = true; try { localStorage.setItem(AV_KEY, avatar); } catch (e) {} drawAv($("me-av"), avatar); mall && mall.setAvatar(avatar); done(); };
  });
}

// ---- no WebGL: list only ----
let mall = null;
if (!webglOK()) {
  $("nogl").hidden = false; $("nem-load").hidden = true;
  $("nogl").innerHTML = "<h1>The mall</h1><p>This device can't draw the 3D mall. Here is the list of places.</p>" + spots.map((s) => "<p>" + esc(M.spotLabel(s)) + (s.owner ? "" : " (empty)") + "</p>").join("");
} else {
  drawAv($("me-av"), avatar);
  const presence = startPresence({ me, examples: qs.get("examples") === "1" });
  if (qs.get("examples") === "1") $("ex-tag").hidden = false;
  mall = startMall($("mall"), {
    spots, officeOpen, officeHref, avatar, demo: qs.has("demo"),
    shopLook: (sp) => looks.get(sp.id) || null,
    walkers: () => presence.walkers(),
    onActions: (list) => {
      const box = $("acts"); box.innerHTML = "";
      list.slice(0, 2).forEach((a) => {
        if (a.info) { const s = document.createElement("span"); s.className = "chip"; const sp = spots.find((z) => z.id === a.spotId); s.textContent = a.label + (sp && !sp.owner ? " (empty)" : ""); box.appendChild(s); return; }
        const b = document.createElement("button"); b.type = "button"; b.className = "da-btn" + (a.disabled ? " ghost" : ""); b.textContent = a.label; b.disabled = !!a.disabled; b.onclick = () => a.run && a.run(); box.appendChild(b);
      });
    },
    onPlace: (p) => {
      runUi(p); edgeUi(p); $("jump").hidden = !p.jumpOK;
      if (p.floor === "up") { $("where").textContent = "Upstairs. The EXIT is " + Math.round(p.exitDist) + " m away";
        $("to-exit").hidden = !(p.exitDist > 150) || p.falling || !!p.autorun; $("lie").hidden = p.falling; return; } // Back to the EXIT: only past 150 m
      if (p.floor === "garden") { $("where").textContent = "Garden"; return; }
      const area = p.area, s = spots.find((z) => z.id === area), c = L.CIRCLES.find((z) => z.key === area);
      const big = L.BIG_ROOMS.find((R) => R.key === area), scr = /^screen-(\d+)/.exec(area || "");
      const extra = { wellness: "Massage & Wellness", "wellness-vestibule": "Massage & Wellness", "wellness-door": "Massage & Wellness", "wellness-door2": "Massage & Wellness",
        multiplex: "Multiplex", "multiplex-door": "Multiplex", restroom: "Restrooms", "restroom-door": "Restrooms" }[area];
      $("where").textContent = p.car ? (p.cruise ? "In the car: cruising" : "In the car") : p.theater ? "Multiplex \u00b7 Screen " + p.theater : p.fountain ? "At the fountain" : s ? M.spotLabel(s) : c ? c.label : big ? big.label : scr ? "Multiplex \u00b7 Screen " + scr[1] : extra ? extra : area === "escalator" ? "Escalator" : "The mall";
    },
    // Lie down is upstairs only. The radio bar is everywhere in the mall (Bryan, Nov 30 2026: radio everywhere) and a
    // station keeps playing across the mall floor, the escalator rides, upstairs and the garden. No mall music.
    onFloor: (f) => { $("lie").hidden = f !== "up"; if (f !== "up") { $("to-exit").hidden = true; $("lie").textContent = "Lie down"; } },
    onSit: (on) => { $("sit-up").hidden = !on; },
    // falling off the upstairs edge: the short original "do do do" tune. The radio keeps playing under it and on landing.
    onFall: (on, kind) => { MallMusic.fall(on); if (on) { $("to-exit").hidden = true; fallShow(kind); } else fallHide(); },
    onLand: () => landed(),
    onBoost: () => { sfx.play("boost"); },
    onFountain: (on) => { $("ceil-zoom").hidden = !on; },
    onArcade: (g) => openGame(g), // Dec 1: a cabinet in the Arcade: the game opens over the mall
    onLead: (o) => openLead(o), onTheater: (o) => openTheater(o), onSign: (sg) => openSign(sg), onCar: (on) => carUi(on), // Dec 1 NEM build
    onTrain: (on) => trainUi(on),
    onTrainShop: (info) => promoUi(info),
  });
  mall.setPromos(promos);
  // investor ceilings (t1165u): what investors put up, once Bryan shows it. Nothing up = plain ceilings.
  if (CEIL) { CEIL.api.showing().then((list) => mall.setCeiling(list)).catch(() => mall.setCeiling([]));
    CEIL.api.amInvestor(me).then((yes) => { $("ed-ceiling").hidden = !yes; }).catch(() => {}); }
  window.__mall = mall; // local preview / screenshots only
  // Dec 1: the Multiplex schedule (Office Admin > Mall controls). Read every minute; the screens redraw on their own.
  if (TH) { const pull = () => TH.api.list().then((rows) => { theaterRows = rows || []; mall.setTheater(theaterRows); }).catch(() => {}); pull(); setInterval(pull, 60000); }
  requestAnimationFrame(() => requestAnimationFrame(() => { const ld = $("nem-load"); if (ld) { ld.classList.add("gone"); setTimeout(() => { ld.hidden = true; }, 600); } }));
  setInterval(() => presence.update(mall.state()), 300);
  // online count
  const counter = makeOnlineCounter();
  const showCount = () => { const c = counter(presence.realCount()); $("online").textContent = "Online now: " + c.shown;
    if (admin) { $("online-real").hidden = false; $("online-real").textContent = "Really online: " + c.real + " (only you see this)"; } };
  window.__mallCount = { counter, refresh: showCount }; // local preview / screenshots only
  showCount(); setInterval(showCount, 2000);
  if (!sessionStorage.getItem("desksMall.picked") || qs.get("pick") === "1") { await picker(); sessionStorage.setItem("desksMall.picked", "1"); }
}

// ---- controls ----
// Walk joystick: the office round stick (office3d.js: pointer capture, knob follows the finger, dx/max, dy/max,
// camera-relative walk). Bryan t1044u: it was too fast and easy to drag off, so it has resistance:
// pointer capture keeps the stick if the finger slides outside the circle, a dead zone + ease-in curve means a
// light touch barely moves you, and a full pull walks at the mall's top speed (2.4, under the office's 2.6).
{
  const joy = $("joy"), knob = $("knob"); let jid = null;
  const DEAD = 0.2, CURVE = 1.8;
  const shape = (m) => (m <= DEAD ? 0 : Math.pow((m - DEAD) / (1 - DEAD), CURVE));
  const set = (x, y) => { if (mall) { mall.padMove.f = -y; mall.padMove.s = x; } };
  const jmove = (e) => { const r = joy.getBoundingClientRect(); let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2); const m = Math.hypot(dx, dy), max = r.width / 2 - 8;
    if (m > max) { dx *= max / m; dy *= max / m; } const k = Math.min(1, m / max), v = shape(k), l = Math.hypot(dx, dy) || 1;
    set((dx / l) * v, (dy / l) * v); knob.style.transform = `translate(${dx}px,${dy}px)`; };
  const jend = (e) => { if (e && e.pointerId !== jid) return; jid = null; set(0, 0); knob.style.transform = ""; joy.classList.remove("held"); };
  joy.addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); jid = e.pointerId; try { joy.setPointerCapture(e.pointerId); } catch (_) {} joy.classList.add("held"); jmove(e); });
  joy.addEventListener("pointermove", (e) => { if (e.pointerId === jid) { e.stopPropagation(); jmove(e); } });
  joy.addEventListener("pointerup", jend); joy.addEventListener("pointercancel", jend); joy.addEventListener("lostpointercapture", jend);
  window.__mallJoy = { shape, DEAD, CURVE }; // local preview / screenshots only
}
// First / third person (same 3rd/1st button as the office party camera). Remembered on this phone.
{
  const CAM_KEY = "desksMall.cam", b = $("b-cam");
  const setCam = (m) => { const mode = m === "third" ? "third" : "first"; try { localStorage.setItem(CAM_KEY, mode); } catch (e) {} mall && mall.setCam(mode); b.textContent = mode === "third" ? "Switch to 1st person" : "Switch to 3rd person"; };
  let saved = "first"; try { saved = localStorage.getItem(CAM_KEY) === "third" ? "third" : "first"; } catch (e) {}
  setCam(saved); b.onclick = () => setCam(mall && mall.cam === "third" ? "first" : "third");
}
// No background music (Bryan, Nov 30 2026). The first real tap / key only readies the audio context for the fall tune.
{
  const go = () => MallMusic.start();
  ["pointerdown", "keydown", "touchend"].forEach((t) => document.addEventListener(t, go, { capture: true, passive: true }));
  window.__mallMusic = MallMusic; // local preview / screenshots only
}
$("b-av").onclick = () => { menuOpen(false); picker(); };
// ---- the one Menu button (Dec 1, Bryan t1170u): avatar, map, list, camera, edit office / shop / ceiling, back to the Desks ----
function menuOpen(on) { $("menu").hidden = !on; $("b-menu").setAttribute("aria-expanded", String(!!on)); if (on) radioOpen(false); }
$("b-menu").onclick = (e) => { e.stopPropagation(); menuOpen($("menu").hidden); };
$("menu").addEventListener("click", (e) => { if (e.target.closest("button,a") && e.target.id !== "b-cam") menuOpen(false); });
document.addEventListener("pointerdown", (e) => { if (!$("menu").hidden && !e.target.closest("#menu,#b-menu")) menuOpen(false); }, true);
addEventListener("keydown", (e) => { if (e.key === "Escape") { if (!$("arcade-ov").hidden) closeGame(); else if (!$("theater-ov").hidden) closeTheater(); else if (!$("m-lead").hidden) closeLead(); else if (!$("m-sign").hidden) $("m-sign").hidden = true; else if (!$("m-tp").hidden) $("m-tp").hidden = true; else menuOpen(false); } });
const panels = ["p-map", "p-list"];
const toggle = (id) => panels.forEach((p) => { $(p).hidden = p === id ? !$(p).hidden : true; if (p === "p-map" && !$(p).hidden) drawMap(); });
$("b-map").onclick = () => toggle("p-map"); $("b-list").onclick = () => toggle("p-list");
$("b-map2").onclick = () => { menuOpen(false); toggle("p-map"); }; // Dec 1: the Map is its own button at the top now
document.querySelectorAll("[data-close]").forEach((b) => (b.onclick = () => (b.closest(".panel").hidden = true)));

// ---- list: walk there, or tap to appear in front of it ----
function drawList() {
  if (!mall) return;
  const groups = ["Mall", ...L.CIRCLES.map((c) => c.label), "Massage & Wellness", "Multiplex", "Ways out"], box = $("plist"); box.innerHTML = "";
  groups.forEach((g) => {
    const items = mall.places.filter((p) => p.group === g); if (!items.length) return;
    const h = document.createElement("h3"); h.textContent = g; box.appendChild(h);
    items.forEach((p) => { const b = document.createElement("button"); b.type = "button";
      const sp = p.spot ? spots.find((z) => z.id === p.spot.id) : null, look = sp ? looks.get(sp.id) : null;
      b.innerHTML = esc(p.label) + (sp ? (sp.owner ? (look && look.bannerText ? ' <span class="empty">&middot; ' + esc(look.bannerText) + "</span>" : "") : ' <span class="empty">(empty)</span>') : "");
      b.onclick = () => { $("p-list").hidden = true; askTeleport(p); }; box.appendChild(b); });
  });
}
drawList();

// ---- map: drawn from the same floor plan as the 3D mall ----
let mapXf = null;
function drawMap() {
  const cv = $("map-cv"), g = cv.getContext("2d"), W = cv.width, Hh = cv.height; g.clearRect(0, 0, W, Hh);
  if (mall && mall.floor === "up") { g.fillStyle = "#cfe0f2"; g.fillRect(0, 0, W, Hh); g.fillStyle = "#fff"; g.beginPath(); g.arc(W / 2, Hh / 2, W * 0.44, 0, 7); g.fill(); g.strokeStyle = "#1A1A18"; g.lineWidth = 3; g.stroke();
    g.fillStyle = "#3A4A33"; g.font = "bold 22px system-ui"; g.textAlign = "center"; g.fillText("Upstairs: the EXIT is in the middle", W / 2, 40);
    const st = mall.state(), k = (W * 0.44) / mall.DISC; g.fillStyle = "#3A4A33"; g.fillRect(W / 2 - 8, Hh / 2 - 8, 16, 16); g.fillStyle = "#B8775A"; g.beginPath(); g.arc(W / 2 + st.x * k, Hh / 2 + st.z * k, 8, 0, 7); g.fill(); return; }
  const geoms = mall ? mall.geoms : L.CIRCLES.map(L.circleGeom);
  let minx = 1e9, maxx = -1e9, minz = 1e9, maxz = -1e9;
  geoms.forEach((q) => q.outer.forEach(([x, z]) => { minx = Math.min(minx, x); maxx = Math.max(maxx, x); minz = Math.min(minz, z); maxz = Math.max(maxz, z); }));
  const WG = L.wellnessGeom(), MX = L.multiplexGeom(); [WG.hall, ...MX.bays.map((b) => b.poly), MX.restroom].forEach((pp) => pp.forEach(([x, z]) => { minx = Math.min(minx, x); maxx = Math.max(maxx, x); minz = Math.min(minz, z); maxz = Math.max(maxz, z); }));
  minz = Math.min(minz, -24); maxz = Math.max(maxz, 26);
  const s = Math.min((W - 40) / (maxx - minx), (Hh - 40) / (maxz - minz)), ox = W / 2 - s * (minx + maxx) / 2, oz = Hh / 2 - s * (minz + maxz) / 2;
  const P = (p) => [ox + p[0] * s, oz + p[1] * s]; mapXf = { s, ox, oz };
  const poly = (pts, fill) => { g.beginPath(); pts.forEach((p, i) => { const [x, y] = P(p); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); g.fillStyle = fill; g.fill(); g.strokeStyle = "#1A1A18"; g.lineWidth = 2; g.stroke(); };
  // Dec 1 2026 (Bryan t1188u): each court has its own colour, the same in the legend
  poly(L.hubPoly(), MAP_COL.hub);
  [...L.BIG_ROOMS, L.ESCALATOR].forEach((R) => poly(L.roomOff(R).poly, R.key ? MAP_COL.fun : MAP_COL.fun));
  poly(WG.vest, MAP_COL.wellness); poly(WG.hall, MAP_COL.wellness); WG.booths.forEach((b) => poly([WG.F.at(b.u - 1.5, b.v0), WG.F.at(b.u + 1.5, b.v0), WG.F.at(b.u + 1.5, b.v1), WG.F.at(b.u - 1.5, b.v1)], "#e6bf86"));
  poly(MX.concourse, MAP_COL.fun); MX.bays.forEach((b) => poly(b.poly, "#c4796a")); poly(MX.restroom, MAP_COL.restroom);
  geoms.forEach((q) => { const cc = MAP_COL[q.C.key] || "#d8cfbd"; poly([q.corr.hubL, q.corr.hubR, q.corr.entR, q.corr.entL], cc); poly(q.inner, cc);
    q.shops.forEach((sh) => { const sp = spots.find((z) => z.id === sh.id); poly([sh.a, sh.b, sh.ob, sh.oa], sp && sp.owner ? "#A6B89A" : "#b08a62");
      const c = P([(sh.a[0] + sh.b[0] + sh.oa[0] + sh.ob[0]) / 4, (sh.a[1] + sh.b[1] + sh.oa[1] + sh.ob[1]) / 4]); g.fillStyle = "#1A1A18"; g.font = "bold 15px system-ui"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(String(sh.num), c[0], c[1]); });
    if (q.wing && q.wing.kind === "steampunk") { const w = q.wing; poly([w.a, w.b, w.ob, w.oa], "#6f5a45"); const c = P([(w.a[0] + w.b[0] + w.oa[0] + w.ob[0]) / 4, (w.a[1] + w.b[1] + w.oa[1] + w.ob[1]) / 4]); g.fillStyle = "#F1EDE2"; g.font = "bold 11px system-ui"; g.textAlign = "center"; g.fillText("Steampunk Wing", c[0], c[1] - 6); g.fillText("coming soon", c[0], c[1] + 8); }
    const [cx, cz] = P(q.center); g.fillStyle = "#3A4A33"; g.font = "bold 18px Georgia, serif"; g.textAlign = "center"; g.fillText(q.C.label, cx, cz + 34); });
  L.fountains().forEach((f) => { const [x, y] = P([f.x, f.z]); g.beginPath(); g.arc(x, y, Math.max(5, f.r * s), 0, 7); g.fillStyle = "#8fc3d6"; g.fill(); g.strokeStyle = "#1A1A18"; g.lineWidth = 2; g.stroke(); });
  { const S = L.STAGE; poly([[S.x - S.w / 2, S.z - S.d / 2], [S.x + S.w / 2, S.z - S.d / 2], [S.x + S.w / 2, S.z + S.d / 2], [S.x - S.w / 2, S.z + S.d / 2]], "#9a7653");
    L.BENCHES.forEach((b) => poly([[b.x0, b.z - 0.25], [b.x1, b.z - 0.25], [b.x1, b.z + 0.25], [b.x0, b.z + 0.25]], "#c9a57a"));
    const [sx, sy] = P([S.x, S.z]); g.fillStyle = "#F1EDE2"; g.font = "bold 13px system-ui"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("Stage", sx, sy); }
  g.fillStyle = "#3A4A33"; g.font = "bold 15px system-ui";
  g.fillStyle = "#3A4A33"; g.font = "bold 15px system-ui";
  [...L.BIG_ROOMS.map((R) => [R, R.label]), [L.ESCALATOR, "Escalator"]].forEach(([R, t]) => { const r = L.roomOff(R), [x, y] = P(r.at(R.d / 2, 0)); g.fillText(t, x, y); });
  { const r = L.roomOff(L.ESCALATOR), [x, y] = P(r.at(-1.2, L.GARDEN_DOORS.offset)); g.fillText("Garden", x, y); }
  { const E = L.entranceFrame(), d = L.ENTRANCE.doors.find((z) => z.grand), [x, y] = P([E.m[0] + E.al[0] * d.offset, E.m[1] + E.al[1] * d.offset]); g.fillStyle = "#c9a24a"; g.fillRect(x - d.grand.w * s / 2, y - 3, d.grand.w * s, 6); g.fillStyle = "#3A4A33"; g.fillText("Art gallery", x, y - 9); }
  { const E = L.entranceFrame(), o = L.ENTRANCE.doors.find((z) => z.key === "world").offset, [x, y] = P([E.m[0] + E.al[0] * o, E.m[1] + E.al[1] * o]); g.fillText("Doors", x, y - 9); }
  { g.fillStyle = "#3A4A33"; g.font = "bold 15px system-ui"; g.textAlign = "center"; g.textBaseline = "middle"; const lab = (pt, t) => { const [x, y] = P(pt); g.fillText(t, x, y); };
    g.font = "bold 13px system-ui"; lab(WG.F.at((WG.u0 + WG.u1) / 2, 0), "Wellness"); g.font = "bold 12px system-ui"; MX.bays.forEach((b) => lab(MX.F.at(27, b.vc), "Screen " + b.n)); lab(MX.F.at(17, -19), "Restrooms");
    const cs = P([L.CAR_STAND.x, L.CAR_STAND.z]); g.fillStyle = "#c0392b"; g.fillRect(cs[0] - 7, cs[1] - 5, 14, 10); g.fillStyle = "#3A4A33"; g.font = "bold 12px system-ui"; g.fillText("Car", cs[0], cs[1] - 13); }
  if (mall && mall.beacon) { const bc = mall.beacon, [x, y] = P([bc.x, bc.z]); g.strokeStyle = "#B8775A"; g.lineWidth = 4; g.beginPath(); g.arc(x, y, 13, 0, 7); g.stroke(); }
  if (mall && mall.floor === "mall") { const st = mall.state(), [x, y] = P([st.x, st.z]); g.fillStyle = "#B8775A"; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); g.strokeStyle = "#1A1A18"; g.stroke();
    g.beginPath(); g.moveTo(x, y); g.lineTo(x - Math.sin(st.yaw) * 22, y - Math.cos(st.yaw) * 22); g.lineWidth = 4; g.stroke(); g.fillStyle = "#1A1A18"; g.fillText("You", x, y - 18); }
}
const MAP_COL = { hub: "#e9e1cf", contractors: "#e3b870", retail: "#7fb3a6", food: "#b39cc9", fun: "#d98b7a", wellness: "#f0d3a1", restroom: "#9fc3d9" };
{ const names = { hub: "Center court", contractors: (L.CIRCLES.find((c) => c.key === "contractors") || {}).label, retail: (L.CIRCLES.find((c) => c.key === "retail") || {}).label, food: (L.CIRCLES.find((c) => c.key === "food") || {}).label, fun: "Arcade, Multiplex, rooms", wellness: "Massage & Wellness", restroom: "Restrooms" };
  $("map-legend").innerHTML = Object.keys(MAP_COL).map((k) => '<span><i style="background:' + MAP_COL[k] + '"></i>' + esc(names[k] || k) + "</span>").join(""); }
// "Would you rather teleport than walk?" Walk: a marker over the place, which goes when you get there.
let tpWant = null;
function askTeleport(p) { if (!mall) return; tpWant = p; $("m-tp-to").textContent = p.label; $("p-map").hidden = true; $("m-tp").hidden = false; try { $("tp-go").focus(); } catch (e) {} }
$("tp-go").onclick = () => { $("m-tp").hidden = true; if (mall && tpWant) mall.teleport(tpWant.key); tpWant = null; };
$("tp-walk").onclick = () => { $("m-tp").hidden = true; if (mall && tpWant) mall.setBeacon(tpWant.key); tpWant = null; };
$("tp-x").onclick = () => { $("m-tp").hidden = true; tpWant = null; };
$("map-cv").addEventListener("click", (e) => {
  if (!mall || !mapXf || mall.floor !== "mall") return; const r = e.target.getBoundingClientRect(), k = e.target.width / r.width;
  const x = ((e.clientX - r.left) * k - mapXf.ox) / mapXf.s, z = ((e.clientY - r.top) * k - mapXf.oz) / mapXf.s;
  let best = null, bd = 4; mall.places.forEach((p) => { if (p.floor && p.floor !== "mall") return; const sp = p.spot; const c = sp ? [(sp.a[0] + sp.b[0] + sp.oa[0] + sp.ob[0]) / 4, (sp.a[1] + sp.b[1] + sp.oa[1] + sp.ob[1]) / 4] : [p.x, p.z]; const d = Math.hypot(c[0] - x, c[1] - z); if (d < bd) { bd = d; best = p; } });
  if (best) askTeleport(best);
});
setInterval(() => { if (!$("p-map").hidden) drawMap(); }, 500);

// ---- lie down (upstairs only) + the radio bar (the whole mall: floor, rides, upstairs, garden) ----
let playing = null;
function stopAudio() { document.querySelectorAll("#p-listen audio").forEach((a) => { a.pause(); }); playing = null; }
function buildStations() {
  const box = $("stations"); box.innerHTML = "";
  (window.DESKS_MALL_STATIONS || []).forEach((st) => {
    const d = document.createElement("div"); d.className = "st";
    if (st.src) { d.innerHTML = "<b>" + esc(st.name) + "</b>"; const au = document.createElement("audio"); au.controls = true; au.preload = "none"; au.src = st.src;
      au.addEventListener("play", () => { document.querySelectorAll("#p-listen audio").forEach((o) => { if (o !== au) o.pause(); }); playing = au; });
      d.appendChild(au); }
    else d.innerHTML = '<span class="nc"><b>' + esc(st.name) + "</b>: not connected yet</span>";
    box.appendChild(d);
  });
}
buildStations();
function radioOpen(on) { const r = $("p-listen"); r.classList.toggle("open", !!on); $("radio-bar").setAttribute("aria-expanded", String(!!on)); if (on && !$("menu").hidden) menuOpen(false); }
// Music tabs (Dec 1, Bryan t1170u): Radio and Local artists
function musicTab(which) { [["radio", "tab-radio", "tp-radio"], ["local", "tab-local", "tp-local"]].forEach(([k, t, pnl]) => { const on = k === which; $(t).setAttribute("aria-selected", String(on)); $(t).tabIndex = on ? 0 : -1; $(pnl).hidden = !on; }); }
$("tab-radio").onclick = () => musicTab("radio"); $("tab-local").onclick = () => musicTab("local");
$("tab-radio").parentElement.addEventListener("keydown", (e) => { if (e.key === "ArrowRight" || e.key === "ArrowLeft") { const to = $("tab-radio").getAttribute("aria-selected") === "true" ? "local" : "radio"; musicTab(to); $(to === "radio" ? "tab-radio" : "tab-local").focus(); e.preventDefault(); } });
function buildLocalArtists() { // nothing is listed until Bryan adds artists (stations.js: DESKS_MALL_LOCAL_ARTISTS)
  const box = $("local-artists"), list = window.DESKS_MALL_LOCAL_ARTISTS || []; box.innerHTML = "";
  if (!list.length) { box.innerHTML = '<p class="small">No local artists here yet.</p>'; return; }
  list.forEach((a) => { const d = document.createElement("div"); d.className = "st"; d.innerHTML = "<b>" + esc(a.name) + "</b>";
    if (a.src) { const au = document.createElement("audio"); au.controls = true; au.preload = "none"; au.src = a.src;
      au.addEventListener("play", () => { document.querySelectorAll("#p-listen audio").forEach((o) => { if (o !== au) o.pause(); }); playing = au; }); d.appendChild(au); }
    box.appendChild(d); });
}
buildLocalArtists();
$("radio-bar").onclick = () => radioOpen(!$("p-listen").classList.contains("open"));
// Get up does NOT stop the radio (Bryan t1037u). Only leaving the mall page does.
// Entering the mall starts LTBR Ambient (the station already in stations.js). If the browser blocks autoplay, it stays
// the ready station and starts on the first tap / key. Leaving the page stops the radio.
if (mall) {
  $("p-listen").hidden = false;
  const AUTO_SRC = "https://stream.ltbr.fm/ambient-nodj";
  const auto = [...document.querySelectorAll("#p-listen audio")].find((a) => a.src === AUTO_SRC);
  if (auto) {
    auto.preload = "auto"; let tries = 0;
    const kick = () => { if (playing || tries > 1 || edgeOn) return; tries++; const p = auto.play(); if (p && p.catch) p.catch(() => {}); };
    const once = () => { ["pointerdown", "keydown", "touchend"].forEach((t) => document.removeEventListener(t, once, true)); if (auto.paused && !playing) kick(); };
    const p = auto.play(); tries = 1;
    if (p && p.catch) p.catch(() => { ["pointerdown", "keydown", "touchend"].forEach((t) => document.addEventListener(t, once, true)); });
    window.__mallRadioAuto = auto; // local preview / screenshots only
  }
  addEventListener("pagehide", stopAudio);
}
$("sit-up").onclick = () => { if (mall) mall.getUp(); };
$("to-exit").onclick = () => { if (!mall) return; mall.backToExit(); $("lie").textContent = "Lie down"; $("to-exit").hidden = true; };
$("lie").onclick = () => { if (!mall) return; const on = mall.lieDown(!mall.lying); $("lie").textContent = on ? "Get up" : "Lie down"; };

// ---- Run (Bryan t1101u): a toggle, no stamina, 2x walk. Only upstairs and in the garden. t1165u: no cutoff any more. ----
function runUi(p) {
  // Dec 1 2026 (Bryan t1188u): running in the mall too (2.6x walk). Run toggles; Shift held runs on a keyboard.
  const zone = (p.floor === "up" || p.floor === "garden" || p.floor === "mall") && !p.falling && !p.autorun && p.runOK; // runOK is false on the escalator, lying down, sitting, the train, the car
  $("run").hidden = !zone; $("run").setAttribute("aria-pressed", String(!!(mall && mall.running)));
}
// Jump (Dec 1, t1170u): the button on phones (space bar on a keyboard). pointerdown so it works while the stick is held.
$("jump").addEventListener("pointerdown", (e) => { e.preventDefault(); if (mall) mall.jump(); });
$("jump").addEventListener("click", (e) => { if (e.detail === 0 && mall) mall.jump(); }); // keyboard / switch access
$("run").onclick = () => { if (!mall) return; const on = mall.setRun(!mall.running); $("run").setAttribute("aria-pressed", String(on)); };

// ---- upstairs, far out (t1165u): help at 1,000 m, wind past the last barrier, the boost pad, the fall, the landing ----
const AUD = "../audio-fall/";
var sfx = (() => { // short sound effects (Frequency Weaver's originals in audio-fall/) + the looping edge wind
  let ac = null, windSrc = null, windGain = null, windBuf = null, windEl = null; const els = {};
  const files = { boost: "boost-whoosh.mp3", fall: "fall.mp3", boom: "landing-boom.mp3" };
  function ready() { if (ac) { if (ac.state === "suspended") ac.resume().catch(() => {}); return; } try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ac = null; }
    if (ac) fetch(AUD + "wind-loop.ogg").then((r) => r.arrayBuffer()).then((b) => ac.decodeAudioData(b)).then((buf) => { windBuf = buf; if (windWant) windOn(true); }).catch(() => { windBuf = null; }); }
  let windWant = false;
  function windOn(on) { windWant = on;
    if (on) { if (windSrc || (windEl && !windEl.paused)) return;
      if (ac && windBuf) { windGain = ac.createGain(); windGain.gain.value = 0; windGain.connect(ac.destination); windSrc = ac.createBufferSource(); windSrc.buffer = windBuf; windSrc.loop = true; windSrc.connect(windGain); windSrc.start(); windGain.gain.linearRampToValueAtTime(0.9, ac.currentTime + 1.2); }
      else { if (!windEl) { windEl = new Audio(AUD + "wind-loop.mp3"); windEl.loop = true; windEl.volume = 0.9; } const p = windEl.play(); if (p && p.catch) p.catch(() => {}); } } // no OGG here (Safari): the MP3 loops with a tiny seam
    else { if (windSrc) { const s = windSrc, g = windGain; windSrc = null; try { g.gain.linearRampToValueAtTime(0, ac.currentTime + 0.6); setTimeout(() => { try { s.stop(); } catch (e) {} }, 700); } catch (e) {} } if (windEl) windEl.pause(); } }
  function play(k) { let a = els[k]; if (!a) { a = els[k] = new Audio(AUD + files[k]); a.preload = "auto"; } try { a.currentTime = 0; } catch (e) {} const p = a.play(); if (p && p.catch) p.catch(() => {}); }
  return { ready, play, windOn, get wind() { return windWant; }, get windPlaying() { return !!windSrc || !!(windEl && !windEl.paused); } };
})();
["pointerdown", "keydown", "touchend"].forEach((ev) => document.addEventListener(ev, () => sfx.ready(), { capture: true, passive: true }));
var edgeOn = false, edgeHeld = null;
function edgeUi(p) {
  if (typeof sfx === "undefined" || !sfx) return; // (onPlace can run before this part of the page has loaded)
  const up = p.floor === "up";
  $("help-run").hidden = !(up && p.help); $("boost-ask").hidden = !(up && p.onPad && !p.falling);
  const want = up && (p.edge || p.falling); // past the last barrier: the radio stops, only wind (through the fall too)
  if (want !== edgeOn) { edgeOn = want;
    if (want) { const on = [...document.querySelectorAll("#p-listen audio")].find((a) => !a.paused); if (on) { edgeHeld = on; on.pause(); } sfx.windOn(true); }
    else { sfx.windOn(false); radioBack(); } }
}
function radioBack() { const a = edgeHeld; edgeHeld = null; if (a) { const pr = a.play(); if (pr && pr.catch) pr.catch(() => {}); } }
$("help-run").onclick = () => { if (mall && mall.acceptHelp()) $("help-run").hidden = true; };
$("boost-yes").onclick = () => { if (mall && mall.boost()) $("boost-ask").hidden = true; };
// the fall: sponsor ads (approved train promos / what sponsors put up), random, up to three. None: no ad frames at all.
const FALL_LINES = ["This fall was sponsored to you by", "also this one", "and this one"];
var fallTimers = [];
function sponsorAds() {
  const out = []; spots.filter((sp) => sp.owner).forEach((sp) => { const pr = promos[sp.id], lk = looks.get(sp.id) || {};
    const text = (pr && pr.text) || lk.bannerText || "", img = lk.bannerImg || null; if (text || img) out.push({ name: M.spotLabel(sp), text, img, test: !!(pr && pr.test) }); });
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; } return out.slice(0, 3);
}
function fallShow(kind) {
  fallHide(); if (kind !== "boost") sfx.play("fall"); // jumping off on your own: the drop sound (the boost already zipped)
  const ads = sponsorAds(), t0 = kind === "boost" ? 2.6 : 2.0, per = 4.0, msgAt = t0 + ads.length * per + (ads.length ? 0.2 : 1.2), total = msgAt + 2.8;
  if (mall) mall.setFallSeconds(total);
  ads.forEach((ad, i) => fallTimers.push(setTimeout(() => { $("fa-line").textContent = FALL_LINES[i]; $("fa-name").innerHTML = esc(ad.name) + (ad.test ? '<span class="tag-test">TEST</span>' : "");
    $("fa-text").textContent = ad.text; $("fa-text").hidden = !ad.text; const im = $("fa-img"); if (ad.img) { im.src = ad.img; im.hidden = false; } else { im.removeAttribute("src"); im.hidden = true; }
    $("fall-ad").hidden = false; }, (t0 + i * per) * 1000)));
  fallTimers.push(setTimeout(() => { $("fall-ad").hidden = true; $("fall-msg").hidden = false; }, msgAt * 1000));
  window.__mallFall = { ads: ads.length, total }; // local preview / screenshots only
}
function fallHide() { fallTimers.forEach(clearTimeout); fallTimers = []; $("fall-ad").hidden = true; $("fall-msg").hidden = true; }
function landed() { fallHide(); sfx.play("boom"); const b = $("boom"); b.hidden = false; b.classList.remove("go"); void b.offsetWidth; b.classList.add("go"); setTimeout(() => { b.hidden = true; }, 1300); }
window.__mallSfx = sfx; window.__mallEdge = { get on() { return edgeOn; }, get held() { return !!edgeHeld; } }; // local preview / screenshots only
$("z-in").onclick = () => { if (mall) mall.zoomCeiling(1); };
$("z-out").onclick = () => { if (mall) mall.zoomCeiling(-1); };

// ---- the Grimble tour train (v2): rules pop-up on boarding, flashing Disembark, two buttons at each shop stop ----
function trainUi(st) { // st: "boarding" | true (riding) | "eject" | false
  document.body.classList.toggle("on-train", !!st); $("hud-train").hidden = st !== true;
  if (st === "boarding") { panels.forEach((id) => { $(id).hidden = true; }); $("m-rules").hidden = false; }
  if (st !== true) promoUi(null);
  if (!st) $("m-rules").hidden = true;
}
$("m-rules-ok").onclick = () => { $("m-rules").hidden = true; };
$("t-disembark").onclick = () => { if (mall) { $("m-rules").hidden = true; mall.disembark(); } };
var promoSpot = null;
function promoUi(info) {
  promoSpot = info ? info.spotId : null; const card = $("t-promo");
  if (!info) { card.hidden = true; return; }
  const sp = spots.find((z) => z.id === info.spotId), pr = info.promo || promos[info.spotId] || null;
  $("t-promo-h").innerHTML = esc(sp ? M.spotLabel(sp) : "") + (pr && pr.test ? '<span class="tag-test">TEST</span>' : "");
  $("t-promo-txt").textContent = pr ? pr.text : ""; $("t-promo-txt").hidden = !pr; card.hidden = false;
}
$("t-more").onclick = () => { if (!mall || !promoSpot) return; const id = promoSpot; if (mall.trainHearMore(id)) openShopScreen(id); };
$("t-getoff").onclick = () => { if (!mall || !promoSpot) return; mall.trainGetOff(promoSpot); };

// ---- the shop screen ("Stay here and hear more"): what the owner set up. Every link opens in a new window.
// The radio pauses while their podcast episode plays and picks up again when it stops. ----
var podcastHeld = null;
function hostOf(u) { try { return new URL(u).host.replace(/^www\./, ""); } catch (e) { return u; } }
function radioResume() { const a = podcastHeld; podcastHeld = null; if (a) { const p = a.play(); if (p && p.catch) p.catch(() => {}); } }
async function openShopScreen(spotId) {
  const sp = spots.find((z) => z.id === spotId); if (!sp) return;
  const scr = sp.owner ? await M.api.shopScreen(sp.owner) : null, body = $("m-shop-body"); body.innerHTML = "";
  $("m-shop-h").textContent = M.spotLabel(sp);
  if (!scr) { /* nothing set up: the screen stays blank */ }
  else {
    if (scr.podcast) {
      const au = document.createElement("audio"); au.controls = true; au.preload = "none"; au.src = scr.podcast; au.id = "shop-podcast";
      au.addEventListener("play", () => { const on = [...document.querySelectorAll("#p-listen audio")].find((a) => !a.paused); if (on) { podcastHeld = on; on.pause(); } });
      au.addEventListener("pause", radioResume); au.addEventListener("ended", radioResume); body.appendChild(au); }
    const links = document.createElement("div"); links.className = "links";
    const add = (url, label) => { const a = document.createElement("a"); a.href = url; a.target = "_blank"; a.rel = "noopener noreferrer"; a.textContent = label || hostOf(url); links.appendChild(a); };
    if (scr.website) add(scr.website, hostOf(scr.website));
    (scr.links || []).forEach((l) => add(l.url, l.label));
    if (links.children.length) body.appendChild(links);
  }
  $("m-shop").hidden = false;
}
function closeShopScreen() { const au = $("shop-podcast"); if (au) au.pause(); $("m-shop").hidden = true; $("m-shop-body").innerHTML = ""; }
$("m-shop-x").onclick = closeShopScreen;
// if a radio station is started while the podcast plays, the podcast stops
document.addEventListener("play", (e) => { if (e.target && e.target.closest && e.target.closest("#p-listen")) { const au = $("shop-podcast"); if (au && !au.paused) { podcastHeld = null; au.pause(); } } }, true);
window.__mallTrain = { openShopScreen, promos, loadPromos }; // local preview / screenshots only

// ---- the Arcade (Dec 1 2026, Bryan t1173u): the game fills the screen over the mall. Close puts you back at the cabinet.
// While a game is open the mall stops moving and drawing, and the radio pauses (it picks up again on Close). ----
var gameHeld = null;
function openGame(g) {
  if (!g || !g.src || !mall) return; menuOpen(false); radioOpen(false); panels.forEach((id) => { $(id).hidden = true; });
  const on = [...document.querySelectorAll("#p-listen audio")].find((a) => !a.paused); if (on) { gameHeld = on; on.pause(); }
  mall.setPaused(true); $("arcade-ov-h").textContent = g.label; const f = $("arcade-ov-f"); f.title = g.label; f.src = g.src; $("arcade-ov").hidden = false;
  try { $("arcade-ov-x").focus(); } catch (e) {}
}
function closeGame() {
  const f = $("arcade-ov-f"); f.src = "about:blank"; $("arcade-ov").hidden = true; if (mall) mall.setPaused(false);
  const a = gameHeld; gameHeld = null; if (a) { const pr = a.play(); if (pr && pr.catch) pr.catch(() => {}); }
}
$("arcade-ov-x").onclick = closeGame;
$("arcade-ov-f").addEventListener("load", () => { const f = $("arcade-ov-f");
  try { const d = f.contentDocument; if (d && d.head && f.src !== "about:blank") { const st = d.createElement("style"); st.textContent = ".desks-bar{display:none!important}"; d.head.appendChild(st); } } catch (e) {} // the game page's own "Back to the Desks" bar would leave the mall from inside the frame
  try { if (!$("arcade-ov").hidden) f.contentWindow.focus(); } catch (e) {} });
window.__mallArcade = { openGame, closeGame }; // local preview / screenshots only

// ===================== Dec 1 2026 NEM build (Bryan t1188u-t1211u) =====================
// ---- the car: Get out, Cruise the loop ----
function carUi(on) { document.body.classList.toggle("in-car", !!on); $("hud-car").hidden = !on; $("car-cruise").setAttribute("aria-pressed", "false"); $("car-cruise").textContent = "Cruise the loop"; }
$("car-out").onclick = () => { if (mall) mall.carOut(); };
$("car-cruise").onclick = () => { if (!mall) return; const on = mall.cruise(!mall.car.cruise); $("car-cruise").setAttribute("aria-pressed", String(on)); $("car-cruise").textContent = on ? "Stop cruising" : "Cruise the loop"; };
setInterval(() => { if (mall && mall.car.on && !mall.car.cruise && $("car-cruise").getAttribute("aria-pressed") === "true") { $("car-cruise").setAttribute("aria-pressed", "false"); $("car-cruise").textContent = "Cruise the loop"; } }, 500);

// ---- the Multiplex: sit down at a screen, what is playing opens over the mall (radio pauses, like the Arcade) ----
var theaterRows = [], theaterHeld = null, theaterTimer = null;
function openTheater(o) {
  if (!mall || !TH) return; const n = o.screen; menuOpen(false); radioOpen(false); panels.forEach((id) => { $(id).hidden = true; });
  const nn = TH.nowNext(theaterRows, n, Date.now()), stage = $("theater-stage"); stage.innerHTML = ""; $("theater-ov-h").textContent = "Screen " + n;
  if (nn.now) { const r = nn.now.row, k = TH.parse(r.url); $("theater-ov-h").textContent = "Screen " + n + " \u00b7 " + r.title;
    const on = [...document.querySelectorAll("#p-listen audio")].find((a) => !a.paused); if (on) { theaterHeld = on; on.pause(); }
    if (k.kind === "video") { const v = document.createElement("video"); v.src = k.src; v.controls = true; v.autoplay = true; v.playsInline = true; v.addEventListener("loadedmetadata", () => { try { if (nn.now.offset && isFinite(v.duration) && nn.now.offset < v.duration) v.currentTime = nn.now.offset; } catch (e) {} }); stage.appendChild(v); }
    else if (k.kind !== "bad") { const f = document.createElement("iframe"); f.src = k.embed(nn.now.offset); f.title = r.title; f.allow = "autoplay; fullscreen; encrypted-media; picture-in-picture"; f.allowFullscreen = true; f.referrerPolicy = "strict-origin-when-cross-origin"; stage.appendChild(f); }
    else stage.innerHTML = '<div class="empty"><b>This link can\'t play here</b>Bryan can fix it in Office Admin.</div>';
  } else stage.innerHTML = '<div class="empty"><b>Nothing is playing on Screen ' + n + " right now</b>" + (nn.next ? "Next: " + esc(nn.next.row.title) + " at " + esc(TH.fmt(nn.next.start)) : "Nothing scheduled yet. Check the board in the lobby.") + "</div>";
  mall.setPaused(true); $("theater-ov").hidden = false; try { $("theater-ov-x").focus(); } catch (e) {}
  clearTimeout(theaterTimer); if (nn.now) theaterTimer = setTimeout(() => { if (!$("theater-ov").hidden) openTheater(o); }, Math.max(5000, nn.now.end - Date.now() + 500)); // the next showing takes over when this one ends
  window.__mallTheaterOpen = { screen: n, kind: nn.now ? TH.parse(nn.now.row.url).kind : null, offset: nn.now ? nn.now.offset : null }; // local preview / screenshots only
}
function closeTheater() { clearTimeout(theaterTimer); $("theater-stage").innerHTML = ""; $("theater-ov").hidden = true; if (mall) { mall.setPaused(false); mall.getUp(); }
  const a = theaterHeld; theaterHeld = null; if (a) { const pr = a.play(); if (pr && pr.catch) pr.catch(() => {}); } }
$("theater-ov-x").onclick = closeTheater;

// ---- Leave a message (every shop and booth). Honeypot + time check here; the database rate-limits too. ----
var leadFor = null, leadOpenedAt = 0;
function openLead(o) {
  if (!LEADS) return; leadFor = o; leadOpenedAt = Date.now(); const sp = spots.find((z) => z.id === o.spot);
  $("m-lead-h").textContent = "Leave a message: " + (o.label || LEADS.spotLabel(o.spot));
  $("lead-to").textContent = (sp && sp.owner) || o.owner ? "It goes to the people in this spot." : "Nobody is in this spot yet, so it goes to the mall office.";
  ["lead-name", "lead-email", "lead-phone", "lead-msg", "lead-website"].forEach((id) => { $(id).value = ""; }); $("lead-err").textContent = ""; $("lead-send").disabled = false; $("lead-send").textContent = "Send";
  if (mall) mall.setPaused(true); $("m-lead").hidden = false; try { $("lead-name").focus(); } catch (e) {}
}
function closeLead() { $("m-lead").hidden = true; leadFor = null; if (mall && $("theater-ov").hidden && $("arcade-ov").hidden) mall.setPaused(false); }
$("lead-x").onclick = closeLead;
$("lead-form").addEventListener("submit", async (e) => {
  e.preventDefault(); if (!leadFor || !LEADS) return; const btn = $("lead-send"); $("lead-err").textContent = ""; btn.disabled = true; btn.textContent = "Sending\u2026";
  try { await LEADS.api.send({ spot: leadFor.spot, name: $("lead-name").value, email: $("lead-email").value, phone: $("lead-phone").value, message: $("lead-msg").value, website: $("lead-website").value, elapsed: Date.now() - leadOpenedAt });
    btn.textContent = "Sent"; $("lead-err").textContent = ""; $("lead-to").textContent = "Thanks. Your message was sent."; const tok = leadOpenedAt; setTimeout(() => { if (leadOpenedAt === tok) closeLead(); }, 1400);
  } catch (err) { btn.disabled = false; btn.textContent = "Send"; $("lead-err").textContent = /rate|too many/i.test(String(err.message)) ? "Too many messages from here. Please try again a little later." : String(err.message || "That didn't send. Please try again."); }
});

// ---- the restroom signs: look, then download a PNG for your own bathroom ----
var signOpen = null;
function openSign(sg) { signOpen = sg; drawSign($("sign-cv").getContext("2d"), 900, 600, sg); $("m-sign").hidden = false; }
$("sign-dl").onclick = () => { if (signOpen) downloadSign(signOpen); };
$("sign-x").onclick = () => { $("m-sign").hidden = true; };
window.__mallNem = { openLead, openTheater, closeTheater, openSign, askTeleport, get theaterRows() { return theaterRows; } }; // local preview / screenshots only
