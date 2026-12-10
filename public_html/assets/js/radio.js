// radio: stations of free music, playing live. each station's songs come in an order of its own, shuffled again every
// time round, the same for everyone (by the station, and how many times round it's been since the radio's first day),
// so whoever tunes in hears what everyone on it hears, from where they are in it. between songs, the station's few
// notes (web audio; silence where there's none). the radio page and the chat's little player both run on this: the
// station you picked is kept on this browser, and the other page picks it up wherever the station is by then
// written the old way (var, no arrow functions) so it runs in internet explorer 11 too, like the stylesheet
(function () {
  'use strict';

  var page = document.getElementById('radio');
  var mini = document.getElementById('radio-mini');
  var holder = page || mini;
  var KEY = 'idealistic-radio';
  var START = Date.UTC(2026, 0, 1); // the radio's first day: every station's rounds count from it
  var GAP = 3; // seconds between songs, for the station's notes
  var NOTES = 1.6; // about how long the notes take
  var LOW = 88;
  var HIGH = 108;
  var stations = [];
  var byId = {};
  var audio = null;
  var ctx = null; // web audio, for the notes
  var tuned = null; // the station picked
  var playing = null; // the song playing now
  var on = false; // the radio is on: playing, or between songs
  var blocked = false; // the browser wants a tap before anything plays
  var broken = {}; // songs that wouldn't play: skipped till the page is left
  var startAt = 0; // where the song starts, once the browser knows how long it is
  var waiting = null; // the timer between songs
  var fading = null;
  var chipIcon = mini && document.getElementById('radio-chip') ? document.getElementById('radio-chip').innerHTML : '';

  if (!holder || !window.XMLHttpRequest) {
    return;
  }

  function $(id) {
    return document.getElementById(id);
  }

  function now() {
    return new Date().getTime();
  }

  function text(el, words) {
    if (el) {
      el.textContent = words;
    }
  }

  // ---------- kept on this browser: the station, and whether it was on ----------
  function kept() {
    try {
      return JSON.parse(window.localStorage.getItem(KEY) || 'null') || {};
    } catch (error) {
      return {};
    }
  }

  function keep() {
    try {
      if (tuned) {
        window.localStorage.setItem(KEY, JSON.stringify({station: tuned.id, on: on}));
      } else {
        window.localStorage.removeItem(KEY);
      }
    } catch (error) {}
  }

  // ---------- the schedule: the same for everyone, worked out from the clock ----------
  // a seed from a station and a round, then park and miller's numbers: whole numbers a double holds exactly, so every
  // browser shuffles the same way
  function seed(words) {
    var h = 7;
    var i;

    for (i = 0; i < words.length; i++) {
      h = (h * 31 + words.charCodeAt(i)) % 2147483647;
    }
    return h || 1;
  }

  function shuffled(station, round) {
    var s = seed(station.id + ':' + round);
    var list = [];
    var i;
    var j;
    var t;

    for (i = 0; i < station.tracks.length; i++) {
      list.push(i);
    }
    for (i = list.length - 1; i > 0; i--) {
      s = (s * 16807) % 2147483647;
      j = Math.floor((s - 1) / 2147483646 * (i + 1));
      t = list[i];
      list[i] = list[j];
      list[j] = t;
    }
    return list;
  }

  // a round's order: never the song the last round ended with first again
  function order(station, round) {
    var list = station.orders[round];
    var before;
    var t;

    if (!list) {
      list = shuffled(station, round);
      before = shuffled(station, round - 1);
      if (list.length > 1 && list[0] === before[before.length - 1]) {
        t = list[0];
        list[0] = list[1];
        list[1] = t;
      }
      station.orders = {};
      station.orders[round] = list;
    }
    return list;
  }

  // where a station is at a moment: the song, how far in, and the seconds of notes left after it (0 while it plays)
  function where(station, at) {
    var secs = (at - START) / 1000;
    var round = Math.floor(secs / station.round);
    var into = secs - round * station.round;
    var list = order(station, round);
    var i;
    var t;
    var spot = null;
    var tries;

    for (i = 0; i < list.length && !spot; i++) {
      t = station.tracks[list[i]];
      if (into < t.length) {
        spot = {track: t, offset: into, gap: 0, i: i};
      } else if (into < t.length + GAP) {
        spot = {track: t, offset: t.length, gap: t.length + GAP - into, i: i};
      } else {
        into -= t.length + GAP;
      }
    }
    spot = spot || {track: station.tracks[list[0]], offset: 0, gap: 0, i: 0};
    // a song that wouldn't play: the next one that will, from its start
    for (tries = 0; broken[spot.track.id] && tries < list.length; tries++) {
      i = (spot.i + 1) % list.length;
      spot = {track: station.tracks[list[i]], offset: 0, gap: 0, i: i};
    }
    if (broken[spot.track.id]) {
      return null;
    }
    spot.next = list[spot.i + 1] !== undefined ? station.tracks[list[spot.i + 1]] : station.tracks[order(station, round + 1)[0]];
    return spot;
  }

  // where a song plays from. later the backend keeps each one in r2 the first time it's played, so a station outlives
  // its source: then this is api.doremi.chat/radio/<station>/<song> (the source stays, for the credits)
  function streamUrl(station, track) {
    return track.file;
  }

  // ---------- the notes between songs: a few, in the station's own sound ----------
  function wake() {
    var Context = window.AudioContext || window.webkitAudioContext;

    if (!Context) {
      return null;
    }
    try {
      ctx = ctx || new Context();
      if (ctx.state === 'suspended' && ctx.resume) {
        ctx.resume();
      }
    } catch (error) {
      ctx = null;
    }
    return ctx;
  }

  function notes(station) {
    var j = station.jingle;
    var base = 196 * Math.pow(2, (stations.indexOf(station) * 2) / 12);
    var soft;
    var at;
    var i;

    if (!wake()) {
      return;
    }
    try {
      soft = ctx.createBiquadFilter();
      soft.type = 'lowpass';
      soft.frequency.value = 2600;
      soft.connect(ctx.destination);
      at = ctx.currentTime + 0.04;
      for (i = 0; i < j.notes.length; i++) {
        note(soft, j.wave, base * Math.pow(2, j.notes[i] / 12), at + i * j.step, i === j.notes.length - 1 ? j.step * 4 : j.step * 1.6);
      }
    } catch (error) {}
  }

  function note(out, wave, freq, at, long) {
    var o = ctx.createOscillator();
    var g = ctx.createGain();
    var loud = wave === 'sine' || wave === 'triangle' ? 0.22 : 0.08;

    o.type = wave;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(loud, at + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, at + long);
    o.connect(g);
    g.connect(out);
    o.start(at);
    o.stop(at + long + 0.05);
  }

  // ---------- playing ----------
  function player() {
    if (audio) {
      return audio;
    }
    audio = document.createElement('audio');
    audio.preload = 'auto';
    audio.addEventListener('loadedmetadata', function () {
      if (startAt > 1 && Math.abs(audio.currentTime - startAt) > 2) {
        try {
          audio.currentTime = startAt;
        } catch (error) {}
      }
      startAt = 0;
    });
    audio.addEventListener('ended', between);
    audio.addEventListener('error', function () {
      if (!on || !playing || !audio.getAttribute('src')) {
        return;
      }
      broken[playing.id] = true;
      clearTimeout(waiting);
      waiting = setTimeout(playNow, 600);
    });
    audio.addEventListener('playing', function () {
      show();
    });
    audio.addEventListener('pause', function () {
      show();
    });
    return audio;
  }

  // the song the station is on right now, from where it is
  function playNow() {
    var spot;
    var p;

    clearTimeout(waiting);
    if (!on || !tuned) {
      return;
    }
    spot = where(tuned, now());
    if (!spot) {
      on = false;
      playing = null;
      show(tuned.name + " can't play right now.");
      return;
    }
    if (spot.gap > 0) {
      // between songs: the notes, then the next one
      playing = null;
      show();
      waiting = setTimeout(playNow, spot.gap * 1000 + 50);
      return;
    }
    playing = spot.track;
    startAt = spot.offset;
    player().src = streamUrl(tuned, spot.track) + (spot.offset > 1 ? '#t=' + spot.offset.toFixed(1) : '');
    p = audio.play();
    if (p && p.then) {
      p.then(function () {
        blocked = false;
        show();
      }, function (error) {
        if (error && error.name === 'NotAllowedError') {
          // the browser wants a tap first: kept on, so the play button picks it up
          blocked = true;
          on = false;
          show();
        }
      });
    }
    describe(spot.track);
    show();
  }

  // a song ended: the station's notes, then whatever's on by then
  function between() {
    var spot;
    var wait;

    if (!on || !tuned) {
      return;
    }
    notes(tuned);
    spot = where(tuned, now());
    if (spot && spot.track === playing && spot.gap === 0) {
      // it ended before the clock says: wait for the clock
      wait = spot.track.length - spot.offset + GAP;
    } else {
      wait = spot && spot.gap > 0 ? spot.gap : NOTES;
    }
    playing = null;
    show();
    clearTimeout(waiting);
    waiting = setTimeout(playNow, Math.min(wait, 30) * 1000);
  }

  // tuning in: the station's notes over the first moment of its song, the song coming up under them
  function tune(id, byHand) {
    tuned = byId[id] || tuned || stations[0];
    on = true;
    blocked = false;
    keep();
    if (byHand) {
      notes(tuned);
      player().volume = 0.3;
      clearInterval(fading);
      fading = setInterval(function () {
        audio.volume = Math.min(1, audio.volume + 0.1);
        if (audio.volume >= 1) {
          clearInterval(fading);
        }
      }, 120);
    }
    playNow();
  }

  function stop() {
    on = false;
    blocked = false;
    clearTimeout(waiting);
    if (audio) {
      audio.pause();
    }
    keep();
    show();
  }

  function step(by) {
    var i = tuned ? stations.indexOf(tuned) : -1;

    tune(stations[(i + by + stations.length) % stations.length].id, true);
  }

  function toggle() {
    if (on && !blocked) {
      stop();
    } else {
      tune(tuned ? tuned.id : stations[0].id, true);
    }
  }

  // the system's own controls (lock screen, keyboard keys, headphones): what's playing, and what they do
  function describe(track) {
    var ms = navigator.mediaSession;

    if (!ms || !window.MediaMetadata) {
      return;
    }
    try {
      ms.metadata = new window.MediaMetadata({title: track.title, artist: track.artist, album: tuned.name + ' ' + tuned.freq});
    } catch (error) {}
  }

  function controls() {
    var ms = navigator.mediaSession;
    var set = function (what, fn) {
      try {
        ms.setActionHandler(what, fn);
      } catch (error) {}
    };

    if (!ms || !ms.setActionHandler) {
      return;
    }
    set('play', function () {
      tune(tuned ? tuned.id : stations[0].id, true);
    });
    set('pause', stop);
    set('stop', stop);
    set('nexttrack', function () {
      step(1);
    });
    set('previoustrack', function () {
      step(-1);
    });
  }

  // ---------- what the page shows ----------
  function at(freq) {
    return (4 + (parseFloat(freq) - LOW) / (HIGH - LOW) * 92) + '%';
  }

  function clock(secs) {
    var s = Math.max(0, Math.floor(secs));

    return Math.floor(s / 60) + ':' + (s % 60 < 10 ? '0' : '') + (s % 60);
  }

  function glyph(button, name, words) {
    var use = button && button.getElementsByTagName('use')[0];

    if (!button) {
      return;
    }
    if (use) {
      use.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', '#i-' + name);
    }
    button.setAttribute('aria-label', words);
    button.setAttribute('title', words);
  }

  // the credit under a song: its artist, its licence and where it's from, each a link
  function credit(el, track) {
    var a;

    if (!el) {
      return;
    }
    el.innerHTML = '';
    el.appendChild(document.createTextNode('by ' + track.artist + ' · '));
    a = document.createElement('a');
    a.href = track.license_url;
    a.rel = 'noopener';
    a.textContent = track.license;
    el.appendChild(a);
    el.appendChild(document.createTextNode(' · '));
    a = document.createElement('a');
    a.href = track.source;
    a.rel = 'noopener';
    a.textContent = 'source';
    el.appendChild(a);
  }

  function show(note) {
    var live = on && !blocked && playing && audio && !audio.paused;
    var buttons;
    var i;
    var title;

    title = note || (!tuned ? 'Six stations, always on.' : blocked ? 'Tap play to keep listening.' : !on ? 'Paused.'
      : playing ? playing.title : tuned.name + ', ' + tuned.freq);
    if (page) {
      text($('radio-name'), tuned ? tuned.name : 'Pick a station');
      text($('radio-freq'), tuned ? tuned.freq : '');
      text($('radio-title'), title);
      $('radio-live').hidden = !live;
      if (on && playing && !note) {
        credit($('radio-credit'), playing);
      } else {
        text($('radio-credit'), tuned ? (on ? 'Up next in a moment.' : tuned.line) : 'Tap one below to tune in.');
      }
      if (tuned) {
        $('radio-needle').style.left = at(tuned.freq);
      }
      buttons = page.parentNode.querySelectorAll('.station');
      for (i = 0; i < buttons.length; i++) {
        buttons[i].setAttribute('aria-pressed', tuned && buttons[i].getAttribute('data-station') === tuned.id ? 'true' : 'false');
        buttons[i].className = buttons[i].className.replace(/\s*\bon-air\b/g, '') + (live && buttons[i].getAttribute('data-station') === tuned.id ? ' on-air' : '');
      }
    }
    // every station's button, here and in the little player: the one picked, lit
    buttons = holder.parentNode.querySelectorAll('.preset');
    for (i = 0; i < buttons.length; i++) {
      buttons[i].setAttribute('aria-pressed', tuned && buttons[i].getAttribute('data-station') === tuned.id ? 'true' : 'false');
    }
    if (mini) {
      mini.hidden = false;
      $('radio-off').hidden = !tuned;
      $('radio-chip').style.background = tuned ? tuned.colour : '';
      if (tuned) {
        text($('radio-chip'), tuned.freq);
      } else {
        $('radio-chip').innerHTML = chipIcon;
      }
      text($('radio-name'), tuned ? tuned.name : 'Radio');
      text($('radio-title'), !tuned ? 'Pick a station' : on && playing && !note ? playing.title + ' · ' + playing.artist : title);
    }
    glyph($('radio-play'), on && !blocked ? 'pause' : 'play', on && !blocked ? 'Pause' : 'Play');
    tick();
  }

  // every second: how far into the song, what's next, and on the page what every station is playing right now
  function tick() {
    var spot;
    var buttons;
    var words;
    var i;
    var station;

    if (page) {
      if (playing && audio && on) {
        $('radio-progress').style.width = Math.min(100, audio.currentTime / playing.length * 100) + '%';
        spot = where(tuned, now());
        // still on its way from where it's kept: say so, not 0:00
        text($('radio-time'), (audio.readyState < 3 && audio.currentTime < 1 ? 'Tuning in…' : clock(audio.currentTime) + ' / ' + clock(playing.length))
          + (spot && spot.next ? ' · Next: ' + spot.next.title : ''));
      } else {
        $('radio-progress').style.width = '0';
        text($('radio-time'), '');
      }
      buttons = page.parentNode.querySelectorAll('.station');
      for (i = 0; i < buttons.length; i++) {
        station = byId[buttons[i].getAttribute('data-station')];
        spot = station && where(station, now());
        words = buttons[i].querySelector('[data-now-words]');
        text(words, !spot ? '' : spot.gap > 0 ? 'Next: ' + spot.next.title : 'Now: ' + spot.track.title + ' · ' + spot.track.artist);
      }
    }
  }

  // the little player's six stations, shown or not
  function picking(open) {
    $('radio-presets').hidden = !open;
    $('radio-pick').setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  // ---------- starting ----------
  function ready(data) {
    var i;
    var j;
    var s;
    var state = kept();

    for (i = 0; i < data.stations.length; i++) {
      s = data.stations[i];
      s.round = 0;
      s.orders = {};
      for (j = 0; j < s.tracks.length; j++) {
        s.round += s.tracks[j].length + GAP;
      }
      stations.push(s);
      byId[s.id] = s;
    }
    if (!stations.length) {
      return;
    }
    tuned = byId[state.station] || null;
    controls();
    holder.parentNode.addEventListener('click', function (event) {
      var el = event.target;

      while (el && el !== document.body && !(el.getAttribute && el.getAttribute('data-station'))) {
        el = el.parentNode;
      }
      if (!el || el === document.body || !el.getAttribute) {
        return;
      }
      // a station's card again pauses it; its button (like a car radio's) just keeps it on
      if (tuned && el.getAttribute('data-station') === tuned.id && on && !blocked) {
        if (!/\bpreset\b/.test(el.className)) {
          stop();
        }
      } else {
        tune(el.getAttribute('data-station'), true);
      }
      if (mini) {
        picking(false);
      }
    });
    if ($('radio-pick')) {
      $('radio-pick').addEventListener('click', function () {
        picking($('radio-presets').hidden);
      });
    }
    if ($('radio-play')) {
      $('radio-play').addEventListener('click', function () {
        // nothing picked yet: the six to pick from
        if (!tuned && mini) {
          picking(true);
        } else {
          toggle();
        }
      });
    }
    if ($('radio-next')) {
      $('radio-next').addEventListener('click', function () {
        step(1);
      });
    }
    if ($('radio-prev')) {
      $('radio-prev').addEventListener('click', function () {
        step(-1);
      });
    }
    if ($('radio-off')) {
      $('radio-off').addEventListener('click', function () {
        stop();
        tuned = null;
        playing = null;
        keep();
        show();
      });
    }
    setInterval(tick, 1000);
    // it was on when the last page was left: on again, from wherever the station is now
    if (tuned && state.on) {
      tune(tuned.id, false);
    } else {
      show();
    }
  }

  var xhr = new XMLHttpRequest();

  xhr.open('GET', holder.getAttribute('data-src'), true);
  xhr.onreadystatechange = function () {
    if (xhr.readyState === 4 && xhr.status === 200) {
      try {
        ready(JSON.parse(xhr.responseText));
      } catch (error) {}
    }
  };
  xhr.send();
})();
