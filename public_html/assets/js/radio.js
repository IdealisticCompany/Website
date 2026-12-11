// radio: stations of free music, playing live. each station's songs come in an order of its own, shuffled again every
// time round, the same for everyone (by the station, and how many times round it's been since the radio's first day),
// so whoever tunes in hears what everyone on it hears, from where they are in it. between songs, the station's few
// notes (web audio; silence where there's none). the radio page, the chat's little player and the one on every other
// page (once a station's been picked) all run on this: the station you picked is kept on this browser, and the next
// page picks it up wherever the station is by then. while it plays, our pages change in place (site.js), so this
// stays loaded and the music never stops: each new page's players are found again (mount)
// written the old way (var, no arrow functions) so it runs in internet explorer 11 too, like the stylesheet
(function () {
  'use strict';

  var KEY = 'idealistic-radio';
  // one radio per browser: the tab or window playing says so every second (LIVE), and a new one stays quiet while it
  // does. this tab's own name lasts as it goes from page to page (sessionStorage), so moving on isn't another tab
  var LIVE = 'idealistic-radio-live';
  var ELSEWHERE = 'Playing in another tab or window. Press play to have it here instead.';
  var away = false;
  var TAB = (function () {
    var id = '';

    try {
      id = window.sessionStorage.getItem(LIVE) || '';
      if (!id) {
        id = String(Math.random()).slice(2, 12);
        window.sessionStorage.setItem(LIVE, id);
      }
    } catch (error) {
      id = String(Math.random()).slice(2, 12);
    }
    return id;
  })();
  var START = Date.UTC(2026, 0, 1); // the radio's first day: every station's rounds count from it
  var GAP = 3; // seconds between songs, for the station's notes
  var NOTES = 1.6; // about how long the notes take
  var LOW = 88;
  var HIGH = 108;
  var root = document.documentElement;
  var page = null; // the radio page's set, on the radio page
  var mini = null; // the little player: on the chat, and on every other page once a station's been picked
  var stations = [];
  var byId = {};
  var loading = false;
  var audio = null;
  var ctx = null; // web audio, for the notes
  var tuned = null; // the station picked
  var playing = null; // the song playing now
  var on = false; // the radio is on: playing, or between songs
  var blocked = false; // the browser wants a tap before anything plays
  var broken = {}; // songs that wouldn't play: skipped while this page (and the ones in its place) is open
  var startAt = 0; // where the song starts, once the browser knows how long it is
  var waiting = null; // the timer between songs
  var fading = null;
  var chipIcon = '';
  // how many stations, in words (the build counts the same way)
  var COUNT = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen',
    'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen', 'Twenty'];

  // once a window: a page that comes in place of another finds this one already running
  if (!window.XMLHttpRequest || window.idealisticRadio) {
    return;
  }

  function $(id) {
    return document.getElementById(id);
  }

  // still on the page (not one that another came in place of)
  function there(el) {
    return Boolean(el) && root.contains(el);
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
        window.localStorage.setItem(KEY, JSON.stringify({station: tuned.id, on: on, own: own && own.station === tuned.id ? own : null}));
      } else {
        window.localStorage.removeItem(KEY);
      }
    } catch (error) {}
  }

  // the tab or window playing right now, if one is, and not this one
  function elsewhere() {
    var l;

    try {
      l = JSON.parse(window.localStorage.getItem(LIVE) || 'null');
    } catch (error) {
      l = null;
    }
    return Boolean(l && l.tab !== TAB && now() - l.at < 4000);
  }

  // this one's playing: said, every second (and at once, when it starts)
  function live(playingHere) {
    try {
      if (playingHere) {
        window.localStorage.setItem(LIVE, JSON.stringify({tab: TAB, at: now()}));
      } else if (!elsewhere()) {
        window.localStorage.removeItem(LIVE);
      }
    } catch (error) {}
  }

  // another tab or window started playing: this one stops, without turning the radio off for the rest (not kept)
  function yieldTo() {
    on = false;
    blocked = false;
    clearTimeout(waiting);
    if (audio) {
      audio.pause();
    }
    away = true;
    show();
  }

  // ---------- skipping and picking: a club plan's, or a name's on our domains (site.js keeps which) ----------
  // off the air, theirs: a song of the station's they picked or skipped to, then its next ones, until back to live
  var own = null; // {station, track (its place in the station's songs), from (when it started)}

  function perk() {
    var p;

    try {
      p = JSON.parse(window.localStorage.getItem('idealistic-perks') || 'null');
    } catch (error) {
      p = null;
    }
    return Boolean(p && p.radio);
  }

  // where theirs is: the song, how far in, the notes after it, and what's next (the station's order, from that song)
  function ownWhere(station, at) {
    var list = order(station, Math.floor((at - START) / 1000 / station.round));
    var t;
    var into;
    var pos;
    var guard;

    for (guard = 0; guard < 2 * list.length + 2; guard++) {
      t = station.tracks[own.track];
      into = (at - own.from) / 1000;
      pos = list.indexOf(own.track);
      if (!broken[t.id] && into < t.length + GAP) {
        return {track: t, offset: Math.min(into, t.length), gap: into < t.length ? 0 : t.length + GAP - into, i: pos,
          next: station.tracks[list[(pos + 1) % list.length]]};
      }
      own.track = list[(pos + 1) % list.length];
      own.from += (broken[t.id] ? into : t.length + GAP) * 1000;
    }
    return null;
  }

  function spotOf(station, at) {
    return own && station === tuned && own.station === station.id ? ownWhere(station, at) : where(station, at);
  }

  // theirs from now: the song, at its start
  function ownFrom(station, track) {
    tuned = station;
    own = {station: station.id, track: track, from: now()};
    on = true;
    blocked = false;
    away = false;
    clearTimeout(waiting);
    keep();
    live(true);
    playNow();
  }

  function skip() {
    var spot = tuned && perk() ? spotOf(tuned, now()) : null;
    var list;

    if (spot) {
      list = order(tuned, Math.floor((now() - START) / 1000 / tuned.round));
      ownFrom(tuned, list[(list.indexOf(tuned.tracks.indexOf(spot.track)) + 1) % list.length]);
    }
  }

  function pick(stationId, trackId) {
    var station = byId[stationId];
    var i;

    if (!station || !perk()) {
      return false;
    }
    for (i = 0; i < station.tracks.length; i++) {
      if (station.tracks[i].id === trackId) {
        ownFrom(station, i);
        return true;
      }
    }
    return false;
  }

  function backToLive() {
    own = null;
    keep();
    if (on) {
      playNow();
    } else {
      show();
    }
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
    // its key from where it sits on the dial, low to high, all in one octave however many stations there are
    var base = 196 * Math.pow(2, Math.round((parseFloat(station.freq) - LOW) / (HIGH - LOW) * 12) / 12);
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
  // how loud the radio is, its own and not the device's, kept in this browser. some phones (iphones) won't let a page
  // set an audio's volume: there it goes through the audio graph instead, once it's turned down
  var level = 1, fadeK = 1, gainNode = null, fixedVolume = null, levelLater = false;

  try {
    level = parseFloat(localStorage.getItem('radio-level'));
  } catch (error) {}
  if (!(level >= 0 && level <= 1)) {
    level = 1;
  }

  function loud(k) {
    var a = player(), c, source;

    if (fixedVolume === null) {
      try {
        a.volume = 0.5;
      } catch (error) {}
      fixedVolume = a.volume === 1;
    }
    if (!fixedVolume) {
      a.volume = Math.max(0, Math.min(1, k));
      return;
    }
    if (!gainNode && k < 1) {
      c = wake();
      // through the audio graph only once it's really running (a tap starts it), or it'd go quiet; and as media,
      // so the ring switch doesn't silence it where the browser lets a page say so
      try {
        if (navigator.audioSession) {
          navigator.audioSession.type = 'playback';
        }
      } catch (error) {}
      if (c && c.state !== 'running') {
        levelLater = true;
        return;
      }
      if (c && c.createMediaElementSource && c.createGain) {
        try {
          source = c.createMediaElementSource(a);
          gainNode = c.createGain();
          source.connect(gainNode);
          gainNode.connect(c.destination);
        } catch (error) {
          gainNode = null;
        }
      }
    }
    if (gainNode) {
      gainNode.gain.value = Math.max(0, Math.min(1, k));
    }
  }

  // turned down before the audio graph could start: the next tap starts it and turns the radio down then
  function levelTap() {
    var c, started;

    if (!levelLater) {
      return;
    }
    c = wake();
    started = c && c.state !== 'running' && c.resume ? c.resume() : null;
    if (started && started.then) {
      started.then(function () {
        if (levelLater) {
          levelLater = false;
          loud(level * fadeK);
        }
      }, function () {});
      return;
    }
    levelLater = false;
    loud(level * fadeK);
  }

  function levelShown() {
    var inputs = document.querySelectorAll ? document.querySelectorAll('.radio-level') : [], i;

    for (i = 0; i < inputs.length; i++) {
      inputs[i].value = Math.round(level * 100);
    }
  }

  function setLevel(value) {
    level = Math.max(0, Math.min(1, value));
    try {
      localStorage.setItem('radio-level', String(level));
    } catch (error) {}
    loud(level * fadeK);
    levelShown();
  }

  function levelMoved(event) {
    var target = event.target || event.srcElement;

    if (target && target.className && (' ' + target.className + ' ').indexOf(' radio-level ') >= 0) {
      setLevel(parseFloat(target.value) / 100);
    }
  }

  function player() {
    if (audio) {
      return audio;
    }
    audio = document.createElement('audio');
    audio.preload = 'auto';
    // our songs allow it: so the audio graph can turn them down where a page can't set the volume
    audio.crossOrigin = 'anonymous';
    if (level < 1) {
      loud(level);
    }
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
    // still on its way: the bars wait for it
    audio.addEventListener('waiting', function () {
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
    spot = spotOf(tuned, now());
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
    spot = spotOf(tuned, now());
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
    if (own && own.station !== tuned.id) {
      own = null;
    }
    on = true;
    blocked = false;
    keep();
    away = false;
    live(true);
    if (byHand) {
      notes(tuned);
      fadeK = 0.3;
      loud(level * fadeK);
      clearInterval(fading);
      fading = setInterval(function () {
        fadeK = Math.min(1, fadeK + 0.1);
        loud(level * fadeK);
        if (fadeK >= 1) {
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
    live(false);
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
    note = note || (away ? ELSEWHERE : '');
    var live = on && !blocked && playing && audio && !audio.paused && audio.readyState > 2;
    var buttons;
    var i;
    var title;

    // a page that's gone (another came in its place) shows nothing till the next one's players are found
    if (!there(page)) {
      page = null;
    }
    if (!there(mini)) {
      mini = null;
    }
    title = note || (!tuned ? (COUNT[stations.length] || stations.length) + ' stations, always on.' : blocked ? 'Tap play to keep listening.' : !on ? 'Paused.'
      : playing ? playing.title : tuned.name + ', ' + tuned.freq);
    // playing right now, on every page: what moves while it plays moves (site.css, native/radio.css), and stops with it
    if (live) {
      root.setAttribute('data-air', '');
    } else {
      root.removeAttribute('data-air');
    }
    // the station's colour, for the looks that tint the player with it (native/radio.css)
    if (root.style.setProperty) {
      if (tuned) {
        root.style.setProperty('--station', tuned.colour);
      } else {
        root.style.removeProperty('--station');
      }
    }
    if (page) {
      text($('radio-name'), tuned ? tuned.name : 'Pick a station');
      text($('radio-freq'), tuned ? tuned.freq : '');
      text($('radio-title'), title);
      $('radio-live').hidden = !live || Boolean(own);
      // theirs: skip and back to live, for whoever has the perk; for the rest, one line on what it is
      if (perk()) {
        root.setAttribute('data-perk', '');
      } else {
        root.removeAttribute('data-perk');
      }
      if ($('radio-own')) {
        $('radio-own').hidden = !perk() || !tuned;
        $('radio-back').hidden = !own;
        $('radio-perk').hidden = perk();
      }
      if (on && playing && !note) {
        credit($('radio-credit'), playing);
      } else {
        text($('radio-credit'), tuned ? (on ? 'Up next in a moment.' : tuned.line) : 'Tap one below to tune in.');
      }
      if (tuned) {
        $('radio-needle').style.left = at(tuned.freq);
      }
      buttons = document.querySelectorAll('.station');
      for (i = 0; i < buttons.length; i++) {
        buttons[i].setAttribute('aria-pressed', tuned && buttons[i].getAttribute('data-station') === tuned.id ? 'true' : 'false');
        buttons[i].className = buttons[i].className.replace(/\s*\bon-air\b/g, '') + (live && buttons[i].getAttribute('data-station') === tuned.id ? ' on-air' : '');
      }
    }
    // every station's button, here and in the little player: the one picked, lit
    buttons = document.querySelectorAll('.preset');
    for (i = 0; i < buttons.length; i++) {
      buttons[i].setAttribute('aria-pressed', tuned && buttons[i].getAttribute('data-station') === tuned.id ? 'true' : 'false');
    }
    if (mini) {
      // the chat's is always there in the sidebar; elsewhere (its top row too) once a station's been picked
      mini.hidden = !tuned && !(mini.hasAttribute('data-always') && mini.getAttribute('data-at') === 'side');
      if (mini.hasAttribute('data-float') && !mini.hidden) {
        root.setAttribute('data-radio', mini.getAttribute('data-at') || 'float');
      } else {
        root.removeAttribute('data-radio');
      }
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

    if (on && !blocked) {
      live(true);
    }
    if (there(page)) {
      if (playing && audio && on) {
        $('radio-progress').style.width = Math.min(100, audio.currentTime / playing.length * 100) + '%';
        spot = spotOf(tuned, now());
        // still on its way from where it's kept: say so, not 0:00
        text($('radio-time'), (audio.readyState < 3 && audio.currentTime < 1 ? 'Tuning in…' : clock(audio.currentTime) + ' / ' + clock(playing.length))
          + (spot && spot.next ? ' · Next: ' + spot.next.title : ''));
      } else {
        $('radio-progress').style.width = '0';
        text($('radio-time'), '');
      }
      buttons = document.querySelectorAll('.station');
      for (i = 0; i < buttons.length; i++) {
        station = byId[buttons[i].getAttribute('data-station')];
        spot = station && where(station, now());
        words = buttons[i].querySelector('[data-now-words]');
        text(words, !spot ? '' : spot.gap > 0 ? 'Next: ' + spot.next.title : 'Now: ' + spot.track.title + ' · ' + spot.track.artist);
      }
    }
  }

  // the little player's stations, shown or not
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
    own = tuned && state.own && state.own.station === tuned.id && tuned.tracks[state.own.track] && perk() ? state.own : null;
    // a shared station (/radio/#brass): on the dial, ready to play, unless the radio's already on
    if (page && !(tuned && state.on) && byId[location.hash.slice(1)]) {
      tuned = byId[location.hash.slice(1)];
    }
    controls();
    setInterval(tick, 1000);
    // it was on when the last page was left: on again, from wherever the station is now. unless it's playing in
    // another tab or window: then it's there, not twice
    if (tuned && state.on && elsewhere()) {
      away = true;
      show();
    } else if (tuned && state.on) {
      tune(tuned.id, false);
    } else {
      show();
    }
  }

  function load(src) {
    var xhr = new XMLHttpRequest();

    loading = true;
    xhr.open('GET', src, true);
    xhr.onreadystatechange = function () {
      if (xhr.readyState === 4) {
        loading = false;
        if (xhr.status === 200) {
          try {
            ready(JSON.parse(xhr.responseText));
          } catch (error) {}
        }
      }
    };
    xhr.send();
  }

  // the stations' buttons, the little player's and the radio page's keys: one listener, whichever page is here
  function pressed(event) {
    var el = event.target;
    var id;

    if (!stations.length) {
      return;
    }
    for (; el && el.nodeType === 1 && el !== document.body; el = el.parentNode) {
      id = el.id;
      if (el.getAttribute('data-station')) {
        // a station's card again pauses it; its button (like a car radio's) just keeps it on
        if (tuned && el.getAttribute('data-station') === tuned.id && on && !blocked) {
          if (!/\bpreset\b/.test(el.className)) {
            stop();
          }
        } else {
          tune(el.getAttribute('data-station'), true);
        }
        if (there(mini)) {
          picking(false);
        }
        return;
      }
      if (id === 'radio-skip') {
        skip();
        return;
      }
      if (id === 'radio-back') {
        backToLive();
        return;
      }
      // a song in the credits: theirs to play, with the perk
      if (el.getAttribute('data-track') && perk()) {
        pick(el.getAttribute('data-of'), el.getAttribute('data-track'));
        return;
      }
      if (id === 'radio-pick') {
        picking($('radio-presets').hidden);
        return;
      }
      if (id === 'radio-play') {
        // nothing picked yet: the stations to pick from
        if (!tuned && there(mini)) {
          picking(true);
        } else {
          toggle();
        }
        return;
      }
      if (id === 'radio-next' || id === 'radio-prev') {
        step(id === 'radio-next' ? 1 : -1);
        return;
      }
      if (id === 'radio-off') {
        stop();
        tuned = null;
        playing = null;
        keep();
        show();
        return;
      }
    }
  }

  function shown(el) {
    return Boolean(el) && window.getComputedStyle(el).display !== 'none';
  }

  // the little player outside the chat: above the tab bar on phones, in the sidebar on tablets and computers, and at
  // the bottom of the screen where there's neither (the plain looks, the pages without a tab bar)
  function place() {
    var holder = document.querySelector('.page');
    var tabs;
    var side;
    var gap;
    var at;

    if (!there(mini)) {
      return;
    }
    tabs = document.querySelector('.page > .sys-tabs');
    side = document.querySelector('.page > .sys-side');
    // the chat's: in the sidebar where there is one, out of the way; otherwise in the chat's top row, beside its buttons
    if (mini.hasAttribute('data-always')) {
      var top = document.getElementById('room-top');
      at = shown(side) && !shown(tabs) ? 'side' : 'top';
      if (at === 'side' && mini.parentNode !== side) {
        gap = side.querySelector('.sys-gap');
        side.insertBefore(mini, gap ? gap.nextSibling : null);
      } else if (at === 'top' && top && mini.parentNode !== top) {
        top.appendChild(mini);
      }
      if (mini.getAttribute('data-at') !== at) {
        mini.setAttribute('data-at', at);
        mini.hidden = !tuned && at !== 'side';
      }
      return;
    }
    if (!mini.hasAttribute('data-float')) {
      return;
    }
    mini.style.left = '';
    mini.style.right = '';
    mini.style.bottom = '';
    if (shown(side) && !shown(tabs)) {
      at = 'side';
      gap = side.querySelector('.sys-gap');
      if (mini.parentNode !== side) {
        side.insertBefore(mini, gap ? gap.nextSibling : null);
      }
    } else {
      at = shown(tabs) ? 'tabs' : 'float';
      // above the tab bar: inside it, so it moves with it whatever the browser does while scrolling (its bars
      // shrinking, the screen changing size, the tab bar itself shrinking)
      if (at === 'tabs' && mini.parentNode !== tabs) {
        tabs.appendChild(mini);
      } else if (at === 'float' && mini.parentNode !== holder) {
        holder.appendChild(mini);
      }
    }
    mini.setAttribute('data-at', at);
    if (!mini.hidden) {
      root.setAttribute('data-radio', at);
    }
  }

  // a page is here (the first, or one that came in place of another): its players, found and filled in. the
  // stations load the first time they're wanted: on the radio page, on the chat, or once a station's been picked
  function mount() {
    var src;

    page = $('radio');
    mini = $('radio-mini');
    levelShown();
    if (!mini) {
      root.removeAttribute('data-radio');
    }
    if (mini && !chipIcon) {
      chipIcon = $('radio-chip').innerHTML;
    }
    place();
    if (stations.length) {
      show();
      return;
    }
    src = (page || mini) && (page || mini).getAttribute('data-src');
    if (src && !loading && (page || mini.hasAttribute('data-always') || kept().station)) {
      load(src);
    }
  }

  // back to a page the browser kept as it was: the radio as this browser has it now, from where the station is
  function resume(event) {
    var state;

    if (!event.persisted || !stations.length) {
      return;
    }
    state = kept();
    tuned = byId[state.station] || null;
    if (tuned && state.on && !elsewhere()) {
      tune(tuned.id, false);
    } else {
      on = false;
      clearTimeout(waiting);
      if (audio) {
        audio.pause();
      }
      show();
    }
  }

  // read aloud (speech.js), or a voice message (chat.js): the radio waits while it reads, then comes back where the
  // station is (not kept: the radio is still on for the other pages). why: what it says meanwhile
  var held = false;

  function hold(wait, why) {
    if (wait && on && !blocked) {
      held = true;
      on = false;
      clearTimeout(waiting);
      if (audio) {
        audio.pause();
      }
      show(tuned ? why || 'Back after the reading.' : '');
    } else if (!wait && held) {
      held = false;
      if (tuned) {
        tune(tuned.id, false);
      }
    }
  }

  window.idealisticRadio = {
    hold: hold,
    // playing, or between songs: our pages change in place while it is (site.js)
    on: function () {
      return on && !blocked;
    },
    // a station and the song on it right now, for sharing it (site.js): the one asked for, or the one tuned in
    playing: function (id) {
      var station = id ? byId[id] : tuned;
      var spot = station ? where(station, now()) : null;

      return station ? {id: station.id, name: station.name, freq: station.freq, line: station.line,
        title: spot && spot.gap <= 0 ? spot.track.title : '', artist: spot && spot.gap <= 0 ? spot.track.artist : ''} : null;
    },
    mount: mount,
    // the radio's loudness, 0 to 1: asked, or set
    level: function (value) {
      if (value != null) {
        setLevel(value);
      }
      return level;
    }
  };
  document.addEventListener('click', pressed);
  document.addEventListener('input', levelMoved);
  document.addEventListener('change', levelMoved);
  document.addEventListener('touchend', levelTap, true);
  document.addEventListener('pointerup', levelTap, true);
  document.addEventListener('mouseup', levelTap, true);
  window.addEventListener('resize', place);
  window.addEventListener('pageshow', resume);
  // the perk came, or went (signed in or out): theirs only with it
  window.addEventListener('idealistic-perks', function () {
    if (own && !perk()) {
      backToLive();
    } else {
      show();
    }
  });
  // another tab or window took it
  window.addEventListener('storage', function (event) {
    if (event.key === LIVE && on && elsewhere()) {
      yieldTo();
    }
  });
  window.addEventListener('idealistic-page', mount);
  mount();
})();
