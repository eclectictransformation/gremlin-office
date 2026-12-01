// The Grimble tour train (Bryan t1103u-t1109u). LOCAL BUILD. A small single-car coaster on a visible track.
// Station: next to the escalator (to its right as you face it from the middle of the mall), up on a little deck.
// Route: past Spots 1-10, a loop-de-loop, Spots 11-20, loop, Spots 21-30, back to the station (track unchanged).
// v2 (Bryan t1118u/t1119u): much faster between shops; stops ~2 s in front of every shop that has a sponsor (a vendor)
// and the level camera turns straight to that shop's promo panel. Panels sit on the wall above the banner the whole
// time (only approved promos). Walk-up station stairs with invisible guardrails. No narration, no Grimble lines.
// Grimble: Moth's final conductor sprite (assets/world/props/grimble-conductor-sprite-sheet.png).
// Front-idle-0/1 on a 96x112 cell, nearest-pixel scaling. Transparent PNG — no top-left-pixel
// cutout and no 79% crop. grimble.webp is left untouched.
import { THREE, PAL, canvasTex } from "./kit3d.js";
import * as L from "./layout.js";

export const TRAIN_Y = 3.0; // track height: over the escalator / garden door tops (2.2 m) and over people's heads
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function buildTrain(scene, K, geoms, opt = {}) {
  const { box, mat } = K, Y = TRAIN_Y;
  const er = L.roomOff(L.ESCALATOR);
  // P: along the escalator's hub wall (off: metres to the right of its middle, inw: metres into the hub)
  const P = (off, inw, y = Y) => V3(er.mid[0] + er.side[0] * off - er.out[0] * inw, y, er.mid[1] + er.side[1] * off - er.out[1] * inw);
  // Q: along a circle's way in (a: metres from the hub wall toward the circle, v: across it)
  const Q = (g, a, v, y = Y) => V3(g.hubMid[0] + g.out[0] * a + g.side[0] * v, y, g.hubMid[1] + g.out[1] * a + g.side[1] * v);
  const UV = (g, u, v, y = Y) => V3(g.center[0] + g.out[0] * u + g.side[0] * v, y, g.center[1] + g.out[1] * u + g.side[1] * v);

  // ---------------- the route (control points) ----------------
  const pts = [], zone = [];
  const push = (p, z) => { pts.push(p); zone.push(z || "hub"); };
  const LR = (geoms[0].C.ru || 12) - 3.5, PHI0 = 0.32; // lap radius inside each circle (shopfronts are at ru; t1165u: ru 15, so 11.5)
  const loops = [];
  function lap(g, ci) { const n = 24; for (let i = 0; i <= n; i++) { const ph = Math.PI - PHI0 - (2 * Math.PI - 2 * PHI0) * i / n; push(UV(g, LR * Math.cos(ph), LR * Math.sin(ph)), "lap" + ci); } }
  const corIn = (g, ci) => { push(Q(g, -2.2, 3.2)); push(Q(g, 0, 3.2), "cor"); push(Q(g, 3, 2.8), "cor"); push(Q(g, 6, 2.4), "cor"); };
  const corOut = (g, last = true) => { push(Q(g, 6, -2.4), "cor"); push(Q(g, 3, -2.8), "cor"); push(Q(g, 0, -3.2), "cor"); if (last) push(Q(g, -2.2, -3.2)); };
  function loopDeLoop(bx, bz, d, lat, R) { // one gentle vertical loop; drifts sideways by `lat` so the track clears itself
    const n = 16; loops.push({ x: bx, z: bz, R, d, lat });
    for (let i = 0; i <= n; i++) { const th = 2 * Math.PI * i / n, k = th / (2 * Math.PI);
      push(V3(bx + d[0] * R * Math.sin(th) + lat[0] * k, Y + R * (1 - Math.cos(th)), bz + d[1] * R * Math.sin(th) + lat[1] * k), "loop"); }
  }
  const [g1, g2, g3] = geoms;
  push(P(3.0, 2.3), "station"); push(P(1.0, 2.3), "station"); push(P(-1.5, 2.3));
  corIn(g1, 1); lap(g1, 1); corOut(g1);
  // the hops across the hub between circles. t1165u: the hub is bigger (apothem 9 -> 20), so these points scale with it
  // (the loops stay the same size) and keep clear of the big fountain in the middle.
  const k9 = L.HUB.apothem / 9;
  push(V3(-2.2 * k9, Y, 6.0 * k9)); loopDeLoop(0, 6.0 * k9, [1, 0], [0, -0.7], 1.9); push(V3(2.3 * k9, Y, 5.3 * k9));
  corIn(g2, 2); lap(g2, 2); corOut(g2);
  push(V3(6.55 * k9, Y, -0.5 * k9)); loopDeLoop(6.3 * k9, -2.2 * k9, [0, -1], [-0.7, 0], 1.6); push(V3(5.6 * k9, Y, -4.2 * k9));
  corIn(g3, 3); lap(g3, 3); corOut(g3, false);
  push(P(4.6, 2.3), "station");
  const curve = new THREE.CatmullRomCurve3(pts, true, "centripetal", 0.5); curve.arcLengthDivisions = 6000;
  const LEN = curve.getLength();

  // ---------------- samples: position, tangent, up (parallel-transported through the loops) ----------------
  const DS = 0.2, N = Math.ceil(LEN / DS), S = [];
  const nearestCtl = (p) => { let bi = 0, bd = 1e9; for (let i = 0; i < pts.length; i++) { const d = pts[i].distanceToSquared(p); if (d < bd) { bd = d; bi = i; } } return bi; };
  let upPrev = V3(0, 1, 0);
  for (let i = 0; i <= N; i++) {
    const u = (i / N), p = curve.getPointAt(u % 1), t = curve.getTangentAt(u % 1).normalize();
    const z = zone[nearestCtl(p)], inLoop = z === "loop" && p.y > Y + 0.05;
    let up;
    if (inLoop) { up = upPrev.clone().sub(t.clone().multiplyScalar(upPrev.dot(t))).normalize(); }
    else { up = V3(0, 1, 0).sub(t.clone().multiplyScalar(t.y)).normalize(); }
    upPrev = up; S.push({ s: u * LEN, p, t, up, zone: z, inLoop });
  }
  const at = (s) => { s = Math.max(0, Math.min(LEN, s)); const f = s / DS, i = Math.min(N - 1, Math.floor(f)), k = f - i, a = S[i], b = S[i + 1];
    return { p: a.p.clone().lerp(b.p, k), t: a.t.clone().lerp(b.t, k).normalize(), up: a.up.clone().lerp(b.up, k).normalize(), zone: a.zone, inLoop: a.inLoop }; };

  // ---------------- track: two rails, a spine, ties, posts ----------------
  const railM = mat(PAL.ink, { metalness: 0.4, roughness: 0.45 }), spineM = mat(PAL.forest, { roughness: 0.6 }), tieM = mat(PAL.clay, { roughness: 0.7 }), postM = mat("#8d8878", { metalness: 0.3, roughness: 0.5 });
  const off = (smp, lat, dn) => { const b = smp.up.clone().cross(smp.t).normalize(); return smp.p.clone().addScaledVector(b, lat).addScaledVector(smp.up, -dn); };
  const tube = (lat, dn, r, m) => { const c = new THREE.CatmullRomCurve3(S.slice(0, N).map((q) => off(q, lat, dn)), true); const me = new THREE.Mesh(new THREE.TubeGeometry(c, N, r, 6, true), m); scene.add(me); return me; };
  tube(0.32, 0.0, 0.045, railM); tube(-0.32, 0.0, 0.045, railM); tube(0, 0.24, 0.1, spineM);
  { const every = 4, n = Math.floor(N / every), tg = new THREE.BoxGeometry(0.78, 0.05, 0.12), im = new THREE.InstancedMesh(tg, tieM, n), m4 = new THREE.Matrix4();
    for (let k = 0; k < n; k++) { const q = S[k * every], b = q.up.clone().cross(q.t).normalize(), pos = q.p.clone().addScaledVector(q.up, -0.06);
      m4.makeBasis(b, q.up, q.t); m4.setPosition(pos); im.setMatrixAt(k, m4); } scene.add(im); }
  // posts: from the floor to the spine where the track runs level (none on the loops or over the deck).
  // Dec 1 2026 (Bryan t1188u): far fewer posts, about every 12 m instead of every 3.4 m, a little sturdier. The track stays
  // at the same height. None on the car stand by the entrance.
  const posts = [], POST_EVERY = 12;
  { const pg = new THREE.CylinderGeometry(0.1, 0.13, 1, 12);
    const nearCar = (x, z) => L.CAR_STAND && Math.hypot(x - L.CAR_STAND.x, z - L.CAR_STAND.z) < 3.4;
    // t1165u: no posts in the walk-in lane of the art gallery's grand doorway
    const EF = L.entranceFrame(), GD = L.ENTRANCE.doors.find((d) => d.grand), gp = GD ? [EF.m[0] + EF.al[0] * GD.offset, EF.m[1] + EF.al[1] * GD.offset] : null;
    const inLane = (x, z) => gp && Math.abs((x - gp[0]) * EF.al[0] + (z - gp[1]) * EF.al[1]) < GD.grand.w / 2 + 0.9 && ((x - gp[0]) * EF.inward[0] + (z - gp[1]) * EF.inward[1]) < 12;
    for (let s = 1.7; s < LEN; s += POST_EVERY) { let q = at(s); if (nearCar(q.p.x, q.p.z)) q = at(Math.min(LEN - 0.1, s + 3.4)); if (q.inLoop || q.up.y < 0.97 || q.zone === "station" || inLane(q.p.x, q.p.z) || nearCar(q.p.x, q.p.z)) continue;
      const h = q.p.y - 0.34; const m = new THREE.Mesh(pg, postM); m.scale.set(1, h, 1); m.position.set(q.p.x, h / 2, q.p.z); scene.add(m);
      posts.push([q.p.x, q.p.z]); box(q.p.x, 0.02, q.p.z, 0.44, 0.04, 0.44, mat(PAL.ink)); } }

  // ---------------- the station: a little deck by the escalator, with steps up along the wall ----------------
  const stDir = [-er.side[0], -er.side[1]]; // the way the train leaves (toward the escalator)
  const DECK = { o0: 1.9, o1: 5.0, i0: 1.45, i1: 3.1 }, deckY = Y - 0.42;
  { const c = P((DECK.o0 + DECK.o1) / 2, (DECK.i0 + DECK.i1) / 2, deckY), ry = Math.atan2(er.side[0], er.side[1]);
    const d = box(c.x, c.y, c.z, DECK.i1 - DECK.i0, 0.12, DECK.o1 - DECK.o0, mat(PAL.oak, { roughness: 0.6 })); d.rotation.y = ry;
    const land = P(4.7, 0.8, deckY); const l2 = box(land.x, land.y, land.z, 1.3, 0.12, 0.6, mat(PAL.oak, { roughness: 0.6 })); l2.rotation.y = ry;
    // deck posts + a rail along the hub side of the deck
    [[DECK.o0, DECK.i1], [DECK.o1, DECK.i1], [DECK.o0, DECK.i0], [DECK.o1, DECK.i0]].forEach(([o, i]) => { const q = P(o, i, 0); box(q.x, deckY / 2, q.z, 0.12, deckY, 0.12, postM); posts.push([q.x, q.z]); });
    const r0 = P(DECK.o0, DECK.i1 + 0.02, deckY + 0.5), r1 = P(DECK.o1, DECK.i1 + 0.02, deckY + 0.5), rm = r0.clone().lerp(r1, 0.5);
    const rail = box(rm.x, rm.y, rm.z, 0.06, 0.06, r0.distanceTo(r1), mat(PAL.forest)); rail.rotation.y = ry;
    for (let k = 0; k <= 4; k++) { const q = P(DECK.o0 + (DECK.o1 - DECK.o0) * k / 4, DECK.i1 + 0.02, deckY + 0.25); box(q.x, q.y, q.z, 0.05, 0.5, 0.05, mat(PAL.forest)); }
    // steps: along the wall, from the floor (toward the escalator) up to the landing
    const steps = 13, sO0 = 2.0, sO1 = 4.4;
    for (let k = 0; k < steps; k++) { const o = sO0 + (sO1 - sO0) * (k + 0.5) / steps, h = deckY * (k + 1) / steps, q = P(o, 0.85, h - 0.04);
      const st = box(q.x, q.y, q.z, 1.1, 0.08, (sO1 - sO0) / steps + 0.02, mat(PAL.wood)); st.rotation.y = ry; }
    [0.28, 1.42].forEach((i) => { const a = P(sO0, i, 0.5), b = P(sO1, i, deckY + 0.5), m = a.clone().lerp(b, 0.5), len = a.distanceTo(b);
      const s2 = box(m.x, m.y, m.z, 0.05, 0.05, len, mat(PAL.ink)); s2.rotation.order = "YXZ"; s2.rotation.y = ry; s2.rotation.x = Math.atan2(deckY, Math.hypot(b.x - a.x, b.z - a.z)); });
  }
  const sUV = (x, z) => { const dx = x - er.mid[0], dz = z - er.mid[1]; return [dx * er.side[0] + dz * er.side[1], -(dx * er.out[0] + dz * er.out[1])]; };
  const R0 = opt.R || 0.28;
  // walk-up station (v2): steps -> landing -> deck. stationH() is the floor height there (null outside). Edges are
  // invisible guardrails (mall3d only lets you move between spots of this area whose heights match).
  const SB = { o0: 2.0, o1: 4.4, i0: 0.3, i1: 1.4 }; // the walking lane up the steps (player centre)
  const stationH = (x, z) => { const [o, i] = sUV(x, z);
    if (o >= SB.o0 && o <= SB.o1 && i >= SB.i0 && i <= SB.i1) return deckY * (o - SB.o0) / (SB.o1 - SB.o0);          // steps
    if (o > SB.o1 && o <= DECK.o1 - R0 && i >= SB.i0 && i <= 1.8) return deckY;                                         // landing + deck end
    if (o >= DECK.o0 + R0 && o <= DECK.o1 - R0 && i >= DECK.i0 && i <= 1.8) return deckY;                             // deck, up to the car's side
    return null; };
  const solid = (x, z) => { const [o, i] = sUV(x, z), side = i > 0 && i < 1.5 + R0;
    if (side && o > 2.35 && o < 5.05 + R0) return true;                                     // under / beside the high part of the steps
    if (side && o > 1.85 - R0 && o <= 2.35 && !(i >= SB.i0 && i <= SB.i1)) return true;    // the low end, except the way up
    return posts.some(([px, pz]) => Math.abs(x - px) < 0.15 + R0 && Math.abs(z - pz) < 0.15 + R0); };
  const foot = P(4.0, 4.4, 0); const FOOT = { x: foot.x, z: foot.z, yaw: Math.atan2(-er.out[0], -er.out[1]) }; // at the foot of the station, facing it
  // the walk from the floor up to the car: around the deck, up the steps, across the landing, into the back seat
  const W2 = (o, i, h) => { const q = P(o, i, 0); return { x: q.x, z: q.z, h }; };
  const SEAT = W2(3.42, 2.3, Y + 0.1), DECK_SPOT = W2(3.42, 1.75, deckY), STAIR_FOOT = W2(1.55, 0.85, 0);
  const BOARD_UP = [W2(1.3, 3.6, 0), W2(1.3, 0.85, 0), STAIR_FOOT, W2(SB.o0, 0.85, 0), W2(SB.o1, 0.85, deckY), W2(4.72, 0.9, deckY), W2(4.72, 1.75, deckY), DECK_SPOT];
  const ON_DECK = { x: DECK_SPOT.x, z: DECK_SPOT.z, yaw: Math.atan2(er.out[0], er.out[1]) }; // standing on the deck, facing the car

  // ---------------- the car ----------------
  const car = new THREE.Group(); scene.add(car);
  { const body = mat(PAL.moss, { roughness: 0.5 }), trim = mat("#f3d98b", { roughness: 0.5 }), seat = mat(PAL.clay, { roughness: 0.7 }), dark = mat(PAL.ink, { metalness: 0.3, roughness: 0.5 });
    box(0, 0.16, 0, 0.92, 0.12, 2.0, dark, car);                       // chassis on the rails
    box(0, 0.42, -0.1, 1.0, 0.42, 1.7, body, car);                      // tub
    box(0, 0.42, 0.86, 0.9, 0.36, 0.22, body, car);                     // nose
    box(0, 0.64, 0.96, 0.92, 0.05, 0.12, trim, car); box(-0.52, 0.55, -0.1, 0.04, 0.06, 1.74, trim, car); box(0.52, 0.55, -0.1, 0.04, 0.06, 1.74, trim, car);
    box(0, 0.5, 1.0, 0.18, 0.12, 0.04, mat("#fff2cc", { emissive: "#fff2cc", emissiveIntensity: 1.1 }), car); // headlamp
    [0.32, -0.42].forEach((z) => { box(0, 0.66, z, 0.8, 0.08, 0.5, seat, car); box(0, 0.86, z - 0.26, 0.8, 0.38, 0.07, seat, car); }); // two seats (front: Grimble)
    box(0, 0.98, 0.62, 0.7, 0.04, 0.04, dark, car); box(0, 0.98, -0.12, 0.7, 0.04, 0.04, dark, car); // lap bars
    const wg = new THREE.CylinderGeometry(0.1, 0.1, 0.08, 14); [[-0.36, 0.7], [0.36, 0.7], [-0.36, -0.7], [0.36, -0.7]].forEach(([x, z]) => { const w = new THREE.Mesh(wg, dark); w.rotation.z = Math.PI / 2; w.position.set(x, 0.07, z); car.add(w); });
  }
  // Conductor Grimble at the front: Moth's final 96x112 front-idle, animated 0/1. No cutout, no crop.
  // Smaller than v1 so a rider still sees the track ahead (lower-left of the seat view, not half the frame).
  const GCW = 96, GCH = 112, GOY = 108, GHGT = 0.72;
  const grim = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false }));
  // Feet on the front seat, offset to the side so a rider can see past him down the track.
  // Head sits near rider eye height so the face clears the seat back without filling the frame.
  grim.center.set(0.5, (GCH - GOY) / GCH); grim.scale.set(GHGT * GCW / GCH, GHGT, 1); grim.position.set(0.34, 0.72, 0.38); grim.visible = false; car.add(grim);
  { const c = document.createElement("canvas"); c.width = GCW; c.height = GCH; const g = c.getContext("2d"); g.imageSmoothingEnabled = false;
    const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace;
    grim.material.map = t; grim.material.needsUpdate = true;
    const paint = (e) => { const GC = window.GrimbleConductor; if (!GC || !GC.ready) return; g.clearRect(0, 0, GCW, GCH); GC.renderFront(g, e, GCW / 2, GOY); t.needsUpdate = true; grim.visible = true; };
    let lastF = -1, grimRaf = 0;
    const tickGrim = (now) => { const e = { st: "idle", anim: now * 0.06 }; const f = Math.floor((e.anim) / 24) % 2; if (f !== lastF) { lastF = f; paint(e); } grimRaf = requestAnimationFrame(tickGrim); };
    const start = () => { if (window.GrimbleConductor && window.GrimbleConductor.ready) tickGrim(performance.now()); else { const sh = window.GrimbleConductor && window.GrimbleConductor.sheet; if (sh) sh.addEventListener("load", () => tickGrim(performance.now()), { once: true }); } };
    start(); grim._tickStop = () => cancelAnimationFrame(grimRaf); }

  // ---------------- shops along the laps + promo panels above the shopfronts ----------------
  const PANEL_Y = 4.4, EYE_UP = 1.5; // panel centre (banner is at 2.47); a seated rider's eye 1.5 m above the track = 4.5 m, so the view at the panel stays level
  const shopStops = [];
  geoms.forEach((g, gi) => g.shops.forEach((sh) => {
    let best = null, bd = 1e9; for (const q of S) { if (q.zone !== "lap" + (gi + 1)) continue; const d = (q.p.x - sh.mid[0]) ** 2 + (q.p.z - sh.mid[1]) ** 2; if (d < bd) { bd = d; best = q; } }
    const panel = V3(sh.mid[0] + sh.inward[0] * 0.075, PANEL_Y, sh.mid[1] + sh.inward[1] * 0.075);
    const grp = new THREE.Group(); grp.position.set(panel.x, 0, panel.z); grp.rotation.y = Math.atan2(sh.inward[0], sh.inward[1]); scene.add(grp);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 1.12), new THREE.MeshStandardMaterial({ roughness: 0.9, emissive: "#ffffff", emissiveIntensity: 0.12 })); mesh.position.set(0, PANEL_Y, 0); mesh.visible = false; grp.add(mesh);
    shopStops.push({ id: sh.id, num: sh.num, ci: gi + 1, s: best ? best.s : 0, panel, mesh, promo: null, vendor: false, front: sh.front, inward: sh.inward });
  }));
  shopStops.sort((a, b) => a.s - b.s);
  function promoTex(text, test) {
    return canvasTex(1000, 448, (c, w, h) => {
      c.fillStyle = PAL.paper; c.fillRect(0, 0, w, h); c.strokeStyle = PAL.moss; c.lineWidth = 14; c.strokeRect(7, 7, w - 14, h - 14); c.strokeStyle = "#f3d98b"; c.lineWidth = 6; c.strokeRect(22, 22, w - 44, h - 44);
      c.fillStyle = PAL.ink; c.textAlign = "center"; c.textBaseline = "middle";
      let fs = 64, lines = []; const wrap = () => { lines = []; c.font = `bold ${fs}px Georgia, serif`; let cur = ""; String(text).split(/\s+/).forEach((wd) => { const t2 = cur ? cur + " " + wd : wd; if (c.measureText(t2).width > w - 110 && cur) { lines.push(cur); cur = wd; } else cur = t2; }); if (cur) lines.push(cur); };
      wrap(); while (fs > 26 && lines.length * fs * 1.2 > h - (test ? 150 : 90)) { fs -= 4; wrap(); }
      const y0 = h / 2 - (lines.length - 1) * fs * 0.6 + (test ? 26 : 0); lines.forEach((ln, i) => c.fillText(ln, w / 2, y0 + i * fs * 1.2));
      if (test) { c.fillStyle = "#8a2d1d"; c.fillRect(w / 2 - 90, 34, 180, 54); c.fillStyle = "#fff"; c.font = "bold 40px system-ui, sans-serif"; c.fillText("TEST", w / 2, 62); }
    });
  }
  function setVendors(ids) { const set = new Set(ids || []); shopStops.forEach((st) => { st.vendor = set.has(st.id); }); buildProfile(); }
  function setPromos(map) { // map: spotId -> {text, test} | null (only approved promos ever get here)
    shopStops.forEach((st) => { const p = map[st.id] || null; st.promo = p && p.text ? p : null;
      if (st.promo) { st.mesh.material.map = promoTex(st.promo.text, st.promo.test); st.mesh.material.emissiveMap = st.mesh.material.map; st.mesh.material.needsUpdate = true; st.mesh.visible = true; } else st.mesh.visible = false; });
    buildProfile();
  }

  // ---------------- speed profile (m/s), smoothed so it eases in and out ----------------
  const STOP_V = 0.45, LAP = 4.0, FAST = 7.0, LOOP = 6.0, STATION = 1.2, ACC = 1.6, DEC = 1.6, DWELL = 2.0;
  let prof = new Float32Array(N + 1);
  function buildProfile() {
    const v = new Float32Array(N + 1);
    for (let i = 0; i <= N; i++) { const q = S[i]; v[i] = q.zone === "loop" ? LOOP : q.zone.startsWith("lap") ? LAP : q.zone === "station" ? STATION : FAST; }
    shopStops.forEach((st) => { if (!st.vendor) return; for (let i = Math.max(0, Math.floor((st.s - 0.3) / DS)); i <= Math.min(N, Math.ceil((st.s + 0.3) / DS)); i++) v[i] = Math.min(v[i], STOP_V); }); // eases into each vendor stop
    v[0] = 0.25; v[N] = 0;
    for (let i = N - 1; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] * v[i + 1] + 2 * DEC * DS));
    for (let i = 1; i <= N; i++) v[i] = Math.min(v[i], Math.sqrt(v[i - 1] * v[i - 1] + 2 * ACC * DS));
    for (let i = 0; i < N; i++) v[i] = Math.max(v[i], 0.12); // never stalls on the way
    prof = v;
  }
  buildProfile();
  const speedAt = (s) => prof[Math.max(0, Math.min(N, Math.round(s / DS)))];

  // ---------------- riding ----------------
  // mode: "idle" (waiting at the station), "ride" (you're on), "home" (empty, back to the station), "halt" (stopped for Disembark)
  let rideS = 0, mode = "idle", v = 0, dwell = 0, dwellEnd = 0, dwellAt = null, visited = new Set(), lastStop = null, haltWas = null;
  const camQ = new THREE.Quaternion(), tmpM = new THREE.Matrix4(), tmpO = new THREE.Camera(); // a Camera, so lookAt points its -z (the view) at the target
  function placeCar(s) { const q = at(s), b = q.up.clone().cross(q.t).normalize(); tmpM.makeBasis(b, q.up, q.t); car.quaternion.setFromRotationMatrix(tmpM); car.position.copy(q.p).addScaledVector(q.up, 0.06); return q; }
  placeCar(0);
  function shopNear(s) { let best = null, bd = 1e9; for (const st of shopStops) { const d = Math.abs(st.s - s); if (d < bd) { bd = d; best = st; } } return best ? { st: best, d: bd } : null; }
  // the shop whose stop you're at: from 1.5 m before it, through the ~2 s stop, until 3 m after it
  function stopCard() { const st = dwellAt || lastStop; if (!st) return null; const d = rideS - st.s; return d > -1.5 && d < 3.0 ? st : null; }
  return {
    boardPath(x, z) { const [o, i] = sUV(x, z), h = stationH(x, z); // the walk to the back seat from where you are
      if (h == null) return BOARD_UP.slice();
      if (o <= SB.o1 && i <= SB.i1 + 0.05 && h < deckY - 0.01) return BOARD_UP.slice(4); // on the steps
      if (i < DECK.i0) return BOARD_UP.slice(5); // on the landing
      return [DECK_SPOT]; },
    SIT_EYE: EYE_UP - 0.1, // eye above the seat (feet at track + 0.1)
    LEN, FOOT, ON_DECK, SEAT, BOARD_UP, DECK_SPOT, STAIR_FOOT, DWELL, shopStops, loops, solid, stationH, deckY, setPromos, setVendors, speedAt, curveAt: at, car, grim, // car/grim: local preview / screenshots only
    get riding() { return mode === "ride"; }, get idle() { return mode === "idle"; }, get mode() { return mode; }, get s() { return rideS; }, get v() { return v; }, get dwell() { return dwell; },
    board() { mode = "ride"; rideS = 0; v = 0.25; dwell = 0; dwellAt = null; lastStop = null; visited = new Set(); this._camInit = false; },
    end() { mode = "idle"; rideS = 0; v = 0; dwell = 0; dwellAt = null; lastStop = null; placeCar(0); },
    halt() { if (mode !== "ride") return; haltWas = mode; mode = "halt"; v = 0; dwell = 0; dwellAt = null; },
    home() { if (mode === "halt" || mode === "ride") { mode = "home"; dwell = 0; dwellAt = null; lastStop = null; } }, // empty car finishes the loop
    jump(s) { rideS = Math.max(0, Math.min(LEN, s)); placeCar(rideS); visited = new Set([...visited].filter((id) => { const st = shopStops.find((q) => q.id === id); return st && st.s < rideS; })); }, // local preview / screenshots only
    // one step. Returns {done, q, card} (card: the vendor shop you're stopped at, for the two buttons)
    step(dt) {
      if (mode === "idle" || mode === "halt") return mode === "halt" ? { done: false, q: at(rideS), card: null } : null;
      if (dwell > 0) { dwell = Math.max(0, (dwellEnd - performance.now()) / 1000); v = 0; if (dwell <= 0) { dwell = 0; lastStop = dwellAt; dwellAt = null; } } // ~2 s on the clock, even on a slow phone
      else {
        const vt = mode === "home" ? Math.max(speedAt(rideS), 2.0) : speedAt(rideS); v += (vt - v) * Math.min(1, dt * 3); const nxt = rideS + Math.max(v, 0.2) * dt;
        const st = mode === "ride" ? shopStops.find((q) => q.vendor && !visited.has(q.id) && q.s > rideS - 0.01 && q.s <= nxt) : null;
        if (st) { rideS = st.s; v = 0; dwell = DWELL; dwellEnd = performance.now() + DWELL * 1000; dwellAt = st; visited.add(st.id); } else rideS = nxt;
      }
      const done = rideS >= LEN - 0.05; if (done) rideS = LEN - 0.05;
      const q = placeCar(rideS); if (done && mode === "home") { this.end(); return { done: true, q, card: null, home: true }; }
      return { done, q, card: mode === "ride" ? stopCard() : null };
    },
    // the rider's camera: in the back seat. Level (world up, looking straight ahead) except inside a loop; at a vendor
    // stop it turns to look straight at that shop's promo panel (or its shopfront at eye level) for the stop
    eyeAt(s) { const q = at(s), up = q.inLoop ? q.up : V3(0, 1, 0); return q.p.clone().addScaledVector(up, EYE_UP).addScaledVector(q.t, -0.42); },
    camera(cam, dt) {
      const q = at(rideS), eye = this.eyeAt(rideS);
      let look, up;
      if (q.inLoop) { look = q.p.clone().addScaledVector(q.t, 6).addScaledVector(q.up, EYE_UP); up = q.up; }
      else { const h = V3(q.t.x, 0, q.t.z); if (h.lengthSq() < 1e-6) h.set(0, 0, 1); h.normalize(); look = eye.clone().addScaledVector(h, 6); up = V3(0, 1, 0);
        const st = mode === "ride" ? (dwellAt || stopCard() || shopStops.find((z) => z.vendor && !visited.has(z.id) && z.s - rideS < 2.5 && z.s >= rideS)) : null;
        if (st) { const d = Math.abs(st.s - rideS), w = dwellAt === st ? 1 : sstep(2.5, 0.2, d);
          const tgt = st.promo ? st.panel.clone() : st.panel.clone().setY(eye.y); look = look.lerp(tgt, w); } }
      tmpO.position.copy(eye); tmpO.up.copy(up); tmpO.lookAt(look);
      if (!this._camInit) { camQ.copy(tmpO.quaternion); this._camInit = true; } else camQ.slerp(tmpO.quaternion, Math.min(1, dt * 5));
      cam.position.copy(eye); cam.quaternion.copy(camQ); cam.updateMatrixWorld();
    },
  };
}
