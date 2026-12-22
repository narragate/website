/* The player: one song at a time, for the whole site. It owns the sound and the
   position and tells its listeners when something changes. It never touches the
   page: controls.js and scene.js show it. */
(function (ng) {
  'use strict';

  var songs = ng.songs;
  var view = ng.view;
  var KEY = 'ng-player';

  var song = null;
  var paused = false;
  var time = 0;
  var broken = false; // the file did not load
  var waiting = false; // the file is slow to arrive

  var store = {
    get: function () { try { return JSON.parse(window.sessionStorage.getItem(KEY) || 'null'); } catch (e) { return null; } },
    set: function (v) { try { window.sessionStorage.setItem(KEY, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } }
  };
  function save() { store.set({ cur: song ? song.id : null, paused: paused, t: time }); }

  var listeners = { change: [], time: [] };
  function tell(what) { listeners[what].forEach(function (fn) { fn(); }); }
  function changed() { tellSystem(); save(); tell('change'); }

  // One audio element for the whole site.
  var audio = new window.Audio();
  audio.preload = 'none';
  var seekTo = 0; // where to start the song now loading, once its length is known

  // Give the element a song, to start at `at` seconds. Setting `src` again also
  // clears an earlier load error, so a song that failed can be retried.
  function load(at) {
    seekTo = at;
    audio.src = view.root + song.src;
    audio.setAttribute('data-id', song.id);
  }
  function loaded() { return audio.getAttribute('data-id') === song.id && !audio.error; }

  // Let go of the file, so a keyboard media key cannot restart it out of sight.
  function unload() {
    seekTo = 0;
    audio.pause();
    audio.removeAttribute('src');
    audio.removeAttribute('data-id');
    audio.load();
  }

  // Say so if a song is slow to arrive, but not for a brief wait. Go by whether
  // the song is moving: after a jump, Safari can play on while still reporting
  // that it is short of data, and never announce that it has caught up.
  var slow = 0;
  var stuckAt = 0;
  function watch() {
    window.clearTimeout(slow);
    stuckAt = audio.currentTime;
    slow = window.setTimeout(function () {
      if (song && !paused && audio.readyState < 3 && audio.currentTime === stuckAt) { waiting = true; changed(); }
    }, 400);
  }
  function arrived() {
    window.clearTimeout(slow);
    if (waiting) { waiting = false; changed(); }
  }

  function run() {
    watch();
    var p = audio.play();
    if (p && p.catch) {
      p.catch(function (err) {
        // AbortError only means a newer press replaced this one.
        if (err && err.name === 'AbortError') { return; }
        // Autoplay refused, or the file would not load. Show it as paused
        // rather than pretending something is playing.
        paused = true;
        waiting = false;
        changed();
      });
    }
  }

  // Show a song without playing it, at its start.
  function cue(next) {
    unload();
    song = next;
    paused = true;
    time = 0;
    broken = false;
    waiting = false;
    changed();
  }

  function start(next) {
    song = next;
    paused = false;
    time = 0;
    broken = false;
    waiting = false;
    load(0);
    changed();
    run();
  }

  function pause() {
    audio.pause();
    paused = true;
    waiting = false;
    changed();
  }

  function resume() {
    // The first play on this page, or a retry after an error, needs the file.
    if (!loaded()) { load(time); }
    paused = false;
    broken = false;
    changed();
    run();
  }

  function toggle(next) {
    if (next && next !== song) { start(next); return; }
    if (!song) { return; }
    if (paused) { resume(); } else { pause(); }
  }

  function step(by) {
    if (!song) { return; }
    var list = songs.inFilm(song);
    start(list[(list.indexOf(song) + by + list.length) % list.length]);
  }

  // Go to a point in the song. If the file is not ready, it starts from there.
  function seek(to) {
    if (!song) { return; }
    time = Math.max(0, Math.min(Math.floor(to), song.len));
    if (loaded()) {
      if (audio.readyState > 0) { audio.currentTime = Math.min(time, audio.duration || time); } else { seekTo = time; }
    }
    save();
    tell('time');
  }

  function close() {
    unload();
    song = null;
    paused = false;
    time = 0;
    broken = false;
    waiting = false;
    changed();
  }

  // The song and position the visitor left. Nothing plays on a newly loaded
  // page until they press Play, so a restored song is always paused.
  function restore() {
    var saved = store.get();
    song = saved ? songs.byId(saved.cur) : null;
    time = song && typeof saved.t === 'number' && saved.t > 0 && isFinite(saved.t) ? Math.floor(saved.t) : 0;
    paused = !!song;
    broken = false;
    waiting = false;
  }

  audio.addEventListener('loadedmetadata', function () {
    if (seekTo > 0 && seekTo < audio.duration) { audio.currentTime = seekTo; }
    seekTo = 0;
  });
  audio.addEventListener('timeupdate', function () {
    if (!song || seekTo > 0 || audio.error) { return; }
    time = Math.floor(audio.currentTime);
    if (waiting && !audio.seeking && audio.currentTime !== stuckAt) { arrived(); }
    save();
    tell('time');
  });
  audio.addEventListener('waiting', watch);
  audio.addEventListener('playing', arrived);
  // Media keys and the browser can start or stop the audio too. Follow the
  // element as it is now, not the event, which may be out of date.
  audio.addEventListener('play', function () {
    if (song && paused && !audio.paused) { paused = false; changed(); }
  });
  audio.addEventListener('pause', function () {
    if (song && !paused && audio.paused && !audio.ended) { paused = true; waiting = false; changed(); }
  });
  // Run on to the next song in the same film, the way an album does, and stop
  // after the last one.
  audio.addEventListener('ended', function () {
    if (!song) { return; }
    var list = songs.inFilm(song);
    if (list.indexOf(song) < list.length - 1) { step(1); return; }
    paused = true;
    time = 0;
    waiting = false;
    changed();
  });
  audio.addEventListener('error', function () {
    if (!song) { return; }
    paused = true;
    broken = true;
    waiting = false;
    changed();
  });

  // Back and Forward can bring a page back exactly as it was left, showing a
  // song the visitor has since closed or changed.
  window.addEventListener('pageshow', function (e) {
    if (e.persisted) { unload(); restore(); changed(); }
  });

  // Name the song on a phone's lock screen, and let its buttons work.
  var system = window.MediaMetadata && navigator.mediaSession ? navigator.mediaSession : null;
  var told = null;
  function tellSystem() {
    if (!system) { return; }
    system.playbackState = !song ? 'none' : (paused ? 'paused' : 'playing');
    if (told === song) { return; }
    told = song;
    system.metadata = !song ? null : new window.MediaMetadata({
      title: song.title,
      artist: 'Narragate Entertainment',
      album: song.film,
      artwork: [{ src: view.root + 'assets/img/' + songs.film(song).poster, sizes: '480x720', type: 'image/webp' }]
    });
  }
  if (system) {
    [['play', function () { if (song && paused) { resume(); } }], ['pause', function () { if (song) { pause(); } }],
      ['previoustrack', function () { step(-1); }], ['nexttrack', function () { step(1); }],
      ['seekto', function (d) { seek(d.seekTime); }]].forEach(function (h) {
      try { system.setActionHandler(h[0], h[1]); } catch (e) { /* this browser has no such button */ }
    });
  }

  restore();
  tellSystem();

  ng.player = {
    song: function () { return song; },
    playing: function () { return !!song && !paused; },
    time: function () { return time; },
    // The exact position, for the light in the scene.
    now: function () { return song && loaded() ? audio.currentTime : time; },
    broken: function () { return broken; },
    waiting: function () { return waiting; },
    toggle: toggle,
    cue: cue,
    pause: pause,
    step: step,
    seek: seek,
    close: close,
    on: function (what, fn) { listeners[what].push(fn); }
  };
})(window.Narragate = window.Narragate || {});
