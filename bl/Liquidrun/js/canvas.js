"use strict";
/* ---------- Canvas & layout ---------- */
const cv = document.getElementById("game");
const ctx = cv.getContext("2d");
let W = 0, H = 0, DPR = 1, trackW = 0, trackX = 0, laneW = 0, playerY = 0;
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = innerWidth; H = innerHeight;
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  trackW = Math.min(W, 480);
  trackX = (W - trackW) / 2;
  laneW = trackW / 3;
  playerY = H - (matchMedia("(pointer:coarse)").matches ? Math.max(130, Math.min(175, H * 0.2)) : Math.max(150, Math.min(210, H * 0.24))) - (parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--sab")) || 0);
}
addEventListener("resize", () => { resize(); if (typeof S !== "undefined" && S.mode !== "start") { S.px = clampX(S.px); S.py = clampY(S.py); } });
resize();
const laneX = i => trackX + laneW * (i + 0.5);
