// Dec 1 2026 NEM build (Bryan t1211u), LOCAL BUILD: the Massage & Wellness wing, the Multiplex (Screen 1-3, Now playing
// signs and board, sit to watch), the restrooms with downloadable signs, automatic walk-in doors, the car and its stand,
// and the NEM logo. Everything is drawn in code (boxes, planes, canvas text); no art files except the NEM logo.
// mall3d.js calls buildWings(ctx) once and wires the result into walking, actions, the loop and the API.
import { THREE, PAL, H, canvasTex, plate } from "./kit3d.js";
import * as L from "./layout.js";
import { SIGNS, drawSign } from "./restroom-signs.js";

// Dec 1 2026 (Bryan, 3:50 PM ET): the NEM logo + "notEverythingMatters.com" on the ceiling of the middle (entrance hub)
// dome, readable from below. The other ceilings stay plain (kept for investors / sponsors).
// To swap in Bryan's higher-res logo: replace the file at NEM_CEILING.logo (same name, PNG with a transparent background,
// the tree + figure art only; the web address is drawn under it in code). Nothing else needs to change.
export const NEM_CEILING = { logo: "brand/nem-ceiling-logo.png", text: "notEverythingMatters.com", r: 4.3, px: 2048 };
export function buildWings(ctx) {
  const { scene, K, actions, places, R, yawTo, ryFace, onLead = () => {}, onTheater = () => {}, onSign = () => {} } = ctx;
  // ---- the hub dome ceiling: NEM logo + web address, a flat disc just under the top of the dome, facing down ----
  const nemCeiling = (() => { if (!ctx.ceilY) return null; const NC = NEM_CEILING, S = NC.px, cv = document.createElement("canvas"); cv.width = cv.height = S; const c = cv.getContext("2d");
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    // The disc is a CircleGeometry, so only the inscribed circle of this square texture is visible. Fit the
    // logo and the address inside that circle with a clear margin (the earlier 80%-wide line at y=0.74 was clipped).
    const draw = (img) => { const cx = S / 2, cy = S / 2, innerR = S / 2 - 56;
      c.clearRect(0, 0, S, S); c.beginPath(); c.arc(cx, cy, S / 2 - 8, 0, Math.PI * 2); c.fillStyle = "#F1EDE2"; c.fill(); c.lineWidth = 16; c.strokeStyle = "#3A4A33"; c.stroke();
      c.beginPath(); c.arc(cx, cy, S / 2 - 44, 0, Math.PI * 2); c.lineWidth = 5; c.strokeStyle = "#B8954A"; c.stroke();
      c.save(); c.beginPath(); c.arc(cx, cy, innerR, 0, Math.PI * 2); c.clip();
      const chord = (y) => 2 * Math.sqrt(Math.max(0, innerR * innerR - (y - cy) * (y - cy)));
      // address in a band below the logo, using the chord at that height minus a 12% side margin
      const textY = cy + innerR * 0.42, textMax = chord(textY) * 0.76;
      c.fillStyle = "#1A1A18"; c.textAlign = "center"; c.textBaseline = "middle";
      const fontOf = (fs) => "bold " + fs + "px Georgia, \"Times New Roman\", \"Liberation Serif\", serif";
      let fs = 88; c.font = fontOf(fs); while (fs > 28 && c.measureText(NC.text).width > textMax) { fs -= 2; c.font = fontOf(fs); }
      const tw = c.measureText(NC.text).width, textTop = textY - fs * 0.7, underlineY = textY + fs * 0.58;
      // logo above the address, shrunk to leave a gap and stay inside the circle
      const logoTop = cy - innerR * 0.84, logoBottom = textTop - 0.03 * S, logoH = logoBottom - logoTop;
      const logoW = Math.min(chord(logoTop), chord(logoBottom)) * 0.82;
      if (img && img.width && logoH > 8) { const k = Math.min(logoW / img.width, logoH / img.height), w = img.width * k, h = img.height * k; c.drawImage(img, cx - w / 2, logoTop + (logoH - h) / 2, w, h); }
      c.fillText(NC.text, cx, textY); c.fillRect(cx - tw / 2, underlineY, tw, Math.max(4, fs * 0.06));
      c.restore(); tex.needsUpdate = true; };
    draw(null); const im = new Image(); im.onload = () => draw(im); im.src = NC.logo;
    const y = ctx.ceilY(NC.r + 0.1, 0) - 0.04, m = new THREE.Mesh(new THREE.CircleGeometry(NC.r, 96), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, side: THREE.FrontSide }));
    m.rotation.x = Math.PI / 2; m.position.set(0, y, 0); m.name = "nem-ceiling"; scene.add(m); return { mesh: m, y, tex }; })(); // rotation.x +90°: faces down, top toward the entrance, so it reads right looking up from the doors
  const { box, plane, wallSeg, floorPoly, lightPanel, plant, mat } = K;
  const solids = [];   // { F, u, v, hu, hv }: boxes in a local frame you can't walk into
  const doors = [];    // automatic doors: { x, z, panels: [{ m, base, dir }], open, slide }
  const picks = [];    // meshes you can click / tap: userData.pick = { kind, ... }
  const group = (p, n, y = 0) => { const g = new THREE.Group(); g.position.set(p[0], y, p[1]); g.rotation.y = ryFace(n[0], n[1]); scene.add(g); return g; };
  const seg = (a, b, gaps) => wallSeg(a[0], a[1], b[0], b[1], gaps || []);
  const alongRy = (d) => -Math.atan2(d[1], d[0]); // a box's x axis along d
  const dist2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  // a canvas texture you can redraw later
  function liveTex(w, h, draw) { const t = canvasTex(w, h, draw); t.redraw = (fn) => { const c = t.image.getContext("2d"); c.clearRect(0, 0, w, h); fn(c, w, h); t.needsUpdate = true; }; return t; }
  function fitText(c, text, max, size, font) { let fs = size; c.font = font.replace("%s", fs); while (fs > 12 && c.measureText(text).width > max) { fs -= 2; c.font = font.replace("%s", fs); } return fs; }
  // ---- automatic sliding doors (walk up and they open; you walk straight through, no clicking) ----
  function autoDoor(p, along, n, w, h, { glass = true, leaves = 2, color = PAL.oak } = {}) {
    const g = group(p, n), M = glass ? new THREE.MeshStandardMaterial({ color: "#cfe3ea", roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.38, depthWrite: false }) : mat(color);
    const frameM = mat(PAL.ink, { metalness: 0.4, roughness: 0.4 }), d = { x: p[0], z: p[1], panels: [], open: 0, slide: leaves === 2 ? w / 2 - 0.05 : w - 0.1 };
    box(0, h + 0.06, 0, w + 0.2, 0.12, 0.16, frameM, g);
    if (leaves === 2) [-1, 1].forEach((k) => { const pg = new THREE.Group(); pg.position.set(k * w / 4, 0, 0); g.add(pg); box(0, h / 2, 0, w / 2 - 0.04, h - 0.02, 0.05, M, pg); box(k * (w / 4 - 0.03), h / 2, 0, 0.05, h, 0.07, frameM, pg); box(-k * (w / 4 - 0.03), h / 2, 0, 0.05, h, 0.07, frameM, pg); d.panels.push({ g: pg, base: k * w / 4, dir: k }); });
    else { const pg = new THREE.Group(); pg.position.set(0, 0, -0.1); g.add(pg); box(0, h / 2, 0, w - 0.04, h - 0.02, 0.05, M, pg); box(w / 2 - 0.12, h * 0.48, 0.04, 0.04, 0.32, 0.05, mat("#c9b27a", { metalness: 0.6, roughness: 0.3 }), pg); d.panels.push({ g: pg, base: 0, dir: 1 }); }
    doors.push(d); return d;
  }
  // the front desk board turns to the next booth's event every 7 s (only when there is more than one)
  function stepDesk() { if (!deskBoard.draw || deskBoard.evs.length < 2) return; const n = Date.now(); if (!deskBoard.t) deskBoard.t = n; if (n - deskBoard.t > 7000) { deskBoard.t = n; deskBoard.i++; deskBoard.draw(deskBoard.i); } } // wall-clock time
  function stepDoors(dt, pos) { stepDesk(); doors.forEach((d) => { const want = Math.hypot(pos.x - d.x, pos.z - d.z) < 3.4 ? 1 : 0; d.open += (want - d.open) * Math.min(1, dt * 5); d.panels.forEach((pn) => { pn.g.position.x = pn.base + pn.dir * d.slide * d.open; }); }); }
  const solidAt = (x, z) => solids.some((s) => { const [u, v] = s.F.uv(x, z); return Math.abs(u - s.u) < s.hu + R && Math.abs(v - s.v) < s.hv + R; });
  const deskBoard = { tex: null, evs: [], draw: null, i: 0, t: 0 };
  const signPlate = (text, sub, w = 512, h = 160, bg) => plate(text, sub, { w, h, bg: bg || PAL.moss });

  // ======================= Massage & Wellness wing =======================
  const WG = L.wellnessGeom(), WF = WG.F, WE = L.WELLNESS;
  const BOOTH_INFO = window.DESKS_MALL_BOOTHS || {}; // booths.js: { "wellness-1": { name, event } }, empty = available
  {
    const w = WG.w, g = WG.g, hv = WG.hv, La = dist2(w.a, w.b);
    seg(w.a, w.b, [{ c: La / 2, w: WE.door, top: WE.doorTop }]); seg(w.a, w.oa); seg(w.b, w.ob);
    floorPoly(WG.vest, "#cdb99a"); floorPoly(WG.hall, "#dccdb2");
    seg(WF.at(WG.u0, -hv), WF.at(WG.u0, hv), [{ c: hv, w: WE.door, top: WE.doorTop }]);
    seg(WF.at(WG.u0, -hv), WF.at(WG.u1, -hv)); seg(WF.at(WG.u0, hv), WF.at(WG.u1, hv)); seg(WF.at(WG.u1, -hv), WF.at(WG.u1, hv));
    // the glass doors in the court's far wall, a name plate over them (court side) and inside the hall
    autoDoor(WF.at(WG.uIn, 0), g.side, [-g.out[0], -g.out[1]], WE.door - 0.2, WE.doorTop - 0.1);
    { const sg = group(WF.at(WG.uIn - 0.08, 0), [-g.out[0], -g.out[1]]); plane(signPlate(WE.label, null, 1024, 200), 4.6, 0.9, 0, WE.doorTop + 0.7, 0.02, 0, sg); }
    { const sg = group(WF.at(WG.u1 - 0.08, 0), [-g.out[0], -g.out[1]]);
      plane(liveTex(1400, 300, (c, W2, H2) => { c.fillStyle = PAL.moss; c.fillRect(0, 0, W2, H2); c.strokeStyle = "#f3d98b"; c.lineWidth = 10; c.strokeRect(12, 12, W2 - 24, H2 - 24); c.fillStyle = PAL.paper; c.textAlign = "center"; c.textBaseline = "middle";
        fitText(c, WE.label, W2 - 120, 150, "bold %spx Georgia, serif"); c.fillText(WE.label, W2 / 2, H2 / 2 - 16); c.font = "italic 50px system-ui, sans-serif"; c.fillStyle = "#f3d98b"; c.fillText("massage \u00b7 acupuncture \u00b7 energy work", W2 / 2, H2 - 58); }), 7, 1.5, 0, 4.2, 0.02, 0, sg); }
    for (let u = WG.u0 + 2; u < WG.u1; u += 4) lightPanel(...WF.at(u, 0), 1.6, 0.8, Math.atan2(g.out[0], g.out[1]));
    for (let u = WG.u0 + 2; u < WG.u1; u += 4) [-1, 1].forEach((k) => lightPanel(...WF.at(u, k * 5.6), 1.2, 0.6, Math.atan2(g.out[0], g.out[1])));
    // the aisle: planters and two benches facing each other, a quiet water bowl at the far end
    [WG.u0 + 4.6, WG.u0 + 11.4, WG.u0 + 18.2].forEach((u) => { const p = WF.at(u, 0); plant(p[0], p[1], 1.4); solids.push({ F: WF, u, v: 0, hu: 0.3, hv: 0.3 }); });
    [WG.u0 + 8, WG.u0 + 14.8].forEach((u) => [-1.6, 1.6].forEach((v) => { const p = WF.at(u, v), b = box(p[0], 0.45, p[1], 2.2, 0.07, 0.45, mat(PAL.oak, { roughness: 0.6 })); b.rotation.y = alongRy(g.out);
      const q = WF.at(u, v + Math.sign(v) * 0.2), bk = box(q[0], 0.8, q[1], 2.2, 0.36, 0.05, mat(PAL.oak, { roughness: 0.6 })); bk.rotation.y = b.rotation.y; solids.push({ F: WF, u, v: v + Math.sign(v) * 0.08, hu: 1.1, hv: 0.3 }); }));
    { const p = WF.at(WG.u1 - 2.4, 0), bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 0.8, 0.5, 40), mat("#e6dfcf")); bowl.position.set(p[0], 0.25, p[1]); scene.add(bowl);
      const water = new THREE.Mesh(new THREE.CircleGeometry(1.0, 40), mat("#8fc3d6", { roughness: 0.15, emissive: "#5f9db4", emissiveIntensity: 0.25 })); water.rotation.x = -Math.PI / 2; water.position.set(p[0], 0.49, p[1]); scene.add(water);
      solids.push({ F: WF, u: WG.u1 - 2.4, v: 0, hu: 1.1, hv: 1.1 }); }
    // ---- the front desk (Bryan 3:51 PM ET): a reception counter just inside the doors, an island in the aisle you walk
    // round on either side, with an UPCOMING EVENTS board over it that rotates through the booth vendors' next events
    // (booths.js `event`, or an `events` list). Nobody renting yet: "Your event here". ----
    { const du = WG.u0 + 2.9, cw = 3.0, cd = 0.7, fo = [-g.out[0], -g.out[1]], dg = group(WF.at(du, 0), fo); // +z of the group faces the doors
      box(0, 0.52, 0, cw, 1.04, cd, mat(PAL.oak, { roughness: 0.55 }), dg); box(0, 1.07, 0.04, cw + 0.12, 0.06, cd + 0.2, mat("#efe6d2"), dg); // counter + top
      box(0, 0.5, cd / 2 + 0.005, cw - 0.3, 0.6, 0.02, mat(PAL.moss), dg); plane(signPlate("Front desk", ["Massage & Wellness"], 900, 220), 2.2, 0.54, 0, 0.55, cd / 2 + 0.03, 0, dg);
      box(-0.9, 1.16, -0.05, 0.36, 0.12, 0.26, mat("#d9d6cf"), dg); box(0.95, 1.2, -0.1, 0.28, 0.2, 0.28, mat(PAL.clay), dg); // a little bell stand and a planter pot on top
      { const pl = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 0), mat(PAL.forest, { flatShading: true })); pl.position.set(0.95, 1.44, -0.1); dg.add(pl); }
      solids.push({ F: WF, u: du, v: 0, hu: cd / 2 + 0.1, hv: cw / 2 + 0.06 });
      // the board: hangs over the desk on two rods, faces the doors (and a plain back)
      const evTex = liveTex(1600, 700, () => {}); [-1.7, 1.7].forEach((x) => box(x, (4.2 + H) / 2, 0, 0.04, H - 4.2, 0.04, mat(PAL.ink), dg));
      box(0, 3.35, -0.04, 3.85, 1.73, 0.06, mat(PAL.ink), dg); plane(evTex, 3.7, 1.62, 0, 3.35, 0.0, 0, dg, { emissive: "#ffffff", emissiveMap: evTex, emissiveIntensity: 0.3 });
      const evList = () => { const out = []; WG.booths.forEach((b) => { const inf = BOOTH_INFO[b.id] || {}, who = String(inf.name || "").trim() || "Wellness booth " + b.n;
        [].concat(inf.events || [], inf.event ? [inf.event] : []).map((e) => String(e || "").trim()).filter(Boolean).forEach((e) => out.push({ who, kind: b.kind, text: e, n: b.n })); }); return out; };
      const evs = evList(), drawEv = (i) => evTex.redraw((c, W2, H2) => { c.fillStyle = "#16120f"; c.fillRect(0, 0, W2, H2); c.strokeStyle = "#f3d98b"; c.lineWidth = 10; c.strokeRect(10, 10, W2 - 20, H2 - 20);
        c.fillStyle = "#f3d98b"; c.textAlign = "center"; c.textBaseline = "middle"; c.font = "bold 92px Georgia, serif"; c.fillText("UPCOMING EVENTS", W2 / 2, 96); c.fillRect(W2 * 0.18, 160, W2 * 0.64, 4);
        const e = evs.length ? evs[i % evs.length] : null; c.fillStyle = "#ffffff"; const t = e ? e.text : "Your event here";
        let fs = e ? 74 : 110; c.font = `bold ${fs}px Georgia, serif`; const words = t.split(" "), lines = []; let cur = ""; words.forEach((wd) => { const tt = cur ? cur + " " + wd : wd; if (c.measureText(tt).width > W2 - 160 && cur) { lines.push(cur); cur = wd; } else cur = tt; }); if (cur) lines.push(cur);
        const ls = lines.slice(0, 3); ls.forEach((l, k) => c.fillText(l, W2 / 2, 360 + (k - (ls.length - 1) / 2) * (fs + 14)));
        c.fillStyle = "#cfc6b4"; c.font = "48px system-ui, sans-serif"; c.fillText(e ? e.who + " \u00b7 " + e.kind : "Massage \u00b7 acupuncture \u00b7 energy work", W2 / 2, H2 - 150);
        if (evs.length > 1) { c.font = "36px system-ui, sans-serif"; c.fillText((i % evs.length + 1) + " of " + evs.length, W2 / 2, H2 - 80); } });
      deskBoard.tex = evTex; deskBoard.evs = evs; deskBoard.draw = drawEv; drawEv(0);
      const ap = WF.at(du - 1.4, 0); actions.push({ x: ap[0], z: ap[1], r: 2.4, floor: "mall", label: "Front desk \u00b7 Massage & Wellness", info: true });
      const dp = WF.at(WG.u0 + 1.0, 0); places.push({ key: "wellness-desk", label: "Front desk (upcoming events)", group: WE.label, x: dp[0], z: dp[1], yaw: yawTo(g.out[0], g.out[1]) }); }
    // the booths
    const KC = { Massage: "#A6B89A", Acupuncture: "#c9a57a", "Energy work": "#b7a6c9" };
    WG.booths.forEach((b) => {
      const info = BOOTH_INFO[b.id] || {}, name = String(info.name || "").trim(), ev = String(info.event || (info.events || [])[0] || "").trim();
      const n = [-g.side[0] * b.sideK, -g.side[1] * b.sideK]; // faces into the aisle
      const back = group(WF.at(b.u, b.v0 - b.sideK * 0.07), n), u0 = b.u - WE.boothW / 2, u1 = b.u + WE.boothW / 2;
      box(0, 1.35, 0.01, WE.boothW - 0.1, 2.3, 0.03, mat(KC[b.kind]), back); // fabric back panel
      // partitions + front posts + header with the booth name
      [u0, u1].forEach((u) => { const a = WF.at(u, b.v0), c2 = WF.at(u, b.v1), m = [(a[0] + c2[0]) / 2, (a[1] + c2[1]) / 2], pt = box(m[0], 0.65, m[1], 0.08, 1.3, WE.boothD, mat(PAL.wood)); pt.rotation.y = Math.atan2(g.side[0], g.side[1]); solids.push({ F: WF, u, v: (b.v0 + b.v1) / 2, hu: 0.05, hv: WE.boothD / 2 });
        const pp = WF.at(u, b.v1), post = box(pp[0], 1.4, pp[1], 0.1, 2.8, 0.1, mat(PAL.ink)); solids.push({ F: WF, u, v: b.v1, hu: 0.06, hv: 0.06 }); });
      const hdr = group(WF.at(b.u, b.v1), n); box(0, 2.85, 0, WE.boothW + 0.1, 0.12, 0.12, mat(PAL.ink), hdr);
      plane(signPlate(name || "Wellness booth " + b.n, [b.kind + (name ? "" : " \u00b7 available")], 640, 170), 2.4, 0.64, 0, 2.48, 0.07, 0, hdr);
      // the event sign above the booth: the vendor's next event or workshop (empty booths show the open spot)
      plane(liveTex(900, 420, (c, W2, H2) => { c.fillStyle = "#F1EDE2"; c.fillRect(0, 0, W2, H2); c.strokeStyle = PAL.moss; c.lineWidth = 12; c.strokeRect(6, 6, W2 - 12, H2 - 12);
        c.fillStyle = PAL.moss; c.fillRect(6, 6, W2 - 12, 96); c.fillStyle = "#f3d98b"; c.textAlign = "center"; c.textBaseline = "middle"; c.font = "bold 58px Georgia, serif"; c.fillText("NEXT EVENT", W2 / 2, 56);
        c.fillStyle = PAL.ink; const t = ev || "This booth is open. Your next class or workshop can go here."; let fs = 52; c.font = fs + "px Georgia, serif";
        const words = t.split(" "), lines = []; let cur = ""; words.forEach((wd) => { const tt = cur ? cur + " " + wd : wd; if (c.measureText(tt).width > W2 - 80 && cur) { lines.push(cur); cur = wd; } else cur = tt; }); if (cur) lines.push(cur);
        lines.slice(0, 4).forEach((l, i) => c.fillText(l, W2 / 2, 160 + i * 64 + (4 - Math.min(4, lines.length)) * 26)); }), 2.6, 1.21, 0, 3.75, 0.03, 0, back);
      // decor by kind (simple shapes): a massage table, a treatment table with a little cart, or a mat with a cushion and a lamp
      const cu = b.u, cv = b.vMid, ry = Math.atan2(g.out[0], g.out[1]);
      const at = (du, dv) => WF.at(cu + du, cv + dv);
      if (b.kind === "Massage" || b.kind === "Acupuncture") { const long = b.kind === "Massage" ? 1.9 : 1.8, wid = b.kind === "Massage" ? 0.72 : 0.62, p = at(0, 0);
        const top = box(p[0], 0.72, p[1], wid, 0.12, long, mat(b.kind === "Massage" ? "#efe6d2" : "#e8eef0")); top.rotation.y = ry;
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, c2]) => { const q = at(c2 * (long / 2 - 0.12), a * (wid / 2 - 0.08)), lg = box(q[0], 0.33, q[1], 0.06, 0.66, 0.06, mat(PAL.wood)); lg.rotation.y = ry; });
        if (b.kind === "Massage") { const hc = at(long / 2 + 0.22, 0), h2 = box(hc[0], 0.74, hc[1], 0.32, 0.08, 0.3, mat("#efe6d2")); h2.rotation.y = ry; const tw = at(-0.6, 0), t2 = box(tw[0], 0.81, tw[1], 0.4, 0.06, 0.3, mat("#f8f5ec")); t2.rotation.y = ry; }
        else { const ct = at(0.2, b.sideK * -0.9), cart = box(ct[0], 0.45, ct[1], 0.5, 0.9, 0.4, mat("#d9d6cf")); cart.rotation.y = ry; const tr = box(ct[0], 0.92, ct[1], 0.44, 0.03, 0.34, mat("#b9c3c7", { metalness: 0.4 })); tr.rotation.y = ry; solids.push({ F: WF, u: cu + 0.2, v: cv + b.sideK * -0.9, hu: 0.3, hv: 0.25 }); }
        solids.push({ F: WF, u: cu, v: cv, hu: long / 2 + (b.kind === "Massage" ? 0.4 : 0.05), hv: wid / 2 }); }
      else { const p = at(0, 0), m = box(p[0], 0.02, p[1], 1.0, 0.03, 1.9, mat("#7d6b9a")); m.rotation.y = ry; const cu2 = at(0.55, 0), cu3 = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.16, 24), mat("#d8a35d")); cu3.position.set(cu2[0], 0.12, cu2[1]); scene.add(cu3);
        const bw = at(-0.6, 0.3), bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.1, 0.1, 24), mat("#c9a24a", { metalness: 0.6, roughness: 0.3 })); bowl.position.set(bw[0], 0.08, bw[1]); scene.add(bowl);
        const lp = at(-1.15, b.sideK * 0.9); box(lp[0], 0.7, lp[1], 0.04, 1.4, 0.04, mat(PAL.ink)); const sh = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.28, 20, 1, true), mat("#f3d98b", { emissive: "#f3d98b", emissiveIntensity: 0.6, side: THREE.DoubleSide })); sh.position.set(lp[0], 1.45, lp[1]); scene.add(sh);
        solids.push({ F: WF, u: cu - 1.15, v: cv + b.sideK * 0.9, hu: 0.12, hv: 0.12 }); }
      const pl = at(1.1, b.sideK * 0.9); plant(pl[0], pl[1], 0.9); solids.push({ F: WF, u: cu + 1.1, v: cv + b.sideK * 0.9, hu: 0.22, hv: 0.22 });
      const label = name || "Wellness booth " + b.n;
      const pv = WF.at(b.u, b.sideK * 3.1); places.push({ key: b.id, label: label + " (" + b.kind + ")", group: WE.label, x: pv[0], z: pv[1], yaw: yawTo(-n[0], -n[1]) }); // a step back, so you see the whole booth
      actions.push({ x: b.front[0], z: b.front[1], r: 2.3, floor: "mall", label: label + " \u00b7 " + b.kind + (name ? "" : " \u00b7 available"), info: true, boothId: b.id });
      actions.push({ x: b.front[0], z: b.front[1], r: 2.3, floor: "mall", label: "Leave a message", lead: true, run: () => onLead({ spot: b.id, label, owner: !!name }) });
    });
    places.push({ key: "wellness", label: WE.label + " (way in)", group: WE.label, x: WG.hallFront[0], z: WG.hallFront[1], yaw: yawTo(g.out[0], g.out[1]) });
    places.push({ key: "wellness-door", label: WE.label + " doors", group: g.C.label, x: WG.front[0], z: WG.front[1], yaw: yawTo(g.out[0], g.out[1]) });
  }

  // ======================= the Multiplex =======================
  const MX = L.multiplexGeom(), MF = MX.F, MM = L.MULTIPLEX, RR = L.RESTROOM, mo = MX.r.out, ms = MX.r.side, mry = Math.atan2(mo[0], mo[1]);
  const theater = { rows: [], sig: "", tex: { board: null, bay: {}, screen: {}, poster: {} } };
  {
    floorPoly(MX.concourse, "#5b3f37"); MX.bays.forEach((b) => floorPoly(b.poly, "#3b2b27"));
    const A = (u, v) => MF.at(u, v);
    // concourse front wall (shares the lobby's back line; the Arcade's back wall already covers v -15.7..-6.7)
    const aw = L.BIG_ROOMS.find((r) => r.key === "arcade"), arcV = (aw.offset - MX.R0.offset), aV0 = arcV - aw.w / 2, aV1 = arcV + aw.w / 2;
    seg(A(MM.cu0, MM.v0), A(MM.cu0, aV0 - 0.02)); seg(A(MM.cu0, aV1 + 0.02), A(MM.cu0, MM.v1), [{ c: (0 - aV1 - 0.02), w: MM.lobbyOpen, top: MM.lobbyTop }]);
    seg(A(MM.cu0, MM.v0), A(MM.bu1, MM.v0), [{ c: RR.doorU - MM.cu0, w: RR.doorW }]); seg(A(MM.cu0, MM.v1), A(MM.bu1, MM.v1)); seg(A(MM.bu1, MM.v0), A(MM.bu1, MM.v1));
    seg(A(MM.cu1, MM.v0), A(MM.cu1, MM.v1), MX.bays.map((b) => ({ c: b.vc - MM.v0, w: MM.bayDoor, top: MM.bayTop })));
    MX.bays.slice(1).forEach((b) => seg(A(MM.cu1, b.v0), A(MM.bu1, b.v0)));
    for (let v = MM.v0 + 3; v < MM.v1; v += 5) lightPanel(...A(16, v), 1.4, 0.7, mry);
    MX.bays.forEach((b) => { [23, 31].forEach((u) => lightPanel(...A(u, b.vc), 1.0, 0.5, mry)); });
    // the lobby: Now playing posters on the left wall, a Now playing easel just inside, the big board over the way through
    theater.tex.board = liveTex(1600, 330, () => {});
    { const bg = group(A(MM.cu0 - 0.08, 0), [-mo[0], -mo[1]]); box(0, 5.2, -0.02, 7.8, 1.6, 0.06, mat(PAL.ink), bg); plane(theater.tex.board, 7.6, 1.57, 0, 5.2, 0.02, 0, bg, { emissive: "#ffffff", emissiveMap: theater.tex.board, emissiveIntensity: 0.35 }); }
    { const p = A(3.2, 3.0), eg = group(p, [-mo[0], -mo[1]]); box(-0.7, 0.9, -0.05, 0.06, 1.8, 0.06, mat(PAL.ink), eg); box(0.7, 0.9, -0.05, 0.06, 1.8, 0.06, mat(PAL.ink), eg);
      plane(theater.tex.board, 1.9, 0.39, 0, 1.6, 0.0, 0, eg, { emissive: "#ffffff", emissiveMap: theater.tex.board, emissiveIntensity: 0.3 }); solids.push({ F: MF, u: 3.2, v: 3.0, hu: 0.15, hv: 0.8 }); }
    MM.screens.forEach((s, i) => { const t = liveTex(600, 860, () => {}); theater.tex.poster[s.n] = t; const pg = group(A(3 + i * 3, -4.5 + 0.08), ms); K.hangPicture(pg, t, 600 / 860, 1.5).position.y = 0; pg.position.y = 1.7; });
    // Screen 1-3: a sign over each door, a screen on the back wall, three rows of seats; sit to watch
    MX.bays.forEach((b) => {
      const sgn = liveTex(900, 260, () => {}); theater.tex.bay[b.n] = sgn;
      const dg = group(A(MM.cu1 - 0.08, b.vc), [-mo[0], -mo[1]]); plane(sgn, 3.4, 0.98, 0, MM.bayTop + 0.6, 0.02, 0, dg, { emissive: "#ffffff", emissiveMap: sgn, emissiveIntensity: 0.4 });
      const scr = liveTex(1280, 720, () => {}); theater.tex.screen[b.n] = scr;
      const sg = group(A(MM.bu1 - 0.1, b.vc), [-mo[0], -mo[1]]); box(0, 3.15, -0.03, 7.0, 4.0, 0.06, mat(PAL.ink), sg);
      const sm = plane(scr, 6.8, 3.825, 0, 3.15, 0.01, 0, sg, { emissive: "#ffffff", emissiveMap: scr, emissiveIntensity: 0.75 }); sm.userData.pick = { kind: "screen", n: b.n }; picks.push(sm);
      MM.rows.forEach((u, ri) => { const v0 = b.v0 + 1.5, v1 = b.v1 - 0.5, vc = (v0 + v1) / 2, len = v1 - v0, p = A(u, vc);
        const seat = box(p[0], 0.45, p[1], len, 0.08, 0.5, mat(PAL.clay)); seat.rotation.y = mry; const q = A(u - 0.24, vc), bk = box(q[0], 0.82, q[1], len, 0.45, 0.06, mat(PAL.clay)); bk.rotation.y = seat.rotation.y;
        [v0 + 0.1, vc, v1 - 0.1].forEach((v) => { const lp = A(u, v); box(lp[0], 0.2, lp[1], 0.08, 0.4, 0.4, mat(PAL.ink)); });
        seat.userData.pick = { kind: "screen", n: b.n }; bk.userData.pick = seat.userData.pick; picks.push(seat, bk); solids.push({ F: MF, u: u - 0.08, v: vc, hu: 0.36, hv: len / 2 }); });
      const ap = A(22.4, b.vc); actions.push({ x: ap[0], z: ap[1], r: 2.6, floor: "mall", label: "Sit and watch Screen " + b.n, run: () => onTheater({ screen: b.n }) });
      const pp = A(MM.cu1 + 1.5, b.vc); places.push({ key: "screen-" + b.n, label: "Screen " + b.n, group: "Multiplex", x: pp[0], z: pp[1], yaw: yawTo(mo[0], mo[1]) });
      b.seat = { at: A(MM.rows[1] + 0.05, b.vc), yaw: yawTo(mo[0], mo[1]) };
    });
    places.push({ key: "multiplex-board", label: "Now playing board", group: "Multiplex", x: A(4.5, 0)[0], z: A(4.5, 0)[1], yaw: yawTo(mo[0], mo[1]) });
  }
  function drawTheater() {
    const T = window.DesksTheater; if (!T) return;
    const now = Date.now(), info = MM.screens.map((s) => ({ n: s.n, ...T.nowNext(theater.rows, s.n, now) }));
    const sig = JSON.stringify(info.map((x) => [x.now && x.now.row.id, x.now && x.now.row.title, x.next && x.next.row.id, x.next && x.next.row.title, x.next && x.next.start]));
    if (sig === theater.sig) return; theater.sig = sig; theater.info = info;
    const line = (x) => x.now ? "Now playing: " + x.now.row.title : x.next ? "Next: " + x.next.row.title + " at " + T.fmt(x.next.start) : "Nothing scheduled yet";
    theater.tex.board.redraw((c, w, h) => { c.fillStyle = "#16120f"; c.fillRect(0, 0, w, h); c.strokeStyle = "#f3d98b"; c.lineWidth = 8; c.strokeRect(8, 8, w - 16, h - 16);
      c.fillStyle = "#f3d98b"; c.textAlign = "left"; c.textBaseline = "middle"; c.font = "bold 58px Georgia, serif"; c.fillText("NOW PLAYING", 40, 52);
      c.textAlign = "right"; c.font = "34px system-ui, sans-serif"; c.fillStyle = "#cfc6b4"; c.fillText(new Date(now).toLocaleDateString([], { weekday: "long", month: "short", day: "numeric" }), w - 40, 52);
      info.forEach((x, i) => { const y = 128 + i * 70; c.textAlign = "left"; c.fillStyle = "#f3d98b"; c.font = "bold 44px system-ui, sans-serif"; c.fillText("Screen " + x.n, 40, y);
        c.fillStyle = x.now ? "#ffffff" : "#bdb4a3"; const t = x.now ? x.now.row.title + "  \u00b7  since " + T.fmt(x.now.start) : x.next ? "Next: " + x.next.row.title + "  \u00b7  " + T.fmt(x.next.start) : "Nothing scheduled yet";
        fitText(c, t, w - 330, 44, "%spx system-ui, sans-serif"); c.fillText(t, 290, y); }); });
    info.forEach((x) => {
      theater.tex.bay[x.n].redraw((c, w, h) => { c.fillStyle = PAL.moss; c.fillRect(0, 0, w, h); c.strokeStyle = "#f3d98b"; c.lineWidth = 8; c.strokeRect(8, 8, w - 16, h - 16); c.textAlign = "center"; c.textBaseline = "middle";
        c.fillStyle = PAL.paper; c.font = "bold 92px Georgia, serif"; c.fillText("Screen " + x.n, w / 2, 86); c.fillStyle = x.now ? "#f3d98b" : "#d9d2c2"; const t = line(x); fitText(c, t, w - 60, 50, "%spx system-ui, sans-serif"); c.fillText(t, w / 2, 190); });
      theater.tex.screen[x.n].redraw((c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, x.now ? "#26303a" : "#121212"); gr.addColorStop(1, "#0b0b0b"); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.textAlign = "center"; c.textBaseline = "middle";
        c.fillStyle = "#f3d98b"; c.font = "bold 64px Georgia, serif"; c.fillText("Screen " + x.n, w / 2, 150);
        c.fillStyle = "#ffffff"; const t = x.now ? x.now.row.title : x.next ? x.next.row.title : "Nothing scheduled yet"; fitText(c, t, w - 120, 96, "bold %spx Georgia, serif"); c.fillText(t, w / 2, h / 2);
        c.fillStyle = "#cfc6b4"; c.font = "44px system-ui, sans-serif"; c.fillText(x.now ? "Now playing \u00b7 sit down to watch" : x.next ? "Starts at " + T.fmt(x.next.start) : "Check the board in the lobby", w / 2, h / 2 + 120); });
      theater.tex.poster[x.n].redraw((c, w, h) => { c.fillStyle = "#1f1a17"; c.fillRect(0, 0, w, h); c.strokeStyle = "#f3d98b"; c.lineWidth = 10; c.strokeRect(20, 20, w - 40, h - 40); c.textAlign = "center"; c.textBaseline = "middle";
        c.fillStyle = "#f3d98b"; c.font = "bold 66px Georgia, serif"; c.fillText("SCREEN " + x.n, w / 2, 110); c.fillStyle = "#cfc6b4"; c.font = "38px system-ui, sans-serif"; c.fillText(x.now ? "NOW PLAYING" : x.next ? "COMING UP" : "", w / 2, 190);
        c.fillStyle = "#ffffff"; const t = x.now ? x.now.row.title : x.next ? x.next.row.title : "Nothing scheduled yet"; let fs = 70; c.font = `bold ${fs}px Georgia, serif`; const words = t.split(" "), lines = []; let cur = "";
        words.forEach((wd) => { const tt = cur ? cur + " " + wd : wd; if (c.measureText(tt).width > w - 100 && cur) { lines.push(cur); cur = wd; } else cur = tt; }); if (cur) lines.push(cur);
        lines.slice(0, 5).forEach((l, i) => c.fillText(l, w / 2, 400 + i * 84 - (Math.min(5, lines.length) - 1) * 42));
        if (x.next && !x.now) { c.fillStyle = "#f3d98b"; c.font = "40px system-ui, sans-serif"; c.fillText(T.fmt(x.next.start), w / 2, h - 110); } });
    });
  }
  function setTheater(rows) { theater.rows = rows || []; theater.sig = ""; drawTheater(); }

  // ======================= the restrooms (off the Multiplex concourse) =======================
  const signs = [];
  {
    const A = (u, v) => MF.at(u, v);
    { const tile = canvasTex(256, 256, (c, w, h) => { c.fillStyle = "#e9eef0"; c.fillRect(0, 0, w, h); c.strokeStyle = "#b9c6cc"; c.lineWidth = 4; for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(i * 64, 0); c.lineTo(i * 64, h); c.stroke(); c.beginPath(); c.moveTo(0, i * 64); c.lineTo(w, i * 64); c.stroke(); } });
      tile.wrapS = tile.wrapT = THREE.RepeatWrapping; tile.repeat.set((RR.u1 - RR.u0) / 1.2, (RR.v1 - RR.v0) / 1.2);
      const c0 = A((RR.u0 + RR.u1) / 2, (RR.v0 + RR.v1) / 2), f = new THREE.Mesh(new THREE.PlaneGeometry(RR.u1 - RR.u0, RR.v1 - RR.v0), new THREE.MeshStandardMaterial({ map: tile, roughness: 0.6 }));
      f.rotation.order = "YXZ"; f.rotation.x = -Math.PI / 2; f.rotation.y = alongRy(mo); f.position.set(c0[0], 0.004, c0[1]); scene.add(f); }
    seg(A(RR.u0, RR.v1), A(RR.u0, RR.v0)); seg(A(RR.u1, RR.v1), A(RR.u1, RR.v0)); seg(A(RR.u0, RR.v0), A(RR.u1, RR.v0));
    lightPanel(...A(15.5, -19), 1.2, 0.6, mry); lightPanel(...A(19, -19), 1.2, 0.6, mry);
    autoDoor(A(RR.doorU, RR.v1), mo, ms, RR.doorW - 0.05, 2.15, { glass: false, leaves: 1 });
    { const sg = group(A(RR.doorU, RR.v1 + 0.08), ms); plane(signPlate("Restrooms", null, 512, 150), 1.5, 0.44, 0, 2.6, 0.02, 0, sg); }
    // three stalls along the far wall, sinks + a mirror on the near wall, a hand dryer
    const stallU = 19.4, sv = [RR.v0, RR.v0 + 1.87, RR.v0 + 3.73, RR.v1 - 0.0];
    for (let i = 1; i < 3; i++) { const p = A((stallU + RR.u1) / 2, sv[i]), pt = box(p[0], 1.05, p[1], RR.u1 - stallU, 1.9, 0.05, mat("#8fa0a6")); pt.rotation.y = alongRy(mo); }
    for (let i = 0; i < 3; i++) { const v0 = sv[i], v1 = sv[i + 1], vc = (v0 + v1) / 2, p = A(stallU, vc), fr = box(p[0], 1.05, p[1], 0.05, 1.9, v1 - v0 - 0.02, mat("#8fa0a6")); fr.rotation.y = ryFace(ms[0], ms[1]);
      const tp = A(RR.u1 - 0.45, vc), bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.42, 20), mat("#f8f8f6")); bowl.position.set(tp[0], 0.21, tp[1]); scene.add(bowl); const tk = A(RR.u1 - 0.15, vc), tank = box(tk[0], 0.62, tk[1], 0.18, 0.4, 0.42, mat("#f8f8f6")); tank.rotation.y = mry; }
    solids.push({ F: MF, u: (stallU + RR.u1) / 2, v: (RR.v0 + RR.v1) / 2, hu: (RR.u1 - stallU) / 2 + 0.05, hv: (RR.v1 - RR.v0) / 2 });
    { const p = A(RR.u0 + 0.3, -19.7), ctr = box(p[0], 0.86, p[1], 0.6, 0.08, 2.6, mat("#d9d6cf")); ctr.rotation.y = ryFace(ms[0], ms[1]); const cab = box(p[0], 0.42, p[1], 0.56, 0.8, 2.5, mat(PAL.wood)); cab.rotation.y = ctr.rotation.y;
      [-0.65, 0.65].forEach((dv) => { const bp = A(RR.u0 + 0.32, -19.7 + dv), bs = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.14, 0.06, 20), mat("#f8f8f6")); bs.position.set(bp[0], 0.92, bp[1]); scene.add(bs); const fp = A(RR.u0 + 0.08, -19.7 + dv); box(fp[0], 1.02, fp[1], 0.05, 0.16, 0.05, mat("#c0c6c9", { metalness: 0.7, roughness: 0.25 })); });
      const mg = group(A(RR.u0 + 0.08, -19.7), mo); box(0, 1.65, 0, 2.4, 0.9, 0.03, mat("#dfe9ee", { metalness: 0.9, roughness: 0.05 }), mg);
      solids.push({ F: MF, u: RR.u0 + 0.3, v: -19.7, hu: 0.32, hv: 1.3 }); }
    { const p = A(16.6, RR.v1 - 0.12), dg = group(p, [-ms[0], -ms[1]]); box(0, 1.15, 0, 0.32, 0.38, 0.2, mat("#c0c6c9", { metalness: 0.6, roughness: 0.3 }), dg); }
    // the signs: on the wall (900 x 600), tap one or walk up to it to download it as a PNG
    const placesS = [ [A(14.6, RR.v0 + 0.07), ms, "wash"], [A(16.4, RR.v0 + 0.07), ms, "house"], [A(18.2, RR.v0 + 0.07), ms, "ghost"],
      [A(16.6, RR.v1 - 0.07), [-ms[0], -ms[1]], "dryer"], [A(18.4, RR.v1 - 0.07), [-ms[0], -ms[1]], "running"],
      [A(RR.u0 + 0.07, -17.3), mo, "mirror"], [A(stallU - 0.04, sv[1] + 0.93), [-mo[0], -mo[1]], "idea"] ];
    placesS.forEach(([p, n, key]) => { const s = SIGNS.find((q) => q.key === key), tex = canvasTex(900, 600, (c, w, h) => drawSign(c, w, h, s)), g = group(p, n);
      const sh = key === "idea" ? 0.42 : 0.56, y = key === "dryer" ? 1.75 : key === "idea" ? 1.3 : 1.6, m = K.hangPicture(g, tex, 1.5, sh); g.position.y = y; m.userData.pick = { kind: "sign", key }; picks.push(m);
      const fr = [p[0] + n[0] * 1.1, p[1] + n[1] * 1.1]; signs.push({ key, x: fr[0], z: fr[1] });
      actions.push({ x: fr[0], z: fr[1], r: 1.2, floor: "mall", label: "Download this sign", run: () => onSign(s) }); });
    const rp = A(RR.doorU, RR.v1 - 1.5); places.push({ key: "restroom", label: "Restrooms", group: "Multiplex", x: rp[0], z: rp[1], yaw: yawTo(-ms[0], -ms[1]) });
  }

  // ======================= the car + its hop-in stand =======================
  const car = new THREE.Group(); scene.add(car);
  {
    const body = mat("#b8442f", { roughness: 0.45, metalness: 0.2 }), trim = mat(PAL.ink), glass = new THREE.MeshStandardMaterial({ color: "#9fc3d0", roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.55 });
    box(0, 0.42, 0, 1.25, 0.42, 2.3, body, car); box(0, 0.8, 0.15, 1.15, 0.36, 1.2, glass, car); box(0, 0.99, 0.15, 1.17, 0.05, 1.22, body, car);
    box(0, 0.3, -1.16, 1.27, 0.14, 0.06, trim, car); box(0, 0.3, 1.16, 1.27, 0.14, 0.06, trim, car);
    [-0.42, 0.42].forEach((x) => box(x, 0.5, -1.16, 0.22, 0.1, 0.03, mat("#fff4c9", { emissive: "#fff2b0", emissiveIntensity: 1 }), car));
    [-0.42, 0.42].forEach((x) => box(x, 0.5, 1.16, 0.22, 0.08, 0.03, mat("#ff5a4a", { emissive: "#ff3020", emissiveIntensity: 0.6 }), car));
    const wg = new THREE.CylinderGeometry(0.24, 0.24, 0.18, 18); wg.rotateZ(Math.PI / 2); car.userData.wheels = [];
    [[-0.62, -0.75], [0.62, -0.75], [-0.62, 0.75], [0.62, 0.75]].forEach(([x, z]) => { const w = new THREE.Mesh(wg, trim); w.position.set(x, 0.24, z); car.add(w); car.userData.wheels.push(w); });
    const S = L.CAR_STAND; { const pad = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 4.0), new THREE.MeshStandardMaterial({ map: canvasTex(256, 360, (c, w, h) => { c.fillStyle = "#3a3d38"; c.fillRect(0, 0, w, h); c.strokeStyle = "#f3d98b"; c.lineWidth = 10; c.setLineDash([22, 14]); c.strokeRect(14, 14, w - 28, h - 28); c.setLineDash([]); c.fillStyle = "#f3d98b"; c.font = "bold 64px system-ui"; c.textAlign = "center"; c.fillText("CAR", w / 2, h / 2 + 22); }), roughness: 0.9 }));
      pad.rotation.order = "YXZ"; pad.rotation.x = -Math.PI / 2; pad.rotation.y = S.yaw; pad.position.set(S.x, 0.006, S.z); scene.add(pad);
      const sp = [S.x + 2.0, S.z - 1.2], sg = group(sp, [-1, 0]); box(0, 0.8, 0, 0.08, 1.6, 0.08, mat(PAL.ink), sg); plane(signPlate("Car hop-in", ["Drive around faster"], 512, 170), 1.2, 0.4, 0, 1.75, 0.05, 0, sg);
      solids.push({ F: L.frameOf([sp[0], sp[1]], [1, 0], [0, 1]), u: 0, v: 0, hu: 0.08, hv: 0.08 }); }
    places.push({ key: "car", label: "Car hop-in", group: "Mall", x: S.x - 2.4, z: S.z, yaw: yawTo(1, 0) });
  }

  // ======================= the NEM logo on the entrance wall =======================
  {
    const E = L.entranceFrame(), x0 = 0.65, p = [E.m[0] + E.al[0] * -x0, E.m[1] + E.al[1] * -x0], lg = group([p[0] + E.inward[0] * 0.08, p[1] + E.inward[1] * 0.08], E.inward);
    box(0, 4.35, -0.02, 3.1, 3.2, 0.05, mat("#F1EDE2"), lg); box(0, 4.35, -0.05, 3.3, 3.4, 0.04, mat(PAL.moss), lg);
    new THREE.TextureLoader().load("brand/nem-logo-512.png", (t) => { t.colorSpace = THREE.SRGBColorSpace; const a = (t.image.width || 1) / (t.image.height || 1), hh = 2.9, ww = Math.min(2.95, hh * a);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(ww, ww / a), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.9 })); m.position.set(0, 4.35, 0.02); lg.add(m); });
  }

  return { solid: solidAt, stepDoors, picks, setTheater, drawTheater, get theaterInfo() { return theater.info || []; }, bays: MX.bays, car, signs, signDefs: SIGNS, nemCeiling, deskBoard, WG, MX, doors };
}
