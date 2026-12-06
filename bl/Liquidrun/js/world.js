/* Spawning, effects, collisions and the per-frame update. */
"use strict";
/* ---------- Spawning ---------- */
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[(Math.random() * a.length) | 0];
let lastProblem = "";
function nextProblem() {
  let p; do { p = pick(PROBLEMS); } while (p.id === lastProblem);
  lastProblem = p.id; return p;
}
/* An uneven rock: 9 to 12 corners around an ellipse, each pushed in by a random amount,
   plus two or three crack lines. Points are in units of the half width / half height. */
function makeRock() {
  const n = 9 + ((Math.random() * 4) | 0), pts = [];
  const tilt = Math.random() * Math.PI * 2;
  for (let i = 0; i < n; i++) {
    const a = tilt + (i + (Math.random() - 0.5) * 0.55) * (Math.PI * 2 / n);
    const r = 0.8 + Math.random() * 0.2;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  const cracks = [];
  const k = 2 + ((Math.random() * 2) | 0);
  for (let c = 0; c < k; c++) {
    const [px, py] = pts[(Math.random() * n) | 0], f = 0.55 + Math.random() * 0.2, g = 0.15 + Math.random() * 0.15;
    cracks.push([px * 0.98, py * 0.98, px * f + (Math.random() - 0.5) * 0.12, py * f + (Math.random() - 0.5) * 0.12, px * g, py * g]);
  }
  return { pts, cracks };
}
const BLOCK_W = () => Math.min(laneW - 24, 112);
function freeX(halfW, taken, minGap) {
  const lo = trackX + halfW + 8, hi = trackX + trackW - halfW - 8;
  for (let k = 0; k < 24; k++) {
    const x = rnd(lo, hi);
    if (taken.every(o => Math.abs(o.x - x) >= o.half + halfW + minGap)) return x;
  }
  return null;
}
function spawnRow() {
  const y = -90;
  const hasPower = S.items.some(i => i.type === "power");
  const obstacleChance = Math.min(0.62 + S.level * 0.03, 0.85);
  const taken = [], bw = BLOCK_W();
  if (Math.random() < obstacleChance) {
    const n = Math.random() < Math.min(0.18 + S.level * 0.07, 0.6) ? 2 : 1;
    const row = [];
    for (let k = 0; k < n; k++) {
      const x = freeX(bw / 2, row, 10);
      if (x !== null) row.push({ x, half:bw / 2 });
    }
    // there must always be a gap wide enough for the mark (about 84px) to pass
    const widest = r => {
      const s = [...r].sort((a, b) => a.x - b.x); let edge = trackX, g = 0;
      for (const o of s) { g = Math.max(g, o.x - o.half - edge); edge = o.x + o.half; }
      return Math.max(g, trackX + trackW - edge);
    };
    while (row.length > 1 && widest(row) < 84) row.pop();
    for (const o of row) { taken.push(o); S.items.push({ type:"block", x:o.x, y, w:bw, p:nextProblem(), rock:makeRock() }); }
    if (Math.random() < 0.45) addPickup(taken, y, hasPower);
  } else {
    addPickup(taken, y, hasPower);
    if (Math.random() < 0.3) addPickup(taken, y, true);
  }
}
function addPickup(taken, y, noPower) {
  const x = freeX(30, taken, 24);
  if (x === null) return;
  taken.push({ x, half:30 });
  const r = Math.random();
  if (!noPower && S.route <= 0 && S.t > 8 && r < 0.07) { S.items.push({ type:"power", x, y }); return; }
  if (S.t > 3 && r < 0.12) { S.items.push({ type:"lev", x, y, lev:pickLev() }); return; }
  const q = Math.random(), sym = q < 0.5 ? pick(STOCKS) : q < 0.85 ? pick(CRYPTO) : pick(COMMODITIES);
  S.items.push({ type:"coin", x, y, sym, spin:Math.random() * 6 });
}

/* ---------- Effects ---------- */
function burst(x, y, color, n, spd) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = rnd(spd * 0.3, spd);
    S.particles.push({ x, y, vx:Math.cos(a)*v, vy:Math.sin(a)*v - 40, life:rnd(0.35, 0.7), max:0.7, size:rnd(2, 4.5), color });
  }
}
function floatText(x, y, text, color, sub) { S.floats.push({ x, y, text, color, sub, life:sub ? 1.1 : 0.9 }); }

const toastsEl = document.getElementById("toasts");
let routeToast = null;
function toast(text, kind, ms) {
  const el = document.createElement("div");
  el.className = "toast" + (kind ? " toast--" + kind : "");
  el.textContent = text;
  toastsEl.appendChild(el);
  while (toastsEl.children.length > 3) toastsEl.firstChild.remove();
  if (ms) setTimeout(() => dismiss(el), ms);
  return el;
}
function dismiss(el) { if (!el || !el.isConnected) return; el.classList.add("out"); setTimeout(() => el.remove(), 260); }

