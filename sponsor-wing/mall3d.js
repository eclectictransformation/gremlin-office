// The Desks mall, 3D. Same straight-wall style as the employee office (see kit3d.js). LOCAL BUILD.
import { THREE, PAL, H, R, EYE, FLOOR, canvasTex, plate, makeKit } from "./kit3d.js";
import * as L from "./layout.js";
import { buildTrain } from "./train3d.js";
import { buildWings } from "./mall-wings3d.js"; // Dec 1 2026 NEM build: wellness wing, Multiplex, restrooms, car, NEM logo

export function webglOK() { try { const c = document.createElement("canvas"); return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl"))); } catch { return false; } }
const yawTo = (dx, dz) => Math.atan2(-dx, -dz);
const ryFace = (nx, nz) => Math.atan2(nx, nz); // turns a group so its +z points along (nx, nz)

export function startMall(root, opts) {
  const { spots = [], shopLook = () => null, officeOpen = false, walkers = () => [], onActions = () => {}, onPlace = () => {}, onFloor = () => {}, onRide = () => {}, onSit = () => {}, onFall = () => {}, onTrain = () => {}, onTrainShop = () => {},
    onLand = () => {}, onBoost = () => {}, onFountain = () => {}, onArcade = () => {}, onPortal = (href) => { location.href = href; },
    onLead = () => {}, onTheater = () => {}, onSign = () => {}, onCar = () => {} } = opts; // Dec 1 2026: leave a message, Multiplex, restroom signs, the car
  root.innerHTML = ""; root.classList.add("mall3d");
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: !!opts.demo });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  root.appendChild(renderer.domElement);
  const cam = new THREE.PerspectiveCamera(70, 1, 0.1, 7000); cam.rotation.order = "YXZ";

  // ================= downstairs: the mall =================
  const scene = new THREE.Scene(); scene.background = new THREE.Color("#dcd6c6"); scene.fog = new THREE.Fog("#dcd6c6", 80, 230); // t1165u: pushed back again for the bigger mall (was 45, 140)
  scene.add(new THREE.HemisphereLight("#fff6e6", "#7d8a6e", 1.25)); { const s = new THREE.DirectionalLight("#fff1d6", 1.1); s.position.set(6, 10, 4); scene.add(s); } scene.add(new THREE.AmbientLight("#ffffff", 0.25));
  const K = makeKit(scene), { box, plane, wallSeg, floorPoly, lightPanel, door } = K;
  const loader = new THREE.TextureLoader(); loader.setCrossOrigin("anonymous"); // (was used below but never made)
  const W = L.buildWalk(R), geoms = W.geoms;
  const actions = []; // {x,z,r,label,run,floor}
  const places = [];  // list + map: {key,label,group,x,z,yaw,floor?}
  const GARDEN_BACK = { x: 0, z: 0, yaw: 0 }; // where you come back in from the garden (in front of the garden doors)
  const segLen = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

  // floors (office colours) + the gallery's sage rug in the middle of each circle
  floorPoly(L.hubPoly(), FLOOR.gallery);
  const rug = (x, z, r) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 48), K.mat(PAL.sage)); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.005, z); scene.add(m); };
  // vaulted ceiling at 20 ft (kit3d H): flat at H, with a dome over the hub and over each circle (t1165u: bigger)
  const ceilY = K.vaultCeiling(-110, 110, -120, 80, [{ x: 0, z: 0, r: 18.6, h: 4.2 }, ...L.CIRCLES.map(L.circleGeom).map((g) => ({ x: g.center[0], z: g.center[1], r: 14, h: 3.0 }))]);
  // hub walls
  const hp = L.hubPoly();
  for (let i = 0; i < 6; i++) {
    const a = hp[i], b = hp[(i + 1) % 6], Lh = segLen(a, b), ang = i * 60, gaps = [], u = [(b[0] - a[0]) / Lh, (b[1] - a[1]) / Lh];
    const at = (R) => { const r = L.roomOff(R); return Lh / 2 + (R.offset || 0) * (r.side[0] * u[0] + r.side[1] * u[1]); }; // metres from a
    const C = L.CIRCLES.find((c) => c.angle === ang);
    if (C) gaps.push({ c: Lh / 2, w: C.corridorW, top: H }); // the ways into the circles: wide and open to the ceiling
    L.BIG_ROOMS.filter((R) => R.angle === ang).forEach((R) => gaps.push({ c: at(R), w: R.opening, top: R.top })); // the giant doorways
    if (ang === L.ESCALATOR.angle) gaps.push({ c: at(L.ESCALATOR), w: L.ESCALATOR.opening });
    if (ang === L.ENTRANCE.angle) L.ENTRANCE.doors.filter((d) => d.grand).forEach((d) => gaps.push({ c: Lh / 2 + d.offset, w: d.grand.w, top: d.grand.top }));
    wallSeg(a[0], a[1], b[0], b[1], gaps);
  }
  for (let x = -15; x <= 15; x += 7.5) for (let z = -15; z <= 15; z += 7.5) if (Math.hypot(x, z) > 6 && Math.hypot(x, z) < 19) lightPanel(x, z, 1.4, 0.7, 0, ceilY(x, z));

  // ---- the giant doorways (t1165u) and the grand art gallery doorway: columns, a lintel, an arch, a big name plate ----
  const gold = K.mat("#c9a24a", { metalness: 0.55, roughness: 0.35 }), stone = K.mat("#efe9db", { roughness: 0.7 }), deep = K.mat(PAL.moss);
  function bigNamePlate(text) { return canvasTex(1024, 220, (c, w, h) => { c.fillStyle = PAL.moss; c.fillRect(0, 0, w, h); c.strokeStyle = "#f3d98b"; c.lineWidth = 10; c.strokeRect(10, 10, w - 20, h - 20);
    let fs = 120; c.font = `bold ${fs}px Georgia, serif`; while (c.measureText(text).width > w - 90) { fs -= 4; c.font = `bold ${fs}px Georgia, serif`; }
    c.fillStyle = PAL.paper; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(text, w / 2, h / 2 + 6); }); }
  // p: middle of the opening on the wall, n: unit vector into the hub (the side you see it from), w: opening width, top: opening height
  function grandFrame(p, n, w, top, label, fancy) {
    const g = new THREE.Group(); g.position.set(p[0] + n[0] * 0.08, 0, p[1] + n[1] * 0.08); g.rotation.y = ryFace(n[0], n[1]); scene.add(g);
    const colR = fancy ? 0.34 : 0.28, colH = top - 0.25;
    [-1, 1].forEach((k) => { const x = k * (w / 2 + colR * 0.6);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(colR, colR * 1.08, colH, 24), stone); col.position.set(x, colH / 2 + 0.25, 0.1); g.add(col);
      K.box(x, 0.125, 0.1, colR * 2.6, 0.25, colR * 2.6, gold, g); K.box(x, colH + 0.33, 0.1, colR * 2.7, 0.18, colR * 2.7, gold, g); });
    K.box(0, top + 0.18, 0.1, w + colR * 4.2, 0.36, 0.5, stone, g); K.box(0, top + 0.02, 0.36, w + colR * 4.2, 0.06, 0.06, gold, g);
    if (fancy) { // an arch over the lintel with a keystone, and a soft glow inside it
      const ar = Math.min(w / 2 + 0.2, (H - top - 0.4)); if (ar > 0.3) { const arch = new THREE.Mesh(new THREE.TorusGeometry(w / 2 + 0.1, 0.16, 10, 48, Math.PI), gold); arch.scale.set(1, (H - top - 0.45) / (w / 2 + 0.1), 1); arch.position.set(0, top + 0.36, 0.1); g.add(arch);
        const fan = new THREE.Mesh(new THREE.CircleGeometry(w / 2, 48, 0, Math.PI), new THREE.MeshBasicMaterial({ color: "#f3d98b", transparent: true, opacity: 0.35, toneMapped: false })); fan.scale.set(1, (H - top - 0.55) / (w / 2), 1); fan.position.set(0, top + 0.36, 0.06); g.add(fan);
        K.box(0, H - 0.2, 0.12, 0.4, 0.45, 0.3, gold, g); } }
    plane(bigNamePlate(label), Math.min(w + 0.6, 5.2), Math.min(w + 0.6, 5.2) * 220 / 1024, 0, top + (fancy ? -0.55 : 0.75), fancy ? 0.4 : 0.38, 0, g);
    return g;
  }
  // entrance face: four doors (Back to the Desks, Gremlin World, Art gallery, Employee office)
  let galleryDoor = null;
  {
    const E = L.entranceFrame(), m = E.m, al = E.al, inward = E.inward;
    L.ENTRANCE.doors.forEach((d) => {
      const p = [m[0] + al[0] * d.offset, m[1] + al[1] * d.offset];
      if (d.grand) { // the art gallery: a grand doorway you walk right into. Behind it, a short warm-lit way in.
        const G = d.grand, out = [-inward[0], -inward[1]], v = (u, s) => [p[0] + out[0] * u + al[0] * s, p[1] + out[1] * u + al[1] * s];
        grandFrame(p, inward, G.w, G.top, d.label, true);
        const fl = [v(0, -G.w / 2), v(0, G.w / 2), v(G.d, G.w / 2), v(G.d, -G.w / 2)]; floorPoly(fl, FLOOR.room);
        wallSeg(...fl[0], ...fl[3]); wallSeg(...fl[1], ...fl[2]);
        const back = new THREE.Group(); const bp = v(G.d - 0.05, 0); back.position.set(bp[0], 0, bp[1]); back.rotation.y = ryFace(inward[0], inward[1]); scene.add(back);
        const glow = canvasTex(256, 512, (c, w, h) => { const gr = c.createLinearGradient(0, h, 0, 0); gr.addColorStop(0, "#fff6dc"); gr.addColorStop(0.55, "#f3d98b"); gr.addColorStop(1, "#e9b86a"); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
        const gm = new THREE.Mesh(new THREE.PlaneGeometry(G.w, H), new THREE.MeshBasicMaterial({ map: glow, toneMapped: false })); gm.position.set(0, H / 2, 0); back.add(gm);
        const lt = new THREE.PointLight("#ffe2a8", 6, 14, 1.6); lt.position.set(p[0] + inward[0] * 1.2, 3.4, p[1] + inward[1] * 1.2); scene.add(lt);
        const at = [p[0] + inward[0] * 2.2, p[1] + inward[1] * 2.2];
        places.push({ key: "door-gallery", label: d.label, group: "Ways out", x: at[0], z: at[1], yaw: yawTo(-inward[0], -inward[1]) });
        actions.push({ x: at[0], z: at[1], r: 3.2, floor: "mall", label: "Go into the art gallery", run: () => onPortal(d.href) });
        galleryDoor = { href: d.href, poly: W.areas.find((a) => a.name === "gallery-door").poly };
        return;
      }
      const locked = d.key === "office" && !officeOpen;
      const sub = d.key === "office" ? (officeOpen ? "Door open" : "Door closed") : null;
      door(p[0] + inward[0] * 0.07, p[1] + inward[1] * 0.07, ryFace(...inward), locked, d.label, sub);
      const at = [p[0] + inward[0] * 1.6, p[1] + inward[1] * 1.6];
      places.push({ key: "door-" + d.key, label: d.label + (d.key === "office" ? (officeOpen ? "" : " (closed)") : ""), group: "Ways out", x: at[0], z: at[1], yaw: yawTo(-inward[0], -inward[1]) });
      actions.push({ x: at[0], z: at[1], r: 1.8, floor: "mall", label: d.key === "office" ? (officeOpen ? "Go into the employee office" : "The door to the employee office is closed") : d.key === "world" ? "Enter Gremlin World" : "Back to the Desks",
        run: () => { if (d.key === "office") { if (officeOpen && opts.officeHref) location.href = opts.officeHref; } else location.href = d.href; }, disabled: locked });
    });
  }
  places.push({ key: "hub", label: "Middle of the mall", group: "Mall", x: L.SPAWN.x, z: L.SPAWN.z, yaw: L.SPAWN.yaw });

  // the three circles: 30 mixed spots (no categories). Empty spots have a closed rolling gate.
  const shopMeshes = new Map(), shut = new Set(geoms.flatMap((g) => g.shops.map((s) => s.id)));
  const gateM = K.mat("#b9b4a6", { map: canvasTex(64, 256, (c, w, h) => { c.fillStyle = "#c4bfb1"; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 16) { c.fillStyle = "#8d8878"; c.fillRect(0, y, w, 3); c.fillStyle = "#dcd8cc"; c.fillRect(0, y + 3, w, 2); } }), roughness: 0.6, metalness: 0.15 });
  // Two "coming soon" placeholders, each picked at random ONCE (Nov 30 2026) and hardcoded, both in the same circle.
  // Exact lines from Bryan, nothing else.
  const PLACEHOLDERS = {
    "retail-5": ["FYZICAL", "Physical Therapy and Balance", "Hackettstown, New Jersey", "coming soon"], // Spot 15
    "retail-4": ["Nature's Harvest", "Blairstown", "coming soon"],                                         // Spot 14
  };
  function comingSoonTex(lines) {
    return canvasTex(760, 460, (c, w, h) => {
      c.fillStyle = PAL.moss; c.fillRect(0, 0, w, h); c.strokeStyle = "#f3d98b"; c.lineWidth = 10; c.strokeRect(10, 10, w - 20, h - 20);
      c.fillStyle = PAL.paper; c.textAlign = "center"; c.textBaseline = "middle";
      const n = lines.length, sizes = lines.map((_, i) => (i === 0 ? 92 : i === n - 1 ? 50 : 46)), fonts = lines.map((_, i) => (i === 0 ? "bold " : i === n - 1 ? "italic " : "") + "%spx " + (i === 0 ? "Georgia, serif" : "system-ui, sans-serif"));
      const total = sizes.reduce((a, b) => a + b * 1.35, 0); let y = h / 2 - total / 2;
      lines.forEach((t, i) => { let fs = sizes[i]; c.font = fonts[i].replace("%s", fs); while (fs > 20 && c.measureText(t).width > w - 70) { fs -= 2; c.font = fonts[i].replace("%s", fs); }
        y += sizes[i] * 0.675; if (i === n - 1) c.fillStyle = "#f3d98b"; c.fillText(t, w / 2, y); y += sizes[i] * 0.675; });
    });
  }
  geoms.forEach((g) => {
    const C = g.C, c = g.corr;
    floorPoly(g.inner, FLOOR.gallery); // (the rug in the middle is now a fountain, t1165u)
    floorPoly([c.hubL, c.hubR, c.entR, c.entL], FLOOR.hall);
    wallSeg(c.hubL[0], c.hubL[1], c.entL[0], c.entL[1]); wallSeg(c.hubR[0], c.hubR[1], c.entR[0], c.entR[1]);
    // (the Contractors / Retail / Food name plates over the ways in are gone: Bryan, Nov 30 2026)
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; const lx = g.center[0] + Math.cos(a) * 8.5, lz = g.center[1] + Math.sin(a) * 8.5; lightPanel(lx, lz, 1.4, 0.7, -a, ceilY(lx, lz)); }
    if (g.wing && g.wing.kind === "steampunk") { // the Steampunk Wing, coming soon (Bryan t1165u): a wide opening straight across from the way in, its gate down
      const s = g.wing, La = segLen(s.a, s.b), ow = Math.min(6.4, La - 0.8);
      wallSeg(s.a[0], s.a[1], s.b[0], s.b[1], [{ c: La / 2, w: ow, top: 4.4 }]); wallSeg(s.a[0], s.a[1], s.oa[0], s.oa[1]); wallSeg(s.oa[0], s.oa[1], s.ob[0], s.ob[1]);
      floorPoly([s.a, s.b, s.ob, s.oa], FLOOR.room);
      const gate = new THREE.Group(); gate.position.set(s.mid[0] + s.inward[0] * 0.07, 0, s.mid[1] + s.inward[1] * 0.07); gate.rotation.y = ryFace(s.inward[0], s.inward[1]); scene.add(gate);
      box(0, 2.2, 0, ow, 4.4, 0.04, gateM, gate); box(0, 4.45, 0.02, ow + 0.1, 0.22, 0.24, K.mat(PAL.ink), gate); box(0, 0.05, 0.03, ow, 0.1, 0.06, K.mat(PAL.forest), gate);
      plane(comingSoonTex(["Steampunk Wing", "coming soon"]), 3.4, 2.06, 0, 2.3, 0.035, 0, gate);
      places.push({ key: "steampunk-wing", label: "Steampunk Wing, coming soon", group: C.label, x: s.front[0], z: s.front[1], yaw: yawTo(-s.inward[0], -s.inward[1]) });
      actions.push({ x: s.mid[0], z: s.mid[1], r: 4, floor: "mall", label: "Steampunk Wing, coming soon", info: true });
    }
    g.shops.forEach((s, i) => {
      const k = i + 1, La = segLen(s.a, s.b);
      wallSeg(s.a[0], s.a[1], s.b[0], s.b[1], [{ c: La / 2, w: L.OPENING }]);   // shop front with its opening
      wallSeg(s.a[0], s.a[1], s.oa[0], s.oa[1]);                                // side wall
      if (k === g.shops.length) wallSeg(s.b[0], s.b[1], s.ob[0], s.ob[1]);     // last side wall
      wallSeg(s.oa[0], s.oa[1], s.ob[0], s.ob[1]);                              // back wall
      floorPoly([s.a, s.b, s.ob, s.oa], FLOOR.room);
      const cen = [(s.a[0] + s.b[0] + s.oa[0] + s.ob[0]) / 4, (s.a[1] + s.b[1] + s.oa[1] + s.ob[1]) / 4]; lightPanel(cen[0], cen[1]);
      // required hanging banner above the shop front. Empty until the shop gives its own.
      const bg = new THREE.Group(); bg.position.set(s.mid[0] + s.inward[0] * 0.09, 0, s.mid[1] + s.inward[1] * 0.09); bg.rotation.y = ryFace(s.inward[0], s.inward[1]); scene.add(bg);
      box(-1.3, 2.86, 0.02, 0.02, 0.28, 0.02, K.mat(PAL.ink), bg); box(1.3, 2.86, 0.02, 0.02, 0.28, 0.02, K.mat(PAL.ink), bg); // the two hangers
      const banner = plane(plate("", null), 2.9, 0.5, 0, 2.47, 0.03, 0, bg);
      // pictures on the back wall (up to five), facing into the shop
      const back = lerp(s.oa, s.ob, 0.5), bn = [cen[0] - back[0], cen[1] - back[1]], bl = Math.hypot(...bn);
      const wg = new THREE.Group(); wg.position.set(back[0] + bn[0] / bl * 0.08, 0, back[1] + bn[1] / bl * 0.08); wg.rotation.y = ryFace(bn[0] / bl, bn[1] / bl); scene.add(wg);
      // closed rolling gate (Bryan: like a mall after closing). Down while the spot is empty; you can't walk in.
      const gate = new THREE.Group(); gate.position.set(s.mid[0] + s.inward[0] * 0.07, 0, s.mid[1] + s.inward[1] * 0.07); gate.rotation.y = ryFace(s.inward[0], s.inward[1]); scene.add(gate);
      box(0, 1.1, 0, L.OPENING, 2.2, 0.04, gateM, gate); box(0, 2.27, 0.02, L.OPENING + 0.1, 0.2, 0.22, K.mat(PAL.ink), gate); box(0, 0.05, 0.03, L.OPENING, 0.1, 0.06, K.mat(PAL.forest), gate);
      box(0, 0.32, 0.05, 0.36, 0.06, 0.05, K.mat(PAL.ink), gate);
      const ph = PLACEHOLDERS[s.id]; if (ph) plane(comingSoonTex(ph), 1.9, 1.15, 0, 1.35, 0.035, 0, gate);
      shopMeshes.set(s.id, { banner, wall: wg, wallLen: segLen(s.oa, s.ob), gate });
      const lab = (window.DesksMall && window.DesksMall.spotLabel) ? window.DesksMall.spotLabel(s) : "Spot " + s.num;
      places.push({ key: s.id, label: lab, group: C.label, x: s.front[0], z: s.front[1], yaw: yawTo(-s.inward[0], -s.inward[1]), spot: s });
      actions.push({ x: s.mid[0], z: s.mid[1], r: 3, floor: "mall", label: lab, info: true, spotId: s.id });
      // Dec 1 2026 (Bryan t1190u / t1211u): "Leave a message" on every shop. Empty spots: the message goes to Bryan.
      actions.push({ x: s.mid[0], z: s.mid[1], r: 3, floor: "mall", label: "Leave a message", lead: true, run: () => onLead({ spot: s.id, label: lab }) });
    });
    places.push({ key: "circle-" + C.key, label: C.label + " (middle)", group: C.label, x: g.center[0], z: g.center[1], yaw: yawTo(g.out[0], g.out[1]) });
  });

  // rooms off the hub
  function sideRoom(R0, key, label) {
    const r = L.roomOff(R0), p = r.poly;
    floorPoly(p, FLOOR.room); wallSeg(p[0][0], p[0][1], p[3][0], p[3][1]); wallSeg(p[1][0], p[1][1], p[2][0], p[2][1]); wallSeg(p[3][0], p[3][1], p[2][0], p[2][1]);
    const gg = new THREE.Group(); gg.position.set(r.mid[0] - r.out[0] * 0.08, 0, r.mid[1] - r.out[1] * 0.08); gg.rotation.y = ryFace(-r.out[0], -r.out[1]); scene.add(gg);
    plane(plate(label, null), 1.6, 0.5, 0, 2.6, 0, 0, gg);
    lightPanel(...r.at(R0.d / 2, 0), 1.2, 0.6);
    return r;
  }
  // ---- arcade cabinets (Dec 1 2026): plain boxes in the mall colours, a lit marquee with the name, a screen. No new art:
  // the PIECES screen shows one of the existing PIECES fighters (gh-sprites.js), the rest show their name only. ----
  const cabinetMeshes = [];
  function cabScreenTex(cb) { return canvasTex(512, 384, (c, w, h) => { c.fillStyle = "#0b0d0b"; c.fillRect(0, 0, w, h); c.strokeStyle = "#54664A"; c.lineWidth = 10; c.strokeRect(5, 5, w - 10, h - 10);
    c.textAlign = "center"; c.textBaseline = "middle";
    if (cb.sprite && window.GHSprites) { try { const G = window.GHSprites, id = G.FIGHTERS[0].id, cv = document.createElement("canvas"); cv.width = 96; cv.height = 112; G.render(cv.getContext("2d"), id, { st: "idle", anim: 0, z: 0, gh: 0, x: 0, d: 0, t: 0 }, 48, 108, 1);
      c.imageSmoothingEnabled = false; c.drawImage(cv, w / 2 - 80, 18, 160, 187); } catch (e) {} }
    let fs = cb.sprite ? 64 : 76; c.font = `bold ${fs}px Georgia, serif`; while (fs > 24 && c.measureText(cb.label).width > w - 60) { fs -= 4; c.font = `bold ${fs}px Georgia, serif`; }
    c.fillStyle = "#f3d98b"; c.fillText(cb.label, w / 2, cb.sprite ? h - 70 : h / 2 - (cb.src || cb.label === "Coming soon" ? 0 : 30));
    if (!cb.src && cb.label !== "Coming soon") { c.font = "italic 44px system-ui, sans-serif"; c.fillStyle = PAL.paper; c.fillText("coming soon", w / 2, h / 2 + 50); } }); }
  function arcadeCabinet(p, face, cb) {
    const g = new THREE.Group(); g.position.set(p[0], 0, p[1]); g.rotation.y = ryFace(face[0], face[1]); scene.add(g);
    const body = K.mat(cb.src ? PAL.moss : "#4a3b30"), trim = K.mat(PAL.ink), lit = cb.src ? 1 : 0.35;
    // lower body (front at z 0.4), set-back upper body (front at z 0) so the screen leans back into it, a marquee box on top
    const parts = [box(0, 0.5, 0, 0.92, 1.0, 0.8, body, g), box(0, 1.5, -0.2, 0.92, 1.0, 0.4, body, g), box(0, 1.98, -0.04, 0.92, 0.3, 0.52, body, g),
      box(0, 0.45, 0.405, 0.92, 0.8, 0.02, trim, g), box(0, 1.04, 0.4, 0.94, 0.08, 0.36, K.mat(PAL.forest), g),
      box(-0.475, 1.15, 0.02, 0.03, 2.1, 0.86, trim, g), box(0.475, 1.15, 0.02, 0.03, 2.1, 0.86, trim, g)];
    parts[4].rotation.x = 0.18; // the control deck, tipped toward you
    box(-0.18, 1.1, 0.44, 0.07, 0.1, 0.07, K.mat("#8a2d1d"), g); box(0.08, 1.09, 0.46, 0.09, 0.03, 0.09, K.mat("#f5c518"), g); box(0.24, 1.09, 0.46, 0.09, 0.03, 0.09, K.mat("#B8775A"), g);
    const scr = plane(cabScreenTex(cb), 0.74, 0.555, 0, 1.47, 0.11, 0, g, { emissive: "#ffffff", emissiveMap: null, emissiveIntensity: 0 });
    scr.material.emissiveMap = scr.material.map; scr.material.emissiveIntensity = 0.85 * lit; scr.rotation.x = -0.2;
    const mq = plane(plate(cb.label, null, { w: 512, h: 128 }), 0.88, 0.22, 0, 1.98, 0.225, 0, g, { emissive: "#ffffff", emissiveIntensity: 0 }); mq.material.emissiveMap = mq.material.map; mq.material.emissiveIntensity = 0.6 * lit;
    box(0, 2.15, -0.04, 0.95, 0.04, 0.56, trim, g);
    [...parts, scr, mq].forEach((m) => { m.userData.cab = cb; cabinetMeshes.push(m); });
    return g;
  }
  // ---- the three giant doorways and their rooms (t1165u). Name labels only: Movie theater, Arcade, Library. ----
  // Arcade: doors to the games that already exist (now with Gremlin Bowling). Movie theater and Library: coming soon.
  const roomSolids = [];
  L.BIG_ROOMS.forEach((R0) => {
    const r = L.roomOff(R0), p = r.poly, n = [-r.out[0], -r.out[1]];
    floorPoly(p, R0.key === "theater" ? "#4a3b30" : FLOOR.room); wallSeg(p[0][0], p[0][1], p[3][0], p[3][1]); wallSeg(p[1][0], p[1][1], p[2][0], p[2][1]);
    if (R0.key !== "theater") wallSeg(p[3][0], p[3][1], p[2][0], p[2][1]); // Dec 1: the Multiplex lobby opens into its concourse (mall-wings3d.js)
    grandFrame(r.mid, n, R0.opening, R0.top, R0.label, false);
    for (let u = 2.5; u < R0.d; u += 3.5) lightPanel(...r.at(u, 0), 1.4, 0.7, -Math.atan2(r.out[1], r.out[0]));
    const back = new THREE.Group(); const bp = r.at(R0.d - 0.08, 0); back.position.set(bp[0], 0, bp[1]); back.rotation.y = ryFace(n[0], n[1]); scene.add(back);
    if (R0.key === "arcade") { // Dec 1 (t1173u): a walk-in arcade. Cabinets you walk up to; the game opens over the mall.
      L.ARCADE_CABINETS.forEach((cb) => {
        const wallV = R0.w / 2 - 0.45, side = r.side;
        let at, face, hu, hv, u, v;
        if (cb.side === "B") { u = R0.d - 0.45; v = cb.v || 0; face = n; hu = 0.4; hv = 0.48; }
        else { u = cb.u; v = cb.side === "L" ? -wallV : wallV; face = cb.side === "L" ? side : [-side[0], -side[1]]; hu = 0.48; hv = 0.4; }
        at = r.at(u, v); arcadeCabinet(at, face, cb);
        roomSolids.push({ R: R0, u, v, hu, hv });
        const fr = [at[0] + face[0] * 1.05, at[1] + face[1] * 1.05];
        actions.push(cb.src ? { x: fr[0], z: fr[1], r: 1.3, floor: "mall", label: "Play " + cb.label, run: () => onArcade({ key: cb.key, label: cb.label, src: cb.src }) }
          : { x: fr[0], z: fr[1], r: 1.3, floor: "mall", label: cb.label === "Coming soon" ? "Coming soon" : cb.label + ": coming soon", info: true });
        if (cb.src) places.push({ key: "arcade-" + cb.key, label: cb.label + " (Arcade)", group: "Mall", x: fr[0] + face[0] * 0.4, z: fr[1] + face[1] * 0.4, yaw: yawTo(-face[0], -face[1]) });
      });
    } else if (R0.key === "theater") { /* Dec 1 2026: the Multiplex (lobby board, Screen 1-3, restrooms) is built in mall-wings3d.js */
    } else {
      if (R0.key === "theater") { // (before Dec 1: a blank screen and rows of seats. Not used any more.)
        box(0, 3.1, 0.05, 7.2, 3.6, 0.1, K.mat(PAL.ink), back); box(0, 3.1, 0.11, 6.8, 3.3, 0.02, K.mat("#0b0d0b", { roughness: 0.3 }), back);
        [4.5, 6.2, 7.9].forEach((u) => [-2.4, 2.4].forEach((v) => { const a = r.at(u, v), seat = box(a[0], 0.45, a[1], 3.4, 0.07, 0.45, K.mat(PAL.clay)); seat.rotation.y = -Math.atan2(r.out[1], r.out[0]) + Math.PI / 2;
          const bk = r.at(u - 0.2, v), b2 = box(bk[0], 0.8, bk[1], 3.4, 0.4, 0.05, K.mat(PAL.clay)); b2.rotation.y = seat.rotation.y; roomSolids.push({ R: R0, u, v, hu: 0.35, hv: 1.75 }); }));
      } else { // library: plain shelves along both side walls (no titles, no books invented)
        [-1, 1].forEach((k) => { for (let u = 2.2; u < R0.d - 1.2; u += 2.3) { const a = r.at(u, k * (R0.w / 2 - 0.35)), sh = box(a[0], 1.4, a[1], 2.0, 2.8, 0.5, K.mat(PAL.wood)); sh.rotation.y = -Math.atan2(r.out[1], r.out[0]);
          for (let y = 0.45; y < 2.8; y += 0.6) { const s2 = box(a[0] - n[0] * 0, y, a[1], 2.02, 0.05, 0.52, K.mat(PAL.oak)); s2.rotation.y = sh.rotation.y; }
          roomSolids.push({ R: R0, u, v: k * (R0.w / 2 - 0.35), hu: 1.0, hv: 0.3 }); } });
      }
      plane(comingSoonTex([R0.label, "coming soon"]), 3.0, 1.82, 0, R0.key === "theater" ? 5.6 : 2.4, 0.14, 0, back);
    }
    const at = r.at(2.2, 0); places.push({ key: R0.key, label: R0.label, group: "Mall", x: at[0], z: at[1], yaw: yawTo(r.out[0], r.out[1]) });
  });
  const roomSolid = (x, z) => roomSolids.some((s) => { const r = L.roomOff(s.R), dx = x - r.mid[0], dz = z - r.mid[1], u = dx * r.out[0] + dz * r.out[1], v = dx * r.side[0] + dz * r.side[1]; return Math.abs(u - s.u) < s.hu + R && Math.abs(v - s.v) < s.hv + R; });
  // Escalator up (Bryan t1047u): solid (you can't walk through the steps or the sides), and walking onto the
  // bottom carries you up the actual steps. The steps and rails pulse gently, with a "radio upstairs" sign by them.
  const esc = sideRoom(L.ESCALATOR, "escalator", "Escalator");
  // Bigger escalator for the 20 ft ceiling: climbs H - 0.35 over an ~11.5 m run (about 27 degrees), wider steps.
  const ESC = { u0: 2.2, u1: L.ESCALATOR.d - 0.3, rise: H - 0.35, half: L.ESCALATOR.w / 2 - 0.45, steps: 30, stepW: 1.9, rail: 1.05 };
  const escUV = (x, z) => { const dx = x - esc.mid[0], dz = z - esc.mid[1]; return [dx * esc.out[0] + dz * esc.out[1], dx * esc.side[0] + dz * esc.side[1]]; };
  const escFeet = (u) => Math.max(0, Math.min(1, (u - ESC.u0) / (ESC.u1 - ESC.u0))) * ESC.rise + (u >= ESC.u0 - 0.01 ? 0.16 : 0);
  const escSolid = (x, z) => { const [u, v] = escUV(x, z); return u > ESC.u0 - 0.3 && Math.abs(v) < ESC.half; };
  const escGlow = [];
  { const r = esc, steps = ESC.steps, u0 = ESC.u0, u1 = ESC.u1;
    const stepM = ["#3a3d38", "#2b2f2a"].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, metalness: 0, emissive: "#f3d98b", emissiveIntensity: 0 }));
    const railM = new THREE.MeshStandardMaterial({ color: PAL.forest, roughness: 0.85, metalness: 0, emissive: "#f3d98b", emissiveIntensity: 0 });
    escGlow.push(...stepM, railM);
    for (let i = 0; i < steps; i++) { const t = i / steps, u = u0 + (u1 - u0) * t, p = r.at(u, 0), y = ESC.rise * t;
      const st = box(p[0], y + 0.08, p[1], ESC.stepW, 0.16, (u1 - u0) / steps + 0.02, stepM[i % 2]); st.rotation.y = -Math.atan2(r.out[1], r.out[0]) + Math.PI / 2; }
    [-ESC.rail, ESC.rail].forEach((v) => { const a = r.at(u0, v), b = r.at(u1, v), m = lerp(a, b, 0.5), len = segLen(a, b), rise = ESC.rise;
      const rail = box(m[0], rise / 2 + 0.9, m[1], 0.12, 0.12, Math.hypot(len, rise), railM); rail.rotation.order = "YXZ"; rail.rotation.y = -Math.atan2(r.out[1], r.out[0]) + Math.PI / 2; rail.rotation.x = Math.atan2(rise, len); });
    // the little "radio upstairs" sign, same plate style as the other signs, with an arrow pointing up the escalator
    const signTex = canvasTex(512, 220, (c, w, h) => { c.fillStyle = PAL.moss; c.fillRect(0, 0, w, h); c.strokeStyle = "#f3d98b"; c.lineWidth = 8; c.strokeRect(8, 8, w - 16, h - 16);
      c.fillStyle = "#f3d98b"; c.beginPath(); c.moveTo(w / 2, 24); c.lineTo(w / 2 + 46, 78); c.lineTo(w / 2 + 16, 78); c.lineTo(w / 2 + 16, 104); c.lineTo(w / 2 - 16, 104); c.lineTo(w / 2 - 16, 78); c.lineTo(w / 2 - 46, 78); c.closePath(); c.fill();
      c.fillStyle = PAL.paper; c.textAlign = "center"; c.textBaseline = "middle"; c.font = "bold 58px Georgia, serif"; c.fillText("radio upstairs", w / 2, 156, w - 50); });
    const sp = r.at(u0 - 0.15, 1.5), sg = new THREE.Group(); sg.position.set(sp[0], 0, sp[1]); sg.rotation.y = ryFace(-r.out[0], -r.out[1]); scene.add(sg);
    box(0, 0.75, -0.04, 0.08, 1.5, 0.08, K.mat(PAL.ink), sg);
    const sign = plane(signTex, 1.1, 0.47, 0, 1.75, 0.0, 0, sg, { emissive: "#ffffff", emissiveMap: signTex, emissiveIntensity: 0 });
    escGlow.push(sign.material);
    const at = r.at(1.3, 0);
    places.push({ key: "escalator", label: "Escalator (to upstairs)", group: "Mall", x: at[0], z: at[1], yaw: yawTo(r.out[0], r.out[1]) });
  }

  // ================= stage + big screen + benches (Bryan, Nov 30 2026) =================
  // 20 ft x 10 ft stage in the middle of the hub, facing the entrance doors (+z). The big screen is BLANK.
  const ST = L.STAGE, stZ0 = ST.z - ST.d / 2, stZ1 = ST.z + ST.d / 2;
  box(ST.x, ST.h / 2, ST.z, ST.w, ST.h, ST.d, K.mat(PAL.wood));
  box(ST.x, ST.h + 0.02, ST.z, ST.w + 0.04, 0.04, ST.d + 0.04, K.mat(PAL.oak, { roughness: 0.6 }));
  box(ST.x, ST.h / 2, stZ1 + 0.012, ST.w + 0.01, ST.h - 0.08, 0.02, K.mat(PAL.forest));
  const SCR = { w: 5.6, h: 3.15, bottom: 2.4, z: stZ0 + 0.35 }; SCR.y = SCR.bottom + SCR.h / 2;
  [-1, 1].forEach((k) => box(ST.x + k * (SCR.w / 2 - 0.4), (ST.h + SCR.bottom) / 2, SCR.z - 0.1, 0.14, SCR.bottom - ST.h, 0.14, K.mat(PAL.ink)));
  box(ST.x, SCR.y, SCR.z, SCR.w + 0.2, SCR.h + 0.2, 0.12, K.mat(PAL.ink));
  box(ST.x, SCR.y, SCR.z + 0.065, SCR.w, SCR.h, 0.01, K.mat("#0b0d0b", { roughness: 0.3 })); // blank screen
  const benchMeshes = [], benchM = K.mat(PAL.oak, { roughness: 0.6 });
  L.BENCHES.forEach((b) => { const cx = (b.x0 + b.x1) / 2, len = b.x1 - b.x0;
    const seat = box(cx, 0.45, b.z, len, 0.07, 0.42, benchM), back = box(cx, 0.8, b.z + 0.19, len, 0.36, 0.05, benchM);
    [b.x0 + 0.15, cx, b.x1 - 0.15].forEach((x) => box(x, 0.21, b.z, 0.08, 0.42, 0.36, K.mat(PAL.forest)));
    seat.userData.bench = b; back.userData.bench = b; benchMeshes.push(seat, back); });
  const benchSolid = (x, z) => L.BENCHES.some((b) => x > b.x0 - R && x < b.x1 + R && Math.abs(z - b.z) < 0.25 + R);
  const stageSolid = (x, z) => Math.abs(x - ST.x) < ST.w / 2 + R && z > stZ0 - R && z < stZ1 + R;
  // anyone can sit, any time: no seat count, no "full"
  actions.push({ x: 0, z: ST.z + 4.9, r: 4.6, floor: "mall", label: "Sit down", sit: true, run: () => sit() });

  // ================= fountains (t1165u): the big one in the middle, one in each circle. Sit at one and look up. =================
  // Over each fountain, a ceiling panel for investors' content (rotates; empty = plain ceiling, the panel isn't shown).
  const FOUNT = L.fountains(), waterM = new THREE.MeshStandardMaterial({ color: "#8fc3d6", roughness: 0.15, metalness: 0.1, emissive: "#5f9db4", emissiveIntensity: 0.25, transparent: true, opacity: 0.92 });
  const rimM = K.mat("#e6dfcf", { roughness: 0.6 }), jets = [];
  FOUNT.forEach((f) => {
    const g = new THREE.Group(); g.position.set(f.x, 0, f.z); scene.add(g);
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(f.r, f.r + 0.08, 0.55, 64, 1, true), rimM); wall.position.y = 0.275; g.add(wall);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(f.r, 0.16, 10, 72), rimM); rim.rotation.x = Math.PI / 2; rim.position.y = 0.56; g.add(rim);
    const water = new THREE.Mesh(new THREE.CircleGeometry(f.r - 0.05, 64), waterM); water.rotation.x = -Math.PI / 2; water.position.y = 0.42; g.add(water);
    const tiers = f.big ? [[1.6, 1.3], [1.0, 2.2], [0.5, 2.95]] : [[0.9, 1.1], [0.45, 1.7]];
    tiers.forEach(([tr, ty], i) => { const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.14 + i * 0.02, 0.22 + i * 0.03, ty, 16), rimM); ped.position.y = ty / 2; g.add(ped);
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(tr, tr * 0.55, 0.22, 40), rimM); bowl.position.y = ty; g.add(bowl);
      const wt = new THREE.Mesh(new THREE.CircleGeometry(tr - 0.06, 40), waterM); wt.rotation.x = -Math.PI / 2; wt.position.y = ty + 0.115; g.add(wt); });
    // water: little drops that rise from the top and fall back in (one Points object per fountain)
    const top = tiers[tiers.length - 1][1] + 0.15, NP = f.big ? 700 : 260, pos3 = new Float32Array(NP * 3), seed = [];
    for (let i = 0; i < NP; i++) seed.push({ a: Math.random() * Math.PI * 2, s: 0.4 + Math.random() * (f.big ? 1.3 : 0.7), up: 1.6 + Math.random() * (f.big ? 2.2 : 1.4), ph: Math.random() });
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(pos3, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: "#e8f6fb", size: f.big ? 0.07 : 0.06, transparent: true, opacity: 0.85, depthWrite: false })); g.add(pts);
    jets.push({ f, top, seed, pos3, geo, base: 0.42 });
    // the ceiling panel over it (investors' content; hidden while there is none)
    const cy = ceilY(f.x, f.z), pw = f.big ? 7.2 : 4.6, ph = pw * 9 / 16;
    const pg = new THREE.Group(); pg.position.set(f.x, cy - (f.big ? 0.9 : 0.6), f.z); pg.visible = false; scene.add(pg);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(pw + 0.3, 0.08, ph + 0.3), gold); pg.add(frame);
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshBasicMaterial({ color: "#ffffff", toneMapped: false })); pic.rotation.x = Math.PI / 2; pic.position.y = -0.045; pg.add(pic);
    if (!f.big) [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => box(f.x + a * pw / 2.4, (cy + pg.position.y) / 2 + 0.1, f.z + b * ph / 2.4, 0.03, cy - pg.position.y, 0.03, K.mat(PAL.ink)));
    f.panel = { g: pg, pic, y: pg.position.y, w: pw, h: ph };
    actions.push({ x: f.x, z: f.z, r: f.r + 2.8, floor: "mall", label: "Sit at the fountain", sit: true, run: () => sitFountain(f) });
    places.push({ key: "fountain-" + f.key, label: f.label, group: f.big ? "Mall" : L.CIRCLES.find((c) => c.key === f.key).label, x: f.x, z: f.z + f.r + (f.big ? 2.2 : 1.8), yaw: 0, fountain: f.key });
  });
  // fix up the circle fountain places: stand just in front of it, toward the way in
  places.filter((p) => p.fountain && p.fountain !== "hub").forEach((p) => { const g = geoms.find((q) => q.C.key === p.fountain), d = g.out, f = FOUNT.find((q) => q.key === p.fountain); p.x = f.x - d[0] * (f.r + 2); p.z = f.z - d[1] * (f.r + 2); p.yaw = yawTo(d[0], d[1]); });
  const fountainSolid = (x, z) => FOUNT.some((f) => Math.hypot(x - f.x, z - f.z) < f.r + 0.2 + R);
  function stepJets(now) {
    const t = now / 1000;
    jets.forEach((j) => { for (let i = 0; i < j.seed.length; i++) { const s = j.seed[i], T = 1.25, k = ((t / T + s.ph) % 1), dist = s.s * k * (j.f.big ? 1.7 : 1.4);
      j.pos3[i * 3] = Math.cos(s.a) * dist; j.pos3[i * 3 + 1] = Math.max(j.base, j.top + s.up * k - 4.6 * k * k * (j.f.big ? 1.25 : 1)); j.pos3[i * 3 + 2] = Math.sin(s.a) * dist; }
      j.geo.attributes.position.needsUpdate = true; });
  }
  // investor ceiling content: up to 3 investors, rotating every 8 s; each fountain is one step ahead of the last
  let ceil = { list: [], tex: [], i: 0, t: 0 };
  function setCeiling(list) {
    ceil = { list: (list || []).slice(0, 3), tex: [], i: 0, t: 0 };
    ceil.list.forEach((it, k) => { if (!it || !it.src) return; loader.load(it.src, (tx) => { tx.colorSpace = THREE.SRGBColorSpace; ceil.tex[k] = { tx, a: (tx.image.width || 16) / (tx.image.height || 9) }; showCeiling(); }); });
    showCeiling();
  }
  function showCeiling() {
    const n = ceil.list.length;
    FOUNT.forEach((f, fi) => { const P = f.panel; if (!n || f.big) { P.g.visible = false; return; } // Dec 1 (Bryan 3:50 PM): the hub dome shows the NEM logo, so no investor panel under it
      const k = (ceil.i + fi) % n, T = ceil.tex[k]; if (!T) { P.g.visible = false; return; }
      P.pic.material.map = T.tx; P.pic.material.needsUpdate = true; P.g.visible = true;
      const a = T.a, w = a >= 16 / 9 ? P.w : P.h * a, h = a >= 16 / 9 ? P.w / a : P.h; P.pic.scale.set(w / P.w, h / P.h, 1); });
  }

  // ================= garden doors: left of the escalator as you face it from the middle of the mall =================
  { const r = L.roomOff(L.ESCALATOR), inward = [-r.out[0], -r.out[1]], o = L.GARDEN_DOORS.offset;
    const c = [r.mid[0] + r.side[0] * o, r.mid[1] + r.side[1] * o];
    [-0.6, 0.6].forEach((dv, i) => { const g = door(c[0] + r.side[0] * dv + inward[0] * 0.07, c[1] + r.side[1] * dv + inward[1] * 0.07, ryFace(...inward), false, "Garden", null); g.remove(g.children[g.children.length - 1]); });
    const pg = new THREE.Group(); pg.position.set(c[0] + inward[0] * 0.08, 0, c[1] + inward[1] * 0.08); pg.rotation.y = ryFace(...inward); scene.add(pg); plane(plate("Garden", null), 1.4, 0.44, 0, 2.6, 0, 0, pg);
    const at = [c[0] + inward[0] * 1.6, c[1] + inward[1] * 1.6];
    actions.push({ x: at[0], z: at[1], r: 1.8, floor: "mall", label: "Go out to the garden", run: () => goGarden() });
    GARDEN_BACK.x = at[0]; GARDEN_BACK.z = at[1]; GARDEN_BACK.yaw = yawTo(inward[0], inward[1]);
  }

  // ================= the Grimble tour train (Bryan t1103u-t1109u): station by the escalator, see train3d.js =================
  const train = buildTrain(scene, K, geoms, { R });
  // ================= Dec 1 2026 NEM build: Massage & Wellness wing, Multiplex, restrooms, car, NEM logo (mall-wings3d.js) =================
  const wings = buildWings({ scene, K, ceilY, actions, places, R, yawTo, ryFace, onLead: (o) => onLead(o), onTheater: (o) => theaterSit(o.screen), onSign: (sg) => onSign(sg) });
  // v2: "Ride the train" from the bottom (you walk up and sit) or from the top, on the deck
  actions.push({ x: train.FOOT.x, z: train.FOOT.z, r: 2.2, floor: "mall", label: "Ride the train", when: () => !stationOn, run: () => boardTrain() });
  actions.push({ x: train.DECK_SPOT.x, z: train.DECK_SPOT.z, r: 2.6, floor: "mall", label: "Ride the train", when: () => stationOn && feetY > train.deckY - 0.05, run: () => boardTrain() });

  // ================= upstairs: white disc under a blue sky =================
  const up = new THREE.Scene(); up.add(new THREE.HemisphereLight("#ffffff", "#c9d6e6", 1.3)); up.add(new THREE.AmbientLight("#ffffff", 0.35));
  const KU = makeKit(up);
  const DISC = 1500; // Bryan: the edge is at 1,500 m (was 2,400). Walk off it and you fall.
  { const d = new THREE.Mesh(new THREE.CircleGeometry(DISC, 256), new THREE.MeshBasicMaterial({ color: "#ffffff", toneMapped: false, side: THREE.DoubleSide })); d.rotation.x = -Math.PI / 2; up.add(d);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(DISC, DISC * 0.985, 60, 256, 1, true), new THREE.MeshStandardMaterial({ color: "#d9d3c4", roughness: 0.95, side: THREE.DoubleSide })); rim.position.y = -30.02; up.add(rim);
    const bot = new THREE.Mesh(new THREE.CircleGeometry(DISC * 0.985, 256), new THREE.MeshStandardMaterial({ color: "#cfc8b8", roughness: 0.95, side: THREE.DoubleSide })); bot.rotation.x = -Math.PI / 2; bot.position.y = -60; up.add(bot); }
  const skyU = { uRot: { value: 0 } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(3000, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: skyU,
    vertexShader: "varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float uRot; varying vec3 vD;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * n(p); p *= 2.03; a *= 0.5; } return s; }
      void main(){ vec3 d = normalize(vD); float c = cos(uRot), s = sin(uRot); d.xz = mat2(c, -s, s, c) * d.xz;
        float y = max(d.y, 0.0); vec3 col = mix(vec3(0.66, 0.82, 0.97), vec3(0.22, 0.48, 0.86), pow(y, 0.55));
        if (d.y > 0.0) { vec2 uv = d.xz / (d.y + 0.15); float k = fbm(uv * 1.6); float cl = smoothstep(0.52, 0.78, k) * smoothstep(0.0, 0.12, d.y); col = mix(col, vec3(1.0), cl * 0.92); }
        gl_FragColor = vec4(col, 1.0); }` }));
  sky.renderOrder = -1; up.add(sky);
  // the way back down: the top of the escalator, an EXIT plate, and an EXIT marker you can see from anywhere
  { KU.box(0, 0.6, -1.2, 2.2, 1.2, 1.6, KU.mat(PAL.moss)); KU.box(0, 0.05, 0, 2.4, 0.1, 1.2, KU.mat("#2b2f2a"));
    KU.box(0, 3, -1.9, 0.12, 6, 0.12, KU.mat(PAL.ink));
    const g = new THREE.Group(); g.position.set(0, 0, -1.8); up.add(g); KU.plane(plate("EXIT", null), 1.6, 0.5, 0, 5.4, 0.08, 0, g);
    const g2 = new THREE.Group(); g2.position.set(0, 0, -2.0); g2.rotation.y = Math.PI; up.add(g2); KU.plane(plate("EXIT", null), 1.6, 0.5, 0, 5.4, 0.08, 0, g2);
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: plate("EXIT", null, { w: 256, h: 96 }), sizeAttenuation: false, depthTest: false, transparent: true }));
    spr.scale.set(0.09, 0.034, 1); spr.position.set(0, 7, -1.9); spr.renderOrder = 10; up.add(spr); }
  // the top of the escalator upstairs (the dark landing in front of the EXIT): walking onto it carries you back down
  const UPTOP = { x: 1.0, z0: -0.3, z1: 0.55 };

  // ---- the rings (Bryan): giant rings you walk through, each a boundary line around the EXIT with its phrase repeating ----
  function bandTex(text) {
    const ch = 192, gap = 360, m = document.createElement("canvas").getContext("2d"); let fs = 118; m.font = `bold ${fs}px Georgia, serif`; let tw = m.measureText(text).width;
    if (tw > 4096 - gap) { fs = Math.floor(fs * (4096 - gap) / tw); m.font = `bold ${fs}px Georgia, serif`; tw = m.measureText(text).width; }
    const cw = Math.ceil(tw + gap), cv = document.createElement("canvas"); cv.width = cw; cv.height = ch; const c = cv.getContext("2d");
    c.fillStyle = "rgba(241,237,226,0.94)"; c.fillRect(0, 0, cw, ch); c.fillStyle = PAL.forest; c.fillRect(0, 0, cw, 12); c.fillRect(0, ch - 12, cw, 12);
    c.fillStyle = PAL.ink; c.font = `bold ${fs}px Georgia, serif`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(text, cw / 2, ch / 2 + 4);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { t, aspect: cw / ch };
  }
  function ringBand(r, text, y0 = 0.9, hh = 1.5) {
    const { t, aspect } = bandTex(text), n = Math.max(3, Math.round((2 * Math.PI * r) / (hh * aspect))), seg = Math.min(1024, Math.max(128, n * 6));
    const geo = new THREE.CylinderGeometry(r, r, hh, seg, 1, true);
    [[THREE.FrontSide, n], [THREE.BackSide, -n]].forEach(([side, rep]) => { const tx = t.clone(); tx.wrapS = THREE.RepeatWrapping; tx.repeat.set(rep, 1); tx.needsUpdate = true;
      const mm = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tx, side, transparent: true, depthWrite: false, toneMapped: false })); mm.position.y = y0 + hh / 2; up.add(mm); });
    const line = new THREE.Mesh(new THREE.RingGeometry(r - 0.15, r + 0.15, seg), new THREE.MeshBasicMaterial({ color: PAL.forest, toneMapped: false })); line.rotation.x = -Math.PI / 2; line.position.y = 0.01; up.add(line);
  }
  const RINGS = [
    [50, "Wow, you're still going."],
    [100, "Cool, what you looking for?"],
    [150, "You must really think there's something out here."],
    [200, "Maybe a little further."],
    [300, "Okay, you're dedicated. Just keep going. Let's see how far this goes."],
    [500, "Okay, you're dedicated or you're retarded."],
  ];
  RINGS.forEach(([r, t]) => ringBand(r, t));
  // t1165u: the last barrier, 30 m in from the edge, says "Jump, see what happens." Past it the radio stops (wind only),
  // and a boost pad waits between it and the edge, right in front of you.
  const BARRIER = DISC - 30, PAD_R = DISC - 12, HELP_AT = 1000, HELP_TO = 1200;
  ringBand(BARRIER, "Jump, see what happens.");
  const pad = new THREE.Group(); up.add(pad);
  const padTex = [0, 1].map((k) => canvasTex(256, 384, (c, w, h) => { c.fillStyle = k ? "#f5c518" : "#111111"; c.fillRect(0, 0, w, h);
    c.fillStyle = k ? "#111111" : "#f5c518"; for (let i = 0; i < 3; i++) { const y = 40 + i * 115; c.beginPath(); c.moveTo(w / 2, y); c.lineTo(w - 28, y + 80); c.lineTo(w - 72, y + 80); c.lineTo(w / 2, y + 36); c.lineTo(72, y + 80); c.lineTo(28, y + 80); c.closePath(); c.fill(); }
    c.strokeStyle = k ? "#111111" : "#f5c518"; c.lineWidth = 12; c.strokeRect(6, 6, w - 12, h - 12); }));
  const padM = new THREE.MeshBasicMaterial({ map: padTex[0], toneMapped: false });
  { const m = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 5.1), padM); m.rotation.x = -Math.PI / 2; m.position.y = 0.06; pad.add(m);
    const base = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.08, 5.4), new THREE.MeshStandardMaterial({ color: "#2b2f2a", roughness: 0.8 })); base.position.y = 0.02; pad.add(base); }
  function placePad(a) { pad.position.set(Math.sin(a) * PAD_R, 0, Math.cos(a) * PAD_R); pad.rotation.y = a + Math.PI; }
  placePad(0);
  // ---- one little sleeping bag (lie down on it with the usual Lie down) and one little house you can go inside ----
  const BAG = { x: 7, z: 16, yaw: 0 };
  { const g = new THREE.Group(); g.position.set(BAG.x, 0, BAG.z); up.add(g);
    KU.box(0, 0.07, 0, 0.85, 0.14, 2.0, KU.mat(PAL.forest), g); KU.box(0, 0.15, 0.35, 0.8, 0.04, 1.2, KU.mat(PAL.sage), g); KU.box(0, 0.19, -0.72, 0.6, 0.12, 0.34, KU.mat(PAL.paper), g); }
  const HOUSE = { x: -12, z: 18, w: 3.6, d: 3.6, h: 2.5, door: 1.1 }; // door faces the EXIT (-z)
  const houseWalls = [];
  { const { x, z, w, d, h } = HOUSE, x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, t = 0.15, wallC = KU.mat(PAL.cream), trim = KU.mat(PAL.forest);
    const seg = (ax, az, bx, bz) => { houseWalls.push([ax, az, bx, bz]); const L2 = Math.hypot(bx - ax, bz - az); const bx_ = KU.box((ax + bx) / 2, h / 2, (az + bz) / 2, L2, h, t, wallC); bx_.rotation.y = -Math.atan2(bz - az, bx - ax);
      const tr = KU.box((ax + bx) / 2, 0.06, (az + bz) / 2, L2, 0.12, t + 0.03, trim); tr.rotation.y = bx_.rotation.y; };
    seg(x0, z0, x - HOUSE.door / 2, z0); seg(x + HOUSE.door / 2, z0, x1, z0); seg(x1, z0, x1, z1); seg(x1, z1, x0, z1); seg(x0, z1, x0, z0);
    KU.box(x, h - 0.2, z0, HOUSE.door, 0.4, t, wallC); // over the door
    KU.box(x, 0.02, z, w - 0.1, 0.04, d - 0.1, KU.mat(FLOOR.room));
    const rise = 1.0, half = w / 2 + 0.25, slope = Math.hypot(half, rise), ang = Math.atan2(rise, half);
    [-1, 1].forEach((k) => { const r = KU.box(x + k * half / 2, h + rise / 2, z, slope, 0.1, d + 0.4, KU.mat(PAL.clay)); r.rotation.z = -k * ang; });
    [z0, z1].forEach((zz) => { const sh = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, rise)]);
      const gab = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshStandardMaterial({ color: PAL.cream, roughness: 0.85, side: THREE.DoubleSide })); gab.position.set(x, h, zz); up.add(gab); }); }
  const segDist = (px, pz, [ax, az, bx, bz]) => { const ex = bx - ax, ez = bz - az, L2 = ex * ex + ez * ez, k = Math.max(0, Math.min(1, ((px - ax) * ex + (pz - az) * ez) / L2)); return Math.hypot(px - ax - ex * k, pz - az - ez * k); };
  const houseSolid = (x, z) => Math.abs(x - HOUSE.x) < 4 && Math.abs(z - HOUSE.z) < 4 && houseWalls.some((w) => segDist(x, z, w) < 0.075 + R);

  // ================= the garden: outdoors, a farmer's-market kind of space (Bryan, Nov 30 2026) =================
  const garden = new THREE.Scene(); garden.fog = new THREE.Fog("#cfe0ef", 80, 300);
  garden.add(new THREE.HemisphereLight("#ffffff", "#7d8a6e", 1.2)); { const s2 = new THREE.DirectionalLight("#fff1d6", 1.2); s2.position.set(-20, 30, 10); garden.add(s2); } garden.add(new THREE.AmbientLight("#ffffff", 0.2));
  const KG = makeKit(garden);
  { const gr = new THREE.Mesh(new THREE.CircleGeometry(400, 96), KG.mat(FLOOR.hall, { roughness: 1 })); gr.rotation.x = -Math.PI / 2; garden.add(gr); }
  const skyG = new THREE.Mesh(sky.geometry, sky.material); skyG.renderOrder = -1; garden.add(skyG);
  const GZ = 2; // the outside wall of the mall, behind you as you walk out
  KG.wallSeg(-40, GZ, 40, GZ);
  [-0.6, 0.6].forEach((dx) => { const g = KG.door(dx, GZ - 0.07, ryFace(0, -1), false, "The mall", null); g.remove(g.children[g.children.length - 1]); });
  { const pg = new THREE.Group(); pg.position.set(0, 0, GZ - 0.08); pg.rotation.y = ryFace(0, -1); garden.add(pg); KG.plane(plate("The mall", null), 1.4, 0.44, 0, 2.6, 0, 0, pg); }
  const GARDEN_IN = { x: 0, z: -1.6, yaw: 0 };
  actions.push({ x: 0, z: GZ - 1.3, r: 1.5, floor: "garden", label: "Back into the mall", run: () => leaveGarden() });
  places.push({ key: "garden", label: "Garden", group: "Mall", floor: "garden", x: GARDEN_IN.x, z: GARDEN_IN.z, yaw: GARDEN_IN.yaw });
  function farmSign(text) { return canvasTex(1024, 200, (c, w, h) => { c.fillStyle = PAL.moss; c.fillRect(0, 0, w, h); c.strokeStyle = "#f3d98b"; c.lineWidth = 8; c.strokeRect(8, 8, w - 16, h - 16);
    let fs = 110; c.font = `bold ${fs}px Georgia, serif`; while (c.measureText(text).width > w - 80) { fs -= 4; c.font = `bold ${fs}px Georgia, serif`; }
    c.fillStyle = PAL.paper; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(text, w / 2, h / 2 + 4); }); }
  // exactly three standard tan canopy tents (10 x 10 ft), each with an empty stand and a big name sign
  const TENTS = [{ name: "Ethos Farm", x: -6.5, z: -12 }, { name: "Vienna Hill Farm", x: 0, z: -12 }, { name: "Well Sweep Herb Farm", x: 6.5, z: -12 }];
  const TS = 3.05, tan = KG.mat("#d2b48c"), tan2 = KG.mat("#c4a57a"), pole = KG.mat("#8d8878", { metalness: 0.3, roughness: 0.5 });
  const gardenSolids = [];
  TENTS.forEach((t) => { const hs = TS / 2;
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => { KG.box(t.x + a * (hs - 0.04), 1.15, t.z + b * (hs - 0.04), 0.06, 2.3, 0.06, pole); gardenSolids.push([t.x + a * (hs - 0.04), t.z + b * (hs - 0.04), 0.03, 0.03]); });
    const roof = new THREE.Mesh(new THREE.ConeGeometry(hs * Math.SQRT2, 0.9, 4, 1), tan); roof.rotation.y = Math.PI / 4; roof.position.set(t.x, 2.3 + 0.45, t.z); garden.add(roof);
    [[0, -hs, 0], [0, hs, 0], [-hs, 0, 1], [hs, 0, 1]].forEach(([dx, dz, rot]) => { const v = KG.box(t.x + dx, 2.18, t.z + dz, TS, 0.25, 0.02, tan2); if (rot) v.rotation.y = Math.PI / 2; });
    // the stand: a plain table at the front of the tent, nothing on it
    const sz = t.z + 0.75; KG.box(t.x, 0.88, sz, 2.2, 0.06, 0.7, KG.mat(PAL.oak, { roughness: 0.6 }));
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => KG.box(t.x + a * 1.02, 0.43, sz + b * 0.28, 0.05, 0.86, 0.05, KG.mat(PAL.wood)));
    KG.box(t.x, 0.5, sz + 0.34, 2.18, 0.7, 0.02, KG.mat(PAL.forest));
    gardenSolids.push([t.x, sz, 1.1, 0.35]);
    // the big name sign along the front of the canopy
    const sg = new THREE.Group(); sg.position.set(t.x, 0, t.z + hs + 0.03); garden.add(sg); KG.plane(farmSign(t.name), 2.95, 0.58, 0, 2.62, 0, 0, sg);
    KG.box(0, 2.62, -0.02, 3.0, 0.62, 0.02, KG.mat(PAL.ink), sg);
  });
  const gardenWalk = (x, z) => Math.abs(x) < 38 && z < GZ - 0.4 && z > -45 && !gardenSolids.some(([cx, cz, hx, hz]) => Math.abs(x - cx) < hx + R && Math.abs(z - cz) < hz + R);

  // ================= people and NPC walkers (GH sprites + station space worms + conductor Grimble) =================
  const GH = window.GHSprites, CW = 96, CH = 112, OY = 108, MPX = 0.03;
  const sprites = new Map();
  function spriteFor(key, sceneFor) {
    let s = sprites.get(key); if (s && s.scene === sceneFor) return s;
    if (s) { s.scene.remove(s.obj); }
    const c = document.createElement("canvas"); c.width = CW; c.height = CH; const tex = new THREE.CanvasTexture(c); tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.colorSpace = THREE.SRGBColorSpace;
    const obj = new THREE.Group();
    const body = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true })); body.center.set(0.5, (CH - OY) / CH); body.scale.set(CW * MPX, CH * MPX, 1); obj.add(body);
    s = { obj, body, c, tex, e: { st: "idle", anim: 0, z: 0, gh: 0, x: 0, d: 0, t: 0, combo: 0 }, scene: sceneFor, label: null, labelText: undefined, lastDraw: -1, face: 1, px: null, pz: null };
    sceneFor.add(obj); sprites.set(key, s); return s;
  }
  function setLabel(s, text) {
    if (s.labelText === text) return; s.labelText = text;
    if (s.label) { s.obj.remove(s.label); s.label = null; }
    if (!text) return;
    const t = canvasTex(512, 96, (c, w, h) => { c.font = "bold 40px system-ui, sans-serif"; const tw = Math.min(w - 8, c.measureText(text).width + 36);
      c.fillStyle = "rgba(241,237,226,.95)"; c.strokeStyle = PAL.ink; c.lineWidth = 4; c.beginPath(); c.roundRect((w - tw) / 2, 14, tw, 66, 14); c.fill(); c.stroke();
      c.fillStyle = PAL.moss; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(text, w / 2, 48, w - 40); });
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); sp.scale.set(2.4, 0.45, 1); sp.position.set(0, 2.65, 0); s.label = sp; s.obj.add(sp);
  }
  // walking routes (shared by the NPC walkers and the example walkers). No antics, just walking.
  const rnd = (a, b) => a + Math.random() * (b - a);
  // walkers go round the stage and benches: along the open strip in front of the stage (z -0.6), then out to a circle
  // t1165u: the big centre has a fountain in the middle and the stage to the north, so walkers go round a ring (radius 10.2)
  // and round each circle's fountain instead of through them.
  const HR = 10.2, ringPt = (a) => [Math.sin(a) * HR, -Math.cos(a) * HR];
  function arcPts(c, rr, a0, a1) { let d = a1 - a0; d = Math.atan2(Math.sin(d), Math.cos(d)); const n = Math.max(1, Math.ceil(Math.abs(d) / 0.45)), out = [];
    for (let i = 1; i <= n; i++) { const a = a0 + d * i / n; out.push([c[0] + Math.sin(a) * rr, c[1] - Math.cos(a) * rr]); } return out; }
  const angOf = (c, p) => Math.atan2(p[0] - c[0], -(p[1] - c[1]));
  function routeTo(g) { const s = g.shops[Math.floor(Math.random() * g.shops.length)], c = g.corr, hm = lerp(c.hubL, c.hubR, 0.5), em = lerp(c.entL, c.entR, 0.5);
    const ga = g.C.angle * Math.PI / 180, north = g.C.angle === 0, sg = Math.random() < 0.5 ? -1 : 1;
    const wp = north ? [sg * 5.6, -HR + 1.4] : ringPt(ga), via = north ? [sg * 5.2, -17.5] : lerp(wp, hm, 0.5);
    const fr = L.FOUNTAIN_CIRCLE.r + 2.2, cIn = [g.center[0] - g.out[0] * fr, g.center[1] - g.out[1] * fr];
    const around = arcPts(g.center, fr, angOf(g.center, cIn), angOf(g.center, s.front)), back = arcPts(g.center, fr, angOf(g.center, s.front), angOf(g.center, cIn));
    const r = [wp, via, hm, em, cIn, ...around, s.front, ...back, em, hm, via, wp]; r.front = 5 + around.length; return r; }
  function nextRoute(m) { const g = geoms[Math.floor(Math.random() * geoms.length)], r = routeTo(g), pre = arcPts([0, 0], HR, angOf([0, 0], [m.x, m.z]), angOf([0, 0], r[0]));
    const out = [...pre, ...r]; out.front = r.front + pre.length; return out; }
  function wanderer(key, sprite, name) { const g = geoms[Math.floor(Math.random() * geoms.length)]; const route = routeTo(g); return { key, sprite, name, x: route[0][0] + rnd(-2, 2), z: route[0][1] + rnd(-2, 2), route, i: 1, wait: rnd(0, 3) }; }
  // NPC walkers start spread out: each in its own circle, part-way along its route (not piled at the hub spawn)
  function spreadWanderer(key, sprite, gi, leg) { leg += 1; const g = geoms[gi % geoms.length]; const route = routeTo(g); const i = leg, f = rnd(0.2, 0.8);
    const a = route[i - 1], b = route[i]; return { key, sprite, name: null, x: a[0] + (b[0] - a[0]) * f, z: a[1] + (b[1] - a[1]) * f, route, i, wait: rnd(0, 2) }; }
  // Unlabeled NPC walkers (Bryan t1035u-t1036u). They only walk: no names, no click, no story. NOT people: never in the online count.
  // 3 existing GH fighter avatars + 3 friendly space worms copied from the space station game (2 purple worm, 1 orange spitworm)
  // + conductor Grimble (Moth's final PNG sheet, same 96x112 / render API as the worms; walk cycle, side idle when he pauses).
  const ids = GH ? GH.FIGHTERS.map((f) => f.id) : [];
  const SW = window.SpaceWorms;
  const GC = window.GrimbleConductor;
  const npcs = [
    ...(ids.length ? [0, 1, 2].map((i) => spreadWanderer("avatar-" + i, ids[(i + 1) % ids.length], i, 3)) : []),
    ...(SW ? ["worm", "worm", "spitworm"].map((id, i) => spreadWanderer("worm-" + i, id, i + 1, 5)) : []),
    ...(GC ? [spreadWanderer("grimble", "grimble", 0, 2)] : []),
  ];
  const exampleMovers = new Map();
  function stepMover(m, dt) {
    if (m.wait > 0) { m.wait -= dt; m.moving = false; return; }
    const tgt = m.route[m.i], dx = tgt[0] - m.x, dz = tgt[1] - m.z, d = Math.hypot(dx, dz), sp = 1.3 * dt;
    if (d < sp) { m.x = tgt[0]; m.z = tgt[1]; m.i++; if (m.i >= m.route.length) { m.route = nextRoute(m); m.i = 0; m.wait = rnd(1, 4); } else if (m.i === m.route.front) m.wait = rnd(2, 6); }
    else { m.x += dx / d * sp; m.z += dz / d * sp; } m.moving = d >= sp;
  }

  // ================= you =================
  let floor = "mall", yaw = L.SPAWN.yaw, pitch = 0, pos = new THREE.Vector3(L.SPAWN.x, EYE, L.SPAWN.z), lying = false, ride = null, avatar = opts.avatar || (ids[0] || null);
  let downPos = null, feetY = 0, camMode = "first", sitting = null, fall = null, sitF = null, ceilFov = 62, shakeT = 0, fallSecs = 10, portalBusy = false;
  // Jump (Dec 1, Bryan t1170u): space bar / the Jump button on phones. Simple gravity; walls, benches, fountains and the rest
  // still block you the same as walking (you can't jump over or onto them yet). Not on rides, the train, sitting or lying down.
  const JUMP_V = 5.2, GRAV = 16; let jy = 0, jv = 0, paused = false;
  const WALK = 2.4; // full pull of the stick / a held key. The office walks at 2.6; the mall was 3.1 (Bryan t1044u: too fast)
  // Run (Bryan t1101u): a toggle, no stamina, 2x walk. Only upstairs (inside 1,000 m of the EXIT) and in the garden.
  // Never on the mall floor or the escalators. The page shows / hides the button; this is the hard rule.
  // t1165u: no cutoff any more. Run works anywhere upstairs (and in the garden). At 1,000 m "Would you like help?" flashes:
  // yes = a very fast run from 1,000 to 1,200 m, then a normal run out to the last barrier (touch the stick to take over).
  // Dec 1 2026 (Bryan t1188u / t1211u): running in the mall too, and faster (2.6x walk). Shift held = run on a keyboard;
  // the Run button (phones and desktop) is a toggle. Still never on the escalator rides, the train or the station.
  const RUN_X = 2.6; let running = false, autorun = null;
  const runOK = () => !ride && !fall && !lying && !trainOn && !board && !eject && !stationOn && !autorun && !sitting && !sitF && !carOn && (floor === "up" || floor === "garden" || floor === "mall");
  let trainOn = false, trainShopKey = null, stationOn = false, board = null, eject = null, disembarkWanted = false;
  const jumpOK = () => !paused && !ride && !lying && !sitting && !sitF && !fall && !trainOn && !board && !eject && !stationOn && !autorun;
  function jump() { if (jy > 0 || jv > 0 || !jumpOK()) return false; jv = JUMP_V; return true; }
  // walking on the station (steps, landing, deck). Invisible guardrails: you only move between spots of the
  // station whose heights match, so you can't fall off; you step off only at the bottom of the steps.
  function stationMove(nx, nz) {
    const h = train.stationH(nx, nz);
    if (!stationOn) { if (h != null && h < 0.4) { stationOn = true; pos.x = nx; pos.z = nz; feetY = h; return true; } return false; }
    if (h != null && Math.abs(h - feetY) < 0.25) { pos.x = nx; pos.z = nz; feetY = h; return true; }
    if (h == null && feetY < 0.4 && walkable(nx, nz)) { stationOn = false; feetY = 0; pos.x = nx; pos.z = nz; return true; }
    const hx = train.stationH(nx, pos.z), hz = train.stationH(pos.x, nz); // slide along the rail
    if (hx != null && Math.abs(hx - feetY) < 0.25) { pos.x = nx; feetY = hx; } else if (hz != null && Math.abs(hz - feetY) < 0.25) { pos.z = nz; feetY = hz; }
    return true;
  }
  const keys = new Set(), padMove = { f: 0, s: 0, t: 0 }, vel = { f: 0, s: 0 };
  // ---- Dec 1 2026: the car (Bryan t1188u). Hop in at the stand by the entrance. Faster than running; it drives through
  // people (nobody is ever hurt or pushed), not through walls. Get out anywhere; it waits where you left it.
  // "Cruise the loop" drives itself around the hub and through each court; touch the controls to take over. ----
  const CAR = { x: L.CAR_STAND.x, z: L.CAR_STAND.z, yaw: L.CAR_STAND.yaw, v: 0, VMAX: 8.5, cruise: null }; let carOn = false;
  wings.car.position.set(CAR.x, 0, CAR.z); wings.car.rotation.y = CAR.yaw;
  const carSolid = (x, z) => { if (carOn || floor !== "mall") return false; const dx = x - CAR.x, dz = z - CAR.z, c = Math.cos(CAR.yaw), s = Math.sin(CAR.yaw), lx = dx * c - dz * s, lz = dx * s + dz * c; return Math.abs(lx) < 0.62 + R && Math.abs(lz) < 1.15 + R; };
  const carOK = (x, z) => { const fx = -Math.sin(CAR.yaw), fz = -Math.cos(CAR.yaw); return W.walkable([x, z], shut) && !escSolid(x, z) && !benchSolid(x, z) && !stageSolid(x, z) && !train.solid(x, z) && !fountainSolid(x, z) && !roomSolid(x, z) && !wings.solid(x, z)
    && W.walkable([x + fx * 0.9, z + fz * 0.9], shut) && W.walkable([x - fx * 0.9, z - fz * 0.9], shut) && !train.solid(x + fx * 0.9, z + fz * 0.9) && !fountainSolid(x + fx * 0.9, z + fz * 0.9); };
  function carIn() { if (carOn || floor !== "mall" || ride || fall || trainOn || board || eject || stationOn) return false; standUp(); carOn = true; running = false; CAR.v = 0; CAR.cruise = null; yaw = CAR.yaw; pitch = 0; onCar(true); return true; }
  function carOut() { if (!carOn) return false; carOn = false; CAR.cruise = null; CAR.v = 0; const sx = Math.cos(CAR.yaw), sz = -Math.sin(CAR.yaw);
    for (const k of [-1.6, 1.6, -2.2, 2.2]) { const x = CAR.x + sx * k, z = CAR.z + sz * k; if (walkable(x, z)) { pos.x = x; pos.z = z; break; } } yaw = CAR.yaw; pitch = 0; onCar(false); return true; }
  function carHome() { CAR.x = L.CAR_STAND.x; CAR.z = L.CAR_STAND.z; CAR.yaw = L.CAR_STAND.yaw; CAR.v = 0; CAR.cruise = null; wings.car.position.set(CAR.x, 0, CAR.z); wings.car.rotation.y = CAR.yaw; }
  // the cruise loop: round the hub (radius 15, clear of the fountain, stage and benches), into each court and once round its fountain
  function cruiseRoute() { const pts = [], ring = (a) => [Math.sin(a) * 15, -Math.cos(a) * 15];
    const startA = Math.atan2(CAR.x, -CAR.z); const order = geoms.map((g) => ({ g, a: (L.CIRCLES.find((c) => c === g.C).angle * Math.PI) / 180 })).sort((p1, p2) => ((p1.a - startA + 20 * Math.PI) % (2 * Math.PI)) - ((p2.a - startA + 20 * Math.PI) % (2 * Math.PI)));
    let a = startA; order.forEach(({ g, a: ca }) => { let d = ((ca - a) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI); const n = Math.max(1, Math.ceil(d / 0.35)); for (let i = 1; i <= n; i++) pts.push(ring(a + d * i / n)); a = ca;
      const hm = g.hubMid, em = lerp(g.corr.entL, g.corr.entR, 0.5); pts.push([hm[0] - g.out[0] * 3, hm[1] - g.out[1] * 3], hm, em);
      const f = FOUNT.find((q) => q.key === g.C.key), base = Math.atan2(em[0] - f.x, -(em[1] - f.z)); for (let i = 1; i <= 10; i++) { const t = base + (2 * Math.PI) * i / 10; pts.push([f.x + Math.sin(t) * 7.2, f.z - Math.cos(t) * 7.2]); }
      pts.push(em, hm, [hm[0] - g.out[0] * 3, hm[1] - g.out[1] * 3]); });
    return pts; }
  function cruise(on) { if (!carOn) return false; CAR.cruise = on ? { pts: cruiseRoute(), i: 0, stuck: 0 } : null; return !!CAR.cruise; }
  function carStep(dt, f, st) {
    let steer = st, thr = f;
    if (CAR.cruise && (Math.abs(f) > 0.05 || Math.abs(st) > 0.05)) CAR.cruise = null; // touching the controls takes over
    if (CAR.cruise) { const C = CAR.cruise; let tgt = C.pts[C.i]; if (Math.hypot(tgt[0] - CAR.x, tgt[1] - CAR.z) < 1.6) { C.i = (C.i + 1) % C.pts.length; tgt = C.pts[C.i]; }
      const want = yawTo(tgt[0] - CAR.x, tgt[1] - CAR.z); let d = want - CAR.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); steer = Math.max(-1, Math.min(1, -d * 2.2)); thr = Math.abs(d) > 1.2 ? 0.25 : 0.62; }
    const target = thr * CAR.VMAX * (thr < 0 ? 0.45 : 1); CAR.v += (target - CAR.v) * Math.min(1, dt * (Math.abs(target) > Math.abs(CAR.v) ? 2.6 : 3.2));
    CAR.yaw -= steer * dt * 1.9 * Math.min(1, Math.abs(CAR.v) / 2.2) * Math.sign(CAR.v || 1);
    const nx = CAR.x - Math.sin(CAR.yaw) * CAR.v * dt, nz = CAR.z - Math.cos(CAR.yaw) * CAR.v * dt;
    if (carOK(nx, nz)) { CAR.x = nx; CAR.z = nz; if (CAR.cruise) CAR.cruise.stuck = 0; }
    else if (carOK(nx, CAR.z)) { CAR.x = nx; CAR.v *= 0.85; } else if (carOK(CAR.x, nz)) { CAR.z = nz; CAR.v *= 0.85; }
    else { CAR.v *= -0.25; if (CAR.cruise && (CAR.cruise.stuck += dt) > 0.8) { CAR.cruise.i = (CAR.cruise.i + 1) % CAR.cruise.pts.length; CAR.cruise.stuck = 0; } }
    wings.car.position.set(CAR.x, 0, CAR.z); wings.car.rotation.y = CAR.yaw; wings.car.userData.wheels.forEach((w) => { w.rotation.x -= CAR.v * dt / 0.24; });
    pos.x = CAR.x; pos.z = CAR.z; yaw = CAR.yaw;
  }
  // ---- Dec 1 2026: sit down in a Multiplex screen to watch (the page opens the stream over the mall) ----
  const carAct = { x: CAR.x, z: CAR.z, r: 3.2, floor: "mall", label: "Get in the car", when: () => !carOn, run: () => carIn() }; actions.push(carAct);
  function theaterSit(n) { const b = wings.bays.find((q) => q.n === n); if (!b || floor !== "mall" || ride || fall || trainOn || carOn) return false; standUp();
    sitting = { theater: n, z: b.seat.at[1], x0: b.seat.at[0], x1: b.seat.at[0] }; pos.x = b.seat.at[0]; pos.z = b.seat.at[1]; yaw = b.seat.yaw; pitch = 0.1; vel.f = vel.s = 0; running = false; onSit(true);
    const info = (wings.theaterInfo || []).find((x) => x.n === n) || null; onTheater({ screen: n, info }); return true; }
  // ---- Dec 1 2026: "I'll walk": a tall marker over the place you picked on the Map; it goes when you get there ----
  const beacon = new THREE.Group(); beacon.visible = false; scene.add(beacon); let beaconAt = null;
  { const bm = new THREE.MeshBasicMaterial({ color: "#f3d98b", transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false }); const col = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 5.2, 16, 1, true), bm); col.position.y = 2.6; beacon.add(col);
    const ar = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.8, 20), new THREE.MeshBasicMaterial({ color: "#B8775A", toneMapped: false })); ar.rotation.x = Math.PI; ar.position.y = 1.4; ar.name = "arrow"; beacon.add(ar); }
  function setBeacon(key) { const p = key ? places.find((q) => q.key === key) : null; if (!p || (p.floor && p.floor !== "mall")) { beacon.visible = false; beaconAt = null; return false; } beaconAt = { key, label: p.label, x: p.x, z: p.z }; beacon.position.set(p.x, 0, p.z); beacon.visible = true; return true; }
  function walkable(x, z) {
    if (floor === "up") return Math.hypot(x, z) < DISC + 1 && !(Math.abs(x) < 1.3 && z < -0.3 && z > -2.2) && !houseSolid(x, z); // past DISC you fall
    if (floor === "garden") return gardenWalk(x, z);
    return W.walkable([x, z], shut) && !escSolid(x, z) && !benchSolid(x, z) && !stageSolid(x, z) && !train.solid(x, z) && !fountainSolid(x, z) && !roomSolid(x, z) && !wings.solid(x, z) && !carSolid(x, z);
  }
  addEventListener("keydown", (e) => { if (/input|textarea|select/i.test(document.activeElement?.tagName || "")) return; if (paused) return;
    if (e.key === " " || e.code === "Space") { e.preventDefault(); if (!e.repeat) jump(); return; } // Dec 1 (t1170u): space bar jumps
    keys.add(e.key.toLowerCase()); if (e.key === "Enter" || e.key === "e") doAction(); });
  addEventListener("blur", () => keys.clear());
  addEventListener("keyup", (e) => { if (e.key === " " || e.code === "Space") { if (!/input|textarea|select/i.test(document.activeElement?.tagName || "")) e.preventDefault(); return; } keys.delete(e.key.toLowerCase()); });
  let drag = null; const cv = renderer.domElement;
  let tap = null; const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  cv.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, y: e.clientY }; tap = { x: e.clientX, y: e.clientY }; cv.setPointerCapture(e.pointerId); });
  // tap / click a bench to sit on it (anyone, any time)
  cv.addEventListener("pointerup", (e) => { const t = tap; tap = null; if (!t || Math.hypot(e.clientX - t.x, e.clientY - t.y) > 8 || floor !== "mall" || ride || sitting || sitF) return;
    const r = cv.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, cam);
    const wp = ray.intersectObjects(wings.picks, false)[0]; if (wp && wp.distance < 9) { const k = wp.object.userData.pick; if (k.kind === "screen") { theaterSit(k.n); return; } if (k.kind === "sign") { const sg = wings.signDefs.find((q) => q.key === k.key); if (sg) onSign(sg); return; } }
    const ch = ray.intersectObjects(cabinetMeshes, false)[0]; if (ch && ch.distance < 7) { const cb = ch.object.userData.cab; if (cb && cb.src) onArcade({ key: cb.key, label: cb.label, src: cb.src }); return; } // click / tap a cabinet to play
    const hit = ray.intersectObjects(benchMeshes, false)[0]; if (hit && hit.distance < 14) sit(hit.object.userData.bench, hit.point.x); });
  // sitting at a fountain: drag / swipe looks around the ceiling, but the view stays tilted up at it (Dec 1, t1167u: it was
  // locked on one spot). A wheel, a two-finger pinch or the Zoom buttons zoom; a double tap does nothing (page guard in index.html).
  const pinch = new Map(); let pinchD = 0;
  cv.addEventListener("wheel", (e) => { if (!sitF) return; e.preventDefault(); zoomCeiling(e.deltaY < 0 ? 1 : -1); }, { passive: false });
  cv.addEventListener("pointerdown", (e) => { pinch.set(e.pointerId, [e.clientX, e.clientY]); if (pinch.size === 2) { const [a, b] = [...pinch.values()]; pinchD = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
  const pinchEnd = (e) => { pinch.delete(e.pointerId); pinchD = 0; }; cv.addEventListener("pointerup", pinchEnd); cv.addEventListener("pointercancel", pinchEnd);
  cv.addEventListener("pointermove", (e) => { if (!pinch.has(e.pointerId)) return; pinch.set(e.pointerId, [e.clientX, e.clientY]);
    if (sitF && pinch.size === 2 && pinchD) { const [a, b] = [...pinch.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (Math.abs(d - pinchD) > 30) { zoomCeiling(d > pinchD ? 1 : -1); pinchD = d; } } });
  cv.addEventListener("pointermove", (e) => { if (!drag) return;
    if (sitF) { if (pinch.size < 2) { const k = ceilFov / 62; yaw -= (e.clientX - drag.x) * 0.005 * k; pitch = clampCeilPitch(pitch - (e.clientY - drag.y) * 0.004 * k); } drag = { x: e.clientX, y: e.clientY }; return; }
    if (fall || autorun) { drag = { x: e.clientX, y: e.clientY }; return; } yaw -= (e.clientX - drag.x) * 0.005; pitch = Math.max(-1.2, Math.min(lying ? 1.5 : 1.2, pitch - (e.clientY - drag.y) * 0.004)); drag = { x: e.clientX, y: e.clientY }; });
  cv.addEventListener("pointerup", () => { drag = null; }); cv.addEventListener("pointercancel", () => { drag = null; });

  let nearList = [];
  function doAction() { const a = nearList.find((x) => x.run && !x.disabled); if (a) a.run(); }
  // Escalator rides: you move along the real steps (no fade). Each ride is a list of legs {d: seconds, a: [x,z,feet], b: [x,z,feet], floor, yaw, pitch}.
  const smooth = (k) => k * k * (3 - 2 * k);
  // where the stairs hand over to upstairs: recalculated for the 20 ft ceiling so your eye (feet + EYE) is still 0.5 m under it
  const SWAP_FEET = H - EYE - 0.5, SWAP_U = ESC.u0 + ((SWAP_FEET - 0.16) / ESC.rise) * (ESC.u1 - ESC.u0);
  function setRide(r) { const was = !!ride; ride = r; if (!!ride !== was) onRide(!!ride); }
  function goUp() {
    if (ride || floor !== "mall") return; downPos = { x: pos.x, z: pos.z, yaw };
    const r = esc, yawOut = yawTo(r.out[0], r.out[1]), A = r.at(ESC.u0 - 0.15, 0), B = r.at(SWAP_U, 0);
    setRide({ t: 0, i: 0, legs: [
      { d: 0.45, a: [pos.x, pos.z, 0], b: [A[0], A[1], 0], floor: "mall", yaw: yawOut, pitch: 0.12 },
      { d: 4.6, a: [A[0], A[1], 0], b: [B[0], B[1], escFeet(SWAP_U)], floor: "mall", yaw: yawOut, pitch: 0.22 },
      { d: 1.0, a: [0, -0.35, -1.15], b: [0, 0.55, 0], floor: "up", yaw: yawTo(0, 1), pitch: 0.12 },
      { d: 0.9, a: [0, 0.55, 0], b: [0, 3, 0], floor: "up", yaw: yawTo(0, 1), pitch: 0.05 },
    ] });
  }
  function goDown() {
    if (ride || floor !== "up") return; lying = false;
    const r = esc, yawIn = yawTo(-r.out[0], -r.out[1]), A = r.at(ESC.u0 - 0.15, 0), B = r.at(SWAP_U, 0), C = r.at(1.3, 0);
    setRide({ t: 0, i: 0, legs: [
      { d: 0.4, a: [pos.x, pos.z, 0], b: [0, 0.3, 0], floor: "up", yaw: yawTo(0, -1), pitch: -0.1 },
      { d: 1.0, a: [0, 0.3, 0], b: [0, -0.35, -1.15], floor: "up", yaw: yawTo(0, -1), pitch: -0.2 },
      { d: 4.6, a: [B[0], B[1], escFeet(SWAP_U)], b: [A[0], A[1], 0], floor: "mall", yaw: yawIn, pitch: -0.45 },
      { d: 0.5, a: [A[0], A[1], 0], b: [C[0], C[1], 0], floor: "mall", yaw: yawIn, pitch: 0 },
    ] });
  }
  function rideStep(dt) {
    const leg = ride.legs[ride.i];
    if (ride.t === 0) { if (leg.floor !== floor) { floor = leg.floor; onFloor(floor); } yaw = leg.yaw; pitch = leg.pitch; }
    ride.t += dt; const k = Math.min(1, ride.t / leg.d), e = ride.i === 0 ? smooth(k) : ride.i === ride.legs.length - 1 ? 1 - (1 - k) * (1 - k) : k;
    pos.x = leg.a[0] + (leg.b[0] - leg.a[0]) * e; pos.z = leg.a[1] + (leg.b[1] - leg.a[1]) * e; feetY = leg.a[2] + (leg.b[2] - leg.a[2]) * e;
    if (k >= 1) { ride.i++; ride.t = 0; if (ride.i >= ride.legs.length) { setRide(null); feetY = 0; } }
  }
  function teleport(key) {
    const p = places.find((q) => q.key === key); if (!p || fall) return false; if (carOn) { carOn = false; CAR.cruise = null; onCar(false); carHome(); } if (trainOn) endTrain(); beacon.visible = false; beaconAt = null; if (board || eject) { board = null; eject = null; onTrain(false); } stationOn = false; setRide(null); feetY = 0; standUp();
    const fl = p.floor || "mall"; if (floor !== fl) { floor = fl; lying = false; onFloor(floor); }
    pos.set(p.x, EYE, p.z); yaw = p.yaw; pitch = 0; return true;
  }
  function lieDown(on) { if (floor !== "up" || ride || fall) return lying; lying = !!on;
    if (lying) { if (Math.hypot(pos.x - BAG.x, pos.z - BAG.z) < 2.5) { pos.x = BAG.x; pos.z = BAG.z - 0.55; yaw = BAG.yaw; } pitch = 1.35; } else { pitch = 0.05; } return lying; } // on the sleeping bag if you're by it
  // sit on a bench: no seat count, never "full". The view zooms in on the stage. Get up puts you back in the row.
  function sit(b, hx) {
    if (floor !== "mall" || ride || sitting) return;
    if (!b) b = L.BENCHES.map((q) => ({ q, d: Math.abs(pos.z - q.z) + Math.max(0, q.x0 - pos.x, pos.x - q.x1) })).sort((a, c) => a.d - c.d)[0].q;
    sitting = b; pos.x = Math.max(b.x0 + 0.3, Math.min(b.x1 - 0.3, hx != null ? hx : pos.x)); pos.z = b.z; vel.f = vel.s = 0;
    const dx = ST.x - pos.x, dz = SCR.z - pos.z; yaw = yawTo(dx, dz); pitch = Math.atan2(SCR.y - 1.2, Math.hypot(dx, dz)); onSit(true);
  }
  // sit at a fountain (t1165u): on its rim, looking up at the ceiling panel over it. Locked; zoom in / out; Get up.
  function sitFountain(f) {
    if (floor !== "mall" || ride || sitting || sitF || fall || trainOn || board || eject) return false;
    const dx = pos.x - f.x, dz = pos.z - f.z, d = Math.hypot(dx, dz) || 1; pos.x = f.x + dx / d * (f.r + 0.34); pos.z = f.z + dz / d * (f.r + 0.34); vel.f = vel.s = 0; running = false;
    sitF = f; ceilFov = 62; const hx = f.x - pos.x, hz = f.z - pos.z; yaw = yawTo(hx, hz); pitch = clampCeilPitch(Math.atan2(f.panel.y - 0.05 - 1.15, Math.hypot(hx, hz))); jy = 0; jv = 0; onSit(true); onFountain(true); return true;
  }
  function zoomCeiling(dir) { if (!sitF) return ceilFov; ceilFov = Math.max(12, Math.min(70, ceilFov * (dir > 0 ? 0.78 : 1.28))); pitch = clampCeilPitch(pitch); return ceilFov; }
  // the lowest you can tilt while sat at a fountain: the bottom of the view stays above the tops of the walls (about 17
  // degrees up from the rim), so you only ever see ceiling. Zoomed in, you can tilt a little lower. Highest: nearly straight up.
  const CEIL_MAX = 1.52;
  function ceilMinPitch() { return Math.max(0.45, Math.min(1.2, 0.3 + (ceilFov * Math.PI / 180) / 2)); }
  function clampCeilPitch(p) { return Math.max(ceilMinPitch(), Math.min(CEIL_MAX, p)); }
  function standUp() { if (sitF) { const f = sitF, dx = pos.x - f.x, dz = pos.z - f.z, d = Math.hypot(dx, dz) || 1; sitF = null; pos.x = f.x + dx / d * (f.r + 1.0); pos.z = f.z + dz / d * (f.r + 1.0); pitch = 0; onFountain(false); onSit(false); return; }
    if (!sitting) return; const b = sitting; sitting = null;
    if (b.theater) { const bay = wings.bays.find((q) => q.n === b.theater), a = wings.MX.F.at(22.2, bay.vc); pos.x = a[0]; pos.z = a[1]; yaw = yawTo(-wings.MX.r.out[0], -wings.MX.r.out[1]); pitch = 0; onSit(false); return; }
    pos.z = b.z - 0.75; if (!walkable(pos.x, pos.z)) { pos.x = L.SPAWN.x; pos.z = L.SPAWN.z; } pitch = 0; onSit(false); }
  // garden doors
  function goGarden() { if (floor !== "mall" || ride) return; standUp(); floor = "garden"; onFloor(floor); pos.x = GARDEN_IN.x; pos.z = GARDEN_IN.z; yaw = GARDEN_IN.yaw; pitch = 0; }
  function leaveGarden() { if (floor !== "garden") return; floor = "mall"; onFloor(floor); pos.x = GARDEN_BACK.x; pos.z = GARDEN_BACK.z; yaw = GARDEN_BACK.yaw; pitch = 0; }
  // upstairs: back to the EXIT (shown past 150 m)
  function backToExit() { if (floor !== "up" || ride || fall) return; lying = false; pos.x = 0; pos.z = 3; yaw = yawTo(0, -1); pitch = 0.05; }
  // walk off the edge: about 20 s of falling, then you land at the start of the mall floor by the entrance doors
  // t1165u: you fall looking up at the sky (the page shows the sponsor lines); the boost pad launches you with flips first.
  // fallSecs is set by the page (longer when there are sponsor ads to show). Then you land on a mall bench, facing the screen.
  const FLIP_S = 1.7;
  function startFall(kind = "jump") { if (fall || floor !== "up") return; lying = false; autorun = null; running = false; const d = Math.hypot(pos.x, pos.z) || 1;
    fall = { t: 0, dx: pos.x / d, dz: pos.z / d, v: kind === "boost" ? -15 : 0, y: 0, kind, hs: kind === "boost" ? 26 : 10 }; onFall(true, kind); }
  function boost() { if (floor !== "up" || fall || ride) return false; if (Math.hypot(pos.x - pad.position.x, pos.z - pad.position.z) > 3.2) return false;
    const d = Math.hypot(pos.x, pos.z) || 1; yaw = yawTo(pos.x / d, pos.z / d); onBoost(); startFall("boost"); return true; }
  function acceptHelp() { if (floor !== "up" || fall || ride || autorun || lying) return false; const d = Math.hypot(pos.x, pos.z); if (d < HELP_AT - 2 || d >= HELP_TO) return false;
    autorun = { phase: "fast", t: 0 }; running = true; vel.f = vel.s = 0; return true; }
  function autorunStep(dt) {
    const a = autorun, d = Math.hypot(pos.x, pos.z) || 1, ux = pos.x / d, uz = pos.z / d; a.t += dt;
    let dy = yawTo(ux, uz) - yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); yaw += dy * Math.min(1, dt * 5); pitch += (0.02 - pitch) * Math.min(1, dt * 4);
    if (a.phase === "fast") { const sp = Math.min(60, 10 + a.t * 45); const step = Math.min(sp * dt, HELP_TO - d + 0.01); pos.x += ux * step; pos.z += uz * step; if (d + step >= HELP_TO) { a.phase = "run"; a.t = 0; } }
    else { const step = WALK * RUN_X * dt; pos.x += ux * step; pos.z += uz * step; if (d + step >= BARRIER - 3) { autorun = null; } }
  }
  function fallStep(dt) {
    fall.t += dt; fall.v = Math.min(fall.v + 9.8 * dt, 30); fall.y -= fall.v * dt; const hs = fall.kind === "boost" ? Math.max(6, fall.hs * (1 - fall.t / 3.5)) : fall.hs;
    pos.x += fall.dx * hs * dt; pos.z += fall.dz * hs * dt; feetY = fall.y;
    const ty = yawTo(-fall.dx, -fall.dz); let dy = ty - yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); const k = Math.min(1, fall.t / 2.5);
    // (before t1165u you watched the edge go up away from you; now you look up at the sky)
    if (fall.kind === "boost" && fall.t < FLIP_S) { pitch = -Math.PI * 4 * smooth(fall.t / FLIP_S); } // two flips
    else { if (fall.kind === "boost" && !fall.flipped) { fall.flipped = true; pitch = 0; } yaw += dy * Math.min(1, dt * 1.2 * k); pitch += (1.3 - pitch) * Math.min(1, dt * 3.2); }
    if (fall.t >= fallSecs) land();
  }
  function land() { fall = null; feetY = 0; lying = false; floor = "mall"; onFloor(floor); onFall(false);
    const b = L.BENCHES[Math.floor(Math.random() * L.BENCHES.length)]; sitting = null; sitF = null; pos.set((b.x0 + b.x1) / 2, 1.2, b.z); sit(b, (b.x0 + b.x1) / 2 + (Math.random() - 0.5) * 1.6);
    pos.y = 1.2; shakeT = 0.9; onLand(); }

  // ---- the train ride (v2): walk up and sit, ride, ~2 s at each vendor, Disembark (flip off sideways), get off at a shop ----
  function boardTrain() {
    if (floor !== "mall" || ride || sitting || fall || trainOn || board || eject) return false;
    vel.f = vel.s = 0; running = false;
    board = { pts: train.boardPath(pos.x, pos.z), i: 0, phase: "walk", t: 0, eye: EYE, from: { x: pos.x, z: pos.z, h: feetY } };
    if (trainShopKey) { trainShopKey = null; onTrainShop(null); }
    onTrain("boarding"); return true;
  }
  function boardStep(dt) {
    const b = board;
    if (b.phase === "walk") {
      const to = b.pts[b.i], dx = to.x - b.from.x, dz = to.z - b.from.z, len = Math.hypot(dx, dz), T = Math.max(0.05, len / 1.9);
      b.t += dt; const k = Math.min(1, b.t / T);
      pos.x = b.from.x + dx * k; pos.z = b.from.z + dz * k; feetY = b.from.h + (to.h - b.from.h) * k; stationOn = feetY > 0.001 || train.stationH(pos.x, pos.z) != null;
      if (len > 0.05) { const ty = yawTo(dx, dz); let d = ty - yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); yaw += d * Math.min(1, dt * 8); } pitch += (0 - pitch) * Math.min(1, dt * 6);
      if (k >= 1) { b.from = { x: to.x, z: to.z, h: to.h }; b.t = 0; b.i++; if (b.i >= b.pts.length) b.phase = "wait"; }
    } else if (b.phase === "wait") { if (train.idle) { b.phase = "step"; b.t = 0; b.from = { x: pos.x, z: pos.z, h: feetY }; } } // the car may still be coming back
    else if (b.phase === "step") { // into the back seat
      b.t += dt; const k = smooth(Math.min(1, b.t / 0.7)), S = train.SEAT, q = train.curveAt(0);
      pos.x = b.from.x + (S.x - b.from.x) * k; pos.z = b.from.z + (S.z - b.from.z) * k; feetY = b.from.h + (S.h - b.from.h) * k;
      { let d = yawTo(q.t.x, q.t.z) - yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); yaw += d * Math.min(1, dt * 6); }
      if (b.t >= 0.7) { b.phase = "sit"; b.t = 0; }
    } else if (b.phase === "sit") { // sit down, then off we go
      b.t += dt; const k = smooth(Math.min(1, b.t / 0.6)); b.eye = EYE + (train.SIT_EYE - EYE) * k;
      if (b.t >= 0.6) { board = null; stationOn = false; trainOn = true; trainShopKey = null; disembarkWanted = false; train.board(); onTrain(true); }
    }
  }
  // off the train somewhere (a shop front, or the deck when the ride is over). An empty car rolls on back to the station.
  function endTrain(d, h) { trainOn = false; disembarkWanted = false; if (train.riding) { if (h != null && h > 0) train.end(); else train.home(); }
    if (trainShopKey) { trainShopKey = null; onTrainShop(null); }
    const to = d || train.FOOT; feetY = h || 0; stationOn = feetY > 0; pos.set(to.x, feetY + EYE, to.z); yaw = to.yaw; pitch = 0; cam.up.set(0, 1, 0); onTrain(false); }
  const shopDrop = (st) => ({ x: st.front[0], z: st.front[1], yaw: yawTo(-st.inward[0], -st.inward[1]) });
  function trainGetOff(spotId) { if (!trainOn) return false; const st = train.shopStops.find((q) => q.id === spotId); if (!st) return false; endTrain(shopDrop(st)); return true; }
  function trainHearMore(spotId) { return trainGetOff(spotId); } // you stay at the shop; the page opens its screen
  // Disembark: the car stops, you're thrown out sideways, flip, and land on the floor right where you were
  function disembark() { if (!trainOn || eject) return false; if (train.curveAt(train.s).inLoop) { disembarkWanted = true; return true; } doEject(); return true; }
  function doEject() {
    disembarkWanted = false; const q = train.curveAt(train.s); train.halt(); trainOn = false;
    if (trainShopKey) { trainShopKey = null; onTrainShop(null); }
    const side = new THREE.Vector3(q.t.z, 0, -q.t.x); if (side.lengthSq() < 1e-6) side.set(1, 0, 0); side.normalize();
    let pref = 1; { let bd = 1e9; for (const st of train.shopStops) { const d = Math.abs(st.s - train.s); if (d < bd) { bd = d; pref = ((st.front[0] - q.p.x) * side.x + (st.front[1] - q.p.z) * side.z) >= 0 ? 1 : -1; } } }
    let to = null;
    for (const sg of [pref, -pref]) { for (const d of [1.4, 1.8, 1.1, 2.4, 3.0, 3.6]) { const x = q.p.x + side.x * sg * d, z = q.p.z + side.z * sg * d; if (walkable(x, z) && train.stationH(x, z) == null) { to = { x, z, sg }; break; } } if (to) break; }
    if (!to) for (let r = 0.5; r < 8 && !to; r += 0.5) for (let a = 0; a < 16; a++) { const x = q.p.x + Math.cos(a / 16 * 6.283) * r, z = q.p.z + Math.sin(a / 16 * 6.283) * r; if (walkable(x, z) && train.stationH(x, z) == null) { to = { x, z, sg: pref }; break; } }
    if (!to) to = { x: train.FOOT.x, z: train.FOOT.z, sg: pref };
    const fy = yawTo(to.x - q.p.x, to.z - q.p.z);
    eject = { t: 0, T: 1.2, from: cam.position.clone(), to, yaw: isFinite(fy) ? fy : yaw };
    onTrain("eject");
  }
  function ejectStep(dt) {
    const e = eject; e.t += dt; const k = Math.min(1, e.t / e.T), s2 = smooth(k);
    const x = e.from.x + (e.to.x - e.from.x) * s2, z = e.from.z + (e.to.z - e.from.z) * s2, y = e.from.y + (EYE - e.from.y) * k + Math.sin(Math.PI * k) * 0.9;
    pos.set(x, y, z); yaw = e.yaw; feetY = 0;
    cam.position.set(x, y, z); cam.up.set(0, 1, 0); cam.rotation.set(-Math.PI * 2 * s2, e.yaw, 0); cam.updateMatrixWorld(); // the flip
    if (k >= 1) { eject = null; pos.set(e.to.x, EYE, e.to.z); pitch = 0; stationOn = false; train.home(); onTrain(false); }
  }
  function trainStep(dt) {
    const r = train.step(dt); if (!r) return; pos.x = r.q.p.x; pos.z = r.q.p.z;
    const sh = r.card, k = sh ? sh.id : null;
    if (k !== trainShopKey) { trainShopKey = k; onTrainShop(sh ? { spotId: sh.id, num: sh.num, promo: sh.promo } : null); }
    if (disembarkWanted && !r.q.inLoop) { doEject(); return; }
    if (r.done) endTrain(train.ON_DECK, train.deckY); // ride over: you stand up on the deck
  }
  function applyShops() {
    train.setVendors(spots.filter((sp) => sp.owner).map((sp) => sp.id)); // a vendor = a spot with a sponsor in it: the train stops there
    spots.forEach((sp) => {
      const m = shopMeshes.get(sp.id); if (!m) return; const look = sp.owner ? shopLook(sp) : null;
      m.gate.visible = !sp.owner; if (sp.owner) shut.delete(sp.id); else shut.add(sp.id); // empty spot: gate down, can't walk in
      while (m.wall.children.length) m.wall.remove(m.wall.children[0]);
      if (!look) { m.banner.material.map = plate("", null); m.banner.material.needsUpdate = true; return; }
      if (look.bannerImg) loader.load(look.bannerImg, (t) => { t.colorSpace = THREE.SRGBColorSpace; m.banner.material.map = t; m.banner.material.needsUpdate = true; });
      else { m.banner.material.map = plate(look.bannerText || "", null); m.banner.material.needsUpdate = true; }
      (look.items || []).slice(0, 5).forEach((it) => { const slot = Math.max(0, Math.min(4, parseInt(String(it.slot).replace(/\D+/g, ""), 10) || 0)), x = (slot - 2) * (m.wallLen / 5.4);
        const fg = new THREE.Group(); fg.position.set(x, it.high ? 2.0 : 1.55, 0); m.wall.add(fg);
        loader.load(it.src, (t) => { t.colorSpace = THREE.SRGBColorSpace; const a = (t.image.width || 1) / (t.image.height || 1); K.hangPicture(fg, t, Math.max(0.5, Math.min(1.6, a)), 0.62); }); });
    });
  }
  applyShops();

  // ================= loop =================
  function resize() { const w = root.clientWidth, h = root.clientHeight; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  addEventListener("resize", resize); resize();
  let last = performance.now(), frame = 0, lastNearKey = "";
  const right = new THREE.Vector3();
  function tick(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (paused) { raf = requestAnimationFrame(tick); return; } // a game is open over the mall: nothing moves, nothing draws
    frame++;
    if (ride) rideStep(dt);
    if (fall) fallStep(dt);
    if (autorun && floor === "up" && !fall) { const pushed = padMove.f || padMove.s || ["w", "a", "s", "d", "arrowup", "arrowdown"].some((k) => keys.has(k)); if (pushed && autorun.phase === "run") autorun = null; else autorunStep(dt); }
    if (trainOn) trainStep(dt); else if (train.mode === "home") train.step(dt); // the empty car going back to the station
    if (board) boardStep(dt);
    if (eject) ejectStep(dt);
    let wantF = 0, wantS = 0;
    if (carOn) { if (floor !== "mall" || fall || trainOn) { carOn = false; CAR.cruise = null; onCar(false); }
      else { let f = padMove.f, st = padMove.s - padMove.t; if (keys.has("w") || keys.has("arrowup")) f += 1; if (keys.has("s") || keys.has("arrowdown")) f -= 1;
        if (keys.has("a") || keys.has("arrowleft") || keys.has("q")) st -= 1; if (keys.has("d") || keys.has("arrowright")) st += 1; carStep(dt, Math.max(-1, Math.min(1, f)), Math.max(-1, Math.min(1, st))); } }
    if (!carOn && !lying && !ride && !sitting && !sitF && !autorun && !fall && !trainOn && !board && !eject) {
      let f = padMove.f, s = padMove.s, t = padMove.t;
      if (keys.has("w") || keys.has("arrowup")) f += 1; if (keys.has("s") || keys.has("arrowdown")) f -= 1;
      if (keys.has("a")) s -= 1; if (keys.has("d")) s += 1; if (keys.has("arrowleft") || keys.has("q")) t += 1; if (keys.has("arrowright")) t -= 1;
      yaw += t * dt * 1.8;
      const l = Math.hypot(f, s); if (l > 1) { f /= l; s /= l; } wantF = f; wantS = s;
    }
    // ease into and out of walking so a push never jerks you off (resistance, Bryan t1044u)
    const ea = Math.min(1, dt * ((Math.abs(wantF) + Math.abs(wantS)) > 0.01 ? 5 : 9)); vel.f += (wantF - vel.f) * ea; vel.s += (wantS - vel.s) * ea;
    if (carOn || ride || lying || sitting || sitF || autorun || fall || trainOn || board || eject) { vel.f = 0; vel.s = 0; }
    if (running && !autorun && !runOK()) running = false; // left the run areas: back to walking (no distance cutoff any more)
    const runNow = running || (keys.has("shift") && runOK()); // Dec 1: hold Shift to run
    if (Math.abs(vel.f) + Math.abs(vel.s) > 0.002) { const sp = WALK * (runNow ? RUN_X : 1) * dt, fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
      const mx = (fx * vel.f + rx * vel.s), mz = (fz * vel.f + rz * vel.s);
      const nx = pos.x + mx * sp, nz = pos.z + mz * sp;
      if (floor === "mall" && stationMove(nx, nz)) { /* on the station */ } else if (walkable(nx, nz)) { pos.x = nx; pos.z = nz; } else if (walkable(nx, pos.z)) pos.x = nx; else if (walkable(pos.x, nz)) pos.z = nz;
      // walking onto the bottom of the escalator carries you up; onto the top (upstairs) carries you down
      if (floor === "up" && !ride && Math.hypot(pos.x, pos.z) > DISC) startFall("jump");
      if (!ride && !fall && floor !== "garden" && (Math.abs(wantF) + Math.abs(wantS)) > 0.05) {
        if (floor === "mall") { const [u, v] = escUV(pos.x, pos.z), du = mx * esc.out[0] + mz * esc.out[1]; if (u > ESC.u0 - 0.75 && Math.abs(v) < 0.85 && du > 0.05) goUp(); }
        else if (Math.abs(pos.x) < UPTOP.x && pos.z > UPTOP.z0 && pos.z < UPTOP.z1 && mz < -0.05) goDown();
      }
    }
    if (jy > 0 || jv > 0) { if (!jumpOK()) { jy = 0; jv = 0; } else { jv -= GRAV * dt; jy += jv * dt; if (jy <= 0) { jy = 0; jv = 0; } } } // the jump: up, then gravity back down
    if (floor === "up" && !fall && Math.hypot(pos.x, pos.z) > DISC) startFall("jump"); // (the help run never takes you off; this is for anything else)
    // the art gallery's grand doorway: walking into it opens the gallery
    if (floor === "mall" && galleryDoor && !ride && !fall && !carOn) { const inside = L.inConvex([pos.x, pos.z], galleryDoor.poly, 0); if (inside && !portalBusy) { portalBusy = true; onPortal(galleryDoor.href); } else if (!inside) portalBusy = false; }
    const eye = lying ? 0.28 : sitting || sitF ? 1.15 : EYE; if (trainOn || eject) { /* camera set by the train / the flip */ } else if (board) pos.y = feetY + board.eye; else if (ride || fall) pos.y = feetY + EYE; else if (stationOn) pos.y += (feetY + eye - pos.y) * Math.min(1, dt * 10); else pos.y += (eye - pos.y) * Math.min(1, dt * 6);
    { const fov = sitF ? ceilFov : sitting ? 40 : trainOn ? 62 : 70; if (Math.abs(cam.fov - fov) > 0.05) { cam.fov += (fov - cam.fov) * Math.min(1, dt * 5); if (Math.abs(cam.fov - fov) < 0.1) cam.fov = fov; cam.updateProjectionMatrix(); } } // sitting zooms in on the stage
    const third = camMode === "third" && !lying && !sitting && !sitF && !fall && !trainOn && !board && !eject;
    if (eject) { /* set in ejectStep */ } else if (trainOn) { train.camera(cam, dt); } // the train view
    else if (carOn) { // Dec 1: the car's chase camera, behind and above, kept inside the walls
      const bx = Math.sin(CAR.yaw), bz = Math.cos(CAR.yaw); let d = 5.2; while (d > 1.2 && !W.walkable([CAR.x + bx * d, CAR.z + bz * d])) d -= 0.3;
      const tp = cam.userData.carCam || (cam.userData.carCam = new THREE.Vector3(CAR.x + bx * d, 2.5, CAR.z + bz * d)); tp.lerp(new THREE.Vector3(CAR.x + bx * d, 2.5, CAR.z + bz * d), Math.min(1, dt * 6));
      cam.position.copy(tp); cam.up.set(0, 1, 0); cam.lookAt(CAR.x - bx * 2, 1.0, CAR.z - bz * 2); cam.updateMatrixWorld(); } // (the train view, like the bench zoom: in the car, turning to each shop's promo)
    else if (third) { // office solo third person: 3.6 back, 1.7 up, looking at your feet + 0.9. Drag still turns / tilts it.
      const tx = pos.x, tz = pos.z, ty = feetY + jy + 0.9, d0 = Math.hypot(3.6, 0.8), ph = Math.max(-0.35, Math.min(1.1, Math.atan2(0.8, 3.6) - pitch * 0.8));
      let d = d0; const hx = Math.sin(yaw) * Math.cos(ph), hz = Math.cos(yaw) * Math.cos(ph);
      if (floor === "mall") while (d > 0.8 && !W.walkable([tx + hx * d, tz + hz * d])) d -= 0.2; // don't put the camera behind a wall
      let cy = ty + Math.sin(ph) * d; if (floor === "mall") cy = Math.min(cy, H - 0.15); cy = Math.max(cy, floor === "up" ? 0.3 : 0.25);
      if (floor === "up" && Math.abs(tx + hx * d) < 1.4 && tz + hz * d < -0.2 && tz + hz * d > -2.3) cy = Math.max(cy, 1.45); // stay above the escalator top box
      cam.position.set(tx + hx * d, cy, tz + hz * d); cam.up.set(0, 1, 0); cam.lookAt(tx, ty, tz); cam.updateMatrixWorld();
    } else { cam.position.copy(pos); cam.position.y += jy; if (floor === "mall") cam.position.y = Math.min(cam.position.y, H - 0.1);
      if (shakeT > 0) { shakeT = Math.max(0, shakeT - dt); const s = 0.12 * shakeT; cam.position.x += (Math.random() - 0.5) * s; cam.position.y += (Math.random() - 0.5) * s; cam.position.z += (Math.random() - 0.5) * s; } // the landing
      cam.rotation.set(pitch, yaw, 0); cam.updateMatrixWorld(); }
    right.set(1, 0, 0).applyQuaternion(cam.quaternion);
    { const k = 0.5 + 0.5 * Math.sin(now / 1000 * Math.PI * 1.6); escGlow.forEach((m, i) => { m.emissiveIntensity = i === escGlow.length - 1 ? 0.1 + 0.35 * k : 0.02 + 0.16 * k; }); }
    if (floor === "up") { skyU.uRot.value = now / 1000 * 0.004; sky.position.copy(pos);
      const dd = Math.hypot(pos.x, pos.z); if (!fall && dd < BARRIER) placePad(Math.atan2(pos.x, pos.z)); padM.map = padTex[Math.floor(now / 260) % 2]; } // the pad waits in front of you; its arrows flash
    if (floor === "mall") { wings.stepDoors(dt, carOn ? { x: CAR.x, z: CAR.z } : pos); carAct.x = CAR.x; carAct.z = CAR.z;
      if (frame % 600 === 0) wings.drawTheater(); // "now playing" moves on with the clock
      if (beacon.visible) { beacon.getObjectByName("arrow").position.y = 1.4 + 0.25 * Math.sin(now / 300); if (Math.hypot(pos.x - beaconAt.x, pos.z - beaconAt.z) < 2.6) { beacon.visible = false; beaconAt = null; } } }
    if (floor !== "mall" && carOn) carOut();
    if (floor === "mall") { stepJets(now); if (ceil.list.length > 1) { ceil.t += dt; if (ceil.t > 8) { ceil.t = 0; ceil.i = (ceil.i + 1) % ceil.list.length; showCeiling(); } } }
    if (floor === "garden") { skyU.uRot.value = now / 1000 * 0.004; skyG.position.copy(pos); }
    // walkers
    const cur = floor === "up" ? up : floor === "garden" ? garden : scene, seen = new Set();
    const draw = (key, w, moving, vx, vz) => {
      const R = SW && SW.IDS.indexOf(w.sprite) >= 0 ? SW : (GC && GC.IDS.indexOf(w.sprite) >= 0 ? GC : GH); // worms and conductor Grimble have their own renderers
      if (!R || !w.sprite) return; const s = spriteFor(key, cur); seen.add(key);
      s.obj.position.set(w.x, 0, w.z); s.e.st = moving ? "walk" : "idle"; s.e.anim += dt * 60;
      if (moving) { const d = vx * right.x + vz * right.z; if (Math.abs(d) > 0.001) s.face = d > 0 ? 1 : -1; }
      if (frame - s.lastDraw >= 4) { const g = s.c.getContext("2d"); g.clearRect(0, 0, CW, CH); R.render(g, w.sprite, s.e, CW / 2, OY, s.face); s.tex.needsUpdate = true; s.lastDraw = frame; }
      setLabel(s, w.name || null);
    };
    if (third && avatar) { const s = spriteFor("me", cur); draw("me", { x: pos.x, z: pos.z, sprite: avatar, name: null }, Math.abs(vel.f) + Math.abs(vel.s) > 0.05, (Math.cos(yaw) * vel.s) * dt, (-Math.sin(yaw) * vel.s) * dt); s.obj.position.y = feetY + jy; }
    if (floor === "mall") npcs.forEach((g) => { const ox = g.x, oz = g.z; stepMover(g, dt); draw(g.key, g, g.moving, g.x - ox, g.z - oz); });
    walkers().forEach((w) => {
      if ((w.floor || "mall") !== floor) return;
      if (w.example) { let m = exampleMovers.get(w.id); if (!m) { m = wanderer(w.id, w.sprite, w.name); exampleMovers.set(w.id, m); } const ox = m.x, oz = m.z; stepMover(m, dt); draw(w.id, { ...w, x: m.x, z: m.z }, m.moving, m.x - ox, m.z - oz); return; }
      const s0 = sprites.get(w.id), ox = s0 ? s0.obj.position.x : w.x, oz = s0 ? s0.obj.position.z : w.z; const sx = ox + (w.x - ox) * Math.min(1, dt * 8), sz = oz + (w.z - oz) * Math.min(1, dt * 8);
      draw(w.id, { ...w, x: sx, z: sz }, Math.hypot(w.x - sx, w.z - sz) > 0.02, w.x - sx, w.z - sz);
    });
    for (const [k, s] of sprites) if (!seen.has(k)) { s.scene.remove(s.obj); sprites.delete(k); }
    // what's near
    if (frame % 6 === 0) {
      nearList = trainOn || board || eject ? [] : actions.filter((a) => a.floor === floor && !(a.sit && (sitting || sitF)) && (!a.when || a.when()) && Math.hypot(a.x - pos.x, a.z - pos.z) < a.r).sort((a, b) => Math.hypot(a.x - pos.x, a.z - pos.z) - Math.hypot(b.x - pos.x, b.z - pos.z));
      const nk = nearList.map((a) => a.label).join("|"); if (nk !== lastNearKey) { lastNearKey = nk; onActions(nearList); }
      onPlace(floor === "up" ? { jumpOK: jumpOK(), floor, exitDist: Math.hypot(pos.x, pos.z), falling: !!fall, lying, running, runOK: runOK(), autorun: autorun ? autorun.phase : null,
          help: !fall && !autorun && !lying && Math.hypot(pos.x, pos.z) >= HELP_AT && Math.hypot(pos.x, pos.z) < HELP_TO, edge: !fall && Math.hypot(pos.x, pos.z) >= BARRIER,
          onPad: !fall && Math.hypot(pos.x - pad.position.x, pos.z - pad.position.z) < 3.2 } : floor === "garden" ? { jumpOK: jumpOK(), floor, area: "garden", running, runOK: runOK() } : { jumpOK: jumpOK(), floor, area: W.areaAt([pos.x, pos.z]), sitting: !!sitting, theater: sitting && sitting.theater ? sitting.theater : null, fountain: sitF ? sitF.key : null, train: trainOn, running: runNow, runOK: runOK(), car: carOn, cruise: !!CAR.cruise, beacon: beaconAt ? beaconAt.label : null });
    }
    renderer.render(cur, cam);
    raf = requestAnimationFrame(tick);
  }
  let raf = requestAnimationFrame(tick);
  return {
    places, teleport, lieDown, doAction, goUp, goDown, padMove, sit, getUp: standUp, goGarden, leaveGarden, backToExit,
    // Dec 1: jump, pause while a game is open over the mall, the arcade cabinets
    jump, get jumpY() { return +jy.toFixed(3); }, jumpOK, setPaused: (on) => { paused = !!on; keys.clear(); padMove.f = padMove.s = padMove.t = 0; vel.f = vel.s = 0; drag = null; return paused; }, get paused() { return paused; },
    CABINETS: L.ARCADE_CABINETS.map((c) => ({ ...c })), CEIL_MIN: () => ceilMinPitch(), CEIL_MAX,
    // Run (toggle) + the train
    setRun: (on) => { running = !!on && runOK(); return running; }, get running() { return running; }, runOK,
    // t1165u: help run, boost pad, fall length, fountains + ceiling panels
    BARRIER, HELP_AT, HELP_TO, acceptHelp, boost, get autorun() { return autorun ? autorun.phase : null; }, setFallSeconds: (s) => { fallSecs = Math.max(4, +s || 10); return fallSecs; },
    FOUNTAINS: FOUNT.map((f) => ({ key: f.key, label: f.label, x: f.x, z: f.z, r: f.r })), sitFountain: (key) => { const f = FOUNT.find((q) => q.key === key); return f ? sitFountain(f) : false; },
    zoomCeiling, get fountain() { return sitF ? sitF.key : null; }, setCeiling, get ceilingShown() { return FOUNT.filter((f) => f.panel.g.visible).length; },
    pad: () => ({ x: pad.position.x, z: pad.position.z }),
    boardTrain, disembark, trainGetOff, trainHearMore, endTrain: () => { if (trainOn) endTrain(train.FOOT); },
    get onTrain() { return trainOn; }, get boarding() { return board ? board.phase : null; }, get ejecting() { return !!eject; },
    setPromos: (m) => train.setPromos(m || {}), train, camera: cam, // train, camera: local preview / screenshots only
    get floor() { return floor; }, get lying() { return lying; }, get riding() { return !!ride; }, get sitting() { return !!sitting; }, get falling() { return !!fall; },
    DISC, RINGS: RINGS.map((r) => r[0]), BAG, HOUSE, TENTS: TENTS.map((t) => ({ ...t })), STAGE: L.STAGE, PLACEHOLDERS: Object.keys(PLACEHOLDERS),
    get cam() { return camMode; }, setCam: (m) => { camMode = m === "third" ? "third" : "first"; },
    state: () => ({ x: pos.x, z: pos.z, yaw, pitch: +pitch.toFixed(3), fov: +cam.fov.toFixed(1), autorun: autorun ? autorun.phase : null, fountain: sitF ? sitF.key : null, sitting: !!sitting, theater: sitting && sitting.theater ? sitting.theater : null, car: carOn, floor, sprite: avatar, y: feetY, fallT: fall ? +fall.t.toFixed(2) : null, running, train: trainOn, trainS: trainOn ? +train.s.toFixed(2) : null, trainMode: train.mode, trainV: +train.v.toFixed(2), dwell: +train.dwell.toFixed(2), stationOn, boarding: board ? board.phase : null, eject: !!eject, camY: +cam.position.y.toFixed(2), camPitch: +cam.rotation.x.toFixed(3) }),
    setAvatar: (id) => { avatar = id; }, refreshShops: (sp) => { if (sp) { spots.length = 0; sp.forEach((x) => spots.push(x)); } applyShops(); },
    geoms, walk: W,
    npcs: () => npcs.map((n) => ({ key: n.key, sprite: n.sprite, name: n.name, x: +n.x.toFixed(2), z: +n.z.toFixed(2), moving: !!n.moving, wait: +n.wait.toFixed(2) })), // local preview / screenshots only
    debugNpc: (key, o) => { const n = npcs.find((q) => q.key === key); if (!n) return null; if (o) { if (o.x != null) n.x = o.x; if (o.z != null) n.z = o.z; if (o.wait != null) n.wait = o.wait; if (o.route) { n.route = o.route; n.i = o.i != null ? o.i : 1; } else if (o.i != null) n.i = o.i; } return { key: n.key, sprite: n.sprite, x: n.x, z: n.z, wait: n.wait, moving: !!n.moving }; }, // local preview / screenshots only
    debugSet: (o) => { if (o.stationOn != null) stationOn = !!o.stationOn; if (o.x != null) pos.x = o.x; if (o.z != null) pos.z = o.z; if (o.yaw != null) yaw = o.yaw; if (o.pitch != null) pitch = o.pitch; if (o.y != null) feetY = o.y; if (o.floor) { floor = o.floor; onFloor(floor); } if (stationOn && (o.x != null || o.z != null) && o.y == null) { const h = train.stationH(pos.x, pos.z); if (h != null) feetY = h; } },
    // Dec 1 2026 NEM build: the Multiplex, the car, the Map beacon, the wings
    setTheater: (rows) => wings.setTheater(rows || []), get theaterInfo() { return wings.theaterInfo; }, theaterSit, SCREENS: wings.bays.map((b) => b.n),
    carIn, carOut, cruise, carHome, get car() { return { on: carOn, x: +CAR.x.toFixed(2), z: +CAR.z.toFixed(2), yaw: +CAR.yaw.toFixed(3), v: +CAR.v.toFixed(2), cruise: !!CAR.cruise }; },
    setBeacon, get beacon() { return beaconAt ? { ...beaconAt } : null; }, wings, RUN_X,
    destroy: () => { cancelAnimationFrame(raf); renderer.dispose(); },
  };
}
