"use strict";
/* ---------- Obstacles (the problems) ---------- */
const PROBLEMS = [
  { id:"fees",   label:"High fees",         icon:"pct" },
  { id:"fx",     label:"FX markup",         icon:"swap" },
  { id:"limits", label:"Remittance limits", icon:"cap" },
  { id:"wire",   label:"Wire delays",       icon:"clock" },
  { id:"off",    label:"Offshore exchange", icon:"bank" },
  { id:"unsafe", label:"Unsafe platform",   icon:"shield" },
  { id:"kyc",    label:"KYC maze",          icon:"id" },
  { id:"hidden", label:"Hidden charges",    icon:"eye" },
  { id:"settle", label:"Settlement lag",    icon:"glass" },
  { id:"tax",    label:"Tax confusion",     icon:"doc" }
];
// Outlined, round caps and joins, 2px stroke on a 24px grid (Finicon style)
function drawIcon(c, name, x, y, color) {
  c.save();
  c.translate(x - 12, y - 12);
  c.strokeStyle = color; c.fillStyle = color;
  c.lineWidth = 2; c.lineCap = "round"; c.lineJoin = "round";
  c.beginPath();
  switch (name) {
    case "pct":
      c.moveTo(18,5); c.lineTo(6,19); c.stroke();
      c.beginPath(); c.arc(7,7,2.2,0,7); c.stroke();
      c.beginPath(); c.arc(17,17,2.2,0,7); c.stroke(); break;
    case "swap":
      c.moveTo(4,8); c.lineTo(20,8); c.moveTo(16,4); c.lineTo(20,8); c.lineTo(16,12);
      c.moveTo(20,16); c.lineTo(4,16); c.moveTo(8,12); c.lineTo(4,16); c.lineTo(8,20); c.stroke(); break;
    case "cap":
      c.moveTo(4,5); c.lineTo(20,5); c.moveTo(12,21); c.lineTo(12,9); c.moveTo(8,13); c.lineTo(12,9); c.lineTo(16,13); c.stroke(); break;
    case "clock":
      c.arc(12,12,9,0,7); c.moveTo(12,7); c.lineTo(12,12); c.lineTo(15.5,14); c.stroke(); break;
    case "bank":
      c.moveTo(3,9); c.lineTo(12,4); c.lineTo(21,9); c.closePath();
      c.moveTo(6,12); c.lineTo(6,17); c.moveTo(10,12); c.lineTo(10,17); c.moveTo(14,12); c.lineTo(14,17); c.moveTo(18,12); c.lineTo(18,17);
      c.moveTo(3,20); c.lineTo(21,20); c.stroke(); break;
    case "shield":
      c.moveTo(12,3); c.lineTo(19,6); c.lineTo(19,11); c.quadraticCurveTo(19,18,12,21); c.quadraticCurveTo(5,18,5,11); c.lineTo(5,6); c.closePath();
      c.moveTo(12,8); c.lineTo(12,12.5); c.stroke();
      c.beginPath(); c.arc(12,16,1.1,0,7); c.fill(); break;
    case "id":
      c.roundRect ? c.roundRect(3,5,18,14,2.5) : c.rect(3,5,18,14);
      c.moveTo(13,10); c.lineTo(18,10); c.moveTo(13,14); c.lineTo(17,14); c.stroke();
      c.beginPath(); c.arc(8.5,10.5,1.8,0,7); c.stroke();
      c.beginPath(); c.moveTo(5.8,16); c.quadraticCurveTo(8.5,13,11.2,16); c.stroke(); break;
    case "eye":
      c.moveTo(2.5,12); c.quadraticCurveTo(12,3,21.5,12); c.quadraticCurveTo(12,21,2.5,12);
      c.moveTo(4,20); c.lineTo(20,4); c.stroke();
      c.beginPath(); c.arc(12,12,2.6,0,7); c.stroke(); break;
    case "glass":
      c.moveTo(6,3); c.lineTo(18,3); c.moveTo(6,21); c.lineTo(18,21);
      c.moveTo(7,3); c.lineTo(7,6); c.lineTo(12,12); c.lineTo(17,6); c.lineTo(17,3);
      c.moveTo(7,21); c.lineTo(7,18); c.lineTo(12,12); c.lineTo(17,18); c.lineTo(17,21); c.stroke(); break;
    case "doc":
      c.moveTo(6,3); c.lineTo(14,3); c.lineTo(19,8); c.lineTo(19,21); c.lineTo(6,21); c.closePath(); c.moveTo(14,3); c.lineTo(14,8); c.lineTo(19,8); c.stroke();
      c.font = `600 9px ${F_NUM}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("?", 12.5, 15); break;
  }
  c.restore();
}