/* ---------- Collisions ---------- */
function collect(it) {
  const x = it.x;
  if (it.type === "coin") {
    const m = MARKETS[it.sym], gain = m.value * S.lev;
    S.score += gain; S.markets++;
    S.collected[it.sym] = (S.collected[it.sym] || 0) + 1;
    burst(x, it.y, COL.light, 14, 220);
    floatText(x, it.y - 34, "+" + rupees(gain) + (S.lev > 1 ? " · " + S.lev + "x" : ""), COL.light, "Settled in ₹INR!");
    SFX.coin(m.kind === "crypto");
    trend("up");
    addMeter(COIN_PULL);
  } else if (it.type === "lev") {
    S.lev = it.lev; S.levT = LEV_TIME; S.levs.push(it.lev);
    S.collected[it.lev + "x"] = (S.collected[it.lev + "x"] || 0) + 1;
    burst(x, it.y, COL.white, 18, 240); burst(x, it.y, COL.light, 12, 200);
    floatText(x, it.y - 30, it.lev + "x leverage", COL.white, "Gains and losses ×" + it.lev);
    SFX.bonus();
    addMeter(BONUS_PULL);
  } else if (it.type === "power") {
    startRoute();
    burst(x, it.y, COL.light, 22, 260);
  }
  updateHud();
}
/* The tug of war. S.tug runs from -1 (Liquid Monster wins) through 0 (the divider) to 1 (BL Buff full).
   Coins pull it left toward the buff; the monster pulls it right a little every second. */
const COIN_PULL = 0.1, BONUS_PULL = 0.2, HIT_PULL = 0.15;
const monsterRate = () => 0.04 + 0.004 * S.level;   // 25 s from the divider to a win at the start, faster later
function addMeter(n) {
  if (S.buff > 0) return;            // the buff is burning; the bar resets to the divider after it
  S.tug = Math.min(1, S.tug + (n || COIN_PULL));
  if (S.tug >= 1) {
    S.tug = 1; S.buff = ROUTE_TIME;
    toast("BL Buff on · smash the rocks", "", 1400);
    startRoute();
    upgradeForm();
  }
}
/* Your ride: the BharatLiquid mark, then a rupee, then the rocket.
   Every full BL Buff moves up one and raises the base score; the rocket stays for the rest of the run. */
const FORMS = ["BL Mark", "Rupee", "BL Rocket"];
const BASE_RATE = [100, 150, 200];          // ₹ per second just for staying in the market, per ride
function upgradeForm() {
  if (S.form >= FORMS.length - 1) return;
  S.form++;
  toast((S.form === FORMS.length - 1 ? "BL Rocket unlocked" : "Upgraded to " + FORMS[S.form]) + " · ₹" + BASE_RATE[S.form] + "/s", "ok", 1900);
  burst(S.px, S.py, COL.light, 30, 300); burst(S.px, S.py, COL.white, 14, 200);
  S.trail.length = 0;
  SFX.level();
}
function monsterWins() {
  S.lostTo = "monster";
  hudBuff.classList.add("won");
  toast("Liquid Monster won. Your assets are liquidated.", "loss");
  SFX.monster();
  if (navigator.vibrate) try { navigator.vibrate([60, 60, 120]); } catch (e) {}
  endRun(1900);
}
function startRoute() {
  SFX.route();
  S.route = ROUTE_TIME;
  if (!routeToast || !routeToast.isConnected) routeToast = toast("Trade in INR, 24/7.", "route");
}
const HIT_COST = 1500;                 // a rock knocks this off your portfolio
let trendTimer = 0;
function trend(dir) {
  const el = $("hudTrend"), box = el.parentNode;
  el.classList.remove("up", "dn", "pop"); void el.offsetWidth;
  el.classList.add(dir, "pop");
  box.classList.remove("up", "dn"); box.classList.add(dir);
  clearTimeout(trendTimer); trendTimer = setTimeout(() => box.classList.remove("up", "dn"), 650);
}
function hitBlock(it) {
  const x = it.x;
  if (S.route > 0) {
    it.dead = true; S.cleared++; SFX.dissolve();
    S.score += 1000 * S.lev;
    burst(x, it.y, COL.light, 22, 260);
    burst(x, it.y, COL.loss, 8, 160);
    floatText(x, it.y - 36, "Cleared · +" + rupees(1000 * S.lev), COL.light);
    trend("up");
    updateHud();
    return;
  }
  if (S.hurt > 0) return;
  it.dead = true;
  S.lives--; S.hurt = 1.3; SFX.hit();
  S.hits[it.p.label] = (S.hits[it.p.label] || 0) + 1;
  if (S.buff <= 0) S.tug = Math.max(-1, S.tug - HIT_PULL);
  if (!reduceMotion) S.shake = 0.28;
  burst(x, it.y, COL.loss, 26, 300);
  floatText(S.px, S.py - 50, it.p.label, COL.loss);
  const lev = S.lev, lost = Math.min(HIT_COST * lev, Math.floor(S.score));
  S.score -= lost;
  if (lost > 0) floatText(S.px, S.py - 74, "−" + rupees(lost) + (lev > 1 ? " · " + lev + "x" : ""), COL.loss);
  if (lev > 1) { S.lev = 1; S.levT = 0; toast(lev + "x position closed", "loss", 1300); }
  trend("dn");
  if (navigator.vibrate) try { navigator.vibrate(60); } catch (e) {}
  updateHud();
  if (S.lives <= 0) endRun();
  else if (S.tug <= -1) monsterWins();
}

