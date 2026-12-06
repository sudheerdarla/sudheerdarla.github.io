"use strict";
/* ---------- Loop ---------- */
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (S.mode === "play" && (S.held || S.kb)) update(dt);
  SFX.music.run(S.mode === "play");
  themeStep(dt);
  draw(now);
  requestAnimationFrame(frame);
}
S.px = laneX(1);
requestAnimationFrame(frame);
