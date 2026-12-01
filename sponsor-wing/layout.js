// Mall floor plan (data only; the 3D mall and the map both draw from this).
// One floor: a hub where three circles come together. Each circle is its own entry in CIRCLES, so one can
// grow later (bigger r, deeper shops, ru != rv for an oval, more pathways) without moving the others.
// Angles: 0 = north (away from the entrance), clockwise.
// Bryan t1165u (Nov 30 2026, LOCAL BUILD): the whole mall is larger. The hub (was apothem 9) is now a big open centre
// with a large central fountain, the stage moved to its north side, and three giant doorways (Movie theater, Arcade, Library).
export const HUB = { apothem: 20, sides: 6 };
// Bryan (Nov 30 2026): no Contractors / Retail / Food split any more. 30 mixed spots; people pick where they go later.
// The keys stay only because spot ids (e.g. "retail-5") are stored data. Labels are just the spot numbers.
// corridorW: the way in from the hub is opened up wide (open to the ceiling) so the stage and the shuttered shopfronts
// can be seen. Circle size (ru, rv, shops, depth, corridor length) is unchanged.
export const CIRCLES = [
// t1165u: circles larger too (were ru 12, depth 5, corridor 6, corridorW 9). The far circle (north, Spots 21-30) has one
// extra wide opening straight across from its way in: the Steampunk Wing, coming soon (gate down).
  // Dec 1 2026 (NEM build, Bryan t1211u): the West court gets the Massage & Wellness wing straight across from its way in
  // (wing: "wellness"), the same way the North court has the Steampunk Wing (wing: "steampunk"). Spot ids don't change.
  { key: "contractors", label: "Spots 1\u201310", first: 1, angle: 240, ru: 15, rv: 15, shops: 10, depth: 6, corridor: 8, corridorW: 11, wing: "wellness" },
  { key: "retail", label: "Spots 11\u201320", first: 11, angle: 120, ru: 15, rv: 15, shops: 10, depth: 6, corridor: 8, corridorW: 11 },
  { key: "food", label: "Spots 21\u201330", first: 21, angle: 0, ru: 15, rv: 15, shops: 10, depth: 6, corridor: 8, corridorW: 11, wing: "steampunk" },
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
  const N = C.shops + 1 + (C.wing ? 1 : 0), dist = HUB.apothem + C.corridor + C.ru * Math.cos(Math.PI / N);
  const center = add([0, 0], out, dist);
  const toWorld = (u, v) => [center[0] + out[0] * u + side[0] * v, center[1] + out[1] * u + side[1] * v];
  const inner = [], outer = [];
  for (let k = 0; k <= N; k++) {
    const phi = Math.PI + (k - 0.5) * (2 * Math.PI) / N;
    inner.push(toWorld(C.ru * Math.cos(phi), C.rv * Math.sin(phi)));
    outer.push(toWorld((C.ru + C.depth) * Math.cos(phi), (C.rv + C.depth) * Math.sin(phi)));
  }
  const shops = [], half = Math.ceil(C.shops / 2), segOf = (k) => (C.wing && k > half ? k + 1 : k); // the wing takes the segment straight across
  let wing = null;
  if (C.wing) { const j = half + 1, a = inner[j], b = inner[j + 1], mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], iw = [center[0] - mid[0], center[1] - mid[1]], Li = Math.hypot(...iw);
    wing = { id: C.key + "-wing", kind: C.wing, a, b, oa: outer[j], ob: outer[j + 1], mid, inward: [iw[0] / Li, iw[1] / Li], front: add(mid, [iw[0] / Li, iw[1] / Li], 2.6) }; }
  for (let k = 1; k <= C.shops; k++) {
    const j = segOf(k), a = inner[j], b = inner[j + 1], mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const inward = [center[0] - mid[0], center[1] - mid[1]], L = Math.hypot(...inward), n = [inward[0] / L, inward[1] / L];
    shops.push({ id: C.key + "-" + k, circle: C.key, n: k, num: (C.first || 1) + k - 1, a, b, oa: outer[j], ob: outer[j + 1], mid, inward: n, front: add(mid, n, 2.2) });
  }
  const hf = hubFace(C.angle), hm = [(hf[0][0] + hf[1][0]) / 2, (hf[0][1] + hf[1][1]) / 2];
  const cw = C.corridorW / 2;
  // entL/entR are on the same side as hubL/hubR (before, they were swapped, so the two way-in walls crossed in an X and blocked the way in)
  const corr = { hubL: add(hm, side, -cw), hubR: add(hm, side, cw), entL: inner[1], entR: inner[0] };
  return { C, center, out, side, inner: inner.slice(0, N), outer, shops, corr, hubMid: hm, wing };
}

