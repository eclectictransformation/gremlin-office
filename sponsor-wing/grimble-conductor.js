// Conductor Grimble (Moth final, Dec 1 2026). LOCAL BUILD. PNG sprite sheet, same render API as
// space-worms.js so mall3d.js can draw him as one of the unlabeled NPC walkers.
// Sheet: assets/world/props/grimble-conductor-sprite-sheet.png (768x224, 96x112 cells).
// Row 0: front-idle-0, front-idle-1 (train), side-idle-0, side-idle-1. Row 1: walk-0..7 facing right
// (flip for left). Feet at (48, 108). Transparent PNG — no background cutout, no crop.
// We use the approved PNG sheet (not the code-drawn grimble-conductor-sprite.js) so the train
// and the wanderer match the frames Bryan approved.
window.GrimbleConductor = (function () {
  "use strict";
  const CW = 96, CH = 112, OX = 48, OY = 108;
  const SRC = "../assets/world/props/grimble-conductor-sprite-sheet.png";
  const sheet = new Image();
  let ready = false;
  sheet.onload = () => { ready = true; };
  sheet.src = SRC;

  function blit(ctx, col, row, sx, sy, face) {
    if (!ready) return;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(sx, sy);
    // The sheet faces left (snout on the left of each cell). face=1 means "right on screen", so flip.
    ctx.scale(face > 0 ? -1 : 1, 1);
    ctx.drawImage(sheet, col * CW, row * CH, CW, CH, -OX, -OY, CW, CH);
    ctx.restore();
  }
  // walk: ~10 fps (anim ticks at 60/s). idle: swap the two frames about twice a second.
  function walkFrame(e) { return Math.floor(((e && e.anim) || 0) / 6) % 8; }
  function idleFrame(e) { return Math.floor(((e && e.anim) || 0) / 24) % 2; }

  function render(ctx, id, e, sx, sy, face) {
    if (id !== "grimble") return;
    if (e && e.st === "walk") blit(ctx, walkFrame(e), 1, sx, sy, face || 1);
    else blit(ctx, 2 + idleFrame(e), 0, sx, sy, face || 1);
  }
  function renderFront(ctx, e, sx, sy) {
    blit(ctx, idleFrame(e), 0, sx, sy, 1);
  }
  return {
    IDS: ["grimble"],
    get ready() { return ready; },
    render, renderFront,
    CW, CH, OY, SRC, sheet,
  };
})();
