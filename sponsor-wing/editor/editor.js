// Drag-and-drop editors. LOCAL BUILD (mock store in this browser; live is not set up).
//   ?kind=office  the normal employee office: pick one of the desks that already exist, move it, up to five hangings.
//   ?kind=shop    a sponsor's spot: required banner, the front little area (Moth designs it later), their pictures.
import { THREE, makeKit, plate } from "../kit3d.js";
const A = window.DesksAccess, M = window.DesksMall, esc = A.esc, $ = (s) => document.querySelector(s);
const me = await A.ready, kind = new URLSearchParams(location.search).get("kind") === "shop" ? "shop" : "office";
const out = $("#out"), settings = await M.api.settings();
const holdOn = kind === "office" ? settings.hold_office_uploads : settings.hold_shop_uploads;
$("#title").textContent = kind === "office" ? "Your office" : "Your shop";
document.title = $("#title").textContent + " · The Gremlin Desks";

if (kind === "office" && !M.officeAccess(me)) { out.innerHTML = '<section class="card"><h2>This editor is for people with a desk</h2><p>Employees and investors with a desk office can set up their office here.</p></section>'; throw 0; }
if (kind === "shop" && !M.isSponsor(me)) { out.innerHTML = '<section class="card"><h2>This editor is for sponsors</h2><p>Bryan turns this on for a sponsor account.</p></section>'; throw 0; }

const spots = await M.api.spots(), mySpot = spots.find((s) => s.owner === me.user_id);
let model = kind === "office" ? await M.api.office(me.user_id) : await M.api.shop(me.user_id);
let pics = (await M.api.uploadsFor(me.user_id, me)).filter((u) => u.kind === kind);
const MAX = kind === "office" ? M.MAX_HANGINGS : M.MAX_SHOP_ITEMS;
const SLOTS = kind === "office"
  ? [["back", 0], ["back", 1], ["back", 2], ["left", 0], ["left", 1], ["right", 0], ["right", 1]].map(([w, i]) => ({ id: w + "-" + i, wall: w, i }))
  : [0, 1, 2, 3, 4].map((i) => ({ id: "back-" + i, wall: "back", i }));
const placed = () => (kind === "office" ? model.hangings : model.items);
function slotOf(upId) { const h = placed().find((x) => x.upload === upId); return h ? h.slot : null; }

