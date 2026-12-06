"use strict";
/* ---------- Input ---------- */
const clampX = x => Math.max(trackX + 34, Math.min(trackX + trackW - 34, x));
const clampY = y => Math.max(hud.offsetHeight + 60, Math.min(H - 44, y));
const KEYMAP = { ArrowLeft:"left", a:"left", A:"left", ArrowRight:"right", d:"right", D:"right",
                 ArrowUp:"up", w:"up", W:"up", ArrowDown:"down", s:"down", S:"down" };
addEventListener("keydown", e => {
  const k = e.key;
  if (k === "m" || k === "M") { toggleSound(); return; }
  if (S.mode === "play") {
    if (KEYMAP[k]) { S.keys[KEYMAP[k]] = true; S.kb = true; e.preventDefault(); }
    else if (k === "p" || k === "P" || k === "Escape") pause();
  } else if (S.mode === "pause" && (k === "p" || k === "P")) resume();
  else if (k === "Escape") { if (EMBED) closeGame(); else if (S.mode === "pause") resume(); }
});
addEventListener("keyup", e => { if (KEYMAP[e.key]) S.keys[KEYMAP[e.key]] = false; });
/* Hold the mark: put a finger on it and it moves with the finger anywhere on the surface */
const GRAB_R = 80;
let drag = null;
cv.addEventListener("pointerdown", e => {
  if (S.mode !== "play") return;
  e.preventDefault();
  if (Math.hypot(e.clientX - S.px, e.clientY - S.py) > GRAB_R) { S.missTap = 0.6; return; } // must touch the mark
  try { cv.setPointerCapture(e.pointerId); } catch (_) {}
  drag = { id:e.pointerId, ox:S.px - e.clientX, oy:S.py - e.clientY };
  SFX.unlock(); SFX.grab();
  S.held = true; S.kb = false; S.keys = {}; S.everHeld = true;
  last = performance.now();
});
cv.addEventListener("pointermove", e => {
  if (!drag || e.pointerId !== drag.id || S.mode !== "play") return;
  S.px = clampX(e.clientX + drag.ox);
  S.py = clampY(e.clientY + drag.oy);
});
function release(e) {
  if (!drag || (e && e.pointerId !== drag.id)) return;
  drag = null; S.held = false;
  if (S.mode === "play") SFX.release();
}
cv.addEventListener("pointerup", release);
cv.addEventListener("pointercancel", release);
cv.addEventListener("lostpointercapture", release);
document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
addEventListener("blur", () => pause());