// Rooms off the hub: the arcade (NE face), the escalator (NW face). The entrance face (south) has three doors.
// t1165u: the three giant doorways. Each opens into its own room. offset: metres along roomOff(R).side from the middle
// of that hub wall. Arcade: doors to games that already exist. Movie theater and Library: coming soon.
// Dec 1 2026 (Bryan t1170u): the name signs over these doorways were cut off by the 20 ft ceiling (the sign sat at
// top + 0.75 m and ran past 6.1 m). top 5.3 -> 3.9 brings the whole sign down under the ceiling and into view.
export const BIG_ROOMS = [
  { key: "arcade", label: "Arcade", angle: 60, offset: -5.6, w: 9, d: 12, opening: 5.6, top: 3.9 },
  // Dec 1 2026 (Bryan t1211u): the Movie theater is now the Multiplex. This 9 x 12 m room is its lobby; the concourse,
  // Screen 1-3 and the restrooms are behind it (MULTIPLEX below). Not "coming soon" any more.
  { key: "theater", label: "Multiplex", angle: 60, offset: 5.6, w: 9, d: 12, opening: 5.6, top: 3.9 },
  { key: "library", label: "Library", angle: 300, offset: -6.5, w: 9, d: 12, opening: 5.6, top: 3.9, soon: true },
];
export const ARCADE = BIG_ROOMS[0];
// Escalator: bigger for the 20 ft ceiling (was w 4.4, d 7, opening 3.2). Longer run so the climb stays walkable.
export const ESCALATOR = { angle: 300, w: 4.8, d: 14, opening: 3.6, offset: 4.5 }; // t1165u: moved along the (now longer) wall
// Garden doors (Bryan): on the escalator's hub wall, to the LEFT of the escalator as you face it from the middle of the
// mall. offset is metres along roomOff(ESCALATOR).side from the middle of that wall (side points right, so minus = left).
export const GARDEN_DOORS = { angle: 300, offset: -3.85 }; // metres along the escalator room side from ITS middle (t1165u: the escalator moved, the doors moved with it)
// Stage (Bryan: 20 ft x 10 ft = 6.096 x 3.048 m, big screen). In the middle of the hub, facing the entrance doors (+z).
// t1165u: the stage + benches moved to the north side of the big centre, facing the fountain and the entrance (+z).
export const STAGE = { x: 0, z: -12.5, w: 6.096, d: 3.048, h: 0.6 };
// Benches (Bryan: big rows of benches, about 30 people): 3 rows x 2 benches x 3 m, a centre aisle, all facing the stage.
export const BENCHES = [3.4, 4.9, 6.4].map((dz) => STAGE.z + dz).flatMap((z) => [[-3.9, -0.9], [0.9, 3.9]].map(([x0, x1]) => ({ x0, x1, z })));
export function roomOff(R) {
  const f = hubFace(R.angle), o = dir(R.angle), s = [-o[1], o[0]], off = R.offset || 0, m = [(f[0][0] + f[1][0]) / 2 + s[0] * off, (f[0][1] + f[1][1]) / 2 + s[1] * off];
  const c = (u, v) => [m[0] + o[0] * u + s[0] * v, m[1] + o[1] * u + s[1] * v];
  return { mid: m, out: o, side: s, at: c, poly: [c(0, -R.w / 2), c(0, R.w / 2), c(R.d, R.w / 2), c(R.d, -R.w / 2)] };
}
// Bryan t1154u: a fourth door, into the art gallery (gallery/). t1165u: the art gallery is now a big grand doorway you can
// walk right into (walking through it opens the gallery; the button still works). The other three stay ordinary doors.
export const ENTRANCE = { angle: 180, doors: [
  { key: "desks", label: "Back to the Desks", href: "../", offset: -9.6 },
  { key: "world", label: "Gremlin World", href: "../world.html", offset: -6.8 },
  { key: "office", label: "Employee office", href: null, offset: -4.0 },
  { key: "gallery", label: "Art gallery", href: "gallery/", offset: 5.2, grand: { w: 5.2, top: 4.9, d: 3.2 } }, // Dec 1: top 5.5 -> 4.9 (sign lower, in view)
] };
// where a door sits on the entrance wall (al: along the wall, inward: into the mall)
export function entranceFrame() { const f = hubFace(ENTRANCE.angle), m = [(f[0][0] + f[1][0]) / 2, (f[0][1] + f[1][1]) / 2], L = Math.hypot(f[1][0] - f[0][0], f[1][1] - f[0][1]);
  return { f, m, L, al: [(f[1][0] - f[0][0]) / L, (f[1][1] - f[0][1]) / L], inward: [-m[0] / Math.hypot(...m), -m[1] / Math.hypot(...m)] }; }
