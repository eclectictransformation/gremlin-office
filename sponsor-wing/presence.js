// Mall presence. LOCAL BUILD.
// Local preview: tabs in this same browser see each other (BroadcastChannel), plus optional EXAMPLE walkers
// (?examples=1) that are clearly labelled example data. Nothing leaves this computer.
// Live presence is NOT on. It needs the Desks database / Realtime setup in db-not-applied/ (not applied),
// and LIVE_PRESENCE below stays false until Bryan yeses it.
// What others see: a logged-in person's NAME only. A guest walks with no name. Nothing else is sent.
export const LIVE_PRESENCE = false;
const CH = "desks-mall-local-presence-v1", TTL = 3500;

export function startPresence({ me, examples, onChange }) {
  const id = "w-" + Math.random().toString(36).slice(2, 10);
  const peers = new Map(); let self = null, bc = null;
  try { bc = new BroadcastChannel(CH); } catch (e) { bc = null; }
  const nameOf = () => (me && me.role !== "guest" && me.display_name) ? String(me.display_name).slice(0, 40) : null; // name only, nothing else
  if (bc) bc.onmessage = (ev) => { const m = ev.data || {}; if (!m.id || m.id === id) return;
    if (m.bye) peers.delete(m.id); else peers.set(m.id, { id: m.id, name: typeof m.name === "string" ? m.name.slice(0, 40) : null, sprite: m.sprite, x: +m.x || 0, z: +m.z || 0, floor: m.floor === "up" ? "up" : "mall", real: true, seen: Date.now() });
    onChange && onChange(); };
  const ex = [];
  if (examples) {
    // EXAMPLE DATA ONLY. Not real people. Shown so Bryan can see how a name-only walker looks.
    [["Example person 1 (example data)", "human"], ["Example person 2 (example data)", "andro"], [null, "arctu"]].forEach(([name, sprite], i) =>
      ex.push({ id: "ex-" + i, name, sprite, x: 0, z: 0, floor: "mall", real: true, example: true, path: i }));
  }
  function update(state) { self = state; if (bc) bc.postMessage({ id, name: nameOf(), sprite: state.sprite, x: state.x, z: state.z, floor: state.floor }); }
  const iv = setInterval(() => { const now = Date.now(); for (const [k, p] of peers) if (now - p.seen > TTL) { peers.delete(k); onChange && onChange(); } if (self) update(self); }, 400);
  addEventListener("pagehide", () => { if (bc) bc.postMessage({ id, bye: true }); });
  return {
    id, update,
    walkers: () => [...peers.values(), ...ex],
    realCount: () => 1 + peers.size, // you + other open tabs (real local visitors). Example walkers are example data and are NOT counted.
    stop: () => { clearInterval(iv); if (bc) { bc.postMessage({ id, bye: true }); bc.close(); } },
  };
}

// ---- users-online count (Bryan t1014u-t1016u, changed t1022u) ----
// Bryan (admin) always sees the true count. Everyone else sees real people + fill-ins (no names, nothing drawn).
// Fill-ins only make the public number drift between 1 and 2. It never goes to 3, 4 or 5 because of fill-ins:
// every time a real person comes on, a fill-in goes off, so real + fill-ins stays at the 1-2 target.
// Real people are NEVER hidden: with 3 or more real people on, the public number is the real count
// (fill-ins are 0), so it can be 3+ only when 3+ real people are actually there.
export const FILL_MAX = 2;
export function makeOnlineCounter(rand = Math.random) {
  let target = rand() < 0.5 ? 1 : 2, nextAt = 0;
  const count = function (real, now = Date.now()) {
    if (now >= nextAt) { target = rand() < 0.5 ? 1 : 2; nextAt = now + 25000 + rand() * 50000; }
    const fills = Math.max(0, Math.min(target, FILL_MAX) - real);
    return { real, fills, shown: real + fills };
  };
  count.holdTarget = (n) => { target = n === 2 ? 2 : 1; nextAt = Infinity; }; // local screenshots only: pin the 1-2 drift
  return count;
}
