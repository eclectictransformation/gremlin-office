// The mall art gallery, 3D. LOCAL BUILD (Bryan's go: t1154u, Nov 30 2026).
// Two levels: the ground floor and a loft (balconies on both long walls + a bridge over the way in), joined by a stair,
// and a centerpiece wall at the far end that runs the full height of both levels. Three themed event areas on the floor.
// The "abstract fun museum" look is plain geometry and colour only (floor shapes, hanging shapes, plinths): no artwork,
// nothing generated, nothing made up. The only pictures are the ones artists put up and Bryan shows.
import { THREE, PAL, canvasTex, plate, makeKit } from "../kit3d.js";

export function webglOK() { try { const c = document.createElement("canvas"); return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl"))); } catch { return false; } }

// ---- floor plan (metres). 0 yaw = looking north (-z). ----
export const G = {
  x0: -14, x1: 14, z0: -20, z1: 6, LOFT: 4.2, ROOF: 9.4, EYE: 1.6, R: 0.3,
  balc: 3,                                            // loft balcony depth along both long walls
  bridge: { z0: 3.2, z1: 6 },                          // loft bridge over the way in
  stair: { x0: 8.6, x1: 10.8, zTop: -1, zBot: 4 },     // the stair: bottom at the way in, top lands on the east balcony
  landing: { x0: 8.6, x1: 11, z0: -3, z1: -1 },
  door: { x: 0, z: 6 },
  centre: { x0: -8, x1: 8 },                           // the centerpiece wall, on the north wall
  events: [{ id: "e-1", x: -5.2, z: -12.5, r: 2.6, color: "#e9b44c" }, { id: "e-2", x: 4.6, z: -12.5, r: 2.6, color: "#7fb7be" }, { id: "e-3", x: -4.6, z: -3.2, r: 2.4, color: "#d3869b" }],
  plinths: [{ x: 1.2, z: -6.5 }, { x: 4.8, z: -4.2 }, { x: -9.4, z: -17.2 }],
};
// wall sections: 4 per long wall per level. z centres -15.5, -10.5, -5.5, -0.5 (5 m each)
const ZC = [-15.5, -10.5, -5.5, -0.5];
export function sectionGeom(id) {
  const [p, nS] = id.split("-"), n = +nS;
  if (p === "c") return { id, level: "centerpiece", floor: "ground", x: 0, z: G.z0 + 0.08, nx: 0, nz: 1, w: G.centre.x1 - G.centre.x0 - 0.6, y0: 0.6, y1: G.ROOF - 0.8 };
  const west = n <= 4, z = ZC[(n - 1) % 4], loft = p === "l";
  return { id, level: loft ? "loft" : "ground", floor: loft ? "loft" : "ground", x: west ? G.x0 + 0.08 : G.x1 - 0.08, z, nx: west ? 1 : -1, nz: 0, w: 4.6,
    y0: (loft ? G.LOFT : 0) + 0.8, y1: (loft ? G.LOFT : 0) + (loft ? 3.5 : 3.3) };
}
// where you stand to look at a section
export function sectionStand(id) { const s = sectionGeom(id); const back = s.level === "centerpiece" ? 9 : s.level === "loft" ? 2.65 : 3.6; return { x: s.x + s.nx * back, z: s.z + s.nz * back, floor: s.floor, yaw: Math.atan2(s.nx, s.nz) }; }
// can you stand here?
export function walkable(floor, x, z) {
  const R = G.R;
  if (x < G.x0 + R || x > G.x1 - R || z < G.z0 + R || z > G.z1 - R) return false;
  if (floor === "ground") {
    const s = G.stair; if (x > s.x0 - R && x < s.x1 + R && z > s.zTop - R && z < s.zBot + 0.2) return false;
    if (G.plinths.some((p) => Math.hypot(x - p.x, z - p.z) < 0.75 + R)) return false;
    return true;
  }
  const inB = x < G.x0 + G.balc - R || x > G.x1 - G.balc + R, inBr = z > G.bridge.z0 + R, L = G.landing, inL = x > L.x0 + R && z > L.z0 + R && z < L.z1 + 0.2;
  return inB || inBr || inL;
}

export function startGallery(root, opts) {
  const { data, onPiece = () => {}, onActions = () => {}, onPlace = () => {}, demo = false } = opts;
  root.innerHTML = ""; root.classList.add("gal3d");
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: !!demo });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  root.appendChild(renderer.domElement);
  renderer.domElement.addEventListener("contextmenu", (e) => e.preventDefault());
  const cam = new THREE.PerspectiveCamera(68, 1, 0.1, 400); cam.rotation.order = "YXZ";
  const scene = new THREE.Scene(); scene.background = new THREE.Color("#efe9dc"); scene.fog = new THREE.Fog("#efe9dc", 30, 75);
  scene.add(new THREE.HemisphereLight("#fffaf0", "#8f8a7a", 1.2)); { const s = new THREE.DirectionalLight("#fff4dc", 0.9); s.position.set(-6, 14, 8); scene.add(s); } scene.add(new THREE.AmbientLight("#ffffff", 0.3));
  const K = makeKit(scene), { box, plane, mat } = K;
  const W = G.x1 - G.x0, D = G.z1 - G.z0, cx = (G.x0 + G.x1) / 2, cz = (G.z0 + G.z1) / 2;

  // ---- floor: terrazzo-style colour shapes (plain geometry) ----
  const floorTex = canvasTex(1024, 1024, (c, w, h) => {
    c.fillStyle = "#e6dfcf"; c.fillRect(0, 0, w, h);
    const cols = ["#e9b44c", "#7fb7be", "#d3869b", "#A6B89A", "#B8775A", "#9c89b8"]; let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 260; i++) { c.fillStyle = cols[i % cols.length]; c.globalAlpha = 0.55; c.beginPath(); const x = rnd() * w, y = rnd() * h, r = 4 + rnd() * 14, k = 3 + Math.floor(rnd() * 4);
      for (let j = 0; j < k; j++) { const a = (j / k) * Math.PI * 2 + rnd(); c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.closePath(); c.fill(); }
    c.globalAlpha = 1;
  });
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(3, 3);
  { const f = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.55, metalness: 0.05 })); f.rotation.x = -Math.PI / 2; f.position.set(cx, 0, cz); scene.add(f); }
  // walls (the long walls are white gallery walls; the centerpiece wall is deep colour, full height)
  const wallM = mat("#f7f4ec"), roofM = mat("#f3efe5", { emissive: "#efe7d6", emissiveIntensity: 0.4, side: THREE.DoubleSide });
  box(G.x0, G.ROOF / 2, cz, 0.15, G.ROOF, D, wallM); box(G.x1, G.ROOF / 2, cz, 0.15, G.ROOF, D, wallM);
  box(cx, G.ROOF / 2, G.z0, W, G.ROOF, 0.15, wallM);
  // the way in (south wall) with a doorway back to the mall
  box(G.x0 + (W / 2 - 1.2) / 2, G.ROOF / 2, G.z1, W / 2 - 1.2, G.ROOF, 0.15, wallM); box(G.x1 - (W / 2 - 1.2) / 2, G.ROOF / 2, G.z1, W / 2 - 1.2, G.ROOF, 0.15, wallM);
  box(0, (G.ROOF + 2.6) / 2, G.z1, 2.4, G.ROOF - 2.6, 0.15, wallM);
  plane(plate("Back to the mall", null, { w: 512, h: 120 }), 1.8, 0.42, 0, 2.95, G.z1 - 0.09, Math.PI);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), roofM); ceil.rotation.x = Math.PI / 2; ceil.position.set(cx, G.ROOF, cz); scene.add(ceil);
  // skylight strips
  for (let z = G.z0 + 3; z < G.z1 - 1; z += 5) box(0, G.ROOF - 0.03, z, 10, 0.04, 1.2, mat("#fffbea", { emissive: "#fff6d8", emissiveIntensity: 1.1 }));
  { const cp = G.centre; box((cp.x0 + cp.x1) / 2, G.ROOF / 2, G.z0 + 0.06, cp.x1 - cp.x0, G.ROOF, 0.04, mat("#2f3e46"));
    plane(plate("Centerpiece wall", null, { w: 512, h: 110, bg: "#2f3e46" }), 2.4, 0.5, 0, G.ROOF - 0.45, G.z0 + 0.1, 0); }

  // ---- the loft: balconies, bridge, landing, glass rails ----
  const slabM = mat("#d9d2c2"), edgeM = mat(PAL.ink), glassM = new THREE.MeshStandardMaterial({ color: "#cfe7ee", transparent: true, opacity: 0.28, roughness: 0.05, metalness: 0.1, depthWrite: false });
  const slab = (x0, x1, z0, z1) => { box((x0 + x1) / 2, G.LOFT - 0.15, (z0 + z1) / 2, x1 - x0, 0.3, z1 - z0, slabM); const t = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.6 })); t.rotation.x = -Math.PI / 2; t.position.set((x0 + x1) / 2, G.LOFT + 0.003, (z0 + z1) / 2); scene.add(t); };
  slab(G.x0, G.x0 + G.balc, G.z0, G.z1); slab(G.x1 - G.balc, G.x1, G.z0, G.z1); slab(G.x0 + G.balc, G.x1 - G.balc, G.bridge.z0, G.z1); slab(G.landing.x0, G.landing.x1, G.landing.z0, G.landing.z1);
  const rail = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), g = new THREE.Group(); g.position.set((x0 + x1) / 2, G.LOFT, (z0 + z1) / 2); g.rotation.y = -Math.atan2(z1 - z0, x1 - x0); scene.add(g);
    box(0, 0.5, 0, L, 1.0, 0.03, glassM, g); box(0, 1.02, 0, L, 0.05, 0.07, edgeM, g); };
  rail(G.x0 + G.balc, G.z0, G.x0 + G.balc, G.bridge.z0); rail(G.x1 - G.balc, G.z0, G.x1 - G.balc, G.landing.z0); rail(G.x1 - G.balc, G.landing.z1, G.x1 - G.balc, G.bridge.z0);
  rail(G.x0 + G.balc, G.bridge.z0, G.x1 - G.balc, G.bridge.z0); rail(G.landing.x0, G.landing.z0, G.x1 - G.balc, G.landing.z0);
  // columns under the loft
  [G.x0 + G.balc, G.x1 - G.balc].forEach((x) => [-17, -11, -5, 1].forEach((z) => box(x, G.LOFT / 2, z, 0.28, G.LOFT, 0.28, mat("#cfc6b3"))));
  // the stair (solid steps), bottom at the way in, top on the east landing
  { const s = G.stair, n = 22, run = s.zBot - s.zTop; for (let i = 0; i < n; i++) { const h = (G.LOFT * (i + 1)) / n, z = s.zBot - (run * (i + 0.5)) / n; box((s.x0 + s.x1) / 2, h / 2, z, s.x1 - s.x0, h, run / n + 0.01, mat(i % 2 ? "#c9a57a" : "#b8956a")); }
    [s.x0, s.x1].forEach((x) => { const g = new THREE.Group(); g.position.set(x, G.LOFT / 2 + 0.9, (s.zTop + s.zBot) / 2); g.rotation.x = Math.atan2(G.LOFT, run); scene.add(g); box(0, 0, 0, 0.05, 0.05, Math.hypot(run, G.LOFT), edgeM, g); }); }

  // ---- event areas: round coloured platforms with a low ring seat; names are Bryan's (blank = "Event area n") ----
  const eventMeshes = [];
  G.events.forEach((e, i) => {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(e.r, e.r, 0.08, 48), mat(e.color, { roughness: 0.5 })); disc.position.set(e.x, 0.04, e.z); scene.add(disc);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(e.r + 0.25, 0.18, 8, 64, Math.PI * 1.4), mat(PAL.ink)); ring.rotation.x = -Math.PI / 2; ring.rotation.z = Math.PI * 0.8; ring.position.set(e.x, 0.3, e.z); scene.add(ring);
    const lab = (data.events || []).find((z) => z.id === e.id), t = (lab && lab.label) || "Event area " + (i + 1);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: plate(t, null, { w: 512, h: 110, bg: e.color, fg: PAL.ink, accent: PAL.ink }), transparent: true })); sp.scale.set(2.6, 0.56, 1); sp.position.set(e.x, 2.6, e.z); scene.add(sp);
    eventMeshes.push({ id: e.id, sp });
  });
  // ---- plinths + hanging shapes: plain primitives in the room's colours (decor only) ----
  const spin = [];
  const shapes = [() => new THREE.IcosahedronGeometry(0.45, 0), () => new THREE.TorusKnotGeometry(0.3, 0.1, 64, 8), () => new THREE.OctahedronGeometry(0.5, 0)];
  G.plinths.forEach((p, i) => { box(p.x, 0.5, p.z, 1.0, 1.0, 1.0, mat("#f7f4ec")); const m = new THREE.Mesh(shapes[i % 3](), mat(["#e9b44c", "#7fb7be", "#d3869b"][i % 3], { roughness: 0.35, flatShading: true })); m.position.set(p.x, 1.55, p.z); scene.add(m); spin.push(m); });
  [[-3, 6.8, -9, "#e9b44c", 0], [3.5, 7.4, -14, "#7fb7be", 1], [0, 6.4, -4, "#d3869b", 2], [-6, 7.6, -17, "#9c89b8", 1], [6, 6.9, -7.5, "#A6B89A", 0]].forEach(([x, y, z, col, k]) => {
    const m = new THREE.Mesh(k === 0 ? new THREE.TorusGeometry(0.8, 0.14, 12, 48) : k === 1 ? new THREE.ConeGeometry(0.6, 1.3, 5) : new THREE.SphereGeometry(0.6, 20, 14), mat(col, { roughness: 0.4, flatShading: k === 1 })); m.position.set(x, y, z); scene.add(m); spin.push(m);
    box(x, (y + G.ROOF) / 2 + 0.3, z, 0.015, G.ROOF - y - 0.6, 0.015, edgeM); });

  // ---- wall sections + pieces ----
  const loader = new THREE.TextureLoader(); loader.setCrossOrigin("anonymous");
  const sectionsById = new Map((data.sections || []).map((s) => [s.id, s])), artistsById = new Map((data.artists || []).map((a) => [a.id, a]));
  const pieceMeshes = []; // {piece, frame, pic, glare, marker, world: Vector3, section}
  const pastel = { g: ["#f6efe2", "#eef3ea", "#f3ecf2", "#eaf2f4"], l: ["#f3ecf2", "#eaf2f4", "#f6efe2", "#eef3ea"] };
  const allIds = [...Array(8)].map((_, i) => "g-" + (i + 1)).concat([...Array(8)].map((_, i) => "l-" + (i + 1)), ["c-1"]);
  allIds.forEach((id) => {
    const sg = sectionGeom(id), s = sectionsById.get(id) || { id, artist: null }, grp = new THREE.Group(), ry = Math.atan2(sg.nx, sg.nz);
    grp.position.set(sg.x, 0, sg.z); grp.rotation.y = ry; scene.add(grp);
    const ps = (data.pieces || []).filter((p) => p.section === id), a = s.artist ? artistsById.get(s.artist) : null;
    if (id !== "c-1") box(0, (sg.y0 + sg.y1) / 2, 0.02, sg.w + 0.2, sg.y1 - sg.y0 + 0.4, 0.02, mat(pastel[id[0]][(+id.split("-")[1] - 1) % 4]), grp);
    const label = id === "c-1" ? "Centerpiece wall" : (sg.level === "loft" ? "Loft " : "Wall ") + id.split("-")[1];
    plane(plate(a ? a.name : label, a ? label : "Open wall", { w: 512, h: 140, bg: a ? PAL.moss : "#8d877a" }), 1.3, 0.36, 0, sg.y0 - 0.4 + (id === "c-1" ? 0.2 : 0), 0.05, 0, grp);
    if (!ps.length) return;
    // lay out: centerpiece = one row; walls = 1 row up to 3, 2 rows for 4-6
    const rows = id === "c-1" ? [ps] : ps.length <= 3 ? [ps] : [ps.slice(0, Math.ceil(ps.length / 2)), ps.slice(Math.ceil(ps.length / 2))];
    const areaH = sg.y1 - sg.y0, rowH = areaH / rows.length;
    rows.forEach((row, ri) => {
      const maxH = Math.min(rowH * 0.78, id === "c-1" ? 4.2 : 1.5), gap = 0.35;
      let hs = row.map((p) => ({ p, a: p.width / p.height, h: maxH })); let tw = hs.reduce((t, q) => t + q.h * q.a, 0) + gap * (row.length - 1);
      if (tw > sg.w) { const k = (sg.w - gap * (row.length - 1)) / (tw - gap * (row.length - 1)); hs.forEach((q) => (q.h *= k)); tw = sg.w; }
      let xc = -tw / 2; const yc = sg.y1 - rowH * (ri + 0.5);
      hs.forEach((q) => {
        const w = q.h * q.a, g = new THREE.Group(); g.position.set(xc + w / 2, yc, 0.06); grp.add(g); xc += w + gap;
        const frame = box(0, 0, 0, w + 0.12, q.h + 0.12, 0.06, new THREE.MeshStandardMaterial({ color: "#2c2a24", roughness: 0.5, emissive: "#f3d98b", emissiveIntensity: 0 }), g);
        const pm = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.8, map: plate("Tap to view", q.p.title || null, { w: 512, h: 320, bg: "#ddd6c6", fg: PAL.ink, accent: "#bdb5a3" }) });
        const pic = new THREE.Mesh(new THREE.PlaneGeometry(w, q.h), pm); pic.position.z = 0.035; g.add(pic);
        if (q.p.src) loader.load(q.p.src, (t) => { t.colorSpace = THREE.SRGBColorSpace; pm.map = t; pm.needsUpdate = true; }, undefined, () => {});
        let glare = null;
        if (q.p.glare) { // glass glare: a soft diagonal streak that slides as you move past (per piece, artist's choice)
          const gt = canvasTex(256, 256, (c, ww, hh) => { const gr = c.createLinearGradient(0, 0, ww, hh); gr.addColorStop(0.0, "rgba(255,255,255,0)"); gr.addColorStop(0.42, "rgba(255,255,255,0)"); gr.addColorStop(0.5, "rgba(255,255,255,0.9)"); gr.addColorStop(0.56, "rgba(255,255,255,0.15)"); gr.addColorStop(0.64, "rgba(255,255,255,0.5)"); gr.addColorStop(0.7, "rgba(255,255,255,0)"); gr.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = gr; c.fillRect(0, 0, ww, hh); });
          gt.wrapS = THREE.RepeatWrapping;
          glare = new THREE.Mesh(new THREE.PlaneGeometry(w, q.h), new THREE.MeshBasicMaterial({ map: gt, transparent: true, opacity: 0.38, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
          glare.position.z = 0.045; g.add(glare);
        }
        const marker = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.45, 4), new THREE.MeshBasicMaterial({ color: "#B8775A" })); marker.rotation.x = Math.PI; marker.position.set(0, q.h / 2 + 0.55, 0.3); marker.visible = false; g.add(marker);
        pic.userData.pieceId = q.p.id; frame.userData.pieceId = q.p.id;
        const world = new THREE.Vector3(); g.updateWorldMatrix(true, false); g.getWorldPosition(world);
        pieceMeshes.push({ piece: q.p, frame, pic, glare, marker, g, world, section: id, w, h: q.h });
      });
    });
  });

  // ---- player ----
  let floor = "ground", px = 0, pz = 4.6, yaw = 0, pitch = -0.02, ride = null, focus = null, highlighted = null;
  const keys = {}, padMove = { f: 0, s: 0 };
  const eyeY = () => (floor === "loft" ? G.LOFT : 0) + G.EYE;
  const places = [{ key: "door", label: "Way in (back to the mall)", group: "Ground floor", floor: "ground", x: 0, z: 4.6, yaw: 0 },
    { key: "stair-bottom", label: "Stairs (bottom)", group: "Ground floor", floor: "ground", x: 9.7, z: 5.2, yaw: 0 },
    { key: "stair-top", label: "Stairs (top)", group: "Loft", floor: "loft", x: 12.5, z: -2, yaw: Math.PI / 2 },
    ...G.events.map((e, i) => { const lab = (data.events || []).find((z) => z.id === e.id); return { key: e.id, label: (lab && lab.label) || "Event area " + (i + 1), group: "Ground floor", floor: "ground", x: e.x, z: e.z + e.r + 0.8, yaw: 0 }; }),
    { key: "c-1", label: "Centerpiece wall", group: "Ground floor", ...sectionStand("c-1") },
    ...allIds.filter((i) => i !== "c-1").map((id) => { const s = sectionsById.get(id), a = s && s.artist ? artistsById.get(s.artist) : null; return { key: id, label: (id[0] === "l" ? "Loft " : "Wall ") + id.split("-")[1] + (a ? " \u00b7 " + a.name : " (open)"), group: id[0] === "l" ? "Loft" : "Ground floor", ...sectionStand(id) }; })];
  function teleport(key) { const p = places.find((q) => q.key === key); if (!p) return; ride = null; floor = p.floor; px = p.x; pz = p.z; yaw = p.yaw; pitch = p.key === "c-1" ? 0.2 : p.floor === "ground" && /^g-/.test(p.key) ? 0.08 : 0; onPlace(floor); }
  // stair rides (no fade: you move along the steps)
  const S = G.stair, sx = (S.x0 + S.x1) / 2;
  const upLegs = [{ d: 0.6, a: [9.7, 5.2, 0], b: [sx, S.zBot + 0.2, 0] }, { d: 2.6, a: [sx, S.zBot + 0.2, 0], b: [sx, S.zTop - 0.6, G.LOFT] }, { d: 0.8, a: [sx, S.zTop - 0.6, G.LOFT], b: [12.4, -2, G.LOFT] }];
  const downLegs = upLegs.slice().reverse().map((l) => ({ d: l.d, a: l.b, b: l.a }));
  function startRide(legs, endFloor) { ride = { legs, i: 0, t: 0, endFloor }; }

  // ---- input: keys, drag to look, tap a piece ----
  addEventListener("keydown", (e) => { if (e.target.closest && e.target.closest("input,textarea,select")) return; keys[e.code] = true; });
  addEventListener("keyup", (e) => { keys[e.code] = false; });
  const el = renderer.domElement; let drag = null;
  el.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, id: e.pointerId, t: performance.now() }; });
  el.addEventListener("pointermove", (e) => { if (!drag || e.pointerId !== drag.id) return; yaw -= (e.clientX - drag.x) * 0.005; pitch = Math.max(-1.1, Math.min(1.1, pitch - (e.clientY - drag.y) * 0.004)); drag.x = e.clientX; drag.y = e.clientY; });
  el.addEventListener("pointerup", (e) => { if (!drag) return; const moved = Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy); drag = null; if (moved < 8) pick(e); });
  el.addEventListener("dragstart", (e) => e.preventDefault());
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function pick(e) {
    const r = el.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, cam);
    const hit = ray.intersectObjects(pieceMeshes.flatMap((m) => [m.pic, m.frame]), false)[0]; if (!hit || hit.distance > 18) return;
    const pm = pieceMeshes.find((m) => m.piece.id === hit.object.userData.pieceId); if (pm) zoomTo(pm);
  }
  // auto zoom: glide the camera up to the piece, then hand over to the full-screen viewer
  function zoomTo(pm) {
    const n = new THREE.Vector3(0, 0, 1).applyQuaternion(pm.g.getWorldQuaternion(new THREE.Quaternion())), dist = Math.max(1.1, pm.h * 1.15);
    focus = { from: cam.position.clone(), fromQ: cam.quaternion.clone(), to: pm.world.clone().add(n.multiplyScalar(dist)), look: pm.world.clone(), t: 0, pm };
  }

  // ---- highlight one artist's pieces (and guide) ----
  function highlight(artistId) { highlighted = artistId || null; pieceMeshes.forEach((m) => { const on = highlighted && m.piece.artist === highlighted; m.marker.visible = !!on; m.frame.material.emissiveIntensity = on ? 0.6 : 0; }); }
  function guide() { // nearest highlighted piece: where it is relative to you
    if (!highlighted) return null; let best = null;
    pieceMeshes.forEach((m) => { if (m.piece.artist !== highlighted) return; const fl = m.world.y > G.LOFT ? "loft" : "ground", d = Math.hypot(m.world.x - px, m.world.z - pz) + (fl === floor ? 0 : 12); if (!best || d < best.d) best = { d, m, fl }; });
    if (!best) return null; const ang = Math.atan2(-(best.m.world.x - px), -(best.m.world.z - pz)); let rel = ang - yaw; while (rel > Math.PI) rel -= 2 * Math.PI; while (rel < -Math.PI) rel += 2 * Math.PI;
    return { dist: Math.round(Math.hypot(best.m.world.x - px, best.m.world.z - pz)), rel, floor: best.fl, sameFloor: best.fl === floor, section: best.m.section };
  }

  // ---- loop ----
  let last = performance.now(), raf = 0, lastActs = "";
  function resize() { const w = root.clientWidth || innerWidth, h = root.clientHeight || innerHeight; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  addEventListener("resize", resize); resize();
  function frame(now) {
    raf = requestAnimationFrame(frame); const dt = Math.min(0.05, (now - last) / 1000); last = now;
    spin.forEach((m, i) => { m.rotation.y += dt * (0.25 + i * 0.03); m.rotation.x += dt * 0.07; });
    if (highlighted) pieceMeshes.forEach((m) => { if (m.marker.visible) m.marker.position.y = m.h / 2 + 0.55 + Math.sin(now / 300) * 0.08; });
    if (ride) {
      const L = ride.legs[ride.i]; ride.t += dt / L.d; const t = Math.min(1, ride.t);
      px = L.a[0] + (L.b[0] - L.a[0]) * t; pz = L.a[1] + (L.b[1] - L.a[1]) * t; const fy = L.a[2] + (L.b[2] - L.a[2]) * t;
      yaw += (Math.atan2(-(L.b[0] - L.a[0]), -(L.b[1] - L.a[1]) || -1e-6) - yaw) * Math.min(1, dt * 4);
      cam.position.set(px, fy + G.EYE, pz); cam.rotation.set(pitch, yaw, 0);
      if (t >= 1) { ride.i++; ride.t = 0; if (ride.i >= ride.legs.length) { floor = ride.endFloor; ride = null; yaw = 0; pitch = 0; onPlace(floor); } }
    } else if (focus) {
      focus.t = Math.min(1, focus.t + dt / 0.55); const e = 1 - Math.pow(1 - focus.t, 3);
      cam.position.lerpVectors(focus.from, focus.to, e); const m = new THREE.Matrix4().lookAt(focus.to, focus.look, new THREE.Vector3(0, 1, 0)), q = new THREE.Quaternion().setFromRotationMatrix(m);
      cam.quaternion.slerpQuaternions(focus.fromQ, q, e);
      if (focus.t >= 1) { const pm = focus.pm; focus.done = true; onPiece(pm.piece); focus = null; cam.rotation.set(pitch, yaw, 0); }
    } else {
      const f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) + padMove.f, s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + padMove.s;
      if (keys.ArrowLeft) yaw += dt * 1.8; if (keys.ArrowRight) yaw -= dt * 1.8;
      const sp = 2.6 * dt, fx = -Math.sin(yaw), fz = -Math.cos(yaw), nx = px + (fx * f - fz * s) * sp, nz = pz + (fz * f + fx * s) * sp;
      if (walkable(floor, nx, pz)) px = nx; if (walkable(floor, px, nz)) pz = nz;
      cam.position.set(px, eyeY(), pz); cam.rotation.set(pitch, yaw, 0);
    }
    // glare follows the viewer a little (so it reads as glass, not a sticker)
    pieceMeshes.forEach((m) => { if (m.glare) m.glare.material.map.offset.x = ((cam.position.x - m.world.x) * 0.04 + (cam.position.z - m.world.z) * 0.04) % 1; });
    // nearby actions
    const acts = [];
    if (!ride && !focus) {
      if (floor === "ground" && Math.hypot(px - 9.7, pz - 5.0) < 1.6) acts.push({ label: "Go up to the loft", run: () => startRide(upLegs, "loft") });
      if (floor === "loft" && Math.hypot(px - 12.4, pz - 2) < 1.8 || floor === "loft" && px > G.landing.x0 && px < G.x1 && pz > G.landing.z0 - 0.5 && pz < G.landing.z1 + 0.5) acts.push({ label: "Go down to the ground floor", run: () => startRide(downLegs, "ground") });
      if (floor === "ground" && pz > 4.4 && Math.abs(px) < 1.6) acts.push({ label: "Back to the mall", run: () => { location.href = "../"; } });
    }
    const k = acts.map((a) => a.label).join("|"); if (k !== lastActs) { lastActs = k; onActions(acts); }
    renderer.render(scene, cam);
  }
  raf = requestAnimationFrame(frame); onPlace(floor);
  return {
    places, padMove, teleport, highlight, guide, zoomTo: (id) => { const pm = pieceMeshes.find((m) => m.piece.id === id); if (pm) zoomTo(pm); },
    state: () => ({ x: px, z: pz, yaw, floor, riding: !!ride }), get floor() { return floor; },
    pieces: () => pieceMeshes.map((m) => ({ id: m.piece.id, artist: m.piece.artist, section: m.section, x: m.world.x, y: m.world.y, z: m.world.z })),
    look: (y, p) => { yaw = y; if (p != null) pitch = p; },
    destroy: () => { cancelAnimationFrame(raf); renderer.dispose(); root.innerHTML = ""; },
  };
}
