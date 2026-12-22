/* The two forms: checking, sending, and saying how it went.
   Submissions post to a Cloudflare Worker, which records them in KV and emails
   the notification. The confirmation is shown only on a 2xx. */
(function (ng) {
  'use strict';

  var view = ng.view;

  // The Worker serves both forms and tells them apart by the `form` field.
  var ENDPOINT = 'https://api.narragate.com/';
  var EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
  // The message a link starts, as in contact.html?about=table-read, so Howard's
  // email shows the subject. The visitor sees the text and can change it.
  var ABOUT = {
    'table-read': 'Please let me know when the date and venue are set for the Nobody Owes Anybody table read.',
    duet: 'I’m interested in Duet.'
  };

  var state = { sending: false, sent: false, failed: false, errs: {} };
  var visit = 0; // counts pages, so a check begun on one is not shown on the next
  // A message can still be on its way when the visitor looks at another page, so
  // how it is going is kept for each form: 'sending', 'sent' or 'failed'.
  var post = {};

  function paint() {
    view.show({
      notSent: !state.sent,
      sent: state.sent,
      failed: !state.sent && state.failed,
      errName: !!state.errs.name,
      errEmail: !!state.errs.email,
      errConsent: !!state.errs.consent
    });
    view.all('[data-invalid]').forEach(function (el) {
      var bad = !!state.errs[el.getAttribute('data-invalid')];
      el.setAttribute('aria-invalid', bad ? 'true' : 'false');
      // Only while the message shows: a hidden one would still be read out.
      if (bad) { el.setAttribute('aria-describedby', 'err-' + el.id); } else { el.removeAttribute('aria-describedby'); }
    });
    view.all('.panel').forEach(function (el) { el.classList.toggle('done', state.sent); });
    view.all('[data-form] button[type="submit"]').forEach(function (btn) {
      // Not `disabled`: that would drop keyboard focus while the form sends.
      btn.setAttribute('aria-disabled', state.sending ? 'true' : 'false');
      btn.textContent = state.sending ? 'Sending…' : (btn.getAttribute('data-label') || btn.textContent);
    });
  }

  function checkSoon(key, bad) {
    var from = visit;
    window.setTimeout(function () {
      if (state.sent || from !== visit) { return; }
      state.errs[key] = bad;
      paint();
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
      state.errs = next;
      state.failed = false;
      paint();
      view.focusSoon(next.name ? 'fullname' : (next.email ? 'email' : 'consent'));
      return;
    }
    send(form, f);
  });

  function focusSent() {
    var from = visit;
    window.setTimeout(function () {
      var el = document.getElementById('sent');
      if (!el || from !== visit) { return; }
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

    state.sending = true;
    state.failed = false;
    state.errs = {};
    paint();
    post[payload.form] = 'sending';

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
    }).then(answer, function () { answer(false); });

    function answer(ok) {
      window.clearTimeout(timer);
      if (ok) { drafts[payload.form] = null; }
      var shown = document.querySelector('[data-form="' + payload.form + '"]');
      if (!shown) {
        // They are on another page. Tell them when they come back.
        post[payload.form] = ok ? 'sent' : 'failed';
        return;
      }
      post[payload.form] = null;
      if (!ok) { fail(shown); return; }
      state.sending = false;
      state.sent = true;
      paint();
      focusSent();
    }
  }

  function fail(form) {
    state.sending = false;
    state.failed = true;
    paint();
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

  // What someone has written so far, kept while they look at another page of the
  // site, and put back when they return. The privacy notice is a link
  // beside the consent box, so this is a well-trodden path. Held in memory only:
  // closing the tab forgets it.
  var drafts = {};
  function fields(form) {
    return Array.prototype.filter.call(form.elements, function (f) { return f.id && f.name && f.name !== 'website' && f.type !== 'hidden'; });
  }
  function keep() {
    var form = document.querySelector('[data-form]');
    if (!form) { return; }
    var draft = {};
    var written = false;
    fields(form).forEach(function (f) {
      var value = f.type === 'checkbox' ? f.checked : f.value;
      // A message the link started, and nobody changed, is not the visitor's.
      if (f.id === 'message' && Object.keys(ABOUT).some(function (k) { return ABOUT[k] === value; })) { value = ''; }
      draft[f.id] = value;
      written = written || !!value;
    });
    drafts[form.getAttribute('data-form')] = written && !state.sent ? draft : null;
  }
  // Loading a page afresh would lose the draft, or the news of a request they
  // have sent, so stay while there is either.
  ng.pages.stayWhile(function () {
    return [drafts, post].some(function (held) { return Object.keys(held).some(function (k) { return !!held[k]; }); });
  });
  function giveBack() {
    var form = document.querySelector('[data-form]');
    var draft = form && drafts[form.getAttribute('data-form')];
    if (!draft) { return; }
    fields(form).forEach(function (f) {
      if (draft[f.id] === undefined) { return; }
      if (f.type === 'checkbox') { f.checked = draft[f.id]; } else { f.value = draft[f.id]; }
    });
  }

  // The human check sets itself up when a page loads. On a page that was swapped
  // in, it has to be asked, and on the way out it has to be taken down.
  function dismiss() {
    var box = document.querySelector('[data-challenge]');
    if (box && window.turnstile && window.turnstile.remove) {
      try { window.turnstile.remove(box); } catch (e) { /* it was never set up */ }
    }
  }
  function challenge(swapped) {
    var box = document.querySelector('[data-challenge]');
    var src = swapped.querySelector('script[src*="turnstile"]');
    if (!box || !src) { return; }
    var size = box.clientWidth < 300 ? 'compact' : 'normal';
    box.setAttribute('data-size', size);
    if (window.turnstile && window.turnstile.render) {
      try { window.turnstile.render(box, { sitekey: box.getAttribute('data-sitekey'), theme: box.getAttribute('data-theme'), size: size }); } catch (e) { /* the form explains a failed check */ }
      return;
    }
    var script = document.createElement('script');
    script.src = src.getAttribute('src');
    script.async = true;
    document.head.appendChild(script);
  }

  ng.pages.onLeave(function () { keep(); dismiss(); });
  ng.pages.onArrive(function (swapped) {
    visit++;
    // ?form=sent and ?form=failure show states that need a live server.
    var form = document.querySelector('[data-form]');
    var which = form && form.getAttribute('data-form');
    var going = which && post[which];
    state = { sending: going === 'sending', sent: view.param('form') === 'sent' || going === 'sent', failed: view.param('form') === 'failure' || going === 'failed', errs: {} };
    if (swapped) { giveBack(); }
    var about = view.param('about');
    var message = document.getElementById('message');
    if (message && !message.value && Object.prototype.hasOwnProperty.call(ABOUT, about)) { message.value = ABOUT[about]; }
    paint();
    // Said once. The next visit starts a new request.
    if (going === 'sent') { post[which] = null; focusSent(); return; }
    if (swapped) { challenge(swapped); }
  });
})(window.Narragate = window.Narragate || {});
