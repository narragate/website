/* The player as the page shows it: song buttons, the bar at the bottom, and the
   position sliders in the bar and in the scene. */
(function (ng) {
  'use strict';

  var view = ng.view;
  var player = ng.player;
  var songs = ng.songs;

  function paint() {
    var song = player.song();
    var playing = player.playing();
    var trouble = player.broken() ? 'This song didn’t load. Press Play to try again.' : (player.waiting() ? 'Loading…' : '');

    view.show({ hasNow: !!song, nowOn: playing, nowOff: !!song && !playing });
    view.all('[data-track]').forEach(function (btn) {
      var on = playing && btn.getAttribute('data-track') === song.id;
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-label', (on ? 'Pause ' : 'Play ') + btn.getAttribute('data-title'));
      view.all('[data-on]', btn).forEach(function (el) { el.hidden = !on; });
      view.all('[data-off]', btn).forEach(function (el) { el.hidden = on; });
    });
    view.write({
      nowTitle: song ? song.title : '',
      nowFilm: song ? trouble || song.film : '',
      nowNote: song && !trouble ? song.note : '',
      nowLen: song ? view.clock(song.len) : '',
      sceneFilm: song ? song.film : '',
      sceneNote: song ? trouble || song.note : ''
    });
    view.all('[data-label="nowLabel"]').forEach(function (el) { el.setAttribute('aria-label', playing ? 'Pause' : 'Play'); });
    var site = document.querySelector('.ng');
    if (site) { site.classList.toggle('has-mini', !!song); }
    view.all('.mini').forEach(function (el) { el.classList.toggle('broken', player.broken()); });
    paintTime();
  }

  // ---------------------------------------------------------------- sliders
  // While the visitor is moving a slider, every slider shows where they are
  // pointing, not where the song is.
  var aiming = false;
  var aim = 0;
  var said = null; // the song the sliders last spoke about
  function paintTime() {
    var song = player.song();
    if (!song) { return; }
    var at = aiming ? aim : player.time();
    var news = said !== song;
    said = song;
    view.all('[data-seek]').forEach(function (bar) {
      bar.max = song.len;
      if (Number(bar.value) !== at) { bar.value = at; }
      // A slider that is switched off drops the focus, so hand it to Play first.
      if (player.broken() && bar === document.activeElement) { bar.closest('.mini, .scene').querySelector('[data-act="toggleNow"]').focus(); }
      bar.disabled = player.broken();
      (bar.closest('.reel') || bar).style.setProperty('--f', song.len ? Math.min(at / song.len, 1) : 0);
      // Not every second while it has focus, or a screen reader would never stop.
      if (news || aiming || !player.playing() || bar !== document.activeElement || !bar.hasAttribute('aria-valuetext')) { say(bar, at); }
    });
    view.write({ nowTime: view.clock(at) });
  }
  function say(bar, at) { bar.setAttribute('aria-valuetext', view.clock(at) + ' of ' + view.clock(player.song().len)); }
  function point(at) { aiming = true; aim = at; paintTime(); }
  function letGo(at) { aiming = false; player.seek(at); }
  function giveUp() { aiming = false; paintTime(); }

  // Moving a slider shows the new time; letting go moves the song.
  function isSlider(e) { return !!e.target && !!e.target.hasAttribute && e.target.hasAttribute('data-seek'); }
  document.addEventListener('input', function (e) { if (isSlider(e)) { point(Number(e.target.value)); } });
  document.addEventListener('change', function (e) { if (isSlider(e)) { letGo(Number(e.target.value)); } });
  // A swipe that starts on the slider but scrolls the page is not a seek: put
  // the slider back. A drag cut short by leaving the window counts as let go.
  document.addEventListener('pointercancel', function (e) { if (isSlider(e)) { giveUp(); } });
  document.addEventListener('focusout', function (e) { if (aiming && isSlider(e)) { letGo(Number(e.target.value)); } });
  // The arrow keys move five seconds. The browser's own step is one.
  document.addEventListener('keydown', function (e) {
    var by = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5 }[e.key];
    if (!by || !isSlider(e) || e.altKey || e.ctrlKey || e.metaKey) { return; }
    e.preventDefault();
    player.seek(player.time() + by);
    say(e.target, player.time());
  });

  // The slider in the scene has no handle to grab, and phones differ on whether
  // a tap on a bare track counts. So a finger or mouse anywhere on it is read
  // here, and the real slider underneath serves the keyboard and screen readers.
  var held = null; // the slider being moved, and the finger moving it
  function under(e) {
    var box = held.reel.getBoundingClientRect();
    // No width: the scene closed under the finger.
    return box.width ? Math.round(Math.max(0, Math.min(1, (e.clientX - box.left) / box.width)) * player.song().len) : null;
  }
  function drop() { if (held) { held = null; giveUp(); } }
  function follow(e, then) {
    if (!held || e.pointerId !== held.finger) { return; }
    var at = player.song() ? under(e) : null;
    if (at === null) { drop(); return; }
    then(at);
  }
  document.addEventListener('pointerdown', function (e) {
    var reel = e.target.closest('.reel');
    if (!reel || held || e.button || e.ctrlKey || !player.song() || player.broken()) { return; }
    held = { reel: reel, finger: e.pointerId };
    try { reel.setPointerCapture(e.pointerId); } catch (err) { /* the drag still works over the slider */ }
    follow(e, point);
  });
  document.addEventListener('pointermove', function (e) {
    // The button came up somewhere we did not hear about.
    if (held && e.pointerId === held.finger && !e.buttons) { drop(); return; }
    follow(e, point);
  });
  document.addEventListener('pointerup', function (e) {
    follow(e, function (at) { held = null; letGo(at); });
  });
  ['pointercancel', 'lostpointercapture'].forEach(function (k) {
    document.addEventListener(k, function (e) { if (held && e.pointerId === held.finger) { drop(); } });
  });

  // ---------------------------------------------------------------- buttons
  view.on('toggleNow', function () { player.toggle(); });
  view.on('prev', function () { player.step(-1); });
  view.on('next', function () { player.step(1); });
  view.on('stop', function () {
    // The bar is about to be hidden. If focus is in it, send focus back to the
    // song's own button, or to the page if that song is not on it.
    var from = document.activeElement;
    var back = from && from.closest('.mini')
      ? (document.querySelector('[data-track="' + player.song().id + '"]') || document.getElementById('main')) : null;
    player.close();
    if (!back) { return; }
    if (back.id === 'main') { back.setAttribute('tabindex', '-1'); }
    back.focus({ preventScroll: true });
  });
  document.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-track]');
    if (btn) { player.toggle(songs.byId(btn.getAttribute('data-track'))); return; }
    // Do not play over a video that is about to open in another tab.
    if (e.target.closest('a[href*="youtube.com/"]') && player.playing()) { player.pause(); }
  });

  // A song button is labelled "Play Words", which replaces its text for screen
  // readers, so point to the line that describes the song.
  function describe() {
    view.all('[data-track]').forEach(function (btn) {
      var ids = [];
      view.all('.meta, .trk-d', btn).forEach(function (el, i) {
        if (!el.textContent) { return; }
        el.id = 'note-' + btn.getAttribute('data-track') + (i ? '-' + i : '');
        ids.push(el.id);
      });
      if (ids.length) { btn.setAttribute('aria-describedby', ids.join(' ')); }
    });
  }

  // A new song ends any move that was under way on the old one.
  var last = player.song();
  player.on('change', function () {
    if (player.song() !== last) { last = player.song(); aiming = false; held = null; }
    paint();
  });
  player.on('time', paintTime);
  ng.pages.onArrive(function () { describe(); paint(); });

  ng.controls = { paint: paint };
})(window.Narragate = window.Narragate || {});
