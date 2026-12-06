"use strict";
/* ---------- Screens ---------- */
const screens = { start:$("startScreen"), pause:$("pauseScreen"), over:$("overScreen"), board:$("boardScreen") };
function show(name) {
  for (const k in screens) screens[k].classList.toggle("on", k === name);
  const playing = !name;
  hud.classList.toggle("on", playing || name === "pause");
  $("pauseBtn").classList.toggle("on", playing);
  const focus = name && screens[name].querySelector(".btn");
  if (focus) setTimeout(() => focus.focus({ preventScroll:true }), 30);
}
function setBestLine() { $("startBest").textContent = best > 0 ? "Best portfolio: " + rupees(best) : ""; }
setBestLine();

function start() { SFX.music.stopPreview(); SFX.unlock(); SFX.resetBeat(); reset(); countPlay(); S.px = laneX(1); S.py = playerY; show(null); last = performance.now(); }
function pause() { if (S.mode !== "play") return; drag = null; S.held = false; S.mode = "pause"; show("pause"); }
function resume() { if (S.mode !== "pause") return; S.mode = "play"; show(null); last = performance.now(); }

function coinChip(sym, n) {
  const el = document.createElement("span"); el.className = "chip";
  const c = document.createElement("canvas"); const d = 2; c.width = 22 * d; c.height = 22 * d;
  const x = c.getContext("2d"); x.scale(d, d);
  const m = MARKETS[sym];
  x.fillStyle = COL.light; x.beginPath(); x.arc(11, 11, 11, 0, 7); x.fill();
  x.fillStyle = m.face; x.beginPath(); x.arc(11, 11, 9, 0, 7); x.fill();
  x.translate(11, 11); x.scale(9, 9); m.draw(x);
  el.appendChild(c);
  el.append(sym + " ");
  const s = document.createElement("span"); s.textContent = "×" + n; el.appendChild(s);
  return el;
}

function endRun(delay) {
  if (S.mode === "over") return;
  S.mode = "over";
  setTimeout(() => setLight(false), delay || 450);
  SFX.over();
  dismiss(routeToast); routeToast = null;
  const score = Math.round(S.score);
  const isBest = score > best;
  lastScore = score;
  if (isBest) { best = score; try { localStorage.setItem("bl-liquidrun-best", String(best)); } catch (e) {} }
  $("oScore").textContent = rupees(score);
  $("oBest").textContent = rupees(best);
  $("oNewBest").hidden = !isBest || score === 0;
  $("oTime").textContent = mmss(S.t);
  // average of the leverage coins collected this run; 1x when none were taken
  const avgLev = S.levs.length ? S.levs.reduce((a, b) => a + b, 0) / S.levs.length : 1;
  $("oLev").textContent = (Math.round(avgLev * 10) / 10) + "x";
  $("oCount").textContent = S.markets;
  const chips = $("oChips"); chips.innerHTML = "";
  const order = [...STOCKS, ...CRYPTO, ...COMMODITIES];
  for (const sym of order) if (S.collected[sym]) chips.appendChild(coinChip(sym, S.collected[sym]));
  for (const l of LEVS) if (S.collected[l + "x"]) {
    const el = document.createElement("span"); el.className = "chip chip--txt";
    el.append(l + "x leverage "); const s = document.createElement("span"); s.textContent = "×" + S.collected[l + "x"]; el.appendChild(s);
    chips.appendChild(el);
  }
  if (!chips.children.length) chips.innerHTML = '<span class="muted">None this run. Coins with tickers are markets.</span>';
  const hits = Object.entries(S.hits).sort((a, b) => b[1] - a[1]);
  $("oHits").innerHTML = hits.map(([k, v]) => `<em>${k}</em>${v > 1 ? " ×" + v : ""}`).join(" · ") +
    (S.cleared ? `<br><span class="muted">BL Route cleared ${S.cleared} ${S.cleared === 1 ? "obstacle" : "obstacles"}.</span>` : "");
  const word = S.markets === 1 ? "global market" : "global markets";
  $("oShare").textContent = `I reached ${S.markets} ${word} on Liquid Run`;
  $("shareLabel").textContent = "Copy link";
  const byMonster = S.lostTo === "monster";
  $("oKicker").textContent = byMonster ? "Liquid Monster won" : "Run complete";
  $("t3").textContent = byMonster ? "Assets liquidated" : "Portfolio built";
  if (byMonster) $("oHits").innerHTML = "<em>Liquid Monster</em>" + ($("oHits").innerHTML ? " · " + $("oHits").innerHTML : "");
  setTimeout(() => show("over"), delay || 450);
}

