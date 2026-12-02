// every page: the theme (white or black), the ⓘ explanations and one faq answer at a time
// written the old way (var, no arrow functions) so it runs in internet explorer 11 too, like the stylesheet
(function () {
  'use strict';

  var KEY = 'idealistic-theme';
  var root = document.documentElement;

  // ---------- the theme: white or black, the system's at first, then whichever was picked ----------

  function picked() {
    try {
      var kept = localStorage.getItem(KEY);

      if (kept === 'white' || kept === 'black') {
        return kept;
      }
    } catch (error) {
      // no storage: the system's
    }
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'black' : 'white';
  }

  var theme = picked();

  // on <html>, before anything shows: no white flash on a black page
  function apply() {
    var black = theme === 'black';
    root.className = (root.className.replace(/(^|\s)dark(\s|$)/g, ' ') + (black ? ' dark' : '')).replace(/^\s+|\s+$/g, '');
    var scheme = document.querySelector('meta[name="color-scheme"]');
    var bar = document.querySelector('meta[name="theme-color"]');

    if (scheme) {
      scheme.setAttribute('content', black ? 'dark' : 'light');
    }
    if (bar) {
      bar.setAttribute('content', black ? '#000000' : '#f4f4f2');
    }
    var button = document.getElementById('theme');

    if (button) {
      var label = black ? 'Switch to white' : 'Switch to black';
      button.setAttribute('aria-label', label);
      button.setAttribute('title', label);
      var use = button.getElementsByTagName('use')[0];

      if (use) {
        use.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', black ? '#i-sun' : '#i-moon');
      }
    }
  }

  apply();

  // reduced motion asked for: nothing moves
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    root.className += ' calm';
  }

  // the nearest of an element and its parents that matches (closest, where it's missing)
  function up(el, test) {
    while (el && el.nodeType === 1) {
      if (test(el)) {
        return el;
      }
      el = el.parentNode;
    }
    return null;
  }

  document.addEventListener('click', function (event) {
    var button = up(event.target, function (el) { return el.id === 'theme' || el.hasAttribute('data-reveal'); });

    if (!button) {
      return;
    }
    if (button.id === 'theme') {
      theme = theme === 'black' ? 'white' : 'black';
      try {
        localStorage.setItem(KEY, theme);
      } catch (error) {
        // this page only
      }
      apply();
      return;
    }
    // an ⓘ: its explanation shows underneath, or goes
    var more = document.getElementById(button.getAttribute('data-reveal'));

    if (more.hasAttribute('hidden')) {
      more.removeAttribute('hidden');
    } else {
      more.setAttribute('hidden', '');
    }
    button.setAttribute('aria-expanded', String(!more.hasAttribute('hidden')));
  });

  // questions in a group (data-group): one open at a time
  document.addEventListener('toggle', function (event) {
    var opened = event.target;
    var group = opened.getAttribute && opened.getAttribute('data-group');

    if (!group || !opened.open) {
      return;
    }
    var all = document.querySelectorAll('details[data-group="' + group + '"]');

    for (var i = 0; i < all.length; i++) {
      if (all[i] !== opened && all[i].open) {
        all[i].open = false;
      }
    }
  }, true);

  // sends a form the way its own button would, in every browser
  function submit(form) {
    if (form.requestSubmit) {
      form.requestSubmit();
    } else {
      var event = document.createEvent('Event');
      event.initEvent('submit', true, true);
      form.dispatchEvent(event);
    }
  }

  window.idealistic = {
    theme: function () { return theme; },
    submit: submit
  };

  document.addEventListener('DOMContentLoaded', apply);

  // ---------- prices: euros in europe, dollars everywhere else, the way Stripe charges ----------
  // cloudflare, in front of the site, says which country the visitor is in (/cdn-cgi/trace). no answer: euros

  var EUROPE = ('AD AL AT AX BA BE BG BY CH CY CZ DE DK EE ES FI FO FR GB GG GI GL GR HR HU IE IM IS IT JE LI LT LU LV MC ' +
    'MD ME MK MT NL NO PL PT RO RS SE SI SJ SK SM UA VA XK').split(' ');
  var COUNTRY = 'idealistic-country';

  function inDollars(country) {
    var prices = document.querySelectorAll('.money');
    var taxes = document.querySelectorAll('.tax');
    var i;

    if (!country || EUROPE.indexOf(country) !== -1) {
      return;
    }
    for (i = 0; i < prices.length; i++) {
      prices[i].textContent = '$' + prices[i].getAttribute('data-amount');
    }
    for (i = 0; i < taxes.length; i++) {
      taxes[i].textContent = 'tax';
    }
  }

  function currency() {
    var kept = null;

    if (!document.querySelector('.money')) {
      return;
    }
    try {
      kept = sessionStorage.getItem(COUNTRY);
    } catch (error) {
      // no storage: ask
    }
    if (kept) {
      inDollars(kept);
      return;
    }
    var ask = new XMLHttpRequest();
    ask.open('GET', '/cdn-cgi/trace');
    ask.onload = function () {
      var found = /(?:^|\n)loc=([A-Z]{2})/.exec(ask.responseText || '');

      if (ask.status === 200 && found) {
        try {
          sessionStorage.setItem(COUNTRY, found[1]);
        } catch (error) {
          // not kept: asked again on the next page
        }
        inDollars(found[1]);
      }
    };
    ask.send();
  }

  document.addEventListener('DOMContentLoaded', currency);

  // signed in to doremi.chat on this browser: a dot on the person beside the theme (once the page is there)
  document.addEventListener('DOMContentLoaded', function () {
    var you = document.getElementById('you');
    var signed = false;

    try {
      var s = JSON.parse(window.localStorage.getItem('doremi-web') || 'null');
      signed = Boolean(s && s.inbox && s.token);
    } catch (error) {
      signed = false;
    }
    if (you && signed) {
      you.className += ' in';
      you.setAttribute('title', 'Your account (signed in)');
    }
  });
})();