// fountains (t1165u): a large one in the middle of the hub and one in the middle of each circle. Sit at any of them and look up.
export const FOUNTAIN_HUB = { r: 4.2 }, FOUNTAIN_CIRCLE = { r: 2.5 };
export function fountains() { return [{ key: "hub", label: "Big fountain", x: 0, z: 0, r: FOUNTAIN_HUB.r, big: true },
  ...CIRCLES.map((C) => { const g = circleGeom(C); return { key: C.key, label: "Fountain (" + C.label + ")", x: g.center[0], z: g.center[1], r: FOUNTAIN_CIRCLE.r }; })]; }
// Arcade (Dec 1 2026, Bryan t1173u): people stay in the mall. The Arcade is a walk-in room with cabinets; walk up to one
// (or click / tap it) and the game opens full screen over the mall, with a Close button. side: "L" / "R" wall or "B" back
// wall; u: metres in from the doorway; v: metres across (back wall only). src: null = coming soon (nothing to play yet).
// The game files themselves are not touched (workshop/pieces/game.js stays as it is); the cabinet just loads the page.
export const ARCADE_CABINETS = [
  { key: "pieces", label: "PIECES", src: "../workshop/pieces/", side: "L", u: 4.0, sprite: true },
  { key: "bowling", label: "Gremlin Bowling", src: "../workshop/bowling/", side: "L", u: 6.8 },
  { key: "dance", label: "Dance game", src: "../workshop/dance/", side: "B", v: 0 }, // Dec 1 (t1178u): the dance game, workshop/dance/
  { key: "soon-1", label: "Coming soon", src: null, side: "R", u: 4.0 },
  { key: "soon-2", label: "Coming soon", src: null, side: "R", u: 6.8 },
];
// (before Dec 1: doors out of the mall to these pages. Kept for reference only; nothing uses it now.)
export const ARCADE_LINKS = [
  { key: "workshop", label: "Pip's Workshop", href: "../workshop/" },
  { key: "game_nook", label: "The Game Nook", href: "../game-nook/" },
  { key: "annex", label: "Elsewhere Annex", href: "../workshop/annex/" },
  { key: "bowling", label: "Gremlin Bowling", href: "../workshop/bowling/" }, // t1165u: the existing bowling game (workshop/bowling/)
];

