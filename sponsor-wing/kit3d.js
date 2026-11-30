// Desks mall building kit. The SAME straight up-and-down wall style as the employee office:
// these helpers are copied from desks-preview-q7m4/office3d.js (PAL, H/T/DOOR sizes, box, plane, canvasTex,
// plate, wall + lifted baseboard trim, ceiling light panel, plant, door) and desks-preview-q7m4/annex.js
// (table, chair). The only change is that a wall can run at any angle, so walls can follow a circle.
// No new textures, art, or decorations. office3d.js and annex.js are not modified.
import * as THREE from "../desks-preview-q7m4/vendor/three.module.min.js";

export { THREE };
export const PAL = { cream: "#E8E4D8", paper: "#F1EDE2", sage: "#A6B89A", forest: "#54664A", moss: "#3A4A33", ink: "#1A1A18", clay: "#B8775A", wood: "#9a7653", oak: "#c9a57a" };
// H: mall ceiling height. Bryan (yes, Nov 30 2026): vaulted ceilings at 20 ft = 6.096 m (was 3 m flat).
export const H = 6.096, T = 0.12, DOOR = 1.2, R = 0.28, EYE = 1.6;
export const FLOOR = { hall: "#8fa283", room: "#b08a62", gallery: "#d8cfbd" }; // floor colours used in the office

