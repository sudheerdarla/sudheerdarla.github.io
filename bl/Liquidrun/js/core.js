/* Liquid Run: embed detection and the close message to the waitlist page. */
"use strict";
/* Where the game lives online. Used when the game runs from a downloaded copy (file://). */
const SITE = { game:"https://sudheerdarla.github.io/bl/Liquidrun/", waitlist:"https://sudheerdarla.github.io/bl/waitlist01/" };
const LOCAL = location.protocol === "file:";
const EMBED = new URLSearchParams(location.search).has("embed") && window.parent !== window;
if (EMBED) document.documentElement.classList.add("embed");
function closeGame() { if (EMBED) window.parent.postMessage({ type:"liquidrun:close" }, location.origin); }