$("startBtn").addEventListener("click", start);
document.querySelectorAll("[data-music-prev]").forEach(b => b.addEventListener("click", () => stepMusic(-1)));
document.querySelectorAll("[data-music-next]").forEach(b => b.addEventListener("click", () => stepMusic(1)));
syncMusic();
$("closeBtn").addEventListener("click", () => { if (S.mode === "play") pause(); closeGame(); });
document.querySelectorAll("[data-snd]").forEach(b => b.addEventListener("click", e => { e.stopPropagation(); toggleSound(); }));
document.querySelectorAll("[data-snd]").forEach(b => b.addEventListener("pointerdown", e => e.stopPropagation()));
syncSoundButtons();
$("againBtn").addEventListener("click", start);
let lastScore = 0;
// Medals for the top three: a ribbon and a coin with the place number
const MEDALS = [["#F2C94C", "#C99A1E"], ["#D9DEE2", "#A7B0B7"], ["#D08B55", "#A2633A"]];
function medal(i) {
  const [face, edge] = MEDALS[i];
  return `<svg class="medal" viewBox="0 0 24 28" aria-hidden="true">
    <path d="M6 1h5l3 8H9z" fill="${COL.dark}"/><path d="M18 1h-5l-3 8h5z" fill="${COL.light}"/>
    <circle cx="12" cy="18" r="8.5" fill="${edge}"/><circle cx="12" cy="18" r="6.6" fill="${face}"/>
    <text x="12" y="21.6" text-anchor="middle" font-family="Manrope, sans-serif" font-weight="700" font-size="10" fill="#141414">${i + 1}</text></svg>`;
}
async function openBoard() {
  const list = await Leaderboard.top();
  const me = Leaderboard.user;
  const myName = me ? me.name : "You";
  const rank = list.filter(r => r.score > lastScore).length + 1;
  // put you in the table when your run makes the top 10
  const rows = list.map(r => ({ ...r, me:false }));
  if (rank <= 10 && lastScore > 0) { rows.splice(rank - 1, 0, { name:myName, score:lastScore, me:true }); rows.length = Math.min(rows.length, 10); }
  const ol = $("boardList"); ol.innerHTML = "";
  rows.forEach((r, i) => {
    const li = document.createElement("li"); if (r.me) li.className = "me";
    const rk = document.createElement("span"); rk.className = "rk";
    if (i < 3) { rk.innerHTML = medal(i); rk.setAttribute("aria-label", "Rank " + (i + 1)); } else rk.textContent = i + 1;
    const nm = document.createElement("span"); nm.className = "nm"; nm.textContent = r.name;
    const vl = document.createElement("span"); vl.className = "vl"; vl.textContent = rupees(r.score);
    li.append(rk, nm, vl); ol.appendChild(li);
  });
  $("totalPlays").textContent = inr.format(await Leaderboard.totalPlays());
  $("mineRank").textContent = "#" + rank;
  $("mineName").textContent = myName;
  $("mineVal").textContent = rupees(lastScore);
  if (me) {
    const res = await Leaderboard.submit(lastScore, me);
    $("mineNote").textContent = res && res.saved ? "Saved to the leaderboard." : "Signed in as " + me.name + ".";
    $("saveBtn").hidden = true;
  } else {
    $("mineNote").textContent = rank <= 10 ? "You made the top 10. Save it so it counts." : "Save your score to get on the board.";
    $("saveBtn").hidden = false;
  }
  show("board");
}
$("boardBtn").addEventListener("click", openBoard);
$("boardCloseBtn").addEventListener("click", () => show("over"));
$("boardAgainBtn").addEventListener("click", start);
$("saveBtn").addEventListener("click", () => {
  if (EMBED) window.parent.postMessage({ type:"liquidrun:join", score:lastScore }, location.origin);
  else location.href = LOCAL ? SITE.waitlist : "../waitlist01/";
});
$("resumeBtn").addEventListener("click", resume);
$("quitBtn").addEventListener("click", () => { S.mode = "play"; S.lives = 0; endRun(); });
$("pauseBtn").addEventListener("click", e => { e.stopPropagation(); pause(); });
function siteLink() {
  // Embedded: the page that holds the game. On its own: the game itself.
  let u = location;
  try { if (EMBED) u = window.parent.location; } catch (e) {}
  return LOCAL ? SITE.game : u.origin + u.pathname;
}
async function copyText(s) {
  try { await navigator.clipboard.writeText(s); return true; } catch (e) {}
  const ta = document.createElement("textarea");
  ta.value = s; ta.setAttribute("readonly", ""); ta.style.cssText = "position:fixed;opacity:0;top:0";
  document.body.appendChild(ta); ta.select();
  let ok = false; try { ok = document.execCommand("copy"); } catch (e) {}
  ta.remove(); return ok;
}
let copiedTimer = 0;
$("shareBtn").addEventListener("click", async () => {
  const ok = await copyText(siteLink());
  $("shareLabel").textContent = ok ? "Link copied" : "Couldn't copy";
  clearTimeout(copiedTimer);
  copiedTimer = setTimeout(() => { $("shareLabel").textContent = "Copy link"; }, 2400);
});
