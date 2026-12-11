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
  var heldFor = false; // a voice message is playing (chat.js): it reads on after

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

  // how fast: 1.2 unless picked (at 1, the voices' pauses lose people)
  function speed() {
    var s = 1.2;

    try {
      s = parseFloat(localStorage.getItem(KEY + '-speed')) || 1.2;
    } catch (error) {}
    return s >= 0.8 && s <= 2 ? s : 1.2;
  }

  function showSpeed() {
    var all = panel.querySelectorAll('[data-speed]');

    for (var i = 0; i < all.length; i++) {
      var on = parseFloat(all[i].getAttribute('data-speed')) === speed();

      all[i].setAttribute('aria-checked', on ? 'true' : 'false');
      all[i].className = all[i].className.replace(/\s*\b(solid|soft)\b/g, '') + (on ? ' solid' : ' soft');
    }
    audio.defaultPlaybackRate = speed();
    audio.playbackRate = speed();
  }

  function pickSpeed() {
    try {
      localStorage.setItem(KEY + '-speed', this.getAttribute('data-speed'));
    } catch (error) {}
    showSpeed();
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

  // ---------- one player; the next three paragraphs fetched while this one reads (made then, if no one has yet),
  // so each starts the moment the last ends. the first comes straight from the tap, so phones let it play ----------
  var clips = {}; // address -> a copy here (a promise of it)
  var ready = {}; // address -> the copy, once it's come
  var slow = null;

  function url(i) {
    return API + '/speech/' + voice() + '/' + queue[i].hash + '.mp3';
  }

  function voiceName() {
    for (var i = 0; i < voices.length; i++) {
      if (voices[i].getAttribute('data-voice') === voice()) {
        return voices[i].textContent;
      }
    }
    return 'this';
  }

  function fetchClip(i) {
    var u;

    if (i >= queue.length || !window.fetch || !window.URL || !URL.createObjectURL) {
      return null;
    }
    u = url(i);
    if (!clips[u]) {
      clips[u] = window.fetch(u).then(function (r) {
        if (!r.ok) {
          throw new Error(r.status);
        }
        return r.blob();
      }).then(function (b) {
        ready[u] = URL.createObjectURL(b);
        return ready[u];
      });
      // one that didn't come: asked again when its turn comes
      clips[u].then(null, function () {
        delete clips[u];
      });
    }
    return clips[u];
  }

  function forget() {
    for (var u in ready) {
      if (ready.hasOwnProperty(u)) {
        URL.revokeObjectURL(ready[u]);
      }
    }
    clips = {};
    ready = {};
  }

  function playIt() {
    var p;

    if (heldFor) {
      return;
    }
    p = audio.play();

    if (p && p.then) {
      p.then(null, function (error) {
        if (error && error.name === 'NotAllowedError') {
          paused = true;
          words(status, 'Press Resume to hear it.');
          show();
        }
      });
    }
  }

  // tapped: straight from the address, in the tap. otherwise the copy here, or the address while it's coming
  function next(tapped) {
    var mine;
    var u;
    var got;
    var put = function (src) {
      if (!reading || mine !== at) {
        return;
      }
      audio.src = src;
      audio.playbackRate = speed();
      if (!paused) {
        playIt();
      }
      // the next three, while this one reads (a long one after short ones has the time to be made)
      fetchClip(at + 1);
      fetchClip(at + 2);
      fetchClip(at + 3);
    };

    at++;
    mine = at;
    if (at >= queue.length) {
      stop('Read to the end.');
      return;
    }
    u = url(at);
    mark(queue[at].el);
    words(status, (at + 1) + ' of ' + queue.length);
    // not there yet: it's being made, a few seconds
    clearTimeout(slow);
    slow = setTimeout(function () {
      if (reading && !paused && mine === at && (audio.paused || audio.readyState < 3)) {
        words(status, 'Making it in ' + voiceName() + '\'s voice, a few seconds…');
      }
    }, 900);
    got = ready[u] ? null : tapped ? null : fetchClip(at);
    if (ready[u]) {
      put(ready[u]);
    } else if (got) {
      audio.pause();
      got.then(put, function () {
        put(u);
      });
    } else {
      put(u);
    }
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
    next(true);
  }

  function stop(said) {
    reading = false;
    paused = false;
    heldFor = false;
    clearTimeout(slow);
    audio.pause();
    audio.removeAttribute('src');
    forget();
    mark(null);
    words(status, said || '');
    show();
    radio(false);
  }

  audio.addEventListener('ended', function () {
    if (reading) {
      next(false);
    }
  });
  audio.addEventListener('playing', function () {
    if (reading) {
      clearTimeout(slow);
      words(status, (at + 1) + ' of ' + queue.length);
    }
  });
  // a new clip starts at the speed picked
  audio.addEventListener('loadedmetadata', function () {
    audio.playbackRate = speed();
  });
  // one that won't come (the connection, or it couldn't be made): the next one
  audio.addEventListener('error', function () {
    if (reading && audio.getAttribute('src')) {
      setTimeout(function () {
        next(false);
      }, 300);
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
      next(true);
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
    var speeds = panel.querySelectorAll('[data-speed]');

    for (i = 0; i < speeds.length; i++) {
      speeds[i].addEventListener('click', pickSpeed);
    }
    showVoice();
    showSpeed();
    show();
    button.hidden = !gather().length;
  }

  function playPressed() {
    if (!reading) {
      start(null);
    } else if (paused) {
      paused = false;
      radio(true);
      if (audio.getAttribute('src')) {
        playIt();
      } else {
        at--;
        next(true);
      }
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
  // a voice message playing (chat.js): the reading waits and the radio stays held, then it reads on. true: it was
  // reading, so giving the radio back is the reading's
  window.idealisticSpeech = {
    hold: function (wait) {
      if (wait && reading && !paused) {
        heldFor = true;
        audio.pause();
        return true;
      }
      if (!wait && heldFor) {
        heldFor = false;
        if (reading && !paused && audio.getAttribute('src')) {
          playIt();
        }
      }
      return false;
    }
  };

  // another page coming in its place (site.js): what was read was this one's
  window.addEventListener('idealistic-page', function () {
    if (reading) {
      stop('');
    }
    bind();
  });

  bind();
})();
