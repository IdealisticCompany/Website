// the page read aloud, in the voice they pick (the backend's src/speech.ts makes each paragraph once in every voice
// and keeps it). the button beside the look's; its panel picks the voice and plays. tapping a paragraph while it
// reads starts there. the radio pauses while it reads and comes back after. on idealistic.click it reads what's in
// the water (the words of the page you came from), or the whole page in plain html
// written the old way (var, no arrow functions), like the rest
(function () {
  'use strict';

  var API = 'https://api.doremi.chat';
  var KEY = 'idealistic-voice';

  if (!window.Audio || !document.getElementById('listen')) {
    return;
  }
  // the page's own: found again whenever another page comes in its place (site.js swaps the header too)
  var button;
  var panel;
  var playBtn;
  var stopBtn;
  var status;
  var voices;
  var root = document.documentElement;
  var audio = new window.Audio();
  var queue = []; // [{hash, el}]
  var at = -1;
  var reading = false;
  var paused = false;

  function voice() {
    var v = '';

    try {
      v = localStorage.getItem(KEY) || '';
    } catch (error) {}
    for (var i = 0; i < voices.length; i++) {
      if (voices[i].getAttribute('data-voice') === v) {
        return v;
      }
    }
    return 'luna';
  }

  function showVoice() {
    var v = voice();

    for (var i = 0; i < voices.length; i++) {
      var on = voices[i].getAttribute('data-voice') === v;

      voices[i].setAttribute('aria-checked', on ? 'true' : 'false');
      voices[i].className = voices[i].className.replace(/\s*\b(solid|soft)\b/g, '') + (on ? ' solid' : ' soft');
    }
  }

  function words(el, said) {
    if (el) {
      el.textContent = said;
    }
  }

  // what there is to read: on the water, its words (not in plain html: then the page); elsewhere, the page's
  // paragraphs that are showing, in order
  function gather() {
    var out = [];
    var all;
    var i;
    var from;

    if (document.getElementById('pond') && !root.hasAttribute('data-html')) {
      try {
        from = JSON.parse(sessionStorage.getItem('idealistic-click') || 'null');
      } catch (error) {
        from = null;
      }
      if (from && from.say && from.say.length) {
        for (i = 0; i < from.say.length; i++) {
          out.push({hash: from.say[i], el: null});
        }
        return out;
      }
    }
    all = document.querySelectorAll('main [data-say]');
    for (i = 0; i < all.length; i++) {
      if (all[i].offsetWidth || all[i].offsetHeight || all[i].getClientRects().length) {
        out.push({hash: all[i].getAttribute('data-say'), el: all[i]});
      }
    }
    return out;
  }

  function mark(el) {
    var lit = document.querySelectorAll('.saying');

    for (var i = 0; i < lit.length; i++) {
      lit[i].className = lit[i].className.replace(/\s*\bsaying\b/g, '');
    }
    if (el) {
      el.className += ' saying';
      var r = el.getBoundingClientRect();

      if (r.top < 60 || r.bottom > (window.innerHeight || 600) - 40) {
        try {
          el.scrollIntoView({block: 'center', behavior: 'smooth'});
        } catch (error) {
          el.scrollIntoView();
        }
      }
    }
  }

  function radio(hold) {
    if (window.idealisticRadio && window.idealisticRadio.hold) {
      window.idealisticRadio.hold(hold);
    }
  }

  function show() {
    playBtn.lastChild.textContent = reading && !paused ? 'Pause' : paused ? 'Resume' : 'Play';
    stopBtn.hidden = !reading;
    root[reading && !paused ? 'setAttribute' : 'removeAttribute']('data-listening', '');
  }

  function next() {
    at++;
    if (at >= queue.length) {
      stop('Read to the end.');
      return;
    }
    var item = queue[at];

    mark(item.el);
    audio.src = API + '/speech/' + voice() + '/' + item.hash + '.mp3';
    var p = audio.play();

    if (p && p.then) {
      p.then(null, function (error) {
        if (error && error.name === 'NotAllowedError') {
          paused = true;
          words(status, 'Press Resume to hear it.');
          show();
        }
      });
    }
    words(status, (at + 1) + ' of ' + queue.length);
  }

  function start(fromEl) {
    var i;

    queue = gather();
    if (!queue.length) {
      words(status, 'Nothing to read here.');
      return;
    }
    at = -1;
    if (fromEl) {
      for (i = 0; i < queue.length; i++) {
        if (queue[i].el === fromEl) {
          at = i - 1;
          break;
        }
      }
    }
    reading = true;
    paused = false;
    radio(true);
    show();
    next();
  }

  function stop(said) {
    reading = false;
    paused = false;
    audio.pause();
    audio.removeAttribute('src');
    mark(null);
    words(status, said || '');
    show();
    radio(false);
  }

  audio.addEventListener('ended', next);
  // one that won't come (not made yet, the connection): the next one
  audio.addEventListener('error', function () {
    if (reading && audio.getAttribute('src')) {
      setTimeout(next, 300);
    }
  });

  // ---------- the button and its panel ----------
  function open(on) {
    panel.hidden = !on;
    button.setAttribute('aria-expanded', on ? 'true' : 'false');
  }

  function pickVoice() {
    try {
      localStorage.setItem(KEY, this.getAttribute('data-voice'));
    } catch (error) {}
    showVoice();
    // reading: the same paragraph again, in the new voice
    if (reading && !paused) {
      at--;
      next();
    }
  }

  function bind() {
    button = document.getElementById('listen');
    panel = document.getElementById('listen-panel');
    if (!button || !panel) {
      return;
    }
    playBtn = document.getElementById('listen-play');
    stopBtn = document.getElementById('listen-stop');
    status = document.getElementById('listen-status');
    voices = panel.querySelectorAll('[data-voice]');
    button.addEventListener('click', function (event) {
      event.stopPropagation();
      open(panel.hidden);
    });
    playBtn.addEventListener('click', playPressed);
    stopBtn.addEventListener('click', function () {
      stop('');
    });
    for (var i = 0; i < voices.length; i++) {
      voices[i].addEventListener('click', pickVoice);
    }
    showVoice();
    show();
    button.hidden = !gather().length;
  }

  function playPressed() {
    if (!reading) {
      start(null);
    } else if (paused) {
      paused = false;
      radio(true);
      audio.play();
      show();
    } else {
      paused = true;
      audio.pause();
      radio(false);
      show();
    }
  }

  document.addEventListener('click', function (event) {
    var el = event.target;
    var said = null;

    if (panel && !panel.hidden && !panel.contains(el) && el !== button && !button.contains(el)) {
      open(false);
    }
    // while it reads: a paragraph tapped is where it goes on from (not a link's or a button's tap)
    if (!reading) {
      return;
    }
    for (; el && el.nodeType === 1 && el !== document.body; el = el.parentNode) {
      if (/^(A|BUTTON|INPUT|TEXTAREA|SELECT|LABEL|SUMMARY)$/.test(el.tagName)) {
        return;
      }
      if (!said && el.getAttribute('data-say')) {
        said = el;
      }
    }
    if (said) {
      start(said);
    }
  });
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && panel && !panel.hidden) {
      open(false);
    }
  });
  // another page coming in its place (site.js): what was read was this one's
  window.addEventListener('idealistic-page', function () {
    if (reading) {
      stop('');
    }
    bind();
  });

  bind();
})();
