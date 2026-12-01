// every page: the theme (white or black), the ⓘ explanations, one faq answer at a time, and home's rotating apps.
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
      bar.setAttribute('content', black ? '#000000' : '#ffffff');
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

  document.addEventListener('DOMContentLoaded', function () {
    apply();

    // home: where doremi.chat is coming, one app after another, each in its own colour
    var rotate = document.getElementById('rotate');

    if (rotate) {
      var words = rotate.getAttribute('data-words').split('|');
      var i = 0;
      var show = function () {
        var word = words[i].split(':');
        rotate.textContent = word[0];
        rotate.style.color = word[1];
        i = (i + 1) % words.length;
      };
      show();
      setInterval(show, 1600);
    }
  });
})();