/* ---------- Update ---------- */
function update(dt) {
  S.t += dt;
  // speed up every 15 seconds
  const lvl = Math.min(MAX_LEVEL, Math.floor(S.t / 15));
  if (lvl > S.level) { S.level = lvl; toast("Pace up · Level " + (lvl + 1), "", 1300); SFX.level(); }
  SFX.tick(dt, S.level, S.route > 0);
  S.speed = BASE_SPEED * (1 + STEP * S.level) * Math.min(1, 0.55 + S.t * 0.3);
  const dy = S.speed * dt;
  S.dist += dy;
  S.score += BASE_RATE[S.form] * dt; // base ₹ per second you stay in the market, higher on each ride

  if (S.dist >= S.nextRow) { spawnRow(); S.nextRow = S.dist + Math.max(150, 215 - S.level * 6) + rnd(0, 70); }

  if (S.kb) {
    const K = S.keys, v = 380 * dt;
    const dxk = (K.right ? 1 : 0) - (K.left ? 1 : 0), dyk = (K.down ? 1 : 0) - (K.up ? 1 : 0);
    S.px = clampX(S.px + dxk * v); S.py = clampY(S.py + dyk * v);
  }
  if (S.missTap > 0) S.missTap -= dt;
  if (S.buff > 0) { S.buff -= dt; if (S.buff <= 0) { S.buff = 0; S.tug = 0; } }
  else if (S.t > 2) {
    S.tug -= monsterRate() * dt;
    if (S.tug <= -1) { S.tug = -1; updateHud(); monsterWins(); return; }
  }

  if (S.levT > 0) { S.levT -= dt; if (S.levT <= 0) { S.levT = 0; S.lev = 1; } }
  if (S.route > 0) { S.route -= dt; if (S.route <= 0) { S.route = 0; SFX.routeEnd(); dismiss(routeToast); routeToast = null; } }
  if (S.hurt > 0) S.hurt -= dt;
  if (S.shake > 0) S.shake -= dt;

  const pr = 24, bh = blockH();
  for (const it of S.items) {
    it.y += dy;
    if (it.spin !== undefined) it.spin += dt * 3.2;
    if (it.dead) continue;
    const dxp = Math.abs(it.x - S.px), dyp = Math.abs(it.y - S.py);
    if (it.type === "block") {
      const ex = dxp / (it.w / 2 * 0.92 + pr - 6), ey = dyp / (bh / 2 * 0.92 + pr - 6);
      if (ex * ex + ey * ey < 1) hitBlock(it);
    } else if (dxp < pr + 22 && dyp < pr + 20) { it.dead = true; collect(it); }
  }
  S.items = S.items.filter(it => !it.dead && it.y < H + 120);

  for (const p of S.particles) { p.x += p.vx * dt; p.y += p.vy * dt + dy * 0.4; p.vy += 300 * dt; p.life -= dt; }
  S.particles = S.particles.filter(p => p.life > 0);
  // the liquid trail: where the mark has been, carried down the track as the world moves
  for (const p of S.trail) p.y += dy;
  S.trail.push({ x:S.px, y:S.py });
  if (S.trail.length > 34) S.trail.shift();
  const f = S.form;
  if (f < 2 && Math.random() < 0.09) {                                    // a few ₹ signs fall away
    S.drops.push({ k:1, x:S.px + rnd(-22, 22), y:S.py + rnd(10, 28), r:rnd(10, 15), life:0, max:rnd(0.6, 1) });
  } else if (f === 2) {                                                   // sparks from the engine
    for (let i = 0; i < 2; i++) S.drops.push({ k:3, x:S.px + rnd(-7, 7), y:S.py + 40 + rnd(0, 6), r:rnd(1.5, 3), life:0, max:rnd(0.25, 0.5), vx:rnd(-40, 40) });
  }
  for (const d of S.drops) { d.y += dy * 0.92; d.life += dt; if (d.vx) d.x += d.vx * dt; if (d.k === 2) d.r += 18 * dt; }
  S.drops = S.drops.filter(d => d.life < d.max);
  for (const f of S.floats) { f.y -= 50 * dt; f.life -= dt; }
  S.floats = S.floats.filter(f => f.life > 0);

  hudTick += dt;
  if (hudTick > 0.1) { hudTick = 0; updateHud(); }
}
let hudTick = 0;
