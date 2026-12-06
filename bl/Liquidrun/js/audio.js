"use strict";
/* ---------- Sound: synthesised with Web Audio, no files ---------- */
const SFX = (() => {
  let ac = null, master = null, muted = false, beatT = 0, beatN = 0;
  try { muted = localStorage.getItem("bl-liquidrun-muted") === "1"; } catch (e) {}
  function ensure() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ac = new AC();
      master = ac.createGain(); master.gain.value = muted ? 0 : 0.55;
      const comp = ac.createDynamicsCompressor();
      master.connect(comp); comp.connect(ac.destination);
    }
    if (ac.state === "suspended") ac.resume();
    return ac;
  }
  function tone(freq, dur, { type="sine", vol=0.3, at=0, slide=0, attack=0.005 } = {}) {
    if (!ac || muted) return;
    const t0 = ac.currentTime + at;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.02);
  }
  let noiseBuf = null;
  function noise(dur, { vol=0.2, at=0, freq=1200, q=0.8, type="bandpass" } = {}) {
    if (!ac || muted) return;
    if (!noiseBuf) {
      noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const t0 = ac.currentTime + at;
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(master); s.start(t0); s.stop(t0 + dur + 0.02);
  }
  /* ---------- Background music: five looping tracks, synthesised live ----------
     Each track is a 4-bar loop of 16 steps per bar, scheduled a little ahead of time. */
  let mGain = null, mNext = 0, mStep = 0, mTrack = 0, mOn = false, mPreviewUntil = 0;
  const n2f = n => 440 * Math.pow(2, (n - 69) / 12);          // MIDI note to Hz
  function mtone(note, dur, t0, { type="triangle", vol=0.1, attack=0.01, slide=0, rel } = {}) {
    const o = ac.createOscillator(), g = ac.createGain(), f = typeof note === "number" && note < 128 ? n2f(note) : note;
    o.type = type; o.frequency.setValueAtTime(f, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f * slide), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + (rel || dur));
    o.connect(g); g.connect(mGain); o.start(t0); o.stop(t0 + (rel || dur) + 0.05);
  }
  function mnoise(dur, t0, { vol=0.05, freq=8000, q=1, type="highpass" } = {}) {
    if (!noiseBuf) { noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; fl.type = type; fl.frequency.value = freq; fl.Q.value = q;
    g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(fl); fl.connect(g); g.connect(mGain); s.start(t0); s.stop(t0 + dur + 0.02);
  }
  const kick = (t, v=0.5) => mtone(150, 0.28, t, { type:"sine", vol:v, attack:0.002, slide:0.3 });
  const snare = (t, v=0.12) => { mnoise(0.16, t, { vol:v, freq:1800, q:0.7, type:"bandpass" }); mtone(196, 0.08, t, { type:"triangle", vol:v * 0.6, attack:0.002 }); };
  const hat = (t, v=0.035) => mnoise(0.045, t, { vol:v, freq:8000 });
  const chord = (root, kind) => kind === "m" ? [root, root + 3, root + 7] : kind === "m7" ? [root, root + 3, root + 7, root + 10]
    : kind === "M7" ? [root, root + 4, root + 7, root + 11] : kind === "7" ? [root, root + 4, root + 7, root + 10] : [root, root + 4, root + 7];
  const TRACKS = [
    { name:"Market Open", bpm:112, prog:[[57,"m"],[53,""],[48,""],[55,""]],
      step(s, b, t, sd) {
        const [r, k] = this.prog[b], ch = chord(r, k);
        if (s % 4 === 0) kick(t, 0.42);
        if (s % 4 === 2) hat(t, 0.05);
        if (s === 4 || s === 12) snare(t, 0.07);
        if (s === 0 || s === 3 || s === 8 || s === 11) mtone(r - 24, sd * 2.6, t, { type:"square", vol:0.05 });
        if (s % 2 === 0) mtone(ch[(s / 2) % ch.length] + 12, sd * 1.6, t, { type:"triangle", vol:0.05 });
      } },
    { name:"Night Session", bpm:84, prog:[[50,"m7"],[55,"7"],[48,"M7"],[57,"m7"]],
      step(s, b, t, sd) {
        const [r, k] = this.prog[b], ch = chord(r, k);
        if (s === 0 || s === 10) kick(t, 0.38);
        if (s === 4 || s === 12) snare(t, 0.06);
        if (s % 2 === 1) hat(t, 0.02);
        if (s === 0) ch.forEach(n => mtone(n, sd * 15, t, { type:"sine", vol:0.035, attack:0.3 }));
        if (s === 0) mtone(r - 12, sd * 8, t, { type:"sine", vol:0.12, attack:0.02 });
        const mel = [ch[2] + 12, null, null, ch[1] + 12, null, null, ch[3] + 12, null, ch[2] + 12, null, null, null, ch[0] + 12, null, null, null];
        if (mel[s]) mtone(mel[s], sd * 3, t, { type:"sine", vol:0.05, attack:0.03 });
      } },
    { name:"Bull Run", bpm:132, prog:[[52,"m"],[48,""],[55,""],[50,""]],
      step(s, b, t, sd) {
        const [r, k] = this.prog[b], ch = chord(r, k);
        if (s % 4 === 0) kick(t, 0.45);
        hat(t, s % 2 ? 0.025 : 0.04);
        if (s === 4 || s === 12) snare(t, 0.08);
        mtone(r - 24 + (s % 4 === 2 ? 12 : 0), sd * 0.9, t, { type:"sawtooth", vol:0.025, attack:0.003 });
        mtone(ch[s % 3] + 12 + (s >= 8 ? 12 : 0), sd * 0.9, t, { type:"square", vol:0.018, attack:0.003 });
      } },
    { name:"Monsoon Raga", bpm:96, prog:[[48,""],[48,""],[48,""],[48,""]],
      step(s, b, t, sd) {
        // tanpura drone on Sa and Pa, a tabla-like pattern, and a Bhupali (pentatonic) melody
        if (s === 0) { mtone(36, sd * 16, t, { type:"sawtooth", vol:0.018, attack:0.4 }); mtone(43, sd * 16, t + sd * 2, { type:"sawtooth", vol:0.014, attack:0.4 }); }
        if (s === 0 || s === 6 || s === 8) mtone(110, 0.32, t, { type:"sine", vol:0.32, attack:0.003, slide:0.75 });
        if ([3, 4, 11, 12, 14].includes(s)) mtone(880, 0.07, t, { type:"triangle", vol:0.06, attack:0.002, slide:1.05 });
        if (s === 10) mnoise(0.08, t, { vol:0.05, freq:2600, q:3, type:"bandpass" });
        const scale = [60, 62, 64, 67, 69, 72], phrase = [[0,2],[4,3],[8,4],[11,5],[12,3]], alt = [[0,4],[4,3],[6,2],[8,1],[12,0]];
        for (const [st, deg] of (b % 2 ? alt : phrase)) if (st === s) mtone(scale[deg] + 12, sd * 3.5, t, { type:"sine", vol:0.06, attack:0.04, slide:deg === 5 ? 0.985 : 0 });
      } },
    { name:"Orbit", bpm:100, prog:[[48,"M7"],[57,"m7"],[53,"M7"],[55,""]],
      step(s, b, t, sd) {
        const [r, k] = this.prog[b], ch = chord(r, k);
        if (s === 0 || s === 8) kick(t, 0.3);
        if (s === 0) ch.forEach(n => mtone(n, sd * 16, t, { type:"triangle", vol:0.03, attack:0.6 }));
        if (s % 2 === 0) {
          const n = ch[(s / 2) % ch.length] + 12;
          mtone(n, sd * 2, t, { type:"sine", vol:0.05 });
          mtone(n, sd * 2, t + sd * 3, { type:"sine", vol:0.02 });          // echo
        }
        if (s === 14) hat(t, 0.03);
      } }
  ];
  const MUSIC = {
    tracks: TRACKS.map(x => x.name),
    get track() { return mTrack; },
    set track(i) { mTrack = i; },
    // keep the scheduler fed; call every frame. `on` says whether music should be playing now.
    run(on) {
      const want = (on || (ac && ac.currentTime < mPreviewUntil)) && mTrack > 0 && !muted;
      if (!ac) return;
      if (!mGain) { mGain = ac.createGain(); mGain.gain.value = 0; mGain.connect(master); }
      if (want && !mOn) { mOn = true; mNext = ac.currentTime + 0.05; mStep = 0; mGain.gain.setTargetAtTime(0.8, ac.currentTime, 0.15); }
      if (!want && mOn) { mOn = false; mGain.gain.setTargetAtTime(0, ac.currentTime, 0.12); }
      if (!mOn) return;
      const tr = TRACKS[mTrack - 1], sd = 60 / tr.bpm / 4;
      while (mNext < ac.currentTime + 0.15) {
        tr.step(mStep % 16, ((mStep / 16) | 0) % 4, mNext, sd);
        mNext += sd; mStep++;
      }
    },
    preview(secs) { ensure(); if (ac) { mPreviewUntil = ac.currentTime + secs; if (mOn) { mOn = false; mGain && mGain.gain.setTargetAtTime(0, ac.currentTime, 0.02); } } },
    stopPreview() { mPreviewUntil = 0; }
  };

  return {
    unlock: ensure,
    get muted() { return muted; },
    setMuted(m) {
      muted = m;
      try { localStorage.setItem("bl-liquidrun-muted", m ? "1" : "0"); } catch (e) {}
      if (ac) master.gain.setTargetAtTime(m ? 0 : 0.55, ac.currentTime, 0.02);
    },
    // a clean two-note chime for stocks; brighter for crypto
    coin(crypto) {
      const b = crypto ? 1318.5 : 987.8;
      tone(b, 0.12, { type:"triangle", vol:0.22 });
      tone(b * 1.335, 0.28, { type:"triangle", vol:0.2, at:0.06 });
      tone(b * 2.67, 0.18, { type:"sine", vol:0.05, at:0.06 });
    },
    bonus() { [659.3, 830.6, 987.8, 1318.5].forEach((f, i) => tone(f, 0.22, { type:"triangle", vol:0.18, at:i * 0.055 })); },
    route() {
      tone(220, 0.5, { type:"sawtooth", vol:0.07, slide:4 });
      tone(440, 0.5, { type:"sine", vol:0.15, slide:2, at:0.05 });
      [523.3, 659.3, 784, 1046.5].forEach((f, i) => tone(f, 0.3, { type:"triangle", vol:0.12, at:0.12 + i * 0.06 }));
    },
    routeEnd() { tone(784, 0.25, { type:"sine", vol:0.12, slide:0.5 }); },
    dissolve() { noise(0.22, { vol:0.25, freq:2400, q:0.6, type:"highpass" }); tone(1568, 0.12, { type:"sine", vol:0.08, slide:1.5 }); },
    hit() {
      tone(140, 0.32, { type:"square", vol:0.16, slide:0.4 });
      tone(70, 0.4, { type:"sine", vol:0.35, slide:0.6 });
      noise(0.18, { vol:0.3, freq:500, q:0.7 });
    },
    grab() { tone(587.3, 0.08, { type:"sine", vol:0.12 }); tone(880, 0.1, { type:"sine", vol:0.1, at:0.05 }); },
    release() { tone(880, 0.08, { type:"sine", vol:0.08 }); tone(587.3, 0.12, { type:"sine", vol:0.07, at:0.05 }); },
    level() { tone(659.3, 0.12, { type:"triangle", vol:0.14 }); tone(987.8, 0.2, { type:"triangle", vol:0.14, at:0.1 }); },
    monster() { [220, 262, 220, 262, 196, 147].forEach((f, i) => tone(f, 0.16, { type:"square", vol:0.09, at:i * 0.11, slide:0.85 })); },
    over() { [523.3, 440, 349.2, 261.6].forEach((f, i) => tone(f, 0.34, { type:"triangle", vol:0.16, at:i * 0.13 })); },
    click() { tone(1200, 0.05, { type:"sine", vol:0.08 }); },
    // a soft pulse that keeps time and speeds up with the pace
    tick(dt, level, routeOn) {
      return;                                          // replaced by the background music
      if (!ac || muted) return;
      beatT -= dt;
      if (beatT > 0) return;
      beatT += Math.max(0.3, 0.5 - level * 0.02);
      beatN++;
      tone(beatN % 2 ? 62 : 55, 0.16, { type:"sine", vol:0.22, slide:0.7 });
      if (beatN % 2 === 0) noise(0.04, { vol:0.05, freq:7000, q:1, type:"highpass" });
      if (routeOn) tone(beatN % 4 < 2 ? 784 : 987.8, 0.1, { type:"triangle", vol:0.05 });
    },
    resetBeat() { beatT = 0; beatN = 0; },
    music: MUSIC
  };
})();
function syncSoundButtons() {
  document.querySelectorAll("[data-snd]").forEach(b => {
    b.setAttribute("aria-pressed", String(!SFX.muted));
    b.setAttribute("aria-label", SFX.muted ? "Sound off. Tap to turn on." : "Sound on. Tap to mute.");
  });
  document.querySelectorAll("[data-snd-label]").forEach(s => s.textContent = SFX.muted ? "Sound off" : "Sound on");
}
/* Music choice: 0 = off, 1..5 = a track. Saved on this device. */
let musicChoice = 1;
try { const v = localStorage.getItem("bl-liquidrun-music"); if (v !== null) musicChoice = Math.max(0, Math.min(5, +v || 0)); } catch (e) {}
SFX.music.track = musicChoice;
function syncMusic() {
  const name = musicChoice ? SFX.music.tracks[musicChoice - 1] : "Off";
  document.querySelectorAll("[data-music-name]").forEach(el => el.textContent = name);
}
function stepMusic(d) {
  musicChoice = (musicChoice + d + 6) % 6;
  SFX.music.track = musicChoice;
  try { localStorage.setItem("bl-liquidrun-music", String(musicChoice)); } catch (e) {}
  syncMusic();
  if (musicChoice && S.mode !== "play") SFX.music.preview(5);   // a short taste on the menus
}
function toggleSound() { SFX.unlock(); SFX.setMuted(!SFX.muted); syncSoundButtons(); SFX.click(); }
