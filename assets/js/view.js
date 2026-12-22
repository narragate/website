/* Small helpers the page scripts share: find elements, show and fill the parts
   marked in the HTML, and run the action a button names. */
(function (ng) {
  'use strict';

  var here = document.currentScript ? document.currentScript.src : '';

  function all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  // <span data-if="sent"> shows while the flag `sent` is true. Flags that are
  // not passed are left alone, so each script looks after its own.
  function show(flags) {
    all('[data-if]').forEach(function (el) {
      var flag = flags[el.getAttribute('data-if')];
      if (flag !== undefined) { el.hidden = !flag; }
    });
  }

  // <span data-bind="nowTitle"> holds the text called `nowTitle`. Only what
  // changed is written, so a screen reader hears a new song once.
  function write(texts) {
    all('[data-bind]').forEach(function (el) {
      var text = texts[el.getAttribute('data-bind')];
      if (text !== undefined && el.textContent !== text) { el.textContent = text; }
    });
  }

  // <button data-act="next"> runs the action registered as `next`.
  var actions = {};
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]');
    var act = el && actions[el.getAttribute('data-act')];
    if (act) { act(el, e); }
  });

  ng.view = {
    // Paths are relative to the site root, wherever the page's address is.
    root: here.split('assets/js/')[0],
    // The version stamp on this script's link, for files the scripts load.
    stamp: here.indexOf('?') < 0 ? '' : here.slice(here.indexOf('?')),
    all: all,
    show: show,
    write: write,
    on: function (name, act) { actions[name] = act; },
    clock: function (secs) { var s = secs % 60; return Math.floor(secs / 60) + ':' + (s < 10 ? '0' : '') + s; },
    param: function (key) { return new URLSearchParams(window.location.search).get(key); },
    media: function (query) { return !!window.matchMedia && window.matchMedia(query).matches; },
    calm: function () { return ng.view.media('(prefers-reduced-motion: reduce)'); },
    focusSoon: function (id) { window.setTimeout(function () { var el = document.getElementById(id); if (el) { el.focus(); } }, 60); }
  };
})(window.Narragate = window.Narragate || {});
