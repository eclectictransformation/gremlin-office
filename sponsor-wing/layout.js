// Mall floor plan (data only; the 3D mall and the map both draw from this).
// One floor: a hub where three circles come together. Each circle is its own entry in CIRCLES, so one can
// grow later (bigger r, deeper shops, ru != rv for an oval, more pathways) without moving the others.
// Angles: 0 = north (away from the entrance), clockwise. Contractors left, retail right, food at the end.
export const HUB = { apothem: 9, sides: 6 };
export const CIRCLES = [
  { key: "contractors", label: "Contractors", angle: 240, ru: 12, rv: 12, shops: 10, depth: 5, corridor: 6, corridorW: 4 },
  { key: "retail", label: "Retail", angle: 120, ru: 12, rv: 12, shops: 10, depth: 5, corridor: 6, corridorW: 4 },
  { key: "food", label: "Food", angle: 0, ru: 12, rv: 12, shops: 10, depth: 5, corridor: 6, corridorW: 4 },
];
export const OPENING = 3.4; // shop-front opening width
const rad = (a) => (a * Math.PI) / 180;
export const dir = (a) => [Math.sin(rad(a)), -Math.cos(rad(a))];
const add = (p, d, k) => [p[0] + d[0] * k, p[1] + d[1] * k];

export function hubPoly() {
  const n = HUB.sides, ra = HUB.apothem / Math.cos(Math.PI / n), pts = [];
  for (let i = 0; i < n; i++) pts.push(add([0, 0], dir(i * 60 - 30), ra));
  return pts; // vertex i..i+1 is the face centred on angle i*60
}
export function hubFace(angle) { const n = HUB.sides, i = Math.round(angle / 60) % n, p = hubPoly(); return [p[i], p[(i + 1) % n]]; }

export function circleGeom(C) {
  const out = dir(C.angle), side = [-out[1], out[0]];
  const N = C.shops + 1, dist = HUB.apothem + C.corridor + C.ru * Math.cos(Math.PI / N);
  const center = add([0, 0], out, dist);
  const toWorld = (u, v) => [center[0] + out[0] * u + side[0] * v, center[1] + out[1] * u + side[1] * v];
  const inner = [], outer = [];
  for (let k = 0; k <= N; k++) {
    const phi = Math.PI + (k - 0.5) * (2 * Math.PI) / N;
    inner.push(toWorld(C.ru * Math.cos(phi), C.rv * Math.sin(phi)));
    outer.push(toWorld((C.ru + C.depth) * Math.cos(phi), (C.rv + C.depth) * Math.sin(phi)));
  }
  const shops = [];
  for (let k = 1; k <= C.shops; k++) {
    const a = inner[k], b = inner[k + 1], mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const inward = [center[0] - mid[0], center[1] - mid[1]], L = Math.hypot(...inward), n = [inward[0] / L, inward[1] / L];
    shops.push({ id: C.key + "-" + k, circle: C.key, n: k, a, b, oa: outer[k], ob: outer[k + 1], mid, inward: n, front: add(mid, n, 2.2) });
  }
  const hf = hubFace(C.angle), hm = [(hf[0][0] + hf[1][0]) / 2, (hf[0][1] + hf[1][1]) / 2];
  const cw = C.corridorW / 2;
  const corr = { hubL: add(hm, side, -cw), hubR: add(hm, side, cw), entL: inner[0], entR: inner[1] };
  return { C, center, out, side, inner: inner.slice(0, N), outer, shops, corr, hubMid: hm };
}

