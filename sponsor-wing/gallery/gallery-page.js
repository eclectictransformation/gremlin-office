// Art gallery page wiring. LOCAL BUILD (Bryan's go: t1154u). Anyone can walk the gallery.
import { webglOK, startGallery, G, sectionGeom } from "./gallery3d.js";

const $ = (id) => document.getElementById(id);
const A = window.DesksAccess, GL = window.DesksGallery, esc = A.esc;
const qs = new URLSearchParams(location.search);
const demo = GL.isLocal && ["localhost", "127.0.0.1"].includes(location.hostname);
document.addEventListener("contextmenu", (e) => { if (!e.target.closest("input,textarea,a")) e.preventDefault(); });
document.addEventListener("dragstart", (e) => e.preventDefault());

const data = await GL.api.showing();
$("ex-tag").hidden = !GL.isLocal;
$("empty").hidden = (data.pieces || []).length > 0;
try { const me = await GL.api.me(); $("studio-link").hidden = !me; } catch (e) {}
const artists = new Map((data.artists || []).map((a) => [a.id, a]));

if (!webglOK()) {
  $("nogl").hidden = false;
  $("nogl").innerHTML = "<h1>The art gallery</h1><p>This device can't draw the 3D gallery. Here is what is on the walls.</p>" +
    (data.pieces || []).map((p) => { const a = artists.get(p.artist); return "<p><button class=\"da-btn ghost\" type=\"button\" data-p=\"" + esc(p.id) + "\">" + esc(p.title || "Untitled") + (a ? " \u00b7 " + esc(a.name) : "") + "</button></p>"; }).join("");
  $("nogl").querySelectorAll("[data-p]").forEach((b) => (b.onclick = () => openViewer(data.pieces.find((p) => p.id === b.dataset.p))));
}
const gal = webglOK() ? startGallery($("gal"), {
  data, demo,
  onPiece: (p) => openViewer(p),
  onActions: (acts) => { const box = $("acts"); box.innerHTML = ""; acts.forEach((a) => { const b = document.createElement("button"); b.className = "da-btn"; b.type = "button"; b.textContent = a.label; b.onclick = a.run; box.appendChild(b); }); },
  onPlace: (fl) => { $("where").textContent = fl === "loft" ? "Loft" : "Ground floor"; },
}) : null;
window.__gallery = gal; // local preview / screenshots only

