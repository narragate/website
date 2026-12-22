/* The scene: a song, full screen. The film's art, the song's title and what
   happens while it plays. The light on the picture follows how loud the song is,
   and the slider is drawn from the same readings, the way a film print carries
   its sound as a shape along the edge of the picture. */
(function (ng) {
  'use strict';

  var view = ng.view;
  var player = ng.player;
  var songs = ng.songs;

  // Browsers without <dialog> keep the bar and never see a way in here.
  var able = !!window.HTMLDialogElement;
  if (!able) { document.documentElement.classList.add('no-scene'); }

  var ICON = {
    prev: '<path d="M18 6.5l-8 5.5 8 5.5z"></path><path d="M7 6.5v11"></path>',
    next: '<path d="M6 6.5l8 5.5-8 5.5z"></path><path d="M17 6.5v11"></path>',
    close: '<path d="M6 6l12 12M18 6L6 18"></path>',
    pause: '<path d="M9 6v12M15 6v12"></path>'
  };
  function icon(name) {
    return '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">' + ICON[name] + '</svg>';
  }
  // On a phone, offer its own share sheet.
  var SHARE = navigator.share && view.media('(pointer: coarse)') ? 'Share' : 'Copy link';
  var HTML =
    '<div class="scene-art" aria-hidden="true"></div>' +
    '<div class="scene-veil" aria-hidden="true"></div><div class="scene-shade" aria-hidden="true"></div>' +
    '<div class="scene-in">' +
      '<div class="scene-top"><a class="lk-q lk-b lead it" data-bind="sceneFilm"></a>' +
        '<button class="pb bare" type="button" aria-label="Close full screen" data-act="closeScene">' + icon('close') + '</button></div>' +
      '<div class="scene-say" role="status" aria-atomic="false"><h2 class="scene-title" id="scene-title" data-bind="nowTitle"></h2><p class="scene-note lead" data-bind="sceneNote"></p></div>' +
      '<div class="scene-ctl">' +
        '<div class="reel"><svg viewBox="0 0 1000 48" preserveAspectRatio="none" aria-hidden="true"><path></path></svg>' +
          '<svg class="reel-done" viewBox="0 0 1000 48" preserveAspectRatio="none" aria-hidden="true"><path></path></svg>' +
          '<input class="reel-in" type="range" min="0" max="1" step="1" value="0" aria-label="Position in the song" data-seek></div>' +
        '<div class="scene-row"><span class="meta time"><span class="vh">Time elapsed </span><span data-bind="nowTime"></span><span aria-hidden="true"> / <span data-bind="nowLen"></span></span></span>' +
          '<div class="scene-keys"><button class="pb bare" type="button" aria-label="Previous song" data-act="prev">' + icon('prev') + '</button>' +
          '<button class="scene-play" type="button" data-label="nowLabel" data-act="toggleNow"><span data-if="nowOn" hidden>' + icon('pause') + '</span>' +
            '<span data-if="nowOff" hidden><svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"></path></svg></span></button>' +
          '<button class="pb bare" type="button" aria-label="Next song" data-act="next">' + icon('next') + '</button></div>' +
          '<button class="lk-q lk-b meta scene-link" type="button" data-act="shareSong">' + SHARE + '</button></div>' +
        '<span class="vh" role="status" data-said></span>' +
      '</div>' +
    '</div>';

  var scene = null;
  var linked = false; // opened by a song link, not by a button on the page
  var pageTitle = ''; // the page's own title, while the scene shows the song's
  function part(sel) { return scene.querySelector(sel); }

  function build() {
    if (scene || !able) { return; }
    scene = document.createElement('dialog');
    scene.className = 'scene';
    scene.setAttribute('aria-labelledby', 'scene-title');
    scene.setAttribute('tabindex', '-1');
    scene.innerHTML = HTML;
    document.querySelector('.ng').appendChild(scene);
    scene.addEventListener('cancel', function (e) { e.preventDefault(); close(); });
    // Chrome closes a dialog itself on a second Escape, or on one before the
    // visitor has touched the page, so tidy up however it closed.
    scene.addEventListener('close', tidy);
    ['pointermove', 'pointerdown', 'keydown', 'focusin'].forEach(function (k) { scene.addEventListener(k, stir); });
    scene.addEventListener('keydown', keys);
    // controls.js reads the finger or mouse on the slider, so keep the slider's
    // own handling out of it. It still answers the keyboard and screen readers.
    ['mousedown', 'touchstart'].forEach(function (k) { part('.reel').addEventListener(k, function (e) { e.preventDefault(); }, { passive: false }); });
    // The film's name, on that film's own page: step out of the way.
    part('.scene-top a').addEventListener('click', function () { if (this.pathname === window.location.pathname) { shut(); } });
    ng.controls.paint();
    dress();
  }

  // Left and right move through the song from anywhere in the scene. Space plays
  // and pauses it, unless a control has the focus and may want the key itself.
  function keys(e) {
    if (e.altKey || e.ctrlKey || e.metaKey) { return; }
    if (e.key === ' ' && e.target === scene) { e.preventDefault(); player.toggle(); return; }
    if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !e.target.hasAttribute('data-seek')) {
      e.preventDefault();
      player.seek(player.time() + (e.key === 'ArrowLeft' ? -5 : 5));
    }
  }

  // ---------------------------------------------------------------- the song's shape
  // Two readings a second for every song, each one digit in base 36. Made by
  // tools/loudness.py.
  var loud = null;
  function readings(song) {
    if (!loud) {
      loud = {};
      window.fetch(view.root + 'assets/js/loudness.json' + view.stamp).then(function (r) { return r.json(); }).then(function (found) {
        Object.keys(found).forEach(function (id) { loud[id] = found[id].split('').map(function (c) { return parseInt(c, 36) / 35; }); });
        drawn = null;
        dress();
      }).catch(function () { /* the scene still works, with an even light and a plain line */ });
    }
    return loud[song.id] || null;
  }

  function outline(list) {
    if (!list) { return 'M0 23h1000v2H0z'; }
    var top = '';
    var low = '';
    list.forEach(function (v, i) {
      var x = (1000 * i / (list.length - 1)).toFixed(1);
      var h = Math.max(0.6, Math.pow(v, 1.7) * 23);
      top += (i ? 'L' : 'M') + x + ' ' + (24 - h).toFixed(1);
      low = 'L' + x + ' ' + (24 + h).toFixed(1) + low;
    });
    return top + low + 'Z';
  }

  // The film's picture, which fades in once it has arrived.
  function hang(film) {
    var wide = view.root + 'assets/img/' + film.wide;
    var tall = view.root + 'assets/img/' + film.tall;
    part('.scene-art').innerHTML = '<picture>' +
      '<source media="(orientation: landscape)" type="image/avif" srcset="' + wide + '.avif"><source media="(orientation: landscape)" srcset="' + wide + '.webp">' +
      '<source type="image/avif" srcset="' + tall + '.avif"><img alt="" decoding="async"></picture>';
    var img = part('.scene-art img');
    img.addEventListener('load', function () { img.classList.add('in'); });
    img.src = tall + '.webp';
  }

  // Put the current song's film, art and shape on the scene.
  var drawn = null; // the song whose shape is drawn
  var named = null; // the song whose title is up
  function dress() {
    var song = player.song();
    if (!scene || !song) { return; }
    var film = songs.film(song);
    if (scene.open) { document.title = song.title + ', from ' + song.film + ' | Narragate Entertainment'; }
    if (scene.getAttribute('data-film') !== film.key) {
      scene.setAttribute('data-film', film.key);
      hang(film);
      part('.scene-top a').href = view.root + film.page;
    }
    if (drawn !== song) {
      var d = outline(readings(song));
      view.all('.reel path', scene).forEach(function (el) { el.setAttribute('d', d); });
      drawn = song;
    }
    if (named !== song) {
      if (named && scene.open) {
        var say = part('.scene-say');
        say.classList.remove('new');
        void say.offsetWidth; // restart the fade for the new title
        say.classList.add('new');
      }
      named = song;
    }
  }

  // ---------------------------------------------------------------- the light
  // Four times a second, move the light toward the song's loudness. The
  // stylesheet eases between steps, so it breathes and never flickers.
  var beat = 0;
  var REST = 0.3; // where the stylesheet's own light sits on this scale
  var level = REST;
  function light() {
    var on = !!scene && scene.open && player.playing() && !view.calm();
    if (scene) { scene.classList.toggle('paused', !player.playing()); }
    if (on && !beat) { beat = window.setInterval(shine, 250); }
    if (on || !beat) { return; }
    window.clearInterval(beat);
    beat = 0;
    // Back to an even light, so a pause in a quiet moment is not left in the dark.
    level = REST;
    part('.scene-veil').style.opacity = '';
  }
  function shine() {
    var song = player.song();
    var list = song && loud && loud[song.id];
    if (!list) { return; }
    var range = span(song, list);
    var v = list[Math.min(list.length - 1, Math.floor(player.now() * 2))];
    var want = Math.max(0, Math.min(1, (v - range[0]) / Math.max(0.05, range[1] - range[0])));
    level += (want - level) * 0.25;
    part('.scene-veil').style.opacity = (0.46 - 0.34 * level).toFixed(3);
  }
  // A song's usual quiet and usual loud, so a gentle song lights up as much as a
  // big one does.
  var spans = {};
  function span(song, list) {
    if (!spans[song.id]) {
      var sorted = list.slice().sort(function (a, b) { return a - b; });
      spans[song.id] = [sorted[Math.floor(sorted.length * 0.1)], sorted[Math.floor(sorted.length * 0.9)]];
    }
    return spans[song.id];
  }

  // With a mouse, the controls step back while the song plays and return the
  // moment anything moves.
  var idle = 0;
  function stir() {
    still();
    if (view.calm() || !view.media('(hover: hover)')) { return; }
    idle = window.setTimeout(function () {
      var on = document.activeElement;
      // Not while the pointer rests on a control or the keyboard is on one.
      var busy = part('.scene-ctl').matches(':hover') || part('.scene-top').matches(':hover') ||
        (on && on !== scene && scene.contains(on) && on.matches(':focus-visible'));
      if (busy) { stir(); } else if (scene.open && player.playing()) { scene.classList.add('idle'); }
    }, 4000);
  }
  function still() { window.clearTimeout(idle); scene.classList.remove('idle'); }

  // ---------------------------------------------------------------- in and out
  // `e` is the click that asked for it, if there was one.
  function open(e) {
    if (!able || !player.song()) { return; }
    build();
    if (scene.open) { return; }
    tidy(); // if it has only just closed
    pageTitle = document.title;
    linked = !e;
    scene.showModal();
    document.documentElement.classList.add('scene-open');
    // After a tap or a click, focus the scene itself. From the keyboard, or from
    // a link that waits for Play, focus Play.
    (e && e.detail ? scene : part('.scene-play')).focus();
    dress();
    light();
    stir();
  }

  // Fade out, then close. `shut` closes at once.
  function close() {
    if (!scene || !scene.open || scene.classList.contains('leaving')) { return; }
    if (view.calm()) { shut(); return; }
    scene.classList.add('leaving');
    window.setTimeout(function () { if (scene.classList.contains('leaving')) { shut(); } }, 320);
  }
  function shut() {
    if (scene && scene.open) { scene.close(); tidy(); }
  }
  function tidy() {
    var html = document.documentElement;
    if (scene.open || !html.classList.contains('scene-open')) { return; }
    html.classList.remove('scene-open');
    document.title = pageTitle;
    scene.classList.remove('leaving');
    // Focus goes back to whatever opened the scene. A link from outside opened
    // it with nothing to go back to, so go to the song on the page.
    var row = linked && player.song() && document.querySelector('[data-track="' + player.song().id + '"]');
    if (row) {
      row.scrollIntoView({ block: 'center', behavior: 'instant' });
      row.focus({ preventScroll: true });
    }
    still();
    light();
  }

  view.on('openScene', function (el, e) {
    // The song's title in the bar opens the scene too, but cannot hold the focus.
    // Give it to the button beside it, where it returns when the scene closes.
    if (el.tagName !== 'BUTTON') { document.querySelector('.mini button[data-act="openScene"]').focus({ preventScroll: true }); }
    open(e);
  });
  view.on('closeScene', close);
  document.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-scene]');
    if (!btn) { return; }
    var song = songs.byId(btn.getAttribute('data-scene'));
    if (player.song() !== song || !player.playing()) { player.toggle(song); }
    open(e);
  });

  // ---------------------------------------------------------------- song links
  var saying = 0;
  function told(btn, done) {
    btn.textContent = done ? 'Copied' : 'Not copied';
    part('[data-said]').textContent = done ? 'Link copied' : 'The link was not copied';
    window.clearTimeout(saying);
    saying = window.setTimeout(function () { btn.textContent = SHARE; part('[data-said]').textContent = ''; }, 2400);
  }
  view.on('shareSong', function (btn) {
    var song = player.song();
    var link = 'https://narragate.com/music.html?song=' + songs.slug(song);
    if (SHARE === 'Share') {
      navigator.share({ title: song.title + ', from ' + song.film, url: link }).catch(function () { /* they changed their mind */ });
      return;
    }
    if (!navigator.clipboard) { told(btn, false); return; }
    navigator.clipboard.writeText(link).then(function () { told(btn, true); }, function () { told(btn, false); });
  });

  // music.html?song=words opens that song. A browser will not start sound by
  // itself, so the scene waits for Play. Only for someone following the link: on
  // the way back through the history, leave the visitor's own song alone.
  function fromLink(swapped) {
    var how = window.performance && performance.getEntriesByType ? performance.getEntriesByType('navigation')[0] : null;
    if (swapped || (how && how.type === 'back_forward')) { return; }
    var song = songs.bySlug(view.param('song'));
    if (!song || player.playing()) { return; }
    if (player.song() !== song) { player.cue(song); }
    open();
  }

  // ---------------------------------------------------------------- following along
  // Get the picture and the readings ready soon after a song starts, so they are
  // there when the scene opens. The song's own file goes first. Not for someone
  // who has asked their browser to save data.
  var thrifty = !!navigator.connection && navigator.connection.saveData;
  var ready = 0;
  var was = false;
  player.on('change', function () {
    // Never hide the controls from someone who now needs them.
    if (scene && scene.open && player.playing() !== was) { if (was) { still(); } else { stir(); } }
    was = player.playing();
    if (!scene && !thrifty && player.playing() && !ready) { ready = window.setTimeout(build, 1200); }
    if (!player.song()) { shut(); }
    dress();
    light();
  });
  ng.pages.onLeave(shut);
  ng.pages.onArrive(fromLink);
})(window.Narragate = window.Narragate || {});