// ================= Dec 1 2026 NEM build (Bryan t1211u): Massage & Wellness wing, Multiplex, restrooms, car =================
// A local frame: at(u, v) = origin + out * u + side * v. rect(u0, u1, v0, v1) is a convex quad in that frame.
export function frameOf(origin, out, side) {
  const at = (u, v) => [origin[0] + out[0] * u + side[0] * v, origin[1] + out[1] * u + side[1] * v];
  return { origin, out, side, at, rect: (u0, u1, v0, v1) => [at(u0, v0), at(u0, v1), at(u1, v1), at(u1, v0)],
    uv: (x, z) => { const dx = x - origin[0], dz = z - origin[1]; return [dx * out[0] + dz * out[1], dx * side[0] + dz * side[1]]; } };
}
// Massage & Wellness wing (name may change): through the West court's far opening (automatic glass doors), a short
// vestibule (the old wing segment), then a long hall with 12 booths, 6 on each side wall. Booth kinds cycle
// massage / acupuncture / energy work. All booths start "available". Ids wellness-1..12 (mall_leads.spot).
export const WELLNESS = { circle: "contractors", label: "Massage & Wellness", len: 24, half: 8, perSide: 6, pitch: 3.4, boothW: 3.0, boothD: 2.6, door: 6.4, doorTop: 4.4,
  kinds: ["Massage", "Acupuncture", "Energy work"] };
export function wellnessGeom() {
  const C = CIRCLES.find((c) => c.key === WELLNESS.circle), g = circleGeom(C), w = g.wing, N = C.shops + 1 + (C.wing ? 1 : 0);
  const F = frameOf(g.center, g.out, g.side), uIn = C.ru * Math.cos(Math.PI / N), u0 = (C.ru + C.depth) * Math.cos(Math.PI / N), u1 = u0 + WELLNESS.len, hv = WELLNESS.half;
  const booths = [];
  for (let k = 0; k < 2 * WELLNESS.perSide; k++) { const sideK = k < WELLNESS.perSide ? -1 : 1, i = k % WELLNESS.perSide, u = u0 + 3.2 + i * WELLNESS.pitch;
    booths.push({ id: "wellness-" + (k + 1), n: k + 1, kind: WELLNESS.kinds[k % 3], sideK, u, v0: sideK * hv, v1: sideK * (hv - WELLNESS.boothD), vMid: sideK * (hv - WELLNESS.boothD / 2),
      front: F.at(u, sideK * (hv - WELLNESS.boothD - 1.0)), inward: [-g.side[0] * sideK, -g.side[1] * sideK] }); }
  return { C, g, w, F, uIn, u0, u1, hv, booths, hall: F.rect(u0, u1, -hv, hv), vest: [w.a, w.b, w.ob, w.oa],
    innerDoor: quadAround(F.at(uIn, 0), g.side, g.out, WELLNESS.door - 0.6, 1.8), outerDoor: quadAround(F.at(u0, 0), g.side, g.out, WELLNESS.door - 0.6, 1.8),
    front: F.at(uIn - 2.2, 0), hallFront: F.at(u0 + 1.6, 0) };
}
// Multiplex: lobby = the old theater room (u 0..12). Behind it a concourse (u 12..20) and three screening rooms
// (u 20..34), Screen 1-3 side by side. Restrooms off the concourse on the Arcade side (v -16..-22).
export const MULTIPLEX = { cu0: 12, cu1: 20, bu1: 34, v0: -16, v1: 8, lobbyOpen: 7, lobbyTop: 4.4, bayDoor: 3.2, bayTop: 2.8,
  screens: [{ n: 1, v0: -16, v1: -8 }, { n: 2, v0: -8, v1: 0 }, { n: 3, v0: 0, v1: 8 }], rows: [24.6, 26.6, 28.6] };
