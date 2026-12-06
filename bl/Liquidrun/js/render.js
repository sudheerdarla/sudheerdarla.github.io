"use strict";
/* ---------- Draw ---------- */
const blockH = () => 74;
function roundRect(c, x, y, w, h, r) {
  c.beginPath();
  if (c.roundRect) c.roundRect(x, y, w, h, r);
  else { c.moveTo(x+r,y); c.arcTo(x+w,y,x+w,y+h,r); c.arcTo(x+w,y+h,x,y+h,r); c.arcTo(x,y+h,x,y,r); c.arcTo(x,y,x+w,y,r); c.closePath(); }
}
function wrapLines(c, text, maxW) {
  const words = text.split(" "); const lines = []; let cur = "";
  for (const w of words) {
    const t = cur ? cur + " " + w : w;
    if (c.measureText(t).width <= maxW || !cur) cur = t; else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  return lines;
}

/* Day and night: the run alternates every minute, dark first, then light.
   Canvas colours blend between the two palettes over about a second. */
const THEMES = {
  dark:  { bg:"#000000", track:"#141414", dot:"#2B2B2B", line:"#2B2B2B", rock:"#1E1213", text:"#FFFFFF", label:"#BFD8E3", sign:"#BFD8E3" },
  light: { bg:"#DCE6EB", track:"#F7F9FA", dot:"#D2DBE0", line:"#D2DBE0", rock:"#FCE8E9", text:"#141414", label:"#00638E", sign:"#00638E" }
};
const TH = { ...THEMES.dark };
let themeM = 0;
const hex2 = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
function mixHex(a, b, m) { const A = hex2(a), B = hex2(b); return "#" + A.map((v, i) => Math.round(v + (B[i] - v) * m).toString(16).padStart(2, "0")).join(""); }
function themeStep(dt) {
  const target = (S.mode === "play" || S.mode === "pause") && S.light ? 1 : 0;
  if (themeM === target) return;
  themeM = target > themeM ? Math.min(1, themeM + dt * 1.1) : Math.max(0, themeM - dt * 1.1);
  for (const k in TH) TH[k] = mixHex(THEMES.dark[k], THEMES.light[k], themeM);
}
function setLight(on) {
  S.light = on;
  document.documentElement.classList.toggle("light", on);
}

function drawTrack(now) {
  // the play surface: Onyx 02 with a faint scrolling dot grid (no lanes; the mark moves freely)
  ctx.fillStyle = TH.bg; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = TH.track; ctx.fillRect(trackX, 0, trackW, H);
  const step = 36, off = S.dist % step;
  ctx.fillStyle = TH.dot;
  for (let y = -step + off; y < H; y += step)
    for (let x = trackX + step / 2; x < trackX + trackW; x += step) ctx.fillRect(x - 1, y - 1, 2, 2);
  // dotted edge lines: dense Deep Azure dashes moving at the road's speed (Dark Azure during BL Route)
  ctx.fillStyle = S.route > 0 ? COL.dark : COL.deep;
  const tick = 22, dash = 10, toff = S.dist % tick;
  for (let y = -tick + toff; y < H; y += tick) {
    ctx.fillRect(trackX + 6, y, 3, dash); ctx.fillRect(trackX + trackW - 9, y, 3, dash);
  }
}

function drawCoin(x, y, r, sym, spin) {
  const m = MARKETS[sym];
  const sx = Math.max(0.12, Math.abs(Math.cos(spin)));   // a turning coin
  const edge = Math.max(2, r * 0.16);
  // soft attention ring (flat stroke, no glow)
  const pulse = (performance.now() / 900 + spin) % 1;
  ctx.strokeStyle = COL.light; ctx.globalAlpha = 0.35 * (1 - pulse); ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(x, y, r + 4 + pulse * 10, 0, Math.PI * 2); ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.save();
  ctx.translate(x, y);
  // coin edge (thickness)
  ctx.fillStyle = COL.mist;
  ctx.beginPath(); ctx.ellipse(edge * (1 - sx) * 0.9, edge * 0.55, r * sx, r, 0, 0, Math.PI * 2); ctx.fill();
  // rim
  ctx.fillStyle = COL.light;
  ctx.beginPath(); ctx.ellipse(0, 0, r * sx, r, 0, 0, Math.PI * 2); ctx.fill();
  // face
  ctx.fillStyle = m.face;
  ctx.beginPath(); ctx.ellipse(0, 0, (r - 3) * sx, r - 3, 0, 0, Math.PI * 2); ctx.fill();
  // inner reeding line
  ctx.strokeStyle = m.face === "#FFFFFF" ? "#E3ECF0" : "rgba(255,255,255,.28)"; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.ellipse(0, 0, (r - 6) * sx, r - 6, 0, 0, Math.PI * 2); ctx.stroke();
  // mark
  ctx.scale((r - 3) * sx, r - 3);
  m.draw(ctx);
  ctx.restore();
}

function drawItems(now) {
  const bh = blockH(), cr = Math.min(24, laneW * 0.2);
  for (const it of S.items) {
    const x = it.x, y = it.y, bw = it.w || 0;
    if (it.type === "block") {
      // flat rock: solid dark body, a tinted face, a red outline and a few cracks
      const rx = bw / 2, ry = bh / 2, P = it.rock.pts;
      ctx.beginPath();
      P.forEach(([px, py], i) => i ? ctx.lineTo(x + px * rx, y + py * ry) : ctx.moveTo(x + px * rx, y + py * ry));
      ctx.closePath();
      ctx.fillStyle = TH.rock; ctx.fill();
      ctx.fillStyle = "rgba(229,72,77,0.12)"; ctx.fill();
      ctx.strokeStyle = COL.loss; ctx.lineWidth = 2; ctx.lineJoin = "round"; ctx.stroke();
      ctx.strokeStyle = "rgba(229,72,77,0.45)"; ctx.lineWidth = 1.5; ctx.lineCap = "round";
      for (const [ax, ay, bx2, by2, cx2, cy2] of it.rock.cracks) {
        ctx.beginPath(); ctx.moveTo(x + ax * rx, y + ay * ry); ctx.lineTo(x + bx2 * rx, y + by2 * ry); ctx.lineTo(x + cx2 * rx * 1.4, y + cy2 * ry * 1.4); ctx.stroke();
      }
      drawIcon(ctx, it.p.icon, x, y - 13, COL.loss);
      ctx.font = `500 12px ${F_BODY}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      const lines = wrapLines(ctx, it.p.label, bw - 20);
      ctx.fillStyle = TH.text;
      lines.forEach((ln, i) => ctx.fillText(ln, x, y + 11 + (i - (lines.length - 1) / 2) * 13 + (lines.length > 1 ? 3 : 0)));
    } else if (it.type === "coin") {
      drawCoin(x, y, cr, it.sym, it.spin);
      ctx.fillStyle = TH.label; ctx.font = `600 12px ${F_NUM}`; ctx.textAlign = "center"; ctx.textBaseline = "top";
      ctx.fillText(it.sym, x, y + cr + 8);
    } else if (it.type === "lev") {
      // a special coin: Dark Azure face, white rim, a pulsing ring and the multiplier in the game font
      const r = cr + 3, pulse = (now / 650) % 1;
      ctx.strokeStyle = TH.text; ctx.lineWidth = 2;
      ctx.globalAlpha = 0.8 * (1 - pulse); ctx.beginPath(); ctx.arc(x, y, r + 4 + pulse * 14, 0, 7); ctx.stroke(); ctx.globalAlpha = 1;
      ctx.fillStyle = COL.white; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
      ctx.fillStyle = it.lev === 20 ? COL.deep : COL.dark; ctx.beginPath(); ctx.arc(x, y, r - 3, 0, 7); ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, r - 6, 0, 7); ctx.stroke();
      ctx.fillStyle = COL.white; ctx.font = `400 ${it.lev < 10 ? 17 : 15}px "Banxel", ${F_NUM}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(it.lev + "x", x, y + 1);
      ctx.fillStyle = TH.label; ctx.font = `600 12px ${F_NUM}`; ctx.textBaseline = "top";
      ctx.fillText("Leverage", x, y + r + 8);
    } else if (it.type === "power") {
      const pulse = (now / 700) % 1;
      ctx.strokeStyle = COL.light; ctx.lineWidth = 2;
      ctx.globalAlpha = 1 - pulse; ctx.beginPath(); ctx.arc(x, y, 26 + pulse * 12, 0, 7); ctx.stroke(); ctx.globalAlpha = 1;
      ctx.fillStyle = COL.onyx; ctx.beginPath(); ctx.arc(x, y, 26, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(x, y, 26, 0, 7); ctx.stroke();
      drawSun(ctx, x, y, 38, COL.light);
      ctx.fillStyle = TH.label; ctx.font = `500 12px ${F_BODY}`; ctx.textAlign = "center"; ctx.textBaseline = "top";
      ctx.fillText("BL Route", x, y + 34);
    }
  }
}

/* Each ride leaves its own trail, all in BharatLiquid colours:
   mark and rupee: fading coin echoes and a few falling ₹ signs
   rocket: a fire plume with sparks
   While the BL Buff burns, trails run brighter. */
function trailEdges(width, oy, from) {
  const T = S.trail, n = T.length, L = [], Rt = [];
  for (let i = from; i < n; i++) {
    const a = T[i], b = T[Math.min(n - 1, i + 1)], c = T[Math.max(0, i - 1)];
    let ux = b.x - c.x, uy = b.y - c.y; const d = Math.hypot(ux, uy) || 1; ux /= d; uy /= d;
    const k = (i - from) / (n - 1 - from || 1);
    const w = typeof width === "function" ? width(k, i) : width;
    L.push([a.x - uy * w, a.y + oy + ux * w]); Rt.push([a.x + uy * w, a.y + oy - ux * w]);
  }
  return [L, Rt];
}
function fillStream(width, oy, rgb, alpha, from) {
  const T = S.trail, n = T.length; from = from || 0;
  if (n - from < 3) return;
  const [L, Rt] = trailEdges(width, oy, from);
  const head = T[n - 1], tail = T[from];
  const g = ctx.createLinearGradient(head.x, head.y + oy, tail.x, tail.y + oy);
  g.addColorStop(0, `rgba(${rgb},${alpha})`); g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(L[0][0], L[0][1]);
  for (let i = 1; i < L.length; i++) ctx.lineTo(L[i][0], L[i][1]);
  for (let i = Rt.length - 1; i >= 0; i--) ctx.lineTo(Rt[i][0], Rt[i][1]);
  ctx.closePath(); ctx.fill();
}
const FIRE = { red:"232,93,36", orange:"245,165,36", yellow:"255,214,102" };
const RGB = { dark:"0,99,142", deep:"0,74,107", light:"191,216,227", mist:"140,185,204", white:"255,255,255" };
function drawTrail(now) {
  const T = S.trail, n = T.length, hot = S.buff > 0, f = S.form;
  // particles
  for (const d of S.drops) {
    const k = 1 - d.life / d.max;
    if (d.k === 1) { ctx.globalAlpha = 0.8 * k; ctx.fillStyle = TH.sign; ctx.font = `700 ${d.r | 0}px ${F_NUM}`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("₹", d.x, d.y); ctx.globalAlpha = 1; }
    else { ctx.fillStyle = `rgba(${d.r > 2.2 ? FIRE.orange : FIRE.yellow},${k.toFixed(3)})`; ctx.fillRect(d.x - d.r / 2, d.y - d.r / 2, d.r, d.r); }
  }
  if (n < 4) return;
  if (Math.hypot(T[n - 1].x - T[0].x, T[n - 1].y - T[0].y) < 12) return;
  const ripple = (base, amt) => (k, i) => base * Math.pow(k, 0.85) * (1 + amt * Math.sin(now / 95 + i * 0.75));
  if (f < 2) {                                         // fading coin echoes
    for (let i = 0; i < n - 4; i += 6) {
      const k = i / (n - 1), p = T[i];
      ctx.fillStyle = `rgba(${hot ? RGB.light : RGB.dark},${(0.35 * k).toFixed(3)})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, 30 * (0.45 + 0.55 * k), 0, 7); ctx.fill();
    }
  } else {                                             // rocket fire: red-orange flame, orange body, yellow and white core
    const flick = 0.75 + 0.25 * Math.sin(now / 35) * Math.sin(now / 53);
    const from = Math.max(0, Math.floor(n * (1 - 0.7 * flick)));
    fillStream(ripple(14, 0.2), 37, FIRE.red, 0.85, from);
    fillStream(ripple(9, 0.22), 37, FIRE.orange, 0.95, Math.min(n - 3, from + 3));
    fillStream(ripple(4.5, 0.22), 37, FIRE.yellow, 1, Math.min(n - 3, from + 7));
    fillStream(ripple(2, 0.2), 37, RGB.white, 1, Math.min(n - 3, from + 11));
  }
}

/* The four rides. The BharatLiquid mark is always white on Dark Azure and never rotated. */
function rrect(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }
function drawRupee(x, y, now) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = COL.deep; ctx.beginPath(); ctx.arc(0, 0, 32, 0, 7); ctx.fill();
  ctx.fillStyle = COL.dark; ctx.beginPath(); ctx.arc(0, 0, 27, 0, 7); ctx.fill();
  ctx.strokeStyle = COL.light; ctx.lineWidth = 2; ctx.setLineDash([2, 4]);
  ctx.beginPath(); ctx.arc(0, 0, 29.5, 0, 7); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = COL.white; ctx.font = `800 38px ${F_NUM}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText("₹", 0, 2);
  ctx.restore();
}
const ROCKET_K = 0.76;                               // the rocket is drawn at three quarters of its design size
function drawRocket(x, y, now) {
  const by = Math.sin(now / 70) * 1.2;
  ctx.save(); ctx.translate(x, y + by); ctx.scale(ROCKET_K, ROCKET_K);
  ctx.fillStyle = COL.dark;                          // side fins
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(14 * s, 10); ctx.lineTo(31 * s, 32); ctx.lineTo(31 * s, 46); ctx.lineTo(14 * s, 36); ctx.closePath(); ctx.fill(); }
  ctx.beginPath(); ctx.moveTo(0, -56);               // body
  ctx.bezierCurveTo(19, -42, 19, -14, 16, 40); ctx.lineTo(-16, 40);
  ctx.bezierCurveTo(-19, -14, -19, -42, 0, -56); ctx.closePath();
  ctx.fillStyle = COL.white; ctx.fill();
  ctx.save(); ctx.clip();
  ctx.fillStyle = COL.dark; ctx.fillRect(-22, -60, 44, 22);           // nose cone
  ctx.fillStyle = COL.light; ctx.fillRect(-22, -38, 44, 3);           // band
  ctx.fillStyle = COL.light; ctx.fillRect(-22, 33, 44, 7);            // base ring
  ctx.restore();
  ctx.fillStyle = COL.deep; rrect(-10, 40, 20, 8, 2); ctx.fill();     // nozzle
  ctx.fillStyle = COL.dark; ctx.fillRect(-2, 28, 4, 20);              // centre fin
  ctx.fillStyle = COL.light; ctx.beginPath(); ctx.arc(0, -16, 15.5, 0, 7); ctx.fill();   // porthole
  ctx.fillStyle = COL.dark; ctx.beginPath(); ctx.arc(0, -16, 13, 0, 7); ctx.fill();
  ctx.fillStyle = COL.dark; ctx.font = `800 20px ${F_NUM}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText("₹", 0, 13);
  ctx.restore();
  drawSun(ctx, x, y + by - 16 * ROCKET_K, 22 * ROCKET_K, COL.white);       // the mark in the porthole
}
function drawMark(x, y) {
  ctx.fillStyle = COL.dark;                            // Dark Azure pad, white mark, never rotated
  ctx.beginPath(); ctx.arc(x, y, 32, 0, Math.PI * 2); ctx.fill();
  drawSun(ctx, x, y, 46, COL.white);
}
function drawRide(x, y, now) {
  const f = S.form;
  if (f === 0) drawMark(x, y); else if (f === 1) drawRupee(x, y, now); else drawRocket(x, y, now);
}

function drawPlayer(now) {
  const x = S.px, y = S.py;
  if (S.mode !== "start" && !(S.hurt > 0 && Math.floor(S.hurt * 12) % 2 === 0)) drawTrail(now);
  if (S.mode === "play" && !S.held && !S.kb) {
    const pulse = (now / 1100) % 1;
    ctx.strokeStyle = COL.light; ctx.lineWidth = 2;
    ctx.globalAlpha = 1 - pulse; ctx.beginPath(); ctx.arc(x, y, 34 + pulse * 26, 0, 7); ctx.stroke(); ctx.globalAlpha = 1;
    ctx.fillStyle = TH.text; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = `600 20px ${F_NUM}`;
    if (S.missTap > 0) { ctx.globalAlpha = 0.6 + 0.4 * Math.sin(now / 60); }
    ctx.fillText(S.everHeld ? "Paused" : "Hold to run", x, y - 92);
    ctx.globalAlpha = 1;
    ctx.fillStyle = TH.label; ctx.font = `400 15px ${F_BODY}`;
    ctx.fillText(S.everHeld ? "Put your finger back on it" : "Then move it anywhere", x, y - 66);
  }
  if (S.hurt > 0 && Math.floor(S.hurt * 12) % 2 === 0) return; // brief blink after a hit
  // the BL Route shield: Light Azure ring with a time arc
  if (S.route > 0) {
    ctx.strokeStyle = COL.light; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y, 40, -Math.PI/2, -Math.PI/2 + Math.PI * 2 * (S.route / ROUTE_TIME)); ctx.stroke();
    ctx.lineWidth = 1; ctx.globalAlpha = 0.5;
    ctx.beginPath(); ctx.arc(x, y, 46 + Math.sin(now / 120) * 2, 0, 7); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  drawRide(x, y, now);
}

function drawFx() {
  for (const p of S.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color; ctx.fillRect(p.x - p.size/2, p.y - p.size/2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  for (const f of S.floats) {
    ctx.globalAlpha = Math.min(1, f.life * 2);
    ctx.fillStyle = f.color === COL.light ? TH.label : f.color === COL.white ? TH.text : f.color;
    ctx.font = (f.text.startsWith("+") || f.text.startsWith("−") || f.text.startsWith("Cleared")) ? `600 15px ${F_NUM}` : `500 14px ${F_BODY}`;
    ctx.fillText(f.text, f.x, f.y);
    if (f.sub) { ctx.fillStyle = TH.text; ctx.font = `500 12px ${F_BODY}`; ctx.fillText(f.sub, f.x, f.y + 17); }
  }
  ctx.globalAlpha = 1;
}

function draw(now) {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (S.shake > 0) {
    const m = 6 * (S.shake / 0.28);
    ctx.translate(rnd(-m, m), rnd(-m, m));
  }
  drawTrack(now);
  if (S.mode === "start") { drawAttract(now); return; }
  drawItems(now);
  drawFx();
  drawPlayer(now);
  // HUD band: items enter from beneath it so the score stays readable
  const hb = hud.offsetHeight + 10;
  ctx.fillStyle = TH.track; ctx.fillRect(trackX, -10, trackW, hb + 10);
  ctx.fillStyle = TH.line; ctx.fillRect(trackX, hb, trackW, 1);
}

/* Start-screen backdrop: the track idles behind the menu */
function drawAttract(now) {
  S.dist += 1.2;
}