// ---- full-screen viewer + side card ----
let current = null;
const initial = (s) => esc(String(s || "?").trim()[0] || "?").toUpperCase();
function avatar(el, a) { if (a && a.avatar) { el.style.backgroundImage = "url(\"" + a.avatar.replace(/"/g, "%22") + "\")"; el.textContent = ""; } else { el.style.backgroundImage = ""; el.innerHTML = initial(a && a.name); } }
function hostOf(u) { try { return new URL(u).hostname.replace(/^www\./, ""); } catch (e) { return u; } }
function links(box, a) {
  box.innerHTML = "";
  const add = (url, label) => { if (!GL.cleanUrl(url)) return; const x = document.createElement("a"); x.href = url; x.target = "_blank"; x.rel = "noopener noreferrer"; x.textContent = label || hostOf(url); box.appendChild(x); };
  if (a && a.website) add(a.website, "Website");
  ((a && a.socials) || []).forEach((l) => add(l.url, l.label || hostOf(l.url)));
}
function openViewer(p) {
  if (!p) return; current = p; const a = artists.get(p.artist);
  $("v-art").style.backgroundImage = p.src ? "url(\"" + String(p.src).replace(/"/g, "%22") + "\")" : "";
  $("v-glare").hidden = !p.glare;
  avatar($("v-av"), a); $("v-artist").textContent = a ? a.name : ""; $("v-title").textContent = p.title || "Untitled";
  $("v-bio").textContent = (a && a.bio) || ""; $("v-bio").hidden = !(a && a.bio); links($("v-links"), a);
  $("v-more").hidden = !a; $("viewer").hidden = false; fitArt(p); $("v-close").focus();
}
// size the art box to the piece's own shape so the glare sits on the picture only
function fitArt(p) { const st = $("v-stage"), f = $("v-fit"), r = st.getBoundingClientRect(), ar = (p.width || 4) / (p.height || 3);
  let w = r.width, h = w / ar; if (h > r.height) { h = r.height; w = h * ar; } f.style.width = w + "px"; f.style.height = h + "px"; }
addEventListener("resize", () => { if (current) fitArt(current); });
function closeViewer() { $("viewer").hidden = true; current = null; }
$("v-close").onclick = closeViewer;
addEventListener("keydown", (e) => { if (e.key === "Escape") { if (!$("p-artist").hidden) $("p-artist").hidden = true; else if (!$("viewer").hidden) closeViewer(); } });
$("v-hide").onclick = () => { const c = $("v-card"), min = !c.classList.contains("min"); c.classList.toggle("min", min); $("v-hide").textContent = min ? "About" : "Hide"; $("v-hide").setAttribute("aria-expanded", String(!min)); };

// ---- more about the artist: short bio, piece count, and a button that highlights their pieces and guides you ----
let panelArtist = null;
function openArtist(id) {
  const a = artists.get(id); if (!a) return; panelArtist = id;
  $("a-name").textContent = a.name; avatar($("a-av"), a);
  $("a-count").textContent = a.count === 1 ? "1 piece in the gallery" : (a.count || 0) + " pieces in the gallery";
  $("a-bio").textContent = a.bio || ""; $("a-bio").hidden = !a.bio; links($("a-links"), a);
  $("a-show").disabled = !a.count; $("p-artist").hidden = false;
}
$("v-more").onclick = () => current && openArtist(current.artist);
$("a-close").onclick = () => ($("p-artist").hidden = true);
let guiding = null;
$("a-show").onclick = () => {
  if (!gal || !panelArtist) return; guiding = panelArtist; gal.highlight(guiding);
  $("p-artist").hidden = true; closeViewer(); $("hud-guide").hidden = false; mapFloor = (gal.guide() || {}).floor || gal.floor; showPanel("p-map");
};
$("guide-stop").onclick = () => { guiding = null; gal && gal.highlight(null); $("hud-guide").hidden = true; drawMap(); };
setInterval(() => {
  if (!guiding || !gal) return; const g = gal.guide(); if (!g) return;
  $("guide-arrow").style.transform = "rotate(" + (-g.rel) + "rad)";
  const a = artists.get(guiding);
  $("guide-txt").textContent = (a ? a.name + ": " : "") + (g.sameFloor ? "nearest piece " + g.dist + " m" : "nearest piece is " + (g.floor === "loft" ? "up on the loft" : "down on the ground floor") + " (take the stairs)");
}, 200);

// ---- map + places ----
const panels = ["p-map", "p-list"];
function showPanel(id) { panels.forEach((p) => ($(p).hidden = p !== id)); if (id === "p-map") drawMap(); }
$("b-map").onclick = () => ($("p-map").hidden ? showPanel("p-map") : ($("p-map").hidden = true));
$("b-list").onclick = () => ($("p-list").hidden ? showPanel("p-list") : ($("p-list").hidden = true));
document.querySelectorAll("[data-close]").forEach((b) => (b.onclick = () => (b.closest(".panel").hidden = true)));
let mapFloor = "ground";
const setMapFloor = (f) => { mapFloor = f; $("map-ground").setAttribute("aria-pressed", String(f === "ground")); $("map-loft").setAttribute("aria-pressed", String(f === "loft"));
  $("map-ground").className = "da-btn" + (f === "ground" ? "" : " ghost"); $("map-loft").className = "da-btn" + (f === "loft" ? "" : " ghost"); drawMap(); };
$("map-ground").onclick = () => setMapFloor("ground"); $("map-loft").onclick = () => setMapFloor("loft");
let xf = null;
function drawMap() {
  const cv = $("map-cv"), g = cv.getContext("2d"), Wc = cv.width, Hc = cv.height; g.clearRect(0, 0, Wc, Hc);
  $("map-ground").className = "da-btn" + (mapFloor === "ground" ? "" : " ghost"); $("map-loft").className = "da-btn" + (mapFloor === "loft" ? "" : " ghost");
  const s = Math.min((Wc - 40) / (G.x1 - G.x0), (Hc - 40) / (G.z1 - G.z0)), ox = Wc / 2 - s * (G.x0 + G.x1) / 2, oz = Hc / 2 - s * (G.z0 + G.z1) / 2, P = (x, z) => [ox + x * s, oz + z * s]; xf = { s, ox, oz };
  const rect = (x0, z0, x1, z1, fill) => { const [a, b] = P(x0, z0), [c, d] = P(x1, z1); g.fillStyle = fill; g.fillRect(a, b, c - a, d - b); g.strokeStyle = "#1A1A18"; g.lineWidth = 2; g.strokeRect(a, b, c - a, d - b); };
  rect(G.x0, G.z0, G.x1, G.z1, mapFloor === "ground" ? "#e6dfcf" : "#cfc8b8");
  if (mapFloor === "loft") { rect(G.x0, G.z0, G.x0 + G.balc, G.z1, "#e6dfcf"); rect(G.x1 - G.balc, G.z0, G.x1, G.z1, "#e6dfcf"); rect(G.x0 + G.balc, G.bridge.z0, G.x1 - G.balc, G.z1, "#e6dfcf"); rect(G.landing.x0, G.landing.z0, G.landing.x1, G.landing.z1, "#e6dfcf");
    const [ax, ay] = P(0, -8); g.fillStyle = "#6b6558"; g.font = "bold 15px system-ui"; g.textAlign = "center"; g.fillText("open to the floor below", ax, ay); }
  else { G.events.forEach((e, i) => { const [x, y] = P(e.x, e.z); g.fillStyle = e.color; g.beginPath(); g.arc(x, y, e.r * s, 0, 7); g.fill(); g.stroke(); const lab = (data.events || []).find((z) => z.id === e.id);
      g.fillStyle = "#1A1A18"; g.font = "bold 13px system-ui"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText((lab && lab.label) || "Event area " + (i + 1), x, y); });
    G.plinths.forEach((p) => rect(p.x - 0.5, p.z - 0.5, p.x + 0.5, p.z + 0.5, "#fff")); }
  { const st = G.stair; rect(st.x0, st.zTop, st.x1, st.zBot, "#c9a57a"); const [x, y] = P((st.x0 + st.x1) / 2, (st.zTop + st.zBot) / 2); g.fillStyle = "#1A1A18"; g.font = "bold 12px system-ui"; g.textAlign = "center"; g.fillText("Stairs", x, y); }
  // walls: numbered sections on this floor + the centerpiece wall
  const hiIds = new Set(guiding ? (data.pieces || []).filter((p) => p.artist === guiding).map((p) => p.section) : []);
  (data.sections || []).forEach((sc) => {
    const sg = sectionGeom(sc.id); if (sc.id !== "c-1" && sg.floor !== mapFloor) return;
    const [x, y] = sc.id === "c-1" ? P(0, G.z0 + 0.6) : P(sg.x + sg.nx * 0.6, sg.z); const w = sc.id === "c-1" ? sg.w * s : 18, h = sc.id === "c-1" ? 18 : 4.6 * s;
    g.fillStyle = hiIds.has(sc.id) ? "#B8775A" : sc.artist ? "#54664A" : "#a39d8f"; g.fillRect(x - w / 2, y - h / 2, w, h);
    g.fillStyle = "#fff"; g.font = "bold 12px system-ui"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(sc.id === "c-1" ? "Centerpiece wall" : sc.id.split("-")[1], x, y);
  });
  { const [x, y] = P(0, G.z1 - 0.2); g.fillStyle = "#3A4A33"; g.font = "bold 13px system-ui"; g.textAlign = "center"; g.fillText("Way in", x, y - 6); }
  if (gal) { const st = gal.state(); if (st.floor === mapFloor) { const [x, y] = P(st.x, st.z); g.fillStyle = "#B8775A"; g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill(); g.strokeStyle = "#1A1A18"; g.stroke();
      g.beginPath(); g.moveTo(x, y); g.lineTo(x - Math.sin(st.yaw) * 20, y - Math.cos(st.yaw) * 20); g.lineWidth = 4; g.stroke(); g.fillStyle = "#1A1A18"; g.font = "bold 13px system-ui"; g.fillText("You", x, y - 16);
      if (guiding) { const near = gal.guide(); if (near && near.sameFloor) { const pc = gal.pieces().filter((p) => p.artist === guiding && (p.y > G.LOFT) === (mapFloor === "loft")).sort((a, b) => Math.hypot(a.x - st.x, a.z - st.z) - Math.hypot(b.x - st.x, b.z - st.z))[0];
        if (pc) { const [tx, ty] = P(pc.x, pc.z); g.setLineDash([8, 6]); g.strokeStyle = "#B8775A"; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.lineTo(tx, ty); g.stroke(); g.setLineDash([]); } } } } }
  $("map-note").textContent = guiding ? "Orange walls have their pieces. Follow the dashed line, or tap a wall to go there." : "Tap a wall to go there.";
}
$("map-cv").addEventListener("click", (e) => {
  if (!gal || !xf) return; const r = e.target.getBoundingClientRect(), k = e.target.width / r.width, x = ((e.clientX - r.left) * k - xf.ox) / xf.s, z = ((e.clientY - r.top) * k - xf.oz) / xf.s;
  let best = null, bd = 4; (data.sections || []).forEach((sc) => { const sg = sectionGeom(sc.id); if (sc.id !== "c-1" && sg.floor !== mapFloor) return; const d = sc.id === "c-1" ? Math.abs(z - G.z0) + Math.max(0, Math.abs(x) - 8) : Math.hypot(sg.x - x, sg.z - z); if (d < bd) { bd = d; best = sc.id; } });
  if (best) { gal.teleport(best); drawMap(); }
});
setInterval(() => { if (!$("p-map").hidden) drawMap(); }, 400);
function drawList() {
  if (!gal) return; const box = $("plist"); box.innerHTML = "";
  ["Ground floor", "Loft"].forEach((grp) => { const h = document.createElement("h3"); h.textContent = grp; box.appendChild(h);
    gal.places.filter((p) => p.group === grp).forEach((p) => { const b = document.createElement("button"); b.type = "button"; b.textContent = p.label; b.onclick = () => { gal.teleport(p.key); $("p-list").hidden = true; }; box.appendChild(b); }); });
}
drawList();

// ---- walk joystick (same feel as the mall: dead zone + ease-in) ----
{
  const joy = $("joy"), knob = $("knob"); let jid = null; const DEAD = 0.2, CURVE = 1.8, shape = (m) => (m <= DEAD ? 0 : Math.pow((m - DEAD) / (1 - DEAD), CURVE));
  const set = (x, y) => { if (gal) { gal.padMove.f = -y; gal.padMove.s = x; } };
  const jmove = (e) => { const r = joy.getBoundingClientRect(); let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2); const m = Math.hypot(dx, dy), max = r.width / 2 - 8;
    if (m > max) { dx *= max / m; dy *= max / m; } const v = shape(Math.min(1, m / max)), l = Math.hypot(dx, dy) || 1; set((dx / l) * v, (dy / l) * v); knob.style.transform = `translate(${dx}px,${dy}px)`; };
  const jend = (e) => { if (e && e.pointerId !== jid) return; jid = null; set(0, 0); knob.style.transform = ""; joy.classList.remove("held"); };
  joy.addEventListener("pointerdown", (e) => { e.preventDefault(); jid = e.pointerId; try { joy.setPointerCapture(e.pointerId); } catch (_) {} joy.classList.add("held"); jmove(e); });
  joy.addEventListener("pointermove", (e) => { if (e.pointerId === jid) jmove(e); });
  joy.addEventListener("pointerup", jend); joy.addEventListener("pointercancel", jend); joy.addEventListener("lostpointercapture", jend);
}
// deep links for the local preview (screenshots): ?at=g-3, ?piece=<id>, ?artist=<id>
if (gal && qs.get("at")) gal.teleport(qs.get("at"));
window.__galleryUI = { openViewer, openArtist, data, showPanel, setMapFloor };
