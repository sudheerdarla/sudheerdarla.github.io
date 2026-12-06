"use strict";
/* ---------- State ---------- */
const S = {
  mode:"start", t:0, lives:3, score:0, speed:0, level:0,
  lane:1, px:0, py:0, dist:0, nextRow:0, items:[], particles:[], floats:[],
  route:0, hurt:0, shake:0, meter:0, collected:{}, hits:{}, cleared:0, markets:0, lastLevelAt:0,
  held:false, kb:false, everHeld:false, keys:{}, missTap:0, buff:0, tug:0, lostTo:"", trail:[], drops:[], form:0, lev:1, levT:0, light:false, levs:[]
};
const BASE_SPEED = 250, STEP = 0.12, MAX_LEVEL = 10, ROUTE_TIME = 5;
let best = 0;
try { best = +localStorage.getItem("bl-liquidrun-best") || 0; } catch (e) {}

function reset() {
  Object.assign(S, {
    mode:"play", t:0, lives:3, score:0, speed:BASE_SPEED, level:0,
    lane:1, px:laneX(1), py:playerY, dist:0, nextRow:220, items:[], particles:[], floats:[],
    route:0, hurt:0, shake:0, meter:0, collected:{}, hits:{}, cleared:0, markets:0, lastLevelAt:0,
    held:false, kb:false, everHeld:false, keys:{}, missTap:0, buff:0, tug:0, lostTo:"", trail:[], drops:[], form:0, lev:1, levT:0, light:false, levs:[]
  });
  setLight(false);
  toastsEl.innerHTML = ""; routeToast = null;
  const tr = $("hudTrend"); tr.classList.remove("up", "dn", "pop"); tr.parentNode.classList.remove("up", "dn");
  updateHud(true);
}
