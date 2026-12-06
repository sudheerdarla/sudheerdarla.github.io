/* Liquid Run on the waitlist page.
   Play: a seam draws down the middle, the page parts left and right, and the game opens in the gap.
   Close: the game folds away and the two halves close back into the page. */
(function () {
  'use strict';
  /* Hooks for the real backend later:
     - set window.LiquidRun.user = { name, id } when someone is signed in; the game shows their name
       on the leaderboard instead of asking them to join the waitlist.
     - when a guest taps "Join waitlist to save your score", the Join Waitlist form opens and the
       score waits in window.LiquidRun.pendingScore (a 'liquidrun:save' event fires on window too). */
  window.LiquidRun = window.LiquidRun || { user: null, pendingScore: null };
  var GAME_URL = '../Liquidrun/?embed=1&v=21';
  var root = document.documentElement;
  var page = document.querySelector('.page');
  var trigger = document.querySelector('[data-play]');
  if (!page || !trigger) return;

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var MS = reduce ? 1 : 700, SEAM_MS = reduce ? 1 : 260;
  var isOpen = false, busy = false, nodes = [], iframe = null, lastFocus = null, timers = [];

  function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
  function clearTimers() { timers.forEach(clearTimeout); timers = []; }

  // Game width: a phone-shaped column on wide screens, the full width on phones.
  function size() {
    var w = window.innerWidth;
    var gw = w < 640 ? w : Math.min(460, w - 96);
    root.style.setProperty('--lr-gw', gw + 'px');
    root.style.setProperty('--lr-shift', (w < 640 ? w / 2 : gw / 2) + 'px');
    root.style.setProperty('--lr-top', '0px');   // the whole screen splits, navbar included
    // phones: the game sits under a 48px strip that holds the close button; wider screens: the button sits beside the game
    root.style.setProperty('--lr-gt', (w < 640 ? 48 : 0) + 'px');
  }

  // the parts of the page under the game: all of it
  function blocked() { return Array.prototype.slice.call(page.children); }

  // copies restart their CSS animations; line them up with the live page so the ring doesn't jump
  function syncMotion(wrap) {
    var src = page.querySelectorAll('*'), dst = wrap.firstChild.querySelectorAll('*');
    for (var i = 0; i < src.length && i < dst.length; i++) {
      var a = src[i].getAnimations ? src[i].getAnimations() : [];
      if (!a.length) continue;
      var b = dst[i].getAnimations();
      for (var j = 0; j < b.length && j < a.length; j++) { try { b[j].currentTime = a[j].currentTime; } catch (e) {} }
    }
  }

  function make(cls, tag) { var el = document.createElement(tag || 'div'); el.className = cls; return el; }

  function open() {
    if (isOpen || busy) return;
    busy = true; isOpen = true; lastFocus = document.activeElement;
    clearTimers();
    size();

    // Each half is a copy of the page, clipped to below the navbar. The real page and its navbar stay put.
    function half(side) {
      var wrap = make('lr-half lr-half--' + side);
      var copy = page.cloneNode(true);
      copy.querySelectorAll('[id]').forEach(function (el) { el.removeAttribute('id'); });
      wrap.appendChild(copy);
      wrap.setAttribute('aria-hidden', 'true');
      wrap.inert = true;
      return wrap;
    }
    var left = half('left'), right = half('right');
    var back = make('lr-back');
    var dim = make('lr-dim');
    dim.addEventListener('click', close);
    var seam = make('lr-seam');
    var stage = make('lr-stage');
    stage.setAttribute('role', 'dialog');
    stage.setAttribute('aria-modal', 'true');
    stage.setAttribute('aria-label', 'Liquid Run game');
    iframe = document.createElement('iframe');
    iframe.title = 'Liquid Run';
    iframe.src = GAME_URL;
    iframe.allow = 'autoplay; fullscreen; clipboard-write';
    stage.appendChild(iframe);
    var x = make('lr-x', 'button');
    x.type = 'button';
    x.setAttribute('aria-label', 'Close game');
    x.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13"/></svg>';
    x.addEventListener('click', close);

    nodes = [back, left, right, dim, seam, stage, x];
    nodes.forEach(function (n) { document.body.appendChild(n); });
    syncMotion(left); syncMotion(right);
    blocked().forEach(function (el) { el.inert = true; });
    root.classList.add('lr-split');

    var loaded = false, parted = false;
    function ready() {
      if (!loaded || !parted || !isOpen) return;
      root.classList.add('lr-ready');
      busy = false;
      try { iframe.focus(); iframe.contentWindow.focus(); } catch (e) {}
    }
    iframe.addEventListener('load', function () {
      loaded = true; ready();
      var u = window.LiquidRun.user;
      if (u && iframe) iframe.contentWindow.postMessage({ type: 'liquidrun:user', name: u.name, id: u.id }, location.origin);
    }, { once: true });

    void seam.offsetWidth;                       // commit the start state before animating
    root.classList.add('lr-seam-on');            // 1. the seam draws down the middle
    later(function () {
      root.classList.add('lr-open');             // 2. the halves part and the game opens out
      later(function () { parted = true; ready(); }, MS);
    }, SEAM_MS);

    if (location.hash !== '#play') history.replaceState(null, '', '#play');
  }

  function close() {
    if (!isOpen) return;
    isOpen = false; busy = true;
    clearTimers();
    root.classList.remove('lr-ready');           // 1. the game fades
    later(function () {
      root.classList.remove('lr-open');          // 2. the halves close back together
      later(function () {
        root.classList.remove('lr-seam-on');     // 3. the seam goes and the page is whole again
        later(function () {
          root.classList.remove('lr-split');
          nodes.forEach(function (n) { n.remove(); });
          nodes = []; iframe = null;
          blocked().forEach(function (el) { el.inert = false; });
          busy = false;
          if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
        }, SEAM_MS);
      }, MS);
    }, reduce ? 1 : 220);
    if (location.hash === '#play') history.replaceState(null, '', location.pathname + location.search);
  }

  trigger.addEventListener('click', open);
  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data) return;
    if (e.data.type === 'liquidrun:close') close();
    if (e.data.type === 'liquidrun:join') {
      window.LiquidRun.pendingScore = e.data.score;
      window.dispatchEvent(new CustomEvent('liquidrun:save', { detail: { score: e.data.score } }));
      var join = document.querySelector('[data-join]');   // opens the existing Join Waitlist form
      if (join) join.click();
    }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && isOpen) close(); });
  window.addEventListener('resize', function () { if (isOpen) size(); });

  // A link to …/waitlist01/#play opens straight into the game.
  if (location.hash === '#play') setTimeout(open, 400);
})();
