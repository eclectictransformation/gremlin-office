// Restroom signs (Not Everything Matters mall, Dec 1 2026, Bryan t1210u/t1211u: "silly signs that people can download
// for their own bathrooms"). Jokes written by Pip, original, clean. Drawn in code (no art files); the same drawing makes
// the sign on the wall and the PNG people download.
export const SIGNS = [
  { key: "wash", head: "PLEASE WASH YOUR HANDS", body: "Like you just chopped jalape\u00f1os and need to take out your contacts.", icon: "drops" },
  { key: "mirror", head: "MIRROR NOTICE", body: "This mirror is set to Flattering. You look great. Carry on.", icon: "sparkle" },
  { key: "dryer", head: "HAND DRYER", body: "Powered by hope and a little bit of patience.", icon: "wind" },
  { key: "house", head: "HOUSE RULE", body: "Please leave this room the way you wish you'd found it.", icon: "heart" },
  { key: "ghost", head: "FRIENDLY GHOST", body: "This restroom is haunted by a very polite ghost. Please say thank you on your way out.", icon: "ghost" },
  { key: "idea", head: "LOST AND FOUND", body: "Lost: one brilliant idea. I had it in here five minutes ago. If found, please return it to its owner.", icon: "bulb" },
  { key: "running", head: "NO RUNNING", body: "No running, no diving, and no singing louder than the hand dryer.", icon: "note" },
];
const COL = { bg: "#F1EDE2", ink: "#1A1A18", band: "#3A4A33", gold: "#f3d98b", accent: "#B8775A" };
function wrap(c, text, maxW) { const words = text.split(" "), lines = []; let cur = ""; words.forEach((w) => { const t = cur ? cur + " " + w : w; if (c.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }); if (cur) lines.push(cur); return lines; }
function icon(c, kind, x, y, s) {
  c.save(); c.translate(x, y); c.scale(s, s); c.lineWidth = 7; c.strokeStyle = COL.gold; c.fillStyle = COL.gold; c.lineCap = "round"; c.lineJoin = "round";
  const drop = (dx, dy, k) => { c.beginPath(); c.moveTo(dx, dy - 30 * k); c.bezierCurveTo(dx + 22 * k, dy - 2 * k, dx + 18 * k, dy + 20 * k, dx, dy + 20 * k); c.bezierCurveTo(dx - 18 * k, dy + 20 * k, dx - 22 * k, dy - 2 * k, dx, dy - 30 * k); c.fill(); };
  if (kind === "drops") { drop(-26, 4, 0.8); drop(10, -6, 1.1); drop(40, 14, 0.7); }
  else if (kind === "sparkle") { [[0, 0, 34], [-38, -22, 14], [36, 24, 16]].forEach(([a, b, r]) => { c.beginPath(); c.moveTo(a, b - r); c.quadraticCurveTo(a, b, a + r, b); c.quadraticCurveTo(a, b, a, b + r); c.quadraticCurveTo(a, b, a - r, b); c.quadraticCurveTo(a, b, a, b - r); c.fill(); }); }
  else if (kind === "wind") { [-22, 0, 22].forEach((yy, i) => { c.beginPath(); c.moveTo(-44, yy); c.lineTo(18 - i * 8, yy); c.arc(18 - i * 8, yy - 10, 10, Math.PI / 2, -Math.PI * 0.9, true); c.stroke(); }); }
  else if (kind === "heart") { c.beginPath(); c.moveTo(0, 30); c.bezierCurveTo(-50, -4, -26, -42, 0, -16); c.bezierCurveTo(26, -42, 50, -4, 0, 30); c.fill(); }
  else if (kind === "ghost") { c.beginPath(); c.moveTo(-30, 34); c.lineTo(-30, -6); c.arc(0, -6, 30, Math.PI, 0); c.lineTo(30, 34); for (let i = 0; i < 3; i++) c.quadraticCurveTo(30 - i * 20 - 5, 22, 30 - i * 20 - 10, 34), c.quadraticCurveTo(30 - i * 20 - 15, 22, 30 - i * 20 - 20, 34); c.fill();
    c.fillStyle = COL.band; c.beginPath(); c.arc(-11, -6, 5, 0, 7); c.arc(11, -6, 5, 0, 7); c.fill(); c.beginPath(); c.arc(0, 9, 7, 0, Math.PI); c.fill(); }
  else if (kind === "bulb") { c.beginPath(); c.arc(0, -10, 26, Math.PI * 0.8, Math.PI * 0.2); c.lineTo(10, 24); c.lineTo(-10, 24); c.closePath(); c.fill(); c.fillRect(-11, 28, 22, 6); c.fillRect(-8, 37, 16, 5);
    [[-46, -10, -36, -10], [36, -10, 46, -10], [-34, -44, -27, -37], [34, -44, 27, -37], [0, -56, 0, -46]].forEach(([a, b, d, e]) => { c.beginPath(); c.moveTo(a, b); c.lineTo(d, e); c.stroke(); }); }
  else if (kind === "note") { c.beginPath(); c.ellipse(-18, 26, 13, 10, -0.4, 0, 7); c.fill(); c.beginPath(); c.ellipse(26, 16, 13, 10, -0.4, 0, 7); c.fill(); c.fillRect(-7, -34, 6, 60); c.fillRect(37, -44, 6, 60); c.beginPath(); c.moveTo(-4, -34); c.lineTo(40, -44); c.lineTo(40, -30); c.lineTo(-4, -20); c.closePath(); c.fill(); }
  c.restore();
}
// Draws one sign on a 3:2 canvas context (w x h). Used for the wall (900 x 600) and the download (1800 x 1200).
export function drawSign(c, w, h, sign) {
  const k = w / 900;
  c.fillStyle = COL.bg; c.fillRect(0, 0, w, h);
  c.strokeStyle = COL.ink; c.lineWidth = 14 * k; c.strokeRect(14 * k, 14 * k, w - 28 * k, h - 28 * k);
  c.strokeStyle = COL.accent; c.lineWidth = 4 * k; c.strokeRect(34 * k, 34 * k, w - 68 * k, h - 68 * k);
  const bh = 150 * k; c.fillStyle = COL.band; c.fillRect(34 * k, 34 * k, w - 68 * k, bh);
  icon(c, sign.icon, 112 * k, 34 * k + bh / 2, 1.05 * k);
  c.fillStyle = COL.bg; c.textAlign = "left"; c.textBaseline = "middle";
  let fs = 66 * k; c.font = `bold ${fs}px Georgia, serif`; while (c.measureText(sign.head).width > w - 290 * k && fs > 30 * k) { fs -= 2 * k; c.font = `bold ${fs}px Georgia, serif`; }
  c.fillText(sign.head, 190 * k, 34 * k + bh / 2 + 4 * k);
  c.fillStyle = COL.ink; c.textAlign = "center";
  let bs = 58 * k, lines; do { c.font = `${bs}px Georgia, serif`; lines = wrap(c, sign.body, w - 160 * k); bs -= 2 * k; } while (lines.length * bs * 1.3 > h - bh - 170 * k && bs > 26 * k);
  const top = 34 * k + bh + (h - 34 * k - bh - 90 * k - lines.length * bs * 1.32) / 2 + bs * 0.66;
  lines.forEach((l, i) => c.fillText(l, w / 2, top + i * bs * 1.32));
  c.font = `italic ${26 * k}px system-ui, sans-serif`; c.fillStyle = COL.band; c.fillText("From the restroom at the Not Everything Matters mall", w / 2, h - 62 * k);
}
export function signPNG(sign, w = 1800, h = 1200) {
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h; drawSign(cv.getContext("2d"), w, h, sign);
  return new Promise((done) => cv.toBlob((b) => done(b), "image/png"));
}
export async function downloadSign(sign) {
  const b = await signPNG(sign); if (!b) return false; const a = document.createElement("a"), u = URL.createObjectURL(b);
  a.href = u; a.download = "nem-mall-restroom-sign-" + sign.key + ".png"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); return true;
}
