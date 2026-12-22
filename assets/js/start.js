/* The menu, the posters that travel between pages, and the start of it all.
   Plain JavaScript, no dependencies. Loaded last, after:
     songs.js     the films and songs
     view.js      shared page helpers
     player.js    the sound
     pages.js     changing page while a song plays
     controls.js  song buttons, the bar and the sliders
     scene.js     a song, full screen
     forms.js     the two forms */
(function (ng) {
  'use strict';

  var view = ng.view;

  // ---------------------------------------------------------------- menu
  var open = false;
  function menu(next) {
    open = next;
    view.show({ menuOpen: open });
    document.documentElement.classList.toggle('menu-open', open);
    var opener = document.getElementById('menu-open');
    if (opener) { opener.setAttribute('aria-expanded', open ? 'true' : 'false'); }
  }
  function shut() { menu(false); view.focusSoon('menu-open'); }
  view.on('openMenu', function () { menu(true); view.focusSoon('menu-close'); });
  view.on('closeMenu', shut);

  document.addEventListener('keydown', function (e) {
    var sheet = document.getElementById('menu');
    if (!open || !sheet) { return; }
    if (e.key === 'Escape') { e.preventDefault(); shut(); return; }
    if (e.key !== 'Tab') { return; }
    var stops = view.all('a[href], button', sheet);
    var first = stops[0];
    var last = stops[stops.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  // The menu is only for narrow screens. Close it if the window grows past that.
  if (window.matchMedia) {
    var wide = window.matchMedia('(min-width: 900px)');
    var onWide = function () {
      if (!wide.matches || !open) { return; }
      var inMenu = document.activeElement && document.activeElement.closest('#menu');
      menu(false);
      if (inMenu) { document.querySelector('.hdr .logo').focus(); }
    };
    if (wide.addEventListener) { wide.addEventListener('change', onWide); } else if (wide.addListener) { wide.addListener(onWide); }
  }

  // ---------------------------------------------------------------- posters
  // Name the poster that was picked, so it can travel to the film's page, or
  // open out into the lead film's wide picture. Two things with one name would
  // cancel the effect, so the others give theirs up.
  function travels() { return view.all('.poster, .bill-pic, .bill-in'); }
  document.addEventListener('click', function (e) {
    var link = e.target.closest('.lobby-a');
    var picked = link && link.closest('.lobby').querySelector('.poster');
    if (!picked) { return; }
    var name = /nobody-owes-anybody/.test(link.getAttribute('href')) ? 'marquee' : 'poster';
    travels().forEach(function (el) { el.style.viewTransitionName = el === picked ? name : 'none'; });
  });

  // ---------------------------------------------------------------- arriving
  // Back and Forward can bring a page back exactly as it was left.
  window.addEventListener('pageshow', function (e) {
    if (!e.persisted) { return; }
    travels().forEach(function (el) { el.style.viewTransitionName = ''; });
    menu(false);
  });

  // Close the menu as soon as a link in it is pressed, not when the page comes.
  document.addEventListener('click', function (e) { if (open && e.target.closest('#menu a')) { menu(false); } });
  ng.pages.onArrive(function () {
    menu(false);
    // ?teaser=ended shows what the teaser frame offers once the teaser ends.
    var ended = view.param('teaser') === 'ended';
    view.show({ teaserIdle: !ended, teaserEnded: ended });
  });
  ng.pages.arrive();
})(window.Narragate = window.Narragate || {});
