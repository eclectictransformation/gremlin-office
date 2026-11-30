// The Desks mall, 3D. Same straight-wall style as the employee office (see kit3d.js). LOCAL BUILD.
import { THREE, PAL, H, R, EYE, FLOOR, canvasTex, plate, makeKit } from "./kit3d.js";
import * as L from "./layout.js";

export function webglOK() { try { const c = document.createElement("canvas"); return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl"))); } catch { return false; } }
const yawTo = (dx, dz) => Math.atan2(-dx, -dz);
const ryFace = (nx, nz) => Math.atan2(nx, nz); // turns a group so its +z points along (nx, nz)

export function startMall(root, opts) {
  const { spots = [], shopLook = () => null, officeOpen = false, walkers = () => [], onActions = () => {}, onPlace = () => {}, onFloor = () => {}, onRide = () => {} } = opts;
  root.innerHTML = ""; root.classList.add("mall3d");
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: !!opts.demo });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  root.appendChild(renderer.domElement);
  const cam = new THREE.PerspectiveCamera(70, 1, 0.1, 7000); cam.rotation.order = "YXZ";

  // ================= downstairs: the mall =================
  const scene = new THREE.Scene(); scene.background = new THREE.Color("#dcd6c6"); scene.fog = new THREE.Fog("#dcd6c6", 18, 55);
  scene.add(new THREE.HemisphereLight("#fff6e6", "#7d8a6e", 1.25)); { const s = new THREE.DirectionalLight("#fff1d6", 1.1); s.position.set(6, 10, 4); scene.add(s); } scene.add(new THREE.AmbientLight("#ffffff", 0.25));
  const K = makeKit(scene), { box, plane, wallSeg, floorPoly, lightPanel, door } = K;
  const W = L.buildWalk(R), geoms = W.geoms;
  const actions = []; // {x,z,r,label,run,floor}
  const places = [];  // list + map: {key,label,group,x,z,yaw}
  const segLen = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

  // floors (office colours) + the gallery's sage rug in the middle of each circle
  floorPoly(L.hubPoly(), FLOOR.gallery);
  const rug = (x, z, r) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 48), K.mat(PAL.sage)); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.005, z); scene.add(m); };
  rug(0, 0, 3.2);
  K.ceiling(-80, 80, -90, 60);
  // hub walls
  const hp = L.hubPoly();
  for (let i = 0; i < 6; i++) {
    const a = hp[i], b = hp[(i + 1) % 6], Lh = segLen(a, b), ang = i * 60, gaps = [];
    const C = L.CIRCLES.find((c) => c.angle === ang);
    if (C) gaps.push({ c: Lh / 2, w: C.corridorW });
    if (ang === L.ARCADE.angle) gaps.push({ c: Lh / 2, w: L.ARCADE.opening });
    if (ang === L.ESCALATOR.angle) gaps.push({ c: Lh / 2, w: L.ESCALATOR.opening });
    wallSeg(a[0], a[1], b[0], b[1], gaps);
  }
  for (let x = -4; x <= 4; x += 4) for (let z = -4; z <= 4; z += 4) lightPanel(x, z, 1.4, 0.7);
  // entrance face: three doors (Back to the Desks, Gremlin World, Employee office)
  {
    const f = L.hubFace(L.ENTRANCE.angle), m = lerp(f[0], f[1], 0.5), al = [(f[1][0] - f[0][0]) / segLen(...f), (f[1][1] - f[0][1]) / segLen(...f)], inward = [-m[0] / Math.hypot(...m), -m[1] / Math.hypot(...m)];
    L.ENTRANCE.doors.forEach((d) => {
      const p = [m[0] + al[0] * d.offset, m[1] + al[1] * d.offset];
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

  // the three circles
  const shopMeshes = new Map();
  geoms.forEach((g) => {
    const C = g.C, c = g.corr;
    floorPoly(g.inner, FLOOR.gallery); rug(g.center[0], g.center[1], 3.2);
    floorPoly([c.hubL, c.hubR, c.entR, c.entL], FLOOR.hall);
    wallSeg(c.hubL[0], c.hubL[1], c.entL[0], c.entL[1]); wallSeg(c.hubR[0], c.hubR[1], c.entR[0], c.entR[1]);
    // circle name over its way in (Bryan's words: Contractors / Retail / Food)
    { const e = lerp(c.entL, c.entR, 0.5), n = [g.center[0] - e[0], g.center[1] - e[1]], nl = Math.hypot(...n);
      const gg = new THREE.Group(); gg.position.set(e[0] - n[0] / nl * 0.02, 0, e[1] - n[1] / nl * 0.02); gg.rotation.y = ryFace(-n[0] / nl, -n[1] / nl); scene.add(gg);
      plane(plate(C.label, null), 1.8, 0.56, 0, 2.6, 0, 0, gg); }
    for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; lightPanel(g.center[0] + Math.cos(a) * 6.5, g.center[1] + Math.sin(a) * 6.5, 1.4, 0.7, -a); } lightPanel(g.center[0], g.center[1], 1.4, 0.7);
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
      shopMeshes.set(s.id, { banner, wall: wg, wallLen: segLen(s.oa, s.ob) });
      const lab = (window.DesksMall && window.DesksMall.spotLabel) ? window.DesksMall.spotLabel(s) : C.label + " spot " + s.n;
      places.push({ key: s.id, label: lab, group: C.label, x: s.front[0], z: s.front[1], yaw: yawTo(-s.inward[0], -s.inward[1]), spot: s });
      actions.push({ x: s.mid[0], z: s.mid[1], r: 3, floor: "mall", label: lab, info: true, spotId: s.id });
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
  // Arcade: doors to the games that already exist. No cabinets or new games.
  { const r = sideRoom(L.ARCADE, "arcade", "Arcade");
    const spots3 = [[L.ARCADE.d - 0.07, -2.6, [-1, 0]], [L.ARCADE.d - 0.07, 0, [-1, 0]], [L.ARCADE.d - 0.07, 2.6, [-1, 0]]];
    L.ARCADE_LINKS.forEach((lk, i) => {
      const [u, v] = spots3[i], p = r.at(u, v), n = [-r.out[0], -r.out[1]];
      door(p[0], p[1], ryFace(...n), false, lk.label, null);
      const at = r.at(u - 1.6, v);
      actions.push({ x: at[0], z: at[1], r: 1.3, floor: "mall", label: "Open " + lk.label, run: () => { location.href = lk.href; } });
    });
    const at = r.at(2.2, 0); places.push({ key: "arcade", label: "Arcade", group: "Mall", x: at[0], z: at[1], yaw: yawTo(r.out[0], r.out[1]) });
  }
  // Escalator up (Bryan t1047u): solid (you can't walk through the steps or the sides), and walking onto the
  // bottom carries you up the actual steps. The steps and rails pulse gently, with a "radio upstairs" sign by them.
  const esc = sideRoom(L.ESCALATOR, "escalator", "Escalator");
  const ESC = { u0: 2.2, u1: L.ESCALATOR.d - 0.3, rise: H - 0.35, half: 1.75, steps: 14 };
  const escUV = (x, z) => { const dx = x - esc.mid[0], dz = z - esc.mid[1]; return [dx * esc.out[0] + dz * esc.out[1], dx * esc.side[0] + dz * esc.side[1]]; };
  const escFeet = (u) => Math.max(0, Math.min(1, (u - ESC.u0) / (ESC.u1 - ESC.u0))) * ESC.rise + (u >= ESC.u0 - 0.01 ? 0.16 : 0);
  const escSolid = (x, z) => { const [u, v] = escUV(x, z); return u > ESC.u0 - 0.3 && Math.abs(v) < ESC.half; };
  const escGlow = [];
  { const r = esc, steps = ESC.steps, u0 = ESC.u0, u1 = ESC.u1;
    const stepM = ["#3a3d38", "#2b2f2a"].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, metalness: 0, emissive: "#f3d98b", emissiveIntensity: 0 }));
    const railM = new THREE.MeshStandardMaterial({ color: PAL.forest, roughness: 0.85, metalness: 0, emissive: "#f3d98b", emissiveIntensity: 0 });
    escGlow.push(...stepM, railM);
    for (let i = 0; i < steps; i++) { const t = i / steps, u = u0 + (u1 - u0) * t, p = r.at(u, 0), y = ESC.rise * t;
      const st = box(p[0], y + 0.08, p[1], 1.6, 0.16, (u1 - u0) / steps + 0.02, stepM[i % 2]); st.rotation.y = -Math.atan2(r.out[1], r.out[0]) + Math.PI / 2; }
    [-0.95, 0.95].forEach((v) => { const a = r.at(u0, v), b = r.at(u1, v), m = lerp(a, b, 0.5), len = segLen(a, b), rise = ESC.rise;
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

  // ================= upstairs: white disc under a blue sky =================
  const up = new THREE.Scene(); up.add(new THREE.HemisphereLight("#ffffff", "#c9d6e6", 1.3)); up.add(new THREE.AmbientLight("#ffffff", 0.35));
  const KU = makeKit(up);
  const DISC = 2400; // walking pace ~3 m/s: about 13 minutes from the exit to the edge in any direction
  { const d = new THREE.Mesh(new THREE.CircleGeometry(DISC, 160), new THREE.MeshBasicMaterial({ color: "#ffffff", toneMapped: false })); d.rotation.x = -Math.PI / 2; up.add(d); }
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

  // ================= people and NPC walkers (GH sprites + station space worms) =================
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
  function routeTo(g) { const s = g.shops[Math.floor(Math.random() * g.shops.length)], c = g.corr;
    return [[0, 0], lerp(c.hubL, c.hubR, 0.5), lerp(c.entL, c.entR, 0.5), g.center, s.front, g.center, lerp(c.entL, c.entR, 0.5), lerp(c.hubL, c.hubR, 0.5)]; }
  function wanderer(key, sprite, name) { const g = geoms[Math.floor(Math.random() * geoms.length)]; const route = routeTo(g); return { key, sprite, name, x: route[0][0] + rnd(-2, 2), z: route[0][1] + rnd(-2, 2), route, i: 1, wait: rnd(0, 3) }; }
  // NPC walkers start spread out: each in its own circle, part-way along its route (not piled at the hub spawn)
  function spreadWanderer(key, sprite, gi, leg) { const g = geoms[gi % geoms.length]; const route = routeTo(g); const i = leg, f = rnd(0.2, 0.8);
    const a = route[i - 1], b = route[i]; return { key, sprite, name: null, x: a[0] + (b[0] - a[0]) * f, z: a[1] + (b[1] - a[1]) * f, route, i, wait: rnd(0, 2) }; }
  // Unlabeled NPC walkers (Bryan t1035u-t1036u). They only walk: no names, no click, no story. NOT people: never in the online count.
  // 3 existing GH fighter avatars + 3 friendly space worms copied from the space station game (2 purple worm, 1 orange spitworm).
  const ids = GH ? GH.FIGHTERS.map((f) => f.id) : [];
  const SW = window.SpaceWorms;
  const npcs = [
    ...(ids.length ? [0, 1, 2].map((i) => spreadWanderer("avatar-" + i, ids[(i + 1) % ids.length], i, 3)) : []),
    ...(SW ? ["worm", "worm", "spitworm"].map((id, i) => spreadWanderer("worm-" + i, id, i + 1, 5)) : []),
  ];
  const exampleMovers = new Map();
  function stepMover(m, dt) {
    if (m.wait > 0) { m.wait -= dt; m.moving = false; return; }
    const tgt = m.route[m.i], dx = tgt[0] - m.x, dz = tgt[1] - m.z, d = Math.hypot(dx, dz), sp = 1.3 * dt;
    if (d < sp) { m.x = tgt[0]; m.z = tgt[1]; m.i++; if (m.i >= m.route.length) { const g = geoms[Math.floor(Math.random() * geoms.length)]; m.route = routeTo(g); m.i = 1; m.wait = rnd(1, 4); } else if (m.i === 5) m.wait = rnd(2, 6); }
    else { m.x += dx / d * sp; m.z += dz / d * sp; } m.moving = d >= sp;
  }

  // ================= you =================
  let floor = "mall", yaw = L.SPAWN.yaw, pitch = 0, pos = new THREE.Vector3(L.SPAWN.x, EYE, L.SPAWN.z), lying = false, ride = null, avatar = opts.avatar || (ids[0] || null);
  let downPos = null, feetY = 0, camMode = "first";
  const WALK = 2.4; // full pull of the stick / a held key. The office walks at 2.6; the mall was 3.1 (Bryan t1044u: too fast)
  const keys = new Set(), padMove = { f: 0, s: 0, t: 0 }, vel = { f: 0, s: 0 };
  function walkable(x, z) { return floor === "up" ? Math.hypot(x, z) < DISC - 2 && !(Math.abs(x) < 1.3 && z < -0.3 && z > -2.2) : W.walkable([x, z]) && !escSolid(x, z); }
  addEventListener("keydown", (e) => { if (/input|textarea|select/i.test(document.activeElement?.tagName || "")) return; keys.add(e.key.toLowerCase()); if (e.key === "Enter" || e.key === "e") doAction(); });
  addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
  let drag = null; const cv = renderer.domElement;
  cv.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, y: e.clientY }; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener("pointermove", (e) => { if (!drag) return; yaw -= (e.clientX - drag.x) * 0.005; pitch = Math.max(-1.2, Math.min(lying ? 1.5 : 1.2, pitch - (e.clientY - drag.y) * 0.004)); drag = { x: e.clientX, y: e.clientY }; });
  cv.addEventListener("pointerup", () => { drag = null; }); cv.addEventListener("pointercancel", () => { drag = null; });

  let nearList = [];
  function doAction() { const a = nearList.find((x) => x.run && !x.disabled); if (a) a.run(); }
  // Escalator rides: you move along the real steps (no fade). Each ride is a list of legs {d: seconds, a: [x,z,feet], b: [x,z,feet], floor, yaw, pitch}.
  const smooth = (k) => k * k * (3 - 2 * k);
  const SWAP_U = ESC.u0 + ((1.25 - 0.16) / ESC.rise) * (ESC.u1 - ESC.u0); // under the mall ceiling: here the stairs hand over to upstairs
  function setRide(r) { const was = !!ride; ride = r; if (!!ride !== was) onRide(!!ride); }
  function goUp() {
    if (ride || floor !== "mall") return; downPos = { x: pos.x, z: pos.z, yaw };
    const r = esc, yawOut = yawTo(r.out[0], r.out[1]), A = r.at(ESC.u0 - 0.15, 0), B = r.at(SWAP_U, 0);
    setRide({ t: 0, i: 0, legs: [
      { d: 0.45, a: [pos.x, pos.z, 0], b: [A[0], A[1], 0], floor: "mall", yaw: yawOut, pitch: 0.12 },
      { d: 2.4, a: [A[0], A[1], 0], b: [B[0], B[1], escFeet(SWAP_U)], floor: "mall", yaw: yawOut, pitch: 0.22 },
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
      { d: 2.4, a: [B[0], B[1], escFeet(SWAP_U)], b: [A[0], A[1], 0], floor: "mall", yaw: yawIn, pitch: -0.45 },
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
    const p = places.find((q) => q.key === key); if (!p) return false; setRide(null); feetY = 0;
    if (floor !== "mall") { floor = "mall"; lying = false; onFloor(floor); }
    pos.set(p.x, EYE, p.z); yaw = p.yaw; pitch = 0; return true;
  }
  function lieDown(on) { if (floor !== "up" || ride) return lying; lying = !!on; if (lying) { pitch = 1.35; } else { pitch = 0.05; } return lying; }

  // banners + shop pictures, refreshed when the page has shop data
  const loader = new THREE.TextureLoader();
  function applyShops() {
    spots.forEach((sp) => {
      const m = shopMeshes.get(sp.id); if (!m) return; const look = sp.owner ? shopLook(sp) : null;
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
    const dt = Math.min(0.05, (now - last) / 1000); last = now; frame++;
    if (ride) rideStep(dt);
    let wantF = 0, wantS = 0;
    if (!lying && !ride) {
      let f = padMove.f, s = padMove.s, t = padMove.t;
      if (keys.has("w") || keys.has("arrowup")) f += 1; if (keys.has("s") || keys.has("arrowdown")) f -= 1;
      if (keys.has("a")) s -= 1; if (keys.has("d")) s += 1; if (keys.has("arrowleft") || keys.has("q")) t += 1; if (keys.has("arrowright")) t -= 1;
      yaw += t * dt * 1.8;
      const l = Math.hypot(f, s); if (l > 1) { f /= l; s /= l; } wantF = f; wantS = s;
    }
    // ease into and out of walking so a push never jerks you off (resistance, Bryan t1044u)
    const ea = Math.min(1, dt * ((Math.abs(wantF) + Math.abs(wantS)) > 0.01 ? 5 : 9)); vel.f += (wantF - vel.f) * ea; vel.s += (wantS - vel.s) * ea;
    if (ride || lying) { vel.f = 0; vel.s = 0; }
    if (Math.abs(vel.f) + Math.abs(vel.s) > 0.002) { const sp = WALK * dt, fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
      const mx = (fx * vel.f + rx * vel.s), mz = (fz * vel.f + rz * vel.s);
      const nx = pos.x + mx * sp, nz = pos.z + mz * sp;
      if (walkable(nx, nz)) { pos.x = nx; pos.z = nz; } else if (walkable(nx, pos.z)) pos.x = nx; else if (walkable(pos.x, nz)) pos.z = nz;
      // walking onto the bottom of the escalator carries you up; onto the top (upstairs) carries you down
      if (!ride && (Math.abs(wantF) + Math.abs(wantS)) > 0.05) {
        if (floor === "mall") { const [u, v] = escUV(pos.x, pos.z), du = mx * esc.out[0] + mz * esc.out[1]; if (u > ESC.u0 - 0.75 && Math.abs(v) < 0.85 && du > 0.05) goUp(); }
        else if (Math.abs(pos.x) < UPTOP.x && pos.z > UPTOP.z0 && pos.z < UPTOP.z1 && mz < -0.05) goDown();
      }
    }
    const eye = lying ? 0.28 : EYE; if (ride) pos.y = feetY + EYE; else pos.y += (eye - pos.y) * Math.min(1, dt * 6);
    const third = camMode === "third" && !lying;
    if (third) { // office solo third person: 3.6 back, 1.7 up, looking at your feet + 0.9. Drag still turns / tilts it.
      const tx = pos.x, tz = pos.z, ty = feetY + 0.9, d0 = Math.hypot(3.6, 0.8), ph = Math.max(-0.35, Math.min(1.1, Math.atan2(0.8, 3.6) - pitch * 0.8));
      let d = d0; const hx = Math.sin(yaw) * Math.cos(ph), hz = Math.cos(yaw) * Math.cos(ph);
      if (floor === "mall") while (d > 0.8 && !W.walkable([tx + hx * d, tz + hz * d])) d -= 0.2; // don't put the camera behind a wall
      let cy = ty + Math.sin(ph) * d; if (floor === "mall") cy = Math.min(cy, H - 0.15); cy = Math.max(cy, floor === "up" ? 0.3 : 0.25);
      if (floor === "up" && Math.abs(tx + hx * d) < 1.4 && tz + hz * d < -0.2 && tz + hz * d > -2.3) cy = Math.max(cy, 1.45); // stay above the escalator top box
      cam.position.set(tx + hx * d, cy, tz + hz * d); cam.up.set(0, 1, 0); cam.lookAt(tx, ty, tz); cam.updateMatrixWorld();
    } else { cam.position.copy(pos); if (floor === "mall") cam.position.y = Math.min(cam.position.y, H - 0.1); cam.rotation.set(pitch, yaw, 0); cam.updateMatrixWorld(); }
    right.set(1, 0, 0).applyQuaternion(cam.quaternion);
    { const k = 0.5 + 0.5 * Math.sin(now / 1000 * Math.PI * 1.6); escGlow.forEach((m, i) => { m.emissiveIntensity = i === escGlow.length - 1 ? 0.1 + 0.35 * k : 0.02 + 0.16 * k; }); }
    if (floor === "up") { skyU.uRot.value = now / 1000 * 0.004; sky.position.copy(pos); }
    // walkers
    const cur = floor === "up" ? up : scene, seen = new Set();
    const draw = (key, w, moving, vx, vz) => {
      const R = SW && SW.IDS.indexOf(w.sprite) >= 0 ? SW : GH; // worm / spitworm draw through the station game's code
      if (!R || !w.sprite) return; const s = spriteFor(key, cur); seen.add(key);
      s.obj.position.set(w.x, 0, w.z); s.e.st = moving ? "walk" : "idle"; s.e.anim += dt * 60;
      if (moving) { const d = vx * right.x + vz * right.z; if (Math.abs(d) > 0.001) s.face = d > 0 ? 1 : -1; }
      if (frame - s.lastDraw >= 4) { const g = s.c.getContext("2d"); g.clearRect(0, 0, CW, CH); R.render(g, w.sprite, s.e, CW / 2, OY, s.face); s.tex.needsUpdate = true; s.lastDraw = frame; }
      setLabel(s, w.name || null);
    };
    if (third && avatar) { const s = spriteFor("me", cur); draw("me", { x: pos.x, z: pos.z, sprite: avatar, name: null }, Math.abs(vel.f) + Math.abs(vel.s) > 0.05, (Math.cos(yaw) * vel.s) * dt, (-Math.sin(yaw) * vel.s) * dt); s.obj.position.y = feetY; }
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
      nearList = actions.filter((a) => a.floor === floor && Math.hypot(a.x - pos.x, a.z - pos.z) < a.r).sort((a, b) => Math.hypot(a.x - pos.x, a.z - pos.z) - Math.hypot(b.x - pos.x, b.z - pos.z));
      const nk = nearList.map((a) => a.label).join("|"); if (nk !== lastNearKey) { lastNearKey = nk; onActions(nearList); }
      onPlace(floor === "up" ? { floor, exitDist: Math.hypot(pos.x, pos.z) } : { floor, area: W.areaAt([pos.x, pos.z]) });
    }
    renderer.render(cur, cam);
    raf = requestAnimationFrame(tick);
  }
  let raf = requestAnimationFrame(tick);
  return {
    places, teleport, lieDown, doAction, goUp, goDown, padMove,
    get floor() { return floor; }, get lying() { return lying; }, get riding() { return !!ride; },
    get cam() { return camMode; }, setCam: (m) => { camMode = m === "third" ? "third" : "first"; },
    state: () => ({ x: pos.x, z: pos.z, yaw, floor, sprite: avatar }),
    setAvatar: (id) => { avatar = id; }, refreshShops: (sp) => { if (sp) { spots.length = 0; sp.forEach((x) => spots.push(x)); } applyShops(); },
    geoms, walk: W,
    npcs: () => npcs.map((n) => ({ key: n.key, sprite: n.sprite, name: n.name, x: +n.x.toFixed(2), z: +n.z.toFixed(2) })), // local preview / screenshots only
    debugSet: (o) => { if (o.x != null) pos.x = o.x; if (o.z != null) pos.z = o.z; if (o.yaw != null) yaw = o.yaw; if (o.pitch != null) pitch = o.pitch; if (o.floor) { floor = o.floor; onFloor(floor); } },
    destroy: () => { cancelAnimationFrame(raf); renderer.dispose(); },
  };
}
