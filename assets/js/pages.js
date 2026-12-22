/* Page changes. While a song plays, a link changes the page without unloading
   it, so the music carries on. With nothing playing, or if anything here fails,
   links work the ordinary way. */
(function (ng) {
  'use strict';

  var view = ng.view;
  var player = ng.player;

  // What to do once a page is on screen, whether the browser loaded it or it was
  // swapped in here. Each script adds its own. `swapped` is the new document
  // when a page was swapped in, and undefined when the browser loaded it.
  var arrivals = [];
  function arrive(swapped) { arrivals.forEach(function (fn) { fn(swapped); }); }
  var exits = [];

  var PARTS = ['.hdr', '[data-if="menuOpen"]', 'main', '.ftr'];
  function address() { return window.location.pathname + window.location.search; }
  function piece(doc, part) { return doc.querySelector('.ng > ' + part); }

  var shown = address();
  var spots = {}; // how far down each page was when the visitor left it
  var trip = 0;

  function go(url, push) {
    var ticket = ++trip;
    var late = window.setTimeout(giveUp, 6000);
    function giveUp() {
      if (ticket !== trip) { return; }
      trip++;
      if (push) { window.location.assign(url.href); } else { window.location.reload(); }
    }
    window.fetch(url.href.split('#')[0], { credentials: 'same-origin' }).then(function (r) {
      if (!r.ok) { throw new Error('page'); }
      return r.text();
    }).then(function (html) {
      if (ticket !== trip) { return; }
      window.clearTimeout(late);
      var next = new window.DOMParser().parseFromString(html, 'text/html');
      if (!PARTS.every(function (part) { return piece(next, part) && piece(document, part); })) { throw new Error('page'); }
      exits.forEach(function (fn) { fn(); });
      var swap = function () {
        // By now the address may already be the new one, so load that afresh.
        try { put(next, url, push); } catch (e) { window.location.replace(url.href); window.location.reload(); }
      };
      if (document.startViewTransition && !view.calm()) { document.startViewTransition(swap); } else { swap(); }
    }).catch(function () {
      window.clearTimeout(late);
      giveUp();
    });
  }

  function put(next, url, push) {
    spots[shown] = window.scrollY;
    // From here on this script keeps the scroll position for Back and Forward.
    if ('scrollRestoration' in window.history) { window.history.scrollRestoration = 'manual'; }
    if (push) { window.history.pushState(null, '', url.href); }
    shown = address();
    document.documentElement.classList.remove('first');
    document.title = next.title;
    describe(next);
    PARTS.forEach(function (part) { piece(document, part).replaceWith(document.importNode(piece(next, part), true)); });
    arrive(next);
    settle(url, push);
  }

  // The page's description and sharing details, which the share sheet reads.
  function describe(next) {
    view.all('meta[name="description"], meta[property^="og:"], meta[name^="twitter:"], link[rel="canonical"]').forEach(function (el) {
      var key = ['property', 'name', 'rel'].filter(function (k) { return el.hasAttribute(k); })[0];
      var twin = next.querySelector(el.tagName + '[' + key + '="' + el.getAttribute(key) + '"]');
      var value = el.tagName === 'LINK' ? 'href' : 'content';
      if (twin) { el.setAttribute(value, twin.getAttribute(value)); }
    });
  }

  // Start at the top, at the part the link names, or where the visitor was.
  function settle(url, push) {
    var html = document.documentElement;
    var spot = url.hash && document.getElementById(url.hash.slice(1));
    html.style.scrollBehavior = 'auto';
    if (spot && push) { spot.scrollIntoView(); } else { window.scrollTo(0, push ? 0 : (spots[shown] || 0)); }
    html.style.scrollBehavior = '';
    // Tell a screen reader where it is now, as a page load would.
    var head = document.querySelector('main h1') || document.getElementById('main');
    head.setAttribute('tabindex', '-1');
    head.focus({ preventScroll: true });
  }

  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) { return; }
    var a = e.target.closest('a[href]');
    if (!a || a.target || a.hasAttribute('download') || !player.playing() || !window.DOMParser || !window.fetch) { return; }
    var url = new URL(a.href, window.location.href);
    if (url.origin !== window.location.origin || !/(\/|\.html)$/.test(url.pathname)) { return; }
    if (url.pathname + url.search !== shown) {
      e.preventDefault();
      go(url, true);
      return;
    }
    // A link to this same page. The browser handles a jump; a reload would stop
    // the song, so go to the top instead.
    exits.forEach(function (fn) { fn(); });
    if (!url.hash) { e.preventDefault(); window.scrollTo(0, 0); }
  });

  window.addEventListener('popstate', function () {
    if (address() !== shown) { go(new URL(window.location.href), false); }
  });

  ng.pages = {
    onArrive: function (fn) { arrivals.push(fn); },
    onLeave: function (fn) { exits.push(fn); },
    arrive: arrive
  };
})(window.Narragate = window.Narragate || {});
