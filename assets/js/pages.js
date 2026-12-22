/* Page changes. While a song plays, a link changes the page without unloading
   it, so the music carries on. With nothing playing, or if anything here fails,
   links work the ordinary way. */
(function (ng) {
  'use strict';

  var view = ng.view;
  var player = ng.player;

  // The stages of a change. Each script adds what it has to do at each one.
  //   depart  a link was pressed, and the next page is on its way
  //   leave   the next page is here, and this one is about to go
  //   arrive  a page is on screen, whether the browser loaded it or it was
  //           swapped in here. `swapped` is then the new document
  var stages = { depart: [], leave: [], arrive: [] };
  function run(stage, swapped) { stages[stage].forEach(function (fn) { fn(swapped); }); }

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

  // `at` is how far down to start, for Back and Forward. Without it, this is a
  // new visit. `plain` skips the effect, for when the browser has shown its own.
  function go(url, at, plain) {
    var push = at === undefined;
    var ticket = ++trip;
    var late = window.setTimeout(giveUp, 20000);
    function giveUp() {
      if (ticket !== trip) { return; }
      trip++;
      busy(false);
      if (push) { window.location.assign(url.href); } else { window.location.reload(); }
    }
    busy(true);
    run('depart');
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
        try { put(next, url, push, at); } catch (e) { window.location.replace(url.href); window.location.reload(); }
      };
      if (plain || !document.startViewTransition || view.calm()) { swap(); return; }
      // Another link pressed during the effect cuts it short. That is fine.
      document.startViewTransition(swap).ready.catch(function () { /* the page still changed */ });
    }).catch(function () {
      window.clearTimeout(late);
      giveUp();
    });
  }

  function put(next, url, push, at) {
    run('leave');
    remember();
    takeOverScrolling();
    if (push) { window.history.pushState(null, '', url.href); }
    shown = address();
    document.documentElement.classList.remove('first');
    busy(false);
    document.title = next.title;
    describe(next);
    PARTS.forEach(function (part) { piece(document, part).replaceWith(document.importNode(piece(next, part), true)); });
    run('arrive', next);
    scroll(push ? 0 : at, push);
    // Tell a screen reader where it is now, as a page load would.
    var head = document.querySelector('main h1') || document.getElementById('main');
    head.setAttribute('tabindex', '-1');
    head.focus({ preventScroll: true });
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
  // page was no longer fits, so this script keeps it, on each step of the
  // history. It hands the job back when the page is really unloaded.
  var took = false;
  var spots = {}; // for steps that Back or Forward left, which cannot be marked
  function restoration(how) { if ('scrollRestoration' in window.history) { window.history.scrollRestoration = how; } }
  function takeOverScrolling() { took = true; restoration('manual'); }
  window.addEventListener('pagehide', function () { if (took) { restoration('auto'); } });
  window.addEventListener('pageshow', function (e) { if (e.persisted && took) { restoration('manual'); } });

  function mark() { window.history.replaceState({ y: window.scrollY }, ''); }
  function remember() { spots[shown] = window.scrollY; }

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
    var url = new URL(a.href, window.location.href);
    if (url.origin !== window.location.origin || !/(\/|\.html)$/.test(url.pathname)) { return; }
    var playing = player.playing();
    if (url.pathname + url.search !== shown) {
      if (!playing || !window.DOMParser || !window.fetch) { return; }
      e.preventDefault();
      mark();
      go(url);
      return;
    }
    // A link to this same page. The browser handles a jump; a reload would stop
    // the song, so go to the top instead.
    if (took || playing) { mark(); }
    if (playing && !url.hash) { e.preventDefault(); scroll(0); }
  });

  window.addEventListener('popstate', function (e) {
    var y = e.state && typeof e.state.y === 'number' ? e.state.y : undefined;
    if (address() !== shown) {
      go(new URL(window.location.href), y !== undefined ? y : (spots[address()] || 0), e.hasUAVisualTransition);
      return;
    }
    // Back on the page that is showing. Drop any change still on its way.
    trip++;
    busy(false);
    if (took) { scroll(y || 0, y === undefined); }
  });

  ng.pages = {
    onDepart: function (fn) { stages.depart.push(fn); },
    onLeave: function (fn) { stages.leave.push(fn); },
    onArrive: function (fn) { stages.arrive.push(fn); },
    arrive: function () { run('arrive'); }
  };
})(window.Narragate = window.Narragate || {});