// Rooms off the hub: the arcade (NE face), the escalator (NW face). The entrance face (south) has three doors.
export const ARCADE = { angle: 60, w: 8, d: 6, opening: 3.2 };
export const ESCALATOR = { angle: 300, w: 4.4, d: 7, opening: 3.2 };
export function roomOff(R) {
  const f = hubFace(R.angle), m = [(f[0][0] + f[1][0]) / 2, (f[0][1] + f[1][1]) / 2], o = dir(R.angle), s = [-o[1], o[0]];
  const c = (u, v) => [m[0] + o[0] * u + s[0] * v, m[1] + o[1] * u + s[1] * v];
  return { mid: m, out: o, side: s, at: c, poly: [c(0, -R.w / 2), c(0, R.w / 2), c(R.d, R.w / 2), c(R.d, -R.w / 2)] };
}
export const ENTRANCE = { angle: 180, doors: [
  { key: "desks", label: "Back to the Desks", href: "../", offset: -3.2 },
  { key: "world", label: "Gremlin World", href: "../world.html", offset: 0 },
  { key: "office", label: "Employee office", href: null, offset: 3.2 },
] };
// Arcade: another way into games that already exist (titles from the Explore tiles).
export const ARCADE_LINKS = [
  { key: "workshop", label: "Pip's Workshop", href: "../workshop/" },
  { key: "game_nook", label: "The Game Nook", href: "../game-nook/" },
  { key: "annex", label: "Elsewhere Annex", href: "../workshop/annex/" },
];

// ---- walkable areas (convex polygons with a wall margin), like office3d's walkable rects ----
export function inConvex(p, poly, m = 0) {
  let sgn = 0; for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], ex = b[0] - a[0], ez = b[1] - a[1], L = Math.hypot(ex, ez) || 1;
    const cr = (ex * (p[1] - a[1]) - ez * (p[0] - a[0])) / L; if (!sgn) sgn = cr >= 0 ? 1 : -1;
    if (cr * sgn < m) return false;
  }
  return true;
}
export function quadAround(c, along, across, w, d) {
  return [[c[0] - along[0] * w / 2 - across[0] * d / 2, c[1] - along[1] * w / 2 - across[1] * d / 2], [c[0] + along[0] * w / 2 - across[0] * d / 2, c[1] + along[1] * w / 2 - across[1] * d / 2],
    [c[0] + along[0] * w / 2 + across[0] * d / 2, c[1] + along[1] * w / 2 + across[1] * d / 2], [c[0] - along[0] * w / 2 + across[0] * d / 2, c[1] - along[1] * w / 2 + across[1] * d / 2]];
}
export function buildWalk(M = 0.28) {
  const areas = [{ poly: hubPoly(), m: M, name: "hub" }];
  const geoms = CIRCLES.map(circleGeom);
  geoms.forEach((g) => {
    areas.push({ poly: g.inner, m: M, name: g.C.key });
    const c = g.corr; areas.push({ poly: [add(c.hubL, g.out, -1.5), add(c.hubR, g.out, -1.5), add(c.entR, g.out, 1.5), add(c.entL, g.out, 1.5)], m: M, name: g.C.key + "-path" });
    g.shops.forEach((s) => {
      areas.push({ poly: [s.a, s.b, s.ob, s.oa], m: M, name: s.id });
      const al = [(s.b[0] - s.a[0]), (s.b[1] - s.a[1])], L = Math.hypot(...al); al[0] /= L; al[1] /= L;
      areas.push({ poly: quadAround(s.mid, al, s.inward, OPENING - 0.3, 1.6), m: 0, name: s.id + "-door" });
    });
  });
  [ARCADE, ESCALATOR].forEach((R) => { const r = roomOff(R); areas.push({ poly: r.poly, m: M, name: R === ARCADE ? "arcade" : "escalator" });
    areas.push({ poly: quadAround(r.mid, r.side, r.out, R.opening - 0.3, 1.6), m: 0, name: "door" }); });
  return { areas, geoms, walkable: (p) => areas.some((a) => inConvex(p, a.poly, a.m)), areaAt: (p) => { const a = areas.find((z) => inConvex(p, z.poly, z.m) && !/door|path/.test(z.name)); return a ? a.name : null; } };
}
export const SPAWN = { x: 0, z: 3.5, yaw: 0 }; // just inside the entrance, facing into the mall
