/* Narragate site behaviour: menu, song player, forms.
   Plain JavaScript, no dependencies. */
(function () {
  'use strict';

  var TRACKS = [{"id": "n1", "n": "1", "title": "Rockwood", "note": "", "film": "Nobody Owes Anybody", "src": "assets/audio/nobody-owes-anybody-01-rockwood.mp3", "len": 148}, {"id": "n2", "n": "2", "title": "The Walk up Knox Hill", "note": "", "film": "Nobody Owes Anybody", "src": "assets/audio/nobody-owes-anybody-02-the-walk-up-knox-hill.mp3", "len": 190}, {"id": "d1", "n": "1", "title": "Gritty Life", "note": "Ethan in a bar, early on: whiskey, wit and nowhere to go.", "film": "Duet", "src": "assets/audio/duet-01-gritty-life.mp3", "len": 199}, {"id": "d2", "n": "2", "title": "Words", "note": "Annie at choir rehearsal. Ethan hears her and knows.", "film": "Duet", "src": "assets/audio/duet-02-words.mp3", "len": 197}, {"id": "d3", "n": "3", "title": "We Had a Good Run", "note": "Annie records alone, for Ethan to carry to Nashville.", "film": "Duet", "src": "assets/audio/duet-03-we-had-a-good-run.mp3", "len": 204}, {"id": "d4", "n": "4", "title": "Needing Nothing More", "note": "Their first duet, at a café, just before the accident.", "film": "Duet", "src": "assets/audio/duet-04-needing-nothing-more.mp3", "len": 203}, {"id": "d5", "n": "5", "title": "Beverly", "note": "An old, unreleased love song that surfaces in rehab.", "film": "Duet", "src": "assets/audio/duet-05-beverly.mp3", "len": 230}, {"id": "d6", "n": "6", "title": "A Love So Fine", "note": "The second duet: love lasts when both can bend.", "film": "Duet", "src": "assets/audio/duet-06-a-love-so-fine.mp3", "len": 252}, {"id": "d7", "n": "7", "title": "With a Little Hope", "note": "Annie, on her own, after Ethan pulls away.", "film": "Duet", "src": "assets/audio/duet-07-with-a-little-hope.mp3", "len": 196}, {"id": "d8", "n": "8", "title": "Reputations", "note": "Ethan’s pride, and what his name has cost him.", "film": "Duet", "src": "assets/audio/duet-08-reputations.mp3", "len": 230}, {"id": "d9", "n": "9", "title": "Lookin’ Back is My Disease", "note": "Ethan counts what he wasted and who he hurt.", "film": "Duet", "src": "assets/audio/duet-09-lookin-back-is-my-disease.mp3", "len": 210}, {"id": "d10", "n": "10", "title": "Voice of an Angel", "note": "The final scene. Ethan tells Annie the truth.", "film": "Duet", "src": "assets/audio/duet-10-voice-of-an-angel.mp3", "len": 212}, {"id": "a1", "n": "1", "title": "Head in the Clouds", "note": "", "film": "Aileen", "src": "assets/audio/aileen-01-head-in-the-clouds.mp3", "len": 238}, {"id": "a2", "n": "2", "title": "Where Mermaids Sing", "note": "", "film": "Aileen", "src": "assets/audio/aileen-02-where-mermaids-sing.mp3", "len": 208}, {"id": "a3", "n": "3", "title": "Marked by Love and Shadow", "note": "", "film": "Aileen", "src": "assets/audio/aileen-03-marked-by-love-and-shadow.mp3", "len": 243}, {"id": "a4", "n": "4", "title": "Loveless Fool", "note": "", "film": "Aileen", "src": "assets/audio/aileen-04-loveless-fool.mp3", "len": 242}];
  // Song paths are relative to the site root, wherever this page's address is.
  var ROOT = (document.currentScript ? document.currentScript.src : '').split('assets/js/')[0];
  var EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

  // Where the forms post. The Worker also serves the investor form; the two
  // are told apart by the `form` field in the body.
  var ENDPOINT = 'https://api.narragate.com/';
  var params = new URLSearchParams(window.location.search);

  var store = {
    get: function (k) { try { return window.sessionStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { window.sessionStorage.setItem(k, v); } catch (e) { /* storage unavailable */ } }
  };

  // Preview switches for reviewing states that need a live server or real video:
  //   ?form=failure   ?form=sent   ?teaser=ended
  var state = {
    menu: false,
    cur: null,
    paused: false,
    t: 0,
    broken: false,
    wait: false,
    sending: false,
    sent: params.get('form') === 'sent',
    failed: params.get('form') === 'failure',
    teaserEnded: params.get('teaser') === 'ended',
    errs: {}
  };

  // The song and position the visitor left. Nothing plays on a new page until
  // they press Play, so a restored song is always paused.
  function restore() {
    var saved = null;
    try { saved = JSON.parse(store.get('ng-player') || 'null'); } catch (e) { /* ignore a bad saved value */ }
    var known = !!saved && TRACKS.some(function (t) { return t.id === saved.cur; });
    state.cur = known ? saved.cur : null;
    state.t = known && typeof saved.t === 'number' && saved.t > 0 && isFinite(saved.t) ? Math.floor(saved.t) : 0;
    state.paused = known;
    state.broken = false;
    state.wait = false;
  }
  restore();

  function all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function now() { return TRACKS.filter(function (t) { return t.id === state.cur; })[0] || null; }
  function clock(secs) { var s = secs % 60; return Math.floor(secs / 60) + ':' + (s < 10 ? '0' : '') + s; }
  function focusSoon(id) { window.setTimeout(function () { var el = document.getElementById(id); if (el) { el.focus(); } }, 60); }

  function save() {
    var n = now();
    store.set('ng-player', JSON.stringify({ cur: n ? n.id : null, paused: state.paused, t: state.t }));
  }

  function render() {
    var n = now();
    var playing = !!n && !state.paused;
    var flags = {
      menuOpen: state.menu,
      hasNow: !!n,
      nowOn: playing,
      nowOff: !!n && state.paused,
      notSent: !state.sent,
      sent: state.sent,
      failed: !state.sent && state.failed,
      sending: state.sending,
      errName: !!state.errs.name,
      errEmail: !!state.errs.email,
      errConsent: !!state.errs.consent,
      teaserIdle: !state.teaserEnded,
      teaserEnded: state.teaserEnded
    };
    all('[data-if]').forEach(function (el) { el.hidden = !flags[el.getAttribute('data-if')]; });

    all('[data-track]').forEach(function (btn) {
      var on = playing && btn.getAttribute('data-track') === state.cur;
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-label', (on ? 'Pause ' : 'Play ') + btn.getAttribute('data-title'));
      all('[data-on]', btn).forEach(function (el) { el.hidden = !on; });
      all('[data-off]', btn).forEach(function (el) { el.hidden = on; });
    });

    var text = {
      nowTitle: n ? n.title : '',
      nowFilm: !n ? '' : (state.broken ? 'This song didn’t load. Press Play to try again.' : (state.wait ? 'Loading…' : n.film)),
      nowNote: n && !state.broken && !state.wait ? n.note : '',
      nowLen: n ? clock(n.len) : ''
    };
    // Write only what changed, so a screen reader hears a new song once.
    all('[data-bind]').forEach(function (el) {
      var v = text[el.getAttribute('data-bind')];
      if (v !== undefined && el.textContent !== v) { el.textContent = v; }
    });
    all('[data-label="nowLabel"]').forEach(function (el) { el.setAttribute('aria-label', state.paused ? 'Play' : 'Pause'); });

    paintTime();
    tellSystem();

    var root = document.querySelector('.ng');
    if (root) { root.classList.toggle('has-mini', !!n); }
    all('.mini').forEach(function (el) { el.classList.toggle('broken', state.broken); });
    document.documentElement.classList.toggle('menu-open', state.menu);
    var opener = document.getElementById('menu-open');
    if (opener) { opener.setAttribute('aria-expanded', state.menu ? 'true' : 'false'); }
    all('[data-invalid]').forEach(function (el) {
      var bad = !!state.errs[el.getAttribute('data-invalid')];
      el.setAttribute('aria-invalid', bad ? 'true' : 'false');
      // Only while the message shows: a hidden one would still be read out.
      if (bad) { el.setAttribute('aria-describedby', 'err-' + el.id); } else { el.removeAttribute('aria-describedby'); }
    });
    all('[data-form] button[type="submit"]').forEach(function (btn) {
      // Not `disabled`: that would drop keyboard focus while the form sends.
      btn.setAttribute('aria-disabled', state.sending ? 'true' : 'false');
      btn.textContent = state.sending ? 'Sending…' : (btn.getAttribute('data-label') || btn.textContent);
    });
    save();
  }

  // The time and the position slider. While the visitor is moving the slider,
  // it shows where they are pointing, not where the song is.
  var seeking = false;
  function paintTime() {
    var n = now();
    var bar = document.querySelector('[data-seek]');
    if (!n || !bar) { return; }
    if (!seeking) { bar.max = n.len; bar.value = state.t; }
    var at = Number(bar.value);
    bar.disabled = state.broken;
    bar.style.setProperty('--f', n.len ? Math.min(at / n.len, 1) : 0);
    all('[data-bind="nowTime"]').forEach(function (el) { el.textContent = clock(at); });
    // Not every second while it has focus, or a screen reader would never stop.
    if (seeking || state.paused || bar !== document.activeElement || !bar.hasAttribute('aria-valuetext')) {
      bar.setAttribute('aria-valuetext', clock(at) + ' of ' + clock(n.len));
    }
  }

  // Name the song on a phone's lock screen, and let its buttons work.
  var media = window.MediaMetadata && navigator.mediaSession ? navigator.mediaSession : null;
  var POSTERS = { 'Nobody Owes Anybody': 'poster-nobody-owes-anybody', Duet: 'poster-duet', Aileen: 'poster-aileen' };
  var told = null;
  function tellSystem() {
    if (!media) { return; }
    var n = now();
    media.playbackState = !n ? 'none' : (state.paused ? 'paused' : 'playing');
    if (told === (n && n.id)) { return; }
    told = n && n.id;
    media.metadata = !n ? null : new window.MediaMetadata({
      title: n.title,
      artist: 'Narragate Entertainment',
      album: n.film,
      artwork: [{ src: ROOT + 'assets/img/' + POSTERS[n.film] + '-480.webp', sizes: '480x720', type: 'image/webp' }]
    });
  }

  function set(next) {
    for (var k in next) { if (Object.prototype.hasOwnProperty.call(next, k)) { state[k] = next[k]; } }
    render();
  }

  // ---------------------------------------------------------------- player
  // One audio element for the whole site.
  var audio = new window.Audio();
  audio.preload = 'none';
  var seekTo = 0; // where to start the song now loading, once its length is known

  function byId(id) {
    for (var i = 0; i < TRACKS.length; i++) { if (TRACKS[i].id === id) { return TRACKS[i]; } }
    return null;
  }

  // Give the element a song, to start at `at` seconds. Setting `src` again also
  // clears an earlier load error, so a song that failed can be retried.
  function load(track, at) {
    seekTo = at;
    audio.src = ROOT + track.src;
    audio.setAttribute('data-id', track.id);
  }

  // Let go of the file, so a keyboard media key cannot restart it out of sight.
  function unload() {
    seekTo = 0;
    audio.pause();
    audio.removeAttribute('src');
    audio.removeAttribute('data-id');
    audio.load();
  }

  // Say so if a song is slow to arrive, but not for a brief wait.
  var slow = 0;
  function watch() {
    window.clearTimeout(slow);
    slow = window.setTimeout(function () {
      if (state.cur && !state.paused && audio.readyState < 3) { set({ wait: true }); }
    }, 400);
  }

  function play() {
    watch();
    var p = audio.play();
    if (p && p.catch) {
      p.catch(function (err) {
        // AbortError only means a newer press replaced this one.
        if (err && err.name === 'AbortError') { return; }
        // Autoplay refused, or the file would not load. Show it as paused
        // rather than pretending something is playing.
        set({ paused: true, wait: false });
      });
    }
  }

  function start(track) {
    load(track, 0);
    seeking = false;
    set({ cur: track.id, paused: false, t: 0, broken: false, wait: false });
    play();
  }

  function pause() {
    audio.pause();
    set({ paused: true, wait: false });
  }

  function toggleTrack(id) {
    if (state.cur !== id) { start(byId(id)); return; }
    if (!state.paused) { pause(); return; }
    // The first play on this page, or a retry after an error, needs the file.
    if (audio.getAttribute('data-id') !== id || audio.error) { load(byId(id), state.t); }
    set({ paused: false, broken: false });
    play();
  }

  function toggleNow() { if (state.cur) { toggleTrack(state.cur); } }

  function film() {
    var n = now();
    return n ? TRACKS.filter(function (t) { return t.film === n.film; }) : [];
  }

  function step(dir) {
    var list = film();
    if (!list.length) { return; }
    start(list[(list.indexOf(now()) + dir + list.length) % list.length]);
  }

  // Go to a point in the song. If the file is not ready, it starts from there.
  function seek(t) {
    var n = now();
    seeking = false;
    if (!n) { return; }
    state.t = Math.max(0, Math.min(Math.floor(t), n.len));
    if (audio.getAttribute('data-id') === n.id && !audio.error) {
      if (audio.readyState > 0) { audio.currentTime = Math.min(state.t, audio.duration || state.t); } else { seekTo = state.t; }
    }
    paintTime();
    save();
  }

  function stop() {
    // The bar is about to be hidden. If focus is in it, send focus back to the
    // song's own button, or to the page if that song is not on it.
    var from = document.activeElement;
    var back = from && from.closest('.mini')
      ? (document.querySelector('[data-track="' + state.cur + '"]') || document.getElementById('main')) : null;
    unload();
    seeking = false;
    set({ cur: null, paused: false, t: 0, broken: false, wait: false });
    if (!back) { return; }
    if (back.id === 'main') { back.setAttribute('tabindex', '-1'); }
    back.focus({ preventScroll: true });
  }

  audio.addEventListener('loadedmetadata', function () {
    if (seekTo > 0 && seekTo < audio.duration) { audio.currentTime = seekTo; }
    seekTo = 0;
  });

  audio.addEventListener('timeupdate', function () {
    if (!state.cur || seekTo > 0 || audio.error) { return; }
    state.t = Math.floor(audio.currentTime);
    paintTime();
    save();
  });

  audio.addEventListener('waiting', watch);
  audio.addEventListener('playing', function () {
    window.clearTimeout(slow);
    if (state.wait) { set({ wait: false }); }
  });

  // Media keys and the browser can start or stop the audio too. Follow the
  // element as it is now, not the event, which may be out of date.
  audio.addEventListener('play', function () {
    if (state.cur && state.paused && !audio.paused) { set({ paused: false }); }
  });

  audio.addEventListener('pause', function () {
    if (state.cur && !state.paused && audio.paused && !audio.ended) { set({ paused: true, wait: false }); }
  });

  // Run on to the next song in the same film, the way an album does, and stop
  // after the last one.
  audio.addEventListener('ended', function () {
    var list = film();
    if (list.indexOf(now()) === list.length - 1) { set({ paused: true, t: 0, wait: false }); } else { step(1); }
  });

  audio.addEventListener('error', function () {
    if (state.cur) { set({ paused: true, broken: true, wait: false }); }
  });

  // Back and Forward can bring a page back exactly as it was left: menu open,
  // and showing a song the visitor has since closed or changed.
  window.addEventListener('pageshow', function (e) {
    if (!e.persisted) { return; }
    unload();
    restore();
    all('.poster').forEach(function (el) { el.style.viewTransitionName = ''; });
    set({ menu: false });
  });

  // The slider. Moving it shows the new time; letting go moves the song.
  function onSeek(e) { return e.target && e.target.hasAttribute && e.target.hasAttribute('data-seek'); }
  document.addEventListener('input', function (e) { if (onSeek(e)) { seeking = true; paintTime(); } });
  document.addEventListener('change', function (e) { if (onSeek(e)) { seek(Number(e.target.value)); } });
  // A swipe that starts on the slider but scrolls the page is not a seek: put
  // the slider back. A drag cut short by leaving the window counts as let go.
  document.addEventListener('pointercancel', function (e) { if (onSeek(e)) { seeking = false; paintTime(); } });
  document.addEventListener('focusout', function (e) { if (seeking && onSeek(e)) { seek(Number(e.target.value)); } });
  // The arrow keys move five seconds. The browser's own step is one.
  document.addEventListener('keydown', function (e) {
    var by = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5 }[e.key];
    if (!by || !onSeek(e) || e.altKey || e.ctrlKey || e.metaKey) { return; }
    e.preventDefault();
    seek(state.t + by);
    e.target.setAttribute('aria-valuetext', clock(state.t) + ' of ' + clock(now().len));
  });

  if (media) {
    [['play', function () { if (state.paused) { toggleNow(); } }], ['pause', pause],
      ['previoustrack', function () { step(-1); }], ['nexttrack', function () { step(1); }],
      ['seekto', function (d) { seek(d.seekTime); }]].forEach(function (h) {
      try { media.setActionHandler(h[0], h[1]); } catch (e) { /* this browser has no such button */ }
    });
  }

  // ---------------------------------------------------------------- posters
  // Name the poster that was picked, so it can travel to the film's page. Two
  // posters with one name would cancel the effect, so the others give theirs up.
  document.addEventListener('click', function (e) {
    var link = e.target.closest('.lobby-a');
    var picked = link && link.closest('.lobby').querySelector('.poster');
    if (picked) { all('.poster').forEach(function (el) { el.style.viewTransitionName = el === picked ? 'poster' : 'none'; }); }
  });

  // ---------------------------------------------------------------- menu
  function openMenu() { set({ menu: true }); focusSoon('menu-close'); }
  function closeMenu() { set({ menu: false }); focusSoon('menu-open'); }

  // The menu is only for narrow screens. Close it if the window grows past that.
  if (window.matchMedia) {
    var wide = window.matchMedia('(min-width: 900px)');
    var onWide = function () {
      if (!wide.matches || !state.menu) { return; }
      var inMenu = document.activeElement && document.activeElement.closest('#menu');
      set({ menu: false });
      if (inMenu) { document.querySelector('.hdr .logo').focus(); }
    };
    if (wide.addEventListener) { wide.addEventListener('change', onWide); } else if (wide.addListener) { wide.addListener(onWide); }
  }

  var actions = {
    openMenu: openMenu,
    closeMenu: closeMenu,
    toggleNow: toggleNow,
    prev: function () { step(-1); },
    next: function () { step(1); },
    stop: stop
  };

  document.addEventListener('click', function (e) {
    var act = e.target.closest('[data-act]');
    if (act && actions[act.getAttribute('data-act')]) { actions[act.getAttribute('data-act')](); return; }
    var track = e.target.closest('[data-track]');
    if (track) { toggleTrack(track.getAttribute('data-track')); return; }
    // Do not play over a video that is about to open in another tab.
    if (e.target.closest('a[href*="youtube.com/"]') && state.cur && !state.paused) { pause(); }
  });

  document.addEventListener('keydown', function (e) {
    var sheet = document.getElementById('menu');
    if (!state.menu || !sheet) { return; }
    if (e.key === 'Escape') { e.preventDefault(); closeMenu(); return; }
    if (e.key !== 'Tab') { return; }
    var f = all('a[href], button', sheet);
    if (!f.length) { return; }
    var first = f[0];
    var last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  // ---------------------------------------------------------------- forms
  // Submissions post to a Cloudflare Worker, which records them in KV and
  // emails the notification. The confirmation is shown only on a 2xx.
  function checkSoon(key, bad) {
    window.setTimeout(function () {
      if (state.sent) { return; }
      var next = {};
      for (var k in state.errs) { if (Object.prototype.hasOwnProperty.call(state.errs, k)) { next[k] = state.errs[k]; } }
      next[key] = bad;
      set({ errs: next });
    }, 180);
  }
  // Browsers scroll to a text box's cursor, not to the whole box, which can
  // leave most of it behind the bars. Bring all of it into view.
  document.addEventListener('focusin', function (e) {
    var el = e.target;
    if (el.tagName !== 'TEXTAREA') { return; }
    window.setTimeout(function () { if (document.activeElement === el) { el.scrollIntoView({ block: 'nearest' }); } }, 0);
  });
  document.addEventListener('focusout', function (e) {
    var el = e.target;
    if (!el || !el.getAttribute) { return; }
    var kind = el.getAttribute('data-blur');
    if (kind === 'name') { checkSoon('name', !el.value.trim()); }
    if (kind === 'email') { checkSoon('email', !EMAIL_RE.test(el.value.trim())); }
  });
  document.addEventListener('change', function (e) {
    if (e.target.name === 'consent' && e.target.checked && state.errs.consent) { checkSoon('consent', false); }
  });
  document.addEventListener('submit', function (e) {
    var form = e.target;
    if (!form.hasAttribute('data-form')) { return; }
    e.preventDefault();
    if (state.sending || state.sent) { return; }
    var f = form.elements;
    var next = {
      name: !f.fullname.value.trim(),
      email: !EMAIL_RE.test(f.email.value.trim()),
      consent: f.consent ? !f.consent.checked : false
    };
    if (next.name || next.email || next.consent) {
      set({ errs: next, failed: false });
      focusSoon(next.name ? 'fullname' : (next.email ? 'email' : 'consent'));
      return;
    }
    send(form, f);
  });

  function focusSent() {
    window.setTimeout(function () {
      var el = document.getElementById('sent');
      if (!el) { return; }
      el.focus({ preventScroll: true });
      var panel = el.closest('.panel');
      if (panel) { panel.scrollIntoView({ block: 'nearest' }); }
    }, 60);
  }

  function send(form, f) {
    var payload = {
      form: form.getAttribute('data-form') || 'contact',
      fullname: f.fullname.value.trim(),
      email: f.email.value.trim(),
      consent: f.consent ? !!f.consent.checked : true,
      website: f.website ? f.website.value : '',
      token: tokenFor(form)
    };
    ['org', 'role', 'message'].forEach(function (k) {
      if (f[k]) { payload[k] = f[k].value.trim(); }
    });

    set({ sending: true, failed: false, errs: {} });

    // Give up after 30 seconds rather than leave the button on "Sending…".
    var stopper = window.AbortController ? new window.AbortController() : null;
    var timer = window.setTimeout(function () { if (stopper) { stopper.abort(); } }, 30000);

    window.fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: stopper ? stopper.signal : undefined
    }).then(function (res) {
      return res.json().then(function (out) { return !!out && out.ok === true && res.ok; }, function () { return res.ok; });
    }).then(function (ok) {
      window.clearTimeout(timer);
      if (ok) {
        set({ sending: false, sent: true, failed: false, errs: {} });
        focusSent();
      } else {
        fail(form);
      }
    }).catch(function () {
      window.clearTimeout(timer);
      fail(form);
    });
  }

  function fail(form) {
    set({ sending: false, sent: false, failed: true });
    resetChallenge(form);
    window.setTimeout(function () {
      var el = form.querySelector('[data-if="failed"] .err');
      if (el && el.scrollIntoView) { el.scrollIntoView({ block: 'nearest' }); }
    }, 60);
  }

  // Turnstile renders into [data-challenge] and writes its token into a
  // hidden input named cf-turnstile-response. A token is single-use, so a
  // failed attempt must reset the widget before the visitor retries.
  function tokenFor(form) {
    var el = form.querySelector('[name="cf-turnstile-response"]');
    return el ? el.value : '';
  }

  function resetChallenge(form) {
    var box = form.querySelector('[data-challenge]');
    if (box && window.turnstile && window.turnstile.reset) {
      try { window.turnstile.reset(box); } catch (e) { /* widget not ready */ }
    }
  }

  // The Play label replaces a song button's text for screen readers, so point
  // to the line that describes the song.
  all('[data-track]').forEach(function (btn) {
    var ids = [];
    all('.meta, .trk-d', btn).forEach(function (el, i) {
      if (!el.textContent) { return; }
      el.id = 'note-' + btn.getAttribute('data-track') + (i ? '-' + i : '');
      ids.push(el.id);
    });
    if (ids.length) { btn.setAttribute('aria-describedby', ids.join(' ')); }
  });

  // A link can say what it is about, as in contact.html?about=table-read. That
  // starts the message, so Howard's email shows the subject. The visitor sees
  // the text and can change or delete it.
  var ABOUT = {
    'table-read': 'Please let me know when the date and venue are set for the Nobody Owes Anybody table read.',
    duet: 'I’m interested in Duet.'
  };
  var about = params.get('about');
  var box = document.getElementById('message');
  if (box && !box.value && Object.prototype.hasOwnProperty.call(ABOUT, about)) { box.value = ABOUT[about]; }

  render();
})();