function render() {
  const statusLine = holdOn ? "Bryan's check is on: new pictures wait for him before anyone else sees them." : "New pictures show right away.";
  const myPics = pics.map((u) => '<div class="pic" data-pic="' + u.id + '"><img src="' + u.data + '" alt="Your picture"><div class="' + (u.status === "showing" ? "" : "w") + '">' + (u.status === "showing" ? "Showing" : "Waiting for Bryan") + "</div>" + (slotOf(u.id) ? "<div>On the wall</div>" : "") + '<button type="button" data-del="' + u.id + '">Take down</button></div>').join("");
  let h = "";
  if (kind === "shop") {
    h += '<p>' + (mySpot ? "Your spot: <b>" + esc(M.spotLabel(mySpot)) + "</b>." : "Bryan hasn't put you in a spot yet. You can still get your shop ready.") + "</p>";
  }
  h += '<div class="ed"><div class="box"><h2 style="margin-top:0">Move things around</h2>';
  if (kind === "office") {
    h += "<h3>Desk</h3>" + M.DESK_TYPES.map((d) => '<label class="r"><input type="radio" name="desk" value="' + d.key + '"' + (model.desk === d.key ? " checked" : "") + "> " + esc(d.label) + "</label>").join("") +
      '<p class="small">These are the desks already in the employee office. Drag the desk on the plan.</p>';
  }
  h += '<div class="plan' + (kind === "shop" ? " shop" : "") + '" id="plan">';
  SLOTS.forEach((s) => { const pos = slotPos(s), up = placed().find((x) => x.slot === s.id), u = up && pics.find((p) => p.id === up.upload);
    h += '<div class="slot" data-slot="' + s.id + '" style="left:' + pos.l + "%;top:" + pos.t + '%">' + (u ? '<img src="' + u.data + '" alt="">' : "Wall") + "</div>"; });
  if (kind === "office") { const dp = model.deskPos || { x: 0, z: 0.4 }; h += '<div class="desk" id="desk" style="left:' + (50 + dp.x / 4 * 100 - 24) + "%;top:" + (8 + dp.z / 4 * 100) + '%">' + esc((M.DESK_TYPES.find((d) => d.key === model.desk) || M.DESK_TYPES[0]).label) + "</div>"; }
  else h += '<div class="front">Front little area. Moth designs this from what you tell Bryan.</div>';
  h += "</div><p class=\"small\">Drag a picture from below onto a wall spot. Drag it off the plan to take it off the wall.</p>";
  h += "<h3>Your pictures (" + placed().length + " of " + MAX + " on the wall)</h3><div class=\"tray\" id=\"tray\">" + (myPics || '<span class="small">No pictures yet.</span>') + "</div>" +
    '<label class="da-btn ghost" style="display:inline-block">Upload a picture<input type="file" id="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden></label>' +
    '<p class="small">' + statusLine + " Bryan can take anything down, and it's deleted.</p></div>";
  h += '<div class="box">';
  if (kind === "office") h += '<h2 style="margin-top:0">Preview</h2><canvas id="prev"></canvas><p class="small">A local look at your office with the desk and hangings you picked. The live employee office (Clock in) is not changed by this build.</p>';
  else {
    const b = model.banner || {}, hasBanner = !!(String(b.text || "").trim() || b.upload);
    h += '<h2 style="margin-top:0">Banner <span class="' + (hasBanner ? "ok" : "req") + '">' + (hasBanner ? "set" : "required") + "</span></h2>" +
      '<p class="small">Every shop has a banner hanging above the front. Type your shop\'s words, or use one of your pictures.</p>' +
      '<label>Banner words<input type="text" id="btext" maxlength="60" value="' + esc(b.text || "") + '"></label>' +
      '<p><label>Or a picture <select id="bpic"><option value="">No picture</option>' + pics.map((u, i) => '<option value="' + u.id + '"' + (b.upload === u.id ? " selected" : "") + ">Picture " + (i + 1) + (u.status === "showing" ? "" : " (waiting for Bryan)") + "</option>").join("") + "</select></label></p>" +
      '<h2>What you want it to look like</h2><p class="small">Tell Bryan in your own words. Moth designs your front area from this, then you can move your things around.</p>' +
      '<textarea id="look" rows="6" maxlength="2000">' + esc(model.look_request || "") + "</textarea>";
  }
  h += '<p style="margin-top:1rem"><button class="da-btn" type="button" id="save">Save</button> <span id="msg" class="small" aria-live="polite"></span></p>' +
    (M.isLocal ? '<p class="small"><b>Local preview only.</b> Saved in this browser, not on Desks.</p>' : "") + "</div></div>";
  out.innerHTML = h; wire(); if (kind === "office") preview();
}
function slotPos(s) {
  if (kind === "shop") return { l: 4 + s.i * 19, t: 4 };
  if (s.wall === "back") return { l: 9 + s.i * 30, t: 2 };
  return { l: s.wall === "left" ? 1 : 84, t: 30 + s.i * 30 };
}
function wire() {
  const plan = $("#plan");
  $("#file").onchange = async (e) => { const f = e.target.files[0]; if (!f) return; try { const u = await M.api.upload(kind, f); pics.push(u); render(); } catch (err) { $("#msg").textContent = err.message; } };
  out.querySelectorAll("[data-del]").forEach((b) => b.onclick = async () => { await M.api.removeUpload(b.dataset.del); pics = pics.filter((p) => p.id !== b.dataset.del);
    if (kind === "office") model.hangings = model.hangings.filter((x) => x.upload !== b.dataset.del); else { model.items = model.items.filter((x) => x.upload !== b.dataset.del); if (model.banner && model.banner.upload === b.dataset.del) model.banner.upload = null; } render(); });
  out.querySelectorAll('input[name="desk"]').forEach((r) => r.onchange = () => { model.desk = r.value; render(); });
  if ($("#btext")) $("#btext").oninput = (e) => { model.banner = Object.assign({}, model.banner, { text: e.target.value }); };
  if ($("#bpic")) $("#bpic").onchange = (e) => { model.banner = Object.assign({}, model.banner, { upload: e.target.value || null }); render(); };
  if ($("#look")) $("#look").oninput = (e) => { model.look_request = e.target.value; };
  // drag pictures (from the tray or a wall spot) onto wall spots
  const startDrag = (upId, e) => {
    e.preventDefault(); const src = pics.find((p) => p.id === upId); if (!src) return;
    const g = document.createElement("img"); g.src = src.data; g.className = "ghost-drag"; document.body.appendChild(g);
    const move = (ev) => { g.style.left = ev.clientX - 40 + "px"; g.style.top = ev.clientY - 30 + "px"; out.querySelectorAll(".slot").forEach((s) => s.classList.toggle("over", s === document.elementFromPoint(ev.clientX, ev.clientY)?.closest(".slot"))); };
    const up = (ev) => { removeEventListener("pointermove", move); removeEventListener("pointerup", up); g.remove();
      const t = document.elementFromPoint(ev.clientX, ev.clientY), slot = t && t.closest(".slot"), onPlan = t && t.closest("#plan");
      let list = placed().filter((x) => x.upload !== upId);
      if (slot) { list = list.filter((x) => x.slot !== slot.dataset.slot); if (list.length >= MAX) { $("#msg").textContent = "Up to " + MAX + " on the wall."; render(); return; } list.push({ upload: upId, slot: slot.dataset.slot }); }
      else if (onPlan) { render(); return; }
      if (kind === "office") model.hangings = list; else model.items = list; render(); };
    addEventListener("pointermove", move); addEventListener("pointerup", up); move(e);
  };
  out.querySelectorAll("[data-pic]").forEach((el) => el.addEventListener("pointerdown", (e) => { if (e.target.closest("button")) return; startDrag(el.dataset.pic, e); }));
  out.querySelectorAll(".slot").forEach((el) => el.addEventListener("pointerdown", (e) => { const h = placed().find((x) => x.slot === el.dataset.slot); if (h) startDrag(h.upload, e); }));
  // drag the desk
  const desk = $("#desk"); if (desk) desk.addEventListener("pointerdown", (e) => { e.preventDefault(); const r = plan.getBoundingClientRect();
    const move = (ev) => { const fx = Math.max(0.26, Math.min(0.74, (ev.clientX - r.left) / r.width)), fz = Math.max(0.18, Math.min(0.72, (ev.clientY - r.top) / r.height));
      desk.style.left = (fx * 100 - 24) + "%"; desk.style.top = (fz * 100 - 11) + "%"; model.deskPos = { x: +((fx - 0.5) * 4).toFixed(2), z: +((fz - 0.19) * 4).toFixed(2) }; };
    const up = () => { removeEventListener("pointermove", move); removeEventListener("pointerup", up); render(); }; addEventListener("pointermove", move); addEventListener("pointerup", up); });
  $("#save").onclick = async () => { try { if (kind === "office") await M.api.saveOffice(model); else await M.api.saveShop(model); $("#msg").textContent = "Saved."; } catch (e) { $("#msg").textContent = e.message; } };
}
// local 3D look at the office: same 4 m cubicle walls as the employee office, the picked existing desk, the hangings
let prevR = null;
function preview() {
  const cv = $("#prev"); if (!cv) return; if (prevR) prevR.dispose();
  const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true }); prevR = r; r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping;
  const w = cv.clientWidth, h = cv.clientHeight; r.setSize(w, h, false);
  const sc = new THREE.Scene(); sc.background = new THREE.Color("#dcd6c6"); sc.add(new THREE.HemisphereLight("#fff6e6", "#7d8a6e", 1.25)); const sun = new THREE.DirectionalLight("#fff1d6", 1.1); sun.position.set(6, 10, 4); sc.add(sun); sc.add(new THREE.AmbientLight("#ffffff", 0.25));
  const K = makeKit(sc); K.floorPoly([[-2, 0], [2, 0], [2, 4], [-2, 4]], "#b08a62"); K.wallSeg(-2, 0, 2, 0); K.wallSeg(-2, 0, -2, 4); K.wallSeg(2, 0, 2, 4); K.lightPanel(0, 2);
  K.box(0, 1.5, 0.07, 3.9, 2.98, 0.02, K.mat("#cfdcc4")); // the office's default "sage" accent wall
  const g = new THREE.Group(); g.position.set(model.deskPos?.x || 0, 0, (model.deskPos?.z || 0.4) - 0.4); sc.add(g); (K.DESKS[model.desk] || K.DESKS["office-desk"])(g);
  const loader = new THREE.TextureLoader();
  (model.hangings || []).forEach((hg) => { const u = pics.find((p) => p.id === hg.upload); if (!u) return; const s = SLOTS.find((x) => x.id === hg.slot); if (!s) return;
    const fg = new THREE.Group(); if (s.wall === "back") { fg.position.set(-1.2 + s.i * 1.2, 1.75, 0.1); } else { fg.position.set(s.wall === "left" ? -1.93 : 1.93, 1.7, 1.2 + s.i * 1.4); fg.rotation.y = s.wall === "left" ? Math.PI / 2 : -Math.PI / 2; } sc.add(fg);
    loader.load(u.data, (t) => { t.colorSpace = THREE.SRGBColorSpace; K.hangPicture(fg, t, Math.max(0.6, Math.min(1.5, u.w / u.h)), 0.55); r.render(sc, cam); }); });
  const cam = new THREE.PerspectiveCamera(62, w / h, 0.1, 50); cam.position.set(0, 1.9, 4.6); cam.lookAt(0, 1.0, 0.6);
  r.render(sc, cam); setTimeout(() => r.render(sc, cam), 300);
}
render();