export const RESTROOM = { u0: 13, u1: 21, v0: -22, v1: -16, doorU: 14.4, doorW: 1.6 };
export function multiplexGeom() {
  const R0 = BIG_ROOMS.find((r) => r.key === "theater"), r = roomOff(R0), F = frameOf(r.mid, r.out, r.side), M = MULTIPLEX;
  const bays = M.screens.map((s) => ({ ...s, vc: (s.v0 + s.v1) / 2, poly: F.rect(M.cu1, M.bu1, s.v0, s.v1), door: quadAround(F.at(M.cu1, (s.v0 + s.v1) / 2), r.out, r.side, 1.6, M.bayDoor - 0.6) }));
  bays.forEach((b) => { b.door = quadAround(F.at(M.cu1, b.vc), r.side, r.out, M.bayDoor - 0.6, 1.8); });
  const RR = RESTROOM;
  return { R0, r, F, bays, lobby: r.poly, concourse: F.rect(M.cu0, M.cu1, M.v0, M.v1), lobbyDoor: quadAround(F.at(M.cu0, 0), r.side, r.out, M.lobbyOpen - 0.6, 1.8),
    restroom: F.rect(RR.u0, RR.u1, RR.v0, RR.v1), restroomDoor: quadAround(F.at(RR.doorU, RR.v1), r.out, r.side, RR.doorW - 0.4, 1.8) };
}
// The car hop-in stand (research: off to one side of the entrance inside the hub, clear of the fountain axis and the gallery).
export const CAR_STAND = { x: 13.0, z: 9.6, yaw: Math.PI * 0.5 };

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
    // the (now wide) way in: extended 1.5 m along its own walls at both ends so it overlaps the hub and the circle
    const c = g.corr, ext = (a, b, k) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); return [a[0] + (a[0] - b[0]) / L * k, a[1] + (a[1] - b[1]) / L * k]; };
    areas.push({ poly: [ext(c.hubL, c.entL, 1.5), ext(c.hubR, c.entR, 1.5), ext(c.entR, c.hubR, 1.5), ext(c.entL, c.hubL, 1.5)], m: M, name: g.C.key + "-path" });
    g.shops.forEach((s) => {
      areas.push({ poly: [s.a, s.b, s.ob, s.oa], m: M, name: s.id, shop: s.id });
      const al = [(s.b[0] - s.a[0]), (s.b[1] - s.a[1])], L = Math.hypot(...al); al[0] /= L; al[1] /= L;
      areas.push({ poly: quadAround(s.mid, al, s.inward, OPENING - 0.3, 1.6), m: 0, name: s.id + "-door", shop: s.id });
    });
  });
  [...BIG_ROOMS, ESCALATOR].forEach((R) => { const r = roomOff(R); areas.push({ poly: r.poly, m: M, name: R.key || "escalator" });
    areas.push({ poly: quadAround(r.mid, r.side, r.out, R.opening - 0.3, 1.6), m: 0, name: "door" }); });
  // the art gallery's grand doorway: a short way in behind the entrance wall. Walking into it opens the gallery.
  { const E = entranceFrame(), d = ENTRANCE.doors.find((x) => x.grand), p = [E.m[0] + E.al[0] * d.offset, E.m[1] + E.al[1] * d.offset], out = [-E.inward[0], -E.inward[1]];
    areas.push({ poly: quadAround([p[0] + out[0] * (d.grand.d / 2 - 0.2), p[1] + out[1] * (d.grand.d / 2 - 0.2)], E.al, out, d.grand.w - 0.6, d.grand.d + 0.4), m: 0, name: "gallery-door" }); }
  // Dec 1 2026: the Massage & Wellness wing, the Multiplex (concourse, Screen 1-3) and the restrooms
  { const W = wellnessGeom(); areas.push({ poly: W.vest, m: M, name: "wellness-vestibule" }, { poly: W.innerDoor, m: 0, name: "wellness-door" }, { poly: W.outerDoor, m: 0, name: "wellness-door2" }, { poly: W.hall, m: M, name: "wellness" }); }
  { const X = multiplexGeom(); areas.push({ poly: X.lobbyDoor, m: 0, name: "multiplex-door" }, { poly: X.concourse, m: M, name: "multiplex" }, { poly: X.restroomDoor, m: 0, name: "restroom-door" }, { poly: X.restroom, m: M, name: "restroom" });
    X.bays.forEach((b) => areas.push({ poly: b.door, m: 0, name: "screen-door-" + b.n }, { poly: b.poly, m: M, name: "screen-" + b.n })); }
  // walkable(p, shut): shut is a Set of shop ids whose rolling gate is down (you can't go in)
  return { areas, geoms, walkable: (p, shut) => areas.some((a) => !(shut && a.shop && shut.has(a.shop)) && inConvex(p, a.poly, a.m)), areaAt: (p) => { const a = areas.find((z) => inConvex(p, z.poly, z.m) && !/door|path/.test(z.name)); return a ? a.name : null; } };
}
export const SPAWN = { x: 0, z: 10.5, yaw: 0 }; // inside the entrance, past the train track, facing the fountain (t1165u: bigger hub)
