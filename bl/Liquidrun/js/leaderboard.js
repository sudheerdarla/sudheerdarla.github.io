"use strict";
/* ---------- Leaderboard ----------
   Sample data for now. To connect the real backend later, replace top() and submit() with API calls.
   The signed-in player comes from one of:
     - the page that embeds the game: postMessage({ type:"liquidrun:user", name:"…", id:"…" }) to the iframe
       (bl/waitlist01/liquidrun.js forwards window.LiquidRun.user for you), or
     - ?user=Name in the game's URL, for testing.
   Players who aren't signed in are asked to join the waitlist to save their score: the game posts
   { type:"liquidrun:join", score } to the page, which opens its Join Waitlist form. */
const Leaderboard = {
  user: null,                       // { name, id } when signed in, otherwise null
  sample: [
    { name:"Aarav M.",  score:186400 }, { name:"Diya K.",   score:162750 },
    { name:"Kabir S.",  score:149200 }, { name:"Ananya R.", score:131900 },
    { name:"Vihaan P.", score:118300 }, { name:"Ishaan T.", score:97650 },
    { name:"Meera J.",  score:84100 },  { name:"Rohan D.",  score:71800 },
    { name:"Saanvi B.", score:56250 },  { name:"Arjun N.",  score:38900 }
  ],
  async top() { return this.sample.slice(0, 10); },          // → [{ name, score }] highest first
  samplePlays: 24816,
  async totalPlays() { return this.samplePlays + localPlays(); },   // → number of runs played by everyone
  async submit(score, user) { return { saved:false }; }      // → { saved, rank? } once a backend exists
};
function localPlays() { try { return +localStorage.getItem("bl-liquidrun-plays") || 0; } catch (e) { return 0; } }
function countPlay() { try { localStorage.setItem("bl-liquidrun-plays", String(localPlays() + 1)); } catch (e) {} }
{
  const q = new URLSearchParams(location.search).get("user");
  if (q) Leaderboard.user = { name:q.slice(0, 24) };
}
addEventListener("message", e => {
  if (e.origin !== location.origin || !e.data) return;
  if (e.data.type === "liquidrun:user") Leaderboard.user = e.data.name ? { name:String(e.data.name).slice(0, 24), id:e.data.id } : null;
});
