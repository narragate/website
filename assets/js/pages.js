/* Page changes. While a song plays, a link changes the page without unloading
   it, so the music carries on. With no reason to stay, or if anything here
   fails, links work the ordinary way. */
(function (ng) {
  'use strict';

  var view = ng.view;
  var player = ng.player;

  // The two stages of a change. Each script adds what it has to do at each.
  //   leave   the next page is here, and this one is about to go
  //   arrive  a page is on screen, whether the browser loaded it or it was
  //           swapped in here. `swapped` is then the new document
  var stages = { leave: [], arrive: [] };
  function run(stage, swapped) { stages[stage].forEach(function (fn) { fn(swapped); }); }

  // Reasons to change the page this way. Any one will do.
  var reasons = [player.playing];
  function staying() { return !!window.DOMParser && !!window.fetch && reasons.some(function (fn) { return fn(); }); }

  var PARTS = ['.hdr', '[data-if="menuOpen"]', 'main', '.ftr'];
  function address() { return window.location.pathname + window.location.search; }
  function piece(doc, part) { return doc.querySelector('.ng > ' + part); }
  function busy(on) { document.documentElement.classList.toggle('going', on); }

  // A tab left open across a release must not mix a new page with old scripts.
  function sameRelease(next) {
    var mine = next.querySelector('script[src*="assets/js/view.js"]');
    return !!mine && mine.getAttribute('src').split('assets/js/view.js')[1] === view.stamp;
  }

  var shown = address();
  var trip = 0; // counts changes, so one that has been overtaken gives up

  // `push` is for a new visit. Back and Forward are already at their step of the
  // history. `plain` skips the effect, for when the browser has shown its own.
  function go(url, push, plain) {
    var ticket = ++trip;
    var late = window.setTimeout(giveUp, 20000);
    function giveUp() {
      if (ticket !== trip) { return; }
      trip++;
      busy(false);
      if (push) { window.location.assign(url.href); } else { window.location.reload(); }
    }
    busy(true);
    window.fetch(url.href.split('#')[0], { credentials: 'same-origin' }).then(function (r) {
      if (!r.ok) { throw new Error('page'); }
      return r.text();
    }).then(function (html) {
      if (ticket !== trip) { return; }
      window.clearTimeout(late);
      var next = new window.DOMParser().parseFromString(html, 'text/html');
      if (!sameRelease(next) || !PARTS.every(function (part) { return piece(next, part) && piece(document, part); })) { throw new Error('page'); }
      var swap = function () {
        if (ticket !== trip) { return; }
        // By now the address may already be the new one, so load that afresh.
        try { put(next, url, push); } catch (e) { window.location.replace(url.href); window.location.reload(); }
      };
      if (plain || !document.startViewTransition || view.calm()) { swap(); return; }
      // Another link pressed during the effect cuts it short. That is fine.
      document.startViewTransition(swap).ready.catch(function () { /* the page still changed */ });
    }).catch(function () {
      window.clearTimeout(late);
      giveUp();
    });
  }

  function put(next, url, push) {
    run('leave');
    takeOverScrolling();
    if (push) {
      remember();
      window.history.pushState({ step: newName() }, '', url.href);
    }
    here = name();
    shown = address();
    document.documentElement.classList.remove('first');
    busy(false);
    document.title = next.title;
    describe(next);
    PARTS.forEach(function (part) { piece(document, part).replaceWith(document.importNode(piece(next, part), true)); });
    run('arrive', next);
    scroll(push ? 0 : place(), push);
    // Tell a screen reader where it is now, as a page load would.
    var head = document.querySelector('main h1') || document.getElementById('main');
    head.setAttribute('tabindex', '-1');
    head.focus({ preventScroll: true });
    if (!push) { settle(here, place(), head); }
  }

  // Chrome also moves the page itself after Back or Forward, a little after the
  // swap and not always to the right place. So go to the place again, twice, unless
  // the visitor has done something or the focus has moved on from the heading.
  function settle(step, y, head) {
    var signs = ['wheel', 'touchmove', 'pointerdown', 'keydown'];
    var busyHands = false;
    function note() { busyHands = true; }
    function again() { if (!busyHands && here === step && document.activeElement === head) { scroll(y); } }
    signs.forEach(function (sign) { window.addEventListener(sign, note, { passive: true }); });
    window.setTimeout(again, 60);
    window.setTimeout(function () {
      again();
      signs.forEach(function (sign) { window.removeEventListener(sign, note); });
    }, 240);
  }

  // The page's description and sharing details, which the share sheet reads.
  function describe(next) {
    view.all('meta[name="description"], meta[property^="og:"], meta[name^="twitter:"], link[rel="canonical"]').forEach(function (el) {
      var key = ['property', 'name', 'rel'].filter(function (k) { return el.hasAttribute(k); })[0];
      var twin = next.querySelector(el.tagName + '[' + key + '="' + el.getAttribute(key) + '"]');
      var value = el.tagName === 'LINK' ? 'href' : 'content';
      if (twin) { el.setAttribute(value, twin.getAttribute(value)); }
    });
    // The 404 page has no address of its own, so a page reached from it adds one.
    var own = next.querySelector('link[rel="canonical"]');
    if (own && !document.querySelector('link[rel="canonical"]')) { document.head.appendChild(document.importNode(own, true)); }
  }

  // ---------------------------------------------------------------- scrolling
  // Once a page has been swapped, the browser's own memory of how far down each
  // page was no longer fits, so this script keeps it: each step of the history
  // gets a name, and `spots` holds how far down the visitor was at each. A step
  // left by a link also carries its place itself, which outlives a real load.
  // The browser gets the job back when the page is really unloaded.
  var took = false;
  var spots = {};
  var names = 0;
  var here = window.history.state && window.history.state.step; // the step whose page is on screen
  function newName() { names += 1; return Date.now().toString(36) + '-' + names; }
  function name() {
    var step = window.history.state && window.history.state.step;
    if (!step) {
      step = newName();
      window.history.replaceState({ step: step }, '');
    }
    return step;
  }
  function remember() {
    here = here || name();
    spots[here] = window.scrollY;
    // Not while Back is on its way: the address is already another step's.
    if (address() === shown) { window.history.replaceState({ step: here, y: window.scrollY }, ''); }
  }
  function place() { return spots[here] !== undefined ? spots[here] : ((window.history.state && window.history.state.y) || 0); }

  function restoration(how) { if ('scrollRestoration' in window.history) { window.history.scrollRestoration = how; } }
  function takeOverScrolling() { took = true; restoration('manual'); }
  window.addEventListener('pagehide', function () {
    if (took) { spots[here] = window.scrollY; restoration('auto'); }
  });
  window.addEventListener('pageshow', function (e) {
    if (e.persisted && took) { restoration('manual'); scroll(place()); }
  });

  // Go to the part the address names, or `y` down the page. At once: the
  // site's smooth scrolling would show the page rolling past.
  function scroll(y, named) {
    var spot = named && window.location.hash && document.getElementById(window.location.hash.slice(1));
    if (spot) { spot.scrollIntoView({ behavior: 'instant' }); } else { window.scrollTo({ top: y, behavior: 'instant' }); }
  }

  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) { return; }
    var a = e.target.closest('a[href]');
    if (!a || a.target || a.hasAttribute('download')) { return; }
    // While Back is on its way the address is already the other page's, so read a
    // jump link against the page that is showing.
    var href = a.getAttribute('href');
    var url = new URL(href.charAt(0) === '#' ? shown + href : a.href, window.location.href);
    if (url.origin !== window.location.origin || !/(\/|\.html)$/.test(url.pathname)) { return; }
    if (url.pathname + url.search !== shown) {
      if (!staying()) { return; }
      e.preventDefault();
      go(url, true);
      return;
    }
    // A link to this same page. The browser handles a jump; a reload would stop
    // the song, so go to the top instead. Either way, drop any page on its way.
    trip++;
    busy(false);
    if (address() !== shown) {
      // Back was on its way. Put this page's own address back.
      e.preventDefault();
      if (staying()) { go(url, true); } else { window.location.assign(url.href); }
      return;
    }
    if (url.hash) { remember(); return; }
    if (staying()) { e.preventDefault(); scroll(0); }
  });

  window.addEventListener('popstate', function (e) {
    // A jump link has just made a new step. The browser does the jump.
    if ((!e.state || !e.state.step) && address() === shown) { here = name(); return; }
    if (here) { spots[here] = window.scrollY; }
    if (address() !== shown) { go(new URL(window.location.href), false, e.hasUAVisualTransition); return; }
    // Back on the page that is showing. Drop any page still on its way.
    trip++;
    busy(false);
    here = name();
    if (took) { scroll(place()); }
  });

  ng.pages = {
    onLeave: function (fn) { stages.leave.push(fn); },
    onArrive: function (fn) { stages.arrive.push(fn); },
    stayWhile: function (fn) { reasons.push(fn); },
    arrive: function () { run('arrive'); }
  };
})(window.Narragate = window.Narragate || {});
