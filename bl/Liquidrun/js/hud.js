"use strict";
/* ---------- HUD ---------- */
const $ = id => document.getElementById(id);
const hud = $("hud"), hudScore = $("hudScore"), hudTime = $("hudTime"), hudLives = $("hudLives"),
      hudBuffFill = $("hudBuffFill"), hudMonFill = $("hudMonFill"), hudBuff = $("hudBuff");
const mmss = t => { t = Math.floor(t); return String(Math.floor(t / 60)).padStart(2, "0") + ":" + String(t % 60).padStart(2, "0"); };
function updateHud(force) {
  hudScore.textContent = rupees(S.score);
  const levEl = $("hudLev");
  if (S.lev > 1) {
    const txt = S.lev + "x";
    if (levEl.hidden || levEl.textContent !== txt) { levEl.textContent = txt; levEl.hidden = false; levEl.className = "lev x" + S.lev; }
    levEl.style.setProperty("--p", (S.levT / LEV_TIME).toFixed(3));
  } else if (!levEl.hidden) levEl.hidden = true;
  hudTime.textContent = mmss(S.t);
  const lit = S.buff > 0;
  hudBuff.classList.toggle("lit", lit);
  hudBuff.classList.toggle("near", !lit && S.tug <= -0.7);
  if (force) hudBuff.classList.remove("won");
  hudBuffFill.style.width = (lit ? (S.buff / ROUTE_TIME) * 100 : Math.max(0, S.tug) * 100) + "%";
  hudMonFill.style.width = (lit ? 0 : Math.max(0, -S.tug) * 100) + "%";
  hudBuff.setAttribute("aria-valuenow", Math.round(S.tug * 100));
  const lv = hudLives.children;
  for (let i = 0; i < 3; i++) lv[i].classList.toggle("off", i >= S.lives);
  hudLives.setAttribute("aria-label", S.lives + (S.lives === 1 ? " life" : " lives"));
}
