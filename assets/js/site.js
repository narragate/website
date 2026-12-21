/* Narragate site behaviour: menu, song player, forms.
   Plain JavaScript, no dependencies. */
(function () {
  'use strict';

  var TRACKS = [{"id": "d1", "n": "1", "title": "Gritty Life", "note": "Ethan in a bar, early on: whiskey, wit and nowhere to go.", "film": "Duet", "src": "assets/audio/duet-01-gritty-life.mp3"}, {"id": "d2", "n": "2", "title": "Words", "note": "Annie at choir rehearsal. Ethan hears her and knows.", "film": "Duet", "src": "assets/audio/duet-02-words.mp3"}, {"id": "d3", "n": "3", "title": "We Had a Good Run", "note": "Annie records alone, for Ethan to carry to Nashville.", "film": "Duet", "src": "assets/audio/duet-03-we-had-a-good-run.mp3"}, {"id": "d4", "n": "4", "title": "Needing Nothing More", "note": "Their first duet, at a café, just before the accident.", "film": "Duet", "src": "assets/audio/duet-04-needing-nothing-more.mp3"}, {"id": "d5", "n": "5", "title": "Beverly", "note": "An old, unreleased love song that surfaces in rehab.", "film": "Duet", "src": "assets/audio/duet-05-beverly.mp3"}, {"id": "d6", "n": "6", "title": "A Love So Fine", "note": "The second duet: love lasts when both can bend.", "film": "Duet", "src": "assets/audio/duet-06-a-love-so-fine.mp3"}, {"id": "d7", "n": "7", "title": "With a Little Hope", "note": "Annie, on her own, after Ethan pulls away.", "film": "Duet", "src": "assets/audio/duet-07-with-a-little-hope.mp3"}, {"id": "d8", "n": "8", "title": "Reputations", "note": "Ethan’s pride, and what his name has cost him.", "film": "Duet", "src": "assets/audio/duet-08-reputations.mp3"}, {"id": "d9", "n": "9", "title": "Lookin’ Back is My Disease", "note": "Ethan counts what he wasted and who he hurt.", "film": "Duet", "src": "assets/audio/duet-09-lookin-back-is-my-disease.mp3"}, {"id": "d10", "n": "10", "title": "Voice of an Angel", "note": "The final scene. Ethan tells Annie the truth.", "film": "Duet", "src": "assets/audio/duet-10-voice-of-an-angel.mp3"}, {"id": "a1", "n": "1", "title": "Head in the Clouds", "note": "", "film": "Aileen", "src": "assets/audio/aileen-01-head-in-the-clouds.mp3"}, {"id": "a2", "n": "2", "title": "Where Mermaids Sing", "note": "", "film": "Aileen", "src": "assets/audio/aileen-02-where-mermaids-sing.mp3"}, {"id": "a3", "n": "3", "title": "Marked by Love and Shadow", "note": "", "film": "Aileen", "src": "assets/audio/aileen-03-marked-by-love-and-shadow.mp3"}, {"id": "a4", "n": "4", "title": "Loveless Fool", "note": "", "film": "Aileen", "src": "assets/audio/aileen-04-loveless-fool.mp3"}];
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
    sending: false,
    sent: params.get('form') === 'sent',
    failed: params.get('form') === 'failure',
    teaserEnded: params.get('teaser') === 'ended',
    errs: {}
  };

  try {
    var saved = JSON.parse(store.get('ng-player') || 'null');
    if (saved && TRACKS.some(function (t) { return t.id === saved.cur; })) {
      state.cur = saved.cur;
      state.paused = true; // nothing plays on a new page until the visitor presses Play
      state.t = saved.t || 0;
    }
  } catch (e) { /* ignore a bad saved value */ }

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
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      btn.setAttribute('aria-label', (on ? 'Pause ' : 'Play ') + btn.getAttribute('data-title'));
      all('[data-on]', btn).forEach(function (el) { el.hidden = !on; });
      all('[data-off]', btn).forEach(function (el) { el.hidden = on; });
    });

    var text = {
      nowTitle: n ? n.title : '',
      nowFilm: n ? n.film : '',
      nowNote: n ? n.note : '',
      nowTime: clock(state.t)
    };
    all('[data-bind]').forEach(function (el) { el.textContent = text[el.getAttribute('data-bind')]; });
    all('[data-label="nowLabel"]').forEach(function (el) { el.setAttribute('aria-label', state.paused ? 'Play' : 'Pause'); });

    var root = document.querySelector('.ng');
    if (root) { root.classList.toggle('has-mini', !!n); }
    var opener = document.getElementById('menu-open');
    if (opener) { opener.setAttribute('aria-expanded', state.menu ? 'true' : 'false'); }
    all('[data-invalid]').forEach(function (el) {
      el.setAttribute('aria-invalid', state.errs[el.getAttribute('data-invalid')] ? 'true' : 'false');
    });
    all('[data-form] button[type="submit"]').forEach(function (btn) {
      btn.disabled = state.sending;
      btn.textContent = state.sending ? 'Sending...' : (btn.getAttribute('data-label') || btn.textContent);
    });
    save();
  }

  function set(next) {
    for (var k in next) { if (Object.prototype.hasOwnProperty.call(next, k)) { state[k] = next[k]; } }
    render();
  }

  // ---------------------------------------------------------------- player
  // One audio element for the whole site. The restored session only seeks
  // once, on the first play, because browsers block autoplay on load.
  var audio = new window.Audio();
  audio.preload = 'none';
  var seekTo = state.t > 0 ? state.t : 0;

  function load(track) {
    if (!track) { return; }
    if (audio.getAttribute('data-id') !== track.id) {
      audio.src = track.src;
      audio.setAttribute('data-id', track.id);
    }
  }

  function play() {
    var p = audio.play();
    if (p && p.catch) {
      p.catch(function () {
        // Autoplay refused, or the file would not load. Show it as paused
        // rather than pretending something is playing.
        set({ paused: true });
      });
    }
  }

  function toggleTrack(id) {
    var playing = state.cur === id && !state.paused;
    if (playing) {
      audio.pause();
      set({ paused: true });
    } else if (state.cur === id) {
      load(byId(id));
      set({ paused: false });
      play();
    } else {
      load(byId(id));
      audio.currentTime = 0;
      set({ cur: id, paused: false, t: 0 });
      play();
    }
  }

  function step(dir) {
    var n = now();
    if (!n) { return; }
    var list = TRACKS.filter(function (t) { return t.film === n.film; });
    var i = list.map(function (t) { return t.id; }).indexOf(n.id);
    var next = list[(i + dir + list.length) % list.length];
    load(next);
    audio.currentTime = 0;
    set({ cur: next.id, paused: false, t: 0 });
    play();
  }

  // The player bar's own buttons. They act on the audio, not only on the display.
  function toggleNow() {
    if (!audio.paused) {
      audio.pause();
      set({ paused: true });
      return;
    }
    load(now());
    set({ paused: false });
    play();
  }

  function stop() {
    audio.pause();
    seekTo = 0;
    set({ cur: null, paused: false, t: 0 });
  }

  function byId(id) {
    for (var i = 0; i < TRACKS.length; i++) { if (TRACKS[i].id === id) { return TRACKS[i]; } }
    return null;
  }

  audio.addEventListener('timeupdate', function () {
    state.t = Math.floor(audio.currentTime);
    all('[data-bind="nowTime"]').forEach(function (el) { el.textContent = clock(state.t); });
    save();
  });

  audio.addEventListener('play', function () {
    // A restored position is applied once, when playback actually starts.
    if (seekTo > 0) {
      try { audio.currentTime = seekTo; } catch (e) { /* not seekable yet */ }
      seekTo = 0;
    }
    if (state.paused) { set({ paused: false }); }
  });

  audio.addEventListener('pause', function () {
    if (!state.paused && !audio.ended) { set({ paused: true }); }
  });

  // Run on to the next song in the same film, the way an album does.
  audio.addEventListener('ended', function () { step(1); });

  audio.addEventListener('error', function () {
    set({ paused: true });
  });

  // ---------------------------------------------------------------- menu
  function openMenu() { set({ menu: true }); focusSoon('menu-close'); }
  function closeMenu() { set({ menu: false }); focusSoon('menu-open'); }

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
    if (track) { toggleTrack(track.getAttribute('data-track')); }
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
  document.addEventListener('focusout', function (e) {
    var el = e.target;
    if (!el || !el.getAttribute) { return; }
    var kind = el.getAttribute('data-blur');
    if (kind === 'name') { checkSoon('name', !el.value.trim()); }
    if (kind === 'email') { checkSoon('email', !EMAIL_RE.test(el.value.trim())); }
  });
  document.addEventListener('submit', function (e) {
    var form = e.target;
    if (!form.hasAttribute('data-form')) { return; }
    e.preventDefault();
    var f = form.elements;
    var next = {
      name: !f.fullname.value.trim(),
      email: !EMAIL_RE.test(f.email.value.trim()),
      consent: f.consent ? !f.consent.checked : false
    };
    if (next.name || next.email || next.consent) {
      set({ errs: next });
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

    window.fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).then(function (res) {
      return res.json().catch(function () { return { ok: res.ok }; });
    }).then(function (out) {
      if (out && out.ok) {
        set({ sending: false, sent: true, failed: false, errs: {} });
        focusSent();
      } else {
        fail(form);
      }
    }).catch(function () {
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

  render();
})();