export function canvasTex(w, h, draw) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; const ctx = c.getContext("2d");
  draw(ctx, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function fit(c, s, max) { s = String(s || ""); while (s.length > 1 && c.measureText(s).width > max) s = s.slice(0, -2) + "…"; return s; }
export function plate(text, sub, { w = 512, h = 160, bg = PAL.moss, fg = PAL.paper, accent = "#f3d98b" } = {}) {
  return canvasTex(w, h, (c) => {
    c.fillStyle = bg; c.fillRect(0, 0, w, h); c.strokeStyle = accent; c.lineWidth = 8; c.strokeRect(8, 8, w - 16, h - 16);
    c.fillStyle = fg; c.textAlign = "center"; c.textBaseline = "middle";
    const lines = !sub && sub !== 0 ? [] : Array.isArray(sub) ? sub.filter(Boolean) : String(sub).split("\n").filter(Boolean);
    const n = lines.length;
    if (text) { c.font = `bold ${n ? 52 : 60}px Georgia, serif`; c.fillText(fit(c, text, w - 50), w / 2, n > 1 ? h * 0.28 : n ? h * 0.4 : h / 2); }
    if (n) { c.font = (n > 1 ? 36 : 30) + "px system-ui, sans-serif"; c.globalAlpha = 0.85;
      lines.forEach((line, i) => c.fillText(fit(c, line, w - 50), w / 2, n > 1 ? h * (0.54 + i * 0.22) : h * 0.75)); }
  });
}

export function makeKit(scene) {
  const mats = {};
  const mat = (color, o = {}) => (mats[color + JSON.stringify(o)] ||= new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...o }));
  const boxGeo = new THREE.BoxGeometry(1, 1, 1), planeGeo = new THREE.PlaneGeometry(1, 1);
  const box = (x, y, z, sx, sy, sz, m, parent = scene) => { const b = new THREE.Mesh(boxGeo, m); b.position.set(x, y, z); b.scale.set(sx, sy, sz); parent.add(b); return b; };
  const plane = (tex, w, h, x, y, z, ry = 0, parent = scene, extra = {}) => {
    const m = new THREE.Mesh(planeGeo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, ...extra }));
    m.scale.set(w, h, 1); m.position.set(x, y, z); m.rotation.y = ry; parent.add(m); return m;
  };
  const wallM = mat(PAL.paper), trimM = mat(PAL.forest, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), ceilM = mat("#f5f1e7", { emissive: "#efe7d6", emissiveIntensity: 0.55 });
  let trimK = 0; const trimH = () => 0.12 + (trimK++ % 7) * 0.003;
  // A straight wall from (x0,z0) to (x1,z1) with gaps [{c (metres from the start), w}]; same pieces as office3d wallX/wallZ.
  function wallSeg(x0, z0, x1, z1, gaps = [], m = wallM) {
    const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz); if (L < 0.01) return;
    const ux = dx / L, uz = dz / L, ry = -Math.atan2(dz, dx);
    const piece = (a, b, y, h, mm, thick = T) => { if (b - a < 0.005) return; const c = (a + b) / 2; const bx = box(x0 + ux * c, y, z0 + uz * c, b - a, h, thick, mm); bx.rotation.y = ry; };
    let cur = 0; [...gaps].sort((a, b) => a.c - b.c).forEach((g) => {
      if (g.c - g.w / 2 > cur) piece(cur, g.c - g.w / 2, H / 2, H, m);
      const top = g.top == null ? 2.2 : g.top; // g.top: where the wall over the gap starts (>= H: open to the ceiling)
      if (top < H - 0.005) piece(g.c - g.w / 2, g.c + g.w / 2, (H + top) / 2, H - top, m); cur = g.c + g.w / 2;
    });
    if (L > cur) piece(cur, L, H / 2, H, m);
    const th = trimH(); let tc = 0; [...gaps].sort((a, b) => a.c - b.c).forEach((g) => { piece(tc, g.c - g.w / 2, 0.004 + th / 2, th, trimM, T + 0.04); tc = g.c + g.w / 2; }); piece(tc, L, 0.004 + th / 2, th, trimM, T + 0.04);
  }
  const floorPoly = (pts, color, y = 0) => {
    const sh = new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], -p[1])));
    const f = new THREE.Mesh(new THREE.ShapeGeometry(sh), mat(color, { roughness: 0.95 })); f.rotation.x = -Math.PI / 2; f.position.y = y; scene.add(f); return f;
  };
  const ceiling = (x0, x1, z0, z1) => { const c = new THREE.Mesh(planeGeo, ceilM); c.rotation.x = Math.PI / 2; c.scale.set(x1 - x0, z1 - z0, 1); c.position.set((x0 + x1) / 2, H, (z0 + z1) / 2); scene.add(c); };
  // Vaulted ceiling (Bryan: vaulted ceilings at 20 ft): the flat ceiling at H with round holes, and over each hole a
  // shallow dome (a sphere cap) that springs from H and rises h. domes: [{x, z, r, h}]. Returns y(x, z) of the ceiling.
  const ceilM2 = mat("#f5f1e7", { emissive: "#efe7d6", emissiveIntensity: 0.55, side: THREE.DoubleSide });
  function vaultCeiling(x0, x1, z0, z1, domes) {
    const sh = new THREE.Shape([new THREE.Vector2(x0, -z0), new THREE.Vector2(x1, -z0), new THREE.Vector2(x1, -z1), new THREE.Vector2(x0, -z1)]);
    domes.forEach((d) => { const ho = new THREE.Path(); ho.absarc(d.x, -d.z, d.r, 0, Math.PI * 2, true); sh.holes.push(ho); });
    const f = new THREE.Mesh(new THREE.ShapeGeometry(sh, 48), ceilM2); f.rotation.x = -Math.PI / 2; f.position.y = H; scene.add(f);
    domes.forEach((d) => { d.rs = (d.r * d.r + d.h * d.h) / (2 * d.h); d.cy = H + d.h - d.rs;
      const m = new THREE.Mesh(new THREE.SphereGeometry(d.rs, 64, 16, 0, Math.PI * 2, 0, Math.asin(d.r / d.rs)), ceilM2); m.position.set(d.x, d.cy, d.z); scene.add(m);
      for (let k = 1; k <= 3; k++) { const rr = d.r * k / 4, y = d.cy + Math.sqrt(d.rs * d.rs - rr * rr) - 0.03; // forest ribs so the vault reads
        const rib = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.035, 6, 96), trimM); rib.rotation.x = Math.PI / 2; rib.position.set(d.x, y, d.z); scene.add(rib); } });
    return (x, z) => { for (const d of domes) { const rr = Math.hypot(x - d.x, z - d.z); if (rr < d.r) return d.cy + Math.sqrt(d.rs * d.rs - rr * rr); } return H; };
  }
  const lightPanel = (x, z, w = 1.2, d = 0.6, ry = 0, y = H) => { const b = box(x, y - 0.02, z, w, 0.03, d, mat("#fff7e0", { emissive: "#fff2cc", emissiveIntensity: 1.2 })); b.rotation.y = ry; return b; };
  const plant = (x, z, s = 1, parent = scene) => {
    box(x, 0.22 * s, z, 0.4 * s, 0.44 * s, 0.4 * s, mat(PAL.clay), parent);
    const g = new THREE.Mesh(new THREE.IcosahedronGeometry(0.38 * s, 1), mat("#5f7f4f", { flatShading: true })); g.position.set(x, 0.75 * s, z); parent.add(g);
    const g2 = g.clone(); g2.scale.setScalar(0.7); g2.position.set(x + 0.12 * s, 1.05 * s, z - 0.05); parent.add(g2);
  };
  // office3d door(): frame, leaf (closed = locked colour), label plate above. ry turns the group; its +z faces the viewer.
  function door(x, z, ry, locked, label, sub) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
    box(0, 2.225, 0, DOOR + 0.19, 0.09, T + 0.07, trimM, g); box(-DOOR / 2 - 0.035, 1.105, 0, 0.09, 2.19, T + 0.09, trimM, g); box(DOOR / 2 + 0.035, 1.105, 0, 0.09, 2.19, T + 0.09, trimM, g);
    const leaf = new THREE.Group(); leaf.position.set(-DOOR / 2, 0, 0); g.add(leaf);
    box(DOOR / 2, 1.09, 0, DOOR - 0.02, 2.18, 0.05, mat(locked ? "#6f5a45" : PAL.oak), leaf);
    box(DOOR - 0.12, 1.05, 0.05, 0.05, 0.05, 0.08, mat("#c9b27a", { metalness: 0.6, roughness: 0.3 }), leaf);
    leaf.rotation.y = locked ? 0 : 1.35;
    plane(plate(label, sub || null, { bg: locked ? "#4a3b30" : PAL.moss }), 1.1, 0.34, 0, 2.55, 0.08, 0, g);
    return g;
  }
  // ---- the desks that already exist in the employee office code (nothing new is drawn) ----
  // office3d.js furnishRoom(): oak desk, side panels, monitor, mug, lamp, chair. In g: back at z=0, room toward +z.
  function officeDesk(g) {
    box(0, 0.74, 0.55, 1.9, 0.06, 0.8, mat(PAL.oak, { roughness: 0.6 }), g);
    box(-0.85, 0.37, 0.55, 0.06, 0.72, 0.72, mat(PAL.wood), g); box(0.85, 0.37, 0.55, 0.06, 0.72, 0.72, mat(PAL.wood), g);
    box(0.25, 0.98, 0.35, 0.62, 0.38, 0.03, mat("#2b2f2a", { roughness: 0.4 }), g); box(0.25, 0.8, 0.38, 0.06, 0.12, 0.06, mat("#2b2f2a"), g);
    box(0.25, 0.98, 0.367, 0.56, 0.32, 0.005, mat("#4a6a5a", { emissive: "#6f9b82", emissiveIntensity: 0.35 }), g);
    box(-0.55, 0.82, 0.6, 0.12, 0.1, 0.12, mat(PAL.clay), g);
    box(-0.75, 1.05, 0.45, 0.18, 0.06, 0.18, mat("#f3d98b", { emissive: "#f3d98b", emissiveIntensity: 0.8 }), g); box(-0.75, 0.9, 0.45, 0.02, 0.3, 0.02, mat(PAL.ink), g);
    box(0, 0.48, 1.3, 0.55, 0.08, 0.55, mat(PAL.forest), g); box(0, 0.8, 1.56, 0.55, 0.6, 0.06, mat(PAL.forest), g); box(0, 0.24, 1.3, 0.06, 0.45, 0.06, mat(PAL.ink), g);
  }
  // annex.js P.chair / P.table and its furnish() "desk" and "table" rooms.
  function chair(g, x, z, ry, color = PAL.forest) { const c = new THREE.Group(); c.position.set(x, 0, z); c.rotation.y = ry; g.add(c);
    box(0, 0.48, 0, 0.55, 0.08, 0.55, mat(color), c); box(0, 0.8, -0.26, 0.55, 0.6, 0.06, mat(color), c); box(0, 0.24, 0, 0.06, 0.45, 0.06, mat(PAL.ink), c); }
  function table(g, x, z, big) { const w = big ? 1.4 : 1.1, d = big ? 0.9 : 0.7; box(x, 0.82, z, w, 0.06, d, mat("#b89a6a"), g); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => box(x + a * (w / 2 - 0.06), 0.4, z + b * (d / 2 - 0.06), 0.05, 0.8, 0.05, mat(PAL.wood), g)); }
  function annexDesk(g) { const cx = 0, cz = 0.6; table(g, cx, cz, false); chair(g, cx, cz + 0.7, Math.PI); box(cx + 0.35, 1.05, cz - 0.15, 0.12, 0.35, 0.12, mat("#ffd45a", { emissive: "#ffcc55", emissiveIntensity: 1.6 }), g); }
  function annexTable(g) { const cx = 0, cz = 1.0; table(g, cx, cz, true); chair(g, cx - 0.4, cz - 0.8, 0); chair(g, cx + 0.4, cz + 0.8, Math.PI); chair(g, cx + 1.1, cz, -Math.PI / 2, "#8a3a2e"); }
  const DESKS = { "office-desk": officeDesk, "annex-desk": annexDesk, "annex-table": annexTable };
  // office3d hang(): dark frame + white mat + picture
  function hangPicture(g, tex, aspect = 1, ph = 0.9) {
    const pw = ph * aspect;
    box(0, 0, 0, pw + 0.18, ph + 0.18, 0.06, mat("#2c2a24", { roughness: 0.5 }), g); box(0, 0, 0.035, pw + 0.08, ph + 0.08, 0.02, mat("#f8f5ec"), g);
    return plane(tex, pw, ph, 0, 0, 0.055, 0, g);
  }
  return { mat, box, plane, wallSeg, floorPoly, ceiling, vaultCeiling, lightPanel, plant, door, DESKS, hangPicture, wallM, trimM };
}
