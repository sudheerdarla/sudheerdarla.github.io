/* Liquid Run on the waitlist page.
   Play: a seam draws down the middle, the page parts left and right, and the game opens in the gap.
   Close: the game folds away and the two halves close back into the page. */
(function () {
  'use strict';
  var GAME_URL = '../Liquidrun/?embed=1';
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
  }

  function make(cls, tag) { var el = document.createElement(tag || 'div'); el.className = cls; return el; }

  function open() {
    if (isOpen || busy) return;
    busy = true; isOpen = true; lastFocus = document.activeElement;
    clearTimers();
    size();

    // The left half is a still copy of the page; the real page stays live as the right half.
    var left = make('lr-half lr-half--left');
    var copy = page.cloneNode(true);
    copy.removeAttribute('id');
    copy.querySelectorAll('[id]').forEach(function (el) { el.removeAttribute('id'); });
    left.appendChild(copy);
    left.setAttribute('aria-hidden', 'true');
    left.inert = true;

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
    iframe.allow = 'autoplay; fullscreen';
    stage.appendChild(iframe);

    nodes = [left, dim, seam, stage];
    nodes.forEach(function (n) { document.body.appendChild(n); });
    page.inert = true;
    root.classList.add('lr-split');

    var loaded = false, parted = false;
    function ready() {
      if (!loaded || !parted || !isOpen) return;
      root.classList.add('lr-ready');
      busy = false;
      try { iframe.focus(); iframe.contentWindow.focus(); } catch (e) {}
    }
    iframe.addEventListener('load', function () { loaded = true; ready(); }, { once: true });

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
          page.inert = false;
          busy = false;
          if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
        }, SEAM_MS);
      }, MS);
    }, reduce ? 1 : 220);
    if (location.hash === '#play') history.replaceState(null, '', location.pathname + location.search);
  }

  trigger.addEventListener('click', open);
  window.addEventListener('message', function (e) {
    if (e.origin === location.origin && e.data && e.data.type === 'liquidrun:close') close();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && isOpen) close(); });
  window.addEventListener('resize', function () { if (isOpen) size(); });

  // A link to …/waitlist01/#play opens straight into the game.
  if (location.hash === '#play') setTimeout(open, 400);
})();
