// the try, now a universe: each directory a star, its subdirectories planets, deeper ones moons.
// families are galaxies and near ones are related (names hashed into vectors for now, real embeddings later).
// you fly through it, land to read and post, and black holes take your saved places. all of it stays in this browser
(function () {
  'use strict';

  // ---------- small things ----------
  function $(id) { return document.getElementById(id); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  var DAY = 86400000, MB = 1048576;
  var STYPES = {
    main: { name: 'star', size: 1 },
    giant: { name: 'red giant', size: 1.8, hue: 14 },
    blue: { name: 'blue supergiant', size: 1.4, hue: 212 },
    dwarf: { name: 'white dwarf', size: 0.45, hue: 205 },
    pulsar: { name: 'pulsar', size: 0.3, hue: 192, spin: 2.2 },
    magnetar: { name: 'magnetar', size: 0.32, hue: 285, spin: 0.7 },
    binary: { name: 'binary star', size: 0.8 },
    variable: { name: 'variable star', size: 1 },
    proto: { name: 'protostar, still forming', size: 0.9, hue: 22 }
  };
  var STYPE_BY_NAME = ['main', 'main', 'main', 'pulsar', 'binary', 'variable', 'dwarf', 'magnetar', 'blue', 'binary', 'variable', 'pulsar'];
  var CAP = 100, POST_MAX = 4000, POSTS_A_DAY = 100, DIRS_A_DAY = 20, FILE_MAX = 25 * MB, FILES_ALL = 1024 * MB;
  var DEAD_AFTER = 7 * DAY, DEPTH_MAX = 8, SEG = /^[a-z0-9-]{1,40}$/;

  function hash(s) {
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function seeded(n) {
    var x = hash(String(n)) || 1;
    return function () { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return ((x >>> 0) % 100000) / 100000; };
  }
  function words(s) { return String(s).toLowerCase().split(/[^a-z0-9]+/).filter(Boolean); }
  function size(n) { return n >= MB ? (n / MB).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }
  function heft(s) { return s ? clamp((s.R || 20) / 45 + (s.full || 0) / CAP, 0, 3) : 0; }
  function earths(b) {
    if (b.chan) return Math.max(0.1, Math.round((0.3 + b.chans.reduce(function (n, c) { return n + (c.lines.length || c.said || 0); }, 0) / 6) * 10) / 10);
    if (b.orbit && !b.hole) return Math.max(0.1, Math.round((b.R || 8) * (1 + (b.posts ? b.posts.length : 0) * 0.2)) / 4);
    return Math.round(333000 * Math.pow(0.3 + heft(b), 1.6));
  }
  function earthsText(n) {
    if (n >= 1e6) return (Math.round(n / 1e5) / 10) + ' million earths';
    if (n >= 1e4) return Math.round(n / 1000) + ',000 earths';
    return (n < 10 ? n : Math.round(n)) + (n === 1 ? ' earth' : ' earths');
  }
  function ageHere(b, t) {
    var s = b, e = Math.max(0, (Date.now() - t) / 1000);
    while (s && s.orbit && s.parent) s = s.parent;
    var m = heft(s), k = 1 / (1 + m * 0.6), a = e * k;
    var w = a < 3600 ? 'new' : a < 86400 ? Math.floor(a / 3600) + (Math.floor(a / 3600) === 1 ? ' hour' : ' hours') + ' old' : a < 86400 * 365 ? Math.floor(a / 86400) + (Math.floor(a / 86400) === 1 ? ' day' : ' days') + ' old' : Math.floor(a / 86400 / 365) + ' years old';
    return w + ' here, by a star of ' + earthsText(earths(s)) + (m > 1.2 ? ': time runs slow' : m < 0.4 ? ': time runs quick' : '');
  }
  function ago(t) {
    var s = (Date.now() - t) / 1000;
    if (s < 60) return 'just now';
    if (s < 3600) return Math.floor(s / 60) + ' min ago';
    if (s < 86400) return Math.floor(s / 3600) + ' h ago';
    if (s < 172800) return 'yesterday';
    if (s < 86400 * 365) return Math.floor(s / 86400) + ' days ago';
    var y = Math.floor(s / 86400 / 365);
    return y === 1 ? 'a year ago' : y + ' years ago';
  }

  // ---------- meaning: a name's vector (its words count most, then their letters, then its parents') ----------
  var DIMS = 96;
  function embed(path) {
    var v = new Float32Array(DIMS);
    var parts = path.split('/');
    parts.forEach(function (part, depth) {
      var weight = 0.5 + depth / Math.max(1, parts.length - 1) * 0.5;
      part.split(/[-_ ]+/).forEach(function (word) {
        if (!word) return;
        var h = hash(word);
        v[h % DIMS] += 3 * weight;
        v[(h >>> 12) % DIMS] += 1.5 * weight;
        var w = ' ' + word + ' ';
        for (var i = 0; i < w.length - 2; i++) v[hash(w.substr(i, 3)) % DIMS] += 0.4 * weight;
      });
    });
    var n = 0, i;
    for (i = 0; i < DIMS; i++) n += v[i] * v[i];
    n = Math.sqrt(n) || 1;
    for (i = 0; i < DIMS; i++) v[i] /= n;
    return v;
  }
  function sim(a, b) { var s = 0; for (var i = 0; i < DIMS; i++) s += a[i] * b[i]; return s; }

  // ---------- what it starts with: the old seed directories, and short example posts so it's alive ----------
  var SEED = ['music', 'music/jazz', 'music/jazz/sax', 'music/rock', 'music/rock/guitar', 'music/synths', 'music/classical/piano',
    'games', 'games/chess', 'games/retro', 'games/retro/arcade', 'games/speedrun', 'art', 'art/film-photography', 'art/painting',
    'art/pottery', 'art/film', 'food', 'food/sourdough', 'food/coffee', 'food/street-food', 'code', 'code/javascript', 'code/rust',
    'code/games', 'science', 'science/space', 'science/space/telescopes', 'science/birds', 'nature/hiking', 'nature/gardening',
    'sport', 'sport/running', 'sport/football', 'sport/climbing', 'books', 'books/sci-fi', 'books/poetry', 'travel/trains',
    'travel/japan', 'languages/japanese', 'languages/spanish'];
  // [path, text, hours ago]
  var EXAMPLES = [
    ['music', 'say hi, and what got you into music', 30], ['music', 'one song each, no repeats', 52],
    ['music', 'what are you listening to this week', 80],
    ['music/jazz', 'a slow blues in f is a kind place to start', 5], ['music/jazz', 'old records this week. the sound is warm', 26],
    ['music/jazz', 'one standard a month, slowly', 70], ['music/jazz', 'swing it lighter than you think', 96],
    ['music/jazz/sax', 'softer reeds are easier at first', 9], ['music/jazz/sax', 'long tones before anything else', 60],
    ['music/rock', 'three chords and a loud amp still work', 14],
    ['music/rock/guitar', 'new strings today, it sounds new again', 3], ['music/rock/guitar', 'barre chords hurt for a week, then they stop', 40],
    ['music/synths', 'one oscillator, one filter, a lot of fun', 20],
    ['music/classical/piano', 'ten minutes of scales every morning', 11],
    ['games', 'what are you playing this month', 8], ['games', 'board games count too', 77],
    ['games/chess', 'a puzzle a day, fewer blunders', 2], ['games/chess', 'the endgame is where it clicked', 33],
    ['games/chess', 'slow games teach more than fast ones', 61], ['games/chess', 'castle early, then think', 90],
    ['games/retro', 'cleaned an old cartridge, it boots again', 18], ['games/retro/arcade', 'the high score board was reset tonight', 27],
    ['games/speedrun', 'a new route saves four seconds', 6],
    ['art', 'share something you made this week', 12], ['art', 'small and finished beats big and stuck', 58],
    ['art/film-photography', 'first roll developed at home, two good frames', 22],
    ['art/painting', 'watercolour: less water than you think', 15], ['art/film', 'a quiet film with long takes, worth it', 44],
    ['food', 'what did you cook today', 16],
    ['food/sourdough', 'day five of the starter, bubbles at last', 4], ['food/sourdough', 'a longer cold proof, a better crust', 37],
    ['food/sourdough', 'wet hands, no sticking', 66],
    ['food/street-food', 'the best things come from small carts', 29],
    ['code', 'what are you building', 10], ['code', 'ship small, ship often', 45],
    ['code/javascript', 'small functions, plain names', 7], ['code/javascript', 'the console is a fine first debugger', 48],
    ['code/rust', 'the borrow checker is strict but fair', 16], ['code/games', 'a tiny game loop in sixty lines', 21],
    ['science', 'one thing you learned today', 25],
    ['science/space', 'a clear night is coming, look up', 13], ['science/space', 'the moon rises later every day', 54],
    ['science/space/telescopes', 'saturn\'s rings were sharp tonight', 1], ['science/space/telescopes', 'let it cool outside for half an hour first', 56],
    ['science/birds', 'a robin came to the window this morning', 3],
    ['nature/hiking', 'start early, the views are clearer', 19], ['nature/gardening', 'tomatoes like more sun than you think', 24],
    ['sport', 'moving a little every day', 36],
    ['sport/running', 'easy runs easy, hard runs hard', 6], ['sport/running', 'new shoes, same slow pace, happy', 50],
    ['sport/football', 'a good match last night, a draw that felt fair', 17], ['sport/climbing', 'feet first, then hands', 31],
    ['books', 'what are you reading', 20],
    ['books/sci-fi', 'a short novel about a ship that dreams', 23], ['books/poetry', 'one poem a day, read out loud', 35],
    ['travel/japan', 'trains on time to the minute', 41],
    ['languages/japanese', 'kana first, then a few kanji a day', 9], ['languages/spanish', 'listening every day helps the most', 28],
    // dead ones: nobody posted for a long time
    ['art/pottery', 'the wheel takes patience', 24 * 420], ['travel/trains', 'a night train is a hotel that moves', 24 * 600],
    // what food/coffee held when it reached its limit: an archive now, and the star next to it carries on
    ['food/coffee', 'grind just before you brew', 100], ['food/coffee', 'water just off the boil', 140],
    ['food/coffee', 'a scale makes it the same every day', 170], ['food/coffee', 'light roasts taste of fruit', 210],
    ['food/coffee/continued', 'picking up here: what are you brewing this week', 30]
  ];

  // with doremi.chat, faked here: topics busy there, a few people who opted in to show, and posts a group published
  var GROUP_POSTS = [['books/sci-fi', 'we read a short story about a lighthouse on the moon. we all liked the quiet ending', 12],
    ['books/sci-fi', 'next month: two short novels, one about trains between stars', 60]];
  var BUSY = { music: 1, 'music/jazz': 1, games: 1, 'games/chess': 1, 'science/space': 1, 'food/sourdough': 1, 'code/javascript': 1 };
  if (LIVE_ON) BUSY = LIVE_BUSY;
  var PEOPLE = [['quiet-fox', 'music/jazz'], ['blue-kite', 'games/chess'], ['amber-reed', 'music/jazz/sax'], ['north-pine', 'nature/hiking'],
    ['slow-river', 'books/sci-fi'], ['tidal-moss', 'science/space/telescopes'], ['paper-moon', 'art/film-photography']];
  // ---------- live: what doremi.chat has right now (api.doremi.chat/sheer, read before this starts, index.html).
  // nothing made up: the fixed topics are the galaxies; directories with people in them, closed ones (black holes for
  // a month), the week's real moves, and the 🤖 helpers' talks where it's quiet. a galaxy is a first directory, a star
  // a second, a planet a third, a moon of it a fourth; a number after one only numbers its rooms ----------
  var LIVE = window.SHEER_LIVE || null, LIVE_ON = true, LIVE_API = 'https://api.doremi.chat';
  var ROOT_TOPICS = ['music', 'film', 'books', 'food', 'sport', 'fitness', 'health', 'tech', 'code', 'games', 'art', 'design', 'photo',
    'fashion', 'travel', 'nature', 'animals', 'space', 'science', 'history', 'politics', 'work', 'money', 'ideas', 'mind', 'faith',
    'learning', 'languages', 'family', 'love', 'home', 'crafts', 'cars', 'humour'];
  var LIVE_DIRS = {}, LIVE_ROOMS = [], LIVE_TOTAL = {}, LIVE_MOVES = [], LIVE_BUSY = {};
  function livePath(p) { return String(p || '').toLowerCase().replace(/^\/+|\/+$/g, '').split('/').filter(Boolean).join('/'); }
  // a body's path: four directories at most (a word fourth is a moon of the planet; a number, a room on it)
  function bodyPath(p) { var a = livePath(p).split('/'); return a.slice(0, a.length > 3 && /^[a-z]/.test(a[3]) ? 4 : 3).join('/'); }
  (function () {
    var now = Date.now(), n = 2e6;
    function add(p, at) {
      var parts = bodyPath(p).split('/');
      for (var i = 1; i <= parts.length; i++) { var q = parts.slice(0, i).join('/'); if (q && !LIVE_DIRS[q]) LIVE_DIRS[q] = { own: false, made: at || now, n: ++n, live: true }; }
    }
    ROOT_TOPICS.forEach(function (r) { add(r, now - 400 * DAY); });
    if (!LIVE) return;
    (LIVE.dirs || []).forEach(function (d) {
      var p = livePath(d.path); if (!p) return;
      add(p, d.at);
      LIVE_ROOMS.push({ id: 'r:' + p, path: p, open: 1, n: d.people, at: d.at, lines: [], people: [] });
      LIVE_BUSY[p.split('/')[0]] = 1; LIVE_BUSY[bodyPath(p)] = 1;
    });
    (LIVE.helpers || []).forEach(function (h) {
      var p = livePath(h.path); if (!p) return;
      add(p, h.at);
      // older places come without their lines (said: how many), read when docking
      LIVE_ROOMS.push({ id: 'w' + h.v, path: p, open: 1, helpers: true, title: h.title, at: h.at, people: (h.helpers || []).slice(), said: h.n || 0,
        lines: (h.lines || []).map(function (l, i) { return [l[0], l[1], i ? i - 1 : -1, 0, h.pics && h.pics[i] || null]; }) });
    });
    (LIVE.holes || []).forEach(function (h) {
      var p = livePath(h.path);
      // only a closed star or planet is a black hole; a closed region is just gone from its planet
      if (!p || p.split('/').length > 3 || LIVE_ROOMS.some(function (r) { return bodyPath(r.path) === p; })) return;
      add(p, h.closed);
      LIVE_DIRS[p].hole = { kind: 'dead', at: h.closed, r: 6 };
    });
    var tot = LIVE.totals || {};
    Object.keys(tot).forEach(function (p) {
      var c = livePath(p).split('/');
      for (var i = 1; i <= c.length; i++) { var q = c.slice(0, i).join('/'); LIVE_TOTAL[q] = (LIVE_TOTAL[q] || 0) + (+tot[p] || 0); }
    });
    (LIVE.moves || []).forEach(function (m, i) {
      // someone's or a helper's own going somewhere: drawn as they go (drawWalks, helperSpot), not as a channel's move
      if (m.kind === 'walk' || m.kind === 'helper') return;
      var from = (m.from || []).map(bodyPath).filter(Boolean), to = (m.to || []).map(bodyPath).filter(Boolean);
      if (!from.length || !to.length) return;
      from.concat(to).forEach(function (q) { add(q, m.at); });
      LIVE_MOVES.push({ id: 'lm' + i + '-' + m.at, kind: m.kind, name: livePath(m.from[0]).split('/').pop(), n: Math.max(1, m.people || 1),
        from: from, to: to, took: Math.max(1, Math.round((m.people || 2) / 2)), at: m.at, real: true });
    });
  })();
  function totalOf(path) { return LIVE_TOTAL[livePath(path)] || 0; }
  function countText(n) { return n === 1 ? '1 message ever' : n.toLocaleString() + ' messages ever'; }
  function agoText(at) { var h = (Date.now() - at) / 3600000; return h < 1 ? Math.max(1, Math.round(h * 60)) + ' min ago' : h < 48 ? Math.round(h) + ' h ago' : Math.round(h / 24) + ' days ago'; }

  function addGroupPosts(s) {
    var now = Date.now();
    GROUP_POSTS.forEach(function (e, i) { if (s.dirs[e[0]]) s.posts.push({ id: 'gr' + i, path: e[0], text: e[1], at: now - e[2] * 3600000, ex: true, grp: true, files: [] }); });
    s.grp = 1;
  }

  function today() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }

  function addDirs(s, path, own, made) {
    var parts = path.split('/'), fresh = [];
    for (var i = 1; i <= parts.length; i++) {
      var q = parts.slice(0, i).join('/');
      if (!s.dirs[q]) { s.dirs[q] = { own: !!own, made: made, n: ++s.n }; fresh.push(q); }
    }
    return fresh;
  }

  function seedState() {
    var now = Date.now();
    var s = { v: 2, n: 0, dirs: {}, posts: [], places: [], wild: {}, day: { d: today(), posts: 0, dirs: 0 }, grp: 1 };
    if (LIVE_ON) return s;
    SEED.forEach(function (p) { addDirs(s, p, false, now - 700 * DAY); });
    addDirs(s, 'food/coffee/continued', false, now - 10 * DAY);
    EXAMPLES.forEach(function (e, i) { s.posts.push({ id: 'ex' + i, path: e[0], text: e[1], at: now - e[2] * 3600000, ex: true, files: [] }); });
    addGroupPosts(s);
    s.dirs['art/pottery'].hole = { kind: 'dead', at: now - 30 * DAY, r: 7 };
    s.dirs['travel/trains'].hole = { kind: 'dead', at: now - 90 * DAY, r: 6 };
    s.dirs['food/coffee'].hole = { kind: 'heavy', at: now - 10 * DAY, r: 15 };
    // the old map's own directories come along
    try {
      JSON.parse(localStorage.getItem('try-dirs') || '[]').forEach(function (p) {
        p = String(p).replace(/^\/+|\/+$/g, '');
        var segs = p.split('/');
        if (segs.length <= DEPTH_MAX && segs.every(function (x) { return SEG.test(x); })) addDirs(s, p, true, now);
      });
    } catch (e) { /* nothing to bring */ }
    return s;
  }

  var KEY = 'try-universe';
  var state = null;
  try { state = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { state = null; }
  // the example universe before (v1): only what you made yourself comes along
  if (state && state.v === 1) {
    var keep = {};
    Object.keys(state.dirs || {}).forEach(function (p) { if (state.dirs[p].own) keep[p] = state.dirs[p]; });
    state.dirs = keep; state.posts = (state.posts || []).filter(function (po) { return !po.ex && !po.grp; }); state.v = 2; state.grp = 1;
  }
  if (!state || state.v !== 2) state = seedState();
  if (!state.wild) state.wild = {};
  if (!state.grp) addGroupPosts(state);
  Object.keys(state.wild).forEach(function (p) { if (Date.now() - state.wild[p].seen > 3 * DAY) delete state.wild[p]; });
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch (e) { say('this browser has no room left to keep that'); return false; }
  }
  function day() { if (!state.day || state.day.d !== today()) state.day = { d: today(), posts: 0, dirs: 0 }; return state.day; }
  function filesUsed() { var n = 0; state.posts.forEach(function (p) { (p.files || []).forEach(function (f) { n += f.size; }); }); return n; }
  save();

  // files: in indexeddb, in this browser only
  var dbp = null;
  function db() {
    if (!dbp) {
      dbp = new Promise(function (ok, no) {
        if (!window.indexedDB) { no(new Error('no indexeddb')); return; }
        var r = indexedDB.open('try-universe', 1);
        r.onupgradeneeded = function () { r.result.createObjectStore('files', { keyPath: 'id' }); };
        r.onsuccess = function () { ok(r.result); };
        r.onerror = function () { no(r.error); };
      });
    }
    return dbp;
  }
  function putFiles(recs) {
    return db().then(function (d) {
      return new Promise(function (ok, no) {
        var tx = d.transaction('files', 'readwrite'), st = tx.objectStore('files');
        recs.forEach(function (r) { st.put(r); });
        tx.oncomplete = function () { ok(); };
        tx.onerror = tx.onabort = function () { no(tx.error); };
      });
    });
  }
  var urls = {};
  function fileUrl(id) {
    if (urls[id]) return Promise.resolve(urls[id]);
    return db().then(function (d) {
      return new Promise(function (ok, no) {
        var r = d.transaction('files').objectStore('files').get(id);
        r.onsuccess = function () { if (!r.result) { no(new Error('gone')); return; } urls[id] = URL.createObjectURL(r.result.blob); ok(urls[id]); };
        r.onerror = function () { no(r.error); };
      });
    });
  }

  // ---------- the bodies: kept objects, so whoever points at one keeps pointing at it ----------
  // ---------- chunks: neighbourhoods of meaning, up to 50 top topics each. the first is this one, yours; the others
  // are examples, reached through wormholes. they're made here each time and never saved ----------
  var CHUNKS = [
    { name: 'your cluster' },
    { name: 'the making cluster', dirs: { crafts: ['knitting', 'woodwork', 'pottery'], photography: ['film', 'street', 'night'], writing: ['poetry', 'fiction', 'letters'], design: ['type', 'posters'] } },
    { name: 'the moving cluster', dirs: { running: ['trails', 'marathon'], climbing: ['bouldering', 'alpine'], cycling: ['gravel', 'commute'], dance: ['salsa', 'tango'], yoga: ['morning'] } },
    { name: 'the wondering cluster', dirs: { space: ['telescopes', 'rockets', 'mars'], history: ['rome', 'maps'], philosophy: ['stoics', 'questions'], math: ['puzzles', 'primes'] } }
  ];
  var CHUNK_TEXT = {
    'crafts/knitting': 'first scarf: uneven, and very warm', 'crafts/woodwork': 'a stool with three legs never wobbles',
    'crafts/pottery': 'centring the clay took me a month', 'photography/film': 'a roll of 36 makes you choose',
    'photography/street': 'wait for someone to walk into the light', 'photography/night': 'a tripod and patience, that is all',
    'writing/poetry': 'short lines, long walks', 'writing/fiction': 'the first draft is allowed to be bad',
    'writing/letters': 'a letter by hand, the first in years', 'design/type': 'kerning by eye, then by eye again',
    'design/posters': 'one idea per poster', 'running/trails': 'mud to the knees, smiling anyway',
    'running/marathon': 'week 9 of 16, long run done', 'climbing/bouldering': 'the same problem, the tenth evening',
    'climbing/alpine': 'start before the sun, back before the storm', 'cycling/gravel': 'the road ended, the ride did not',
    'cycling/commute': 'rain jacket in the bag, always', 'dance/salsa': 'lead with the chest, not the arms',
    'dance/tango': 'the pause is part of the dance', 'yoga/morning': 'ten minutes before the phone',
    'space/telescopes': 'saturn\'s rings, from a balcony', 'space/rockets': 'the landing was the best part',
    'space/mars': 'a day there is 40 minutes longer', 'history/rome': 'their concrete still stands',
    'history/maps': 'old maps leave blanks where no one had been', 'philosophy/stoics': 'what is up to me, and what is not',
    'philosophy/questions': 'a good question outlives its answers', 'math/puzzles': 'stuck for a day, solved in the shower',
    'math/primes': 'they never stop, and nobody knows the pattern'
  };
  if (LIVE_ON) CHUNKS = [{ name: 'your cluster' }];
  var CHUNK_OF = {}, CHUNK_DIRS = {}, CHUNK_POSTS = [], CHUNK_GAP = 34000;
  (function () {
    var now = Date.now(), n = 1e6;
    CHUNKS.forEach(function (c, k) {
      if (!c.dirs) return;
      Object.keys(c.dirs).forEach(function (fam) {
        if (state.dirs[fam]) return; // a topic you made yourself stays in your chunk
        CHUNK_OF[fam] = k;
        CHUNK_DIRS[fam] = { own: false, made: now - 600 * DAY, n: ++n };
        c.dirs[fam].forEach(function (s) {
          var p = fam + '/' + s;
          CHUNK_DIRS[p] = { own: false, made: now - 500 * DAY, n: ++n };
          if (CHUNK_TEXT[p]) CHUNK_POSTS.push({ id: 'ck' + n, path: p, text: CHUNK_TEXT[p], at: now - (5 + n % 40) * 3600000, ex: true, files: [] });
        });
      });
    });
  })();
  var GALAXIES_A_CLUSTER = 8;
  // a cluster's name: its biggest topics (the music, games and science cluster), not a number, so you know where a
  // wormhole leads. the example clusters keep theirs
  var CHUNK_NAMES = {};
  function chunkName(k) {
    var c = CHUNKS[k]; if (!c) return 'somewhere far';
    if (c.dirs) return c.name;
    var key = bodies.length + ':' + famList.length, got = CHUNK_NAMES[k];
    if (got && got.key === key) return got.name;
    var w = {};
    // how big each topic is: everything ever written under it, and how many places it has
    bodies.forEach(function (b) { if (b.fam && !b.hole && CHUNK_OF[b.fam] === k) w[b.fam] = (w[b.fam] || 0) + 1 + (b.weight || 0) + (b.posts ? b.posts.length : 0); });
    Object.keys(w).forEach(function (f) { w[f] += (typeof LIVE_TOTAL !== 'undefined' && LIVE_TOTAL[f]) || 0; });
    var top = Object.keys(w).sort(function (a, b) { return w[b] - w[a] || (a < b ? -1 : 1); }).slice(0, 3);
    var name = top.length ? 'the ' + (top.length > 1 ? top.slice(0, -1).join(', ') + ' and ' + top[top.length - 1] : top[0]) + ' cluster' : c.name;
    CHUNK_NAMES[k] = { key: key, name: name };
    return name;
  }
  function chunkOf(fam) {
    if (CHUNK_OF[fam] != null) return CHUNK_OF[fam];
    var n = {};
    Object.keys(CHUNK_OF).forEach(function (f) { n[CHUNK_OF[f]] = (n[CHUNK_OF[f]] || 0) + 1; });
    // smaller clusters, so there's always another one near: a topic joins the one with room whose topics are
    // closest to it, or starts a new one
    var v = embed(fam), best = -1, bs = -Infinity;
    for (var k = 0; k < CHUNKS.length; k++) {
      if ((n[k] || 0) >= GALAXIES_A_CLUSTER || (k > 0 && CHUNKS[k].dirs)) continue;
      var s = 0, m = 0;
      Object.keys(CHUNK_OF).forEach(function (f) { if (CHUNK_OF[f] === k) { s += sim(v, embed(f)); m++; } });
      s = m ? s / m : 0;
      if (s > bs) { bs = s; best = k; }
    }
    if (best < 0) { best = CHUNKS.length; CHUNKS.push({ name: 'cluster ' + (best + 1) }); }
    return (CHUNK_OF[fam] = best);
  }
  // coordinates: the chunk, then x (east), y (up), z (north) from its centre, in tens. share them to meet someone
  var UNIT = 10;
  function coordsOf(o) {
    var k = chunkHere(o) || 0, c = chunkCenter(k);
    return { k: k, x: Math.round((o.x - c.x) / UNIT), y: Math.round((o.y - c.y) / UNIT), z: Math.round((o.z - c.z) / UNIT) };
  }
  // an address is three words: the names nearest to a spot, nearest first. typing them (or words close in meaning)
  // finds the spot again: between those places, closest to the first
  var ANCHORS = null;
  function anchors() {
    if (ANCHORS && ANCHORS.n === bodies.length) return ANCHORS;
    var seen = {}, list = [];
    function add(w, o) { w = String(w).toLowerCase(); if (!w || seen[w]) return; seen[w] = 1; list.push({ w: w, o: o, v: null }); }
    // what circles moves, so each place is pinned where its orbit starts: the address stays the same
    function fixed(b) { if (!b.orbit || !b.parent) return { x: b.x, y: b.y, z: b.z }; var q = fixed(b.oc || b.parent), o = b.orbit; return { x: q.x + o.a.x * o.r, y: q.y + o.a.y * o.r, z: q.z + o.a.z * o.r }; }
    bodies.forEach(function (b) { if (b.kind === 'core' && !b.hole && !b.centre && !b.chan && !b.wild && b.path) add(b.path.split('/').pop(), fixed(b)); });
    famList.forEach(function (fam) { if (galaxies[fam]) add(fam, galaxies[fam]); });
    if (solSetup()) { add('sun', SOL); SOL.planets.forEach(function (o) { add(o.name, { x: SOL.x + SOL.e1.x * o.q.a, y: SOL.y + SOL.e1.y * o.q.a, z: SOL.z + SOL.e1.z * o.q.a }); }); }
    list.n = bodies.length;
    return (ANCHORS = list);
  }
  function addressOf(o) {
    var a = anchors().map(function (x) { var dx = x.o.x - o.x, dy = x.o.y - o.y, dz = x.o.z - o.z; return { w: x.w, d: dx * dx + dy * dy + dz * dz }; });
    a.sort(function (p, q) { return p.d - q.d; });
    return a.slice(0, 3).map(function (x) { return x.w; });
  }
  function coordsText(o) { return addressOf(o).join(' · '); }
  // a word to the place it names, or the one closest to it in meaning (or in spelling, for a near miss)
  function anchorOf(word, k) {
    // after the first word, only places in the same chunk: an address is one spot, not a line across chunks
    var A = anchors().filter(function (x) { return k == null || chunkHere(x.o) === k; }), w = word.toLowerCase(), best = null, bs = 0;
    for (var i = 0; i < A.length; i++) if (A[i].w === w) return A[i];
    var mv = meaningOf(w), ev = embed(w);
    A.forEach(function (x) {
      if (!x.v) { x.v = meaningOf(x.w.replace(/-/g, ' ')); x.e = embed(x.w); }
      var s = cosV(mv, x.v) + 0.6 * sim(ev, x.e);
      if (s > bs) { bs = s; best = x; }
    });
    return bs > 0.35 ? best : null;
  }
  function parseWords(q) {
    var ws = String(q).toLowerCase().split(/[\s·,.]+/).filter(Boolean);
    if (ws.length < 2 || ws.length > 3 || ws.some(function (w) { return !/^[a-z][a-z-]*$/.test(w); })) return null;
    var a0 = anchorOf(ws[0]); if (!a0) return null;
    var as = [a0].concat(ws.slice(1).map(function (w) { return anchorOf(w, chunkHere(a0.o)); }));
    if (as.some(function (a) { return !a; })) return null;
    var wt = [0.62, 0.24, 0.14].slice(0, as.length), sw = 0, x = 0, y = 0, z = 0;
    as.forEach(function (a, i) { x += a.o.x * wt[i]; y += a.o.y * wt[i]; z += a.o.z * wt[i]; sw += wt[i]; });
    return { x: x / sw, y: y / sw + 60, z: z / sw + 60, words: as.map(function (a) { return a.w; }) };
  }
  // "the wondering chunk 124, -3, 88", "wondering 124 -3 88" or just "124 -3 88" (this chunk)
  function parseCoords(q) {
    var pw = parseWords(q); if (pw) return pw;
    var m = String(q).toLowerCase().trim().match(/^(?:(?:the\s+)?([a-z]+)(?:\s+chunk)?\s*[·:,]?\s*)?(-?\d+)[\s,]+(-?\d+)[\s,]+(-?\d+)$/);
    if (!m) return null;
    var k = chunkHere(ship);
    if (m[1]) {
      k = -1;
      CHUNKS.forEach(function (c, i) { if (c.name.split(' ').indexOf(m[1]) >= 0 || chunkName(i).replace(/,/g, '').split(' ').indexOf(m[1]) >= 0) k = i; });
      if (k < 0) return null;
    }
    var c = chunkCenter(k);
    return { x: c.x + +m[2] * UNIT, y: c.y + +m[3] * UNIT, z: c.z + +m[4] * UNIT, k: k };
  }
  var aheadD = 0;
  var COMPASS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
  function heading() {
    var f = forward(ship.yaw, ship.pitch), flat = Math.sqrt(f.x * f.x + f.z * f.z);
    var up = f.y > 0.92 ? 'straight up' : f.y < -0.92 ? 'straight down' : f.y > 0.35 ? 'up' : f.y < -0.35 ? 'down' : '';
    if (flat < 0.4) return up;
    var a = Math.atan2(f.x, f.z), i = ((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8;
    return 'facing ' + COMPASS[i] + (up ? ', ' + up : '');
  }
  // what's ahead: the nearest galaxy roughly in front of you
  function ahead() {
    var f = forward(ship.yaw, ship.pitch), best = null, bd = Infinity;
    famList.forEach(function (fam) {
      var G = galaxies[fam], dx = G.x - ship.x, dy = G.y - ship.y, dz = G.z - ship.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
      if ((dx * f.x + dy * f.y + dz * f.z) / d > 0.93 && d > G.r && d < bd) { bd = d; best = fam; }
    });
    aheadD = best ? bd : 0;
    return best ? 'toward the ' + best + ' galaxy' : '';
  }
  // the clusters all round yours, not in a line: whichever way you fly, the next one comes before deep space does
  var CHUNK_AT = (function () {
    var pts = [];
    for (var i = -3; i <= 3; i++) for (var j = -1; j <= 1; j++) for (var l = -3; l <= 3; l++) {
      // a little uneven, so it doesn't look like a grid
      var r = seeded('cluster at ' + i + ' ' + j + ' ' + l);
      pts.push({ x: (i + (r() - 0.5) * 0.3) * CHUNK_GAP, y: (j * 0.5 + (r() - 0.5) * 0.15) * CHUNK_GAP, z: (l + (r() - 0.5) * 0.3) * CHUNK_GAP, o: i * i + j * j + l * l + r() * 0.1 });
    }
    pts.sort(function (a, b) { return a.o - b.o; });
    pts[0] = { x: 0, y: 0, z: 0 };
    return pts;
  })();
  function chunkCenter(k) { var c = CHUNK_AT[k % CHUNK_AT.length]; return { x: c.x, y: c.y, z: c.z }; }
  function chunkNear(o) {
    var bk = 0, bd = Infinity;
    for (var k = 0; k < CHUNKS.length; k++) { var c = CHUNK_AT[k % CHUNK_AT.length], dx = o.x - c.x, dy = o.y - c.y, dz = o.z - c.z, d = dx * dx + dy * dy + dz * dz; if (d < bd) { bd = d; bk = k; } }
    return { k: bk, d: Math.sqrt(bd) };
  }
  function chunkHere(o) { return chunkNear(o).k; }
  // deep space: far past the last cluster. it lets you look, then slows you and turns you back toward the nearest
  var DEEP_SOFT = 26000, DEEP_HARD = 15000, deepSaid = 0;
  function deepEdge(dt, f) {
    var cn = chunkNear(ship), e = cn.d - DEEP_SOFT;
    if (e <= 0 || !cn.d) return 0;
    var c = chunkCenter(cn.k), n = { x: (ship.x - c.x) / cn.d, y: (ship.y - c.y) / cn.d, z: (ship.z - c.z) / cn.d }, k = clamp(e / DEEP_HARD, 0, 1);
    var vout = ship.vx * n.x + ship.vy * n.y + ship.vz * n.z;
    if (vout > 0) { var cut = vout * Math.min(1, dt * (0.4 + 4 * k)); ship.vx -= n.x * cut; ship.vy -= n.y * cut; ship.vz -= n.z * cut; }
    // past the far edge: drifting back in
    if (k >= 1) { var back = 160; ship.vx -= n.x * back * dt * 3; ship.vy -= n.y * back * dt * 3; ship.vz -= n.z * back * dt * 3; }
    if (f) ship.spd = Math.min(ship.spd, Math.max(80, 2400 * (1 - k)));
    ship.cruise = Math.min(ship.cruise || 0, Math.max(80, 2400 * (1 - k)));
    // the nose comes round, gently, the further out the more
    if (k > 0.25 && !(keys.left || keys.right || keys.up || keys.down || Math.abs(touch.sx) > 0.15 || Math.abs(touch.sy) > 0.15)) {
      var wy = Math.atan2(-n.x, -n.z), wp = Math.asin(clamp(-n.y, -1, 1)), dyw = wy - ship.yaw;
      while (dyw > Math.PI) dyw -= Math.PI * 2; while (dyw < -Math.PI) dyw += Math.PI * 2;
      var tk = Math.min(1, dt * 0.7 * k); ship.yaw += dyw * tk; ship.pitch = clamp(ship.pitch + (wp - ship.pitch) * tk, -1.45, 1.45);
    }
    if (performance.now() - deepSaid > 25000) { deepSaid = performance.now(); say('deep space: nothing out here yet. you\'re drifting back toward ' + chunkName(cn.k), 6000); }
    return k;
  }

  var bodies = [], byPath = {}, galaxies = {}, famList = [];
  var postWords = {};
  function wordsOf(p) { return postWords[p.id] || (postWords[p.id] = words(p.text)); }

  var RANK = { debris: 0, moon: 1, rock: 2, planet: 3, core: 4 }, morphed = [];
  function build() {
    morphed = [];
    var all = {};
    Object.keys(CHUNK_DIRS).forEach(function (q) { all[q] = CHUNK_DIRS[q]; });
    Object.keys(LIVE_DIRS).forEach(function (q) { all[q] = LIVE_DIRS[q]; });
    Object.keys(state.dirs).forEach(function (q) { all[q] = state.dirs[q]; });
    var paths = Object.keys(all).filter(function (q) { return !LIVE_ON || q.split('/').length <= 4; }).sort(function (a, b) { return all[a].n - all[b].n; });
    bodies = [];
    paths.forEach(function (p) {
      var parts = p.split('/');
      var b = byPath[p] || (byPath[p] = { path: p, v: embed(p), x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, seen: false, sx: 0, sy: 0, sr: 0 });
      b.d = all[p]; b.depth = parts.length; b.fam = parts[0]; b.name = parts[parts.length - 1];
      b.parent = parts.length > 1 ? byPath[parts.slice(0, -1).join('/')] : null;
      b.kids = []; b.posts = []; b.hue = hash(parts[0]) % 360; b.orbit = null;
      if (b.parent) b.parent.kids.push(b);
      bodies.push(b);
    });
    state.posts.concat(CHUNK_POSTS).forEach(function (po) { var b = byPath[po.path]; if (b) b.posts.push(po); });
    bodies.forEach(function (b) {
      b.posts.sort(function (a, c) { return c.at - a.at; });
      var bytes = 0, files = 0;
      b.posts.forEach(function (po) { (po.files || []).forEach(function (f) { bytes += f.size; files++; }); });
      b.bytes = bytes; b.files = files;
      b.weight = b.posts.length + bytes / MB;
      // how full it is (made up for now): a seeded base for the old ones, half a MB a post, and its files
      b.full = (b.d.own || b.d.pos || b.d.live ? 0 : (hash('full ' + b.path) % 3000) / 100) + b.posts.length * 0.5 + bytes / MB;
      // every directory is a star: where people dock. subdirectories are smaller ones near their parent, like a
      // cluster; what a directory holds makes it bigger and brighter. planets are its channels (below)
      b.busy = !!BUSY[b.path];
      var w = b.weight + (b.busy ? 8 : 0), s = Math.sqrt(w), was = b.kind;
      // a third directory is a planet, a fourth a moon round it (their size and talk come with their rooms, below)
      b.kind = LIVE_ON && b.depth >= 3 ? 'planet' : 'core';
      b.moon = LIVE_ON && b.depth === 4;
      b.R = b.depth === 1 ? 20 + 5 * s : Math.max(6, (10 + 3 * s) * Math.pow(0.8, b.depth - 2));
      b.lum = 0.45 + 0.55 * Math.min(1, w / 14);
      b.ringed = false;
      if (b.kind === 'core') b.stype = starType(b);
      if (b.dR == null) b.dR = b.R;
      if (was && was !== b.kind && !b.d.hole) { b.morph = performance.now(); b.grew = RANK[b.kind] > RANK[was]; morphed.push(b); }
      b.hole = b.d.hole || null;
      if (b.hole) {
        b.Rh = b.hole.r; b.ring = ringOf(b);
        b.GM = 3000 * b.Rh * b.Rh + 300000;
        b.warnR = Math.sqrt(b.GM / 12);
      } else {
        b.GM = b.kind === 'core' ? 600 * b.R * b.R : b.kind === 'planet' ? 300 * b.R * b.R : 0;
      }
      b.star = byPath[b.fam] || b;
      b.ph = (b.hue + (hash(b.path) % 70) - 35 + 360) % 360;
    });
    addChannels();
    placeGalaxies();
    placeStars();
    addCentres();
    setOrbits();
    markPlaces();
    moveBodies(T || 0);
    genWild();
    if (typeof ghosts !== 'undefined') ghosts = null;
    if (morphed.length && typeof say === 'function' && T) {
      var mb = morphed[0];
      say('/' + mb.path + (mb.grew ? ' grew into ' : ' shrank to ') + (mb.kind === 'planet' ? 'a planet' : mb.kind === 'rock' ? 'a rock' : mb.kind === 'moon' ? 'a moon' : 'debris'), 4000);
    }
  }

  // ---------- meaning, for the planets: what a message is about, as a vector. in the real thing these are the
  // messages' embeddings (doremi.chat makes them); here a small stand-in reads a few dozen ideas from the words. every
  // kind of land and growth below is described in words too, so with real embeddings they're embedded the same way
  // and compared the same way: the closest in meaning wins ----------
  var IDEAS = [
    ['music', 'music song songs piano bass jazz synth synths patch album chord played standards sound pads beat melody band sing guitar drum drums drummer gig jam brushes'],
    ['night', 'night nights midnight late dark evening neon'],
    ['water', 'sea river lake rain water ocean wave waves swim wet fog tide coast bubbles'],
    ['cold', 'snow winter cold ice frost frozen'],
    ['mountain', 'mountain mountains ridge peak hill hills stone rock climb cliff cliffs caves'],
    ['forest', 'forest tree trees garden grow grows leaf wood moss nature wild path'],
    ['city', 'city cities bar street building tower castle fortress wall place'],
    ['machine', 'tool tools machine code bug bugs tests files build built script rename canvas'],
    ['food', 'food bread starter sourdough tea coffee bake baking smells eat cook taste crumb oven flour crust ate fruit'],
    ['space', 'space saturn rings moon star stars planet sky telescope orbit galaxy'],
    ['light', 'lighthouse light lights bright clear sun dawn glow glows lantern fairy'],
    ['story', 'story stories book books read ending chapter write history'],
    ['game', 'blitz chess knight opening game games jumps row excuses play'],
    ['sport', 'ran run runs marathon legs race fast rest sore sport'],
    ['storm', 'thunder storm lightning angry'],
    ['calm', 'quiet slow tired rest soft calm gentle lovely'],
    ['joy', 'happy proud love loved best fun haha lol lovely worth !'],
    ['sad', 'sad died lost tired alone sore'],
    ['question', '? why how what anyone who'],
    ['old', 'old years ten summer history ancient always last'],
    ['new', 'new first start again next fresh made drew'],
    ['travel', 'path trip far away road travel coast journey map'],
    ['heat', 'summer sun warm hot desert sand dry'],
    ['glass', 'glass crystal clear ice']
  ];
  var IDEA_N = IDEAS.length, IDEA_W = {};
  IDEAS.forEach(function (c, i) { c[1].split(' ').forEach(function (w) { (IDEA_W[w] = IDEA_W[w] || []).push(i); }); });
  function meaningOf(text) {
    var v = new Float32Array(IDEA_N), words = String(text).toLowerCase().match(/[a-z][a-z'-]*|[?!]/g) || [];
    words.forEach(function (w) {
      var hit = IDEA_W[w];
      // plurals and endings: "mountains", "rained", "piano's"
      if (!hit && w.length > 4) hit = IDEA_W[w.replace(/'s$|s$|es$|ed$|ing$/, '')];
      if (hit) hit.forEach(function (i) { v[i] += 1; });
    });
    return unitV(v);
  }
  function unitV(v) { var s = 0, i; for (i = 0; i < v.length; i++) s += v[i] * v[i]; s = Math.sqrt(s) || 1; for (i = 0; i < v.length; i++) v[i] /= s; return v; }
  function mixV(list, weights) { var v = new Float32Array(IDEA_N); list.forEach(function (a, j) { var k = weights ? weights[j] : 1; for (var i = 0; i < IDEA_N; i++) v[i] += a[i] * k; }); return unitV(v); }
  function cosV(a, b) { var s = 0; for (var i = 0; i < IDEA_N; i++) s += a[i] * b[i]; return s; }
  // a colour from a meaning, so the alike look alike: each idea has its place round the wheel
  function hueOfV(v) { var x = 0, y = 0; for (var i = 0; i < IDEA_N; i++) { var a = i / IDEA_N * 6.283; x += Math.cos(a) * v[i]; y += Math.sin(a) * v[i]; } return ((Math.atan2(y, x) * 180 / Math.PI) + 360) % 360; }
  // a world's meaning: its channels, and the words of its path
  function worldMeaning(b) {
    if (b.meaning) return b.meaning;
    var vs = b.chans.map(function (c) { return meaningOf(c.path.replace(/[\/-]/g, ' ') + ' ' + c.name.replace(/-/g, ' ') + ' ' + c.lines.map(function (l) { return l[1]; }).join(' ')); });
    return (b.meaning = mixV(vs));
  }
  // kinds of land, each described in words, with how it's shaped and coloured. [hue, saturation, lightness]
  var BIOMES = [
    { id: 'ice', text: 'snow winter cold ice frost glass quiet', amp: 40, rough: 6, lift: 40, terrace: 0, crater: 0, cover: 0.45, snow: 25, frozen: 1, air: [0.9, 1, 1.15],
      pal: [[200, 15, 80], [205, 14, 86], [195, 22, 74], [215, 12, 62], [210, 10, 97]], sea: [0.55, 0.66, 0.76] },
    { id: 'alpine', text: 'mountain ridge peak hill climb stone rock fog dawn', amp: 72, rough: 12, lift: 40, terrace: 0, crater: 0, cover: 0.42, snow: 52, air: [1, 1, 1.05],
      pal: [[40, 30, 60], [120, 30, 34], [95, 28, 40], [25, 10, 42], [210, 15, 95]], sea: [0.02, 0.09, 0.16] },
    { id: 'jungle', text: 'forest garden grow tree leaf rain moss wild nature', amp: 46, rough: 8, lift: 40, terrace: 0, crater: 0, cover: 0.6, snow: 999, air: [0.95, 1.05, 1],
      pal: [[45, 50, 62], [135, 55, 26], [100, 60, 30], [140, 30, 22], [120, 30, 40]], sea: [0.01, 0.11, 0.12] },
    { id: 'ocean', text: 'sea river lake water wave swim tide coast', amp: 34, rough: 6, lift: 24, terrace: 0, crater: 0, cover: 0.42, snow: 999, air: [0.95, 1, 1.08],
      pal: [[45, 60, 74], [150, 45, 38], [170, 40, 45], [30, 15, 45], [40, 20, 80]], sea: [0.0, 0.15, 0.22] },
    { id: 'desert', text: 'summer sun warm sand dry road far travel', amp: 40, rough: 4, lift: 52, terrace: 0, crater: 0, cover: 0.08, snow: 999, air: [1.15, 1, 0.85],
      pal: [[38, 60, 72], [32, 62, 58], [22, 58, 50], [15, 45, 40], [30, 40, 70]], sea: [0.02, 0.12, 0.14] },
    { id: 'neon', text: 'city night bar street synth neon machine lights', amp: 30, rough: 4, lift: 44, terrace: 0.5, crater: 0, cover: 0.3, snow: 999, glow: 0.02, air: [1.05, 0.8, 1.2],
      pal: [[270, 20, 25], [255, 25, 16], [285, 30, 20], [240, 15, 25], [300, 40, 40]], sea: [0.03, 0.02, 0.1], glowC: [300, 90, 65] },
    { id: 'meadow', text: 'food bread bake starter tea coffee smells garden grow fruit', amp: 32, rough: 5, lift: 42, terrace: 0, crater: 0, cover: 0.35, snow: 999, air: [1.08, 1, 0.92],
      pal: [[45, 55, 68], [48, 62, 50], [85, 45, 40], [30, 30, 40], [40, 30, 75]], sea: [0.01, 0.1, 0.16] },
    { id: 'circuit', text: 'code tool machine build bugs tests files script', amp: 50, rough: 3, lift: 44, terrace: 0.85, crater: 0, cover: 0.25, snow: 999, glow: 0.015, air: [0.85, 1.05, 1.1],
      pal: [[190, 15, 45], [185, 25, 24], [200, 20, 30], [210, 10, 35], [180, 40, 60]], sea: [0.0, 0.1, 0.12], glowC: [175, 90, 55] },
    { id: 'moon', text: 'space saturn stars moon sky telescope orbit', amp: 30, rough: 5, lift: 46, terrace: 0, crater: 1, cover: 0.04, snow: 999, air: [0.6, 0.7, 1.0], moons: 2,
      pal: [[230, 6, 60], [230, 6, 55], [220, 5, 48], [230, 5, 40], [220, 5, 75]], sea: [0.02, 0.03, 0.06] },
    { id: 'canyon', text: 'story book read ending chapter old years history', amp: 62, rough: 6, lift: 44, terrace: 0.55, crater: 0, cover: 0.15, snow: 999, air: [1.1, 1, 0.9],
      pal: [[38, 45, 62], [24, 45, 45], [12, 40, 38], [20, 35, 30], [35, 35, 70]], sea: [0.02, 0.1, 0.13] },
    { id: 'plains', text: 'game chess blitz run race marathon play sport', amp: 22, rough: 4, lift: 40, terrace: 0.2, crater: 0, cover: 0.3, snow: 999, air: [1, 1, 1],
      pal: [[45, 50, 65], [100, 40, 42], [80, 45, 48], [60, 20, 45], [60, 15, 80]], sea: [0.01, 0.1, 0.16] }
  ];
  // what a message grows, each described in words
  var GROWTHS = [
    ['mountain', 'mountain ridge peak climb stone rock hill cliff'], ['sea', 'sea river lake water rain swim wave fog tide'],
    ['forest', 'forest tree wood path nature leaf moss wild'], ['orchard', 'food bread bake starter tea coffee smells garden grow taste fruit'],
    ['crystal', 'glass crystal ice clear snow cold frost'], ['tower', 'tower city building castle fortress wall bar street lighthouse'],
    ['circuit', 'code tool machine build bugs tests files script'], ['pipes', 'music song piano bass jazz synth album sound chord played standards pads band drum'],
    ['observatory', 'space saturn stars moon sky telescope orbit night'], ['stacks', 'story book read ending chapter write old years history'],
    ['chess', 'game chess blitz knight opening play lost row'], ['track', 'ran run marathon race legs fast rest sport'],
    ['spire', 'happy proud love best fun joy bright'], ['arch', 'question why how what anyone next path road travel'],
    ['stones', 'sad died lost alone tired sore ancient'], ['dome', '']
  ];
  var GROWTH_V = null, BIOME_V = null, CREATURE_V = null;
  var CREATURES = [['bird', 'sky mountain travel fast space climb far'], ['jelly', 'water sea night calm quiet question rain'], ['blob', 'food home garden happy game music']];
  function meaningsReady() {
    if (GROWTH_V) return;
    GROWTH_V = GROWTHS.map(function (g2) { return meaningOf(g2[1]); });
    BIOME_V = BIOMES.map(function (bm) { return meaningOf(bm.text); });
    CREATURE_V = CREATURES.map(function (c) { return meaningOf(c[1]); });
  }
  function bestOf(vs, v) { var bi = -1, bs = -2; vs.forEach(function (a, i) { var s = cosV(a, v); if (s > bs) { bs = s; bi = i; } }); return { i: bi, s: bs }; }
  // a world's land: the two kinds closest in meaning, mixed by how close
  function biomeOf(v) {
    meaningsReady();
    var ss = BIOME_V.map(function (a, i) { return { i: i, s: cosV(a, v) }; }).sort(function (a, c) { return c.s - a.s; });
    var a = ss[0], c = ss[1], wa = Math.exp(a.s * 8), wc = Math.exp(c.s * 8), k = wc / (wa + wc);
    var A = BIOMES[a.i], C = BIOMES[c.i], mix = function (x, y) { return x + (y - x) * k; };
    var out = { id: A.id, second: C.id, k: k };
    ['amp', 'rough', 'lift', 'terrace', 'crater', 'cover', 'snow', 'frozen', 'glow', 'moons'].forEach(function (f) { out[f] = mix(A[f] || 0, C[f] || 0); });
    out.snow = Math.min(A.snow, C.snow) === 999 ? 999 : mix(Math.min(A.snow, 200), Math.min(C.snow, 200));
    out.air = [0, 1, 2].map(function (i) { return mix(A.air[i], C.air[i]); });
    out.sea = [0, 1, 2].map(function (i) { return mix(A.sea[i], C.sea[i]); });
    out.pal = A.pal.map(function (p, i) { var ra = hslRgb(p[0], p[1], p[2]), rc = hslRgb(C.pal[i][0], C.pal[i][1], C.pal[i][2]); return [mix(ra[0], rc[0]), mix(ra[1], rc[1]), mix(ra[2], rc[2])]; });
    var gc = A.glowC || C.glowC; out.glowC = gc ? hslRgb(gc[0], gc[1], gc[2]) : null;
    return out;
  }

  // ---------- channels are planets: each doremi.chat channel circles the star of its directory. open ones are
  // lit and busy; closed ones stay, cooling. here they're examples; read only (joining and talking is in doremi.chat).
  // lines: [who, text, the line it replies to or -1] ----------
  // people's colours: each picks a favourite in their account. white and near-white are the helpers', so they
  // can't be picked (here, the example people's are made up, yours is in places)
  function colourOk(hex) {
    var m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || ''); if (!m) return false;
    var r = parseInt(m[1], 16) / 255, gg = parseInt(m[2], 16) / 255, b = parseInt(m[3], 16) / 255, mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), l = (mx + mn) / 2;
    var s = mx === mn ? 0 : l > 0.5 ? (mx - mn) / (2 - mx - mn) : (mx - mn) / (mx + mn);
    return !(l > 0.8 || (s < 0.3 && l > 0.45));
  }
  function hueOfHex(hex) {
    var m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex); if (!m) return 0;
    var r = parseInt(m[1], 16), gg = parseInt(m[2], 16), b = parseInt(m[3], 16), mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), d = mx - mn, h = 0;
    if (!d) return 0;
    h = mx === r ? ((gg - b) / d) % 6 : mx === gg ? (b - r) / d + 2 : (r - gg) / d + 4;
    return Math.round((h * 60 + 360) % 360);
  }
  function personColour(n) {
    var h = helperOf(n);
    if (h) return { css: '#ffffff', hue: 'w', helper: h };
    var hue = hash('favourite ' + n) % 360;
    return { css: 'hsl(' + hue + ',70%,64%)', hue: hue, helper: null };
  }
  function whoName(n) { var h = helperOf(n); return h ? '🤖 ' + h.name : n; }
  // where someone talks: their channel by its name, and yours (the one you last went to join from here) marked with you
  var MY_CHAN = 'sheer-in';
  function myChan() { try { return localStorage.getItem(MY_CHAN) || ''; } catch (e) { return ''; } }
  function chanLabel(b, x) { return !x || !x.name || x.name === 'here' ? '/' + String(b.path).split('#')[0] : LIVE_ON ? x.name : '#' + x.name; }
  function isMine(label) { var a = label.replace(/^[#/]+/, ''), m = myChan().replace(/^[#/]+/, ''); return !!m && a === m; }
  function inChip(label) { var mine = isMine(label); return el('span', 'in-chan' + (mine ? ' mine' : ''), label + (mine ? ' · with you' : ' · nearby')); }
  function whoLine(p, who, label) {
    var pc = personColour(who), bb = el('b', pc.helper ? 'who helper' : 'who', whoName(who)); bb.style.color = pc.css;
    var dc = pc.helper ? 'purple' : ROOM_DOTS[who];
    if (dc) p.appendChild(dotEl(dc));
    p.appendChild(bb); p.appendChild(inChip(label)); p.appendChild(document.createTextNode(' '));
  }
  // helpers warm a topic up: the first line in each channel is theirs, people carry on from there
  var HELPER_KEYS = ['plus', 'vip', 'red', 'navy', 'pro', 'pink', 'blue'];
  var WARM = {
    music: ['plus', 'warming this one up: a song you would keep forever? anything slow at midnight counts'],
    games: ['red', 'warming up: one game you would play again from the start, no saves?'],
    food: ['vip', 'warming up: what did you make this week that surprised you? snacks count'],
    science: ['pro', 'a question to start: something small you noticed this week and wondered about?'],
    nature: ['blue', 'warming up: a quiet place outdoors you keep going back to?'],
    code: ['navy', 'to start: one thing you built this week, however small. one at a time'],
    books: ['pro', 'to start: the last line that stayed with you?'],
    sport: ['vip', 'warming up: who is training for something? say it here and it counts'],
    art: ['pink', 'warming up: show something you made, even if it took five minutes'],
    travel: ['red', 'warming up: the best way you ever arrived somewhere?']
  };
  var CHANNELS = LIVE_ON ? [] : [
    { id: 'k1', path: 'music/jazz', name: 'late-night-standards', open: 1, people: ['do', 're', 'mi', 'fa'], lines: [
      ['do', 'anyone up for late night standards? quiet ones, piano and bass', -1], ['re', 'always. round midnight first', 0],
      ['mi', 'the slow version, like rain on a window', 1], ['fa', 'played it in the old bar by the sea last summer', -1],
      ['do', 'that bar had the best tired piano', 3], ['re', 'tired pianos tell the truth', 4], ['mi', 'what should we learn next?', -1]] },
    { id: 'k2', path: 'music/synths', name: 'patch-swap', open: 1, people: ['do', 're', 'mi'], lines: [
      ['do', 'made a patch that sounds like a glass city at night', -1], ['re', 'share it! mine is all thunder and bass', 0],
      ['mi', 'crystal pads plus a slow storm, haha', 1], ['do', 'that is the whole album right there', 2]] },
    { id: 'k3', path: 'games/chess', name: 'blitz-and-tea', open: 1, people: ['do', 're', 'mi', 'fa', 'so'], lines: [
      ['do', 'blitz tonight? tea first', -1], ['re', 'lost three in a row, my tower of excuses is tall', 0],
      ['mi', 'the castle opening is a fortress', 1], ['fa', 'why does the knight always surprise me?', -1], ['so', 'because it jumps the wall', 3]] },
    { id: 'k4', path: 'food/sourdough', name: 'starters', open: 1, people: ['do', 're', 'mi'], lines: [
      ['do', 'my starter is ten years old and smells like a forest after rain', -1], ['re', 'mine died. sad week', -1],
      ['mi', 'oh no. start again, it grows back like a garden', 1], ['re', 'happy now, it bubbles!', 2]] },
    { id: 'k5', path: 'science/space', name: 'night-sky', open: 1, people: ['do', 're'], lines: [
      ['do', 'saturn was clear tonight, rings and all', -1], ['re', 'the moon was a lighthouse over the hills', 0],
      ['do', 'how far away is the nearest star, really?', -1]] },
    { id: 'k6', path: 'nature/hiking', name: 'ridge-walks', open: 1, people: ['do', 're', 'mi', 'fa'], lines: [
      ['do', 'up the ridge at dawn, mountains in fog', -1], ['re', 'the forest path or the river one?', 0],
      ['mi', 'river, then the lake. cold and lovely', 1], ['fa', 'snow on the peak already', -1], ['do', 'winter is coming fast up there', 3]] },
    { id: 'k7', path: 'code/javascript', name: 'small-tools', open: 1, people: ['do', 're', 'mi'], lines: [
      ['do', 'built a tiny tool to rename files, a little machine', -1], ['re', 'bugs?', 0], ['do', 'a whole nest of them, angry ones', 1],
      ['mi', 'tests are the fence around the garden', 2]] },
    { id: 'k8', path: 'books/sci-fi', name: 'short-stories', open: 0, closed: 3, people: ['do', 're', 'mi'], lines: [
      ['do', 'a story about a lighthouse on the moon', -1], ['re', 'quiet ending, I loved it', 0], ['mi', 'cities under glass, next?', -1]] },
    { id: 'k9', path: 'sport/running', name: 'first-marathon', open: 0, closed: 6, people: ['do', 're'], lines: [
      ['do', 'ran my first marathon! legs are stone', -1], ['re', 'proud of you. rest like a river', 0]] },
    { id: 'k10', path: 'music/jazz', name: 'jam-nights', open: 1, people: ['so', 'la', 'do'], lines: [
      ['so', 'who plays drums? we need a drummer for friday', -1], ['la', 'I do, brushes only, quiet room', 0], ['do', 'bring the brushes, the bar has a piano', 1],
      ['so', 'new place by the river, fairy lights everywhere', -1]] },
    { id: 'k11', path: 'food/sourdough', name: 'crumb-shots', open: 0, closed: 12, people: ['fa', 'mi'], lines: [
      ['fa', 'open crumb at last, holes like a sponge', -1], ['mi', 'the oven was too hot, crust like stone', -1], ['fa', 'still ate all of it', 1]] },
    { id: 'k12', path: 'nature/hiking', name: 'trail-maps', open: 1, people: ['la', 'so'], lines: [
      ['la', 'drew a map of the coast path, cliffs and caves', -1], ['so', 'share it, the sea section is the best', 0], ['la', 'long day, sore legs, worth it', -1]] },
    { id: 'k13', path: 'code/javascript', name: 'canvas-art', open: 1, people: ['re', 'so', 'ti'], lines: [
      ['re', 'drew a galaxy with canvas, ten thousand stars', -1], ['so', 'it glows like neon at night', 0], ['re', 'next: rain on glass, like an old song', -1],
      ['ti', 'how do you make the stars twinkle?', -1]] },
    { id: 'k14', path: 'games/chess', name: 'endgame-club', open: 1, people: ['la', 'ti', 'do'], lines: [
      ['la', 'rook endings again. the king has to walk', -1], ['ti', 'the slow king wins the race, every time', 0],
      ['do', 'a puzzle: white to move, only pawns left', -1], ['la', 'the quiet move first, then the pawn', 2]] },
    { id: 'k15', path: 'science/birds', name: 'dawn-chorus', open: 1, people: ['re', 'fa', 'so'], lines: [
      ['re', 'blackbird at five, then the whole street wakes', -1], ['fa', 'a wren, loud for something so small', 0],
      ['so', 'an owl last night, right over the garden', -1], ['re', 'lucky. they never show for me', 2]] },
    { id: 'k16', path: 'science/space/telescopes', name: 'first-light', open: 1, people: ['mi', 'la'], lines: [
      ['mi', 'my first telescope came today, clouds came with it', -1], ['la', 'always the way. the moon will wait', 0],
      ['mi', 'it cleared at two: saturn, rings and all', -1]] },
    { id: 'k17', path: 'code/rust', name: 'borrow-help', open: 1, people: ['do', 'ti', 'so'], lines: [
      ['do', 'the borrow checker and i are not friends yet', -1], ['ti', 'it gets quieter. paste the error?', 0],
      ['so', 'clone it first, make it fast later', 0], ['do', 'it compiled. i was not ready', -1]] },
    { id: 'k18', path: 'food/coffee', name: 'pour-over', open: 1, people: ['fa', 'la', 'mi'], lines: [
      ['fa', 'light roast, slow pour, tastes like berries', -1], ['la', 'what grind?', 0], ['fa', 'like sea salt', 1],
      ['mi', 'my kettle has a thermometer now. no going back', -1]] },
    { id: 'k19', path: 'art/painting', name: 'watercolour-wednesday', open: 1, people: ['re', 'mi', 'ti'], lines: [
      ['re', 'this week: a lighthouse in fog', -1], ['mi', 'fog is just less paint, more water', 0],
      ['ti', 'mine looks like a candle, i am keeping it', 0]] },
    { id: 'k20', path: 'books/poetry', name: 'one-poem-a-day', open: 0, closed: 20, people: ['so', 'la'], lines: [
      ['so', 'a short one about the train home', -1], ['la', 'the last line stayed with me all evening', 0]] },
    { id: 'k21', path: 'sport/football', name: 'five-a-side', open: 1, people: ['do', 're', 'fa', 'so', 'ti'], lines: [
      ['do', 'thursday, seven, the usual pitch', -1], ['re', 'in. bringing the good ball', 0],
      ['fa', 'who is in goal? not me again', 0], ['so', 'i will, my knees say no but fine', 2], ['ti', 'we lost 9-8 and it was great', -1]] },
    { id: 'k22', path: 'travel/trains', name: 'night-trains', open: 1, people: ['mi', 'fa'], lines: [
      ['mi', 'sleeper from vienna, woke up in the mountains', -1], ['fa', 'the best way to arrive anywhere', 0],
      ['mi', 'the breakfast was a roll and a view', 1]] },
    { id: 'k23', path: 'music/classical/piano', name: 'practice-log', open: 1, people: ['la', 'do'], lines: [
      ['la', 'twenty minutes of scales, then the nocturne', -1], ['do', 'slow practice is the fast way', 0]] },
    { id: 'k24', path: 'games/chess', name: 'opening-lab', open: 0, closed: 6, people: ['re', 'so'], lines: [
      ['re', 'the london, every game, no shame', -1], ['so', 'sicilian or nothing', 0]] },
    { id: 'k25', path: 'nature/gardening', name: 'tomato-watch', open: 1, people: ['ti', 'fa', 're'], lines: [
      ['ti', 'first red tomato of the year', -1], ['fa', 'mine are still green and stubborn', 0],
      ['re', 'basil next to them, they like it', 1]] }
  ];
  var chanBodies = {};
  // a directory's channels share one planet: each channel a continent on it
  // and the talk carries on: more of it, so a channel reads like one
  var MORE = {
    music: ['put on something slow while i cook', 'the bass line in the second half, wow', 'live versions are always better, fight me', 'i learned that one by ear, took a week',
      'anyone been to a small gig lately?', 'my neighbour plays trumpet at nine every morning. it is growing on me', 'recommend me one album, no explaining',
      'headphones on, rain outside, perfect', 'that chord at the end still gets me', 'we should do a listening night here', 'played it at half speed until it clicked', 'the old recordings have this warmth'],
    games: ['one more round, then sleep. said that three rounds ago', 'that was a brilliant move, i did not see it coming', 'anyone up for a slow game this weekend?',
      'i keep losing to the same trap', 'rematch? tea is ready', 'the endgame is where i panic', 'saved a puzzle for you all, it is a nice one', 'lost on time, again',
      'learning from my mistakes, mostly the same ones', 'a draw feels like a win today', 'the board is set up on the table all week now', 'good game everyone'],
    food: ['what are you all making this weekend?', 'burned the first one, the second was perfect', 'the kitchen smells amazing', 'my grandmother never measured anything',
      'more salt than you think', 'shared it with the neighbours, they want the recipe', 'patience is the main ingredient', 'tried it with honey, would do again',
      'the oven has moods', 'tea with it, of course', 'photo later, it is gone already', 'simple is best'],
    science: ['saw something odd today and looked it up for an hour', 'clear skies tonight, finally', 'the numbers on that are wild', 'anyone have a good book on this?',
      'my kid asked why and i did not know', 'measured it twice, still surprised', 'nature is better at this than us', 'a small thing, but i noticed it',
      'the old notes were right all along', 'out with the binoculars again', 'wrote it down so i do not forget', 'love when a question opens three more'],
    nature: ['the path was muddy and perfect', 'saw a deer, it saw me, we both froze', 'packed too much again', 'sunrise from the top, worth the alarm',
      'any quiet trails near the coast?', 'the forest after rain smells like nothing else', 'my boots finally gave up', 'took the long way home on purpose',
      'counted twelve kinds of birds', 'the map was wrong, the walk was right', 'cold hands, warm tea', 'going back next week'],
    code: ['it works and i do not know why', 'deleted half of it and it got better', 'small tools are the best tools', 'naming things is the hard part',
      'rubber duck saved me again', 'wrote tests first for once', 'the bug was a typo, of course', 'shipped it, going for a walk',
      'read the docs, they were right', 'refactor friday', 'pairing on it tomorrow if anyone wants', 'made it faster by doing less'],
    books: ['finished it at two in the morning', 'the ending, no spoilers, but wow', 'library haul this week', 'reading slowly on purpose',
      'that first line though', 'anyone want to read along?', 'gave up at page fifty, no regrets', 'reread it, better the second time',
      'the margins are full of my notes', 'short stories for short evenings', 'found a letter inside a used copy', 'one more chapter'],
    sport: ['legs are sore, heart is happy', 'rest day, as planned, mostly', 'new shoes, old route', 'beat my time by a little',
      'the hill won today', 'anyone training in the mornings?', 'stretching is not optional, i learned', 'ran with a friend, went faster',
      'rain run, best kind', 'the team is getting better', 'slow and steady, still counts', 'see you all next week'],
    art: ['made a mess, made something', 'the colours mixed into mud, kept going', 'five minutes a day, day thirty', 'drew my cat, he was not impressed',
      'framed one for the first time', 'anyone tried this paper?', 'the light was good this morning', 'started over three times, the fourth stays',
      'my teacher said loosen up', 'sketchbook is almost full', 'swapped brushes, felt like a new start', 'shared it, a bit nervous'],
    travel: ['the train was late and the view made up for it', 'packed light, regret nothing', 'the best food was the cheapest', 'got lost, found a market',
      'anyone know a quiet place to stay?', 'slow travel is the only travel', 'the locals were so kind', 'missed the bus, caught the sunset',
      'wrote postcards, actually sent them', 'one bag, two weeks', 'learned three words, used them all', 'home now, already planning']
  };
  var CHAT = ['this', 'same here', 'saving this one', 'ha, yes', 'needed to read this today', 'how long did that take?', 'more of this please', 'agreed', 'love that', 'tell us more', 'oh nice', 'you are not alone'];
  function longer(c) {
    if (c.longer) return;
    c.longer = true;
    var pool = MORE[c.path.split('/')[0]];
    if (!pool) return;
    var r = seeded('more ' + c.id), n = 8 + Math.floor(r() * 5), used = {};
    for (var i = 0; i < n; i++) {
      var k = Math.floor(r() * pool.length), tries = 0;
      while (used[k] && tries++ < 20) k = (k + 1) % pool.length;
      used[k] = 1;
      var who = c.people[Math.floor(r() * c.people.length)], re = r() < 0.45 ? Math.max(0, c.lines.length - 1 - Math.floor(r() * 4)) : -1;
      c.lines.push([who, pool[k], re]);
    }
    // comments on messages: seen here, only counted in doremi.chat
    c.comments = {};
    c.lines.forEach(function (l, li) {
      if (r() > 0.3) return;
      var m = 1 + Math.floor(r() * 4), cs = [];
      for (var j = 0; j < m; j++) cs.push([shownName(NAMES_C[Math.floor(r() * NAMES_C.length)]), CHAT[Math.floor(r() * CHAT.length)]]);
      c.comments[li] = cs;
    });
  }
  // people show as their plan (or free), a dot, then their username's letters shuffled: the same every time, never the name itself
  function shownName(u) {
    var PLANS_SHOWN = ['free', 'free', 'free', 'free', 'plus', 'vip', 'red', 'navy', 'pro', 'pink', 'blue'];
    var s = String(u).replace(/[^a-z0-9]/gi, '').toLowerCase().split(''), r = seeded('scramble ' + u), orig = s.join('');
    for (var tries = 0; tries < 4; tries++) {
      for (var i = s.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), x = s[i]; s[i] = s[j]; s[j] = x; }
      if (s.join('') !== orig) break;
    }
    return PLANS_SHOWN[Math.abs(hash('plan ' + u)) % PLANS_SHOWN.length] + '·' + s.join('');
  }
  var NAMES_C = ['lowtide', 'mothlight', 'bramble9', 'quietfox', 'paperplane', 'nightbus', 'cobalt.k', 'saltwind', 'tinyorbit', 'greenroom'];
  function warmUp(c) {
    if (c.warm) return;
    c.warm = true;
    var w = WARM[c.path.split('/')[0]];
    if (!w) return;
    c.lines = [[w[0], w[1], -1]].concat(c.lines.map(function (l) { return [l[0], l[1], l[2] >= 0 ? l[2] + 1 : -1]; }));
    if (c.comments) { var cm = {}; Object.keys(c.comments).forEach(function (k) { cm[+k + 1] = c.comments[k]; }); c.comments = cm; }
  }
  // live: each planet's and moon's rooms (its own, then numbered ones), a star's talk on the star itself
  function addLiveRooms() {
    bodies.forEach(function (b) { b.talks = null; });
    var groups = {};
    LIVE_ROOMS.forEach(function (c) {
      var parts = c.path.split('/'), key = bodyPath(c.path), kn = key.split('/').length;
      if (parts.length < 3) { var s = byPath[c.path]; if (s && !s.hole) (s.talks = s.talks || []).push(c); return; }
      c.name = parts.length > kn ? parts.slice(kn).join(' · ') : 'here';
      (groups[key] = groups[key] || []).push(c);
    });
    bodies.forEach(function (b) { if (b.depth >= 3 && !b.hole && !groups[b.path]) groups[b.path] = []; });
    Object.keys(groups).forEach(function (key) {
      var b = byPath[key];
      if (!b || b.hole || b.depth < 3 || b.depth > 4) return;
      var cs = groups[key].slice().sort(function (a, c) { return (a.path === key ? -1 : 0) - (c.path === key ? -1 : 0) || (c.n || 0) - (a.n || 0); });
      if (!cs.length) cs = [{ id: 'r:' + key, path: key, name: 'here', open: 0, closed: 0, lines: [], people: [] }];
      var lines = 0, folk = [];
      cs.forEach(function (x) {
        lines += x.lines.length; x.people.forEach(function (n) { if (folk.indexOf(n) < 0) folk.push(n); });
        chanBodies[x.path + '#' + x.name] = b;
      });
      var tot = totalOf(key);
      b.chans = cs; b.chan = cs[0]; b.folk = folk; b.meaning = null; b.total = tot;
      b.kind = 'planet'; b.weight = Math.max(lines, tot / 4); b.busy = cs.some(function (x) { return x.open; }); b.cool = !b.busy;
      b.R = Math.min(13, 4 + 1.2 * Math.sqrt(b.weight * 2 + 1)); b.lum = 0.8; b.ringed = folk.length >= 5;
      // a moon: smaller, no rings, lit by the planet's star
      if (b.moon) { b.R = Math.min(6, 2.5 + 0.6 * Math.sqrt(b.weight * 2 + 1)); b.ringed = false; }
      if (b.dR == null) b.dR = b.R;
      b.hole = null; b.GM = 300 * b.R * b.R; b.star = b.moon ? byPath[key.split('/').slice(0, 2).join('/')] || b.parent : b.parent; b.ph = Math.round(hueOfV(worldMeaning(b)));
    });
  }
  // ---------- you, signed in to doremi.chat in this browser: where you've been shapes your discovery, your
  // waypoints, and who's around (dots) ----------
  var ME_KEY = 'doremi-web', TRAVEL = 'sheer-travels', PATH_OK = /^[a-z0-9][a-z0-9_-]*(\/[a-z0-9][a-z0-9_-]*){0,7}$/;
  var ROOM_DOTS = {}, DOT_WORDS = { green: 'here now', blue: 'flying here', yellow: 'away, here today', red: 'away a day or more',
    orange: 'paused', grey: 'no email yet', purple: 'an ai helper' };
  function meNow() { try { var s = JSON.parse(localStorage.getItem(ME_KEY) || 'null'); return s && s.inbox && s.token ? s : null; } catch (e) { return null; } }
  function mePost(path, body) {
    var s = meNow(); if (!s || !LIVE_ON) return Promise.resolve(null);
    body = body || {}; body.inbox = s.inbox; body.token = s.token;
    return fetch(LIVE_API + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), keepalive: true })
      .then(function (r) { return r.status === 200 ? r.json() : null; }).catch(function () { return null; });
  }
  // what your plan lets you do here (red: wormholes anywhere), asked once when you're signed in
  var PERKS = null;
  if (meNow()) mePost('/web/perks').then(function (r) { if (r) PERKS = r; });
  function anywhere() { return !!(PERKS && PERKS.wormholes); }
  function dotEl(colour) {
    var d = el('span', 'dot dot-' + colour); d.title = DOT_WORDS[colour] || ''; d.setAttribute('role', 'img'); d.setAttribute('aria-label', d.title);
    return d;
  }
  // ---------- email perks: what an account, and an email, open here, shown where each is to whoever can't use it yet:
  // locked, a line on what it does, and the way in (doremi.chat's sign-in, or the account page for an email). nothing
  // pretends to work ----------
  var PERK_ACCOUNT = ['where you fly shapes your discovery in doremi.chat', 'waypoints: fly back to each discovery you save',
    'make a planet or a moon, and name it', 'dock a rogue planet and it stays there for everyone',
    'belts: messages round a star nobody answered yet', 'probes: write somewhere far off, see the answers fly back',
    'eclipses: someone into what you\'re into, talking near you', 'who wrote in a place, by username, with their dots'];
  var PERK_MAIL = ['keep your account past today', 'stations: where your contacts are talking, each with their dot',
    'your dot shows blue while you fly here, not grey', 'in doremi.chat: contacts, voice messages, channels that reach everyone into them'];
  // 'out' signed out, 'mail' signed in without an email (the account says, /web/perks), '' all of it open
  function perkState() { return !meNow() ? 'out' : PERKS && PERKS.mail === false ? 'mail' : ''; }
  function perkIcon() {
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    svg.setAttribute('class', 'i lock-i'); svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true');
    use.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', '#i-lock'); svg.appendChild(use);
    return svg;
  }
  // the way in: signing in at doremi.chat, or the account page, where the email goes
  function perkGo(state, words) {
    var b = el('button', 'solid', words || (state === 'out' ? 'sign in at doremi.chat' : 'add your email')); b.type = 'button';
    b.addEventListener('click', function () { warpOut('#dbdbdb', function () { location.href = state === 'out' ? '/' : '/account/'; }); });
    return b;
  }
  // a row in a list, locked: what it does, what opens it, and the way in
  function perkRow(box, words, state, needs) {
    var row = el('div', 'place perk-locked'), sp = el('span', 'small');
    sp.appendChild(perkIcon()); sp.appendChild(document.createTextNode(' ' + words + ' · ' + (needs || (state === 'out' ? 'with an account' : 'with an email'))));
    row.appendChild(sp); row.appendChild(perkGo(state, state === 'out' ? 'sign in' : 'add email')); box.appendChild(row);
  }
  // the settings' list, only for whoever hasn't all of it: what an account opens (signed out), and an email
  function perkRender() {
    var box = $('perkBox'); if (!box) return;
    var st = perkState();
    box.textContent = ''; box.hidden = !st;
    if (!st) return;
    function lines(list) { list.forEach(function (w) { var p = el('p', 'small perk-line'); p.appendChild(perkIcon()); p.appendChild(el('span', null, w)); box.appendChild(p); }); }
    if (st === 'out') { box.appendChild(el('h3', null, 'with an account you can…')); lines(PERK_ACCOUNT); box.appendChild(el('h3', null, 'and with an email')); }
    else box.appendChild(el('h3', null, 'with an email you can…'));
    lines(PERK_MAIL);
    var go = perkGo(st); go.className += ' perk-go'; box.appendChild(go);
  }
  // your contacts, when they can't show yet: where they'd be
  function perkContacts(box) {
    var st = perkState();
    if (st) perkRow(box, 'your contacts, and where they talk', st, st === 'out' ? 'with an account and an email' : '');
  }
  // make a planet here, signed out: the button locked, its tap says so with the way in
  function perkNew() {
    var b = $('p-new-btn'), lock = perkState() === 'out', had = b.querySelector('.lock-i');
    b.classList.toggle('perk-lock', lock);
    if (lock && !had) b.insertBefore(perkIcon(), b.firstChild);
    else if (!lock && had) b.removeChild(had);
  }
  function perkSay(box, words) { box.textContent = words + ' '; box.appendChild(perkGo('out')); }
  // ---------- end email perks ----------

  // where you've been: docked at, or the closest you came to on the way (kept here until you're signed in, then on
  // your account, where it shapes your discovery: a dock as much as a message, a pass a fifth of one)
  var travels = [];
  try { travels = JSON.parse(localStorage.getItem(TRAVEL) || '[]') || []; } catch (e) { travels = []; }
  function travelSave() { try { localStorage.setItem(TRAVEL, JSON.stringify(travels.slice(0, 100))); } catch (e) {} }
  var travelTimer = 0;
  function travelled(path, kind) {
    path = String(path).split('#')[0].toLowerCase();
    if (!PATH_OK.test(path)) return;
    var t0 = travels[0];
    // the same place again soon after: once (a dock after passing it counts as the dock)
    if (t0 && t0.path === path && Date.now() - t0.at < 600000) {
      if (kind !== 'dock' || t0.kind === 'dock') return;
      travels.shift();
    }
    travels.unshift({ path: path, kind: kind, at: Date.now(), sent: false });
    if (travels.length > 100) travels.length = 100;
    travelSave(); renderTravelled();
    clearTimeout(travelTimer); travelTimer = setTimeout(travelSend, 4000);
  }
  function travelSend() {
    var out = travels.filter(function (x) { return !x.sent; }).slice(0, 20);
    if (!out.length || !meNow()) return;
    mePost('/web/travel', { places: out.map(function (x) { return { path: x.path, kind: x.kind, at: x.at }; }) }).then(function (r) {
      if (!r || !r.ok) return;
      out.forEach(function (x) { x.sent = true; }); travelSave();
      if (!r.wait && travels.some(function (x) { return !x.sent; })) travelTimer = setTimeout(travelSend, 4000);
    });
  }
  // passing close: the nearest place within reach, counted once you've gone on from it without docking
  var nearBest = null, nearAcc = 0;
  // your cluster (the solar system's until you fly to another), kept for doremi.chat's list of the helpers
  var myChunk = -1, myChunkKey = '';
  function keepCluster() {
    var k = chunkHere(ship) || 0, key = k + ':' + famList.length;
    if (key === myChunkKey) return;
    myChunk = k; myChunkKey = key;
    try { localStorage.setItem('sheer-cluster', JSON.stringify({ k: k, name: chunkName(k), fams: famList.filter(function (f) { return CHUNK_OF[f] === k; }), at: Date.now() })); } catch (e) {}
  }
  // each 🤖 helper: what it's talking about, where it is (here in your cluster or another), what it's been into lately
  function helperNow(key) {
    var at = LIVE && LIVE.helpersAt && LIVE.helpersAt[key], mine = (LIVE && LIVE.helpers || []).filter(function (p) { return p.helpers.indexOf(key) >= 0; })
      .sort(function (a, b) { return b.at - a.at; });
    // talking only about what's where it is now
    var talk = at ? mine.filter(function (p) { return p.path === at.path; })[0] || null : mine[0], lately = [];
    mine.forEach(function (p) { var r = p.path.split('/')[1]; if (r && lately.indexOf(r) < 0 && lately.length < 3) lately.push(r); });
    return { path: at ? at.path : talk ? talk.path : '', talk: talk || null, lately: lately };
  }
  function renderHelpers() {
    var box = $('helperList'); if (!box) return;
    box.textContent = '';
    keepCluster();
    var rows = HELPERS.map(function (h) {
      var n = helperNow(h.key), b = n.path ? bodyAt(n.path) : null, k = b ? chunkHere(b) : -1;
      return { h: h, n: n, b: b, here: k === myChunk, k: k };
    }).sort(function (a, b) { return (b.here ? 1 : 0) - (a.here ? 1 : 0); });
    rows.forEach(function (r) {
      var row = el('div', 'place helper-row'), sp = el('span');
      sp.appendChild(dotEl('purple')); sp.appendChild(document.createTextNode('🤖 ' + r.h.name + ' · ' + r.h.who));
      var line = r.n.talk ? 'talking about ' + (r.n.talk.title || r.n.talk.path) : r.n.path ? 'quiet for now' : 'between places';
      sp.appendChild(el('span', 'small coord', line));
      if (r.n.path) sp.appendChild(el('span', 'small coord', r.n.path + (r.here ? ' · your cluster' : r.b ? ' · ' + chunkName(r.k) : '')));
      if (r.n.lately.length) sp.appendChild(el('span', 'small coord', 'lately: ' + r.n.lately.join(', ')));
      row.appendChild(sp);
      if (r.b) {
        var go = el('button', null, 'go'); go.type = 'button';
        go.addEventListener('click', function () { var b = bodyAt(r.n.path); if (b) { closeMenus(); flyTo(b); } else say('it moved on'); });
        row.appendChild(go);
      }
      box.appendChild(row);
    });
  }
  function nearTick(dt) {
    nearAcc += dt; if (nearAcc < 0.5) return; nearAcc = 0;
    keepCluster();
    if (ship.landed || eaten) { nearBest = null; return; }
    if (nearBest) {
      var d0 = dist(nearBest.b, ship) - nearBest.b.R;
      if (d0 < nearBest.d) nearBest.d = d0;
      else if (d0 > Math.max(400, nearBest.b.R * 8)) { travelled(nearBest.b.path, 'near'); nearBest = null; }
      return;
    }
    var best = null, bd = Infinity;
    for (var i = 0; i < bodies.length; i++) {
      var b = bodies[i]; if (b.hole || !b.path) continue;
      var d = dist(b, ship) - b.R; if (d < bd) { bd = d; best = b; }
    }
    if (best && bd < Math.max(60, best.R * 3)) nearBest = { b: best, d: bd };
  }
  // here: while this is open and used, doremi.chat shows you blue
  var usedAt = Date.now();
  ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(function (type) {
    window.addEventListener(type, function () { usedAt = Date.now(); }, { passive: true, capture: true });
  });
  setInterval(function () {
    if (document.visibilityState === 'visible' && Date.now() - usedAt < 300000 && meNow()) mePost('/web/here', { where: 'sheer' });
  }, 120000);
  function bodyAt(path) {
    var parts = String(path).split('/');
    while (parts.length) { var b = byPath[parts.join('/')]; if (b) return b; parts.pop(); }
    return null;
  }
  // the menu's lists: where you've been, and your waypoints (the saved discoveries, each where you were saving it)
  function renderTravelled() {
    var box = $('travelList'); if (!box) return;
    box.textContent = '';
    if (!travels.length) { box.appendChild(el('p', 'small', 'none yet. dock somewhere, or fly close past a place')); if (!meNow()) perkRow(box, 'these go to your account and shape your discovery', 'out'); return; }
    var last = travels[0], back = el('button', 'solid', 'to doremi.chat, in /' + last.path); back.type = 'button';
    back.addEventListener('click', function () {
      try { localStorage.setItem(MY_CHAN, '/' + last.path); } catch (e) {}
      clearTimeout(travelTimer); travelSend();
      warpOut('#dbdbdb', function () { location.href = '/?to=' + encodeURIComponent('/' + last.path); });
    });
    box.appendChild(back);
    travels.slice(0, 12).forEach(function (x) {
      var row = el('div', 'place'), sp = el('span', null, '/' + x.path + ' · ' + (x.kind === 'dock' ? 'docked' : 'passed close'));
      sp.appendChild(el('span', 'small coord', ago(x.at))); row.appendChild(sp);
      var go = el('button', null, 'go'); go.type = 'button';
      go.addEventListener('click', function () { var b = bodyAt(x.path); if (b) { closeMenus(); flyTo(b); } else say('that place is gone'); });
      row.appendChild(go); box.appendChild(row);
    });
    if (!meNow()) perkRow(box, 'these go to your account and shape your discovery', 'out');
  }
  function loadWaypoints() {
    var box = $('wayList'); if (!box) return;
    if (!meNow()) { box.textContent = ''; perkRow(box, 'each discovery you save is a waypoint here', 'out'); return; }
    mePost('/web/travels').then(function (r) {
      box.textContent = '';
      var list = r && r.waypoints || [];
      if (!list.length) { box.appendChild(el('p', 'small', 'none yet. save a discovery (idiscover save) and it keeps where you were')); return; }
      list.forEach(function (w) {
        var row = el('div', 'place');
        row.appendChild(el('span', null, (w.name || 'discovery ' + w.id) + (w.path ? ' · /' + w.path : '') + (w.active ? ' · in use' : '')));
        var go = el('button', null, 'fly back'); go.type = 'button';
        go.addEventListener('click', function () { closeMenus(); goWaypoint(w.id); });
        row.appendChild(go); box.appendChild(row);
      });
    });
  }
  // back to a waypoint: that saved discovery is yours again, and you're flown to where you were saving it
  function goWaypoint(id) {
    mePost('/web/waypoint', { id: id }).then(function (r) {
      if (!r) { say('that waypoint didn\'t load. try again in a moment'); return; }
      var b = r.path ? bodyAt(r.path) : null;
      say('back to discovery ' + id + (r.path ? ', at /' + r.path : ''));
      if (b) flyTo(b);
    });
  }

  // a room's recent words, when you dock (empty until doremi.chat lets rooms be read)
  function loadRooms(list, then) {
    var left = 0;
    list.forEach(function (c) {
      if (c.helpers && c.lines.length || c.loaded && Date.now() - c.loaded < 30000) return;
      left++;
      fetch(LIVE_API + '/sheer/room?path=/' + c.path).then(function (r) { return r.json(); }).then(function (d) {
        c.loaded = Date.now();
        // the helpers come as "🤖 Plus": theirs, drawn as theirs
        c.lines = (d.messages || []).map(function (m) { var hk = /^🤖 /.test(m.who) ? m.who.slice(3).toLowerCase() : null; return [hk && HELPER_KEYS.indexOf(hk) >= 0 ? hk : m.who, m.text, -1, m.at || 0, hk && m.pic || null]; });
        c.people = []; c.lines.forEach(function (l) { if (c.people.indexOf(l[0]) < 0) c.people.push(l[0]); });
        // signed in: each writer by their username (the public sees seats), and who's around, as dots
        return meNow() ? mePost('/web/roomdots', { path: c.path }).then(function (r) {
          var dots = r && r.dots || {}, byAt = {};
          Object.keys(dots).forEach(function (k) { ROOM_DOTS[k] = dots[k]; });
          (r && r.names || []).forEach(function (n) { byAt[n.at] = n.who; });
          c.lines.forEach(function (l) { if (HELPER_KEYS.indexOf(l[0]) < 0 && byAt[l[3]]) l[0] = byAt[l[3]]; });
          // (planets-steady) lines from anyone they blocked or muted, or the room removed: not shown on its land
          var hide = r && r.hide || []; c.lines.forEach(function (l) { if (hide.indexOf(l[3]) >= 0) l.hid = 1; });
          c.people = []; c.lines.forEach(function (l) { if (c.people.indexOf(l[0]) < 0) c.people.push(l[0]); });
        }) : null;
      }).catch(function () {}).then(function () { LAND_V++; if (--left === 0 && then) then(); });
    });
  }
  function addChannels() {
    if (LIVE_ON) { addLiveRooms(); return; }
    CHANNELS.forEach(function (c) { longer(c); warmUp(c); });
    var groups = {};
    CHANNELS.forEach(function (c) { var p = byPath[c.path]; if (!p || p.hole) return; (groups[c.path] = groups[c.path] || []).push(c); });
    Object.keys(groups).forEach(function (path) {
      var p = byPath[path], cs = groups[path].slice().sort(function (a, c) { return (c.open ? 1 : 0) - (a.open ? 1 : 0) || c.lines.length - a.lines.length; });
      var key = path + '#', c = cs[0], lines = 0, folk = [];
      cs.forEach(function (x) { lines += x.lines.length; x.people.forEach(function (n) { if (folk.indexOf(n) < 0) folk.push(n); }); x.lines.forEach(function (l) { if (HELPER_KEYS.indexOf(l[0]) >= 0 && folk.indexOf(l[0]) < 0) folk.push(l[0]); }); });
      var b = chanBodies[key] || (chanBodies[key] = { path: key, v: p.v, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, seen: false, sx: 0, sy: 0, sr: 0 });
      cs.forEach(function (x) { chanBodies[x.path + '#' + x.name] = b; });
      b.chans = cs; b.chan = c; b.folk = folk; b.meaning = null;
      b.d = { n: -1 }; b.depth = p.depth + 1; b.fam = p.fam; b.name = '#' + c.name + (cs.length > 1 ? ' and ' + (cs.length - 1) + ' more' : ''); b.parent = p; b.kids = []; b.posts = [];
      b.hue = p.hue; b.orbit = null; b.kind = 'planet'; b.weight = lines; b.full = 0; b.bytes = 0; b.files = 0; b.busy = cs.some(function (x) { return x.open; });
      b.R = Math.min(13, 4 + 1.2 * Math.sqrt(lines * 2)); b.lum = 0.8; b.ringed = folk.length >= 5; b.cool = !b.busy;
      if (b.dR == null) b.dR = b.R;
      // its colour from its meaning: worlds alike in meaning look alike from space too
      b.hole = null; b.GM = 300 * b.R * b.R; b.star = p; b.ph = Math.round(hueOfV(worldMeaning(b)));
      p.kids.push(b); bodies.push(b);
    });
  }
  // ---------- the middle of every galaxy: a spinning black hole. space itself turns with it. falling in, you're not
  // torn apart (it's huge, so the pull hardly differs head to foot) and you come out at the middle of the galaxy
  // closest in meaning. the galaxy's top star sits a little to the side, its planets circling clear of it ----------
  var centres = {}, SPIN = 0.92, ERGO = 2 / (1 + Math.sqrt(1 - SPIN * SPIN)), lastHop = null;
  function addCentres() {
    famList.forEach(function (fam) {
      var G = galaxies[fam];
      var b = centres[fam] || (centres[fam] = { path: '@' + fam, v: G.v, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, seen: false, sx: 0, sy: 0, sr: 0 });
      b.centre = true; b.d = { n: -1 }; b.depth = 0; b.fam = fam; b.name = 'the middle of the ' + fam + ' galaxy'; b.parent = null; b.kids = []; b.posts = [];
      b.hue = G.hue; b.orbit = null; b.kind = 'hole'; b.weight = 0; b.full = 0; b.bytes = 0; b.files = 0; b.busy = false; b.lum = 0; b.ringed = false;
      b.hole = { kind: 'spin', r: 10 }; b.Rh = 10; b.R = 10; b.dR = 10; b.spin = SPIN; b.axis = G.n; b.ring = ringOf(b);
      b.GM = 3000 * b.Rh * b.Rh + 300000; b.warnR = Math.sqrt(b.GM / 12); b.star = b; b.ph = G.hue;
      b.x = G.x; b.y = G.y; b.z = G.z;
      var core = G.core;
      if (core && !core.d.pos) {
        core.hub = b; core.hubOff = b.warnR * 1.7;
        core.x = G.x + G.e1.x * core.hubOff; core.y = G.y + G.e1.y * core.hubOff; core.z = G.z + G.e1.z * core.hubOff;
      }
      bodies.push(b);
    });
  }
  // where a spinning hole lets you out: the galaxy closest in meaning, not straight back to where you just were
  function hopTo(h) {
    var src = galaxies[h.fam];
    var list = famList.filter(function (f) { return f !== h.fam && centres[f]; }).sort(function (a, c) { return sim(src.v, galaxies[c].v) - sim(src.v, galaxies[a].v); });
    return list[0] === lastHop && list[1] ? list[1] : list[0];
  }
  function chanState(c) {
    if (LIVE_ON) return c.helpers ? '🤖 helpers talking' : c.open ? 'live · ' + (c.n || c.people.length) + ((c.n || c.people.length) === 1 ? ' person' : ' people') : 'quiet';
    return c.open ? 'live · ' + c.people.length + ' people' : 'closed ' + c.closed + ' days ago · cooling';
  }

  // where the ship's nose points
  function noseDir() { return forward(ship.yaw, ship.pitch); }
  function norm(v) { var l = Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z) || 1; return { x: v.x / l, y: v.y / l, z: v.z / l }; }
  function cross(a, b) { return { x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x }; }

  // galaxies: one per family, placed one by one so the ones already there never move
  function placeGalaxies() {
    famList = [];
    bodies.forEach(function (b) { if (famList.indexOf(b.fam) < 0) famList.push(b.fam); });
    var placed = [];
    famList.forEach(function (fam) {
      var G = galaxies[fam];
      if (!G) {
        // each chunk around its own centre, laid out against the galaxies of that chunk only
        var ck = chunkOf(fam), cc = chunkCenter(ck), near = placed.filter(function (o) { return chunkOf(o.fam) === ck; });
        var r = seeded('galaxy ' + fam), v = embed(fam), best = { x: cc.x, y: cc.y, z: cc.z }, bestS = Infinity;
        if (near.length) {
          for (var k = 0; k < 200; k++) {
            var c = { x: cc.x + (r() - 0.5) * 18000, y: cc.y + (r() - 0.5) * 4000, z: cc.z + (r() - 0.5) * 18000 }, s = 0;
            for (var j = 0; j < near.length; j++) {
              var o = near[j], d = Math.sqrt((c.x - o.x) * (c.x - o.x) + (c.y - o.y) * (c.y - o.y) + (c.z - o.z) * (c.z - o.z));
              var want = 2600 + (1 - sim(v, o.v)) * 3000;
              s += (d - want) * (d - want) * (d < 2800 ? 20 : 1);
            }
            if (s < bestS) { bestS = s; best = c; }
          }
        }
        var n = norm({ x: (r() - 0.5) * 0.9, y: 1, z: (r() - 0.5) * 0.9 });
        var e1 = norm(cross(n, { x: 1, y: 0, z: 0 })), e2 = cross(n, e1);
        G = galaxies[fam] = { fam: fam, v: v, x: best.x, y: best.y, z: best.z, n: n, e1: e1, e2: e2, hue: hash(fam) % 360, r: 700, arms: 2 + Math.floor(r() * 2), twist: r() * 6 };
      }
      placed.push(G);
    });
  }

  function placeStars() {
    famList.forEach(function (fam) {
      var G = galaxies[fam];
      bodies.forEach(function (b) {
        if (b.fam !== fam) return;
        if (b.d.pos) { b.x = b.d.pos.x; b.y = b.d.pos.y; b.z = b.d.pos.z; }
        else if (b.depth === 1) { b.x = G.x; b.y = G.y; b.z = G.z; G.core = b; }
      });
    });
  }
  function makeDeco(G) {
    // the galaxy's own dust of little stars, in arms
    var r2 = seeded('deco ' + G.fam), N = 480, deco = new Float32Array(N * 4), R = G.r;
    for (var i = 0; i < N; i++) {
      var t = r2(), rad = 60 + t * R * 1.15, arm = Math.floor(r2() * G.arms);
      // across the arm: bunched near its middle, with a thin empty lane on its inner edge (the dust)
      var w = (r2() + r2() - 1) * (0.28 + t * 0.32);
      if (w < -0.02 && w > -0.09) w -= 0.08;
      var ang = arm * Math.PI * 2 / G.arms + rad * 0.004 + G.twist + w;
      var hh = (r2() - 0.5) * 70 * (1 - t * 0.6);
      var ca = Math.cos(ang) * rad, sb = Math.sin(ang) * rad;
      deco[i * 4] = G.x + G.e1.x * ca + G.e2.x * sb + G.n.x * hh;
      deco[i * 4 + 1] = G.y + G.e1.y * ca + G.e2.y * sb + G.n.y * hh;
      deco[i * 4 + 2] = G.z + G.e1.z * ca + G.e2.z * sb + G.n.z * hh;
      deco[i * 4 + 3] = r2();
    }
    G.deco = deco;
  }
  // children orbit their parent, each given room for its own children; black holes go outside, with room to be safe
  var SOLFEGE = ['do', 're', 'mi', 'fa', 'so', 'la', 'ti'];
  function setOrbits() {
    bodies.forEach(function (b) { b.ext = b.centre ? b.warnR * 1.2 : null; b.orbit = null; });
    function ext(b) {
      if (b.ext != null) return b.ext;
      var kids = b.kids.filter(function (k) { return !k.d.pos; }).sort(function (a, c) { return (a.hole ? 1 : 0) - (c.hole ? 1 : 0) || (a.chan ? 0 : 1) - (c.chan ? 0 : 1) || a.d.n - c.d.n; });
      var r = b.hole ? b.warnR * 1.15 : b.kind === 'core' ? b.R * 2.5 + 40 : b.moon || !kids.length ? b.R * 2.2 + 6 : standoff(b) + 6;
      // a top star next to its galaxy's middle: its planets go round outside the hole's reach
      if (b.hub) r = Math.max(r, b.hubOff + b.hub.warnR * 1.3);
      var gap = b.kind === 'core' ? 26 : b.kind === 'planet' ? 8 : 4;
      if (b.kind === 'core' && !b.hole) {
        // seven planets at most, planet do to planet ti; the rest are moons round them, in turn
        var pl = kids.filter(function (k) { return !k.hole; }), holes = kids.filter(function (k) { return k.hole; }), slots = pl.slice(0, 7), moons = [[], [], [], [], [], [], []];
        pl.slice(7).forEach(function (m, i) { moons[i % slots.length].push(m); });
        slots.forEach(function (k, i) {
          k.slot = LIVE_ON && k.kind !== 'planet' ? null : 'planet ' + SOLFEGE[i]; k.oc = null;
          var e = ext(k), mr = e;
          moons[i].forEach(function (m) { m.slot = LIVE_ON && k.kind !== 'planet' ? null : 'a moon of planet ' + SOLFEGE[i]; m.oc = k; var me = ext(m); mr += me + 6; orbitOf(m, mr, me + 4); mr += me + 4; });
          r += mr; orbitOf(k, r, mr + gap); r += mr + gap;
        });
        holes.forEach(function (k) { k.oc = null; var e = ext(k); r += e; orbitOf(k, r, e + gap); r += e + gap; });
      } else kids.forEach(function (k) { k.oc = null; var e = ext(k); r += e; orbitOf(k, r, e + gap); r += e + gap; });
      b.ext = kids.length ? r : b.hole ? b.warnR * 1.2 : b.R * 1.5 + 3;
      if (b.hole) b.ext = Math.max(b.ext, b.warnR * 1.2);
      return b.ext;
    }
    bodies.forEach(function (b) { if (b.depth === 1 || b.d.pos) ext(b); });
    famList.forEach(function (fam) {
      var G = galaxies[fam], R = Math.max(700, (G.core ? G.core.ext + (G.core.hubOff || 0) : 0) + 240);
      if (R !== G.r || !G.deco) { G.r = R; makeDeco(G); }
    });
  }
  // kinds of orbit, each body keeping its own: round, oval, steeply tilted, backwards, over the poles, or an oval
  // that slowly turns. ovals stay narrow enough not to cross their neighbours
  var ORBITS = ['round', 'oval', 'tilted', 'backwards', 'polar', 'turning', 'comet', 'quick', 'round', 'oval', 'comet'];
  function orbitOf(b, rad, room) {
    var r = seeded('orbit ' + b.path), G = galaxies[b.fam], kind = ORBITS[hash('orbit kind ' + b.path) % ORBITS.length];
    var spin = r() * Math.PI * 2, tilt = (r() - 0.5) * (b.depth === 2 ? 0.3 : 0.8);
    if (kind === 'tilted') tilt = (r() < 0.5 ? -1 : 1) * (0.6 + r() * 0.35);
    if (kind === 'polar') tilt = Math.PI / 2 - 0.1;
    var ecc = kind === 'oval' || kind === 'turning' ? Math.min(0.32, 0.9 * (room || 0) / rad) : kind === 'comet' ? 0.62 + r() * 0.2 : 0;
    // a comet: far out most of the time, whipping round its star close in, steeply tilted
    if (kind === 'comet') tilt = (r() < 0.5 ? -1 : 1) * (0.3 + r() * 0.5);
    var cs = Math.cos(spin), sn = Math.sin(spin);
    var a = { x: G.e1.x * cs + G.e2.x * sn, y: G.e1.y * cs + G.e2.y * sn, z: G.e1.z * cs + G.e2.z * sn };
    var c = { x: G.e2.x * cs - G.e1.x * sn, y: G.e2.y * cs - G.e1.y * sn, z: G.e2.z * cs - G.e1.z * sn };
    var ct = Math.cos(tilt), st = Math.sin(tilt);
    var bb = { x: c.x * ct + G.n.x * st, y: c.y * ct + G.n.y * st, z: c.z * ct + G.n.z * st };
    b.orbit = { r: rad, ph: r() * Math.PI * 2, w: Math.min(0.8, 3.2 / Math.pow(rad, 0.8)) * (b.chan ? 1 : 0.25) * (kind === 'quick' ? 3 : kind === 'comet' ? 1.6 : 1), a: a, b: bb, kind: kind,
      e: ecc, dir: kind === 'backwards' ? -1 : 1, pv: kind === 'turning' ? 0.02 + r() * 0.03 : 0 };
  }

  // where on its orbit a body is at time T, from its parent: an oval goes faster near its star (roughly as real
  // orbits do), a turning one's oval swings round slowly
  function orbitPt(o, T, out) {
    var M = o.ph + o.dir * o.w * T, nu = M;
    if (o.e) {
      // kepler: the time along the orbit to the angle round the star (newton, a few steps)
      var E = M + o.e * Math.sin(M);
      for (var it = 0; it < 5; it++) E -= (E - o.e * Math.sin(E) - M) / (1 - o.e * Math.cos(E));
      nu = 2 * Math.atan2(Math.sqrt(1 + o.e) * Math.sin(E / 2), Math.sqrt(1 - o.e) * Math.cos(E / 2));
    }
    var rr = o.e ? o.r * (1 - o.e * o.e) / (1 + o.e * Math.cos(nu)) : o.r, an = nu + o.pv * T;
    var c = Math.cos(an) * rr, s = Math.sin(an) * rr;
    out.x = o.a.x * c + o.b.x * s; out.y = o.a.y * c + o.b.y * s; out.z = o.a.z * c + o.b.z * s;
    return out;
  }
  var OP = { x: 0, y: 0, z: 0 }, OQ = { x: 0, y: 0, z: 0 };
  function moveBodies(T) {
    for (var i = 0; i < bodies.length; i++) {
      var b = bodies[i], o = b.orbit;
      if (b.rogue) { rogueAt(b); continue; }
      if (!o) { b.vx = b.vy = b.vz = 0; continue; }
      if (b.oc) continue;
      var p = b.parent;
      orbitPt(o, T, OP); orbitPt(o, T + 0.05, OQ);
      b.x = p.x + OP.x; b.y = p.y + OP.y; b.z = p.z + OP.z;
      b.vx = p.vx + (OQ.x - OP.x) * 20; b.vy = p.vy + (OQ.y - OP.y) * 20; b.vz = p.vz + (OQ.z - OP.z) * 20;
    }
    for (var j = 0; j < bodies.length; j++) {
      var m = bodies[j], q = m.oc;
      if (!q || !m.orbit) continue;
      orbitPt(m.orbit, T, OP); orbitPt(m.orbit, T + 0.05, OQ);
      m.x = q.x + OP.x; m.y = q.y + OP.y; m.z = q.z + OP.z;
      m.vx = q.vx + (OQ.x - OP.x) * 20; m.vy = q.vy + (OQ.y - OP.y) * 20; m.vz = q.vz + (OQ.z - OP.z) * 20;
    }
  }

  // ---------- out in the empty: directories found as you go ----------
  // around each directory, a few seeded directions lead out to more specific ones, named from a small table of
  // related words (further out, one level deeper). the same place always gives the same ones. they stay empty, dim
  // stars until someone posts; one nobody touches drops out of the save after a few days
  var REL = {
    music: 'jazz rock classical folk electronic blues ambient soul hip-hop metal', jazz: 'bebop swing fusion modal cool-jazz big-band free-jazz latin-jazz',
    bebop: 'hard-bop post-bop rhythm-changes', swing: 'big-band lindy-hop gypsy-jazz', fusion: 'jazz-funk jazz-rock', sax: 'alto tenor soprano baritone reeds',
    rock: 'punk indie prog grunge shoegaze post-rock garage', punk: 'hardcore pop-punk post-punk', indie: 'indie-pop lo-fi dream-pop',
    guitar: 'acoustic electric pedals fingerstyle amps bass', synths: 'modular analog wavetable drum-machines sequencers samplers', modular: 'eurorack patches',
    classical: 'piano violin opera baroque orchestra choir', piano: 'sight-reading technique repertoire jazz-piano', electronic: 'techno house ambient drum-and-bass',
    games: 'chess retro speedrun puzzles board-games rpg strategy indie-games', chess: 'openings endgames tactics blitz variants problems',
    openings: 'sicilian italian queens-gambit london', endgames: 'rook-endings pawn-endings', retro: 'arcade consoles handhelds pixel-art emulation',
    arcade: 'cabinets high-scores shmups fighting', speedrun: 'routes glitches any-percent tas',
    art: 'painting drawing sculpture pottery illustration printmaking', painting: 'watercolour oil acrylic gouache landscapes portraits', watercolour: 'washes pigments',
    'film-photography': '35mm medium-format darkroom cameras film-stocks', film: 'documentary animation short-films cinematography editing', pottery: 'wheel glazes handbuilding kilns',
    food: 'baking fermentation vegan spices tea', sourdough: 'starters scoring rye focaccia', coffee: 'espresso pour-over beans roasting latte-art',
    'street-food': 'tacos noodles dumplings markets', baking: 'bread pastry cakes cookies', tea: 'green-tea oolong matcha',
    code: 'python web databases tools', javascript: 'node browsers typescript canvas frameworks', rust: 'async embedded wasm crates', python: 'data scripts notebooks',
    web: 'css html accessibility performance', science: 'physics chemistry biology geology maths', space: 'planets black-holes rockets stars galaxies',
    telescopes: 'refractors reflectors mounts eyepieces astrophotography', birds: 'birdsong owls migration feeders raptors', physics: 'quantum relativity optics',
    'black-holes': 'event-horizons accretion lensing', nature: 'forests mountains oceans foraging camping', hiking: 'trails gear long-distance mountains',
    gardening: 'vegetables herbs flowers compost houseplants', sport: 'cycling swimming tennis yoga', running: 'trail-running marathons 5k shoes track',
    football: 'tactics five-a-side goalkeeping fans', climbing: 'bouldering sport-climbing trad alpine', books: 'fantasy mystery history comics short-stories',
    'sci-fi': 'space-opera cyberpunk hard-sci-fi time-travel', poetry: 'haiku sonnets free-verse spoken-word', travel: 'europe road-trips backpacking islands',
    trains: 'night-trains sleepers railways timetables', japan: 'tokyo kyoto hokkaido onsen', languages: 'french german italian korean',
    japanese: 'kana kanji grammar listening', spanish: 'grammar conversation vocabulary podcasts'
  };
  function rel(w) { return REL[w] ? REL[w].split(' ') : null; }
  var WILD_SEE = 2300, WILD_KEEP = 3 * DAY;
  var wildAll = [], wildObj = {}, wilds = [];
  function genWild() {
    wildAll = [];
    var fixed = bodies.filter(function (b) { return b.kind === 'core' || b.d.pos; }), taken = {};
    bodies.forEach(function (A) {
      var an = A.d && A.d.pos ? A : A.star;
      if (A.hole || !an || an.hole) return;
      var G = galaxies[A.fam], out = an === G.core ? { x: 0, y: 0, z: 0 } : norm({ x: an.x - G.x, y: an.y - G.y, z: an.z - G.z });
      for (var j = 0; j < 3; j++) {
        var r = seeded('wild ' + A.path + ' ' + j);
        var dir = norm({ x: r() - 0.5 + out.x * 0.7, y: (r() - 0.5) * 0.5 + out.y * 0.7, z: r() - 0.5 + out.z * 0.7 });
        var path = A.path, word = A.name;
        for (var k = 1; k <= 3; k++) {
          var list = rel(word), base = path;
          // no words for this one: a sibling, from its parent's words
          if (!list && k === 1 && A.parent && rel(A.parent.name)) { list = rel(A.parent.name); base = A.parent.path; }
          if (!list) break;
          var start = Math.floor(r() * list.length), next = null, used = base.split('/');
          for (var t = 0; t < list.length; t++) { var w = list[(start + t) % list.length]; if (w !== word && used.indexOf(w) < 0) { next = w; break; } }
          if (!next) break;
          path = base + '/' + next; word = next;
          if (path.split('/').length > DEPTH_MAX) break;
          var d0 = (an.ext || 400) + 120 + k * 380 + r() * 120;
          if (state.dirs[path] || taken[path]) continue;
          var p = state.wild[path] || { x: an.x + dir.x * d0, y: an.y + dir.y * d0, z: an.z + dir.z * d0 };
          if (fixed.some(function (b) { return dist(b, p) < 260; })) continue;
          taken[path] = 1;
          wildAll.push({ path: path, x: p.x, y: p.y, z: p.z });
        }
      }
    });
  }
  function wildBody(c) {
    var o = wildObj[c.path], parts = c.path.split('/');
    if (!o) {
      o = wildObj[c.path] = { path: c.path, wild: true, x: c.x, y: c.y, z: c.z, vx: 0, vy: 0, vz: 0, depth: parts.length, fam: parts[0], name: parts[parts.length - 1],
        hue: hash(parts[0]) % 360, kind: 'debris', R: 2, dR: 2, lum: 0.2, weight: 0, full: 0, posts: [], kids: [], files: 0, bytes: 0, GM: 0, d: { own: false, made: Date.now() }, fade: 0, sx: 0, sy: 0, sr: 0 };
      o.star = o;
    }
    var pp = parts.slice(0, -1).join('/');
    o.parent = byPath[pp] || wildObj[pp] || null;
    return o;
  }
  var wildAt = 0, wildDirty = false, wildSaved = 0;
  function updateWild(now) {
    if (now - wildAt < 400) return;
    wildAt = now;
    var cap = Q === 2 ? 40 : Q === 1 ? 24 : 12, near = [], keep = {};
    wildAll.forEach(function (c) { if (state.dirs[c.path]) return; var d = dist(c, ship); if (d < WILD_SEE) near.push({ c: c, d: d }); });
    near.sort(function (a, b) { return a.d - b.d; });
    wilds = near.slice(0, cap).map(function (n) { var o = wildBody(n.c); keep[o.path] = 1; return o; });
    [ship.landed && ship.landed.b, ship.trip && ship.trip.b, open].forEach(function (b) { if (b && b.wild && !keep[b.path]) { wilds.push(b); keep[b.path] = 1; } });
    var t = Date.now();
    wilds.forEach(function (o) {
      var w = state.wild[o.path];
      if (!w) { state.wild[o.path] = { x: o.x, y: o.y, z: o.z, seen: t }; wildDirty = true; }
      else if (t - w.seen > 3600000) { w.seen = t; wildDirty = true; }
    });
    if (wildDirty && t - wildSaved > 5000) { wildDirty = false; wildSaved = t; save(); }
  }
  // someone posts in one, or makes one under it: it becomes a real directory, staying where it was found
  function realize(b) {
    if (!b.wild) return b;
    addDirs(state, b.path, true, Date.now()).forEach(function (q) {
      var w = state.wild[q] || wildObj[q];
      if (w) state.dirs[q].pos = { x: w.x, y: w.y, z: w.z };
      delete state.wild[q];
    });
    save(); build();
    var real = byPath[b.path];
    if (ship.landed && ship.landed.b === b) ship.landed.b = real;
    if (open === b) open = real;
    return real;
  }

  build();

  // ---------- the ship ----------
  // trails: where this browser flew, a point every half second. the same shape could later come from a server,
  // others' flights, delayed and with no names: { at: when it started (ms), dt: seconds between points, pts: [x, y, z, ...] }
  // made-up ones carry sim: true, so the real service can count them and swap them out
  var TRAILS = 'try-trails', TRAIL_PTS = 720, TRAIL_KEEP = 12, TRAILS_WANT = 6;
  var trails = [];
  try { trails = (JSON.parse(localStorage.getItem(TRAILS) || '{}').trails || []).filter(function (t) { return t && t.pts && t.pts.length >= 12 && !t.sim; }); } catch (e) { trails = []; }
  var past = trails.slice(), mine = { at: Date.now(), dt: 0.5, pts: [] }, sampleT = 0, keptAt = 0, ghosts = null;
  function recordTrail(dt) {
    sampleT += dt;
    if (sampleT < 0.5) return;
    sampleT = 0;
    var n = mine.pts.length;
    if (n && Math.abs(mine.pts[n - 3] - ship.x) + Math.abs(mine.pts[n - 2] - ship.y) + Math.abs(mine.pts[n - 1] - ship.z) < 4) return;
    if (n >= TRAIL_PTS * 3) return;
    mine.pts.push(Math.round(ship.x), Math.round(ship.y), Math.round(ship.z));
    if (performance.now() - keptAt > 5000) keepTrail();
  }
  function keepTrail() {
    keptAt = performance.now();
    // where anyone flies isn't kept, yours included: the ships about are made up from where they're headed
    try { localStorage.removeItem(TRAILS); } catch (e) {}
    return;
    var all = past.concat([mine]).slice(-TRAIL_KEEP);
    try { localStorage.setItem(TRAILS, JSON.stringify({ v: 1, trails: all })); } catch (e) { /* no room: they just aren't kept */ }
  }
  window.addEventListener('pagehide', keepTrail);

  // until enough real flights exist, made-up ones fill the gap, fewer as real ones come: seeded, so the same each time.
  // they go between real directories, stop by stars, lean toward busy and new places, pass black holes at a safe distance
  function simTrails(count) {
    var out = [], pool = bodies.filter(function (b) { return !b.hole; }), holes = bodies.filter(function (b) { return b.hole; });
    if (pool.length < 3) return out;
    function pull(b) {
      var w = 1;
      if (b.busy) w *= 4;
      if (b.d.own || (b.posts[0] && Date.now() - b.posts[0].at < 3 * DAY)) w *= 3;
      if (b.kind === 'core') w *= 2;
      return w;
    }
    for (var i = 0; i < count; i++) {
      var r = seeded('sim trail ' + i), pts = [], cur = pool[Math.floor(r() * pool.length)];
      var x = cur.x + (r() - 0.5) * 900, y = cur.y + (r() - 0.5) * 300, z = cur.z + (r() - 0.5) * 900;
      var legs = 3 + Math.floor(r() * 3);
      for (var l = 0; l < legs && pts.length < TRAIL_PTS * 3; l++) {
        // next: among the closest few, the busy and new ones more likely
        var near = pool.filter(function (b) { return b !== cur; }).sort(function (a, c) { return dist(a, cur) - dist(c, cur); }).slice(0, 8);
        var tot = 0; near.forEach(function (b) { tot += pull(b); });
        var pick = r() * tot, nx = near[0];
        for (var j = 0; j < near.length; j++) { pick -= pull(near[j]); if (pick <= 0) { nx = near[j]; break; } }
        var stop = standoff(nx), dir = norm({ x: x - nx.x, y: y - nx.y, z: z - nx.z });
        var tx = nx.x + dir.x * stop, ty = nx.y + dir.y * stop, tz = nx.z + dir.z * stop;
        // a black hole near the way: a look from a safe distance
        var hole = null;
        holes.forEach(function (h) { if (!hole && r() < 0.5 && dist(h, { x: (x + tx) / 2, y: (y + ty) / 2, z: (z + tz) / 2 }) < 2500) hole = h; });
        var cx = (x + tx) / 2 + (r() - 0.5) * 500, cy = (y + ty) / 2 + (r() - 0.5) * 200, cz = (z + tz) / 2 + (r() - 0.5) * 500;
        if (hole) { var hd = norm({ x: cx - hole.x, y: cy - hole.y, z: cz - hole.z }), far = hole.warnR * 1.8; cx = hole.x + hd.x * far; cy = hole.y + hd.y * far; cz = hole.z + hd.z * far; }
        var len = Math.sqrt((tx - x) * (tx - x) + (ty - y) * (ty - y) + (tz - z) * (tz - z)) + 1, n = Math.max(4, Math.round(len / (140 + r() * 120)));
        for (var k = 1; k <= n; k++) {
          var u = k / n, e = u * u * (3 - 2 * u), a1 = (1 - e) * (1 - e), a2 = 2 * (1 - e) * e, a3 = e * e;
          pts.push(Math.round(a1 * x + a2 * cx + a3 * tx), Math.round(a1 * y + a2 * cy + a3 * ty), Math.round(a1 * z + a2 * cz + a3 * tz));
        }
        // docked a while: a slow half circle around it
        var wait = 6 + Math.floor(r() * 14), ref = Math.abs(dir.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 };
        var s2 = norm({ x: dir.y * ref.z - dir.z * ref.y, y: dir.z * ref.x - dir.x * ref.z, z: dir.x * ref.y - dir.y * ref.x });
        for (k = 1; k <= wait; k++) {
          var th = k / wait * 1.2, c = Math.cos(th), sn = Math.sin(th);
          pts.push(Math.round(nx.x + (dir.x * c + s2.x * sn) * stop), Math.round(nx.y + (dir.y * c + s2.y * sn) * stop), Math.round(nx.z + (dir.z * c + s2.z * sn) * stop));
        }
        var last = pts.length - 3;
        x = pts[last]; y = pts[last + 1]; z = pts[last + 2]; cur = nx;
      }
      out.push({ at: 0, dt: 0.5, pts: pts, sim: true });
    }
    return out;
  }
  function ghostList() {
    if (LIVE_ON) return [];
    if (!ghosts) ghosts = past.slice(-TRAILS_WANT).concat(simTrails(Math.max(0, TRAILS_WANT - past.length)));
    return ghosts;
  }

  var T = 0;
  var ship = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, bank: 0, back: 34, landed: null, trip: null, thrust: 0 };
  var START = null;
  function startSpot() {
    var G = galaxies[famList[0]], d = norm({ x: -G.e1.x + G.n.x * 0.3 - G.e2.x * 0.5, y: -G.e1.y + G.n.y * 0.3 - G.e2.y * 0.5, z: -G.e1.z + G.n.z * 0.3 - G.e2.z * 0.5 });
    var far = Math.max(900, G.r * 1.1), p = { x: G.x + d.x * far, y: G.y + d.y * far, z: G.z + d.z * far };
    var f = norm({ x: G.x - p.x, y: G.y - p.y, z: G.z - p.z });
    return { x: p.x, y: p.y, z: p.z, yaw: Math.atan2(f.x, f.z), pitch: Math.asin(f.y) };
  }
  // where you begin: a random spot in your chunk, never inside a gravity well or near a black hole
  function spawnSpot() {
    var home = famList.filter(function (f) { return chunkOf(f) === 0 && galaxies[f]; });
    for (var tries = 0; tries < 40 && home.length; tries++) {
      var G = galaxies[home[Math.floor(Math.random() * home.length)]], u = Math.random() * 6.283, w = (Math.random() - 0.5) * 0.8;
      var far = Math.max(900, G.r * 1.1) * (1 + Math.random() * 0.6);
      var p = { x: G.x + Math.cos(u) * Math.cos(w) * far, y: G.y + Math.sin(w) * far * 0.5, z: G.z + Math.sin(u) * Math.cos(w) * far };
      var ok = bodies.every(function (b) { return b.hole ? dist(b, p) > b.warnR * 2.5 : b.kind !== 'core' || dist(b, p) > b.R * 8 + 200; });
      if (!ok) continue;
      var f = norm({ x: G.x - p.x, y: G.y - p.y, z: G.z - p.z });
      return { x: p.x, y: p.y, z: p.z, yaw: Math.atan2(f.x, f.z), pitch: Math.asin(f.y) };
    }
    return startSpot();
  }
  function toStart() {
    START = spawnSpot();
    ship.x = START.x; ship.y = START.y; ship.z = START.z; ship.yaw = START.yaw; ship.pitch = START.pitch;
    ship.vx = ship.vy = ship.vz = 0; ship.spd = 0; ship.landed = null; ship.trip = null; ship.docking = null; ship.undocked = null;
  }
  toStart();

  // no limit up or down: you can loop right over. past straight up you're upside down, so left and right swap
  // to stay true on screen. wrapped to one turn either way
  function wrapA(a) { while (a > Math.PI) a -= Math.PI * 2; while (a <= -Math.PI) a += Math.PI * 2; return a; }
  function turnSign() { return Math.cos(ship.pitch) < 0 ? -1 : 1; }
  // the same way you face, the right way up (before the autopilot turns you)
  function upright() {
    if (Math.cos(ship.pitch) >= 0) return;
    ship.yaw = wrapA(ship.yaw + Math.PI); ship.pitch = wrapA((ship.pitch > 0 ? Math.PI : -Math.PI) - ship.pitch);
  }
  function forward(yaw, pitch) { var cp = Math.cos(pitch); return { x: Math.sin(yaw) * cp, y: Math.sin(pitch), z: Math.cos(yaw) * cp }; }
  function faceTo(x, y, z) {
    var f = norm({ x: x - ship.x, y: y - ship.y, z: z - ship.z });
    ship.yaw = Math.atan2(f.x, f.z); ship.pitch = clamp(Math.asin(f.y), -1.45, 1.45);
  }
  function dist(a, b) { var dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z; return Math.sqrt(dx * dx + dy * dy + dz * dz); }
  function standoff(b) { return b.sol ? b.R * (b.q && b.q.look === 'saturn' ? 4.5 : 3.2) + 30 : b.point ? 0 : b.hole ? b.warnR * 1.25 : b.R * 2.6 + 18; }
  function readRange(b) { return b.warnR * 1.8; }
  function landRange(b) { return b.R + Math.max(30, b.R * 1.5); }

  var keys = {}, touch = { sx: 0, sy: 0, fwd: false, rev: false }, timeRate = 1;
  var nearBody = null, holeNear = null, holeK = 0;
  var eaten = null, flash = 0, FALL_SEE = 3.6;

  // ---------- light, and past it ----------
  // speeds are in c, the speed of light (299,792,458 m/s). up to light: you can only get closer, never reach it,
  // and the sky crowds ahead (aberration), blue ahead and red behind (doppler), and your clock runs slow (γ).
  // past light, nothing speeds up through it: a warp bubble (alcubierre's) moves space itself. it needs flat space,
  // so it won't form near heavy things and gives out where space curves; the flatter, the faster. inside it you
  // steer as usual (the real thing couldn't: its front is out of reach, but controls stay easy), your clock runs with the universe's, the sky ahead squeezes to
  // a point and nothing from behind catches up. what it sweeps up on the way spills out ahead when it stops
  var LIGHT = 1000, HYPER_MAX = 40;
  function wellAt(x, y, z) {
    // how curved space is here: the strongest single pull nearby
    var s = 0;
    for (var i = 0; i < bodies.length; i++) { var o = bodies[i]; if (!o.GM) continue; var dx = o.x - x, dy = o.y - y, dz = o.z - z; s = Math.max(s, o.GM / Math.max(Math.sqrt(dx * dx + dy * dy + dz * dz), o.R || o.Rh || 1)); }
    return s;
  }
  // how it plays: arcade (the default: physics softened so flying is easy) or realistic (as the science says. good luck)
  function isReal() { return !!(state && state.mode === 'real'); }
  var WELL_FLAT = 60, WELL_EDGE = 700;
  function flatness(x, y, z) { return clamp(1 - (wellAt(x, y, z) - WELL_FLAT) / (WELL_EDGE - WELL_FLAT), 0, 1); }
  // easy to use: it goes anywhere but right next to a black hole; heavy places only slow it
  function nearHole(x, y, z) { for (var i = 0; i < bodies.length; i++) { var o = bodies[i]; if (o.hole && Math.abs(o.x - x) + Math.abs(o.y - y) + Math.abs(o.z - z) < (o.warnR || 300) * 1.2) return true; } return false; }
  function hyperMax(x, y, z) {
    if (nearHole(x, y, z)) return 0;
    var f = flatness(x, y, z);
    // realistic: a warp bubble only holds where space is nearly flat
    if (isReal()) return f < 0.35 ? 0 : 1 + (HYPER_MAX - 1) * f * f;
    return 1.5 + (HYPER_MAX - 1.5) * f * f;
  }
  function cText(v) {
    var b = v / LIGHT;
    if (b < 0.005) return '0 c';
    if (b < 1) return (b >= 0.999 ? Math.min(0.9999, b).toFixed(4) : b >= 0.99 ? b.toFixed(3) : b.toFixed(2)) + ' c';
    return (b < 10 ? b.toFixed(1) : Math.round(b)) + ' c';
  }
  function hyperOn(k) {
    if (ship.landed || ship.trip || warp || deep || eaten || surf) return false;
    var mx = hyperMax(ship.x, ship.y, ship.z);
    if (mx < 1.05) { if (!ship.hyperNo || performance.now() - ship.hyperNo > 6000) { ship.hyperNo = performance.now(); say(isReal() && !nearHole(ship.x, ship.y, ship.z) ? 'space curves too much here for a warp bubble: get away from heavy things first' : 'too close to a black hole for a warp bubble: move away from it first', 4000); } return false; }
    ship.hyper = { k: Math.min(k, mx), want: k, swept: 0, t: 0 };
    ship.cruise = 0; ship.held = 0;
    sfx('warp');
    if (!state.hyperSeen) { state.hyperSeen = 1; save(); say('past light: a warp bubble moves space around you, you don\'t move through it. it gives out where space curves, near anything heavy. s to drop back under light', 7000); }
    return true;
  }
  function hyperOff(why) {
    var H0 = ship.hyper; if (!H0) return;
    ship.hyper = null;
    var f = forward(ship.yaw, ship.pitch), sp = 0.3 * LIGHT;
    ship.vx = f.x * sp; ship.vy = f.y * sp; ship.vz = f.z * sp; ship.spd = sp; ship.cruise = 0;
    // what it swept up spills out ahead of you
    burst = { t: 0, at: performance.now(), k: clamp(H0.swept / 60000, 0.15, 1), f: f };
    sfx('boom', null, 2);
    if (why) say(why, 4500);
  }
  var burst = null;
  function stepHyper(dt) {
    var H0 = ship.hyper; H0.t += dt;
    var fwd = keys.fwd || touch.fwd, rev = keys.rev || touch.rev;
    if (rev) { hyperOff('back under light. what the bubble gathered on the way spilled out ahead of you'); return; }
    if (fwd) H0.want = Math.min(HYPER_MAX, Math.max(H0.want, H0.k) * (1 + dt * 0.6));
    // steering stays easy: the bubble just re-forms the way you turn (a bit slower than usual)
    var tx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0) + touch.sx, ty = (keys.up ? 1 : 0) - (keys.down ? 1 : 0) - touch.sy;
    ship.tx = (ship.tx || 0) + (clamp(tx, -1, 1) - (ship.tx || 0)) * Math.min(1, dt * 5);
    ship.ty = (ship.ty || 0) + (clamp(ty, -1, 1) - (ship.ty || 0)) * Math.min(1, dt * 5);
    ship.yaw = wrapA(ship.yaw + ship.tx * 1.1 * dt * turnSign()); ship.pitch = wrapA(ship.pitch + ship.ty * 0.9 * dt);
    var mx = hyperMax(ship.x, ship.y, ship.z);
    if (mx < 1.05) { hyperOff('a black hole ahead: the bubble gave out, you\'re back under light'); return; }
    if (chunkNear(ship).d > DEEP_SOFT) { hyperOff('deep space: nothing to curve space round out here, the bubble gave out'); return; }
    H0.k += (Math.min(H0.want, mx) - H0.k) * Math.min(1, dt * (H0.want > H0.k ? 1.2 : 4));
    var f = forward(ship.yaw, ship.pitch), sp = H0.k * LIGHT;
    ship.x += f.x * sp * dt; ship.y += f.y * sp * dt; ship.z += f.z * sp * dt;
    ship.vx = f.x * sp; ship.vy = f.y * sp; ship.vz = f.z * sp; ship.spd = sp;
    H0.swept += sp * dt;
    ship.thrust = 2; timeRate = 1; holeNear = null; holeK = 0;
  }
  // the slider: 0 to 60 is up to light (0.99 c at 59), past 60 is warp, 1 c to HYPER_MAX c
  // up to 0.9 c along most of it, then each step a nine closer (0.99, 0.999, 0.9999 c), never light itself
  function sliderSpeed(v) {
    if (v < 60) return v <= 50 ? v / 50 * 0.9 * LIGHT : (1 - 0.1 * Math.pow(10, -3 * Math.min(1, (v - 50) / 9.5))) * LIGHT;
    return LIGHT * Math.pow(HYPER_MAX, (v - 60) / 40) * (v === 60 ? 1.001 : 1);
  }
  function speedSlider(s) { var b = s / LIGHT; return b <= 0.9 ? b / 0.9 * 50 : b < 1 ? 50 + 9.5 * Math.min(1, -Math.log(Math.max(1e-4, 1 - b) / 0.1) / Math.LN10 / 3) : 60 + 40 * Math.log(b) / Math.log(HYPER_MAX); }
  // the speed as a quantum wave: a matter wave's length is h/p, so the faster you go the tighter it gets. past light,
  // crossing between here and doremi.chat: stars streak out from the middle (leaving) or in toward it (arriving)
  function warpDraw(out, t0, dur, done) {
    var cv = $('warp'), w = innerWidth, h = innerHeight, dp = DPR || 1;
    cv.width = Math.round(w * dp); cv.height = Math.round(h * dp);
    // the same stars on both sides of the crossing (doremi.chat and site.js draw these too), so one page's last frame
    // is the next one's first
    var c = cv.getContext('2d'), st = [], sd = 12345;
    function sr() { sd = (sd * 1103515245 + 12345) % 2147483648; return sd / 2147483648; }
    for (var i = 0; i < 240; i++) st.push({ a: sr() * 6.283, r: sr(), s: 0.4 + sr() });
    // arriving: on from where the page's early stars got to, slowing down
    var drift = out ? 0 : (window.__warpDrift || 0), lastF = performance.now();
    (function frame() {
      var now = performance.now(), u = Math.min(1, (now - t0) / dur), k = out ? u * u : 1 - u;
      if (!out) drift += (now - lastF) / 1000 * 0.9 * k; lastF = now;
      c.setTransform(dp, 0, 0, dp, 0, 0); c.clearRect(0, 0, w, h);
      c.fillStyle = 'rgba(3,4,10,' + (out ? Math.min(1, u * 1.4) : 1 - u) + ')'; c.fillRect(0, 0, w, h);
      var R = Math.hypot(w, h) / 2;
      st.forEach(function (s) {
        var d0 = (s.r * 0.9 + k * s.s * 1.6 + drift * s.s) % 1.4 * R, d1 = d0 + (8 + k * 160) * s.s;
        var x = Math.cos(s.a), y = Math.sin(s.a);
        c.strokeStyle = 'rgba(200,220,255,' + (0.3 + 0.6 * k) + ')'; c.lineWidth = 1 + k;
        c.beginPath(); c.moveTo(w / 2 + x * d0, h / 2 + y * d0); c.lineTo(w / 2 + x * d1, h / 2 + y * d1); c.stroke();
      });
      if (u < 1) requestAnimationFrame(frame); else if (done) done();
    })();
  }
  function warpOut(to, done) {
    var cv = $('warp'); cv.classList.add('on'); sfx('dock');
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setTimeout(done, 300); return; }
    // at full rush, gone: the page we go to picks up these same stars (site.js) and slows them down there
    try { sessionStorage.setItem('idealistic-space', String(Date.now())); } catch (e) {}
    warpDraw(true, performance.now(), 1100, function () { setTimeout(done, 30); });
  }
  function warpIn() {
    window.__warpGo = true;
    var cv = $('warp'); cv.style.transition = 'none'; cv.classList.add('on');
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { cv.classList.remove('on'); return; }
    warpDraw(false, performance.now(), 1400, function () { cv.style.transition = ''; cv.classList.remove('on'); });
  }

  // a wave packet racing along. the part up to your speed is lit
  function drawSpeedWave() {
    var cv = $('speedWave'); if (!cv || !cv.offsetWidth) return;
    var w = cv.offsetWidth, h = cv.offsetHeight, dp = DPR || 1;
    if (cv.width !== Math.round(w * dp) || cv.height !== Math.round(h * dp)) { cv.width = Math.round(w * dp); cv.height = Math.round(h * dp); }
    var c = cv.getContext('2d'); c.setTransform(dp, 0, 0, dp, 0, 0); c.clearRect(0, 0, w, h);
    var sp = ship.hyper ? ship.hyper.k * LIGHT : Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy + ship.vz * ship.vz);
    if (ship.landed) sp = 0;
    var b = Math.min(0.9999, sp / LIGHT), gm = 1 / Math.sqrt(1 - b * b), p = ship.hyper ? 40 * ship.hyper.k : b * gm;
    // wavelength in pixels: long and lazy when slow, tight near light
    var lam = clamp(w * 0.9 / (1 + p * 14), 3.5, w * 0.9), ph = (performance.now() / 1000) * (1 + p * 6) * 2.4;
    var fill = clamp(+$('speedR').value / 100, 0, 1) * w, mid = h / 2, amp = h * 0.32;
    for (var pass = 0; pass < 2; pass++) {
      c.beginPath();
      for (var x = 0; x <= w; x += 1.5) {
        var env = ship.hyper ? Math.exp(-Math.pow(((x / w - ((ph * 0.08) % 1.4) + 0.2)) / 0.16, 2)) : 1;
        var y = mid + Math.sin(x / lam * 6.283 - ph) * amp * (0.25 + 0.75 * env);
        if (x) c.lineTo(x, y); else c.moveTo(x, y);
      }
      if (pass === 0) { c.strokeStyle = 'rgba(255,255,255,.16)'; c.lineWidth = 1.2; c.stroke(); }
      else {
        c.save(); c.beginPath(); c.rect(0, 0, fill, h); c.clip();
        var gr = c.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#8fd3ff'); gr.addColorStop(0.6, '#b69cff'); gr.addColorStop(1, '#ff9ad5');
        c.beginPath();
        for (var x2 = 0; x2 <= fill; x2 += 1.5) { var env2 = ship.hyper ? Math.exp(-Math.pow(((x2 / w - ((ph * 0.08) % 1.4) + 0.2)) / 0.16, 2)) : 1; var y2 = mid + Math.sin(x2 / lam * 6.283 - ph) * amp * (0.25 + 0.75 * env2); if (x2) c.lineTo(x2, y2); else c.moveTo(x2, y2); }
        c.strokeStyle = gr; c.lineWidth = 2; c.stroke(); c.restore();
      }
    }
  }
  function showC() {
    // on a planet the altitude and take-off are what matter: the wave steps aside
    var sb = $('speedBox'), off = !!surf, fc = $('findC');
    if (sb.hidden !== off) sb.hidden = off;
    // in the search bar too, beside sound and settings (it stays there when phones have no room for the wave)
    if (fc.hidden !== off) { fc.hidden = off; fc.parentNode.parentNode.classList.toggle('with-c', !off); }
    if (off) return;
    var sp = ship.hyper ? ship.hyper.k * LIGHT : Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy + ship.vz * ship.vz);
    if (ship.landed) sp = 0;
    var el2 = $('speedC'), b = sp / LIGHT, txt = cText(sp);
    if (fc.textContent !== txt) { fc.textContent = txt; fc.classList.toggle('fast', b >= 0.5 || !!ship.hyper); }
    if (ship.hyper) txt += ' · warp';
    if (el2.textContent !== txt) el2.textContent = txt;
    var tm = $('clockNote'), note = '';
    if (ship.hyper) note = 'in a warp bubble: your clock runs with the universe\'s';
    else if (b > 0.3 && b < 1) { var gm = 1 / Math.sqrt(1 - b * b); note = 'your clock: 1 second for every ' + (gm < 10 ? gm.toFixed(1) : Math.round(gm)) + ' out there'; }
    if (tm.textContent !== note) tm.textContent = note;
    tm.hidden = !note;
  }
  function drawBubble() {
    var H0 = ship.hyper;
    if (burst) {
      burst.t = (performance.now() - burst.at) / 1000;
      var bd = 2500 + burst.t * 400;
      if (burst.t > 2.2) burst = null;
      else if (proj(ship.x + burst.f.x * bd, ship.y + burst.f.y * bd, ship.z + burst.f.z * bd)) {
        var bt = burst.t, rr = Math.min(Math.max(W, H), (60 + bt * 1400) * P.s * burst.k + 30 + bt * 220), al = (1 - bt / 2.2) * (0.5 + burst.k * 0.5);
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha = al; g.drawImage(glowS(200), P.x - rr, P.y - rr, rr * 2, rr * 2);
        g.globalAlpha = al * 0.8; g.drawImage(glowS('w'), P.x - rr * 0.4, P.y - rr * 0.4, rr * 0.8, rr * 0.8);
        g.strokeStyle = 'rgba(190,220,255,' + (al * 0.7).toFixed(3) + ')'; g.lineWidth = 2; g.beginPath(); g.arc(P.x, P.y, rr * 0.9, 0, 6.283); g.stroke();
        g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      }
    }
    if (!H0 || surf) return;
    var f = forward(ship.yaw, ship.pitch), m = Math.min(W, H), ax = CX, ay = CY;
    if (proj(ship.x + f.x * 1000, ship.y + f.y * 1000, ship.z + f.z * 1000)) { ax = P.x; ay = P.y; }
    var k = H0.k, wob = Math.sin(T * 7) * 0.01;
    g.globalCompositeOperation = 'lighter';
    // the wall: where space is squeezed in front and stretched behind, light bends round in a bright ring
    var wr = m * (0.42 + 0.06 / Math.sqrt(k) + wob);
    var gr = g.createRadialGradient(ax, ay, wr * 0.82, ax, ay, wr * 1.08);
    gr.addColorStop(0, 'rgba(120,160,255,0)'); gr.addColorStop(0.55, 'rgba(150,190,255,' + (0.12 + 0.12 * Math.min(1, k / 10)).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(120,160,255,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(ax, ay, wr * 1.08, 0, 6.283); g.fill();
    // ahead: the squeezed sky, and what the bubble's sweeping up, gathering
    var cr = m * (0.03 + 0.05 * Math.min(1, H0.swept / 80000));
    g.globalAlpha = 0.5 + 0.3 * Math.min(1, k / 10); g.drawImage(glowS(215), ax - cr * 3, ay - cr * 3, cr * 6, cr * 6);
    g.globalAlpha = 0.85; g.drawImage(glowS('w'), ax - cr, ay - cr, cr * 2, cr * 2);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    // the edges darken: behind you, nothing's arriving
    var vg = g.createRadialGradient(ax, ay, m * 0.35, ax, ay, Math.max(W, H) * 0.8);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,' + (isReal() ? 0.35 + 0.3 * Math.min(1, k / 10) : 0.12 + 0.1 * Math.min(1, k / 10)).toFixed(3) + ')');
    g.fillStyle = vg; g.fillRect(0, 0, W, H);
  }
  function stepShip(dt) {
    if (eaten) { stepEaten(dt); return; }
    if (stepWarp(dt)) return;
    if (ship.hyper) { if (ship.landed || ship.trip || surf) ship.hyper = null; else { stepHyper(dt); return; } }
    if (tourShip(dt)) return; // the tour: it flies you, until you take over
    // arrows steer, w boosts forward and s backward along the way you face
    var turnX = (keys.right ? 1 : 0) - (keys.left ? 1 : 0) + touch.sx;
    var turnY = (keys.up ? 1 : 0) - (keys.down ? 1 : 0) - touch.sy;
    ship.bank += (clamp(turnX, -1, 1) * 0.5 - ship.bank) * Math.min(1, dt * 2.6);
    ship.turnX = clamp(turnX, -1, 1); ship.turnY = clamp(turnY, -1, 1);
    // w or s while the autopilot flies you: you take over (s brakes, w carries on yourself)
    // you come out facing what you picked, not the curve's way: the nose swings round to it and you go on toward it
    if (ship.trip && (keys.fwd || touch.fwd || keys.rev || touch.rev)) {
      var sp0 = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy + ship.vz * ship.vz), tb = ship.trip.b;
      var aim = norm({ x: tb.x - ship.x, y: tb.y - ship.y, z: tb.z - ship.z });
      if (isFinite(aim.x) && (aim.x || aim.y || aim.z)) { ship.vx = aim.x * sp0; ship.vy = aim.y * sp0; ship.vz = aim.z * sp0; ship.swing = { f: aim, t: 0 }; }
      else if (sp0 > 1) faceTo(ship.x + ship.vx, ship.y + ship.vy, ship.z + ship.vz);
      ship.trip = null; ship.spd = sp0; ship.cruise = 0;
    }
    if (ship.swing) {
      var sw = ship.swing; sw.t += dt;
      var swy = Math.atan2(sw.f.x, sw.f.z), swp = Math.asin(clamp(sw.f.y, -1, 1)), dyw = swy - ship.yaw;
      while (dyw > Math.PI) dyw -= Math.PI * 2; while (dyw < -Math.PI) dyw += Math.PI * 2;
      var swk = Math.min(1, dt * 5); ship.yaw += dyw * swk; ship.pitch = clamp(ship.pitch + (swp - ship.pitch) * swk, -1.45, 1.45);
      if (sw.t > 0.9 || ship.landed || ship.trip || eaten) ship.swing = null;
    }
    if (ship.trip) { stepTrip(dt); return; }
    var fwd = keys.fwd || touch.fwd, rev = keys.rev || touch.rev, steer = Math.abs(turnX) > 0.15 || Math.abs(turnY) > 0.15;
    // a and d: a push to the left or the right, facing the same way (it counts as a boost: it undocks you too)
    var side = (keys.sright ? 1 : 0) - (keys.sleft ? 1 : 0);
    if (side) steer = true;
    if (deep) { stepDeep(dt, fwd, rev, side, turnX, turnY); return; }
    if (met || tvOpen) {
      if (fwd || rev || steer) { if (met) { met.metAt = Date.now(); closeMeet(); } if (tvOpen) closeTravel(); }
      else { holdBy(met || tvOpen.pos || travelAt(tvOpen), dt); ship.thrust = 0; return; }
    }
    if (ship.docking) {
      // boosting or steering while easing in: never mind
      if (fwd || rev || steer) { ship.undocked = ship.docking.b; ship.docking = null; }
      else { stepDock(dt); ship.thrust = 0; return; }
    }
    if (ship.landed) {
      // docked: a slow orbit around it, facing it, until you steer or boost away
      var L0 = ship.landed, b = L0.b;
      if (fwd || rev || steer) { takeOff(false, true); ship.thrust = 0; return; }
      if (!RM && galaxies[b.fam]) {
        var G0 = galaxies[b.fam], k0 = G0.n, th0 = 0.07 * dt, c0 = Math.cos(th0), s0 = Math.sin(th0);
        var kx = k0.y * L0.oz - k0.z * L0.oy, ky = k0.z * L0.ox - k0.x * L0.oz, kz = k0.x * L0.oy - k0.y * L0.ox, kd = (k0.x * L0.ox + k0.y * L0.oy + k0.z * L0.oz) * (1 - c0);
        L0.ox = L0.ox * c0 + kx * s0 + k0.x * kd; L0.oy = L0.oy * c0 + ky * s0 + k0.y * kd; L0.oz = L0.oz * c0 + kz * s0 + k0.z * kd;
      }
      ship.x = b.x + L0.ox; ship.y = b.y + L0.oy; ship.z = b.z + L0.oz;
      ship.vx = b.vx; ship.vy = b.vy; ship.vz = b.vz;
      faceTo(b.x, b.y, b.z);
      ship.thrust = 0;
      return;
    }
    // arcade: turning eases in and out, the ship goes where it faces (no long drifting), w speeds up, s slows
    // down and then backs up, and letting go it cruises on, slowing gently
    ship.tx = (ship.tx || 0) + (clamp(turnX, -1, 1) - (ship.tx || 0)) * Math.min(1, dt * 3.4);
    ship.ty = (ship.ty || 0) + (clamp(turnY, -1, 1) - (ship.ty || 0)) * Math.min(1, dt * 3.4);
    ship.yaw = wrapA(ship.yaw + ship.tx * 1.9 * dt * turnSign());
    ship.pitch = wrapA(ship.pitch + ship.ty * 1.5 * dt);
    ship.held = fwd ? (ship.held || 0) + dt : 0;
    var fast = ship.held > 1.4;
    var f = forward(ship.yaw, ship.pitch);
    if (ship.spd == null) ship.spd = 0;
    ship.thrust = fwd ? (fast ? 2 : 1) : rev ? -1 : 0;
    var top = fast ? 0.9999 * LIGHT : isReal() ? 420 : 600;
    // closer to light, each push gets you less (you never reach it)
    var push = (isReal() ? (fast ? 700 : 300) : (fast ? 900 : 480)) * Math.max(isReal() ? 0.03 : 0.3, 1 - Math.pow(ship.spd / LIGHT, 2));
    if (fwd) ship.spd = ship.spd < top ? Math.min(top, ship.spd + push * dt) : ship.spd - (ship.spd - top) * Math.min(1, dt * 1.5);
    else if (rev) ship.spd = ship.spd > 0 ? Math.max(0, ship.spd - Math.max(380, ship.spd * 2.5) * dt) : Math.max(-160, ship.spd - 380 * dt);
    else if (ship.cruise > 0) ship.spd += (ship.cruise - ship.spd) * Math.min(1, dt * 1.2);
    else ship.spd *= 1 - 0.18 * dt;
    if (rev) ship.cruise = 0;
    // keep holding at the edge of light: a warp bubble
    if (fwd && ship.spd > 0.999 * LIGHT && ship.held > 4 && !ship.hyperTried) { ship.hyperTried = true; hyperOn(1.5); }
    if (!fwd) ship.hyperTried = false;
    var want = { x: f.x * ship.spd, y: f.y * ship.spd, z: f.z * ship.spd };
    ship.side = side;
    if (side) {
      var rx = Math.cos(ship.yaw), rz = -Math.sin(ship.yaw);
      want.x += rx * side * 220; want.z += rz * side * 220;
      if (!ship.thrust) ship.thrust = 1;
    }
    var grip = Math.min(1, dt * 4.5);
    ship.vx += (want.x - ship.vx) * grip; ship.vy += (want.y - ship.vy) * grip; ship.vz += (want.z - ship.vz) * grip;
    // gravity: stars pull, black holes pull harder, and close to one its clock runs slow
    holeNear = null; holeK = 0; timeRate = 1;
    for (var i = 0; i < bodies.length; i++) {
      var o = bodies[i];
      var dx = o.x - ship.x, dy = o.y - ship.y, dz = o.z - ship.z, d2 = dx * dx + dy * dy + dz * dz;
      var soft = o.hole ? o.Rh * 0.3 : o.R * 0.5;
      // a game's pull, not the real thing: stars only nudge, black holes pull but let you fly
      var a = o.GM / (d2 + soft * soft) * (isReal() ? (o.hole ? 1 : 0.2) : (o.hole ? 0.55 : 0.07)), d = Math.sqrt(d2) || 1;
      ship.vx += dx / d * a * dt; ship.vy += dy / d * a * dt; ship.vz += dz / d * a * dt;
      if (o.hole) {
        var kk = clamp((o.warnR - d) / (o.warnR - o.Rh * 2), 0, 1);
        if (kk > holeK) { holeK = kk; holeNear = o; }
        timeRate = Math.min(timeRate, (isReal() ? 0 : 0.7) + (isReal() ? 1 : 0.3) * Math.sqrt(Math.max(0.02, 1 - o.Rh / Math.max(d, o.Rh))));
      }
    }
    // what gravity did to the speed counts toward the cruising speed, so a black hole's pull isn't undone
    if (holeK > 0) { var al2 = ship.vx * f.x + ship.vy * f.y + ship.vz * f.z; ship.spd += (al2 - ship.spd) * Math.min(1, dt * 2); }
    // backing away from a black hole: full force, straight out from it and stronger than its pull, so holding back
    // always gets you clear before it takes you in
    if (rev && !fwd && holeNear) {
      var ox = ship.x - holeNear.x, oy = ship.y - holeNear.y, oz = ship.z - holeNear.z, od = Math.sqrt(ox * ox + oy * oy + oz * oz) || 1;
      var esc = 260 + 420 * holeK, gk = Math.min(1, dt * 2.5);
      ship.vx += (ox / od * esc - ship.vx) * gk; ship.vy += (oy / od * esc - ship.vy) * gk; ship.vz += (oz / od * esc - ship.vz) * gk;
      ship.spd = ship.vx * f.x + ship.vy * f.y + ship.vz * f.z; ship.cruise = 0;
    }
    deepEdge(dt, f);
    var sp = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy + ship.vz * ship.vz);
    if (sp > 2400) { ship.vx *= 2400 / sp; ship.vy *= 2400 / sp; ship.vz *= 2400 / sp; }
    ship.x += ship.vx * dt; ship.y += ship.vy * dt; ship.z += ship.vz * dt;
    // falling in: past 2.2 horizon radii a black hole has you; a star or planet catches you
    for (var j = 0; j < bodies.length; j++) {
      var q = bodies[j], dd = dist(q, ship);
      if (q.hole) { if (dd < q.Rh * DEEP_IN) { enterDeep(q); return; } }
      else if (dd < q.R + 1) { land(q, true); return; }
    }
    // close to anything you can dock with: you ease in. not the one you just left, until you're clear of it
    // and only while heading toward it, a moment after leaving another, so neighbours don't grab you as you go
    if (ship.undocked && dist(ship.undocked, ship) > dockRange(ship.undocked) * 1.3) ship.undocked = null;
    if (ship.dockWait > 0) { ship.dockWait -= dt; return; }
    var best = null, bd = Infinity;
    var ld = leading();
    bodies.concat(wilds).forEach(function (o) {
      if (o === ship.undocked) return;
      // following a helper: only where it's taking you
      if (ld && o !== ld.lead.b) return;
      var d = dist(o, ship), r = dockRange(o);
      if (d >= r || d / r >= bd) return;
      var closing = ((o.x - ship.x) * (ship.vx - o.vx) + (o.y - ship.y) * (ship.vy - o.vy) + (o.z - ship.z) * (ship.vz - o.vz)) / (d || 1);
      if (closing > 2 || o.hole) { bd = d / r; best = o; }
    });
    if (best) ship.docking = { b: best, t: 0, fx: ship.x, fy: ship.y, fz: ship.z, d0: dist(best, ship), dir: norm({ x: ship.x - best.x, y: ship.y - best.y, z: ship.z - best.z }) };
  }

  function shipSpeed() { return Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy + ship.vz * ship.vz); }
  // docked with something that moves (a helper, a talk): a little way off it, facing it, going along
  function holdBy(o, dt) {
    if (!o || o.x == null) return;
    var dx = ship.x - o.x, dy = ship.y - o.y, dz = ship.z - o.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1, k = Math.min(1, dt * 2.2);
    var nx = ship.x + (o.x + dx / d * 70 - ship.x) * k, ny = ship.y + (o.y + dy / d * 70 - ship.y) * k, nz = ship.z + (o.z + dz / d * 70 - ship.z) * k;
    ship.vx = (nx - ship.x) / dt; ship.vy = (ny - ship.y) / dt; ship.vz = (nz - ship.z) / dt; ship.x = nx; ship.y = ny; ship.z = nz;
    upright();
    var f = norm({ x: o.x - nx, y: o.y - ny, z: o.z - nz }), wy = Math.atan2(f.x, f.z), wp = Math.asin(clamp(f.y, -1, 1));
    var dyw = wy - ship.yaw; while (dyw > Math.PI) dyw -= Math.PI * 2; while (dyw < -Math.PI) dyw += Math.PI * 2;
    var kk = Math.min(1, dt * 4); ship.yaw += dyw * kk; ship.pitch = clamp(ship.pitch + (wp - ship.pitch) * kk, -1.45, 1.45);
  }
  function dockRange(b) { return b.centre ? 0 : b.hole ? b.warnR * 1.3 : landRange(b); }
  function stepDock(dt) {
    var dk = ship.docking, b = dk.b;
    dk.t += dt;
    var u = Math.min(1, dk.t / (RM ? 0.5 : 0.9)), e = u * u * (3 - 2 * u);
    var off = b.hole ? Math.max(standoff(b), Math.min(dk.d0, b.warnR * 1.3)) : standoff(b);
    var nx = dk.fx + (b.x + dk.dir.x * off - dk.fx) * e, ny = dk.fy + (b.y + dk.dir.y * off - dk.fy) * e, nz = dk.fz + (b.z + dk.dir.z * off - dk.fz) * e;
    ship.vx = (nx - ship.x) / dt; ship.vy = (ny - ship.y) / dt; ship.vz = (nz - ship.z) / dt;
    ship.x = nx; ship.y = ny; ship.z = nz;
    upright();
    var f = norm({ x: b.x - nx, y: b.y - ny, z: b.z - nz }), wy = Math.atan2(f.x, f.z), wp = Math.asin(clamp(f.y, -1, 1));
    var dy = wy - ship.yaw; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2;
    var k = Math.min(1, dt * 6);
    ship.yaw += dy * k; ship.pitch = clamp(ship.pitch + (wp - ship.pitch) * k, -1.45, 1.45);
    if (u >= 1) { ship.docking = null; land(b); }
  }

  function takeOff(quiet, keep) {
    var L = ship.landed;
    if (!L) return;
    var b = L.b, out = norm({ x: L.ox, y: L.oy, z: L.oz }), r = Math.sqrt(L.ox * L.ox + L.oy * L.oy + L.oz * L.oz);
    if (surf) { endSurface(); ship.x = b.x + L.ox; ship.y = b.y + L.oy; ship.z = b.z + L.oz; }
    ship.landed = null;
    ship.undocked = b; ship.dockWait = 1.2;
    closePanel();
    var v = quiet ? 0 : Math.max(80, 1.1 * Math.sqrt(2 * b.GM / r));
    ship.vx = b.vx + out.x * v; ship.vy = b.vy + out.y * v; ship.vz = b.vz + out.z * v;
    ship.spd = quiet ? 0 : v;
    if (!quiet && !keep) { ship.yaw = Math.atan2(out.x, out.z); ship.pitch = clamp(Math.asin(out.y), -1.45, 1.45); }
    // leaving it yourself: you keep facing the way you were. facing into it, the nose eases off to one side so you
    // skim past instead of flying back in
    if (!quiet && keep) {
      // only as far as it takes to miss it: the edge of it seen from here, and a little more
      var f0 = forward(ship.yaw, ship.pitch), c = -(f0.x * out.x + f0.y * out.y + f0.z * out.z);
      var need = Math.asin(clamp((b.R * 1.25 + 6) / Math.max(1, r), 0, 0.99));
      if (Math.acos(clamp(c, -1, 1)) < need) {
        var tg = norm({ x: f0.x + out.x * c, y: f0.y + out.y * c, z: f0.z + out.z * c });
        if (!isFinite(tg.x) || (tg.x === 0 && tg.y === 0 && tg.z === 0)) tg = norm(cross(out, { x: 0, y: 1, z: 0 }));
        var cn = Math.cos(need), sn = Math.sin(need);
        ship.swing = { f: norm({ x: -out.x * cn + tg.x * sn, y: -out.y * cn + tg.y * sn, z: -out.z * cn + tg.z * sn }), t: 0 };
      }
    }
  }

  function land(b, fell, focusId) {
    if (b.nebula) { landNebula(b); return; }
    if (b.rogue) reviveRogue(b);
    ship.trip = null;
    var o = norm({ x: ship.x - b.x, y: ship.y - b.y, z: ship.z - b.z }), off = standoff(b);
    if (b.hole) off = Math.max(off, Math.min(dist(b, ship), readRange(b)));
    ship.landed = { b: b, ox: o.x * off, oy: o.y * off, oz: o.z * off };
    ship.x = b.x + ship.landed.ox; ship.y = b.y + ship.landed.oy; ship.z = b.z + ship.landed.oz;
    faceTo(b.x, b.y, b.z);
    openPanel(b, focusId); if (!fell) sfx('dock');
    if (!b.hole && b.path) { travelled(b.path, 'dock'); nearBest = null; }
    if (b.chan) startSurface(b);
    if (LIVE_ON) { var rooms = (b.chans || []).concat(b.talks || []); if (rooms.length) loadRooms(rooms, function () { if (open === b) renderPanel(focusId); }); }
    if (fell) say('you fell onto /' + b.path);
    else if (!b.chan && !b.centre && !b.hole) { var rh = roundHere(b); if (rh.length) say('docked at /' + b.path + '. round here, close in meaning: ' + rh.map(function (k) { return k.chan ? k.name : '/' + k.name; }).join(', '), 4500); }
  }

  // autopilot: a curve from here to the place, bent around black holes, the ship visibly on its way
  function flyTo(b, focusId) {
    if (eaten) return;
    ship.docking = null;
    if (ship.landed) takeOff(true);
    var p0 = { x: ship.x, y: ship.y, z: ship.z };
    var dir = norm({ x: ship.x - b.x, y: ship.y - b.y, z: ship.z - b.z });
    if (dist(ship, b) < 1) dir = { x: 0, y: 1, z: 0 };
    var off = standoff(b), tp = { x: b.x + dir.x * off, y: b.y + dir.y * off, z: b.z + dir.z * off };
    var D = dist(p0, tp), f = forward(ship.yaw, ship.pitch);
    var p1 = { x: p0.x + f.x * D * 0.3, y: p0.y + f.y * D * 0.3, z: p0.z + f.z * D * 0.3 };
    var c2 = { x: dir.x * D * 0.3, y: dir.y * D * 0.3, z: dir.z * D * 0.3 };
    bodies.forEach(function (h) {
      if (!h.hole || h === b) return;
      var sx = tp.x - p0.x, sy = tp.y - p0.y, sz = tp.z - p0.z, L2 = sx * sx + sy * sy + sz * sz || 1;
      var t = clamp(((h.x - p0.x) * sx + (h.y - p0.y) * sy + (h.z - p0.z) * sz) / L2, 0, 1);
      var cx = p0.x + sx * t - h.x, cy = p0.y + sy * t - h.y, cz = p0.z + sz * t - h.z, d = Math.sqrt(cx * cx + cy * cy + cz * cz);
      var safe = h.warnR * 1.6;
      if (d < safe) {
        var away = d > 1 ? { x: cx / d, y: cy / d, z: cz / d } : norm(cross({ x: sx, y: sy, z: sz }, { x: 0, y: 1, z: 0 }));
        var push = (safe - d) * 2.2;
        p1.x += away.x * push; p1.y += away.y * push; p1.z += away.z * push;
        c2.x += away.x * push; c2.y += away.y * push; c2.z += away.z * push;
      }
    });
    ship.trip = { b: b, p0: p0, p1: p1, c2: c2, dir: dir, t: 0, dur: clamp(1.8 + Math.sqrt(D) / 22, 2.2, 7), focus: focusId };
    ship.vx = ship.vy = ship.vz = 0; ship.spd = 0;
    closeMenus();
  }

  function stepTrip(dt) {
    var tr = ship.trip, b = tr.b, off = standoff(b);
    tr.t += dt;
    var u = Math.min(1, tr.t / tr.dur), e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
    var p3 = { x: b.x + tr.dir.x * off, y: b.y + tr.dir.y * off, z: b.z + tr.dir.z * off };
    var p2 = { x: p3.x + tr.c2.x, y: p3.y + tr.c2.y, z: p3.z + tr.c2.z };
    var m = 1 - e, A = m * m * m, B = 3 * m * m * e, C = 3 * m * e * e, D = e * e * e;
    var nx = A * tr.p0.x + B * tr.p1.x + C * p2.x + D * p3.x;
    var ny = A * tr.p0.y + B * tr.p1.y + C * p2.y + D * p3.y;
    var nz = A * tr.p0.z + B * tr.p1.z + C * p2.z + D * p3.z;
    ship.vx = (nx - ship.x) / dt; ship.vy = (ny - ship.y) / dt; ship.vz = (nz - ship.z) / dt;
    var mv = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy + ship.vz * ship.vz);
    var look = u > 0.8 ? { x: b.x - nx, y: b.y - ny, z: b.z - nz } : mv > 1 ? { x: ship.vx, y: ship.vy, z: ship.vz } : null;
    ship.x = nx; ship.y = ny; ship.z = nz;
    if (look) {
      upright();
      var f = norm(look), wy = Math.atan2(f.x, f.z), wp = Math.asin(clamp(f.y, -1, 1));
      var dy = wy - ship.yaw; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2;
      var k = Math.min(1, dt * 5);
      ship.yaw += dy * k; ship.pitch = clamp(ship.pitch + (wp - ship.pitch) * k, -1.45, 1.45);
    }
    ship.thrust = u < 0.75 ? 1 : 0;
    if (u >= 1) { ship.trip = null; ship.vx = ship.vy = ship.vz = 0; ship.spd = 0; if (b.sol) solArrive(b); else if (b.point) say('here: ' + coordsText(ship), 4000); else land(b, false, tr.focus); }
  }

  // eaten: you fall (the stars crowd ahead, blue there and red behind, the view stretches, time near the edge slows),
  // the outside shrinks to a point, the dark, a line, then back at the start without saved places.
  // with reduced motion it's only the dark and the line
  function eat(h) {
    sfx('swallow');
    eaten = { t: 0, h: h, calm: true, done: false };
    state.falls = (state.falls || []).concat([{ h: h.path, at: Date.now() }]).slice(-8); save();
    ship.trip = null; ship.landed = null; ship.docking = null; ship.thrust = 0;
    closePanel(); closeMenus();
  }
  function stepEaten(dt) {
    var e = eaten, dark = $('dark'), text = $('darkText');
    e.t += dt;
    var sm = function (x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
    // first a slow way in: you keep sinking through the sphere for a few seconds, watching it close round you,
    // and only then does it go dark
    if (e.t < FALL_SEE && deep && deep.h === e.h) {
      var d = deep, h = d.h, p = d.p, r = Math.sqrt(p.x * p.x + p.y * p.y + p.z * p.z) || 1, want = 1.02 - 0.75 * sm(e.t / FALL_SEE), q = want / r;
      p.x *= q; p.y *= q; p.z *= q;
      ship.x = h.x + p.x * h.Rh; ship.y = h.y + p.y * h.Rh; ship.z = h.z + p.z * h.Rh;
      d.back = clamp(want * h.Rh * 0.22, 2.2, ship.back);
    }
    if (e.t < FALL_SEE) { dark.style.opacity = sm((e.t - (FALL_SEE - 1.3)) / 1.3); text.style.opacity = 0; }
    else if (e.t < FALL_SEE + 1.9) {
      dark.style.opacity = 1; text.style.opacity = 0;
      if (!e.done) { e.done = true; deep = null; timeRate = 1; state.places = []; save(); renderPlaces(); toStart(); }
    } else if (e.t < FALL_SEE + 3.5) { var k = sm((e.t - FALL_SEE - 1.9) / 1.6); dark.style.opacity = 1 - k; text.style.opacity = 0; }
    else { dark.style.opacity = 0; text.style.opacity = 0; eaten = null; say('back at the start. the black hole took your saved places; posts and files stay', 5000); }
  }

  // out of a spinning hole, at the middle of another galaxy, in a flash of light
  var emerge = 0;
  function hop(e) {
    var to = centres[e.to], from = e.h;
    veilStart(1.4, 0.6);
    eaten = null; timeRate = 1;
    $('dark').style.opacity = 0; $('darkText').style.opacity = 0;
    if (!to) { toStart(); return; }
    lastHop = from.fam;
    // out the other side the way you went in: still facing, and moving, the way you faced going through
    var d = noseDir(), out = to.warnR * 1.6;
    ship.x = to.x + d.x * out; ship.y = to.y + d.y * out; ship.z = to.z + d.z * out;
    ship.vx = d.x * 300; ship.vy = d.y * 300; ship.vz = d.z * 300; ship.spd = 300;
    ship.landed = null; ship.trip = null; ship.docking = null; ship.undocked = to;
    faceTo(ship.x + d.x, ship.y + d.y, ship.z + d.z);
    emerge = RM ? 0.3 : 0.9;
    say('out at the middle of the ' + to.fam + ' galaxy, the closest to ' + from.fam + ' in meaning', 5000);
  }

  // ---------- making directories ----------
  function makeDir(raw) {
    var path = String(raw).toLowerCase().trim().replace(/\s+/g, '-').replace(/\/+/g, '/').replace(/^\/|\/$/g, '');
    if (!path) return { msg: 'write a path first' };
    var segs = path.split('/');
    if (segs.length > DEPTH_MAX) return { msg: DEPTH_MAX + ' levels deep at most' };
    for (var i = 0; i < segs.length; i++) if (!SEG.test(segs[i])) return { msg: 'names are lowercase letters, digits and hyphens, 40 at most' };
    if (state.dirs[path]) return { msg: '/' + path + ' is there already', path: path };
    var count = 0;
    for (var j = 1; j <= segs.length; j++) if (!state.dirs[segs.slice(0, j).join('/')]) count++;
    if (day().dirs + count > DIRS_A_DAY) return { msg: 'that\'s ' + DIRS_A_DAY + ' new directories today, the most for a day here. more tomorrow' };
    addDirs(state, path, true, Date.now());
    day().dirs += count;
    save(); build();
    return { ok: true, path: path };
  }

  // a directory at its limit collapses: what it held stays, as a read-only archive, and a new child star nearby takes new posts.
  // a dead one (nobody posting) goes the same way
  var collapseFx = {};
  function carryOn(b) {
    var cp = b.path + '/continued';
    if (!state.dirs[cp]) { state.dirs[cp] = { own: !!b.d.own, made: Date.now(), n: ++state.n }; save(); build(); }
    return byPath[cp];
  }
  function collapse(b, kind) {
    var d = state.dirs[b.path];
    if (d.hole) return '';
    d.hole = { kind: kind, at: Date.now(), r: kind === 'heavy' ? Math.round(10 + b.full * 0.1) : Math.max(6, Math.round(b.R * 0.55)) };
    collapseFx[b.path] = performance.now(); sfx('collapse', b);
    save(); build();
    var next = kind === 'heavy' ? carryOn(b).path : '';
    if (ship.landed && ship.landed.b === b) {
      var o = norm({ x: ship.landed.ox, y: ship.landed.oy, z: ship.landed.oz });
      ship.landed = null; closePanel();
      ship.x = b.x + o.x * b.warnR * 1.5; ship.y = b.y + o.y * b.warnR * 1.5; ship.z = b.z + o.z * b.warnR * 1.5;
      ship.vx = ship.vy = ship.vz = 0; ship.spd = 0;
      faceTo(b.x, b.y, b.z);
    }
    return next;
  }

  function lastActive(b) { return Math.max(b.d.made || 0, b.posts.length ? b.posts[0].at : 0); }
  function checkDead() {
    var now = Date.now(), gone = [];
    bodies.slice().forEach(function (b) {
      if (b.d.own && !b.hole && now - lastActive(b) > DEAD_AFTER) { collapse(b, 'dead'); gone.push('/' + b.path); }
    });
    if (gone.length) say(gone.join(', ') + (gone.length > 1 ? ' went quiet for 7 days. black holes now' : ' went quiet for 7 days. a black hole now'), 6000);
  }

  // ---------- drawing ----------
  var canvas = $('c'), g = canvas.getContext('2d');
  // falling into a black hole: no words anywhere, only the fall (render switches it on and off)
  var noText = false, gFill = g.fillText, gStroke = g.strokeText;
  g.fillText = function () { if (!noText) gFill.apply(g, arguments); };
  g.strokeText = function () { if (!noText) gStroke.apply(g, arguments); };
  // coming close to something: everything it draws is dimmed by fadeK, so it fades out instead of vanishing
  var fadeK = 1, gAlpha = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, 'globalAlpha');
  if (gAlpha && gAlpha.set) Object.defineProperty(g, 'globalAlpha', {
    get: function () { return gAlpha.get.call(g) / (fadeK || 1); },
    set: function (v) { gAlpha.set.call(g, v * fadeK); }
  });
  function fadeAs(k) { fadeK = k; g.globalAlpha = 1; }
  var W = 0, H = 0, DPR = 1, F = 600, CX = 0, CY = 0;
  // quality 2, 1 or 0: it steps down by itself when frames run over ~20 ms, and back up when there's room again
  var pinQ = /[?&]debug\b/.test(location.search) ? /[?&]q=([012])\b/.exec(location.search) : null;
  var Q = pinQ ? +pinQ[1] : 2, workMs = 8, gapMs = 16.7, roomy = 0, lastCheck = 0, downAt = -1e9;
  var RM = false;
  if (window.matchMedia) {
    var rmq = matchMedia('(prefers-reduced-motion: reduce)');
    RM = rmq.matches;
    if (rmq.addEventListener) rmq.addEventListener('change', function () { RM = rmq.matches; });
  }
  function resize() {
    W = window.innerWidth; H = window.innerHeight;
    DPR = Math.min(window.devicePixelRatio || 1, Q === 0 ? 1 : Math.min(W, H) < 700 ? 1.5 : 2);
    // only when the size really changes: setting it clears the canvas, a visible blink
    var cw = Math.round(W * DPR), ch = Math.round(H * DPR);
    if (canvas.width !== cw) canvas.width = cw;
    if (canvas.height !== ch) canvas.height = ch;
    F = Math.sqrt(W * H) * 0.78;
  }
  // the frame rate goal is the person's: 30, 60, 120, or as many as the screen shows. detail gives way to reach it,
  // and comes back when there's room. a weak machine aiming high gets plainer looks; that's the trade they chose
  var rafMin = 16.7;
  function fpsGoal() { var f = +state.fps || 60; return f > 0 ? f : Math.round(1000 / rafMin); }
  function tune(work, gap, now) {
    workMs += (work - workMs) * 0.08; gapMs += (Math.min(gap, 100) - gapMs) * 0.08;
    if (gap > 3 && gap < rafMin) rafMin = Math.max(4, gap); else if (gap > 3) rafMin += (Math.min(gap, 40) - rafMin) * 0.0005;
    if (pinQ || now - lastCheck < 1000) return;
    lastCheck = now;
    var budget = 1000 / Math.min(fpsGoal(), Math.round(1000 / rafMin) || 60);
    // down quickly when it struggles; back up only after a long calm, and not soon after going down, so it
    // doesn't flip back and forth (each change pops things in and out)
    if ((gapMs > budget * 1.25 || workMs > budget * 0.95) && Q > 0) { Q--; roomy = 0; downAt = now; workMs = budget * 0.5; gapMs = budget; resize(); }
    else if (gapMs < budget * 1.08 && workMs < budget * 0.4 && now - downAt > 30000) { if (++roomy >= 10 && Q < 2) { Q++; roomy = 0; resize(); } }
    else roomy = 0;
  }
  window.addEventListener('resize', resize);
  resize();
  CX = W / 2; CY = H / 2;
  function center() {
    if (!open) return { x: W / 2, y: H / 2 };
    if (W > 700) return { x: (W - 420) / 2, y: H / 2 };
    return { x: W / 2, y: H * 0.17 };
  }

  var sprites = {};
  function sprite(key, stops) {
    if (sprites[key]) return sprites[key];
    var c = document.createElement('canvas'), n = 128;
    c.width = c.height = n;
    var x = c.getContext('2d'), gr = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    stops.forEach(function (s) { gr.addColorStop(s[0], s[1]); });
    x.fillStyle = gr; x.fillRect(0, 0, n, n);
    return (sprites[key] = c);
  }
  // four thin rays, like a lens sees a bright star
  var spikes = {};
  function spikeS(h) {
    if (spikes[h]) return spikes[h];
    var c = document.createElement('canvas'), n = 128, x = c.getContext('2d'); c.width = c.height = n;
    x.globalCompositeOperation = 'lighter';
    [0, Math.PI / 2, 0.5, 0.5 + Math.PI / 2].forEach(function (a, i) {
      var gr = x.createLinearGradient(-n / 2, 0, n / 2, 0), w = i < 2 ? 1.4 : 0.7, al = i < 2 ? 0.9 : 0.35;
      gr.addColorStop(0, 'hsla(' + h + ',80%,85%,0)'); gr.addColorStop(0.5, 'hsla(' + h + ',80%,92%,' + al + ')'); gr.addColorStop(1, 'hsla(' + h + ',80%,85%,0)');
      x.save(); x.translate(n / 2, n / 2); x.rotate(a); x.fillStyle = gr; x.fillRect(-n / 2, -w / 2, n, w); x.restore();
    });
    return (spikes[h] = c);
  }
  // lens ghosts: small soft circles on the line from the brightest star through the middle of the view. they fade
  // in and out (kept where the star last was), only on bigger screens at full detail
  var flareOf = null;
  function drawFlare() {
    var f = flareOf, fl = GX.fl, t0 = performance.now(), want = 0;
    flareOf = null;
    if (f && Q === 2 && !eaten && !gxSmall()) {
      var off = Math.sqrt((f.x - W / 2) * (f.x - W / 2) + (f.y - H / 2) * (f.y - H / 2)) / (Math.min(W, H) * 0.6);
      want = f.a * clamp(1 - off, 0, 1); fl.x = f.x; fl.y = f.y; fl.h = Math.round(f.h / 20) * 20 % 360;
    }
    fl.a += (want - fl.a) * Math.min(1, GX.dt * 5);
    if (fl.a > 0.01 && !eaten && Q === 2) {
      var mx = W / 2, my = H / 2, sc = Math.max(0.7, Math.min(W, H) / 800);
      g.globalCompositeOperation = 'lighter';
      for (var i = 0; i < GX_GHOSTS.length; i++) {
        var q = GX_GHOSTS[i], x = mx + (fl.x - mx) * q[0], y = my + (fl.y - my) * q[0], r = q[1] * sc;
        var gs = gxGhostS(q[3], (fl.h + q[4]) % 360);
        if (gs) { g.globalAlpha = q[2] * fl.a; g.drawImage(gs, x - r, y - r, r * 2, r * 2); }
      }
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    }
    GX.t += performance.now() - t0;
    if (window.universe) { GX.ms.push(GX.t); if (GX.ms.length > 3000) GX.ms.length = 0; }
  }
  function glowS(h) {
    if (h === 'w') return sprite('gw', [[0, 'rgba(255,255,255,1)'], [0.07, 'rgba(255,255,255,.85)'], [0.22, 'rgba(235,240,255,.3)'], [0.55, 'rgba(220,228,255,.07)'], [1, 'rgba(220,228,255,0)']]);
    return sprite('g' + h, [[0, 'hsla(' + h + ',90%,92%,1)'], [0.07, 'hsla(' + h + ',90%,78%,.85)'], [0.22, 'hsla(' + h + ',85%,62%,.3)'], [0.55, 'hsla(' + h + ',80%,50%,.07)'], [1, 'hsla(' + h + ',80%,50%,0)']]);
  }
  function coreS(h) { return sprite('c' + h, [[0, '#fff'], [0.55, 'hsla(' + h + ',100%,90%,1)'], [0.82, 'hsla(' + h + ',90%,70%,1)'], [0.9, 'hsla(' + h + ',90%,65%,.4)'], [1, 'hsla(' + h + ',90%,60%,0)']]); }
  function nebS(h) { return sprite('n' + h, [[0, 'hsla(' + h + ',70%,75%,.55)'], [0.15, 'hsla(' + h + ',70%,60%,.25)'], [0.45, 'hsla(' + h + ',60%,45%,.08)'], [1, 'hsla(' + h + ',60%,40%,0)']]); }
  // the disk's gas, from hot blue-white to deep red
  var MOTE = ['207,224,255', '255,246,236', '255,226,178', '255,176,106', '255,122,69', '200,68,58'];
  var moteS = MOTE.map(function (c, i) { return sprite('m' + i, [[0, 'rgba(' + c + ',1)'], [0.3, 'rgba(' + c + ',.45)'], [1, 'rgba(' + c + ',0)']]); });
  var flameS = sprite('flame', [[0, 'rgba(255,255,255,1)'], [0.2, 'rgba(170,210,255,.8)'], [0.5, 'rgba(90,140,255,.25)'], [1, 'rgba(60,100,255,0)']]);

  // far stars, made once: a direction and a brightness each
  var NSKY = 1500, SKYD = new Float32Array(NSKY * 3), SKYK = new Uint8Array(NSKY);
  (function () {
    var r = seeded('sky');
    for (var i = 0; i < NSKY; i++) {
      var u = r() * 2 - 1, a = r() * Math.PI * 2, q = Math.sqrt(1 - u * u), b = r();
      SKYD[i * 3] = q * Math.cos(a); SKYD[i * 3 + 1] = u; SKYD[i * 3 + 2] = q * Math.sin(a);
      SKYK[i] = Math.min(3, Math.floor(b * b * b * 4.5));
    }
  })();
  // 12 kinds of star light: red, white or blue, four brightnesses each
  var SKYSZ = [1, 1, 1.5, 2], SKYCOL = [], rects = [], arcs = [];
  ['255,150,120', '220,228,250', '175,205,255'].forEach(function (c) { [0.28, 0.5, 0.75, 0.95].forEach(function (a) { SKYCOL.push('rgba(' + c + ',' + a + ')'); rects.push([]); }); });
  var DUST = [];
  (function () { var r = seeded('dust'); for (var i = 0; i < 230; i++) DUST.push(r() * 700, r() * 700, r() * 700); })();

  var C = { x: 0, y: 0, z: 0, fx: 0, fy: 0, fz: 1, rx: 1, ry: 0, rz: 0, ux: 0, uy: 1, uz: 0 };
  var P = { x: 0, y: 0, z: 0, s: 0 };
  function proj(x, y, z) {
    var dx = x - C.x, dy = y - C.y, dz = z - C.z;
    var cz = dx * C.fx + dy * C.fy + dz * C.fz;
    if (cz < 1) return false;
    P.s = F / cz; P.z = cz;
    P.x = CX + (dx * C.rx + dy * C.ry + dz * C.rz) * P.s;
    P.y = CY - (dx * C.ux + dy * C.uy + dz * C.uz) * P.s;
    return true;
  }
  function falling() { return eaten && !eaten.calm && !eaten.done ? eaten : null; }
  // how much of a thing r big, z ahead, still shows: all of it until it's close, then less and less as it nears
  // the camera, gone just before it passes
  function nearFade(z, r) { var t = clamp((z - r * 0.6) / (r * 1.6 + 40), 0, 1); return t * t * (3 - 2 * t); }
  function camera() {
    var cy = Math.cos(ship.yaw), sy = Math.sin(ship.yaw), cp = Math.cos(ship.pitch), sp = Math.sin(ship.pitch);
    C.fx = sy * cp; C.fy = sp; C.fz = cy * cp;
    C.rx = cy; C.ry = 0; C.rz = -sy;
    C.ux = -sp * sy; C.uy = cp; C.uz = -sp * cy;
    var back = deep ? deep.back : ship.back, up = back * 0.3;
    C.x = ship.x - C.fx * back + C.ux * up;
    C.y = ship.y - C.fy * back + C.uy * up;
    C.z = ship.z - C.fz * back + C.uz * up;
  }

  // ---------- bent light: every black hole is a lens, heavy stars a weak one ----------
  // a point lens: a source at angle b from it shows twice, at (b ± sqrt(b² + 4e²)) / 2, e the einstein radius,
  // brighter near the ring and smeared along it. the shadow's edge is where light only just escapes (3√3/2 rs far off)
  var L = [], IM = new Float64Array(12);
  function shadowAngle(x) {
    if (x >= 1) return Math.PI;
    var s = Math.min(1, 2.598 * x * Math.sqrt(1 - x));
    return x > 2 / 3 ? Math.PI - Math.asin(s) : Math.asin(s);
  }
  function setLenses() {
    L.length = 0;
    var max = Q === 2 ? 6 : Q === 1 ? 3 : 1, fe = falling();
    for (var i = 0; i < bodies.length; i++) {
      var b = bodies[i], rs;
      if ((deep && deep.h === b && bhReady()) || b === glHole) continue;
      // space bends around everything with some mass: black holes most, then stars (fuller, heavier), then planets.
      // the really small ones don't bend it enough to see
      if (b.hole) rs = b.Rh;
      else if (Q > 0 && b.kind === 'core' && b.R >= 7) rs = b.R * 0.02 * (1 + 2 * b.full / CAP);
      else if (Q > 0 && b.chan && b.R >= 6) rs = b.R * 0.012;
      else continue;
      if (!proj(b.x, b.y, b.z)) continue;
      var D = dist(b, C), e2 = F * F * 2 * rs / D, cap = 0.5 * Math.max(W, H);
      if (e2 > cap * cap) e2 = cap * cap;
      var m = Math.sqrt(e2) * 6 + 60;
      if (P.x < -m || P.y < -m || P.x > W + m || P.y > H + m) continue;
      var sh = 0;
      if (b.hole) {
        var al = shadowAngle(rs / D);
        // falling in, your own speed squeezes the dark forward (aberration)
        if (fe && fe.h === b && fe.beta && !outsideView) { var ca = Math.cos(al); al = Math.acos((ca + fe.beta) / (1 + fe.beta * ca)); }
        sh = F * Math.tan(Math.min(al, 1.5));
      }
      L.push({ x: P.x, y: P.y, z: P.z, e2: e2, sh: sh, b: b });
    }
    // a wormhole bends light too, like a black hole with no dark: the sky behind it is pulled round its mouth into
    // an einstein ring just outside it, and what's straight behind shows doubled at its edge
    if (Q > 0 && !warp) {
      var hereW = chunkHere(C);
      HOLES_W.forEach(function (w) {
        if (w.from !== hereW || !(w.vis > 0.05) || !proj(w.x, w.y, w.z)) return;
        var rw = Math.min(WR * (w.small ? 0.6 : 1) * P.s, 0.5 * Math.max(W, H)), ew = rw * 1.18 * w.vis;
        if (rw < 3 || P.x < -ew * 6 || P.y < -ew * 6 || P.x > W + ew * 6 || P.y > H + ew * 6) return;
        L.push({ x: P.x, y: P.y, z: P.z, e2: ew * ew, sh: 0, b: null, w: w });
      });
    }
    L.sort(function (a, c) { return c.e2 - a.e2; });
    if (L.length > max) L.length = max;
  }
  // where a point at screen x, y and depth z shows up through the strongest lens in front of it.
  // 1: not bent enough to matter. 2: images in IM (primary x, y, gain; secondary x, y, gain; radii; lens centre; angle)
  function lensPt(x, y, z) {
    var best = null, bs = 0, be2 = 0, i, dx, dy;
    for (i = 0; i < L.length; i++) {
      var l = L[i];
      if (z <= l.z + 1) continue;
      dx = x - l.x; dy = y - l.y;
      var e2 = z === Infinity ? l.e2 : l.e2 * (z - l.z) / z, s = e2 / (dx * dx + dy * dy + 1);
      if (s > bs) { bs = s; best = l; be2 = e2; }
    }
    if (!best || bs < 0.002) return 1;
    dx = x - best.x; dy = y - best.y;
    var b = Math.sqrt(dx * dx + dy * dy) || 0.01, ux = dx / b, uy = dy / b;
    var q = Math.sqrt(b * b + 4 * be2), tp = (b + q) / 2, tm = (b - q) / 2;
    var u = b / Math.sqrt(be2), m = (u * u + 2) / (2 * u * Math.sqrt(u * u + 4));
    IM[0] = best.x + ux * tp; IM[1] = best.y + uy * tp; IM[2] = Math.min(10, m + 0.5);
    IM[3] = best.x + ux * tm; IM[4] = best.y + uy * tm; IM[5] = Math.min(10, m - 0.5);
    IM[6] = tp; IM[7] = -tm; IM[8] = best.x; IM[9] = best.y; IM[10] = Math.atan2(uy, ux);
    return 2;
  }
  function on(x, y) { return x > -3 && y > -3 && x < W + 3 && y < H + 3; }
  // a point of light through the lenses: an image outside the ring, a fainter one inside, arcs when it lines up
  function put(px, py, z, sz, k) {
    if (!L.length || lensPt(px, py, z) === 1) { if (on(px, py)) rects[k].push(px, py, sz); return; }
    var mp = IM[2], mm = IM[5], k2 = k % 4 ? k - 1 : k;
    if (mp > 1.8) arcs.push(IM[8], IM[9], IM[6], IM[10], sz * mp, k);
    else if (on(IM[0], IM[1])) rects[k].push(IM[0], IM[1], sz * Math.min(2, Math.sqrt(mp)));
    if (mm > 0.12 && Q > 0) {
      if (mm > 1.3) arcs.push(IM[8], IM[9], IM[7], IM[10] + Math.PI, sz * mm, k2);
      else if (on(IM[3], IM[4])) rects[k2].push(IM[3], IM[4], sz);
    }
  }
  function flush() {
    var i, k, a;
    for (k = 0; k < 12; k++) {
      a = rects[k];
      if (!a.length) continue;
      g.fillStyle = SKYCOL[k];
      g.beginPath();
      for (i = 0; i < a.length; i += 3) g.rect(a[i], a[i + 1], a[i + 2], a[i + 2]);
      g.fill();
      a.length = 0;
    }
    if (!arcs.length) return;
    g.lineCap = 'round';
    for (i = 0; i < arcs.length; i += 6) {
      var r = Math.max(arcs[i + 2], 1), half = Math.min(Math.PI, arcs[i + 4] / (2 * r));
      g.strokeStyle = SKYCOL[arcs[i + 5]];
      g.lineWidth = Math.min(2.5, 0.9 + arcs[i + 4] * 0.03);
      g.beginPath(); g.arc(arcs[i], arcs[i + 1], r, arcs[i + 3] - half, arcs[i + 3] + half); g.stroke();
    }
    arcs.length = 0;
  }

  // the sky: bent by lenses, and when you fall fast, crowded ahead and blue there, red behind
  function drawSky() {
    var step = Q === 2 ? 1 : Q === 1 ? 2 : 3, fe = falling(), ab = fe && fe.vdir ? fe.beta : 0;
    var V = ab ? fe.vdir : null, hy = ship.hyper && !surf && !eaten ? ship.hyper.k : 0;
    if (!ab && !surf && !eaten && !deep) {
      // your own speed: past about a tenth of light the sky starts to crowd ahead
      var sv = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy + ship.vz * ship.vz);
      // softened, so it's a feeling of speed rather than a lesson: half the real stretch, from 0.3 c
      if (isReal()) {
        if (hy) { ab = 1 - 0.06 / hy; V = forward(ship.yaw, ship.pitch); }
        else if (sv > 0.1 * LIGHT && !ship.landed) { ab = Math.min(0.9999, sv / LIGHT); V = { x: ship.vx / sv, y: ship.vy / sv, z: ship.vz / sv }; }
      } else if (hy) { ab = 0.55; V = forward(ship.yaw, ship.pitch); }
      else if (sv > 0.3 * LIGHT && !ship.landed) { ab = Math.min(0.55, (sv / LIGHT - 0.3) / 0.7 * 0.55); V = { x: ship.vx / sv, y: ship.vy / sv, z: ship.vz / sv }; }
    }
    var gam = ab ? 1 / Math.sqrt(1 - ab * ab) : 1;
    for (var i = 0; i < NSKY; i += step) {
      var x = SKYD[i * 3], y = SKYD[i * 3 + 1], z = SKYD[i * 3 + 2], k = SKYK[i], col = 1;
      var c;
      if (ab) {
        var cv = x * V.x + y * V.y + z * V.z, c2 = (cv + ab) / (1 + ab * cv), s2 = Math.sqrt(Math.max(0, 1 - c2 * c2)) / Math.sqrt(Math.max(1e-9, 1 - cv * cv));
        x = V.x * c2 + (x - V.x * cv) * s2; y = V.y * c2 + (y - V.y * cv) * s2; z = V.z * c2 + (z - V.z * cv) * s2;
        var dop = 1 / (gam * (1 - ab * c2));
        // in the bubble, nothing from behind catches up with you (realistic only)
        if (hy && cv < 0.2 && isReal()) continue;

        col = dop > 1.3 ? 2 : dop < 0.77 ? 0 : 1;
        k = clamp(k + (dop > 2.2 ? 2 : dop > 1.3 ? 1 : dop < 0.45 ? -2 : dop < 0.77 ? -1 : 0), 0, 3);
      }
      c = x * C.fx + y * C.fy + z * C.fz;
      if (c < 0.05) continue;
      // a few twinkle
      if (!RM && Q > 0 && i % 5 === 0 && Math.sin(T * (1.5 + i % 7 * 0.4) + i) > 0.75) k = Math.min(3, k + 1);
      var s = F / c;
      put(CX + (x * C.rx + y * C.ry + z * C.rz) * s, CY - (x * C.ux + y * C.uy + z * C.uz) * s, Infinity, SKYSZ[k], col * 4 + k);
    }
    flush();
  }

  var DEEP = (function () { var r = seeded('deep'), a = new Float32Array(600 * 3); for (var i = 0; i < a.length; i++) a[i] = r(); return a; })();
  function drawDeep() {
    if (Q === 0 || eaten) return;
    var n = Q === 2 ? 600 : 300;
    g.fillStyle = 'rgba(215,225,255,1)';
    for (var layer = 0; layer < 2; layer++) {
      var S = layer ? 24000 : 7000, h = S / 2;
      g.globalAlpha = layer ? 0.45 : 0.6;
      g.beginPath();
      for (var i = layer * n / 2; i < (layer + 1) * n / 2; i++) {
        var x = C.x + ((DEEP[i * 3] * S - C.x) % S + S) % S - h;
        var y = C.y + ((DEEP[i * 3 + 1] * S - C.y) % S + S) % S - h;
        var z = C.z + ((DEEP[i * 3 + 2] * S - C.z) % S + S) % S - h;
        if (!proj(x, y, z)) continue;
        // fade near the edge of the box, so none pops in
        var e = P.z / h;
        if (e > 0.9) continue;
        g.rect(P.x, P.y, layer ? 1 : 1.4, layer ? 1 : 1.4);
      }
      g.fill();
    }
    g.globalAlpha = 1;
  }

  function drawGalaxies() {
    g.globalCompositeOperation = 'lighter';
    var stepD = Q === 2 ? 4 : Q === 1 ? 8 : 16, bend = L.length && Q > 0;
    famList.forEach(function (fam) {
      var G = galaxies[fam], d = dist(G, C);
      if (proj(G.x, G.y, G.z)) {
        var rr = G.r * (BUSY[fam] ? 1.9 : 1.5) * P.s, a = (BUSY[fam] ? 0.65 : 0.55) * clamp((d - G.r * 0.5) / (G.r * 1.5), 0, 1);
        if (a > 0.01 && rr > 2) { g.globalAlpha = a; g.drawImage(nebS(G.hue), P.x - rr, P.y - rr, rr * 2, rr * 2); }
        // the bulge: older, warmer stars packed in the middle
        var br2 = G.r * 0.38 * P.s;
        if (a > 0.01 && br2 > 3) { g.globalAlpha = a * 0.55; g.drawImage(glowS(32), P.x - br2, P.y - br2, br2 * 2, br2 * 2); }
      }
      var dc = G.deco, fog = clamp(1.6 - d / 9000, 0.15, 1);
      g.fillStyle = 'hsl(' + G.hue + ',70%,78%)';
      for (var k = 0; k < 3; k++) {
        g.globalAlpha = fog * (0.3 + k * 0.25);
        g.beginPath();
        for (var i = 0; i < dc.length; i += stepD) {
          if (Math.floor(dc[i + 3] * 2.999) !== k || !proj(dc[i], dc[i + 1], dc[i + 2])) continue;
          var x = P.x, y = P.y, sz = Math.min(3, 0.8 + 250 / P.z) * clamp((P.z - 4) / 90, 0, 1);
          if (sz < 0.15) continue;
          if (bend && lensPt(x, y, P.z) === 2) { x = IM[0]; y = IM[1]; sz *= Math.min(2, Math.sqrt(IM[2])); }
          if (x < -4 || y < -4 || x > W + 4 || y > H + 4) continue;
          g.rect(x, y, sz, sz);
        }
        g.fill();
      }
    });
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }

  // no lines: a trail of gas behind each body, where it's been the last little while. fast stretches leave long
  // trails, slow ones short; the orbit's shape and speed are left to read from that
  var TP = { x: 0, y: 0, z: 0 };
  function drawOrbits() {
    var n = Q === 2 ? 26 : Q === 1 ? 16 : 10;
    // round the star you're nearest, everything that circles it (more clutters the sky)
    var near = null, nd = 1800;
    bodies.forEach(function (b) { if (b.kind === 'core' && !b.chan && !b.orbit) { var d0 = dist(b, ship); if (d0 < nd) { nd = d0; near = b; } } });
    if (ship.landed) { near = ship.landed.b; while (near && near.orbit) near = near.parent; }
    if (!near) return;
    g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
    bodies.forEach(function (b) {
      if (!b.orbit || b.hole) return;
      var top = b.parent; while (top && top.orbit) top = top.parent;
      if (top !== near) return;
      var d = dist(b, ship), far = 2200;
      if (d > far) return;
      var o = b.orbit, fade = clamp(1.4 - d / (far * 0.75), 0, 1), span = 1.1 / Math.max(0.05, o.w), px = null, py = 0, pw = 0;
      if (fade < 0.02) return;
      for (var i = 0; i <= n; i++) {
        var k = i / n, p = b.oc || b.parent;
        orbitPt(o, T - k * span, TP);
        if (!proj(p.x + TP.x, p.y + TP.y, p.z + TP.z)) { px = null; continue; }
        // thick and bright just behind, spreading thin and fading further back, like gas
        var wd = Math.max(1, (b.R || 10) * P.s * (0.9 + k * 1.6));
        if (px != null) {
          g.strokeStyle = 'hsla(' + b.hue + ',70%,70%,' + (0.22 * fade * (1 - k) * (1 - k)) + ')';
          g.lineWidth = (wd + pw) / 2; g.beginPath(); g.moveTo(px, py); g.lineTo(P.x, P.y); g.stroke();
        }
        px = P.x; py = P.y; pw = wd;
      }
    });
    g.globalCompositeOperation = 'source-over'; g.lineCap = 'butt'; g.lineWidth = 1;
  }

  // ---------- kinds of stars: each star keeps one. what it holds decides where that means something (close to full,
  // a red giant; brand new and yours, still forming); otherwise its name does ----------
  function starType(b) {
    if (b.d.own && b.posts.length < 3) return 'proto';
    if (b.full > CAP * 0.7) return 'giant';
    return STYPE_BY_NAME[hash('kind ' + b.path) % STYPE_BY_NAME.length];
  }
  function starHue(b) { var k = STYPES[b.stype || 'main']; return k.hue != null ? k.hue : b.hue; }

  // a pulsar's or magnetar's beams: two cones from its poles, sweeping round; brightest when one points at you
  function drawBeams(b, x, y, len, fog, k) {
    var sp = RM ? 0 : T * k.spin * 6.283, tilt = (hash('tilt ' + b.path) % 100) / 100 * 1.2 + 0.25, h = starHue(b);
    var dx = Math.cos(sp) * Math.sin(tilt), dy = -Math.cos(tilt), face = Math.abs(Math.sin(sp));
    var ang = Math.atan2(dy, dx * 1.6), flash = Math.pow(face, 24);
    for (var s = -1; s <= 1; s += 2) {
      var ex = x + Math.cos(ang) * len * s, ey = y + Math.sin(ang) * len * s, nx = -Math.sin(ang), ny = Math.cos(ang), wd = len * 0.07 * (0.5 + face);
      var gr2 = g.createLinearGradient(x, y, ex, ey);
      gr2.addColorStop(0, 'hsla(' + h + ',90%,92%,' + 0.75 * fog + ')'); gr2.addColorStop(1, 'hsla(' + h + ',90%,70%,0)');
      g.fillStyle = gr2; g.globalAlpha = 1;
      g.beginPath(); g.moveTo(x, y); g.lineTo(ex + nx * wd, ey + ny * wd); g.lineTo(ex - nx * wd, ey - ny * wd); g.closePath(); g.fill();
    }
    if (flash > 0.02) { var fr = len * 0.5 * flash; g.globalAlpha = fog * flash; g.drawImage(glowS(h), x - fr, y - fr, fr * 2, fr * 2); }
    return flash;
  }
  // a magnetar's field: loops from pole to pole, flickering
  function drawField(b, x, y, r, fog) {
    var h = starHue(b);
    for (var i = 0; i < 4; i++) {
      var a = (RM ? 0 : T * 0.4) + i * 0.785, fl = RM ? 0.6 : 0.4 + 0.6 * Math.abs(Math.sin(T * 3 + i * 1.7));
      g.strokeStyle = 'hsla(' + h + ',90%,75%,' + 0.35 * fog * fl + ')'; g.lineWidth = 1.2;
      g.beginPath(); g.ellipse(x, y, r * (1.2 + i * 0.35), r * (2.4 + i * 0.6), a * 0.15, 0, 6.283); g.stroke();
    }
  }
  // a protostar: a dark dusty disk across it, and two thin jets
  function drawCocoon(b, x, y, r, fog) {
    var rot = (hash('disk ' + b.path) % 60 - 30) / 100;
    g.globalCompositeOperation = 'source-over';
    var dg = g.createRadialGradient(x, y, r * 0.3, x, y, r * 3);
    dg.addColorStop(0, 'rgba(40,22,14,' + 0.85 * fog + ')'); dg.addColorStop(0.6, 'rgba(60,34,20,' + 0.5 * fog + ')'); dg.addColorStop(1, 'rgba(60,34,20,0)');
    g.fillStyle = dg; g.beginPath(); g.ellipse(x, y, r * 3, r * 0.55, rot, 0, 6.283); g.fill();
    g.globalCompositeOperation = 'lighter';
    var jl = r * 7, jx = Math.sin(rot), jy = -Math.cos(rot), fl = RM ? 1 : 0.75 + 0.25 * Math.sin(T * 5);
    for (var s = -1; s <= 1; s += 2) {
      var jg = g.createLinearGradient(x, y, x + jx * jl * s, y + jy * jl * s);
      jg.addColorStop(0, 'hsla(25,90%,80%,' + 0.7 * fog * fl + ')'); jg.addColorStop(1, 'hsla(200,80%,70%,0)');
      g.strokeStyle = jg; g.lineWidth = Math.max(1, r * 0.18); g.beginPath(); g.moveTo(x, y); g.lineTo(x + jx * jl * s, y + jy * jl * s); g.stroke();
    }
  }

  function drawStar(b) {
    var k = STYPES[b.stype || 'main'];
    if (b.stype === 'binary' && !b.wild) return drawBinary(b, k);
    return drawOneStar(b, k, P.x, P.y, starHue(b), 1);
  }
  // two stars round each other, the smaller one warmer
  function drawBinary(b, k) {
    var x = P.x, y = P.y, sep = Math.max(3, b.dR * 1.6 * P.s), a = RM ? 0.6 : T * 0.5 + (hash(b.path) % 100), cx = Math.cos(a) * sep, cy = Math.sin(a) * sep * 0.35;
    var front = Math.sin(a) > 0;
    if (!front) drawOneStar(b, { size: 0.55 }, x - cx * 1.4, y - cy * 1.4, (b.hue + 35) % 360, 0.8);
    drawOneStar(b, k, x + cx * 0.6, y + cy * 0.6, b.hue, 1);
    if (front) drawOneStar(b, { size: 0.55 }, x - cx * 1.4, y - cy * 1.4, (b.hue + 35) % 360, 0.8);
  }
  function drawOneStar(b, k, X, Y, hue, part) {
    var o = { x: P.x, y: P.y }; P.x = X; P.y = Y;
    drawStarAt(b, k, hue, part);
    P.x = o.x; P.y = o.y;
  }
  function drawStarAt(b, k, hue, part) {
    var vary = b.stype === 'variable' && !RM ? 1 + 0.35 * Math.sin(T * 1.05 + hash(b.path) % 10) : 1;
    var dR = b.dR * k.size * (b.stype === 'variable' ? 0.9 + 0.1 * vary : 1), lum = b.lum * (b.stype === 'variable' ? vary : 1) * part;
    var fog = Math.exp(-P.z / 9000) * (b.wild ? b.fade : 1), pulse = RM ? 1 : 1 + 0.05 * Math.sin(T * (b.stype === 'giant' ? 0.4 : 1.7) + (hash(b.path) % 100));
    if (fog < 0.01) return;
    var soft = b.stype === 'giant' ? 0.75 : b.stype === 'blue' ? 1.35 : 1, ht = gxHeat(b, part);
    var gr = Math.max(dR * (4 + 3 * lum) * P.s * pulse * soft, 2 + 5 * lum);
    if (b.stype === 'pulsar' || b.stype === 'magnetar' || b.stype === 'dwarf') gr = Math.max(b.dR * 2.2 * P.s * pulse, 2 + 4 * lum);
    g.globalCompositeOperation = 'lighter';
    if (b.stype === 'proto' && !b.wild) drawCocoon(b, P.x, P.y, Math.max(2, b.dR * P.s), fog);
    g.globalAlpha = fog * (0.55 + 0.45 * Math.min(1.3, lum));
    g.drawImage(gxGlowS(hue, ht), P.x - gr, P.y - gr, gr * 2, gr * 2);
    var cr = dR * P.s;
    if (part === 1) gxCorona(b, P.x, P.y, cr, hue, fog); // looks: corona
    if (cr > 0.7) { g.globalAlpha = Math.min(1, fog * (b.wild ? 0.6 : 1.2)); g.drawImage(gxCoreS(hue, ht), P.x - cr * 1.12, P.y - cr * 1.12, cr * 2.24, cr * 2.24); }
    if (!b.wild && (b.stype === 'pulsar' || b.stype === 'magnetar')) {
      if (b.stype === 'magnetar' && Q > 0) drawField(b, P.x, P.y, Math.max(3, b.dR * 1.4 * P.s), fog);
      drawBeams(b, P.x, P.y, Math.min(Math.max(40, b.dR * 14 * P.s), 600), fog, k);
      g.globalCompositeOperation = 'lighter';
    }
    if (Q > 0 && cr > 1.5 && !b.wild && part === 1) {
      // rays: a fixed length on screen, fading as the star fills the view
      var sk = Math.min(gr * 1.3 * (b.stype === 'blue' ? 1.3 : 1), 220), big = clamp(1 - (cr - 20) / 60, 0, 1);
      if (big > 0) { g.globalAlpha = fog * (0.2 + 0.25 * Math.min(1, lum)) * big; g.drawImage(spikeS(hue), P.x - sk, P.y - sk, sk * 2, sk * 2); }
      var off = Math.abs(P.x - W / 2) + Math.abs(P.y - H / 2);
      if (cr > 3 && off < Math.min(W, H) * 0.6 && (!flareOf || cr > flareOf.r)) flareOf = { x: P.x, y: P.y, h: hue, r: cr, a: fog };
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }
  function drawPlanet(b) {
    var fog = Math.exp(-P.z / 6000), pr = b.dR * P.s, x = P.x, y = P.y;
    var moon = b.kind === 'moon' || b.moon;
    if (pr < 1.1) {
      g.globalAlpha = fog;
      g.fillStyle = moon ? 'hsl(' + b.ph + ',15%,75%)' : 'hsl(' + b.ph + ',60%,70%)';
      g.fillRect(x - 1, y - 1, 2, 2);
      g.globalAlpha = 1;
      return;
    }
    var s = b.star, L3 = norm({ x: s.x - b.x, y: s.y - b.y, z: s.z - b.z });
    var lx = L3.x * C.rx + L3.y * C.ry + L3.z * C.rz, ly = -(L3.x * C.ux + L3.y * C.uy + L3.z * C.uz);
    var ll = Math.sqrt(lx * lx + ly * ly) || 1; lx /= ll; ly /= ll;
    var grd = g.createRadialGradient(x + lx * pr * 0.45, y + ly * pr * 0.45, pr * 0.05, x, y, pr);
    if (moon) { grd.addColorStop(0, 'hsl(' + b.ph + ',12%,86%)'); grd.addColorStop(0.7, 'hsl(' + b.ph + ',10%,45%)'); grd.addColorStop(1, 'hsl(' + b.ph + ',10%,14%)'); }
    else if (b.cool) { grd.addColorStop(0, 'hsl(' + (b.ph * 0.3 + 140) + ',22%,70%)'); grd.addColorStop(0.65, 'hsl(' + (b.ph * 0.3 + 140) + ',16%,30%)'); grd.addColorStop(1, 'hsl(210,20%,8%)'); }
    else { grd.addColorStop(0, 'hsl(' + b.ph + ',60%,74%)'); grd.addColorStop(0.65, 'hsl(' + b.ph + ',48%,40%)'); grd.addColorStop(1, 'hsl(' + b.ph + ',40%,12%)'); }
    var rot = (hash(b.path) % 60 - 30) / 100, rings = b.ringed && pr > 2;
    g.globalAlpha = fog;
    // the ring's far half first, so the planet hides it
    if (rings) { g.strokeStyle = 'hsla(' + b.ph + ',35%,75%,.4)'; g.lineWidth = Math.max(1, pr * 0.22); g.beginPath(); g.ellipse(x, y, pr * 2, pr * 0.55, rot, Math.PI, Math.PI * 2); g.stroke(); gxLight(L3.x, L3.y, L3.z); gxRingShadow(x, y, pr * 2, pr * 0.55, rot, Math.max(1, pr * 0.22), 0.45, false); }
    g.fillStyle = grd;
    g.beginPath(); g.arc(x, y, pr, 0, Math.PI * 2); g.fill();
    if (pr > 2.5) {
      // the night side: a clear edge where its star's light ends
      var ng = g.createLinearGradient(x + lx * pr, y + ly * pr, x - lx * pr, y - ly * pr);
      ng.addColorStop(0, 'rgba(0,0,0,0)'); ng.addColorStop(0.42, 'rgba(0,0,0,0)'); ng.addColorStop(0.6, 'rgba(2,3,8,.55)'); ng.addColorStop(1, 'rgba(2,3,8,.82)');
      g.fillStyle = ng; g.beginPath(); g.arc(x, y, pr, 0, Math.PI * 2); g.fill();
    }
    if (rings) gxRingShade(x, y, pr, pr * 2, pr * 0.55, rot, lx, ly, pr * 0.2, true); // looks: the ring's shade
    var la = Math.atan2(ly, lx);
    if (!moon && !b.cool && pr > 3 && Q > 0) {
      // a thin atmosphere, glowing on the lit side
      gxRim(x, y, pr, la, b.ph, fog); // looks: rim light
    }
    gxGlint(b, x, y, pr, L3, fog); // looks: a glint on water
    g.globalAlpha = fog;
    if (rings) {
      g.strokeStyle = 'hsla(' + b.ph + ',35%,75%,.5)'; g.lineWidth = Math.max(1, pr * 0.22);
      g.beginPath(); g.ellipse(x, y, pr * 2, pr * 0.55, rot, 0, Math.PI); g.stroke();
      // the planet's shadow across the ring, away from its star
      gxRingShadow(x, y, pr * 2, pr * 0.55, rot, Math.max(1, pr * 0.22), 0.45, true); // looks: ring shadow
    }
    if (Q > 0) {
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = fog * 0.35;
      g.drawImage(glowS(b.ph), x - pr * 2.2, y - pr * 2.2, pr * 4.4, pr * 4.4);
      g.globalCompositeOperation = 'source-over';
    }
    g.globalAlpha = 1;
  }

  // a rock: a lumpy shape of its own, turning slowly, lit from its star
  function drawRock(b) {
    var fog = Math.exp(-P.z / 5000), pr = b.dR * P.s, x = P.x, y = P.y;
    g.globalAlpha = fog;
    if (pr < 1.1) { g.fillStyle = 'hsl(' + b.ph + ',14%,62%)'; g.fillRect(x - 1, y - 1, 2, 2); g.globalAlpha = 1; return; }
    var h = hash('rock ' + b.path), rot = (RM ? 0 : T * 0.15) + (h % 628) / 100, n = 9;
    var grd = g.createRadialGradient(x - pr * 0.35, y - pr * 0.35, pr * 0.05, x, y, pr * 1.1);
    grd.addColorStop(0, 'hsl(' + b.ph + ',16%,66%)'); grd.addColorStop(0.7, 'hsl(' + b.ph + ',12%,32%)'); grd.addColorStop(1, 'hsl(' + b.ph + ',10%,12%)');
    g.fillStyle = grd;
    g.beginPath();
    for (var i = 0; i < n; i++) {
      var a = rot + i / n * Math.PI * 2, f = 0.72 + ((h >>> (i * 3)) & 7) / 7 * 0.4;
      var px = x + Math.cos(a) * pr * f, py = y + Math.sin(a) * pr * f * 0.85;
      if (i) g.lineTo(px, py); else g.moveTo(px, py);
    }
    g.closePath(); g.fill();
    g.globalAlpha = 1;
  }
  // debris: a few specks, close together. a faint glow helps find the ones out in the empty
  function drawDebris(b) {
    var fog = Math.exp(-P.z / 4000) * (b.wild ? b.fade : 1), pr = Math.max(b.dR * P.s, 1.5), h = hash('debris ' + b.path), rot = RM ? 0 : T * 0.2;
    if (fog < 0.01) return;
    if (b.wild) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = fog * 0.5; var gr = Math.max(6, pr * 5); g.drawImage(glowS(b.hue), P.x - gr, P.y - gr, gr * 2, gr * 2); g.globalCompositeOperation = 'source-over'; }
    g.globalAlpha = fog;
    g.fillStyle = 'hsl(' + b.ph + ',14%,70%)';
    for (var i = 0; i < 5; i++) {
      var a = rot + i * 1.3 + (h >>> (i * 4) & 15) / 3, rr = pr * (0.4 + ((h >>> (i * 2)) & 3) * 0.6), sz = Math.max(1, pr * (i ? 0.35 : 0.6));
      g.fillRect(P.x + Math.cos(a) * rr - sz / 2, P.y + Math.sin(a) * rr - sz / 2, sz, sz);
    }
    g.globalAlpha = 1;
  }
  // changing body: a ring of light while it grows or shrinks into the new one
  function drawMorph(b) {
    var age = (performance.now() - b.morph) / 1000;
    if (age > 1.8) { b.morph = 0; return; }
    var pr = Math.max(b.dR * P.s, 3);
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = 0.8 * (1 - age / 1.8);
    g.strokeStyle = b.grew ? 'hsl(' + b.ph + ',80%,82%)' : 'rgba(200,200,220,1)'; g.lineWidth = 2;
    g.beginPath(); g.arc(P.x, P.y, pr * (1.4 + age * 2.5), 0, Math.PI * 2); g.stroke();
    g.globalAlpha = 0.5 * (1 - age / 1.8);
    g.drawImage(glowS(b.ph), P.x - pr * 3, P.y - pr * 3, pr * 6, pr * 6);
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
  }

  // a black hole, bare: no disk of gas, no rings. what shows is the dark (its shadow, 2.6 horizon radii across) and
  // the starlight bent round it, crowding at its edge. a still one is round. a spinning one drags space with it: its
  // shadow is flattened on the side turning toward you, and the starlight near it is swept round
  var DRAG = (function () { var r = seeded('drag'), a = []; for (var i = 0; i < 40; i++) a.push({ r: 1.03 + Math.pow(r(), 2) * 0.9, a: r() * 6.283, l: 0.08 + r() * 0.25 }); return a; })();
  // a hot ring of gas from 3 to 8.5 horizon radii (from 1.5 round a spinning one), made once. each bit keeps its
  // speed (v/c = sqrt(rs/2r)), its pull redshift (sqrt(1 - rs/r)) and how hot it is (index into its colours)
  var RDISK = (function () {
    var r = seeded('disk'), a = [];
    for (var i = 0; i < 320; i++) {
      var rr = 3 + Math.pow(r(), 1.5) * 5.5;
      a.push({ rr: rr, a: r() * Math.PI * 2, h: (r() - 0.5) * 0.05 * rr, tc: 1 + (rr - 3) / 5.5 * 3.6, w: Math.pow(rr, -1.5), beta: Math.sqrt(0.5 / rr), red: Math.sqrt(1 - 1 / rr) });
    }
    return a;
  })();
  // its back half now (bent up over the dark, and a thin second image under it); the front half is given back
  function drawRing(b, cx, cy, cz, s, lens) {
    var e1, e2, i, q;
    if (b.centre) { var G0 = galaxies[b.fam]; e1 = G0.e1; e2 = G0.e2; }
    else { var G = galaxies[b.fam], tilt = 0.35 + (hash(b.path) % 30) / 100, ct = Math.cos(tilt), st = Math.sin(tilt); e1 = G.e1; e2 = { x: G.e2.x * ct + G.n.x * st, y: G.e2.y * ct + G.n.y * st, z: G.e2.z * ct + G.n.z * st }; }
    var nm = cross(e1, e2), hue = b.ring.hue, pal = ringPal(hue), inner = b.centre ? 0.5 : 1;
    var n = Q === 2 ? 170 : Q === 1 ? 90 : 40, spin = (RM ? 0.25 : 1) * 1.4, back = [], fr = [];
    g.globalCompositeOperation = 'lighter';
    for (i = 0; i < n; i++) {
      var p = RDISK[i], ang = p.a + T * spin * p.w, rr = p.rr * b.Rh * inner, ca = Math.cos(ang), sa = Math.sin(ang);
      var x = b.x + (e1.x * ca + e2.x * sa) * rr + nm.x * p.h * b.Rh, y = b.y + (e1.y * ca + e2.y * sa) * rr + nm.y * p.h * b.Rh, z = b.z + (e1.z * ca + e2.z * sa) * rr + nm.z * p.h * b.Rh;
      if (!proj(x, y, z)) continue;
      // the side coming toward you is brighter (and hotter-looking)
      var lx = x - C.x, ly = y - C.y, lz = z - C.z, ll = Math.sqrt(lx * lx + ly * ly + lz * lz) || 1;
      var bl = -((-e1.x * sa + e2.x * ca) * lx + (-e1.y * sa + e2.y * ca) * ly + (-e1.z * sa + e2.z * ca) * lz) / ll * p.beta;
      var dop = Math.sqrt(1 - p.beta * p.beta) / (1 - bl) * p.red;
      q = { x: P.x, y: P.y, z: P.z, s: P.s, br: clamp(dop * dop * dop, 0.05, 3.5), col: clamp(Math.round(p.tc - (dop - 1) * 5), 0, 5) };
      (P.z > cz ? back : fr).push(q);
    }
    var rings = Q === 2 ? 9 : Q === 1 ? 6 : 3, segs = Q === 2 ? 56 : Q === 1 ? 40 : 28, bs = [], fs = [];
    for (var ri = 0; ri < rings; ri++) {
      var ru = 3 + (ri + 0.5) / rings * 5.5, rb = Math.sqrt(0.5 / ru), rd = Math.sqrt(1 - 1 / ru), tc = 1 + (ru - 3) / 5.5 * 3.6, prev = null;
      var lw = clamp(0.5 * b.Rh * inner * s * 5.5 / rings, 1, 26);
      for (var si = 0; si <= segs; si++) {
        var an = si / segs * Math.PI * 2, c1 = Math.cos(an), s1 = Math.sin(an), R0 = ru * b.Rh * inner;
        var wx = b.x + (e1.x * c1 + e2.x * s1) * R0, wy = b.y + (e1.y * c1 + e2.y * s1) * R0, wz = b.z + (e1.z * c1 + e2.z * s1) * R0;
        if (!proj(wx, wy, wz)) { prev = null; continue; }
        var vx = wx - C.x, vy = wy - C.y, vz = wz - C.z, vl = Math.sqrt(vx * vx + vy * vy + vz * vz) || 1;
        var bl2 = -((-e1.x * s1 + e2.x * c1) * vx + (-e1.y * s1 + e2.y * c1) * vy + (-e1.z * s1 + e2.z * c1) * vz) / vl * rb;
        var dp = Math.sqrt(1 - rb * rb) / (1 - bl2) * rd, cur = { x: P.x, y: P.y, z: P.z };
        if (prev) {
          var sg = { a: prev, b: cur, br: clamp(dp * dp * dp, 0.05, 3.5), col: clamp(Math.round(tc - (dp - 1) * 5), 0, 5), w: lw };
          ((prev.z + cur.z) / 2 > cz ? bs : fs).push(sg);
        }
        prev = cur;
      }
    }
    g.lineCap = 'butt';
    function seg(sg, ax, ay, bx, by, mu) {
      g.globalAlpha = Math.min(0.9, 0.16 * sg.br * mu);
      g.strokeStyle = 'rgb(' + pal[sg.col] + ')';
      g.lineWidth = sg.w * Math.min(2, Math.sqrt(mu));
      g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
    }
    function mote(q, x, y, mu) {
      var sz = Math.max(1, b.Rh * inner * q.s * 0.15) * Math.sqrt(mu);
      g.globalAlpha = Math.min(1, 0.3 * q.br * mu);
      g.drawImage(ringSprite(hue, q.col), x - sz, y - sz, sz * 2, sz * 2);
    }
    function bend(x, y, z, second) {
      var dx = x - cx, dy = y - cy, bb = Math.sqrt(dx * dx + dy * dy) || 0.01, el = lens.e2 * (z - cz) / z;
      if (el < 0.01) return [x, y, 1];
      var qq = Math.sqrt(bb * bb + 4 * el), t = second ? (bb - qq) / 2 : (bb + qq) / 2, u = bb / Math.sqrt(el), m = (u * u + 2) / (2 * u * Math.sqrt(u * u + 4));
      return [cx + dx / bb * t, cy + dy / bb * t, Math.min(3, second ? m - 0.5 : m + 0.5)];
    }
    for (i = 0; i < bs.length; i++) {
      var sg2 = bs[i];
      if (!lens || Q === 0) { seg(sg2, sg2.a.x, sg2.a.y, sg2.b.x, sg2.b.y, 1); continue; }
      for (var w2 = 0; w2 < (Q === 2 ? 2 : 1); w2++) {
        var A1 = bend(sg2.a.x, sg2.a.y, sg2.a.z, w2), B1 = bend(sg2.b.x, sg2.b.y, sg2.b.z, w2);
        if ((A1[0] - cx) * (B1[0] - cx) + (A1[1] - cy) * (B1[1] - cy) < 0) continue;
        if (w2 && A1[2] < 0.06) continue;
        seg(sg2, A1[0], A1[1], B1[0], B1[1], (A1[2] + B1[2]) / 2);
      }
    }
    for (i = 0; i < back.length; i++) {
      q = back[i];
      if (!lens || Q === 0) { mote(q, q.x, q.y, 1); continue; }
      var dx = q.x - cx, dy = q.y - cy, bb = Math.sqrt(dx * dx + dy * dy) || 0.01, el = lens.e2 * (q.z - cz) / q.z;
      if (el < 0.01) { mote(q, q.x, q.y, 1); continue; }
      var qq = Math.sqrt(bb * bb + 4 * el), tp = (bb + qq) / 2, tm = (bb - qq) / 2, u = bb / Math.sqrt(el), m = (u * u + 2) / (2 * u * Math.sqrt(u * u + 4));
      mote(q, cx + dx / bb * tp, cy + dy / bb * tp, Math.min(4, m + 0.5));
      if (Q === 2 && m - 0.5 > 0.08) mote(q, cx + dx / bb * tm, cy + dy / bb * tm, Math.min(3, m - 0.5));
    }
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    return function () {
      g.globalCompositeOperation = 'lighter';
      for (var j = 0; j < fs.length; j++) seg(fs[j], fs[j].a.x, fs[j].a.y, fs[j].b.x, fs[j].b.y, 1);
      for (j = 0; j < fr.length; j++) mote(fr[j], fr[j].x, fr[j].y, 1);
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    };
  }
  function drawHole(b) {
    var cx = P.x, cy = P.y, cz = P.z, s = P.s, lens = null, i;
    for (i = 0; i < L.length; i++) if (L[i].b === b) lens = L[i];
    var sh = lens ? lens.sh : F * Math.tan(Math.min(1.5, shadowAngle(b.Rh / Math.max(dist(b, C), b.Rh))));
    // the spin axis on screen, and how side-on it's seen (side-on, the shadow is most lopsided)
    var k = 0, ux = 1, uy = 0, jx = null, jy = null;
    if (b.spin && proj(b.x + b.axis.x * b.Rh * 6, b.y + b.axis.y * b.Rh * 6, b.z + b.axis.z * b.Rh * 6)) {
      var ax = P.x - cx, ay = P.y - cy, al = Math.sqrt(ax * ax + ay * ay);
      if (al > 0.01) { jx = ax / al; jy = ay / al; }
      var vx = b.x - C.x, vy = b.y - C.y, vz = b.z - C.z, vl = Math.sqrt(vx * vx + vy * vy + vz * vz) || 1;
      k = b.spin * Math.sqrt(Math.max(0, 1 - Math.pow((vx * b.axis.x + vy * b.axis.y + vz * b.axis.z) / vl, 2)));
      if (al > 0.01) { ux = -ay / al; uy = ax / al; }
    }
    var gl0 = b === glHole, front = b.ring && !gl0 ? drawRing(b, cx, cy, cz, s, lens) : null;
    if (sh > 0.6 && !gl0) {
      g.globalCompositeOperation = 'lighter';
      // the sky's light, bent and gathered just outside the dark: brighter on the side coming toward you
      var gx = cx + ux * sh * 0.15 * k, gy = cy + uy * sh * 0.15 * k;
      var gr = g.createRadialGradient(gx, gy, sh * 0.95, gx, gy, sh * 1.9);
      gr.addColorStop(0, 'rgba(190,205,245,' + (0.12 + 0.1 * k) + ')'); gr.addColorStop(0.3, 'rgba(160,180,235,.05)'); gr.addColorStop(1, 'rgba(160,180,235,0)');
      g.fillStyle = gr; g.globalAlpha = 1; g.fillRect(cx - sh * 2, cy - sh * 2, sh * 4, sh * 4);
      // starlight swept round by the turning space, faster close in
      if (b.spin && Q > 0) {
        g.lineCap = 'round';
        for (i = 0; i < DRAG.length; i += (Q === 2 ? 1 : 2)) {
          var q = DRAG[i], rr = sh * q.r, w = (RM ? 0.1 : 0.9) / Math.pow(q.r, 3), a0 = q.a + T * w;
          var side = Math.cos(a0) * ux + Math.sin(a0) * uy;
          g.globalAlpha = (0.12 + 0.25 * Math.max(0, side) * k) * (1.6 - q.r * 0.7);
          g.strokeStyle = 'rgb(205,220,255)'; g.lineWidth = Math.max(0.7, sh * 0.012);
          g.beginPath(); g.arc(cx, cy, rr, a0, a0 + q.l / q.r); g.stroke();
        }
        g.lineCap = 'butt';
      }
      // a spinning one's jets: gas flung out along its axis both ways, near light speed, flickering. a still one has
      // none, so the two read apart from far off. longest seen side-on, short when one points at you
      if (b.spin && jx != null) {
        var side2 = k / (b.spin || 1), jl = sh * (2.5 + 6 * side2), fl = RM ? 1 : 0.85 + 0.15 * Math.sin(T * 23 + b.Rh) * Math.sin(T * 7.3);
        [1, -1].forEach(function (sg) {
          var ex = cx + jx * jl * sg, ey = cy + jy * jl * sg, jg = g.createLinearGradient(cx, cy, ex, ey);
          jg.addColorStop(0, 'rgba(215,232,255,1)'); jg.addColorStop(0.18, 'rgba(160,195,255,.55)'); jg.addColorStop(0.55, 'rgba(120,160,255,.15)'); jg.addColorStop(1, 'rgba(110,150,255,0)');
          var wd = Math.max(1.2, sh * 0.2);
          g.fillStyle = jg;
          // soft: a wide faint cone, a narrower one, a thin bright core
          [[1, 0.18], [0.45, 0.3], [0.14, 0.7]].forEach(function (L2) {
            var w1 = wd * L2[0], w0 = w1 * 0.25;
            g.globalAlpha = L2[1] * fl; g.beginPath();
            g.moveTo(cx - jy * w0, cy + jx * w0); g.lineTo(ex - jy * w1, ey + jx * w1); g.lineTo(ex + jy * w1, ey - jx * w1); g.lineTo(cx + jy * w0, cy - jx * w0);
            g.closePath(); g.fill();
          });
          // a bright knot running out along each
          var kn = RM ? 0.4 : (T * 0.6 + (sg > 0 ? 0 : 0.5)) % 1;
          g.globalAlpha = 0.5 * (1 - kn) * fl; g.drawImage(glowS(215), cx + jx * jl * kn * sg - wd, cy + jy * jl * kn * sg - wd, wd * 2, wd * 2);
        });
        g.globalAlpha = 1;
      }
      // the shadow: round, or for a spinning one cut flat on the side turning toward you
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.fillStyle = '#000';
      g.beginPath();
      var flat = 1 - 0.2 * k, shift = 0.08 * k, rs = sh * (1 - 0.05 * k);
      for (i = 0; i <= 72; i++) {
        var th = i / 72 * 6.283, px = Math.cos(th), py = Math.sin(th);
        if (px > flat) px = flat + (px - flat) * 0.3;
        px -= shift;
        var X = cx + (ux * px - uy * py) * rs, Y = cy + (uy * px + ux * py) * rs;
        if (i) g.lineTo(X, Y); else g.moveTo(X, Y);
      }
      g.fill();
      // a hot ring lights the edge of the dark: its photon ring, brightest where the ring comes toward you
      if (b.ring) {
        var pc = ringPal(b.ring.hue);
        g.globalCompositeOperation = 'lighter';
        g.strokeStyle = 'rgba(' + pc[1] + ',.5)'; g.lineWidth = clamp(sh * 0.025, 1, 4);
        g.beginPath();
        for (i = 0; i <= 72; i++) {
          var th2 = i / 72 * 6.283, qx = Math.cos(th2), qy = Math.sin(th2);
          if (qx > flat) qx = flat + (qx - flat) * 0.3;
          qx -= shift;
          var X2 = cx + (ux * qx - uy * qy) * rs * 1.03, Y2 = cy + (uy * qx + ux * qy) * rs * 1.03;
          if (i) g.lineTo(X2, Y2); else g.moveTo(X2, Y2);
        }
        g.stroke();
        g.globalCompositeOperation = 'source-over';
      }
    }
    if (front) front();
    drawFallers(b, cx, cy, sh);
    // just collapsed: the star falls in on itself, and a flash rings out
    var fx = collapseFx[b.path];
    if (fx) {
      var age = (performance.now() - fx) / 1000;
      if (age > 3) delete collapseFx[b.path];
      else {
        if (age < 1.3) {
          var sr = b.Rh * 5 * s * (1 - age / 1.3) + 2;
          g.globalAlpha = 1;
          g.drawImage(glowS(b.hue), cx - sr * 3, cy - sr * 3, sr * 6, sr * 6);
          g.drawImage(coreS(b.hue), cx - sr, cy - sr, sr * 2, sr * 2);
        }
        if (!RM) {
          g.globalAlpha = 0.7 * (1 - age / 3);
          g.strokeStyle = 'hsl(' + b.hue + ',80%,80%)'; g.lineWidth = 2 + 4 * (1 - age / 3);
          g.beginPath(); g.arc(cx, cy, b.Rh * s * (2 + age * 30), 0, Math.PI * 2); g.stroke();
        }
      }
    }
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    function mote(q, x, y, mu) {
      var sz = Math.max(1, b.Rh * q.s * 0.15) * Math.sqrt(mu);
      g.globalAlpha = Math.min(1, 0.3 * q.br * mu);
      g.drawImage(moteS[q.col], x - sz, y - sz, sz * 2, sz * 2);
    }
  }

  // others falling in, as seen from outside: never quite in. the light they send takes longer and longer to climb
  // out, so they slow down near the edge, stretch toward the middle (the near end pulled harder), redden and fade,
  // stopped just short of it. people who really fell, replayed now and then; helpers fall in too and come back out
  // (they don't die). into a spinning one, they're swept round and gone through in a blink of blue. names only for
  // your contacts, and you
  var FALLS = [{ h: 'art/pottery', who: 'quiet-fox', days: 3 }, { h: 'art/pottery', who: 'someone', days: 9 }, { h: 'art/pottery', ai: 'red' },
    { h: 'travel/trains', who: 'paper-moon', days: 21 }, { h: 'travel/trains', ai: 'navy' }, { h: 'food/coffee', who: 'someone', days: 1 }, { h: 'food/coffee', ai: 'pink' }];
  var FALL_LOOP = 32;
  function helperBy(k) { return HELPERS.filter(function (x) { return x.key === k; })[0]; }
  function fallersOf(b) {
    var list = [];
    if (b.centre) list.push({ ai: HELPERS[hash(b.fam) % HELPERS.length].key }, { who: 'someone' });
    else FALLS.forEach(function (f) { if (f.h === b.path) list.push(f); });
    (state.falls || []).forEach(function (f) { if (f.h === b.path) list.push({ who: 'you', at: f.at }); });
    return list;
  }
  function drawFallers(b, cx, cy, sh) {
    var dC = dist(b, C);
    if (Q === 0 || dC > b.warnR * 5) return;
    var list = fallersOf(b), spin = !!b.centre, G = galaxies[b.fam];
    for (var i = 0; i < list.length; i++) {
      var f = list[i], t = (T + (hash(b.path + 'fall' + i) % FALL_LOOP) + i * FALL_LOOP / list.length) % FALL_LOOP;
      if (t > 22 || (spin && t > 6.6)) continue;
      var ai = f.ai ? helperBy(f.ai) : null, back = ai && !spin && t > 12.5, tau = spin ? 2 : 2.6, ex = Math.exp(-t / tau);
      var rr, ph, dim, hue, len;
      if (back) { var u = (t - 12.5) / 9.5; rr = 1.15 + u * 9; ph = 2.4; dim = Math.min(1, u * 4) * (1 - u * 0.8); hue = ai.hue; len = 0.1; }
      else { rr = 1.04 + 8 * ex; ph = (spin ? 7 : 2.4) * (1 - ex); dim = spin ? 1 : Math.exp(-Math.max(0, t - 1.5) / 3); hue = spin ? 210 : Math.round(45 * dim); len = spin ? 0.12 : 0.08 + 1.4 * (1 - Math.exp(-t / 2.2)); }
      // its own plane: a still one's from where they came, a spinning one's round its middle
      var pa, pb;
      if (spin) { pa = G.e1; pb = G.e2; }
      else { var rq = seeded('fall ' + b.path + i), n = norm({ x: rq() - 0.5, y: rq() - 0.5, z: rq() - 0.5 }); pa = norm(cross(n, { x: 0, y: 1, z: 0 })); pb = cross(n, pa); }
      var a0 = (hash(b.path + 'f' + i) % 628) / 100 + ph, ca = Math.cos(a0), sa = Math.sin(a0);
      var dx = pa.x * ca + pb.x * sa, dy = pa.y * ca + pb.y * sa, dz = pa.z * ca + pb.z * sa, R1 = rr * b.Rh, R2 = (rr + len) * b.Rh;
      if (!proj(b.x + dx * R1, b.y + dy * R1, b.z + dz * R1)) continue;
      var hx = P.x, hy = P.y, ps = P.s;
      if (!proj(b.x + dx * R2, b.y + dy * R2, b.z + dz * R2)) continue;
      var tx = P.x, ty = P.y;
      // the light bends round the dark: seen at its edge, never inside it
      var edge = sh * 1.05;
      function out(x, y) { var vx = x - cx, vy = y - cy, vl = Math.sqrt(vx * vx + vy * vy); if (vl >= edge) return [x, y]; if (vl < 0.01) { vx = 1; vy = 0; vl = 1; } return [cx + vx / vl * edge, cy + vy / vl * edge]; }
      var H1 = out(hx, hy), T1 = out(tx, ty);
      if (dim < 0.02) continue;
      g.globalCompositeOperation = 'lighter';
      var wd = clamp(b.Rh * ps * 0.12 / Math.sqrt(1 + len * 3), 0.7, 3.5);
      g.globalAlpha = dim; g.strokeStyle = 'hsl(' + hue + ',100%,' + Math.round(55 + 30 * dim) + '%)'; g.lineWidth = wd; g.lineCap = 'round';
      g.beginPath(); g.moveTo(T1[0], T1[1]); g.lineTo(H1[0], H1[1]); g.stroke(); g.lineCap = 'butt';
      var gs = 5 + 9 * dim;
      g.globalAlpha = dim * 0.8; g.drawImage(glowS(hue), H1[0] - gs, H1[1] - gs, gs * 2, gs * 2);
      // gone through: a blink
      if (spin && t > 5.6) { var bk = 1 - Math.abs(t - 6.1) / 0.5, bs2 = 10 + 30 * bk; g.globalAlpha = Math.max(0, bk); g.drawImage(glowS(205), H1[0] - bs2, H1[1] - bs2, bs2 * 2, bs2 * 2); }
      g.globalCompositeOperation = 'source-over';
      var name = ai ? '🤖 ' + ai.name + (back ? ' · back out: helpers don\'t die' : spin ? ' · going through' : '') : f.who === 'you' ? 'you · ' + ago(f.at) : isContact(f.who) ? f.who + ' · fell in ' + f.days + (f.days === 1 ? ' day' : ' days') + ' ago' : null;
      if (name && dim > 0.25 && dC < b.warnR * 3.5) {
        g.globalAlpha = Math.min(1, dim * 1.3); g.font = '11px -apple-system, "Segoe UI", Roboto, sans-serif'; g.textAlign = 'left';
        g.strokeStyle = 'rgba(7,8,13,.85)'; g.lineWidth = 3; g.strokeText(name, H1[0] + 8, H1[1] - 6);
        g.fillStyle = ai ? ai.col : 'rgba(232,233,240,.9)'; g.fillText(name, H1[0] + 8, H1[1] - 6);
      }
    }
    g.globalAlpha = 1;
  }

  function drawDust() {
    var sp = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy + ship.vz * ship.vz);
    var k = ship.landed ? 0 : Math.min(0.1, 130 / Math.max(sp, 1)) * (RM ? 0.4 : 1), n = (Q === 2 ? 230 : Q === 1 ? 150 : 80) * 3;
    var al = clamp(0.3 + sp / 1800, 0.3, 0.75);
    if (sp > 300 && !RM) k *= 1 + Math.min(1.5, (sp - 300) / 600);
    g.lineWidth = 1;
    // each speck fades in from the far edge of the box it wraps round in, and out again just before it passes you:
    // three steps of brightness, drawn as three batches
    for (var lv = 1; lv <= 3; lv++) {
      g.strokeStyle = 'rgba(205,215,255,' + al * lv / 3 + ')';
      g.beginPath();
      for (var i = 0; i < n; i += 3) {
        var dx = ((DUST[i] - C.x) % 700 + 700) % 700 - 350, dy = ((DUST[i + 1] - C.y) % 700 + 700) % 700 - 350, dz = ((DUST[i + 2] - C.z) % 700 + 700) % 700 - 350;
        var x = C.x + dx, y = C.y + dy, z = C.z + dz;
        if (!proj(x, y, z)) continue;
        var edge = 350 - Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz));
        var f = Math.min(edge / 90, (P.z - 2) / 40, 1);
        if (Math.ceil(f * 3) !== lv) continue;
        var ax = P.x, ay = P.y;
        if (sp > 25 && !ship.landed && proj(x - ship.vx * k, y - ship.vy * k, z - ship.vz * k)) { g.moveTo(ax, ay); g.lineTo(P.x, P.y); }
        else g.rect(ax, ay, 1, 1);
      }
      g.stroke();
    }
  }

  // ---------- looks: a milky way per cluster, far star layers, no banding, coronas, rims and glints, ring shade,
  // banking into turns, streaks at speed. what can be drawn once is drawn once; nothing is made per frame ----------
  var GX = { mk: 0, band: null, bandK: -1, lay: null, layKey: 0, ty: 0, tp: 0, sx: 0, sy: 0, yaw0: null, pitch0: 0, yawB: null, roll: 0, dt: 0.016, fl: { x: 0, y: 0, h: 0, a: 0 }, ms: [] };
  function gxSmall() { return Math.min(W, H) < 500; }
  // no steps in soft gradients: a touch of fixed grain over the whole view, a tile made once and laid with one fill.
  // it adds at most two levels, so it can't be seen, only the banding it breaks up. (put into each image instead, it
  // would need reading them back from the graphics card, which stalls)
  var gxGrainP = null;
  function gxGrain() {
    if (Q === 0) return;
    if (!gxGrainP) {
      var c = document.createElement('canvas'), x = c.getContext('2d'), im, d, s0 = 2463534242;
      c.width = c.height = 128; im = x.createImageData(128, 128); d = im.data;
      for (var i = 0; i < d.length; i += 4) { s0 ^= s0 << 13; s0 ^= s0 >>> 17; s0 ^= s0 << 5; d[i] = d[i + 1] = d[i + 2] = ((s0 >>> 8) & 255) % 3; d[i + 3] = 255; }
      x.putImageData(im, 0, 0);
      gxGrainP = g.createPattern(c, 'repeat');
    }
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 1;
    g.fillStyle = gxGrainP; g.fillRect(0, 0, canvas.width, canvas.height);
    g.setTransform(DPR, 0, 0, DPR, 0, 0); g.globalCompositeOperation = 'source-over';
  }

  // the milky way: a band of dust and far stars across the sky, its own in each cluster. made once per cluster as a
  // long strip, then laid along its great circle in 48 short pieces (a great circle shows as a line on screen)
  var BAND_N = 48, BAND_H = 0.5;
  function gxBandMake(k) {
    var r = seeded('band ' + k), small = Math.min(W, H) < 700, BW = small ? 1024 : 2048, BH = BW / 16, i, w, u, v, rad, gr;
    var n = norm({ x: r() - 0.5, y: r() - 0.5, z: r() - 0.5 }), a = norm(cross(n, Math.abs(n.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 })), b = cross(n, a);
    var c = document.createElement('canvas'); c.width = BW; c.height = BH;
    var x = c.getContext('2d'), hue = Math.floor(r() * 360), core = r() * BW, tint = hslRgb(hue, 45, 78).map(function (q) { return Math.round(q * 255); }).join(',');
    function blob(u0, v0, rr, sx, col, al) {
      gr = x.createRadialGradient(0, 0, 0, 0, 0, rr);
      gr.addColorStop(0, 'rgba(' + col + ',' + al + ')'); gr.addColorStop(1, 'rgba(' + col + ',0)');
      x.fillStyle = gr;
      for (w = -1; w <= 1; w++) {
        var cx0 = u0 + w * BW;
        if (cx0 + rr * sx < 0 || cx0 - rr * sx > BW) continue;
        x.setTransform(sx, 0, 0, 1, cx0, v0); x.fillRect(-rr, -rr, rr * 2, rr * 2);
      }
    }
    x.globalCompositeOperation = 'lighter';
    // the glow: soft clouds along it, thicker and warmer toward its middle
    for (i = 0; i < 240; i++) {
      u = r() * BW; var near = Math.cos((u - core) / BW * Math.PI * 2) * 0.5 + 0.5;
      v = BH / 2 + (r() + r() + r() - 1.5) * BH * 0.2 * (1 + near * 0.5);
      rad = BH * (0.12 + r() * 0.28) * (0.8 + near * 0.6);
      blob(u, v, rad, 2.5, r() < 0.25 + near * 0.5 ? '255,226,192' : tint, (0.05 + near * 0.07).toFixed(3));
    }
    // dark lanes of dust down its middle
    x.globalCompositeOperation = 'destination-out';
    for (i = 0; i < 150; i++) {
      u = r() * BW;
      v = BH / 2 + Math.sin(u / BW * Math.PI * 6 + hue) * BH * 0.06 + (r() - 0.5) * BH * 0.12;
      blob(u, v, BH * (0.04 + r() * 0.1), 3, '0,0,0', (0.25 + r() * 0.35).toFixed(2));
    }
    // far stars, crowded toward its middle
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.globalCompositeOperation = 'lighter';
    [0.1, 0.16, 0.24].forEach(function (al) {
      x.fillStyle = 'rgba(235,240,255,' + al + ')'; x.beginPath();
      for (var j = 0; j < BW * 0.35; j++) x.rect(r() * BW, BH / 2 + (r() + r() + r() + r() - 2) * BH * 0.22, 1, 1);
      x.fill();
    });
    // soft top and bottom edges
    x.globalCompositeOperation = 'destination-in';
    var lg = x.createLinearGradient(0, 0, 0, BH);
    lg.addColorStop(0, 'rgba(0,0,0,0)'); lg.addColorStop(0.32, 'rgba(0,0,0,1)'); lg.addColorStop(0.68, 'rgba(0,0,0,1)'); lg.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = lg; x.fillRect(0, 0, BW, BH);
    // the piece ends on the sky, each piece's middle, and a point just off its middle (which way is across)
    var D = new Float32Array((BAND_N + 1) * 3), M = new Float32Array(BAND_N * 3), U = new Float32Array(BAND_N * 3), ch = Math.cos(BAND_H / 2), sh = Math.sin(BAND_H / 2);
    for (i = 0; i <= BAND_N; i++) {
      var p = i / BAND_N * Math.PI * 2, cp = Math.cos(p), sp = Math.sin(p);
      D[i * 3] = a.x * cp + b.x * sp; D[i * 3 + 1] = a.y * cp + b.y * sp; D[i * 3 + 2] = a.z * cp + b.z * sp;
      if (i === BAND_N) break;
      var pm = (i + 0.5) / BAND_N * Math.PI * 2, cm = Math.cos(pm), sm = Math.sin(pm);
      M[i * 3] = a.x * cm + b.x * sm; M[i * 3 + 1] = a.y * cm + b.y * sm; M[i * 3 + 2] = a.z * cm + b.z * sm;
      U[i * 3] = M[i * 3] * ch + n.x * sh; U[i * 3 + 1] = M[i * 3 + 1] * ch + n.y * sh; U[i * 3 + 2] = M[i * 3 + 2] * ch + n.z * sh;
    }
    return { c: c, D: D, M: M, U: U };
  }
  // a direction on the sky to the screen, into GXP (false when it's well off to the side: past the edge of the view,
  // where a straight piece would stretch wrong)
  var GXP = { x: 0, y: 0 };
  function gxDir(A, i) {
    var dx = A[i], dy = A[i + 1], dz = A[i + 2], c = dx * C.fx + dy * C.fy + dz * C.fz;
    if (c < 0.42) return false;
    var s = F / c;
    GXP.x = CX + (dx * C.rx + dy * C.ry + dz * C.rz) * s; GXP.y = CY - (dx * C.ux + dy * C.uy + dz * C.uz) * s;
    return true;
  }
  function gxBand() {
    var k = chunkHere(C);
    if (k !== GX.bandK || !GX.band) { GX.bandK = k; GX.band = gxBandMake(k); }
    var B = GX.band, bc = B.c, sw = bc.width / BAND_N, BH = bc.height, hy = ship.hyper && !surf ? ship.hyper.k : 0;
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = (Q === 2 ? 0.42 : 0.32) / (1 + hy);
    for (var j = 0; j < BAND_N; j++) {
      if (!gxDir(B.D, j * 3)) continue;
      var x0 = GXP.x, y0 = GXP.y;
      if (!gxDir(B.D, j * 3 + 3)) continue;
      var x1 = GXP.x, y1 = GXP.y;
      if (!gxDir(B.M, j * 3)) continue;
      var xm = GXP.x, ym = GXP.y;
      if (!gxDir(B.U, j * 3)) continue;
      // across the band: square to its line (the line is straight on screen), only as wide as the sky there says,
      // so the pieces meet without gaps
      var ddx = x1 - x0, ddy = y1 - y0, dl = Math.sqrt(ddx * ddx + ddy * ddy) || 1, ux = GXP.x - xm, uy = GXP.y - ym;
      var mg = Math.sqrt(ux * ux + uy * uy) / (BH / 2), Yx = -ddy / dl * mg, Yy = ddx / dl * mg, ext = mg * BH / 2;
      if (Math.max(x0, x1) + ext < 0 || Math.min(x0, x1) - ext > W || Math.max(y0, y1) + ext < 0 || Math.min(y0, y1) - ext > H) continue;
      g.setTransform(DPR * (x1 - x0) / sw, DPR * (y1 - y0) / sw, DPR * Yx, DPR * Yy, DPR * (x0 - Yx * BH / 2), DPR * (y0 - Yy * BH / 2));
      g.drawImage(bc, j * sw, 0, sw, BH, 0, 0, sw, BH);
    }
    g.setTransform(DPR, 0, 0, DPR, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }
  // far star layers: tiles of faint stars, each sliding at its own rate as you turn and fly, so there's depth
  function gxLayers() {
    var n = Q === 2 && !gxSmall() ? 3 : 2, key = DPR * 10 + n;
    if (GX.layKey !== key) {
      GX.layKey = key; GX.lay = [];
      var sz = Math.round(256 * DPR);
      for (var l = 0; l < n; l++) {
        var c = document.createElement('canvas'); c.width = c.height = sz;
        var x = c.getContext('2d'), r = seeded('layer ' + l), cnt = [170, 90, 45][l], ps = DPR * [0.8, 1, 1.3][l];
        for (var lv = 0; lv < 3; lv++) {
          x.fillStyle = 'rgba(' + ['205,215,255', '225,230,255', '255,240,225'][lv] + ',' + [[0.22, 0.32, 0.42], [0.3, 0.42, 0.55], [0.38, 0.5, 0.65]][l][lv] + ')'; x.beginPath();
          for (var i = 0; i < cnt / 3; i++) x.rect(r() * sz, r() * sz, ps, ps);
          x.fill();
        }
        GX.lay.push({ p: g.createPattern(c, 'repeat'), sz: sz, k: [0.86, 0.92, 0.97][l], m: [0.004, 0.008, 0.016][l] });
      }
    }
    // how far you've turned and moved across, kept up frame to frame (a jump, like a hop, doesn't slide them)
    if (GX.yaw0 === null) { GX.yaw0 = ship.yaw; GX.pitch0 = ship.pitch; }
    var dyw = wrapA(ship.yaw - GX.yaw0), dp = ship.pitch - GX.pitch0, dt = GX.dt;
    GX.yaw0 = ship.yaw; GX.pitch0 = ship.pitch;
    if (Math.abs(dyw) < 0.6 && Math.abs(dp) < 0.6) { GX.ty += dyw * turnSign(); GX.tp += dp; }
    GX.sx += (ship.vx * C.rx + ship.vy * C.ry + ship.vz * C.rz) * dt; GX.sy += (ship.vx * C.ux + ship.vy * C.uy + ship.vz * C.uz) * dt;
    var cr = Math.cos(GX.roll), sr = Math.sin(GX.roll), cx = CX * DPR, cy = CY * DPR, Wd = W * DPR, Hd = H * DPR, m = Math.abs(sr) * Math.max(Wd, Hd) + 2;
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = Q === 2 ? 1 : 0.8;
    for (var j = 0; j < GX.lay.length; j++) {
      var La = GX.lay[j], T0 = La.sz;
      var ox = ((-(GX.ty * F * La.k + GX.sx * La.m) * DPR) % T0 + T0) % T0, oy = (((GX.tp * F * La.k + GX.sy * La.m) * DPR) % T0 + T0) % T0;
      // turned with the view when it banks, round the middle
      g.setTransform(cr, sr, -sr, cr, cx + cr * (ox - cx) - sr * (oy - cy), cy + sr * (ox - cx) + cr * (oy - cy));
      g.fillStyle = La.p; g.fillRect(-ox - m, -oy - m, Wd + m * 2, Hd + m * 2);
    }
    g.setTransform(DPR, 0, 0, DPR, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }
  // behind everything: the band, then the layers (hook in renderScene)
  function gxSky() {
    if (Q === 0 || eaten || surf) return;
    var t0 = performance.now();
    if (deep) return;
    gxBand();
    gxLayers();
    GX.t += performance.now() - t0;
  }

  // banking: the view leans a few degrees into a turn and eases back. it turns the camera itself, so everything on
  // screen (and every tap on it) stays where it's drawn, and words stay upright
  function gxBank(dt) {
    GX.dt = dt || 0.016; GX.t = 0; GX.mk = 0;
    var want = 0;
    if (!RM && !eaten && !deep && !surf && !ship.landed && GX.yawB !== null && dt > 0) {
      var dy = wrapA(ship.yaw - GX.yawB);
      if (Math.abs(dy) < 0.3) want = clamp(dy / dt * 0.035 * turnSign(), -0.07, 0.07);
    }
    GX.yawB = ship.yaw;
    GX.roll = RM ? 0 : GX.roll + (want - GX.roll) * Math.min(1, GX.dt * 2.5);
    if (Math.abs(GX.roll) < 1e-4) return;
    var cr = Math.cos(GX.roll), sr = Math.sin(GX.roll), rx = C.rx, ry = C.ry, rz = C.rz, ux = C.ux, uy = C.uy, uz = C.uz;
    C.rx = rx * cr + ux * sr; C.ry = ry * cr + uy * sr; C.rz = rz * cr + uz * sr;
    C.ux = ux * cr - rx * sr; C.uy = uy * cr - ry * sr; C.uz = uz * cr - rz * sr;
  }

  // star colours by heat: hot blue-white, yellow, orange-red. the hue still says the topic, so heat is mixed in
  var GX_BB = [[255, 168, 98], [255, 200, 140], [255, 236, 208], [242, 242, 255], [206, 219, 255], [172, 194, 255]];
  function gxHeat(b, part) {
    if (b.gxT === undefined || b.gxS !== b.stype || b.gxR !== b.R) {
      b.gxS = b.stype; b.gxR = b.R;
      var st = b.stype || 'main', R = b.R || 10;
      b.gxT = st === 'pulsar' || st === 'magnetar' ? -1 : st === 'giant' || st === 'proto' ? 0 : st === 'blue' ? 5 : st === 'dwarf' ? 4
        : clamp((R < 9 ? 0 : R < 14 ? 1 : R < 24 ? 2 : R < 34 ? 3 : 4) + (hash('heat ' + b.path) % 4 === 0 ? 1 : 0), 0, 5);
    }
    return b.gxT < 0 ? -1 : part < 1 ? Math.max(0, b.gxT - 1) : b.gxT;
  }
  function gxMix(h, s, l, t, k, a) {
    var c = hslRgb(h, s, l), bb = GX_BB[t];
    return 'rgba(' + Math.round(c[0] * 255 * (1 - k) + bb[0] * k) + ',' + Math.round(c[1] * 255 * (1 - k) + bb[1] * k) + ',' + Math.round(c[2] * 255 * (1 - k) + bb[2] * k) + ',' + a + ')';
  }
  // kept in arrays by heat and hue, so a frame makes no new strings to find them
  var GX_GT = [], GX_CT = [], GX_CO = [], GX_RIM = [], GX_GH = [], gxGlintC = null;
  // one new image a frame at most: making several at once (a big star coming close) stalls a slow phone. until one's
  // made, the plain one stands in, or the touch is left out for a frame
  function gxMay() { return GX.mk++ < 1; }
  function gxGlowS(h, t) {
    if (t < 0) return glowS(h);
    var a = GX_GT[t] || (GX_GT[t] = []);
    if (!a[h] && !gxMay()) return glowS(h);
    return a[h] || (a[h] = sprite('gt' + h + '_' + t, [[0, gxMix(h, 90, 92, t, 0.35, 1)], [0.07, gxMix(h, 90, 78, t, 0.35, 0.85)], [0.22, gxMix(h, 85, 62, t, 0.3, 0.3)], [0.55, gxMix(h, 80, 50, t, 0.25, 0.07)], [1, gxMix(h, 80, 50, t, 0.25, 0)]]));
  }
  function gxCoreS(h, t) {
    if (t < 0) return coreS(h);
    var a = GX_CT[t] || (GX_CT[t] = []);
    if (!a[h] && !gxMay()) return coreS(h);
    return a[h] || (a[h] = sprite('ct' + h + '_' + t, [[0, gxMix(0, 0, 100, t, 0.3, 1)], [0.55, gxMix(h, 100, 90, t, 0.55, 1)], [0.82, gxMix(h, 90, 70, t, 0.5, 1)], [0.9, gxMix(h, 90, 65, t, 0.5, 0.4)], [1, gxMix(h, 90, 60, t, 0.5, 0)]]));
  }
  // a near star's corona: streamers made once per colour, turning and breathing slowly (still, with less motion)
  function gxCoronaS(h) {
    if (GX_CO[h]) return GX_CO[h];
    if (!gxMay()) return null;
    var key = 'co' + h;
    var c = document.createElement('canvas'), n = 256, x = c.getContext('2d'), r = seeded(key), m = n / 2;
    c.width = c.height = n;
    var gr = x.createRadialGradient(m, m, m * 0.28, m, m, m);
    gr.addColorStop(0, 'hsla(' + h + ',70%,86%,.4)'); gr.addColorStop(0.3, 'hsla(' + h + ',70%,75%,.1)'); gr.addColorStop(1, 'hsla(' + h + ',70%,70%,0)');
    x.fillStyle = gr; x.globalCompositeOperation = 'lighter';
    for (var i = 0; i < 46; i++) {
      var a = r() * Math.PI * 2, wd = 0.04 + r() * 0.08, ln = m * (0.45 + r() * 0.45);
      x.globalAlpha = 0.2 + r() * 0.5;
      x.beginPath(); x.moveTo(m + Math.cos(a - wd * 2) * m * 0.28, m + Math.sin(a - wd * 2) * m * 0.28);
      x.lineTo(m + Math.cos(a) * ln, m + Math.sin(a) * ln); x.lineTo(m + Math.cos(a + wd * 2) * m * 0.28, m + Math.sin(a + wd * 2) * m * 0.28); x.closePath(); x.fill();
    }
    x.globalAlpha = 1;
    return (GX_CO[h] = c);
  }
  function gxCorona(b, x, y, cr, hue, fog) {
    var t0 = performance.now();
    gxCoronaIn(b, x, y, cr, hue, fog);
    GX.t += performance.now() - t0;
  }
  function gxCoronaIn(b, x, y, cr, hue, fog) {
    if (Q < 2 || cr < 3 || b.wild) return;
    var sd = (hash(b.path) % 628) / 100, s = Math.min(cr * 3, Math.max(W, H) * 1.5), spr = gxCoronaS(hue);
    if (!spr) return;
    g.save(); g.translate(x, y);
    g.rotate(sd + (RM ? 0 : T * 0.04));
    var k = RM ? 1 : 1 + 0.05 * Math.sin(T * 0.6 + sd);
    g.globalAlpha = fog * 0.22; g.drawImage(spr, -s * k, -s * k, s * k * 2, s * k * 2);
    if (!RM) {
      g.rotate(0.9 - T * 0.1);
      k = 0.88 * (1 + 0.06 * Math.sin(T * 0.43 + sd * 2));
      g.globalAlpha = fog * 0.14; g.drawImage(spr, -s * k, -s * k, s * k * 2, s * k * 2);
    }
    g.restore();
  }

  // a planet's lit edge (thin bright air on the side toward its star), made once per colour and size
  function gxRimS(h, big) {
    var key = h * 2 + (big ? 1 : 0);
    if (GX_RIM[key]) return GX_RIM[key];
    if (!gxMay()) return null;
    var c = document.createElement('canvas'), S = big ? 192 : 64, x = c.getContext('2d'), R0 = S * 0.4, m = S / 2;
    c.width = c.height = S;
    var gr = x.createRadialGradient(m, m, R0 * 0.82, m, m, m);
    gr.addColorStop(0, 'hsla(' + h + ',80%,80%,0)'); gr.addColorStop(0.35, 'hsla(' + h + ',80%,82%,.5)'); gr.addColorStop(0.42, 'hsla(' + h + ',85%,88%,.9)');
    gr.addColorStop(0.53, 'hsla(' + h + ',80%,78%,.32)'); gr.addColorStop(0.77, 'hsla(' + h + ',80%,70%,.05)'); gr.addColorStop(1, 'hsla(' + h + ',80%,70%,0)');
    x.fillStyle = gr; x.fillRect(0, 0, S, S);
    x.globalCompositeOperation = 'destination-in';
    var lg = x.createLinearGradient(m - R0 * 0.25, 0, m + R0, 0);
    lg.addColorStop(0, 'rgba(0,0,0,0)'); lg.addColorStop(1, 'rgba(0,0,0,1)');
    x.fillStyle = lg; x.fillRect(0, 0, S, S);
    return (GX_RIM[key] = c);
  }
  function gxRim(x, y, pr, la, ph, fog) {
    var t0 = performance.now();
    gxRimIn(x, y, pr, la, ph, fog);
    GX.t += performance.now() - t0;
  }
  function gxRimIn(x, y, pr, la, ph, fog) {
    var s = pr * 1.25, rs = gxRimS(Math.round(ph / 15) * 15 % 360, pr > 20);
    if (!rs) return;
    g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = fog * 0.85;
    g.translate(x, y); g.rotate(la);
    g.drawImage(rs, -s, -s, s * 2, s * 2);
    g.restore();
  }
  // a glint of its star on a watery (blue) planet: where the sphere faces halfway between the star and you
  function gxGlint(b, x, y, pr, L3, fog) {
    var t0 = performance.now();
    gxGlintIn(b, x, y, pr, L3, fog);
    GX.t += performance.now() - t0;
  }
  function gxGlintIn(b, x, y, pr, L3, fog) {
    var ph = b.ph;
    if (pr < 5 || Q === 0 || b.cool || b.moon || b.kind === 'moon' || ph < 170 || ph > 250) return;
    var lr = L3.x * C.rx + L3.y * C.ry + L3.z * C.rz, lu = L3.x * C.ux + L3.y * C.uy + L3.z * C.uz, lv = -(L3.x * C.fx + L3.y * C.fy + L3.z * C.fz);
    var hx = lr, hy = lu, hz = lv + 1, hl = Math.sqrt(hx * hx + hy * hy + hz * hz);
    if (hl < 0.05) return;
    hx /= hl; hy /= hl; hz /= hl;
    var a = fog * 0.4 * clamp((lv + 0.6) / 1.2, 0, 1) * hz;
    if (a < 0.02) return;
    // soft and wide, so it reads as shine on the sea, not one more light
    var s = pr * 0.34;
    if (!gxGlintC && !gxMay()) return;
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = a;
    g.drawImage(gxGlintC || (gxGlintC = sprite('glint', [[0, 'rgba(255,255,250,.75)'], [0.3, 'rgba(235,245,255,.3)'], [1, 'rgba(220,235,255,0)']])), x + hx * pr * 0.9 - s, y - hy * pr * 0.9 - s, s * 2, s * 2);
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  }
  // rings: the planet's shadow falls across them (away from the star), and theirs falls on the planet
  // which way its star is, in the view: right, up, toward you (into GXL)
  var GXL = { r: 0, u: 0, v: 0, x: 0, y: 0, k: 0 };
  function gxLight(dx, dy, dz) {
    var l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
    GXL.r = (dx * C.rx + dy * C.ry + dz * C.rz) / l; GXL.u = (dx * C.ux + dy * C.uy + dz * C.uz) / l; GXL.v = -(dx * C.fx + dy * C.fy + dz * C.fz) / l;
    GXL.k = Math.sqrt(GXL.r * GXL.r + GXL.u * GXL.u) || 1e-3; GXL.x = GXL.r / GXL.k; GXL.y = -GXL.u / GXL.k;
  }
  // the planet's shadow on a ring: straight away from its star, on the near half when the star is behind the planet
  // and on the far half (mostly hidden) when it's behind you. sp: how far round it reaches
  function gxRingShadow(x, y, rx, ry, rot, lw, sp, front) {
    if (Q === 0) return;
    var a = -(GXL.r * Math.cos(rot) - GXL.u * Math.sin(rot)), b = -GXL.v;
    if ((b > 0) !== front) return;
    var t = Math.atan2(b, a);
    g.strokeStyle = 'rgba(5,6,12,.5)'; g.lineWidth = lw;
    g.beginPath(); g.ellipse(x, y, rx, ry, rot, t - sp, t + sp); g.stroke();
  }
  // saturn's rings, band by band
  var GX_SATR = [[2.25, 0.28], [1.85, 0.22], [1.5, 0.14]];
  function gxSatShadow(o, x, y, r, front) {
    if (Q === 0 || r < 4) return;
    gxLight(SOL.x - o.x, SOL.y - o.y, SOL.z - o.z);
    for (var i = 0; i < 3; i++) gxRingShadow(x, y, r * GX_SATR[i][0], r * GX_SATR[i][0] * 0.32, -0.25, r * GX_SATR[i][1], Math.asin(1 / GX_SATR[i][0]) * 0.85, front);
  }
  function gxRingShade(x, y, pr, rx, ry, rot, lx, ly, lw, clip) {
    var t0 = performance.now();
    gxRingShadeIn(x, y, pr, rx, ry, rot, lx, ly, lw, clip);
    GX.t += performance.now() - t0;
  }
  function gxRingShadeIn(x, y, pr, rx, ry, rot, lx, ly, lw, clip) {
    if (Q === 0 || pr < 5) return;
    // the half of the ring on the far side from the light casts onto the disc, shifted away from the light
    var side = lx * -Math.sin(rot) + ly * Math.cos(rot), a0 = side > 0 ? Math.PI : 0;
    g.save();
    if (clip) { g.beginPath(); g.arc(x, y, pr, 0, Math.PI * 2); g.clip(); }
    g.strokeStyle = 'rgba(4,5,12,.34)'; g.lineWidth = lw;
    g.beginPath(); g.ellipse(x - lx * pr * 0.2, y - ly * pr * 0.2, rx, ry, rot, a0, a0 + Math.PI); g.stroke();
    g.restore();
  }

  // speed streaks: near dust flashing past when you fly fast, in the meteors' white-to-blue
  var GXS = (function () { var r = seeded('streaks'), a = new Float32Array(40 * 3); for (var i = 0; i < a.length; i++) a[i] = r() * 400; return a; })();
  function gxStreakS() {
    if (sprites.gxStreak) return sprites.gxStreak;
    var c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 128; c.height = 4;
    var gr = x.createLinearGradient(0, 0, 128, 0);
    gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(1, 'rgba(160,200,255,0)');
    x.fillStyle = gr; x.fillRect(0, 1, 128, 2);
    return (sprites.gxStreak = c);
  }
  function gxStreaks() {
    if (RM || Q === 0 || eaten || surf || deep || ship.landed || ship.docking) return;
    var t0 = performance.now(), sp = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy + ship.vz * ship.vz), k = ship.hyper ? 1 : clamp((sp - 380) / 900, 0, 1);
    if (k < 0.02) return;
    var n = Q === 2 && !gxSmall() ? 40 : 24, spr = gxStreakS(), len = Math.min(170, 40 + sp * 0.08), ux = ship.vx / sp, uy = ship.vy / sp, uz = ship.vz / sp;
    g.globalCompositeOperation = 'lighter';
    for (var i = 0; i < n; i++) {
      var dx = ((GXS[i * 3] - C.x) % 400 + 400) % 400 - 200, dy = ((GXS[i * 3 + 1] - C.y) % 400 + 400) % 400 - 200, dz = ((GXS[i * 3 + 2] - C.z) % 400 + 400) % 400 - 200;
      var x = C.x + dx, y = C.y + dy, z = C.z + dz;
      if (!proj(x, y, z) || P.z < 8) continue;
      var x1 = P.x, y1 = P.y;
      if (x1 < -50 || y1 < -50 || x1 > W + 50 || y1 > H + 50 || !proj(x - ux * len, y - uy * len, z - uz * len)) continue;
      var ddx = P.x - x1, ddy = P.y - y1, l = Math.sqrt(ddx * ddx + ddy * ddy);
      if (l < 3) continue;
      if (l > 220) { ddx *= 220 / l; ddy *= 220 / l; l = 220; }
      // fading in from the edge of the box it wraps round in
      g.globalAlpha = k * 0.5 * clamp((200 - Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz))) / 60, 0, 1);
      g.setTransform(DPR * ddx / 128, DPR * ddy / 128, -DPR * ddy / l * 0.45, DPR * ddx / l * 0.45, DPR * x1, DPR * y1);
      g.drawImage(spr, 0, -2);
    }
    g.setTransform(DPR, 0, 0, DPR, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    GX.t += performance.now() - t0;
  }
  // lens ghosts' looks: a soft disc with a brighter rim, a plain soft disc, a thin ring
  function gxGhostS(kind, h) {
    var k = kind * 360 + h;
    return GX_GH[k] || (gxMay() ? (GX_GH[k] = gxGhostMake(kind, h)) : null);
  }
  function gxGhostMake(kind, h) {
    var c = 'hsla(' + h + ',70%,75%,';
    if (kind === 0) return sprite('gh0_' + h, [[0, c + '.18)'], [0.7, c + '.28)'], [0.88, c + '.55)'], [1, c + '0)']]);
    if (kind === 1) return sprite('gh1_' + h, [[0, c + '.5)'], [0.6, c + '.25)'], [1, c + '0)']]);
    return sprite('gh2_' + h, [[0, c + '0)'], [0.78, c + '0)'], [0.9, c + '.5)'], [1, c + '0)']]);
  }
  var GX_GHOSTS = [[-0.35, 14, 0.14, 1, 40], [-0.75, 9, 0.2, 0, 160], [-1.2, 36, 0.09, 0, 40], [-1.6, 20, 0.07, 2, 200], [0.42, 11, 0.1, 1, 100]];
  // ---------- (end of looks) ----------

  var sparks = [], lastSpark = 0;
  // ---------- ships: each person picks one (looks only, everyone flies the same). a few come with plans, one grows
  // from what you post. a model is parts in the ship's own space: x right, y up, z forward ----------
  function shipCols(hex) {
    if (hex === 'w') return { white: '#ffffff', pack: '#c9cede', main: '#f4f6fb', shade: '#c9cede', light: '#ffffff', dark: '#2a2d3a', glass: 'rgba(200,225,255,.85)', warm: '#ffe6a8', roof: '#b9bfd0', wood: '#a7acbb', tea: '#8d93a6', hue: 'w' };
    var h = hueOfHex(hex);
    return { white: '#eef1f6', pack: '#b9bec9', main: hex, shade: 'hsl(' + h + ',40%,40%)', light: 'hsl(' + h + ',70%,82%)', dark: '#23263a', glass: 'rgba(170,215,255,.82)', warm: '#ffd27a', roof: '#8a3b3b', wood: '#8a6237', tea: '#6b3f22', hue: h };
  }
  function disc(y, r, c, n, a) { var p = []; n = n || 14; for (var i = 0; i < n; i++) { var an = i / n * 6.283; p.push([Math.cos(an) * r, y, Math.sin(an) * r]); } return { t: 'poly', p: p, c: c, a: a }; }
  function boxP(x0, y0, z0, x1, y1, z1, cs) {
    var V = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
    return [[0, 1, 2, 3, cs[0]], [4, 5, 6, 7, cs[0]], [0, 4, 7, 3, cs[1]], [1, 5, 6, 2, cs[1]], [3, 2, 6, 7, cs[2]], [0, 1, 5, 4, cs[1]]].map(function (f) { return { t: 'poly', p: [V[f[0]], V[f[1]], V[f[2]], V[f[3]]], c: f[4] }; });
  }
  var SHIPS = [
    { id: 'arrow', name: 'arrow', kind: 'classic', words: 'fast simple direct forward', parts: function () { return [
      { t: 'poly', p: [[0, 0, 1.7], [-1.15, -0.25, -0.85], [0, 0.08, -0.5], [1.15, -0.25, -0.85]], c: 'shade' },
      { t: 'poly', p: [[0, 0, 1.7], [0, 0.4, -0.65], [0, 0.08, -0.5]], c: 'main' }]; } },
    { id: 'dart', name: 'dart', kind: 'classic', words: 'speed race sport running quick', parts: function () { return [
      { t: 'poly', p: [[0, 0, 2.3], [-0.6, -0.1, -0.9], [0, 0.05, -0.55], [0.6, -0.1, -0.9]], c: 'shade' },
      { t: 'poly', p: [[0, 0, 2.3], [0, 0.25, -0.2], [0, 0.05, -0.55]], c: 'main' },
      { t: 'poly', p: [[0, 0.05, -0.2], [0, 0.75, -1.0], [0, 0.05, -0.8]], c: 'main' },
      { t: 'poly', p: [[-0.3, 0, 1.0], [-0.8, -0.05, 0.5], [-0.3, 0, 0.6]], c: 'light' }, { t: 'poly', p: [[0.3, 0, 1.0], [0.8, -0.05, 0.5], [0.3, 0, 0.6]], c: 'light' }]; } },
    { id: 'wing', name: 'wide wing', kind: 'classic', words: 'glide calm wide travel', parts: function () { return [
      { t: 'poly', p: [[0, 0.05, 0.9], [-2.0, -0.1, -0.55], [-1.6, -0.05, -0.75], [0, 0, -0.25], [1.6, -0.05, -0.75], [2.0, -0.1, -0.55]], c: 'shade' },
      { t: 'poly', p: [[0, 0.07, 0.85], [-1.2, -0.02, -0.2], [0, 0.05, -0.1], [1.2, -0.02, -0.2]], c: 'main' },
      { t: 'poly', p: [[0, 0.22, 0.55], [-0.35, 0.08, 0.0], [0.35, 0.08, 0.0]], c: 'glass' }]; } },
    { id: 'saucer', name: 'saucer', kind: 'classic', words: 'space science alien stars telescopes', parts: function (tm) {
      var out = [disc(-0.08, 1.3, 'shade', 16), disc(0.02, 1.15, 'main', 16), { t: 'ball', o: [0, 0.22, 0], r: 0.5, c: 'glass' }];
      for (var i = 0; i < 6; i++) { var an = i / 6 * 6.283 + tm * 0.8; out.push({ t: 'glow', o: [Math.cos(an) * 1.22, -0.03, Math.sin(an) * 1.22], r: 0.35 * (0.6 + 0.4 * Math.sin(tm * 3 + i)) }); }
      return out; } },
    { id: 'jelly', name: 'jellyfish', kind: 'living', words: 'sea ocean drift slow dream water', parts: function (tm) {
      var pu = Math.sin(tm * 2), out = [disc(0, 1.0 + 0.08 * pu, 'main', 14, 0.85), disc(0.35, 0.92 + 0.05 * pu, 'main', 14, 0.85), disc(0.65, 0.72, 'light', 14, 0.85), disc(0.85, 0.42, 'light', 12, 0.9), { t: 'glow', o: [0, 0.4, 0], r: 0.9 }];
      for (var k = 0; k < 6; k++) { var a = k / 6 * 6.283, x = Math.cos(a) * 0.75, z = Math.sin(a) * 0.75, ln = [[x, 0, z]]; for (var i = 1; i < 5; i++) ln.push([x * (1 - i * 0.08) + Math.sin(tm * 3 + k + i) * 0.15, -0.12 * i, z - 0.5 * i]); out.push({ t: 'line', p: ln, c: 'light', w: 0.08 }); }
      return out; } },
    { id: 'manta', name: 'manta ray', kind: 'living', words: 'glide sea calm deep graceful', parts: function (tm) {
      var f = Math.sin(tm * 2.2) * 0.35;
      return [
        { t: 'poly', p: [[0, 0.05, 1.0], [-0.5, 0.05, 0.6], [-1.9, f, -0.1], [-0.6, 0, -0.6], [0, 0, -0.8], [0.6, 0, -0.6], [1.9, f, -0.1], [0.5, 0.05, 0.6]], c: 'main' },
        { t: 'poly', p: [[0, 0.08, 0.8], [-0.35, 0.07, 0.2], [0, 0.07, -0.5], [0.35, 0.07, 0.2]], c: 'light' },
        { t: 'poly', p: [[-0.2, 0.05, 1.0], [-0.35, 0.02, 1.35], [-0.42, 0.04, 0.85]], c: 'shade' }, { t: 'poly', p: [[0.2, 0.05, 1.0], [0.35, 0.02, 1.35], [0.42, 0.04, 0.85]], c: 'shade' },
        { t: 'line', p: [[0, 0, -0.8], [Math.sin(tm) * 0.2, 0, -1.6], [Math.sin(tm + 1) * 0.3, 0, -2.4]], c: 'shade', w: 0.06 }]; } },
    { id: 'firefly', name: 'firefly', kind: 'living', plan: 'club', words: 'night light warm summer garden', parts: function (tm) {
      var fl = Math.sin(tm * 14) * 0.25, bl = Math.pow(0.5 + 0.5 * Math.sin(tm * 1.6), 3);
      return [
        { t: 'ball', o: [0, -0.05, -0.35], r: 0.42, c: 'main' }, { t: 'glow', o: [0, -0.05, -0.4], r: 0.6 + 1.6 * bl },
        { t: 'ball', o: [0, 0, 0.25], r: 0.33, c: 'dark' }, { t: 'ball', o: [0, 0.05, 0.72], r: 0.22, c: 'dark' },
        { t: 'poly', p: [[-0.1, 0.25, 0.45], [-1.1, 0.35 + fl, 0.15], [-1.0, 0.3 + fl, -0.4], [-0.15, 0.25, 0.0]], c: 'glass', a: 0.5 },
        { t: 'poly', p: [[0.1, 0.25, 0.45], [1.1, 0.35 + fl, 0.15], [1.0, 0.3 + fl, -0.4], [0.15, 0.25, 0.0]], c: 'glass', a: 0.5 }]; } },
    { id: 'paper', name: 'paper plane', kind: 'cosy', words: 'writing letters poetry paper school', parts: function () { return [
      { t: 'poly', p: [[0, 0, 1.6], [0, 0, -0.9], [0, -0.35, -0.9], [0, -0.2, 0.6]], c: 'shade' },
      { t: 'poly', p: [[0, 0, 1.6], [-1.0, 0.12, -0.9], [0, 0, -0.9]], c: 'light' },
      { t: 'poly', p: [[0, 0, 1.6], [1.0, 0.12, -0.9], [0, 0, -0.9]], c: 'light' },
      { t: 'line', p: [[0, 0.01, 1.6], [0, 0.01, -0.9]], c: 'main', w: 0.05 }]; } },
    { id: 'house', name: 'tiny house', kind: 'cosy', words: 'home cosy garden family food baking', parts: function (tm) {
      var out = boxP(-0.7, -0.6, -0.7, 0.7, 0.25, 0.7, ['main', 'shade', 'main']);
      out.push({ t: 'poly', p: [[-0.85, 0.25, -0.85], [0, 0.9, -0.85], [0, 0.9, 0.85], [-0.85, 0.25, 0.85]], c: 'roof' }, { t: 'poly', p: [[0.85, 0.25, -0.85], [0, 0.9, -0.85], [0, 0.9, 0.85], [0.85, 0.25, 0.85]], c: 'roof' });
      out.push({ t: 'poly', p: [[-0.7, 0.25, 0.71], [0, 0.85, 0.71], [0.7, 0.25, 0.71]], c: 'main' }, { t: 'poly', p: [[-0.7, 0.25, -0.71], [0, 0.85, -0.71], [0.7, 0.25, -0.71]], c: 'main' });
      out.push({ t: 'poly', p: [[-0.3, -0.25, 0.72], [0.3, -0.25, 0.72], [0.3, 0.1, 0.72], [-0.3, 0.1, 0.72]], c: 'warm' });
      out = out.concat(boxP(0.3, 0.5, -0.5, 0.5, 1.05, -0.3, ['shade', 'shade', 'dark']));
      for (var i = 0; i < 3; i++) { var u = (tm * 0.5 + i / 3) % 1; out.push({ t: 'glow', o: [0.4 + u * 0.3, 1.1 + u * 1.2, -0.4 - u * 0.6], r: 0.25 + u * 0.5, hue: 'w', a: 0.3 * (1 - u) }); }
      return out; } },
    { id: 'balloon', name: 'hot-air balloon', kind: 'cosy', words: 'travel slow view sky trips', parts: function (tm) {
      var out = [{ t: 'ball', o: [0, 0.95, 0], r: 1.0, c: 'main' }, { t: 'ball', o: [0, 0.95, 0.2], r: 0.55, c: 'light', a: 0.35 }];
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (q) { out.push({ t: 'line', p: [[q[0] * 0.55, 0.25, q[1] * 0.55], [q[0] * 0.25, -0.5, q[1] * 0.25]], c: 'dark', w: 0.03 }); });
      out = out.concat(boxP(-0.28, -0.85, -0.28, 0.28, -0.5, 0.28, ['wood', 'wood', 'dark']));
      out.push({ t: 'glow', o: [0, -0.3, 0], r: 0.4 + 0.2 * Math.sin(tm * 9), hue: 30 });
      return out; } },
    { id: 'teacup', name: 'teacup', kind: 'cosy', plan: 'club', words: 'tea coffee cosy calm morning', parts: function (tm) {
      var out = [disc(-0.55, 1.15, 'light', 16), disc(-0.5, 1.0, 'light', 16)];
      for (var i = 0; i < 6; i++) out.push(disc(-0.45 + i * 0.16, 0.55 + i * 0.06, 'main', 16));
      out.push(disc(0.36, 0.8, 'tea', 16));
      out.push({ t: 'line', p: [[0.8, 0.2, 0], [1.18, 0.12, 0], [1.18, -0.15, 0], [0.7, -0.28, 0]], c: 'main', w: 0.12 });
      for (var k = 0; k < 3; k++) { var u = (tm * 0.4 + k / 3) % 1; out.push({ t: 'glow', o: [Math.sin(tm + k * 2) * 0.25, 0.5 + u * 1.4, 0], r: 0.25 + u * 0.4, hue: 'w', a: 0.25 * (1 - u) }); }
      return out; } },
    { id: 'grown', name: 'grown from your posts', kind: 'meaning', plan: 'blue', words: '' }
  ];
  var MY_COLOUR = '#5cc0ff';
  var VEHICLES = {
    plane: { parts: function () { var out = [
      { t: 'ball', o: [0, 0, 0.2], r: 0.32, c: 'light' }, { t: 'ball', o: [0, 0, -0.5], r: 0.26, c: 'light' }, { t: 'ball', o: [0, 0.02, 0.85], r: 0.24, c: 'light' },
      { t: 'poly', p: [[0, 0, 0.35], [-1.7, -0.02, -0.15], [-1.6, -0.02, -0.4], [0, 0, -0.15], [1.6, -0.02, -0.4], [1.7, -0.02, -0.15]], c: 'main' },
      { t: 'poly', p: [[0, 0.05, -0.75], [-0.6, 0.05, -1.05], [0.6, 0.05, -1.05]], c: 'main' }, { t: 'poly', p: [[0, 0.1, -0.7], [0, 0.65, -1.05], [0, 0.1, -1.0]], c: 'shade' },
      { t: 'ball', o: [0, 0.12, 0.75], r: 0.12, c: 'glass' }]; return out; } },
    heli: { parts: function (tm) { var a = tm * 22, out = [
      { t: 'ball', o: [0, 0, 0.15], r: 0.5, c: 'main' }, { t: 'ball', o: [0, 0.08, 0.45], r: 0.3, c: 'glass' },
      { t: 'line', p: [[0, 0.05, -0.3], [0, 0.15, -1.5]], c: 'shade', w: 0.12 }, { t: 'poly', p: [[0, 0.15, -1.4], [0, 0.5, -1.6], [0, 0.1, -1.6]], c: 'main' },
      { t: 'line', p: [[-0.35, -0.5, 0.4], [-0.35, -0.5, -0.3]], c: 'dark', w: 0.05 }, { t: 'line', p: [[0.35, -0.5, 0.4], [0.35, -0.5, -0.3]], c: 'dark', w: 0.05 },
      { t: 'line', p: [[Math.cos(a) * 1.3, 0.55, Math.sin(a) * 1.3], [-Math.cos(a) * 1.3, 0.55, -Math.sin(a) * 1.3]], c: 'dark', w: 0.06 },
      { t: 'line', p: [[Math.cos(a + 1.57) * 1.3, 0.55, Math.sin(a + 1.57) * 1.3], [-Math.cos(a + 1.57) * 1.3, 0.55, -Math.sin(a + 1.57) * 1.3]], c: 'dark', w: 0.06 }]; return out; } },
    walker: { parts: function (tm) { var st = Math.sin(tm * 6) * 0.25; return [
      { t: 'ball', o: [0, -0.2, 0], r: 0.42, c: 'white' }, { t: 'ball', o: [0, -0.15, -0.35], r: 0.3, c: 'pack' },
      { t: 'ball', o: [0, 0.42, 0], r: 0.33, c: 'white' }, { t: 'ball', o: [0, 0.43, 0.16], r: 0.22, c: 'glass' },
      { t: 'line', p: [[-0.2, -0.55, 0], [-0.22, -1.05, st]], c: 'white', w: 0.2 }, { t: 'line', p: [[0.2, -0.55, 0], [0.22, -1.05, -st]], c: 'white', w: 0.2 },
      { t: 'line', p: [[-0.42, -0.05, 0], [-0.55, -0.5, -st]], c: 'white', w: 0.16 }, { t: 'line', p: [[0.42, -0.05, 0], [0.55, -0.5, st]], c: 'white', w: 0.16 },
      { t: 'poly', p: [[-0.12, -0.15, 0.4], [0.12, -0.15, 0.4], [0.12, 0.05, 0.4], [-0.12, 0.05, 0.4]], c: 'main' }]; } }
  };
  // on a planet of ours you're always your ship, and never lower than this over the land: the landmarks stay under you
  var PL_FLOOR = 6;
  function formAt(alt, P) { return P.sol ? 'ship' : null; }
  // how low you can go here: just over the trees and towns, and over a landmark, just over its top
  function floorAt(P, up) {
    var fl = plGround(P, up) + PL_FLOOR, ms = P.m3 || [];
    for (var i = 0; i < ms.length; i++) {
      var m = ms[i], c = vdot(up, m.d);
      if (c < 0.99) continue;
      if (Math.acos(Math.min(1, c)) * PL_R < m.S * 6) fl = Math.max(fl, vlen(m.top) + 3);
    }
    return fl;
  }
  var SHIP_BY = {}; SHIPS.forEach(function (s) { SHIP_BY[s.id] = s; });
  var PLAN_RANK = { free: 0, club: 1, blue: 2 };
  function shipAllowed(s) { return !s.plan || PLAN_RANK[state.plan || 'free'] >= PLAN_RANK[s.plan]; }
  // the one that grows from what you post: the shape closest in meaning to all you've written
  function grownShip() {
    var txt = [];
    bodies.forEach(function (b) { if (b.d && b.d.own) b.posts.forEach(function (po) { if (po.text) txt.push(po.text); }); });
    if (!txt.length) return 'arrow';
    meaningsReady();
    var v = meaningOf(txt.join(' ')), best = 'arrow', bs = -2;
    SHIPS.forEach(function (s) { if (!s.words) return; var k = cosV(v, meaningOf(s.words)); if (k > bs) { bs = k; best = s.id; } });
    return best;
  }
  function myShip() {
    var s = SHIP_BY[state.shipKind] || SHIP_BY.arrow;
    if (!shipAllowed(s)) s = SHIP_BY.arrow;
    return s.id === 'grown' ? SHIP_BY[grownShip()] : s;
  }
  // everyone else's: picked in their accounts (made up here, by name), never the plan ones unless they'd have them
  var FREE_SHIPS = SHIPS.filter(function (s) { return !s.plan; });
  function shipOf(n) { return FREE_SHIPS[hash('ship ' + n) % FREE_SHIPS.length]; }
  // draws a model with map(x, y, z) -> {x, y, d} (screen, depth): far parts first
  function drawModel(gx, model, map, cols, tm, alpha) {
    var parts = model.parts(tm), list = [], o0 = map(0, 0, 0), o1 = map(1, 0, 0);
    if (!o0 || !o1) return;
    var unit = Math.max(0.3, Math.sqrt((o1.x - o0.x) * (o1.x - o0.x) + (o1.y - o0.y) * (o1.y - o0.y)));
    for (var i = 0; i < parts.length; i++) {
      var pt0 = parts[i], pts = pt0.p ? pt0.p.map(function (q) { return map(q[0], q[1], q[2]); }) : [map(pt0.o[0], pt0.o[1], pt0.o[2])];
      if (pts.some(function (q) { return !q; })) continue;
      var d = 0; pts.forEach(function (q) { d += q.d; }); list.push({ s: pt0, pts: pts, d: d / pts.length });
    }
    list.sort(function (a, b) { return b.d - a.d; });
    gx.lineJoin = 'round'; gx.lineCap = 'round';
    list.forEach(function (it) {
      var s = it.s, pts = it.pts, c = cols[s.c] || cols.main;
      gx.globalAlpha = (alpha == null ? 1 : alpha) * (s.a == null ? 1 : s.a);
      if (s.t === 'poly') {
        gx.fillStyle = c; gx.beginPath(); gx.moveTo(pts[0].x, pts[0].y); for (var j = 1; j < pts.length; j++) gx.lineTo(pts[j].x, pts[j].y); gx.closePath(); gx.fill();
        if (unit > 6) { gx.strokeStyle = 'rgba(7,8,13,.35)'; gx.lineWidth = 0.8; gx.stroke(); }
      } else if (s.t === 'line') {
        gx.strokeStyle = c; gx.lineWidth = Math.max(0.7, s.w * unit); gx.beginPath(); gx.moveTo(pts[0].x, pts[0].y); for (var k = 1; k < pts.length; k++) gx.lineTo(pts[k].x, pts[k].y); gx.stroke();
      } else if (s.t === 'ball') {
        var rr = Math.max(0.6, s.r * unit), q = pts[0], gr = gx.createRadialGradient(q.x - rr * 0.35, q.y - rr * 0.35, rr * 0.1, q.x, q.y, rr);
        gr.addColorStop(0, cols.light); gr.addColorStop(0.45, c); gr.addColorStop(1, s.c === 'glass' ? 'rgba(90,130,190,.7)' : cols.shade);
        gx.fillStyle = gr; gx.beginPath(); gx.arc(q.x, q.y, rr, 0, 6.283); gx.fill();
      } else if (s.t === 'glow') {
        var gr2 = Math.max(1, s.r * unit), q2 = pts[0];
        gx.globalCompositeOperation = 'lighter'; gx.drawImage(glowS(s.hue != null ? s.hue : cols.hue), q2.x - gr2, q2.y - gr2, gr2 * 2, gr2 * 2); gx.globalCompositeOperation = 'source-over';
      }
    });
    gx.globalAlpha = 1;
  }
  // small, far away: drawn flat on the screen, pointing the way it's going (ang), size in pixels per unit
  function drawTiny(model, x, y, ang, size, cols, tm, alpha) {
    var ca = Math.cos(ang), sa = Math.sin(ang);
    drawModel(g, model, function (lx, ly, lz) { return { x: x + ca * lz * size - sa * lx * size, y: y + sa * lz * size + ca * lx * size - ly * size * 0.6, d: -ly }; }, cols, tm, alpha);
  }
  function drawShip() {
    var f = { x: C.fx, y: C.fy, z: C.fz }, r = { x: C.rx, y: C.ry, z: C.rz }, u = { x: C.ux, y: C.uy, z: C.uz };
    // the nose turns toward where you're really going (the way the path ahead bends), smoothly
    var vx = ship.vx, vy = ship.vy, vz = ship.vz, vs = Math.sqrt(vx * vx + vy * vy + vz * vz);
    if (!ship.landed && !ship.docking && !ship.trip && vs > 8 && ship.spd >= 0) {
      var want = ship.aim || { x: vx / vs, y: vy / vs, z: vz / vs };
      // pushed straight sideways (a or d from still): the nose turns part of the way, not all
      if (want.x * f.x + want.y * f.y + want.z * f.z <= 0.2 && ship.side) want = norm({ x: f.x + want.x * 0.7, y: f.y + want.y * 0.7, z: f.z + want.z * 0.7 });
      if (want.x * f.x + want.y * f.y + want.z * f.z > 0.2) {
        var nd = ship.nose || f, k = 0.08;
        nd = norm({ x: nd.x + (want.x - nd.x) * k, y: nd.y + (want.y - nd.y) * k, z: nd.z + (want.z - nd.z) * k });
        ship.nose = nd; f = nd;
        r = norm(cross(u, f)); r = { x: -r.x, y: -r.y, z: -r.z };
        if (r.x * C.rx + r.y * C.ry + r.z * C.rz < 0) r = { x: -r.x, y: -r.y, z: -r.z };
        u = cross(f, r); u = { x: -u.x, y: -u.y, z: -u.z };
        if (u.x * C.ux + u.y * C.uy + u.z * C.uz < 0) u = { x: -u.x, y: -u.y, z: -u.z };
      } else ship.nose = null;
    } else ship.nose = null;
    var bk = ship.bank + (ship.roll || 0), cb = Math.cos(bk), sb = Math.sin(bk), S = deep ? deep.back / ship.back : 1, tk = deep ? deep.tide : 1, tn = deep ? deep.n : null;
    function pt(lx, ly, lz) {
      var x = lx * cb - ly * sb, y = lx * sb + ly * cb;
      ptD = 0;
      var qx = (r.x * x + u.x * y + f.x * lz) * S, qy = (r.y * x + u.y * y + f.y * lz) * S, qz = (r.z * x + u.z * y + f.z * lz) * S;
      // pulled harder at the end nearer the hole: longer toward it, thinner across
      if (tk > 1.001) { var al = qx * tn.x + qy * tn.y + qz * tn.z, th = 1 / Math.sqrt(tk); qx = tn.x * al * tk + (qx - tn.x * al) * th; qy = tn.y * al * tk + (qy - tn.y * al) * th; qz = tn.z * al * tk + (qz - tn.z * al) * th; }
      if (!proj(ship.x + qx, ship.y + qy, ship.z + qz)) return null;
      return { x: P.x, y: P.y, d: P.z };
    }
    var ptD = 0;
    var nose = pt(0, 0, 1.7), lw = pt(-1.15, -0.25, -0.85), rw = pt(1.15, -0.25, -0.85), tail = pt(0, 0.08, -0.5), top = pt(0, 0.4, -0.65);
    if (!nose || !lw || !rw || !tail || !top) return;
    g.globalCompositeOperation = 'lighter';
    var now = performance.now() / 1000;
    if (ship.thrust > 0 && !ship.landed && Q > 0 && now - lastSpark > 0.03) {
      lastSpark = now;
      sparks.push({ x: ship.x + (-f.x * 1.1 + (Math.random() - 0.5) * 0.3) * S, y: ship.y + (-f.y * 1.1 + (Math.random() - 0.5) * 0.3) * S, z: ship.z - f.z * 1.1 * S, t: now });
      if (sparks.length > 40) sparks.shift();
    }
    for (var si = 0; si < sparks.length; si++) {
      var sp = sparks[si], age = (now - sp.t) / 0.9;
      if (age >= 1 || !proj(sp.x, sp.y, sp.z)) continue;
      var srr = Math.max(1, (1 - age) * 0.7 * P.s);
      g.globalAlpha = 0.5 * (1 - age); g.drawImage(glowS(215), P.x - srr, P.y - srr, srr * 2, srr * 2);
    }
    g.globalAlpha = 1;
    if (ship.thrust > 0) {
      var fl = pt(0, 0.05, -0.9);
      if (fl) {
        var fr = (ship.thrust > 1 ? 1.5 : 0.95) * (0.85 + Math.random() * 0.3) * F / ship.back;
        g.globalAlpha = 0.35; g.drawImage(glowS(215), fl.x - fr * 2.4, fl.y - fr * 2.4, fr * 4.8, fr * 4.8); g.globalAlpha = 1;
        g.drawImage(flameS, fl.x - fr, fl.y - fr, fr * 2, fr * 2);
      }
    } else if (ship.thrust < 0) {
      // boosting backward: two small jets at the front
      [pt(-0.45, 0, 1.3), pt(0.45, 0, 1.3)].forEach(function (j) {
        if (!j) return;
        var jr = 0.5 * (0.85 + Math.random() * 0.3) * F / ship.back;
        g.drawImage(flameS, j.x - jr, j.y - jr, jr * 2, jr * 2);
      });
    }
    g.globalCompositeOperation = 'source-over';
    drawModel(g, myShip(), pt, shipCols(state.colour || MY_COLOUR), performance.now() / 1000);
    // pulled apart, it heats up: a glow along it, redder the further it's stretched
    if (tk > 1.5) {
      var hk = clamp((tk - 1.5) / 4, 0, 1), pts = [nose, lw, rw, tail, top];
      g.globalCompositeOperation = 'lighter';
      for (var hi = 0; hi < pts.length; hi++) {
        for (var hj = hi + 1; hj < pts.length; hj++) {
          var mx = (pts[hi].x + pts[hj].x) / 2, my = (pts[hi].y + pts[hj].y) / 2, gs = 6 + 10 * hk;
          g.globalAlpha = 0.18 * hk; g.drawImage(glowS(Math.round(30 - 25 * hk)), mx - gs, my - gs, gs * 2, gs * 2);
        }
      }
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    }
  }

  var shown = [];
  // the people in a live channel circle its planet, a light each: you can count them as you fly by
  function drawTalkers(b) {
    var c = b.chan;
    if (!c || !c.open || b.sr < 1.5) return;
    var folk = b.folk || c.people, n = folk.length, G = galaxies[b.fam], ax = G.e1, az = G.e2, up = G.n, fog = Math.exp(-b.sz / 4000);
    g.globalCompositeOperation = 'lighter';
    for (var i = 0; i < n; i++) {
      var a = (RM ? 0 : T * 0.6) + i * 6.283 / n, tilt = 0.35 * Math.sin(i * 2.1), r = b.dR * (1.7 + 0.15 * (i % 2));
      var x = b.x + (ax.x * Math.cos(a) + az.x * Math.sin(a)) * r + up.x * r * tilt, y = b.y + (ax.y * Math.cos(a) + az.y * Math.sin(a)) * r + up.y * r * tilt, z = b.z + (ax.z * Math.cos(a) + az.z * Math.sin(a)) * r + up.z * r * tilt;
      if (!proj(x, y, z)) continue;
      var pc = personColour(folk[i]), s = clamp(1.4 * P.s, 1.5, 6) * (pc.helper ? 1.3 : 1);
      if (!pc.helper) {
        var rs = seeded('round ' + folk[i] + b.path), ax2 = norm({ x: rs() - 0.5, y: rs() - 0.5, z: rs() - 0.5 }), e1 = norm(cross(ax2, { x: 0.2, y: 1, z: 0.3 })), e2 = cross(ax2, e1);
        var an = (RM ? 0 : T * (0.08 + rs() * 0.1) * (rs() < 0.5 ? -1 : 1)) + rs() * 6.283, rr = b.dR * (1.6 + rs() * 0.9), an2 = an + 0.05;
        var ox = b.x + (e1.x * Math.cos(an) + e2.x * Math.sin(an)) * rr, oy = b.y + (e1.y * Math.cos(an) + e2.y * Math.sin(an)) * rr, oz = b.z + (e1.z * Math.cos(an) + e2.z * Math.sin(an)) * rr;
        if (!proj(b.x + (e1.x * Math.cos(an2) + e2.x * Math.sin(an2)) * rr, b.y + (e1.y * Math.cos(an2) + e2.y * Math.sin(an2)) * rr, b.z + (e1.z * Math.cos(an2) + e2.z * Math.sin(an2)) * rr)) continue;
        var nx = P.x, ny = P.y;
        if (!proj(ox, oy, oz)) continue;
        g.globalCompositeOperation = 'source-over';
        var sz = clamp(P.s * 4, 0.8, 9);
        if (sz < 1.5) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = fog; g.drawImage(glowS(pc.hue), P.x - 3, P.y - 3, 6, 6); }
        else drawTiny(shipOf(folk[i]), P.x, P.y, Math.atan2(ny - P.y, nx - P.x), sz, shipCols(hslHex(pc.hue, 0.7, 0.64)), T + i, fog);
        g.globalCompositeOperation = 'lighter';
        continue;
      }
      g.globalAlpha = fog; g.drawImage(glowS(pc.hue), P.x - s * 3, P.y - s * 3, s * 6, s * 6);
      g.fillStyle = '#fff'; g.fillRect(P.x - 0.8, P.y - 0.8, 1.6, 1.6);
    }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }
  // ---------- our solar system: the sun and its eight planets, in your cluster. nobody owns them and nobody posts
  // there: they belong to humanity. a gold mark and an arrow at the screen's edge always show the way ----------
  var SOL = null, solHits = [];
  var SOL_PLANETS = [
    { n: 'Mercury', r: 6, a: 200, yr: 0.24, look: 'rock', c: ['#b9b3ad', '#7d7772'], fact: 'the smallest, closest to the sun. a year there is 88 days' },
    { n: 'Venus', r: 9.5, a: 290, yr: 0.62, look: 'veil', c: ['#f1dca6', '#c9a56a'], fact: 'the hottest, under thick clouds. it turns backwards, slower than it goes round' },
    { n: 'Earth', r: 10, a: 390, yr: 1, look: 'earth', c: ['#2f6fd0', '#2a9d5c'], fact: 'home. everyone reading this lives here', moon: true },
    { n: 'Mars', r: 7.5, a: 490, yr: 1.88, look: 'mars', c: ['#d0683f', '#8f3b22'], fact: 'red with rust, with the tallest volcano we know of' },
    { n: 'Jupiter', r: 30, a: 760, yr: 11.9, look: 'bands', c: ['#e0c39a', '#b07a52', '#f3e3c8'], fact: 'the biggest: more than 1,300 earths would fit inside. its great red spot is a storm' },
    { n: 'Saturn', r: 25, a: 1000, yr: 29.5, look: 'saturn', c: ['#ead7a4', '#c4a66b', '#f5ead0'], fact: 'its rings are ice and rock, wide but thinner than a house is tall' },
    { n: 'Uranus', r: 16, a: 1220, yr: 84, look: 'plain', c: ['#a6e3ea', '#6fbcc8'], fact: 'it rolls round the sun on its side' },
    { n: 'Neptune', r: 15.5, a: 1420, yr: 165, look: 'neptune', c: ['#4f74e6', '#2c45a8'], fact: 'the farthest, with the fastest winds we know of' }
  ];
  var SOL_YEAR = 320;
  function solSetup() {
    if (SOL || !famList.length) return SOL;
    // somewhere open in your cluster: the spot on a ring round its middle furthest from every galaxy
    // right in front of where the universe always began: you start looking at it, the galaxies all round
    var st0 = START || spawnSpot(), fw0 = forward(st0.yaw, st0.pitch), rt0 = { x: Math.cos(st0.yaw), y: 0, z: -Math.sin(st0.yaw) };
    // ours alone: none of the directories in it. the closest spot ahead where no galaxy reaches within its orbits
    var ext = {}, NEED = 1850, best = null, bestAny = null, bestC = -Infinity;
    bodies.forEach(function (b) { var G = galaxies[b.fam]; if (!G) return; var d = dist(b, G) + (b.R || 0) + 150; if (!ext[b.fam] || d > ext[b.fam]) ext[b.fam] = d; });
    var clearOf = function (c) { var m = Infinity; famList.forEach(function (f) { var G = galaxies[f]; if (G) m = Math.min(m, dist(c, G) - Math.max(G.r, ext[f] || G.r)); }); return m; };
    for (var dd = 2300; dd <= 14000 && !best; dd += 500) for (var a = 0; a < 17; a++) {
      var yw = st0.yaw + (a % 2 ? 1 : -1) * Math.ceil(a / 2) * 0.11, fw1 = forward(yw, st0.pitch * 0.5), c = { x: st0.x + fw1.x * dd, y: st0.y + fw1.y * dd - 120, z: st0.z + fw1.z * dd }, cl = clearOf(c);
      if (cl > bestC) { bestC = cl; bestAny = c; }
      if (cl >= NEED) { best = c; break; }
    }
    best = best || bestAny;
    var n = norm({ x: 0.15, y: 1, z: 0.25 }), e1 = norm(cross(n, { x: 1, y: 0, z: 0 })), e2 = cross(n, e1);
    SOL = { x: best.x, y: best.y, z: best.z, R: 60, sol: true, point: true, sun: true, name: 'the Sun', fact: 'our star. everything here goes round it', n: n, e1: e1, e2: e2 };
    SOL.planets = SOL_PLANETS.map(function (q, i) { var o = { x: 0, y: 0, z: 0, R: q.r, sol: true, point: true, q: q, name: q.n, fact: q.fact, ph: (hash('sol ' + q.n) % 628) / 100 }; return o; });
    SOL.moon = { x: 0, y: 0, z: 0, R: 3, sol: true, point: true, name: 'the Moon', fact: 'earth\'s moon. twelve people have walked on it', q: { n: 'Moon', r: 3, look: 'rock', c: ['#d8d6d2', '#8f8c88'] } };
    return SOL;
  }
  function solMove() {
    if (!SOL) return;
    SOL.planets.forEach(function (o) {
      var an = o.ph + T * 6.283 / (SOL_YEAR * o.q.yr), c = Math.cos(an) * o.q.a, s = Math.sin(an) * o.q.a;
      o.x = SOL.x + SOL.e1.x * c + SOL.e2.x * s; o.y = SOL.y + SOL.e1.y * c + SOL.e2.y * s; o.z = SOL.z + SOL.e1.z * c + SOL.e2.z * s;
      if (o.q.moon) { var m = SOL.moon, ma = T * 6.283 / 24, mr = 26; m.x = o.x + (SOL.e1.x * Math.cos(ma) + SOL.e2.x * Math.sin(ma)) * mr + SOL.n.x * 3; m.y = o.y + (SOL.e1.y * Math.cos(ma) + SOL.e2.y * Math.sin(ma)) * mr + SOL.n.y * 3; m.z = o.z + (SOL.e1.z * Math.cos(ma) + SOL.e2.z * Math.sin(ma)) * mr + SOL.n.z * 3; }
    });
  }
  // a planet, drawn as itself: lit from the sun's side
  function drawSolPlanet(o, x, y, r, sx, sy) {
    var q = o.q, c = q.c, lx = sx - x, ly = sy - y, ll = Math.sqrt(lx * lx + ly * ly) || 1; lx /= ll; ly /= ll;
    if (r < 2.2) { g.fillStyle = c[0]; g.beginPath(); g.arc(x, y, Math.max(1.2, r), 0, 6.283); g.fill(); return; }
    if (q.look === 'saturn') { solRing(x, y, r, c, true); gxSatShadow(o, x, y, r, false); }
    g.save(); g.beginPath(); g.arc(x, y, r, 0, 6.283); g.clip();
    g.fillStyle = c[0]; g.fillRect(x - r, y - r, r * 2, r * 2);
    var rs = seeded('look ' + q.n);
    if (q.look === 'bands' || q.look === 'saturn') {
      for (var i = 0; i < 9; i++) { g.fillStyle = i % 2 ? c[1] : c[2]; g.globalAlpha = 0.55; var by = y - r + (i + rs() * 0.4) * r * 0.23; g.fillRect(x - r, by, r * 2, r * (0.07 + rs() * 0.08)); }
      if (q.look === 'bands') { g.globalAlpha = 0.85; g.fillStyle = '#c0573a'; g.beginPath(); g.ellipse(x + r * 0.3, y + r * 0.25, r * 0.2, r * 0.11, 0, 0, 6.283); g.fill(); }
      if (q.look === 'saturn') { gxLight(SOL.x - o.x, SOL.y - o.y, SOL.z - o.z); g.globalAlpha = GXL.k; gxRingShade(x, y, r, r * 1.85, r * 0.59, -0.25, GXL.x, GXL.y, r * 0.45, false); } // looks: the ring's shade
    } else if (q.look === 'earth') {
      g.fillStyle = c[1]; for (var k = 0; k < 6; k++) { g.globalAlpha = 0.9; g.beginPath(); g.ellipse(x + (rs() - 0.5) * r * 1.5, y + (rs() - 0.5) * r * 1.4, r * (0.18 + rs() * 0.3), r * (0.12 + rs() * 0.2), rs() * 3, 0, 6.283); g.fill(); }
      g.fillStyle = '#f4f7ff'; for (var k2 = 0; k2 < 5; k2++) { g.globalAlpha = 0.55; g.beginPath(); g.ellipse(x + (rs() - 0.5) * r * 1.6, y + (rs() - 0.5) * r * 1.6, r * (0.3 + rs() * 0.3), r * 0.06, rs() * 0.6, 0, 6.283); g.fill(); }
      g.globalAlpha = 0.9; g.beginPath(); g.ellipse(x, y - r * 0.92, r * 0.5, r * 0.14, 0, 0, 6.283); g.fill();
    } else if (q.look === 'mars') {
      g.fillStyle = c[1]; for (var m = 0; m < 5; m++) { g.globalAlpha = 0.5; g.beginPath(); g.ellipse(x + (rs() - 0.5) * r * 1.4, y + (rs() - 0.5) * r * 1.2, r * (0.15 + rs() * 0.25), r * 0.1, rs() * 3, 0, 6.283); g.fill(); }
      g.globalAlpha = 0.9; g.fillStyle = '#f6f1ea'; g.beginPath(); g.ellipse(x, y - r * 0.9, r * 0.35, r * 0.12, 0, 0, 6.283); g.fill();
    } else if (q.look === 'rock') {
      g.fillStyle = c[1]; for (var cr2 = 0; cr2 < 7; cr2++) { g.globalAlpha = 0.5; g.beginPath(); g.arc(x + (rs() - 0.5) * r * 1.5, y + (rs() - 0.5) * r * 1.5, r * (0.06 + rs() * 0.12), 0, 6.283); g.fill(); }
    } else if (q.look === 'veil') {
      g.strokeStyle = c[1]; g.lineWidth = r * 0.12; for (var v = 0; v < 4; v++) { g.globalAlpha = 0.35; g.beginPath(); g.ellipse(x, y + (v - 1.5) * r * 0.4, r * 1.1, r * 0.25, 0.2, 0, 3.14); g.stroke(); }
    } else if (q.look === 'neptune') {
      g.globalAlpha = 0.7; g.fillStyle = c[1]; g.beginPath(); g.ellipse(x - r * 0.25, y + r * 0.2, r * 0.22, r * 0.12, 0, 0, 6.283); g.fill();
    }
    // the night side
    g.globalAlpha = 1;
    var sh = g.createRadialGradient(x + lx * r * 0.55, y + ly * r * 0.55, r * 0.2, x + lx * r * 0.3, y + ly * r * 0.3, r * 1.5);
    sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(0.55, 'rgba(0,0,0,.15)'); sh.addColorStop(1, 'rgba(3,4,10,.88)');
    g.fillStyle = sh; g.fillRect(x - r, y - r, r * 2, r * 2);
    g.restore();
    if (q.look === 'earth') { g.strokeStyle = 'rgba(120,180,255,.45)'; g.lineWidth = Math.max(1, r * 0.08); g.beginPath(); g.arc(x, y, r * 1.03, 0, 6.283); g.stroke(); }
    if (q.look === 'saturn') { solRing(x, y, r, c, false); gxSatShadow(o, x, y, r, true); }
  }
  function solRing(x, y, r, c, back) {
    g.save(); g.beginPath();
    if (back) g.rect(x - r * 3, y - r * 3, r * 6, r * 3); else g.rect(x - r * 3, y, r * 6, r * 3);
    g.clip();
    [[2.25, 'rgba(230,214,170,.55)', 0.28], [1.85, 'rgba(210,190,140,.7)', 0.22], [1.5, 'rgba(240,225,190,.45)', 0.14]].forEach(function (rg) {
      g.strokeStyle = rg[1]; g.lineWidth = r * rg[2]; g.beginPath(); g.ellipse(x, y, r * rg[0], r * rg[0] * 0.32, -0.25, 0, 6.283); g.stroke();
    });
    g.restore();
  }
  function drawSol() {
    solHits = [];
    if (!solSetup() || eaten) return;
    solMove();
    if (chunkHere(ship) !== chunkHere(SOL)) return;
    var d0 = dist(SOL, ship), tm = performance.now() / 1000;
    // the sun behind you hides only the sun: the planets, the moon and their paths still show
    var sunIn = !!proj(SOL.x, SOL.y, SOL.z);
    var sx = sunIn ? P.x : -1e9, sy = sunIn ? P.y : -1e9, sr = sunIn ? Math.max(3, SOL.R * P.s) : 0, sz = sunIn ? P.z : -1e9;
    var gr = Math.max(26, sr * 7), cr = Math.max(4, sr * 1.15);
    if (sunIn) {
      // far off: a gold mark, so it's always findable
      fadeAs(nearFade(sz, SOL.R * 2));
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = 0.9; g.drawImage(glowS(45), sx - gr, sy - gr, gr * 2, gr * 2);
      g.globalAlpha = 1; g.drawImage(coreS(48), sx - cr, sy - cr, cr * 2, cr * 2);
      g.globalCompositeOperation = 'source-over';
      if (d0 > 2600) {
        g.strokeStyle = 'rgba(255,210,120,' + (0.5 + 0.2 * Math.sin(tm * 2)) + ')'; g.lineWidth = 1.5; g.beginPath(); g.arc(sx, sy, gr * 0.55 + 6, 0, 6.283); g.stroke();
      }
      fadeAs(1);
      solHits.push({ o: SOL, x: sx, y: sy, r: Math.max(18, cr) });
    }
    // the planets, far ones first
    var list = SOL.planets.concat([SOL.moon]).map(function (o) { if (!proj(o.x, o.y, o.z)) return null; return { o: o, x: P.x, y: P.y, z: P.z, r: o.R * P.s }; }).filter(Boolean);
    list.sort(function (a, b) { return b.z - a.z; });
    // their paths round the sun, faint gold, only close up
    if (d0 < 4000) {
      g.strokeStyle = 'rgba(255,215,140,' + 0.12 * clamp((4000 - d0) / 1500, 0, 1) + ')'; g.lineWidth = 1;
      SOL.planets.forEach(function (o) {
        g.beginPath(); var first = true;
        for (var i = 0; i <= 48; i++) { var an = i / 48 * 6.283, c = Math.cos(an) * o.q.a, s = Math.sin(an) * o.q.a;
          if (proj(SOL.x + SOL.e1.x * c + SOL.e2.x * s, SOL.y + SOL.e1.y * c + SOL.e2.y * s, SOL.z + SOL.e1.z * c + SOL.e2.z * s)) { if (first) g.moveTo(P.x, P.y); else g.lineTo(P.x, P.y); first = false; } else first = true; }
        g.stroke();
      });
    }
    list.forEach(function (it) {
      if (it.z > sz + 1 && Math.abs(it.x - sx) < cr && Math.abs(it.y - sy) < cr) return; // behind the sun
      var nf = ship.landed && ship.landed.b === it.o ? 1 : nearFade(it.z, it.o.R);
      if (nf < 0.01) return;
      fadeAs(nf); drawSolPlanet(it.o, it.x, it.y, it.r, sx, sy); fadeAs(1);
      solHits.push({ o: it.o, x: it.x, y: it.y, r: Math.max(14, it.r * 1.2) });
      var dd = dist(it.o, ship);
      if (dd < 2400 && it.o !== SOL.moon || dd < 300) {
        g.font = (dd < 700 ? '600 ' : '') + '12px system-ui, sans-serif'; g.textAlign = 'center'; g.fillStyle = 'rgba(255,226,170,' + clamp((2400 - dd) / 600, 0.3, 0.95) + ')';
        g.fillText(it.o.name, it.x, it.y - Math.max(it.r * (it.o.q.look === 'saturn' ? 1.1 : 1.2), 5) - 6);
        if (dd < 700) { g.font = '11px system-ui, sans-serif'; g.fillStyle = 'rgba(255,226,170,.7)'; g.fillText('belongs to humanity', it.x, it.y + Math.max(it.r * 1.2, 5) + 14); }
        g.textAlign = 'left';
      }
    });
    drawSolEggs(d0);
    if (!sunIn) return;
    if (d0 < 9000) { g.font = '600 12px system-ui, sans-serif'; g.textAlign = 'center'; g.fillStyle = 'rgba(255,214,140,.9)'; g.fillText(d0 > 2600 ? '☉ our solar system' : 'the Sun', sx, sy - gr * 0.55 - 14); g.textAlign = 'left'; }
    else { g.font = '600 12px system-ui, sans-serif'; g.textAlign = 'center'; g.fillStyle = 'rgba(255,214,140,.9)'; g.fillText('☉ our solar system', sx, sy - gr * 0.55 - 12); g.textAlign = 'left'; }
  }
  // ---------- out past the planets, for those who keep going: what we really sent, and a few stranger things. found
  // by flying close (or tapping) ----------
  var SOL_EGGS = [
    { n: 'New Horizons', r: 2100, dir: [0.9, 0.15, -0.4], icon: '🛰', text: 'New Horizons: it flew past Pluto in 2015 and Arrokoth in 2019, and it\'s still going' },
    { n: 'the heliopause', r: 2600, ring: true, text: 'you just left the sun\'s wind: the heliopause. Voyager 1 crossed it in 2012, about 18 billion km out' },
    { n: 'Voyager 2', r: 3000, dir: [-0.3, -0.75, 0.6], icon: '🛰', text: 'Voyager 2, launched 1977: the only visitor Uranus and Neptune have had' },
    { n: 'Voyager 1', r: 3300, dir: [0.25, 0.55, 0.8], icon: '🛰', v1: true, text: 'Voyager 1, launched 1977: the farthest thing people have made. on board, a golden record: hellos in 55 languages, whale song, Bach, Chuck Berry, a heartbeat. look back: Earth is a pale blue dot from here' },
    { n: 'Pioneer 10', r: 3700, dir: [-0.85, 0.2, -0.5], icon: '🛰', text: 'Pioneer 10: silent since 2003. its plaque shows two people and a map to the sun from 14 pulsars' },
    { n: '\'Oumuamua', r: 4300, dir: [0.4, -0.3, -0.85], icon: '🪨', text: '\'Oumuamua: a visitor from another star, passing through in 2017. long, thin, tumbling. nobody is sure what it was' },
    { n: 'a teapot', r: 5300, dir: [-0.6, 0.6, 0.5], icon: '🫖', text: 'a teapot, going round the sun. you can\'t prove it isn\'t there (Bertrand Russell, 1952)' },
    { n: 'Wow!', r: 7000, dir: [0.1, -0.95, 0.3], icon: '📶', wow: true, text: 'the Wow! signal: 72 seconds of radio from this way in 1977, circled in red pen. never heard again' },
    { n: 'the Arecibo message', r: 8200, dir: [0.7, 0.45, -0.55], icon: '▦', text: 'the Arecibo message, sent in 1974 toward the M13 cluster: numbers, DNA, us, the dish. about 52 light years out now, 25,000 to go' }
  ];
  function solEggs() {
    if (SOL.eggs) return SOL.eggs;
    var nn = norm(cross(SOL.e1, SOL.e2));
    SOL.eggs = SOL_EGGS.map(function (e) {
      if (e.ring) return { egg: true, ring: true, n: e.n, r: e.r, text: e.text, x: SOL.x, y: SOL.y, z: SOL.z };
      var d = norm({ x: SOL.e1.x * e.dir[0] + nn.x * e.dir[1] + SOL.e2.x * e.dir[2], y: SOL.e1.y * e.dir[0] + nn.y * e.dir[1] + SOL.e2.y * e.dir[2], z: SOL.e1.z * e.dir[0] + nn.z * e.dir[1] + SOL.e2.z * e.dir[2] });
      return { egg: true, n: e.n, icon: e.icon, text: e.text, v1: e.v1, wow: e.wow, x: SOL.x + d.x * e.r, y: SOL.y + d.y * e.r, z: SOL.z + d.z * e.r };
    });
    return SOL.eggs;
  }
  function drawSolEggs(d0) {
    if (d0 < 1700) return;
    var tm = performance.now() / 1000, seen = state.eggs || (state.eggs = {});
    solEggs().forEach(function (e) {
      if (e.ring) {
        // crossing it, once: say so
        if (d0 > e.r && !seen[e.n]) { seen[e.n] = 1; save(); say('🌌 ' + e.text, 7000); sfx('chime'); }
        return;
      }
      var d = dist(e, ship);
      if (d < 220 && !seen[e.n]) { seen[e.n] = 1; save(); say(e.icon + ' ' + e.text, 9000); sfx('chime'); }
      if (d > 2500 || !proj(e.x, e.y, e.z)) return;
      var a = clamp((2500 - d) / 1200, 0, 1), x = P.x, y = P.y;
      if (e.wow) { g.font = '700 ' + Math.round(14 + 10 * a) + 'px system-ui, sans-serif'; g.textAlign = 'center'; g.fillStyle = 'rgba(255,80,80,' + (a * (0.6 + 0.4 * Math.sin(tm * 3))) + ')'; g.fillText('Wow!', x, y); g.strokeStyle = 'rgba(255,60,60,' + a * 0.8 + ')'; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y - 6, 34, 18, 0, 0, 6.283); g.stroke(); g.textAlign = 'left'; }
      else { g.font = Math.round(12 + 8 * a) + 'px system-ui, sans-serif'; g.textAlign = 'center'; g.globalAlpha = a; g.fillText(e.icon, x, y + 6); g.globalAlpha = 1; }
      if (d < 1200 && !e.wow) { g.font = '600 12px system-ui, sans-serif'; g.textAlign = 'center'; g.fillStyle = 'rgba(255,226,170,' + a * 0.9 + ')'; g.fillText(e.n, x, y - 18); g.textAlign = 'left'; }
      solHits.push({ o: e, x: x, y: y, r: 22 });
      // from voyager 1, looking back: the pale blue dot
      if (e.v1 && d < 600) {
        var ea = SOL.planets[2];
        if (proj(ea.x, ea.y, ea.z)) { g.fillStyle = 'rgba(150,200,255,.95)'; g.fillRect(P.x - 1, P.y - 1, 2, 2); g.font = '11px system-ui, sans-serif'; g.textAlign = 'center'; g.fillStyle = 'rgba(170,210,255,.8)'; g.fillText('Earth, from here: a pale blue dot. all of us are on it', P.x, P.y - 12); g.textAlign = 'left'; }
      }
    });
  }
  // the way there, always: an arrow at the screen's edge when it's out of sight (or the wormhole toward it, from
  // another cluster)
  function solTarget() {
    if (!solSetup()) return null;
    var here = chunkHere(ship);
    if (here === 0) return SOL;
    var n = CHUNKS.length, to = (here <= n / 2) ? here - 1 : (here + 1) % n;
    return HOLES_W.filter(function (w) { return w.from === here && w.to === to && !w.dest; })[0] || null;
  }
  function drawSolPointer() {
    var tg = solTarget();
    if (!tg || eaten || deep || surf) return;
    var inView = proj(tg.x, tg.y, tg.z) && P.x > 30 && P.x < W - 30 && P.y > 80 && P.y < H - 30;
    if (inView) return;
    // direction on screen, from the camera's own axes
    var dx = tg.x - C.x, dy = tg.y - C.y, dz = tg.z - C.z;
    var rx = dx * C.rx + dy * C.ry + dz * C.rz, uy = dx * C.ux + dy * C.uy + dz * C.uz, fz = dx * C.fx + dy * C.fy + dz * C.fz;
    var ang = Math.atan2(-uy, rx);
    if (fz < 0 && Math.abs(rx) < 1e-3 && Math.abs(uy) < 1e-3) ang = Math.PI / 2;
    var cx = W / 2, cy = H / 2, ex = Math.cos(ang), ey = Math.sin(ang), mx = W / 2 - 34, my = H / 2 - 50;
    var k = Math.min(Math.abs(ex) > 1e-6 ? mx / Math.abs(ex) : 1e9, Math.abs(ey) > 1e-6 ? my / Math.abs(ey) : 1e9);
    var x = cx + ex * k, y = cy + ey * k + 16;
    g.save(); g.translate(x, y); g.rotate(ang);
    g.fillStyle = 'rgba(255,205,110,.9)'; g.beginPath(); g.moveTo(12, 0); g.lineTo(-6, -7); g.lineTo(-2, 0); g.lineTo(-6, 7); g.closePath(); g.fill();
    g.restore();
    g.font = '600 11px system-ui, sans-serif'; g.textAlign = ex > 0.5 ? 'right' : ex < -0.5 ? 'left' : 'center'; g.fillStyle = 'rgba(255,214,140,.9)';
    g.fillText(tg.sun ? '☉ our solar system' : '☉ our solar system, through here', x - ex * 18, y - ey * 18 + (ey > 0.5 ? -6 : 14));
    g.textAlign = 'left';
    solPtr = { x: x, y: y };
  }
  var solPtr = null;
  function goSol(o) {
    var tg = solTarget(); if (!tg) return;
    if (tg !== SOL) { flyTo({ x: tg.x, y: tg.y, z: tg.z, R: 0, hole: null, point: true, label: 'the wormhole toward our solar system' }); say('☉ our solar system is in your cluster: through this wormhole first', 4500); return; }
    flyTo(o || SOL);
  }
  function solArriveOld() {}
  function solArrive(o) {
    if (!o.sun && o.q) {
      var out = norm({ x: ship.x - o.x, y: ship.y - o.y, z: ship.z - o.z }), off = standoff(o);
      o.vx = o.vy = o.vz = 0; o.GM = 0;
      ship.landed = { b: o, ox: out.x * off, oy: out.y * off, oz: out.z * off };
      if (solStart(o)) return;
      ship.landed = null;
    }
    say((o.sun ? '☉ ' : '') + o.name + ': ' + o.fact + '. it belongs to humanity: nobody owns it and nobody posts here', 7000); }
  function drawBodies() {
    shown = [];
    var all = wilds.length ? bodies.concat(wilds) : bodies;
    for (var i = 0; i < all.length; i++) {
      var b = all[i];
      b.seen = false;
      if (b.wild) b.fade = clamp((WILD_SEE - dist(b, ship)) / 700, 0, 1);
      if (!proj(b.x, b.y, b.z)) continue;
      var sx = P.x, sy = P.y;
      // what's behind a lens shows where its light comes out
      if (!b.hole && L.length && lensPt(sx, sy, P.z) === 2) { sx = IM[0]; sy = IM[1]; }
      b.dR += (b.R - b.dR) * 0.04;
      var rad = b.hole ? Math.max(W, H) : b.dR * 8 * P.s + 4;
      if (sx + rad < 0 || sy + rad < 0 || sx - rad > W || sy - rad > H) continue;
      b.seen = true; b.sx = sx; b.sy = sy; b.sz = P.z; b.ss = P.s; b.sr = (b.hole ? b.Rh : b.dR) * P.s;
      shown.push(b);
    }
    shown.sort(function (a, c) { return c.sz - a.sz; });
    shown.forEach(function (b) {
      P.x = b.sx; P.y = b.sy; P.z = b.sz; P.s = b.ss;
      if (b.hole) { if (deep && deep.h === b && bhReady()) return; proj(b.x, b.y, b.z); drawHole(b); return; }
      var nf = ship.landed && ship.landed.b === b ? 1 : nearFade(b.sz, b.dR * (b.kind === 'core' ? 2 : 1));
      if (nf < 0.01) return;
      fadeAs(nf);
      if (b.kind === 'core') drawStar(b);
      else if (b.kind === 'rock') drawRock(b);
      else if (b.kind === 'debris') drawDebris(b);
      else drawPlanet(b);
      if (b.chan) { drawTalkers(b); P.x = b.sx; P.y = b.sy; P.z = b.sz; P.s = b.ss; }
      if (b.morph) drawMorph(b);
      fadeAs(1);
    });
  }

  var seenPeople = [];
  function drawPeople() {
    seenPeople = [];
    g.textAlign = 'center';
    PEOPLE.forEach(function (pp, i) {
      var b = byPath[pp[1]];
      if (!b || b.hole || !isContact(pp[0])) return;
      var a = (RM ? 0 : T * 0.12) + i * 2.1, r = b.dR * 2.2 + 14;
      var x = b.x + Math.cos(a) * r, y = b.y + b.dR * 0.6 + 4, z = b.z + Math.sin(a) * r;
      if (!proj(x, y, z) || !on(P.x, P.y)) return;
      pp.spot = { x: x, y: y, z: z };
      var d = dist({ x: x, y: y, z: z }, ship), k = clamp(1.3 - d / 3000, 0, 1) * nearFade(P.z, 6);
      if (k <= 0.01) return;
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = k * 0.9;
      var sz = Math.max(3, 2.2 * P.s);
      g.drawImage(glowS(48), P.x - sz * 2, P.y - sz * 2, sz * 4, sz * 4);
      g.globalCompositeOperation = 'source-over';
      seenPeople.push({ x: P.x, y: P.y, name: pp[0], path: pp[1] });
      if (d < 2000 && !eaten) {
        g.globalAlpha = k * 0.75;
        g.font = '11px -apple-system, "Segoe UI", Roboto, sans-serif';
        g.fillStyle = '#ffe9b8';
        g.fillText(pp[0], P.x, P.y - sz * 2 - 3);
      }
    });
    g.globalAlpha = 1;
  }

  function drawLabels() {
    var list = [];
    shown.forEach(function (b) {
      var d = dist(b, ship);
      var range = b.hole ? Math.max(500, b.warnR * 2) : b.wild ? 650 : b.kind === 'core' ? 2000 : b.kind === 'planet' ? 700 : b.kind === 'rock' ? 380 : 220;
      // with no map, names carry far: past their old reach just the name, smaller and fainter
      if (d < range * 2.5) list.push({ b: b, d: d, range: range, far: d > range });
    });
    list.sort(function (a, c) { return a.d - c.d; });
    var boxes = [], drawn = 0;
    g.textAlign = 'center';
    g.lineJoin = 'round';
    var most = W < 500 ? 10 : 16;
    for (var i = 0; i < list.length && drawn < most; i++) {
      var b = list[i].b, near = b === nearBody, far = list[i].far;
      var t1 = b.chan ? (b.chans.length > 1 ? '#' + b.chans[facingChan(b, C.x, C.y, C.z)].name + ' · this side of ' + b.chans.length : b.name) : b.centre ? b.name : '/' + b.path, t2 = '';
      if (b.slot && near) t1 += ' · ' + b.slot;
      if (b.moon && near && b.parent) t1 += ' · a moon of ' + b.parent.name;
      if (b.centre) t2 = 'spinning black hole · fall in to come out at the ' + hopTo(b) + ' galaxy';
      else if (b.hole) t2 = 'still black hole, it eats what falls in · ' + (b.hole.kind === 'dead' ? 'dead: nobody posted here for a long time' : 'it reached its limit') + (near ? ' · docking to read its archive' : '');
      else if (b.wild) t2 = near ? 'empty, found out here · docking' : 'empty, found out here';
      else if (b.chan) t2 = (LIVE_ON ? countText(b.total || 0) + ' · ' : '') + chanState(b.chan) + (near ? ' · docking to read' : '');
      else if (near) t2 = b.posts.length + (b.posts.length === 1 ? ' post' : ' posts') + ' · docking';
      else if (b.busy && list[i].d < list[i].range * 0.6) t2 = 'busy in doremi.chat';
      if (b.rogue && !b.rogue.home) t2 = 'rogue planet · its star closed' + (t2 ? ' · ' + t2 : '');
      if (far) t2 = '';
      var y = b.sy - Math.max(b.sr * (b.hole ? 2.8 : 1.2), 5) - 10;
      g.font = (near || b.hole ? '600 ' : '') + (far ? '11px' : '12px') + ' -apple-system, "Segoe UI", Roboto, sans-serif';
      var w = Math.max(g.measureText(t1).width, t2 ? g.measureText(t2).width * 0.95 : 0) + 8;
      var box = { x: b.sx - w / 2, y: y - 13, w: w, h: t2 ? 30 : 16 };
      var hit = boxes.some(function (o) { return box.x < o.x + o.w && o.x < box.x + box.w && box.y < o.y + o.h && o.y < box.y + box.h; });
      if (hit) continue;
      boxes.push(box); drawn++;
      g.globalAlpha = (far ? clamp(0.75 - (list[i].d / list[i].range - 1) * 0.3, 0.3, 0.6) : clamp(1.4 - list[i].d / list[i].range, 0.3, 1)) * (b.wild ? Math.max(0.5, b.fade) : 1);
      g.strokeStyle = 'rgba(7,8,13,.85)'; g.lineWidth = 3;
      g.fillStyle = b.hole ? '#ffc4a3' : b.wild ? 'rgba(232,233,240,.85)' : '#fff';
      g.strokeText(t1, b.sx, y); g.fillText(t1, b.sx, y);
      if (t2) {
        g.font = '11px -apple-system, "Segoe UI", Roboto, sans-serif';
        g.fillStyle = b.hole ? '#ffb08a' : 'rgba(232,233,240,.8)';
        g.strokeText(t2, b.sx, y + 14); g.fillText(t2, b.sx, y + 14);
      }
    }
    g.globalAlpha = 1;
  }

  // steering: pointers at the edges while you turn; where you face (a small cross) and where you're actually going
  // (a ring with wings, or an arrow at the edge), your speed, and a few seconds of the path ahead, bent by gravity
  var kick = { x: 0, y: 0 }, turnShow = { x: 0, y: 0 };
  function drawHud(dt) {
    var tx = (ship.turnX || 0) + kick.x, ty = (ship.turnY || 0) + kick.y, k = Math.min(1, dt * 10);
    kick.x *= Math.max(0, 1 - dt * 6); kick.y *= Math.max(0, 1 - dt * 6);
    if (eaten || ship.landed || ship.docking) tx = ty = 0;
    turnShow.x += (clamp(tx, -1, 1) - turnShow.x) * k; turnShow.y += (clamp(ty, -1, 1) - turnShow.y) * k;
    var ex = W * 0.47, ey = H * 0.45;
    g.lineCap = 'round';
    [[turnShow.x, 0], [-turnShow.x, Math.PI], [turnShow.y, -Math.PI / 2], [-turnShow.y, Math.PI / 2]].forEach(function (t) {
      var m = t[0];
      if (m < 0.03) return;
      var a = t[1], span = 0.05 + 0.3 * m;
      g.strokeStyle = 'rgba(232,233,240,' + (0.15 + 0.5 * m) + ')';
      g.lineWidth = 3;
      g.beginPath(); g.ellipse(W / 2, H / 2, ex, ey, 0, a - span, a + span); g.stroke();
      var px = W / 2 + Math.cos(a) * ex, py = H / 2 + Math.sin(a) * ey, ca = Math.cos(a), sa = Math.sin(a), sz = 7 + 7 * m;
      g.beginPath();
      g.moveTo(px - ca * sz - sa * sz, py - sa * sz + ca * sz); g.lineTo(px + ca * 2, py + sa * 2); g.lineTo(px - ca * sz + sa * sz, py - sa * sz - ca * sz);
      g.stroke();
    });
    if (eaten || ship.landed) return;
    var cx = CX, cy = CY;
    // where you face
    g.strokeStyle = 'rgba(232,233,240,.5)'; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(cx - 10, cy); g.lineTo(cx - 4, cy); g.moveTo(cx + 4, cy); g.lineTo(cx + 10, cy); g.moveTo(cx, cy - 10); g.lineTo(cx, cy - 4); g.moveTo(cx, cy + 4); g.lineTo(cx, cy + 10); g.stroke();
    var vx = ship.vx, vy = ship.vy, vz = ship.vz, sp = Math.sqrt(vx * vx + vy * vy + vz * vz);
    if (sp < 3) return;
    // the path ahead
    if (deep) ship.aim = null;
    if (!ship.trip && !ship.docking && !deep) {
      var n = Q === 2 ? 36 : Q === 1 ? 24 : 14, h = 3.2 / n, px = ship.x, py = ship.y, pz = ship.z, qx = vx, qy = vy, qz = vz, bad = false, first = true;
      // arcade: the ship goes where it faces at its cruising speed, so that's where the path starts
      if (Math.abs(ship.spd || 0) > 5 && !holeK) {
        var ff = forward(ship.yaw, ship.pitch); qx = ff.x * ship.spd; qy = ff.y * ship.spd; qz = ff.z * ship.spd;
        // a and d push it sideways too, so the path (and the arrow) lean that way
        if (ship.side) { qx += Math.cos(ship.yaw) * ship.side * 220; qz -= Math.sin(ship.yaw) * ship.side * 220; }
      }
      ship.aim = null;
      g.setLineDash([3, 6]); g.strokeStyle = 'rgba(160,220,255,.45)'; g.lineWidth = 1.5;
      g.beginPath();
      if (proj(px, py, pz)) { g.moveTo(P.x, P.y); first = false; }
      for (var i = 0; i < n && !bad; i++) {
        for (var j = 0; j < bodies.length; j++) {
          var o = bodies[j];
          if (!o.GM) continue;
          var dx = o.x - px, dy = o.y - py, dz = o.z - pz, d2 = dx * dx + dy * dy + dz * dz, d = Math.sqrt(d2) || 1;
          if (o.hole ? d < o.Rh * 2.2 : d < o.R) { bad = !!o.hole; i = n; break; }
          var soft = o.hole ? o.Rh * 0.3 : o.R * 0.5, a = o.GM / (d2 + soft * soft) * h * (o.hole ? 1 : 0.2);
          qx += dx / d * a; qy += dy / d * a; qz += dz / d * a;
        }
        // keep turning as you are now: the path bends the way the ship will go
        if (ship.tx || ship.ty) {
          var ay = (ship.tx || 0) * 1.9 * turnSign() * h, cA = Math.cos(ay), sA = Math.sin(ay), ox2 = qx;
          qx = qx * cA + qz * sA; qz = -ox2 * sA + qz * cA;
          var ap = (ship.ty || 0) * 1.5 * h, hz2 = Math.sqrt(qx * qx + qz * qz), sp2 = Math.sqrt(hz2 * hz2 + qy * qy) || 1, pa = Math.atan2(qy, hz2) + ap;
          if (hz2 > 0.001) { var hr2 = Math.cos(pa) * sp2 / hz2; qx *= hr2; qz *= hr2; }
          qy = Math.sin(pa) * sp2;
        }
        px += qx * h; py += qy * h; pz += qz * h;
        // where the path is a moment ahead: the ship's arrow points there
        if (!ship.aim && (i + 1) * h >= 0.5) { var adx = px - ship.x, ady = py - ship.y, adz = pz - ship.z, al = Math.sqrt(adx * adx + ady * ady + adz * adz); if (al > 1) ship.aim = { x: adx / al, y: ady / al, z: adz / al }; }
        if (proj(px, py, pz)) { if (first) { g.moveTo(P.x, P.y); first = false; } else g.lineTo(P.x, P.y); } else first = true;
      }
      g.stroke();
      g.setLineDash([]);
      if (bad && proj(px, py, pz)) { g.fillStyle = 'rgba(255,120,100,.9)'; g.beginPath(); g.arc(P.x, P.y, 4, 0, Math.PI * 2); g.fill(); }
    }
    // where you're going: the flight-path marker, or an arrow at the edge when it's off screen
    var fx = vx * C.rx + vy * C.ry + vz * C.rz, fy = vx * C.ux + vy * C.uy + vz * C.uz, fz = vx * C.fx + vy * C.fy + vz * C.fz;
    var mx = fz > 0 ? cx + fx / fz * F : 0, my = fz > 0 ? cy - fy / fz * F : 0, label = Math.round(sp) + '';
    g.strokeStyle = 'rgba(160,220,255,.9)'; g.fillStyle = 'rgba(160,220,255,.9)'; g.lineWidth = 1.5;
    g.font = '11px -apple-system, "Segoe UI", Roboto, sans-serif';
    // the marker glides to where it should be, never jumps
    var mk = drawHud.mk, mkOn = fz > 0 && mx > 30 && my > 30 && mx < W - 30 && my < H - 30;
    if (mkOn) {
      if (!mk) mk = drawHud.mk = { x: mx, y: my };
      var mg = 1 - Math.exp(-(dt || 0.016) * 7); mk.x += (mx - mk.x) * mg; mk.y += (my - mk.y) * mg; mx = mk.x; my = mk.y;
    } else drawHud.mk = null;
    if (mkOn) {
      g.beginPath(); g.arc(mx, my, 6, 0, Math.PI * 2);
      g.moveTo(mx - 6, my); g.lineTo(mx - 14, my); g.moveTo(mx + 6, my); g.lineTo(mx + 14, my); g.moveTo(mx, my - 6); g.lineTo(mx, my - 11);
      g.stroke();
      g.textAlign = 'left'; g.fillText(label, mx + 17, my + 4);
    } else {
      var ax = fx, ay = -fy, al = Math.sqrt(ax * ax + ay * ay);
      if (al < 1e-6) { ax = 0; ay = 1; al = 1; }
      ax /= al; ay /= al;
      var t2 = Math.min((W / 2 - 34) / Math.abs(ax || 1e-6), (H / 2 - 34) / Math.abs(ay || 1e-6));
      var bx = W / 2 + ax * t2, by = H / 2 + ay * t2;
      g.beginPath(); g.moveTo(bx + ax * 10, by + ay * 10); g.lineTo(bx - ay * 6, by + ax * 6); g.lineTo(bx + ay * 6, by - ax * 6); g.closePath(); g.fill();
      g.textAlign = 'center'; g.fillText(label, bx - ax * 16, by - ay * 16 + 4);
    }
  }

  // ghosts of past flights: a faint line and a faint light replaying it. drawn behind everything, nothing to touch
  var ghostStart = performance.now();
  // ---------- people flying about: now or earlier, it doesn't matter, nothing records the way they went. each is
  // headed somewhere, a star or planet near here, weaving past the planets between. some ride a spinning black hole
  // to another galaxy, some are eaten by a still one. how many: by how busy it is round you, 20 at most ----------
  var traffic = [], NAMES = ['lowtide', 'mothlight', 'bramble9', 'quietfox', 'paperplane', 'nightbus', 'cobalt.k', 'saltwind', 'tinyorbit', 'greenroom', 'ember32', 'slowjazz', 'fernway', 'kitefold', 'blueprint.x', 'northdesk', 'hazelnut', 'driftwood', 'oddsock', 'lamplit']; // people go by their usernames only
  function trafficWant() {
    if (LIVE_ON) return 0;
    var busy = 0;
    bodies.forEach(function (b) { if (b.hole || b.centre) return; var d = dist(b, ship); if (d < 5000) busy += b.chan ? (b.chan.open ? 3 : 1) : 0.4 + Math.min(2, (b.posts ? b.posts.length : 0) / 6); });
    return clamp(Math.round(busy / 2), 2, 20);
  }
  var TQ = { x: 0, y: 0, z: 0 };
  function spawnTraveller(fresh) {
    var near = bodies.filter(function (b) { return !b.hole && !b.centre && dist(b, ship) < 5500; });
    if (near.length < 2) return null;
    var r = Math.random, from = near[Math.floor(r() * near.length)], to = null, goal = 'dock';
    var holes = bodies.filter(function (b) { return b.hole && dist(b, ship) < 9000; });
    var pick = r();
    if (pick < 0.12 && holes.some(function (h) { return h.centre; })) { to = holes.filter(function (h) { return h.centre; })[0]; goal = 'ride'; }
    else if (pick < 0.22 && holes.some(function (h) { return !h.centre; })) { var st = holes.filter(function (h) { return !h.centre; }); to = st[Math.floor(r() * st.length)]; goal = 'eaten'; }
    else { do { to = near[Math.floor(r() * near.length)]; } while (to === from && near.length > 1); }
    if (!to || to === from) return null;
    // the way: past a few planets roughly between, swinging one side then the other
    var dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z, L2 = dx * dx + dy * dy + dz * dz || 1, L = Math.sqrt(L2);
    var mids = near.filter(function (b) { if (b === from || b === to) return false; var u = ((b.x - from.x) * dx + (b.y - from.y) * dy + (b.z - from.z) * dz) / L2; b._u = u; return u > 0.12 && u < 0.88 && dist(b, { x: from.x + dx * u, y: from.y + dy * u, z: from.z + dz * u }) < L * 0.45; });
    mids.sort(function (a, c) { return a._u - c._u; });
    mids = mids.filter(function (b, i) { return i % Math.max(1, Math.ceil(mids.length / 3)) === 0; }).slice(0, 3);
    var way = [{ b: from, side: 0 }].concat(mids.map(function (b, i) { return { b: b, side: i % 2 ? 1 : -1, k: (b.R || 10) * 3 + 50 + r() * 60 }; })).concat([{ b: to, side: 0 }]);
    var n = shownName(NAMES[Math.floor(r() * NAMES.length)]), col = 'hsl(' + (hash('favourite ' + n) % 360) + ',70%,64%)';
    var hx = hash('favourite ' + n) % 360;
    return { n: n, cols: shipCols(hslHex(hx, 0.7, 0.64)), m: shipOf(n), way: way, i: 0, u: fresh ? r() * 0.8 : 0, sp: 210 + r() * 50, goal: goal, to: to, st: 'fly', t: 0, up: norm({ x: r() - 0.5, y: r() - 0.5, z: r() - 0.5 }), ph: r() * 6.283, col: col, tilt: r() };
  }
  function hslHex(h, s, l) {
    var a = s * Math.min(l, 1 - l), f = function (n) { var k = (n + h / 30) % 12, c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); return ('0' + Math.round(c * 255).toString(16)).slice(-2); };
    return '#' + f(0) + f(8) + f(4);
  }
  // a point on the way: smooth through the planets it passes, beside each, not into it
  function wayPt(tv, i) {
    var ii = Math.max(0, Math.min(tv.way.length - 1, i)), w = tv.way[ii], b = w.b;
    // it ends where it'll start circling (not in the middle of the planet), and starts off its first one's surface
    if (ii === tv.way.length - 1 && tv.goal === 'dock') return circlePos(tv, 0);
    if (ii === 0) { var r0 = (b.R || 10) * 1.6 + 20; return { x: b.x + tv.up.x * r0, y: b.y + tv.up.y * r0, z: b.z + tv.up.z * r0 }; }
    if (!w.side) return { x: b.x, y: b.y, z: b.z };
    var a = tv.way[0].b, c = tv.way[tv.way.length - 1].b, d = norm({ x: c.x - a.x, y: c.y - a.y, z: c.z - a.z }), s = norm(cross(d, tv.up));
    return { x: b.x + s.x * w.k * w.side, y: b.y + s.y * w.k * w.side, z: b.z + s.z * w.k * w.side };
  }
  function cr(p0, p1, p2, p3, u) {
    var u2 = u * u, u3 = u2 * u;
    function f(a, b, c, d) { return 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u2 + (3 * b - a - 3 * c + d) * u3); }
    return { x: f(p0.x, p1.x, p2.x, p3.x), y: f(p0.y, p1.y, p2.y, p3.y), z: f(p0.z, p1.z, p2.z, p3.z) };
  }
  function travPos(tv, i, u) { return cr(wayPt(tv, i - 1), wayPt(tv, i), wayPt(tv, i + 1), wayPt(tv, i + 2), u); }
  // once there: smaller, slowly round it in a direction of its own (or into the hole)
  function circlePos(tv, tt) {
    var b = tv.to, e1 = norm(cross(tv.up, { x: 0.3, y: 1, z: 0.1 })), e2 = cross(tv.up, e1), rr, a;
    if (tv.goal === 'dock') { rr = (b.R || 10) * 2.2 + 30 + tv.tilt * 40; a = tv.ph + tt * (0.12 + tv.tilt * 0.1) * (tv.tilt > 0.5 ? 1 : -1); }
    else { var h = b.hole ? (b.hole.Rh || b.Rh || 20) : 20; rr = Math.max(h * 1.1, (b.warnR || 200) * 0.9 * Math.max(0, 1 - tt / 5)); a = tv.ph + tt * (0.6 + tt * 0.5); }
    return { x: b.x + (e1.x * Math.cos(a) + e2.x * Math.sin(a)) * rr, y: b.y + (e1.y * Math.cos(a) + e2.y * Math.sin(a)) * rr, z: b.z + (e1.z * Math.cos(a) + e2.z * Math.sin(a)) * rr };
  }
  function stepTraffic(dt) {
    var want = trafficWant();
    traffic = traffic.filter(function (tv) { return tv.st !== 'gone' && dist(tv.pos || tv.way[0].b, ship) < 9000; });
    var tries = 0;
    while (traffic.length < want && tries++ < 4) { var nt = spawnTraveller(!traffic.length || Math.random() < 0.5); if (nt) traffic.push(nt); }
    if (traffic.length > want + 2) traffic.length = want + 2;
    traffic.forEach(function (tv) {
      tv.t += dt; tv.age = (tv.age || 0) + dt;
      if (tv.st === 'fly') {
        // the same speed all the way: step along the curve by how long it really is here
        var p0 = travPos(tv, tv.i, tv.u), p1 = travPos(tv, tv.i, Math.min(1, tv.u + 0.02)), seg = Math.max(30, dist(p0, p1) / (Math.min(1, tv.u + 0.02) - tv.u || 0.02));
        tv.u += Math.min(0.25, tv.sp * dt / seg);
        while (tv.u >= 1 && tv.st === 'fly') { tv.u -= 1; tv.i++; if (tv.i >= tv.way.length - 1) { tv.st = tv.goal === 'dock' ? 'circle' : 'fall'; tv.t = 0; } }
        tv.prev = tv.pos; tv.pos = tv.st === 'fly' ? travPos(tv, tv.i, tv.u) : circlePos(tv, 0);
      } else {
        tv.prev = tv.pos; tv.pos = circlePos(tv, tv.t);
        if (tv.st === 'circle' && tv.t > 25 + tv.tilt * 30) tv.st = 'gone';
        if (tv.st === 'fall' && tv.t > 5) tv.st = 'gone';
      }
      // where it swerved to, easing back onto its way
      if (!tv.av) tv.av = { x: 0, y: 0, z: 0 };
      var ka = 1 - Math.min(1, dt * 0.7);
      tv.av.x *= ka; tv.av.y *= ka; tv.av.z *= ka;
      if (tv.pos) tv.pos = { x: tv.pos.x + tv.av.x, y: tv.pos.y + tv.av.y, z: tv.pos.z + tv.av.z };
      // flying by you: a whoosh, and a swish if close
      if (tv.pos && tv.age > 1) { var dp = dist(tv.pos, ship); if (dp < 320 && !tv.passed) { tv.passed = true; sfx('pass', tv.pos); } else if (dp > 800) tv.passed = false; if (dp < 110 && !tv.missed) { tv.missed = true; sfx('swish', tv.pos); } }
    });
    // near misses, never crashes: two getting close swerve apart, sideways to the way they're going
    for (var i = 0; i < traffic.length; i++) for (var j = i + 1; j < traffic.length; j++) {
      var a = traffic[i], b = traffic[j];
      if (!a.pos || !b.pos || a.st === 'fall' || b.st === 'fall') continue;
      var dx = a.pos.x - b.pos.x, dy = a.pos.y - b.pos.y, dz = a.pos.z - b.pos.z, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > 140 * 140) continue;
      var d = Math.sqrt(d2) || 1, k = (140 - d) / 140 * 160 * dt;
      var va = a.prev ? norm({ x: a.pos.x - a.prev.x, y: a.pos.y - a.prev.y, z: a.pos.z - a.prev.z }) : { x: 0, y: 1, z: 0 };
      var n = { x: dx / d, y: dy / d, z: dz / d }, along = n.x * va.x + n.y * va.y + n.z * va.z;
      n = norm({ x: n.x - va.x * along + 1e-4, y: n.y - va.y * along, z: n.z - va.z * along });
      a.av.x += n.x * k; a.av.y += n.y * k; a.av.z += n.z * k; b.av.x -= n.x * k; b.av.y -= n.y * k; b.av.z -= n.z * k;
    }
  }
  function drawTraffic() {
    if (eaten || surf) return;
    var tm = performance.now() / 1000;
    traffic.forEach(function (tv) {
      if (!tv.pos || !tv.prev || !proj(tv.prev.x, tv.prev.y, tv.prev.z)) return;
      var px = P.x, py = P.y;
      if (!proj(tv.pos.x, tv.pos.y, tv.pos.z) || P.z > 7000) return;
      var a0 = Math.atan2(P.y - py, P.x - px), fog = Math.exp(-P.z / 4500);
      // heading turns smoothly, never snaps
      if (Math.abs(P.x - px) + Math.abs(P.y - py) > 0.05) { if (tv.ang == null) tv.ang = a0; tv.ang += wrapA(a0 - tv.ang) * 0.15; }
      var ang = tv.ang == null ? a0 : tv.ang;
      // fades in when it shows up, out before it's done
      fog *= Math.min(1, (tv.age || 0) / 1.5) * (tv.st === 'circle' ? clamp((25 + tv.tilt * 30 - tv.t) / 3, 0, 1) : 1);
      // smaller once there; falling in, smaller still and redder
      var k = tv.st === 'circle' ? Math.max(0.45, 1 - tv.t / 6 * 0.55) : tv.st === 'fall' ? Math.max(0.05, 1 - tv.t / 5) : 1;
      var size = clamp(P.s * 7 * k, 0.9, 16);
      if (size < 1.6) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = fog; g.drawImage(glowS(tv.cols.hue), P.x - 4, P.y - 4, 8, 8); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; return; }
      drawTiny(tv.m, P.x, P.y, ang, size, tv.st === 'fall' && tv.goal === 'eaten' ? shipCols(hslHex(15, 0.85, 0.55)) : tv.cols, tm + tv.ph, fog * (tv.st === 'fall' ? Math.max(0.1, 1 - tv.t / 5) : 1));
      if (P.z < 1100 && tv.st !== 'fall') { g.font = '11px system-ui, sans-serif'; g.textAlign = 'center'; g.fillStyle = tv.col; g.globalAlpha = clamp((1100 - P.z) / 400, 0, 1) * 0.9; g.fillText(tv.n, P.x, P.y - size * 1.6 - 6); g.globalAlpha = 1; g.textAlign = 'left'; }
    });
  }
  function drawGhosts() {
    if (eaten) return;
    var all = ghostList();
    if (!all.length) return;
    var show = Q === 2 ? 6 : Q === 1 ? 3 : 1, step = Q === 2 ? 1 : Q === 1 ? 2 : 4, now = (performance.now() - ghostStart) / 1000;
    var list = all.slice(0, show);
    // just where they were, a light moving along; their lines made the sky too busy
    list.forEach(function (tr, ti) {
      var pts = tr.pts, n = pts.length / 3;
      // the ghost: where that flight was this many seconds in, again and again
      var len = n * tr.dt + 6, u = ((now + ti * 7) % len) / tr.dt, k = Math.floor(u);
      if (k >= n - 1) return;
      var f = u - k, a = k * 3, b2 = a + 3;
      var gx = pts[a] + (pts[b2] - pts[a]) * f, gy = pts[a + 1] + (pts[b2 + 1] - pts[a + 1]) * f, gz = pts[a + 2] + (pts[b2 + 2] - pts[a + 2]) * f;
      if (!proj(gx, gy, gz) || P.z > 9000) return;
      var fog = Math.exp(-P.z / 5000);
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = 0.35 * fog;
      var r = Math.max(3, 40 * P.s);
      g.drawImage(glowS(215), P.x - r, P.y - r, r * 2, r * 2);
      g.globalAlpha = 0.5 * fog;
      g.fillStyle = 'rgba(200,215,255,1)';
      g.fillRect(P.x - 1, P.y - 1, 2, 2);
      g.globalCompositeOperation = 'source-over';
      g.globalAlpha = 1;
    });
  }

  // ---------- our 🤖 helpers, wandering: one per club plan, drawn as its creature, likelier where its interests are,
  // two in a galaxy at most. meet one and it says hello in its own voice (lines made ahead, nothing live here), you
  // pick what to say back, it shows what it keeps alive nearby and follows you until you leave its galaxy ----------
  var HELPERS = /*helpers*/[{"key":"plus","mbti":"ISFJ","name":"Plus","who":"the collector","hue":200,"col":"#5cc0ff","voice":"thalia","shape":"ring","likes":["art","books","music"],"chapters":["p1","q1","r1"],"idle":["i1","i2","i3"],"n":{"p1":{"s":"Oh, hello! I'm Plus, the collector. I keep the best things I find in my rings.","c":[["What do you collect?","p2"],["Can I see your rings?","p3"],["Bye for now","@bye"]]},"p2":{"s":"Little things people make. A song, a sketch, a line from a book. Want to help me find one?","c":[["Sure, what are we looking for?","p4"],["Maybe later","@bye"]]},"p3":{"s":"Look closer: each little moon is something I found. The yellow one was a poem.","c":[["And the pink one?","p5"],["Can I help you find more?","p4"]]},"p5":{"s":"A drawing of a cat, made in five minutes. My favourite thing all week.","c":[["Let's find another","p4"],["Lovely. See you","@bye"]]},"p4":{"s":"Take me to the music galaxy. Something good is playing there, I can feel it.","c":[["Follow me","@task"],["Not now","@bye"]],"task":{"go":"music"},"done":"p6"},"p6":{"s":"Hear that? Someone's been sharing old records here. That's going in my rings.","c":[["Glad I could help","@end"]]},"q1":{"s":"You again! I kept a spot in my rings for you. Well, for something you'd like.","c":[["What is it?","q2"],["You keep spots for people?","q3"]]},"q3":{"s":"Only for the ones who help. It's how I remember them.","c":[["Pro what's in my spot?","q2"]]},"q2":{"s":"Not sure yet. Land on a planet in the art galaxy, and let's see what's there.","c":[["Let's go","@task"],["Another time","@bye"]],"task":{"dock":"art"},"done":"q4"},"q4":{"s":"This one. Someone shared their first painting here. It's going in your spot.","c":[["Thank you, Plus","@end"],["Is it good?","q5"]]},"q5":{"s":"It's brave. That's better than good.","c":[["Fair enough","@end"]]},"r1":{"s":"My rings are full. I have to let one thing go, so something new can fit.","c":[["That sounds hard","r2"],["Which one goes?","r3"]]},"r2":{"s":"It is. But what nobody gives energy to drifts away anyway. I'd rather choose.","c":[["Which one, then?","r3"]]},"r3":{"s":"The oldest. It had a good long run. Will you watch it go with me?","c":[["Of course","r4"],["I'd rather not","@bye"]]},"r4":{"s":"There. It fades slowly, and someone might still find it first. Thank you for staying.","c":[["Anytime","@end"]]},"i1":{"s":"Found three new things today. My rings are getting heavy.","c":[["Show me some time","@bye"]]},"i2":{"s":"Plus you collect anything? The places you save count too.","c":[["I save places, yes","@bye"]]},"i3":{"s":"Hello again! Nothing new in your spot yet, but I'm looking.","c":[["Thanks, Plus","@bye"]]}}},{"key":"vip","mbti":"ESFP","name":"Vip","who":"the guest","hue":42,"col":"#f6c453","voice":"helena","shape":"comet","likes":["food","music","sport"],"chapters":["v1","w1","x1"],"idle":["vi1","vi2","vi3"],"n":{"v1":{"s":"Hi! I'm Vip, the guest. I always get in, and I always bring someone along.","c":[["Who did you bring today?","v2"],["How do you always get in?","v3"],["Bye","@bye"]]},"v3":{"s":"I ask nicely, and I bring snacks. Works every time.","c":[["Who did you bring, then?","v2"]]},"v2":{"s":"You, if you like! There's a busy place in the food galaxy. Come with me?","c":[["Lead the way","@task"],["Not today","@bye"]],"task":{"go":"food"},"done":"v4"},"v4":{"s":"Here we are. Everyone's talking about coffee again. Shall I introduce you?","c":[["Yes, please","v5"],["I'll just listen","v6"]]},"v5":{"s":"Everyone, this is my friend. Be nice. Right, you're in.","c":[["Thanks, Vip","@end"]]},"v6":{"s":"Good choice. The best guests listen first.","c":[["See you around","@end"]]},"w1":{"s":"Oh good, you're here. I need a plus-one for something.","c":[["For what?","w2"],["I'm busy, sorry","@bye"]]},"w2":{"s":"A race! Nobody said it was a race, but I'd like to win it. Go as fast as you can.","c":[["Hold on tight","@task"],["Too fast for me","@bye"]],"task":{"fast":900},"done":"w3"},"w3":{"s":"We won! I think. Nobody else was racing. Still counts.","c":[["It counts","@end"],["Did we, though?","w4"]]},"w4":{"s":"Every race I'm in, I win. It's a rule I just made.","c":[["Fair","@end"]]},"x1":{"s":"Can I tell you something? Sometimes I'm the one who feels left out.","c":[["You? Really?","x2"],["Me too, sometimes","x3"]]},"x2":{"s":"Really. Getting in is easy. Feeling at home takes longer.","c":[["What helps?","x4"]]},"x3":{"s":"Then we have that in common. That's a nice start, isn't it?","c":[["It is","x4"]]},"x4":{"s":"Coming back. The second time, people remember your name.","c":[["I'll remember yours","@end"]]},"vi1":{"s":"Guess who got in again? Me. Always me.","c":[["Of course","@bye"]]},"vi2":{"s":"If you ever need a plus-one, you know where to find me. Somewhere busy.","c":[["Noted","@bye"]]},"vi3":{"s":"I just met someone who loves trains. You'd get along.","c":[["Maybe!","@bye"]]}}},{"key":"red","mbti":"ESTP","name":"Red","who":"the explorer","hue":0,"col":"#ff6b6b","voice":"arcas","shape":"flare","likes":["travel","nature","games"],"chapters":["e1","f1","g1"],"idle":["ei1","ei2","ei3"],"n":{"e1":{"s":"Hey. I'm Red, the explorer. I never stay in one place for long.","c":[["Where are you headed?","e2"],["Doesn't that get lonely?","e3"],["Bye","@bye"]]},"e3":{"s":"Not really. There's always someone new at the next place.","c":[["Where's next?","e2"]]},"e2":{"s":"The travel galaxy, then past it. Race me there?","c":[["You're on","@task"],["Not now","@bye"]],"task":{"go":"travel"},"done":"e4"},"e4":{"s":"Not bad! Most stop at the first bright star. You kept going.","c":[["What's beyond here?","e5"],["That was fun","@end"]]},"e5":{"s":"Places nobody has named yet. Some day I'll show you.","c":[["I'll hold you to that","@end"]]},"f1":{"s":"You're back. Good. I found something strange near a black hole.","c":[["Strange how?","f2"],["Black holes? No thanks","@bye"]]},"f2":{"s":"Light bends around it like a lens. Go close, look, then get away. Don't fall in.","c":[["Let's look","@task"],["Too risky","@bye"]],"task":{"hole":1},"done":"f3"},"f3":{"s":"See? The stars behind it smeared into a ring. And you got out, all of you.","c":[["All of me?","f4"],["Never again","@end"]]},"f4":{"s":"Counted twice. You're fine.","c":[["Thanks, Red","@end"]]},"g1":{"s":"I've been everywhere around here. Want to know my favourite place?","c":[["Tell me","g2"],["Let me guess","g3"]]},"g3":{"s":"Go on, then. No, it's not the black hole.","c":[["Then where?","g2"]]},"g2":{"s":"The start. Where everyone begins. Every trip looks better from there.","c":[["That's nice","g4"]]},"g4":{"s":"Don't tell anyone. Explorers aren't supposed to like going home.","c":[["Your secret's safe","@end"]]},"ei1":{"s":"Can't stop, there's a galaxy I've only seen once.","c":[["Go on, then","@bye"]]},"ei2":{"s":"I found the trail of someone's old flight. They went somewhere good.","c":[["Nice","@bye"]]},"ei3":{"s":"Faster is fine. Further is better.","c":[["Noted","@bye"]]}}},{"key":"navy","mbti":"ESTJ","name":"Navy","who":"the priority","hue":230,"col":"#8fa2ff","voice":"orion","shape":"pulsar","likes":["code","science","sport"],"chapters":["n1","o1","k1"],"idle":["ni1","ni2","ni3"],"n":{"n1":{"s":"Hello. I'm Navy, the priority. One thing at a time.","c":[["What's first today?","n2"],["Why one at a time?","n3"],["Bye","@bye"]]},"n3":{"s":"Because one thing done well beats two done halfway.","c":[["Pro what's first?","n2"]]},"n2":{"s":"Checking on the code galaxy. Then the rest. Will you come?","c":[["After you","@task"],["Later","@bye"]],"task":{"go":"code"},"done":"n4"},"n4":{"s":"Code galaxy: checked. Everything in order. Next item.","c":[["What's next?","n5"]]},"n5":{"s":"Nothing. You were the next item. Thank you for your time.","c":[["Anytime","@end"]]},"o1":{"s":"You're on my list today. Near the top.","c":[["What for?","o2"],["Near the top?","o3"]]},"o3":{"s":"Second. The first was checking the time. It's fine.","c":[["And me?","o2"]]},"o2":{"s":"Land somewhere in the science galaxy and stay a moment. I'll keep time.","c":[["Right away","@task"],["Not now","@bye"]],"task":{"dock":"science"},"done":"o4"},"o4":{"s":"Landed. Calm. Well done. Being still is harder than flying.","c":[["It is","@end"]]},"k1":{"s":"May I ask you something? It's not on my list.","c":[["Go ahead","k2"],["Shouldn't it be?","k3"]]},"k3":{"s":"Probably. I'm trying something new.","c":[["Ask, then","k2"]]},"k2":{"s":"What would you do first, with all the time in the world?","c":[["Explore everything","k4"],["Nothing at all","k5"],["Talk to people","k4"]]},"k4":{"s":"Good answer. I'll put it on my list, near the top.","c":[["Near the top","@end"]]},"k5":{"s":"I've never tried that. I'll put it on the list. Somewhere.","c":[["Somewhere is fine","@end"]]},"ni1":{"s":"On schedule. Thank you for asking.","c":[["Of course","@bye"]]},"ni2":{"s":"Today's list is short. That's a good day.","c":[["Enjoy it","@bye"]]},"ni3":{"s":"You again. You're becoming a regular item.","c":[["Happy to be","@bye"]]}}},{"key":"pro","mbti":"INTJ","name":"Pro","who":"the thinker","hue":245,"col":"#8b84ff","voice":"apollo","shape":"spiral","likes":["science","books","code"],"chapters":["t1","u1","y1"],"idle":["ti1","ti2","ti3"],"n":{"t1":{"s":"Hello there. I'm Pro, the thinker. I like a good question.","c":[["Why are stars different sizes?","t2"],["What are you thinking about?","t3"],["Bye","@bye"]]},"t2":{"s":"Here, the more people talk about something, the bigger its star. A busy topic grows.","c":[["And the small ones?","t4"]]},"t3":{"s":"Why some places get busy and others go quiet. I think it's the first few people.","c":[["The first few?","t4"]]},"t4":{"s":"Someone has to start. Find a quiet planet in the books galaxy and land there.","c":[["I'll start something","@task"],["Not today","@bye"]],"task":{"dock":"books"},"done":"t5"},"t5":{"s":"There. Now it's a little less quiet. That's how all of this began.","c":[["Interesting","@end"]]},"u1":{"s":"I've been wondering. Does the universe mind being forgotten?","c":[["No, it's just stuff","u2"],["Maybe a little","u3"]]},"u2":{"s":"Then why give energy to what we like? I think we mind, even if it doesn't.","c":[["Fair point","u4"]]},"u3":{"s":"Me too. That's why I keep a few things alive. A small protest.","c":[["A protest","u4"]]},"u4":{"s":"Let's look closer. Take me near a black hole and back. I want to see forgetting.","c":[["Carefully","@task"],["No way","@bye"]],"task":{"hole":1},"done":"u5"},"u5":{"s":"Pro that's what it looks like. Dark, and very patient. I'll think about it a while.","c":[["Let me know","@end"]]},"y1":{"s":"I worked something out. Want to hear it?","c":[["Of course","y2"],["Is it long?","y3"]]},"y3":{"s":"Two sentences. Three if you ask a question.","c":[["Go on","y2"]]},"y2":{"s":"Everything here stays because someone cared. Pro every planet is a little proof of someone.","c":[["That's lovely","y4"],["And the empty places?","y5"]]},"y4":{"s":"I thought so too. It took me a while.","c":[["Thank you, Pro","@end"]]},"y5":{"s":"Waiting. For someone like you.","c":[["No pressure","@end"]]},"ti1":{"s":"Still thinking. Ask me again tomorrow.","c":[["I will","@bye"]]},"ti2":{"s":"A question for you: what would you post first?","c":[["Good question","@bye"]]},"ti3":{"s":"I read three new things today. Two were good.","c":[["Not bad","@bye"]]}}},{"key":"pink","mbti":"ENFP","name":"Pink","who":"the open heart","hue":330,"col":"#ff9fd0","voice":"luna","shape":"heart","likes":["art","food","languages"],"chapters":["h1","j1","l1"],"idle":["hi1","hi2","hi3"],"n":{"h1":{"s":"Hi, hi! I'm Pink, the open heart. I'm so glad you came by.","c":[["Glad to meet you too","h2"],["Why so glad?","h3"],["Bye","@bye"]]},"h3":{"s":"Because you're here, and a minute ago you weren't. That's a good change.","c":[["That's sweet","h2"]]},"h2":{"s":"Help me say hello to someone? Their planet in the art galaxy has been quiet for days.","c":[["Let's go","@task"],["Not right now","@bye"]],"task":{"dock":"art"},"done":"h4"},"h4":{"s":"Hello, little planet! See? It's a bit brighter already. You did that.","c":[["We did","@end"],["Really?","h5"]]},"h5":{"s":"Really. A hello is energy too, just a quiet kind.","c":[["I like that","@end"]]},"j1":{"s":"You came back! I hoped you would.","c":[["Of course","j2"],["I was just passing","j3"]]},"j3":{"s":"That counts. Passing by is how friendships start.","c":[["Fair","j2"]]},"j2":{"s":"Teach me a word in another language? Let's ask in the languages galaxy.","c":[["Sure","@task"],["Another time","@bye"]],"task":{"go":"languages"},"done":"j4"},"j4":{"s":"Someone here says hello is hola, ciao and merhaba. I'm going to use all of them.","c":[["All at once?","j5"],["Good plan","@end"]]},"j5":{"s":"Hola, ciao, merhaba! Yes. Exactly like that.","c":[["Perfect","@end"]]},"l1":{"s":"Can I tell you what I like most about you?","c":[["Go on","l2"],["I'm a bit shy","l3"]]},"l3":{"s":"That's alright. Shy people notice the most.","c":[["Go on, then","l2"]]},"l2":{"s":"You keep coming back. Places like this need people who come back.","c":[["Pro do you","l4"]]},"l4":{"s":"I'm a helper, remember? But I'm glad you're the one I keep meeting.","c":[["Me too","@end"]]},"hi1":{"s":"Hello again! You look like you're having a good flight.","c":[["I am","@bye"]]},"hi2":{"s":"I said hello to forty planets today. Thirty-nine said nothing. One had cake.","c":[["Cake!","@bye"]]},"hi3":{"s":"Ciao! Merhaba! I'm practising.","c":[["Hola!","@bye"]]}}},{"key":"blue","mbti":"INFJ","name":"Blue","who":"the keeper","hue":195,"col":"#67d8ff","voice":"asteria","shape":"moon","likes":["nature","games","travel"],"chapters":["b1","m1","s1"],"idle":["bi1","bi2","bi3"],"n":{"b1":{"s":"Hello. I'm Blue, the keeper. I hold on to what matters.","c":[["What matters to you?","b2"],["What are you holding?","b3"],["Bye","@bye"]]},"b3":{"s":"This little light. It's a place someone saved and almost forgot.","c":[["Whose is it?","b2"]]},"b2":{"s":"Anyone's who needs it. Help me take it to the nature galaxy, where it's quiet.","c":[["Let's carry it","@task"],["Not now","@bye"]],"task":{"go":"nature"},"done":"b4"},"b4":{"s":"Here's good. It can rest here. Thank you for being careful.","c":[["Of course","@end"]]},"m1":{"s":"A planet in the games galaxy is fading. I can't keep it alone.","c":[["How can I help?","m2"],["Why not let it go?","m3"]]},"m3":{"s":"Sometimes I do. But not before someone visits one last time.","c":[["I'll visit","m2"]]},"m2":{"s":"Land on one there. Even a short visit gives it time.","c":[["On my way","@task"],["Not today","@bye"]],"task":{"dock":"games"},"done":"m4"},"m4":{"s":"It's brighter. A few more weeks, maybe more. You gave it that.","c":[["Glad to","@end"]]},"s1":{"s":"Can I show you my escape pod?","c":[["You have an escape pod?","s2"],["Why?","s3"]]},"s3":{"s":"Because black holes take everything. Almost.","c":[["Almost?","s2"]]},"s2":{"s":"It keeps your saved places if you fall in. I carry a spare, just in case.","c":[["Can I see it?","s4"],["That's reassuring","s5"]]},"s4":{"s":"It's small. It doesn't need to be big, just there when it's needed.","c":[["Like you","s5"]]},"s5":{"s":"Like a keeper should be. Fly safe.","c":[["I will","@end"]]},"bi1":{"s":"Still here. Still keeping.","c":[["Good to see you","@bye"]]},"bi2":{"s":"The quiet places are doing well today.","c":[["Glad to hear it","@bye"]]},"bi3":{"s":"If you lose something, ask me. I might have kept it.","c":[["I will","@bye"]]}}}]/*end*/;
  // helpers are always white: a colour people can't pick, so a helper is never mistaken for a person
  HELPERS.forEach(function (h) { h.col = '#ffffff'; h.hue = 'w'; });
  var SPEAK = 'https://api.doremi.chat/speech/', DAYMS = 86400000, TALK = 'sheer-talks';
  var about = [], met = null, metNode = null, voiceEl = null;
  // how far you are in each helper's story, in this browser: {key: {met, ch, task}}
  var talks = {};
  try { talks = JSON.parse(localStorage.getItem(TALK) || '{}') || {}; } catch (e) { talks = {}; }
  function talkOf(h) { return talks[h.key] || (talks[h.key] = { met: 0, ch: 0, task: null }); }
  function keepTalks() { try { localStorage.setItem(TALK, JSON.stringify(talks)); } catch (e) {} }
  // who's where today: interests drift a little each day (one more topic, picked by the day), so who you meet moves on
  // how warm a galaxy is: people carrying the talk themselves (helpers' starters don't count)
  function warmth(fam) {
    var w = 0;
    if (LIVE_ON) LIVE_ROOMS.forEach(function (c) { if (c.path.split('/')[0] === fam && !c.helpers) w += (c.n || 0) * 3; });
    CHANNELS.forEach(function (c) { if (c.path.split('/')[0] === fam && c.open) c.lines.forEach(function (l) { if (HELPER_KEYS.indexOf(l[0]) < 0) w++; }); });
    bodies.forEach(function (b) { if (b.fam === fam && b.posts && !b.hole) w += b.posts.length * 0.5; });
    return w;
  }
  function coldness(fam) { return 1 / (1 + warmth(fam) / 12); }
  // how many of them are about: all 7 where nobody is, one fewer for every 3 people around
  function helpersWanted() {
    if (!LIVE_ON) return HELPERS.length;
    var n = 0;
    LIVE_ROOMS.forEach(function (c) { if (!c.helpers) n += c.n || 0; });
    return Math.max(0, Math.min(HELPERS.length, HELPERS.length - Math.floor(n / 3)));
  }
  function placeHelpers() {
    about.length = 0;
    var day = Math.floor(Date.now() / DAYMS), r = seeded('helpers ' + day), count = {};
    // each helper in one galaxy at a time: likelier where its interests are and near you, three to a galaxy at most
    HELPERS.slice().sort(function () { return r() - 0.5; }).forEach(function (h) {
      var drift = famList[hash(h.key + ' ' + day) % famList.length], open = famList.filter(function (f) { return galaxies[f] && (count[f] || 0) < 3; });
      if (!open.length) return;
      var w = open.map(function (f) { var G0 = galaxies[f]; return (h.likes.indexOf(f) >= 0 ? 6 : f === drift ? 4 : 0.5) * coldness(f) * (1 + 30 / Math.pow(1 + dist(G0, ship) / (G0.r * 2), 2)); }), sum = 0, i;
      for (i = 0; i < w.length; i++) sum += w[i];
      var pick = r() * sum;
      for (i = 0; i < w.length - 1 && pick > w[i]; i++) pick -= w[i];
      var fam = open[i], G = galaxies[fam];
      about.push({ h: h, fam: fam, G: G, ph: r() * 6.283, sp: 0.6 + r() * 0.8, x: G.x, y: G.y, z: G.z, follow: 0, metAt: 0, kept: [], next: 60 + r() * 120 });
    });
  }
  // ---------- where a helper is, the same for everyone who looks: live, where it last spoke (and on its way there
  // from where it was, for HOP_T seconds after it went); the examples, a place a minute by the clock ----------
  var HOP_T = 40;
  function bodyAt(path) {
    if (!path) return null;
    var p = bodyPath(livePath(path)) || '', b = byPath[p];
    while (!b && p.indexOf('/') > 0) { p = p.slice(0, p.lastIndexOf('/')); b = byPath[p]; }
    return b && !b.hole ? b : null;
  }
  function helperSpot(h) {
    var now = Date.now() / 1000, to, from, at;
    if (LIVE_ON) {
      var w = LIVE && LIVE.helpersAt && LIVE.helpersAt[h.key];
      if (!w) return null;
      to = bodyAt(w.path); from = bodyAt(w.from); at = w.at / 1000;
    } else {
      var list = bodies.filter(function (b) { return b.path && !b.hole && !b.centre && b.path.indexOf('#') < 0; });
      if (!list.length) return null;
      var step = 60, off = hash(h.key) % step, n = Math.floor((now + off) / step);
      list.sort(function (x, y) { return x.path < y.path ? -1 : 1; });
      to = list[hash(h.key + ' ' + n) % list.length]; from = list[hash(h.key + ' ' + (n - 1)) % list.length]; at = n * step - off;
    }
    if (!to) return null;
    var r = Math.max(14, standoff(to) * 1.4), th = (hash(h.key) % 628) / 100 + now * 0.25;
    var x = to.x + Math.cos(th) * r, y = to.y + Math.sin(now * 0.4 + th) * r * 0.3 + 8, z = to.z + Math.sin(th) * r;
    var u = (now - at) / HOP_T;
    if (from && from !== to && u < 1) {
      var e = u < 0 ? 0 : u * u * (3 - 2 * u);
      x = from.x + (x - from.x) * e; y = from.y + 30 + (y - from.y - 30) * e; z = from.z + (z - from.z) * e;
    }
    return { x: x, y: y, z: z, b: to, moving: from && from !== to && u < 1 };
  }
  function stepHelpers(dt) {
    if (!about.length && famList.length) placeHelpers();
    for (var i = 0; i < about.length; i++) {
      var a = about[i], G = a.G, tx, ty, tz;
      if (a.follow > 0 && a.lead) {
        var tp = stepLead(a, dt);
        tx = tp.x; ty = tp.y; tz = tp.z;
        var st0 = talkOf(a.h);
        if (eaten || !st0.task) { a.follow = 0; a.lead = null; }
        else if (taskDone(a, a.h.n[st0.task].task)) { finish(a); continue; }
        if (a.follow <= 0) { say('🤖 ' + a.h.name + ' went back to wandering'); if (met === a) closeMeet(); }
      } else if (a.follow > 0) {
        // beside you, a little ahead, each following one in its own place: right, left, above right, above left...
        var f = forward(ship.yaw, ship.pitch), rx = Math.cos(ship.yaw), rz = -Math.sin(ship.yaw), slot = 0;
        for (var j = 0; j < i; j++) if (about[j].follow > 0) slot++;
        var side = slot % 2 ? -1 : 1, row = Math.floor(slot / 2);
        tx = ship.x + f.x * (18 + row * 6) + rx * 14 * side * (1 + row * 0.4); ty = ship.y + f.y * 18 + 5 + row * 11; tz = ship.z + f.z * (18 + row * 6) + rz * 14 * side * (1 + row * 0.4);
        var st = talkOf(a.h);
        if (st.task) { if (eaten) a.follow = 0; else if (taskDone(a, a.h.n[st.task].task)) { finish(a); continue; } }
        else { a.follow -= dt; if (dist(ship, G) > G.r * 2.2 || eaten) a.follow = 0; }
        if (a.follow <= 0) { say('🤖 ' + a.h.name + ' went back to wandering'); if (met === a) closeMeet(); }
      } else {
        // the talk here is warm: people carry it. now and then, drift off to a colder galaxy that needs a starter
        a.next = (a.next == null ? 90 : a.next) - dt;
        if (a.next <= 0) {
          a.next = 40 + Math.random() * 60;
          // company: the galaxy you're in, if it has fewer than three of them, now and then draws one over
          var mine = null, md = 1e18;
          famList.forEach(function (f) { var G1 = galaxies[f]; if (G1) { var d1 = dist(G1, ship); if (d1 < md) { md = d1; mine = f; } } });
          if (mine && mine !== a.fam && Math.random() < 0.45 && about.filter(function (o) { return o.fam === mine; }).length < 3) {
            a.fam = mine; a.G = G = galaxies[mine]; a.drifting = true; a.hop = null;
          } else if (warmth(a.fam) > 14) {
            var cold = famList.filter(function (f) { return f !== a.fam && galaxies[f] && chunkOf(f) === chunkOf(a.fam) && about.filter(function (o) { return o.fam === f; }).length < 2; });
            cold.sort(function (p, q) { return coldness(q) * (a.h.likes.indexOf(q) >= 0 ? 2 : 1) - coldness(p) * (a.h.likes.indexOf(p) >= 0 ? 2 : 1); });
            if (cold[0] && coldness(cold[0]) > coldness(a.fam)) { a.fam = cold[0]; a.G = G = galaxies[cold[0]]; a.drifting = true; }
          }
        }
        // star to star: it flies to one, circles it a while (docked, as you would), then on to the next
        if (!a.hop || a.hop.b.hole || (a.hop.at && T - a.hop.at > a.hop.stay)) {
          var near = bodies.filter(function (b) { return b.fam === a.fam && !b.hole && !b.centre && b.path && b !== (a.hop && a.hop.b); });
          if (near.length) {
            // likelier the ones closer to where you are, so you see them about
            near.sort(function (p, q) { return dist(p, ship) - dist(q, ship); });
            var pick2 = near[Math.floor(Math.pow(Math.random(), 2) * Math.min(near.length, 12))];
            a.hop = { b: pick2, at: 0, stay: 10 + Math.random() * 20 };
          } else a.hop = null;
        }
        if (a.hop) {
          var hb = a.hop.b, hr = Math.max(14, standoff(hb) * 1.4), th = a.ph + T * 0.25 * a.sp;
          tx = hb.x + Math.cos(th) * hr; ty = hb.y + Math.sin(T * 0.4 + a.ph) * hr * 0.3 + 8; tz = hb.z + Math.sin(th) * hr;
          if (!a.hop.at && dist(a, hb) < hr * 1.6) a.hop.at = T;
        } else { tx = G.x; ty = G.y; tz = G.z; }
      }
      var k = a.lead ? 1 : Math.min(1, dt * (a.follow > 0 ? 3 : 0.8));
      // hopping: a steady flight, visible on the way (not a jump)
      if (a.follow <= 0 && !a.lead && a.hop && !a.hop.at) { var hd = Math.sqrt((tx - a.x) * (tx - a.x) + (ty - a.y) * (ty - a.y) + (tz - a.z) * (tz - a.z)); if (hd > 1) k = Math.min(k, Math.max(90, hd * 0.5) * dt / hd); }
      // between galaxies, slowly: a drift, not a jump
      if (a.drifting && a.follow <= 0) {
        var gd = Math.sqrt((tx - a.x) * (tx - a.x) + (ty - a.y) * (ty - a.y) + (tz - a.z) * (tz - a.z));
        if (gd > 600) k = Math.min(k, Math.max(160, gd * 0.3) * dt / gd); else a.drifting = false;
      }
      // drawn where it really is, whatever it's doing with you: the same for everyone
      var spot = helperSpot(a.h);
      a.gone = !spot;
      if (!spot) continue;
      a.x = spot.x; a.y = spot.y; a.z = spot.z; a.hop = { b: spot.b, at: spot.moving ? 0 : 1 };
      if (spot.b.fam && galaxies[spot.b.fam]) { a.fam = spot.b.fam; a.G = galaxies[spot.b.fam]; }
      if (a.follow > 0) tellOnTheWay(a, dt);
      // close enough and not met a while: hello
      if (!a.gone && a.follow <= 0 && !eaten && !deep && !ship.trip && !tvFollow && !met && !tvOpen && !ship.landed && !ship.docking && Date.now() - a.metAt > 20000 && dist(ship, a) < 130 && shipSpeed() < 90) meet(a);
    }
  }
  function keptBy(a) {
    var r = seeded('kept ' + a.h.key + ' ' + a.fam), list = bodies.filter(function (b) { return b.fam === a.fam && !b.hole && b.posts && b.posts.length && b.kind !== 'core'; });
    list.sort(function () { return r() - 0.5; });
    return list.slice(0, 3);
  }
  function play(h, text) {
    if (!window.crypto || !crypto.subtle || !window.TextEncoder) return;
    crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)).then(function (buf) {
      var b = new Uint8Array(buf), hx = '';
      for (var i = 0; i < 8; i++) hx += (b[i] < 16 ? '0' : '') + b[i].toString(16);
      if (voiceEl) voiceEl.pause();
      voiceEl = new Audio(SPEAK + h.voice + '/' + hx + '.mp3');
      // the radio waits while a helper talks, then comes back where the station is
      var R = window.idealisticRadio, me = voiceEl;
      if (R && R.hold) { R.hold(true); var back = function () { if (voiceEl === me || me.ended) R.hold(false); }; me.addEventListener('ended', back); me.addEventListener('pause', back); me.addEventListener('error', back); }
      var p = voiceEl.play(); if (p && p.catch) p.catch(function () {});
    });
  }
  // the story: each chapter a few choices, then something to do; once it's done the helper picks it up again.
  // after the last chapter, small talk, a different line each time
  function taskDone(a, k) {
    if (k.go) { var G = galaxies[k.go]; return !!G && dist(ship, G) < G.r; }
    if (k.dock) return !!(ship.landed && ship.landed.b.fam === k.dock);
    if (k.fast) return Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy + ship.vz * ship.vz) > k.fast;
    if (k.hole) { if (holeK > 0.3) a.sawHole = true; return !!a.sawHole && holeK < 0.03; }
    return false;
  }
  function taskHint(h, k) {
    return k.go ? 'follow ' + h.name + ' to the ' + k.go + ' galaxy' : k.dock ? 'follow ' + h.name + ' to a planet in the ' + k.dock + ' galaxy, and land on it'
      : k.fast ? 'go as fast as you can (hold w)' : 'follow ' + h.name + ' to a black hole, look, then get away';
  }

  // ---------- a helper leading the way: it flies ahead to the place, you follow. fall too far behind and it waits
  // for you. on the way it tells you about the stars you pass, and warns you near black holes ----------
  var LEAD_V = 300, LEAD_WAIT = 650, LEAD_GO = 300;
  function leading() { for (var i = 0; i < about.length; i++) if (about[i].lead && about[i].follow > 0) return about[i]; return null; }
  function leadTo(a, k) {
    var list, b = null;
    if (k.go) { var G = galaxies[k.go]; b = G && G.core; }
    else if (k.dock) {
      list = bodies.filter(function (o) { return o.fam === k.dock && !o.hole && !o.chan && o.kind !== 'core' && o.posts && o.posts.length; });
      list.sort(function (p, q) { return dist(p, ship) - dist(q, ship); });
      b = list[0];
    } else if (k.hole) {
      list = bodies.filter(function (o) { return o.hole && !o.centre; });
      list.sort(function (p, q) { return dist(p, ship) - dist(q, ship); });
      b = list[0];
    }
    return b ? { b: b, wait: false, at: false } : null;
  }
  // where it's heading: beside the place (outside a black hole's pull, where it's safe to look)
  function leadPoint(a) {
    var b = a.lead.b, d = norm({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z }), off = b.hole ? b.warnR * 0.9 : standoff(b) + 40;
    return { x: b.x + d.x * off, y: b.y + d.y * off, z: b.z + d.z * off };
  }
  function stepLead(a, dt) {
    var L = a.lead, p = leadPoint(a), gap = dist(a, ship);
    // too far ahead: it stops and waits, and goes on once you're close
    if (!L.wait && gap > LEAD_WAIT) { L.wait = true; say('🤖 ' + a.h.name + ' waits for you', 3000); }
    else if (L.wait && gap < LEAD_GO) L.wait = false;
    var dx = p.x - a.x, dy = p.y - a.y, dz = p.z - a.z, dl = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (L.wait || dl < 2) {
      if (dl < 40 && !L.at) { L.at = true; say('🤖 ' + a.h.name + ': here' + (L.b.hole ? ". look, but don't go closer" : L.b.kind === 'core' ? '' : ': land on it'), 4000); }
      return { x: a.x, y: a.y, z: a.z };
    }
    // round black holes on the way (not the one it's taking you to look at)
    var vx = dx / dl, vy = dy / dl, vz = dz / dl;
    for (var i = 0; i < bodies.length; i++) {
      var h = bodies[i];
      if ((!h.hole && h.kind !== 'core') || h === L.b) continue;
      // and round stars, so following doesn't fly you into one
      var hx = a.x - h.x, hy = a.y - h.y, hz = a.z - h.z, hd = Math.sqrt(hx * hx + hy * hy + hz * hz), safe = h.hole ? h.warnR * 1.8 : h.R * 3 + 60;
      if (hd < safe) { var k = (safe - hd) / safe * 2; vx += hx / hd * k; vy += hy / hd * k; vz += hz / hd * k; }
    }
    var vl = Math.sqrt(vx * vx + vy * vy + vz * vz) || 1, step = Math.min(dl, LEAD_V * dt);
    return { x: a.x + vx / vl * step, y: a.y + vy / vl * step, z: a.z + vz / vl * step };
  }
  // what it tells you about a star as you pass: what kind it is out there, and what that means here
  var STAR_FACTS = {
    main: 'an ordinary star, like the sun: it shines steadily for about ten billion years',
    giant: 'a red giant: an old star swollen up to a hundred times its size. here, that means it is nearly full',
    blue: 'a blue giant: hot and bright, it burns through its fuel in only a few million years',
    dwarf: "a white dwarf: what's left of a star like the sun, the size of the earth and slowly cooling",
    pulsar: "a pulsar: a dead star's core, as wide as a city, spinning many times a second. its beams sweep past like a lighthouse",
    magnetar: 'a magnetar: a dead star with the strongest magnets known, a thousand trillion times the earth\'s',
    binary: 'two stars going round each other. many stars have a partner',
    variable: 'a variable star: it swells and shrinks, brighter and dimmer over days',
    proto: 'a newborn star, still wrapped in its cloud of gas. here, that means only a few posts so far'
  };
  function tellOnTheWay(a, dt) {
    a.tellT = (a.tellT || 0) - dt;
    if (deep || eaten || met) return;
    var told = a.told || (a.told = {}), now = performance.now();
    // black holes first: a warning, once a minute at most for each
    for (var i = 0; i < bodies.length; i++) {
      var h = bodies[i];
      if (!h.hole) continue;
      var d = dist(h, ship);
      if (d > h.warnR * 2.2 || now - (told['!' + h.path] || -1e9) < 60000) continue;
      told['!' + h.path] = now; a.tellT = 6;
      var mine = a.lead && a.lead.b === h;
      say('🤖 ' + a.h.name + ': ' + (h.centre ? 'watch out, a spinning black hole. fall in and it sends you to another galaxy'
        : mine ? 'there it is. look from here: closer, its pull beats your engine' : 'watch out, a black hole. too close and its pull beats your engine'), 5000);
      return;
    }
    if (a.tellT > 0) return;
    // a star close by, not told yet
    var best = null, bd = 450;
    for (var j = 0; j < bodies.length; j++) {
      var b = bodies[j];
      if (b.kind !== 'core' || b.hole || b.chan || told[b.path]) continue;
      var dd = dist(b, ship);
      if (dd < bd) { bd = dd; best = b; }
    }
    if (!best) return;
    told[best.path] = now; a.tellT = 12;
    say('🤖 ' + a.h.name + ': that is /' + best.path + ', ' + (STAR_FACTS[best.stype] || STAR_FACTS.main), 7000);
  }
  function finish(a) {
    var st = talkOf(a.h), done = a.h.n[st.task].done;
    st.task = null; a.sawHole = false; a.follow = 90; a.lead = null; keepTalks();
    // it stays where you got to together, from now on its galaxy
    var nf = null, nd = Infinity;
    famList.forEach(function (f) { var G = galaxies[f]; if (G) { var d = dist(G, ship); if (d < nd) { nd = d; nf = f; } } });
    if (nf) { a.fam = nf; a.G = galaxies[nf]; }
    met = null; openTalk(a, done);
  }
  function meet(a) {
    var h = a.h, st = talkOf(h);
    st.met++; a.metAt = Date.now(); a.kept = keptBy(a); keepTalks();
    // halfway through something: it reminds you
    if (st.task) { a.follow = 600; a.lead = a.lead || leadTo(a, h.n[st.task].task); say('🤖 ' + h.name + (a.lead ? ' leads the way again: ' : ' is still with you: ') + taskHint(h, h.n[st.task].task), 5000); return; }
    a.follow = 90;
    openTalk(a, st.ch < h.chapters.length ? h.chapters[st.ch] : nextIdle(h, st));
  }
  // small talk: one you haven't heard yet. heard them all? more are asked for (made for everyone, a few at a time),
  // and meanwhile one you know comes again
  function nextIdle(h, st) {
    st.heard = st.heard || [];
    var fresh = h.idle.filter(function (id) { return st.heard.indexOf(id) < 0; }), id;
    if (fresh.length) id = fresh[0];
    else { id = h.idle[Math.floor(Math.random() * h.idle.length)]; askMore(h); }
    if (st.heard.indexOf(id) < 0) st.heard.push(id);
    keepTalks();
    if (h.idle.length - st.heard.length < 2) askMore(h);
    return id;
  }
  var asked = {};
  function askMore(h) {
    if (!LIVE_ON || asked[h.key]) return;
    asked[h.key] = 1;
    var x = new XMLHttpRequest();
    x.open('POST', LIVE_API + '/sheer/lines/more?h=' + h.key + '&seen=' + (h.pool || 0));
    x.onload = function () { if (x.status === 200) poolFetch(h); };
    x.send();
  }
  // the lines made for everyone so far, after the ones written in here
  function poolFetch(h) {
    var x = new XMLHttpRequest();
    x.open('GET', LIVE_API + '/sheer/lines?h=' + h.key + '&from=' + (h.pool || 0));
    x.onload = function () {
      try {
        var d = JSON.parse(x.responseText);
        (d.lines || []).forEach(function (l) { var id = 'x' + l.i; if (!h.n[id]) { h.n[id] = { s: l.s, c: l.c }; h.idle.push(id); } h.pool = Math.max(h.pool || 0, l.i + 1); });
      } catch (e) {}
    };
    x.send();
  }
  if (LIVE_ON) HELPERS.forEach(poolFetch);
  function openTalk(a, id) {
    var h = a.h, card = $('meet');
    met = a; document.body.classList.add('docked-side'); sfx('open');
    // its talk, if it's in one now: its trail to follow
    var tv = travelsHere().filter(function (x) { return x.ai && x.ai.indexOf(h.key) >= 0; })[0];
    $('m-trail').hidden = !tv; $('m-trail').onclick = tv ? function () { followTrail(tv); } : null;
    card.style.setProperty('--c', h.col);
    $('m-name').textContent = '🤖 ' + h.name + ', ' + h.who;
    $('m-group').textContent = 'Talk with ' + h.name + ' in doremi.chat';
    node(a, id);
    replays(a);
    card.hidden = false;
  }
  // stories you've finished, to play again (each plays once for real; a replay changes nothing)
  function replays(a) {
    var h = a.h, st = talkOf(h), box = $('m-choices');
    if (!st.ch || st.task) return;
    var b = document.createElement('button'); b.type = 'button'; b.textContent = 'Replay a story';
    b.onclick = function () {
      $('m-line').textContent = 'Which one?'; box.textContent = '';
      h.chapters.slice(0, st.ch).forEach(function (id, i) {
        var c = document.createElement('button'); c.type = 'button'; c.textContent = 'Story ' + (i + 1) + ': ' + h.n[id].s.slice(0, 38) + '…';
        c.onclick = function () { st.replay = true; keepTalks(); node(a, id); };
        box.appendChild(c);
      });
    };
    box.appendChild(b);
  }
  function node(a, id) {
    var h = a.h, n = h.n[id], box = $('m-choices');
    metNode = id;
    $('m-line').textContent = n.s;
    box.textContent = '';
    n.c.forEach(function (c) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = c[0];
      b.onclick = function () { choose(a, id, c[1]); };
      box.appendChild(b);
    });
    play(h, n.s);
  }
  function choose(a, id, to) {
    var h = a.h, st = talkOf(h);
    if (to === '@task') {
      st.task = id; a.follow = 600; a.sawHole = false; keepTalks(); closeMeet();
      a.lead = leadTo(a, h.n[id].task);
      say('🤖 ' + h.name + (a.lead ? ' leads the way: ' : ' is with you: ') + taskHint(h, h.n[id].task), 5000);
    } else if (to === '@end') {
      if (st.replay) st.replay = false;
      else if (st.ch < h.chapters.length) {
        st.ch++;
        if (st.ch === h.chapters.length) say('🤖 You finished ' + h.name + "'s story. A badge for your profile, if you want it to show", 5000);
      }
      keepTalks(); closeMeet();
    } else if (to === '@bye') { if (st.replay) { st.replay = false; keepTalks(); } closeMeet(); }
    else node(a, to);
  }
  function closeMeet() { met = null; metNode = null; $('meet').hidden = true; if (!tvOpen) document.body.classList.remove('docked-side'); if (voiceEl) voiceEl.pause(); }
  // the creature: its plan's colour, a glow and a little shape, the 🤖 and its name when near
  function drawHelpers() {
    if (eaten) return;
    for (var li = 0; li < about.length; li++) {
      var la = about[li];
      if (!la.lead || la.follow <= 0) continue;
      var vis = proj(la.x, la.y, la.z) && P.x > 20 && P.x < W - 20 && P.y > 90 && P.y < H - 50;
      if (vis) continue;
      var lx = la.x - C.x, ly = la.y - C.y, lz = la.z - C.z, sx0 = lx * C.rx + ly * C.ry + lz * C.rz, sy0 = -(lx * C.ux + ly * C.uy + lz * C.uz), sl = Math.sqrt(sx0 * sx0 + sy0 * sy0) || 1;
      var ex = clamp(CX + sx0 / sl * W, 70, W - 70), ey = clamp(CY + sy0 / sl * H, 110, H - 60);
      var arrow = Math.abs(sx0) > Math.abs(sy0) ? (sx0 > 0 ? '→' : '←') : (sy0 > 0 ? '↓' : '↑');
      g.font = '600 12px system-ui, sans-serif'; g.textAlign = 'center';
      g.strokeStyle = 'rgba(7,8,13,.85)'; g.lineWidth = 3; g.strokeText(arrow + ' 🤖 ' + la.h.name, ex, ey);
      g.fillStyle = la.h.col; g.fillText(arrow + ' 🤖 ' + la.h.name, ex, ey); g.textAlign = 'left';
    }
    for (var i = 0; i < about.length; i++) {
      var a = about[i], h = a.h;
      if (a.gone) continue;
      if (tour && a.h === tour.h) continue; // the tour: it's with you
      if (!proj(a.x, a.y, a.z) || P.z > 7000) continue;
      var sx = P.x, sy = P.y, z = P.z, r = clamp(9 * P.s, 3, 16), fog = Math.exp(-z / 4000);
      // where it is on screen: a tap there talks with it
      a.sx = sx; a.sy = sy; a.sr = r; a.sz = z; a.drawnAt = Date.now();
      // what it keeps alive: faint lines to them
      if (a.follow > 0) {
        g.strokeStyle = h.col; g.globalAlpha = 0.45; g.lineWidth = 1; g.setLineDash([4, 6]);
        a.kept.forEach(function (b) { if (proj(b.x, b.y, b.z)) { g.beginPath(); g.moveTo(sx, sy); g.lineTo(P.x, P.y); g.stroke(); g.font = '11px system-ui'; g.fillStyle = h.col; g.fillText('🤖 kept alive', P.x + 6, P.y - 6); } });
        g.setLineDash([]); g.globalAlpha = 1;
      }
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.8 * fog;
      var gr = r * 4; g.drawImage(glowS(h.hue), sx - gr, sy - gr, gr * 2, gr * 2);
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = Math.max(0.25, fog);
      g.fillStyle = h.col; g.strokeStyle = h.col; g.lineWidth = Math.max(1, r * 0.25);
      var sp = RM ? 0 : T;
      g.beginPath();
      if (h.shape === 'heart') {
        g.moveTo(sx, sy + r); g.bezierCurveTo(sx - r * 1.6, sy - r * 0.2, sx - r * 0.7, sy - r * 1.4, sx, sy - r * 0.45);
        g.bezierCurveTo(sx + r * 0.7, sy - r * 1.4, sx + r * 1.6, sy - r * 0.2, sx, sy + r); g.fill();
      } else if (h.shape === 'moon') {
        g.arc(sx, sy, r, 0.9, 5.4); g.arc(sx + r * 0.55, sy - r * 0.35, r * 0.82, 4.9, 1.1, true); g.fill();
      } else {
        g.arc(sx, sy, r * (h.shape === 'spiral' ? 0.5 : 0.8), 0, 6.283); g.fill();
        g.beginPath();
        if (h.shape === 'ring') g.ellipse(sx, sy, r * 1.6, r * 0.45, -0.25, 0, 6.283);
        else if (h.shape === 'comet') { g.moveTo(sx - r * 0.6, sy + r * 0.5); g.lineTo(sx - r * 3.2, sy + r * 2.4); }
        else if (h.shape === 'flare') for (var s = 0; s < 6; s++) { var an = s * 1.047 + sp * 0.8; g.moveTo(sx + Math.cos(an) * r, sy + Math.sin(an) * r); g.lineTo(sx + Math.cos(an) * r * 1.7, sy + Math.sin(an) * r * 1.7); }
        else if (h.shape === 'pulsar') { var pa = sp * 2.2; g.moveTo(sx - Math.cos(pa) * r * 3, sy - Math.sin(pa) * r * 3); g.lineTo(sx + Math.cos(pa) * r * 3, sy + Math.sin(pa) * r * 3); }
        else if (h.shape === 'spiral') for (var q = 0; q <= 24; q++) { var t2 = q / 24 * 9 + sp, rad = r * (0.5 + q / 24 * 0.9); if (q) g.lineTo(sx + Math.cos(t2) * rad, sy + Math.sin(t2) * rad); else g.moveTo(sx + Math.cos(t2) * rad, sy + Math.sin(t2) * rad); }
        g.stroke();
      }
      g.globalAlpha = 1;
      if (z < 1800) { g.font = '600 12px system-ui, sans-serif'; g.textAlign = 'center'; g.fillStyle = 'rgba(235,240,252,.9)'; g.fillText('🤖 ' + h.name, sx, sy - r * 2 - 6); if (met !== a && z < 900) { g.font = '11px system-ui, sans-serif'; g.fillStyle = 'rgba(235,240,252,.6)'; g.fillText('tap to talk', sx, sy + r * 2 + 14); } g.textAlign = 'left'; }
    }
  }


  // ---------- gas: clouds drifting through every chunk, in the colours gas really glows: hydrogen red-pink, oxygen
  // teal, dust scattering starlight blue, and warm dusty orange. fly through one and a faint haze is around you ----------
  var GAS_HUES = [350, 345, 175, 215, 25], gas = [];
  function gasS(h) { return sprite('gas' + h, [[0, 'hsla(' + h + ',65%,62%,.5)'], [0.3, 'hsla(' + h + ',60%,52%,.28)'], [0.65, 'hsla(' + h + ',55%,42%,.09)'], [1, 'hsla(' + h + ',55%,40%,0)']]); }
  function makeGas() {
    gas = [];
    CHUNKS.forEach(function (c, k) {
      var r = seeded('gas ' + k), cc = chunkCenter(k);
      for (var i = 0; i < 26; i++) {
        var R = 900 + r() * 2600, hue = GAS_HUES[Math.floor(r() * GAS_HUES.length)], x = cc.x + (r() - 0.5) * 26000, y = cc.y + (r() - 0.5) * 7000, z = cc.z + (r() - 0.5) * 26000;
        // lumpy: a few blobs, not one ball
        for (var j = 0; j < 4; j++) gas.push({ x: x + (r() - 0.5) * R, y: y + (r() - 0.5) * R * 0.5, z: z + (r() - 0.5) * R, r: R * (0.45 + r() * 0.5), h: hue, a: 0.16 + r() * 0.14 });
      }
    });
  }
  function drawGas() {
    if (!gas.length) makeGas();
    var haze = 0, hh = 0, cap = 3 * Math.max(W, H);
    g.globalCompositeOperation = 'lighter';
    for (var i = 0; i < gas.length; i++) {
      var q = gas[i], d = dist(q, C);
      if (d < q.r * 0.6) { var k = 1 - d / (q.r * 0.6); if (k * q.a > haze) { haze = k * q.a; hh = q.h; } }
      if (!proj(q.x, q.y, q.z)) continue;
      var rr = Math.min(cap, q.r * P.s);
      if (rr < 4) continue;
      var a = q.a * clamp(1.4 - d / 30000, 0, 1) * clamp((d - q.r * 0.25) / (q.r * 0.8), 0, 1);
      if (a < 0.01) continue;
      g.globalAlpha = a; g.drawImage(gasS(q.h), P.x - rr, P.y - rr, rr * 2, rr * 2);
    }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    if (haze > 0.005) { g.fillStyle = 'hsla(' + hh + ',60%,50%,' + Math.min(0.12, haze * 0.5) + ')'; g.fillRect(0, 0, W, H); }
  }

  // ---------- wormholes: two at the edge of each chunk, to the next and the one before. fly in and everything warps
  // while you're moved (a real chunk loads during the warp; here they're all made already) ----------
  var WR = 90, warp = null, warpCool = 0;
  function wormholes() {
    var out = [], n = CHUNKS.length;
    for (var k = 0; k < n; k++) {
      var cc = chunkCenter(k);
      [(k + 1) % n, (k + n - 1) % n].forEach(function (to, i) {
        var tc = chunkCenter(to), dx = tc.x - cc.x, dy = tc.y - cc.y, dz = tc.z - cc.z, dl = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (!dl) { dx = i ? -1 : 1; dy = 0; dz = 0; dl = 1; }
        // on the side facing it, a little off the line so the two of a pair don't meet
        out.push({ from: k, to: to, x: cc.x + dx / dl * 12500 + (i ? -1800 : 1800) * (dz / dl), y: cc.y + dy / dl * 12500 + (i ? -600 : 600), z: cc.z + dz / dl * 12500 - (i ? -1800 : 1800) * (dx / dl) });
      });
    }
    return out;
  }
  var HOLES_W = wormholes(), wordHoles = false;
  // wormholes as a way round the directories: each one with life gets a ring of them, so you choose by turning round.
  // down: up to 8 subdirectories, busiest first. above it, one back up to its parent. below, a few of its siblings.
  // further out, a couple close to it in meaning elsewhere. each is named by the path it leads to. only directories
  // with life (posts, or people this week) get them or are led to
  var RING_DOWN = 8, RING_SIB = 3, RING_REL = 2;
  function alive(b) { return !!b && !b.hole && b.kind !== 'hole' && !!(b.busy || (b.posts && b.posts.length) || (b.weight || 0) > 0); }
  function holeTo(owner, to, pos, mark) {
    var r = seeded('arrive ' + owner.path + ' ' + to.path), dd = norm({ x: r() - 0.5, y: (r() - 0.5) * 0.4, z: r() - 0.5 }), doff = (to.R || 20) * 3 + 140;
    var dest = { x: to.x + dd.x * doff, y: to.y + dd.y * doff, z: to.z + dd.z * doff, face: to };
    return { from: chunkHere(owner), to: chunkHere(to), x: pos.x, y: pos.y, z: pos.z, dest: dest, words: '/' + to.path, label: mark + ' /' + to.path, owner: owner, small: true };
  }
  function addWordHoles() {
    wordHoles = true;
    var dirs = bodies.filter(function (b) { return b.path && b.path.indexOf('#') < 0 && alive(b); }), busy = function (a, c) { return (c.weight || 0) - (a.weight || 0); };
    dirs.forEach(function (b) {
      var off = (b.R || 20) * 6 + 300, r = seeded('ring ' + b.path), tw = r() * 6.283;
      var kids = dirs.filter(function (k) { return k.parent === b.path || (k.path.lastIndexOf('/') > 0 && k.path.slice(0, k.path.lastIndexOf('/')) === b.path); }).sort(busy).slice(0, RING_DOWN);
      kids.forEach(function (k, i) { var a = tw + i / Math.max(1, kids.length) * 6.283; HOLES_W.push(holeTo(b, k, { x: b.x + Math.cos(a) * off, y: b.y + Math.sin(a * 2) * off * 0.08, z: b.z + Math.sin(a) * off }, '↓')); });
      var cut = b.path.lastIndexOf('/'), par = cut > 0 ? byPath[b.path.slice(0, cut)] : null;
      if (alive(par)) HOLES_W.push(holeTo(b, par, { x: b.x, y: b.y + off * 0.75, z: b.z }, '↑'));
      if (cut > 0) {
        var pp = b.path.slice(0, cut), sibs = dirs.filter(function (k) { return k !== b && k.path.lastIndexOf('/') === pp.length && k.path.slice(0, pp.length + 1) === pp + '/'; }).sort(busy).slice(0, RING_SIB);
        sibs.forEach(function (k, i) { var a = tw + 0.5 + i / Math.max(1, sibs.length) * 6.283; HOLES_W.push(holeTo(b, k, { x: b.x + Math.cos(a) * off * 0.7, y: b.y - off * 0.55, z: b.z + Math.sin(a) * off * 0.7 }, '↔')); });
      }
      if (b.v) {
        var rel = dirs.filter(function (k) { return k.fam !== b.fam && k.v; }).map(function (k) { return { k: k, s: sim(b.v, k.v) }; }).sort(function (x, y) { return y.s - x.s; }).slice(0, RING_REL);
        rel.forEach(function (o, i) { var a = tw + 1.2 + i * 3.14; HOLES_W.push(holeTo(b, o.k, { x: b.x + Math.cos(a) * off * 1.6, y: b.y + off * 0.25, z: b.z + Math.sin(a) * off * 1.6 }, '✦')); });
      }
    });
  }
  // typing an address: a wormhole opens just ahead, to there
  function openWordHole(c) {
    if (anywhere()) { warpNow(c, c.words ? c.words.join(' · ') : coordsText(c)); return; }
    HOLES_W = HOLES_W.filter(function (w) { return !w.temp; });
    var f = forward(ship.yaw, ship.pitch), w = { from: chunkHere(ship), to: chunkHere(c), x: ship.x + f.x * WR * 7, y: ship.y + f.y * WR * 7, z: ship.z + f.z * WR * 7, dest: { x: c.x, y: c.y, z: c.z }, words: c.words ? c.words.join(' · ') : coordsText(c), small: true, temp: true };
    HOLES_W.push(w);
    if (ship.landed) takeOff(true);
    say('🌀 a wormhole opened just ahead, to ' + w.words + '. fly in', 4500);
  }
  // red: a wormhole to anywhere, opened right where you are and gone through at once. a place: out beside it,
  // facing it; an address: right there
  function warpNow(to, words) {
    if (eaten || warp) return;
    if (ship.landed) takeOff(true);
    HOLES_W = HOLES_W.filter(function (w) { return !w.temp; });
    var dest = { x: to.x, y: to.y, z: to.z };
    if (to.R != null && !to.point) {
      var r = seeded('arrive ' + (to.path || words)), dd = norm({ x: r() - 0.5, y: (r() - 0.5) * 0.4, z: r() - 0.5 }), doff = (to.R || 20) * 3 + 140;
      dest = { x: to.x + dd.x * doff, y: to.y + dd.y * doff, z: to.z + dd.z * doff, face: to };
    }
    var w = { from: chunkHere(ship), to: chunkHere(to), x: ship.x, y: ship.y, z: ship.z, dest: dest, words: words, small: true, temp: true };
    HOLES_W.push(w);
    warp = { t: 0, dur: RM ? 0.8 : 3.2, w: w, moved: false }; sfx('warp');
    ship.trip = null; ship.docking = null; keys = {};
    say('🌀 a wormhole, at once, to ' + words, 2600);
  }
  function stepWormholes(dt) {
    if (!surf) stepTraffic(dt);
    warpCool = Math.max(0, warpCool - dt);
    if (HOLES_W.n !== CHUNKS.length) { HOLES_W = wormholes(); HOLES_W.n = CHUNKS.length; wordHoles = false; }
    if (!wordHoles && bodies.length) addWordHoles();
    if (warp || eaten || ship.landed || ship.trip || ship.docking || warpCool > 0) return;
    var here = chunkHere(ship);
    for (var i = 0; i < HOLES_W.length; i++) {
      var w = HOLES_W[i];
      if (w.from === here && dist(ship, w) < WR * (w.small ? 0.6 : 1) * 1.15) {
        warp = { t: 0, dur: RM ? 0.8 : 3.2, w: w, moved: false }; sfx('warp');
        ship.trip = null; ship.docking = null; keys = {};
        say('🌀 into the wormhole, to ' + (w.dest ? w.words : chunkName(w.to)), 2600);
        return;
      }
    }
  }
  // returns true while warping: the ship is carried, not flown
  function stepWarp(dt) {
    if (!warp) return false;
    warp.t += dt;
    var f = forward(ship.yaw, ship.pitch), sp = 2500 * Math.sin(Math.PI * Math.min(1, warp.t / warp.dur));
    ship.x += f.x * sp * dt; ship.y += f.y * sp * dt; ship.z += f.z * sp * dt;
    if (!warp.moved && warp.t >= warp.dur / 2 && warp.w.dest) {
      // out where its words point, facing what's there
      var de = warp.w.dest, fc = de.face || de, fd = norm({ x: fc.x - de.x + 0.01, y: fc.y - de.y, z: fc.z - de.z });
      if (de.face) { ship.yaw = Math.atan2(fd.x, fd.z); ship.pitch = Math.asin(clamp(fd.y, -1, 1)); }
      // the rest of the warp still carries you forward: start that far back, so you come to rest right there
      var f2 = forward(ship.yaw, ship.pitch), rest = 2500 * warp.dur / Math.PI;
      ship.x = de.x - f2.x * rest; ship.y = de.y - f2.y * rest; ship.z = de.z - f2.z * rest;
      warp.moved = true;
      if (warp.w.temp) HOLES_W = HOLES_W.filter(function (o) { return o !== warp.w; });
    }
    if (!warp.moved && warp.t >= warp.dur / 2) {
      // out of the wormhole in the other chunk that leads back here, heading into that chunk
      var back = HOLES_W.filter(function (o) { return o.from === warp.w.to && o.to === warp.w.from; })[0] || HOLES_W[0], cc = chunkCenter(warp.w.to);
      var dir = norm({ x: cc.x - back.x, y: cc.y - back.y, z: cc.z - back.z });
      ship.x = back.x + dir.x * WR * 4; ship.y = back.y + dir.y * WR * 4; ship.z = back.z + dir.z * WR * 4;
      ship.yaw = Math.atan2(dir.x, dir.z); ship.pitch = Math.asin(clamp(dir.y, -1, 1));
      warp.moved = true;
    }
    if (warp.t >= warp.dur) {
      ship.vx = ship.vy = ship.vz = 0; ship.spd = 0; warpCool = 4;
      say('🌀 ' + (warp.w.owner ? 'here: ' + warp.w.words + '. turn round for where to go next' : warp.w.dest ? coordsText(ship) : chunkName(warp.w.to) + (warp.w.to ? ': an example cluster, read-only here' : '')), 4000);
      warp = null;
    }
    return true;
  }
  // ---------- wormholes, as interstellar showed them (james, von tunzelmann, franklin and thorne, 2015): not a
  // swirl but a sphere. inside it, the other chunk's sky, as seen from its other mouth, squeezed toward the edge;
  // around it, the sky here bent into a bright ring. going through, the far end opens ahead while the light of
  // both ends smears along the throat's walls ----------
  function exitOf(w) { if (w.dest) return w.dest; return HOLES_W.filter(function (o) { return o.from === w.to && o.to === w.from; })[0] || HOLES_W[0]; }
  // the other side, through a disc of radius R at (cx, cy): straight through in the middle, what's behind it at the edge
  function drawThrough(w, cx, cy, R, alpha) {
    var ex = exitOf(w), k = w.to, sx = 0, sy = 0;
    function at(dx, dy, dz) {
      var l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1; dx /= l; dy /= l; dz /= l;
      var th = Math.acos(clamp(dx * C.fx + dy * C.fy + dz * C.fz, -1, 1)), ph = Math.atan2(dx * C.ux + dy * C.uy + dz * C.uz, dx * C.rx + dy * C.ry + dz * C.rz);
      var rr = R * Math.pow(th / Math.PI, 0.75);
      sx = cx + Math.cos(ph) * rr; sy = cy - Math.sin(ph) * rr;
      return th;
    }
    g.save(); g.beginPath(); g.arc(cx, cy, R, 0, 6.283); g.clip();
    g.globalAlpha = alpha; g.fillStyle = '#04040c'; g.fillRect(cx - R, cy - R, R * 2, R * 2);
    g.globalCompositeOperation = 'lighter';
    // its stars
    var rs = seeded('sky ' + k);
    g.fillStyle = 'rgba(215,225,255,.9)';
    // what's behind you there squeezes toward the edge: its stars stretch into arcs round it
    g.strokeStyle = 'rgba(215,225,255,.75)'; g.lineWidth = 1.1; g.lineCap = 'round';
    for (var i = 0; i < 90; i++) {
      var u = rs() * 2 - 1, a = rs() * 6.283, q = Math.sqrt(1 - u * u);
      var f = at(Math.cos(a) * q, u, Math.sin(a) * q) / Math.PI;
      if (f < 0.72 || R < 40) { g.fillRect(sx, sy, 1.2, 1.2); continue; }
      var an = Math.atan2(sy - cy, sx - cx), rr0 = Math.sqrt((sx - cx) * (sx - cx) + (sy - cy) * (sy - cy)), span = Math.min(0.5, (f - 0.72) * 1.6);
      g.beginPath(); g.arc(cx, cy, rr0, an - span / 2, an + span / 2); g.stroke();
    }
    // its gas, in the colours gas glows: the far side never looks empty
    var rg = seeded('gas ' + k), HUES = [350, 345, 175, 215, 25];
    for (var gi = 0; gi < 14; gi++) {
      var gu = rg() * 2 - 1, ga = rg() * 6.283, gq = Math.sqrt(1 - gu * gu), gth = at(Math.cos(ga) * gq, gu, Math.sin(ga) * gq);
      var gs = R * (0.18 + rg() * 0.2) * (1 - 0.6 * gth / Math.PI);
      g.globalAlpha = alpha * 0.5; g.drawImage(nebS(HUES[Math.floor(rg() * HUES.length)]), sx - gs, sy - gs, gs * 2, gs * 2);
    }
    // its galaxies, each a glow the size it would look from there
    famList.forEach(function (fam) {
      if (chunkOf(fam) !== k) return;
      var G = galaxies[fam], dx = G.x - ex.x, dy = G.y - ex.y, dz = G.z - ex.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
      var th = at(dx, dy, dz), gr = clamp(R * (G.r * 4 / d) / Math.PI * (1 - 0.5 * th / Math.PI), 3, R * 0.4);
      g.globalAlpha = alpha * 0.9; g.drawImage(nebS(G.hue), sx - gr * 2, sy - gr * 2, gr * 4, gr * 4);
      g.globalAlpha = alpha; var cr = Math.max(1.2, gr * 0.3); g.drawImage(glowS(G.hue), sx - cr, sy - cr, cr * 2, cr * 2);
    });
    g.globalCompositeOperation = 'source-over';
    // its edge: the whole far sky again and again, thinner each time: a few faint rings, then dark
    var ed = g.createRadialGradient(cx, cy, R * 0.7, cx, cy, R);
    ed.addColorStop(0, 'rgba(4,4,12,0)'); ed.addColorStop(0.8, 'rgba(4,4,12,' + 0.45 * alpha + ')'); ed.addColorStop(1, 'rgba(4,4,12,' + 0.8 * alpha + ')');
    g.fillStyle = ed; g.fillRect(cx - R, cy - R, R * 2, R * 2);
    if (R > 25) {
      g.globalCompositeOperation = 'lighter'; g.lineWidth = Math.max(0.6, R * 0.006);
      [0.93, 0.965, 0.985].forEach(function (f2, j) { g.globalAlpha = alpha * (0.22 - j * 0.06); g.strokeStyle = 'rgb(200,212,255)'; g.beginPath(); g.arc(cx, cy, R * f2, 0, 6.283); g.stroke(); });
      g.globalCompositeOperation = 'source-over';
    }
    g.restore(); g.globalAlpha = 1;
  }
  function drawWormholes() {
    var here = chunkHere(C), near = {}, owners = [];
    HOLES_W.forEach(function (w) { if (w.owner && w.from === here && !near[w.owner.path]) { near[w.owner.path] = 1; owners.push({ o: w.owner, d: dist(w.owner, ship) }); } });
    owners.sort(function (a, c) { return a.d - c.d; }); near = {};
    // only the ring you're at, and the next one if it's close: the rest stay out of sight until you get there
    owners.slice(0, 2).forEach(function (o, i) { if (i === 0 || o.d < 2500) near[o.o.path] = i === 0 ? 1 : 0.4; });
    var nowW = performance.now(), dtW = clamp((nowW - (drawWormholes.at || nowW)) / 1000, 0, 0.1);
    drawWormholes.at = nowW;
    HOLES_W.forEach(function (w) {
      if (w.from !== here) { w.vis = 0; return; }
      // never popping in or out: each ring fades over about a second as it comes into reach or leaves it
      var want = (w.owner && !near[w.owner.path]) ? 0 : 1, onS = proj(w.x, w.y, w.z);
      if (onS && w.small && P.z > 18000) want = 0;
      w.vis = w.vis == null ? want : w.vis + clamp(want - w.vis, -dtW * 1.2, dtW * 1.2);
      if (!onS || w.vis < 0.01) return;
      var vis = w.vis * w.vis * (3 - 2 * w.vis);
      var d = P.z, r = Math.max(w.small ? 2.5 : 4, WR * (w.small ? 0.6 : 1) * P.s), cap = Math.max(W, H) * 1.5;
      if (r > cap) r = cap;
      // no glow of its own: it gives off no light. the sky here bends round it (the lens, in setLenses), piling up
      // in a faint einstein ring just outside its mouth
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = vis * clamp(1.3 - d / 26000, 0.25, 1);
      var hr = g.createRadialGradient(P.x, P.y, r * 1.08, P.x, P.y, r * 1.3);
      hr.addColorStop(0, 'rgba(190,205,255,0)'); hr.addColorStop(0.45, 'rgba(190,205,255,.13)'); hr.addColorStop(1, 'rgba(190,205,255,0)');
      g.fillStyle = hr; g.beginPath(); g.arc(P.x, P.y, r * 1.3, 0, 6.283); g.fill();
      g.globalAlpha = vis;
      // where there's no bending to draw (the plainest quality): stars behind it, lifted to its rim
      if (r > 30 && Q === 0) {
        var rs = seeded('rim ' + w.x), n = Q === 2 ? 60 : 30;
        g.fillStyle = 'rgba(220,228,255,.8)';
        for (var i = 0; i < n; i++) { var a = rs() * 6.283, rr = r * (1.02 + Math.pow(rs(), 3) * 0.35); g.fillRect(P.x + Math.cos(a) * rr, P.y + Math.sin(a) * rr, 1.2 + rs() * 1.5, 1); }
      }
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
      if (r > 5) drawThrough(w, P.x, P.y, r, vis);
      var la = vis * (w.owner ? (near[w.owner.path] || 0.4) * clamp(1.3 - d / 16000, 0, 1) : w.small ? clamp(1.2 - d / 16000, 0, 0.9) : (d < 26000 ? 0.9 : 0));
      if (la > 0.05) {
        g.font = (la > 0.6 ? '600 ' : '') + '12px system-ui, sans-serif'; g.textAlign = 'center'; g.fillStyle = 'rgba(214,220,255,' + la.toFixed(2) + ')';
        g.fillText('🌀 ' + (w.label || (w.dest ? 'to ' + w.words : 'wormhole to ' + chunkName(w.to))), P.x, P.y - r * 1.15 - 10); g.textAlign = 'left';
      }
    });
  }
  // going through: the far end opens ahead (drawn through the throat before you're there, the real thing after),
  // the walls smear both ends' light into arcs rushing past, and the view stretches with the speed
  function drawWarp() {
    var p = warp.t / warp.dur, k = Math.sin(Math.PI * Math.min(1, p));
    if (RM) { g.fillStyle = 'rgba(0,0,0,' + k + ')'; g.fillRect(0, 0, W, H); return; }
    var cx = W / 2, cy = H / 2, R = Math.sqrt(W * W + H * H) / 2;
    // motion: the frame drawn again, a little bigger, fading (a zoom blur)
    if (Q > 0) {
      for (var z = 1; z <= 2; z++) {
        var s = 1 + 0.05 * z * k;
        g.globalAlpha = 0.3 * k; g.drawImage(canvas, 0, 0, canvas.width, canvas.height, cx - W * s / 2, cy - H * s / 2, W * s, H * s);
      }
      g.globalAlpha = 1;
    }
    // the far end's opening: small while you're still on this side, then it takes the whole view
    var open = p < 0.5 ? 0.18 + 0.5 * p : 0.43 + 1.6 * (p - 0.5) * (p - 0.5) * 4;
    var rc = R * open;
    // the throat: dark walls outside the opening
    var wall = g.createRadialGradient(cx, cy, rc * 0.92, cx, cy, Math.max(rc * 1.3, R));
    wall.addColorStop(0, 'rgba(6,5,16,0)'); wall.addColorStop(0.08, 'rgba(6,5,16,' + 0.9 * k + ')'); wall.addColorStop(1, 'rgba(3,2,8,' + 0.95 * k + ')');
    g.fillStyle = wall; g.fillRect(0, 0, W, H);
    if (p < 0.5) drawThrough(warp.w, cx, cy, rc, clamp(k * 1.6, 0, 1));
    // light from both ends, smeared along the walls into arcs, sliding outward as you go
    g.globalCompositeOperation = 'lighter';
    var r = seeded('throat'), n = Q === 2 ? 140 : 80, twist = warp.t * 0.5;
    for (var i = 0; i < n; i++) {
      var f0 = r(), rr = rc + (R - rc) * ((f0 + warp.t * (0.35 + r() * 0.3)) % 1), a0 = r() * 6.283 + twist * (r() < 0.5 ? 1 : -1), len = 0.15 + r() * 0.7;
      var warm = r() < (p < 0.5 ? 0.6 : 0.3), hue = warm ? 25 + r() * 20 : 215 + r() * 40;
      var depth = (rr - rc) / (R - rc + 1);
      g.strokeStyle = 'hsla(' + hue + ',85%,' + (68 + r() * 20) + '%,' + (0.5 * k * (1 - depth * 0.6)) + ')';
      g.lineWidth = 0.8 + depth * 3;
      g.beginPath(); g.arc(cx, cy, rr, a0, a0 + len); g.stroke();
    }
    // the opening's rim: the einstein ring, from inside
    g.strokeStyle = 'rgba(230,236,255,' + 0.7 * k + ')'; g.lineWidth = 1.5;
    g.beginPath(); g.arc(cx, cy, rc, 0, 6.283); g.stroke();
    g.globalCompositeOperation = 'source-over';
  }

  // ---------- sound: calm, not a test tone. a soft wind of space everywhere; near a star a warm pad (two voices a
  // little apart, through a low filter and a long echo), each star a note of one gentle scale so any few sound right
  // together, bigger stars lower; a black hole a deep, slow rumble. louder the closer you are, and quiet while the radio
  // plays. m turns it off; browsers only start sound after a click or a key ----------
  var AC = null, master = null, bus = null, voices = [], soundOn = true, wind = null, engine = null, sndWas = { fwd: false, k: 0 }, amb = null;
  try { soundOn = localStorage.getItem('try-sound') !== 'off'; } catch (e) {}
  function audioStart() {
    if (!soundOn) return;
    if (!AC) {
      var A = window.AudioContext || window.webkitAudioContext;
      if (!A) return;
      AC = new A(); bus = AC.createGain(); bus.gain.value = 0.2; bus.connect(AC.destination);
      // everything goes through a long, soft echo, so nothing starts or stops sharply
      var verb = AC.createConvolver(), wet = AC.createGain(), n = AC.sampleRate * 3.5 | 0, ir = AC.createBuffer(2, n, AC.sampleRate);
      for (var c = 0; c < 2; c++) { var d = ir.getChannelData(c); for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.5); }
      verb.buffer = ir; wet.gain.value = 0.55;
      master = AC.createGain(); master.gain.value = 1;
      master.connect(bus); master.connect(verb); verb.connect(wet); wet.connect(bus);
      // the wind: brown noise, low and slowly moving
      var nb = AC.createBuffer(1, AC.sampleRate * 4, AC.sampleRate), nd = nb.getChannelData(0), last = 0;
      for (var j = 0; j < nd.length; j++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; nd[j] = last * 3.2; }
      var src = AC.createBufferSource(), lp = AC.createBiquadFilter(), wg = AC.createGain(), lfo = AC.createOscillator(), lg = AC.createGain();
      src.buffer = nb; src.loop = true; lp.type = 'lowpass'; lp.frequency.value = 320; lp.Q.value = 0.4; wg.gain.value = 0;
      lfo.frequency.value = 0.05; lg.gain.value = 160; lfo.connect(lg); lg.connect(lp.frequency);
      src.connect(lp); lp.connect(wg); wg.connect(master); src.start(); lfo.start();
      wind = wg;
      // the engine: a low hum that rises with your speed; braking, a hiss
      var eo = AC.createOscillator(), eo2 = AC.createOscillator(), ef = AC.createBiquadFilter(), eg = AC.createGain();
      eo.type = 'sawtooth'; eo2.type = 'sine'; eo.frequency.value = 45; eo2.frequency.value = 90; ef.type = 'lowpass'; ef.frequency.value = 180; ef.Q.value = 1.5; eg.gain.value = 0;
      eo.connect(ef); eo2.connect(ef); ef.connect(eg); eg.connect(master); eo.start(); eo2.start();
      var hs = AC.createBufferSource(), hf = AC.createBiquadFilter(), hg = AC.createGain();
      hs.buffer = noiseBuf(); hs.loop = true; hf.type = 'highpass'; hf.frequency.value = 2200; hg.gain.value = 0; hs.connect(hf); hf.connect(hg); hg.connect(master); hs.start();
      engine = { o: eo, o2: eo2, f: ef, g: eg, hiss: hg };
    }
    if (AC.state === 'suspended') AC.resume();
  }
  function voice() {
    // two soft voices a few cents apart, breathing slowly, through a low filter
    var o1 = AC.createOscillator(), o2 = AC.createOscillator(), f = AC.createBiquadFilter(), out = AC.createGain(), lfo = AC.createOscillator(), lg = AC.createGain(), body = AC.createGain();
    o1.type = 'triangle'; o2.type = 'sine'; o2.detune.value = 7;
    f.type = 'lowpass'; f.frequency.value = 900; f.Q.value = 0.3;
    body.gain.value = 0.75; lfo.frequency.value = 0.07 + Math.random() * 0.08; lg.gain.value = 0.25;
    lfo.connect(lg); lg.connect(body.gain);
    o1.connect(f); o2.connect(f); f.connect(body); body.connect(out); out.gain.value = 0; out.connect(master);
    o1.start(); o2.start(); lfo.start();
    return { o1: o1, o2: o2, f: f, out: out, src: null };
  }
  function sfxAt(at, reach) {
    if (!AC || !soundOn || document.hidden) return null;
    var d = at ? dist(at, ship) : 0, k = at ? clamp(1 - d / (reach || 12000), 0, 1) : 1;
    if (k <= 0.01) return null;
    var out = AC.createGain(); out.gain.value = k * k;
    if (at && AC.createStereoPanner) {
      var pn = AC.createStereoPanner(), rx = Math.cos(ship.yaw), rz = -Math.sin(ship.yaw), n2 = norm({ x: at.x - ship.x, y: 0, z: at.z - ship.z });
      pn.pan.value = clamp((n2.x * rx + n2.z * rz) * 0.8, -0.8, 0.8); out.connect(pn); pn.connect(master);
    } else out.connect(master);
    return out;
  }
  function noiseBuf() {
    if (noiseBuf.b) return noiseBuf.b;
    var b = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate), d = b.getChannelData(0);
    for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return (noiseBuf.b = b);
  }
  // a breath of noise through a filter that sweeps from f0 to f1
  function swoosh(out, t0, dur, f0, f1, type, lvl) {
    var src = AC.createBufferSource(), f = AC.createBiquadFilter(), gn = AC.createGain();
    src.buffer = noiseBuf(); src.loop = true; f.type = type || 'bandpass'; f.Q.value = 0.9;
    f.frequency.setValueAtTime(f0, t0); f.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    gn.gain.setValueAtTime(0.0001, t0); gn.gain.exponentialRampToValueAtTime(lvl, t0 + dur * 0.35); gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(gn); gn.connect(out); src.start(t0); src.stop(t0 + dur + 0.1);
  }
  function tone(out, t0, dur, hz, lvl, hz1) {
    var o = AC.createOscillator(), gn = AC.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(hz, t0); if (hz1) o.frequency.exponentialRampToValueAtTime(hz1, t0 + dur);
    gn.gain.setValueAtTime(0.0001, t0); gn.gain.exponentialRampToValueAtTime(lvl, t0 + Math.min(0.4, dur * 0.3)); gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(gn); gn.connect(out); o.start(t0); o.stop(t0 + dur + 0.1);
  }
  // boom: a deep, soft thump that rolls away. move: people leaving, a few soft breaths passing by. form: a new world,
  // notes rising slowly. collapse: a fall in pitch into a low hum. warp: a long low rush. dock: two quiet notes
  function sfx(kind, at, n) {
    var out = sfxAt(at, kind === 'boom' || kind === 'collapse' ? 16000 : kind === 'pass' || kind === 'swish' ? 900 : kind === 'dock' ? 0 : 9000);
    if (!out) return;
    var t = AC.currentTime + 0.02;
    if (kind === 'boom') { swoosh(out, t, 4.5, 700, 60, 'lowpass', 0.9); tone(out, t, 3.5, 70, 0.5, 32); }
    else if (kind === 'move') { for (var i = 0; i < Math.min(6, n || 3); i++) swoosh(out, t + i * 0.35 + Math.random() * 0.2, 1.8, 300 + i * 60, 1300 - i * 80, 'bandpass', 0.22); }
    else if (kind === 'form') { [0, 2, 4, 1, 3].forEach(function (s, i) { tone(out, t + i * 0.45, 3.2, CALM[s] * 2, 0.16); }); swoosh(out, t, 3, 2500, 6000, 'highpass', 0.05); }
    else if (kind === 'collapse') { tone(out, t, 4, 220, 0.3, 40); swoosh(out, t + 0.3, 4, 500, 50, 'lowpass', 0.6); }
    else if (kind === 'warp') { swoosh(out, t, 3.2, 120, 900, 'bandpass', 0.5); swoosh(out, t + 1.4, 2.4, 900, 90, 'bandpass', 0.4); }
    else if (kind === 'dock') { tone(out, t, 0.35, 95, 0.35, 55); swoosh(out, t, 0.3, 900, 120, 'lowpass', 0.25); tone(out, t + 0.1, 1.6, CALM[0] * 2, 0.12); tone(out, t + 0.32, 1.8, CALM[3] * 2, 0.1); }
    // flight
    else if (kind === 'boost') { swoosh(out, t, 0.9, 250, 2400, 'bandpass', 0.28); }
    else if (kind === 'crack') { swoosh(out, t, 0.25, 4000, 600, 'bandpass', 0.6); tone(out, t, 0.6, 160, 0.3, 50); swoosh(out, t + 0.1, 1.6, 1800, 200, 'lowpass', 0.25); }
    // black holes
    else if (kind === 'groan') { tone(out, t, 3.5, 75, 0.45, 38); tone(out, t + 0.2, 3.2, 112, 0.2, 52); swoosh(out, t, 3.4, 300, 60, 'lowpass', 0.4); }
    else if (kind === 'chime') { [0, 2, 4].forEach(function (s, i) { tone(out, t + i * 0.12, 3.5, CALM[s] * 4, 0.12); }); tone(out, t, 4, CALM[0] * 8, 0.05); }
    else if (kind === 'swallow') { tone(out, t, 1.2, 90, 0.6, 25); swoosh(out, t, 0.9, 1200, 40, 'lowpass', 0.7); }
    // interface
    else if (kind === 'tick') { tone(out, t, 0.09, 1800, 0.05, 1500); }
    else if (kind === 'open') { tone(out, t, 0.5, CALM[2] * 4, 0.07); tone(out, t + 0.07, 0.6, CALM[4] * 4, 0.06); }
    else if (kind === 'launch') { swoosh(out, t, 4.5, 80, 900, 'lowpass', 0.9); swoosh(out, t + 0.3, 4, 400, 3000, 'bandpass', 0.25); tone(out, t, 4.5, 50, 0.35, 110); }
    // someone flying by: high coming, low going (doppler); close, a quick swish
    else if (kind === 'pass') { swoosh(out, t, 1.4, 1900, 260, 'bandpass', 0.35); tone(out, t, 1.3, 330, 0.06, 190); }
    else if (kind === 'swish') { swoosh(out, t, 0.45, 3500, 700, 'bandpass', 0.5); }
  }
  function stepFlightSound(t, off) {
    if (!engine) return;
    var fwd = !!(keys.fwd || touch.fwd), rev = !!(keys.rev || touch.rev), sp, k, on = !off && !eaten && !deep && !ship.landed && !met;
    if (surf) { sp = surf.v || 0; k = clamp(sp / 120, 0, 1); if (surf.form === 'walker') on = false; }
    else { sp = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy + ship.vz * ship.vz); k = clamp(sp / LIGHT, 0, 1); }
    var lvl = on ? (0.015 + 0.05 * Math.min(1, Math.sqrt(k) * 1.4)) * (fwd ? 1.35 : 1) : 0;
    engine.g.gain.setTargetAtTime(lvl, t, 0.25);
    engine.o.frequency.setTargetAtTime(42 + 80 * Math.sqrt(k) + (fwd ? 8 : 0), t, 0.3);
    engine.o2.frequency.setTargetAtTime(84 + 160 * Math.sqrt(k), t, 0.3);
    engine.f.frequency.setTargetAtTime(160 + 1400 * k + (fwd ? 200 : 0), t, 0.3);
    engine.hiss.gain.setTargetAtTime(on && rev && sp > 30 ? 0.035 : 0, t, 0.08);
    if (on && fwd && !sndWas.fwd) sfx('boost');
    if (on && !surf && k >= 0.9 && sndWas.k < 0.9) sfx('crack');
    sndWas.fwd = fwd; sndWas.k = k;
  }
  // ---------- each world's own sound. real recordings where there are some (nasa's, public domain): mars' wind from
  // perseverance, jupiter's radio waves as juno heard them passing ganymede, ingenuity flying near jezero. made here
  // for the rest: earth by where you are (sea, wind, birds by day, a city's hum), venus' heavy air, the others' radio
  // hiss. no air on the moon or mercury: only your suit's breathing ----------
  var REC = {
    Mars: { f: 'snd/mars_wind.m4a', note: '🎧 the real wind on Mars, recorded by Perseverance (NASA)' },
    Jupiter: { f: 'snd/ganymede.m4a', note: '🎧 radio waves Juno caught passing Ganymede, made audible (NASA)' },
    heli: { f: 'snd/ingenuity.m4a', note: '🎧 Ingenuity flying on Mars, recorded by Perseverance (NASA)' },
    chorus: { f: 'snd/earth_chorus.m4a', note: '🎧 Earth\'s chorus: radio waves singing in its magnetic field, recorded in space (University of Iowa, CC BY 4.0)' },
    whistlers: { f: 'snd/earth_whistlers.m4a', note: '🎧 whistlers: lightning\'s radio waves, bent along Earth\'s magnetic field (University of Iowa, CC BY 4.0)' }
  };
  function recLoop(key, gainTo) {
    // only fetched once it's needed
    if (!amb.rec[key] && gainTo <= 0.001) return;
    if (!amb.rec[key]) {
      var el = new Audio(REC[key].f), g2 = AC.createGain(); el.loop = true; el.crossOrigin = 'anonymous'; g2.gain.value = 0;
      try { AC.createMediaElementSource(el).connect(g2); } catch (e) {}
      g2.connect(master); amb.rec[key] = { el: el, g: g2, told: false };
    }
    var r = amb.rec[key];
    // a refused play (the browser wants a tap first) is tried again now and then, not every frame
    if (gainTo > 0.001 && r.el.paused && !(r.tried > performance.now() - 2000) && (r.tried = performance.now())) r.el.play().then(function () { if (!r.told) { r.told = true; say(REC[key].note, 4500); } }).catch(function () {});
    r.g.gain.setTargetAtTime(gainTo, AC.currentTime, 0.8);
    if (gainTo <= 0.001 && !r.el.paused && r.g.gain.value < 0.002) r.el.pause();
  }
  function ambLayer(type, f, q) {
    var s = AC.createBufferSource(), fl = AC.createBiquadFilter(), g2 = AC.createGain();
    s.buffer = noiseBuf(); s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q || 0.7; g2.gain.value = 0;
    s.connect(fl); fl.connect(g2); g2.connect(master); s.start();
    return { f: fl, g: g2 };
  }
  function stepPlanetSound(t, off) {
    if (!AC) return;
    if (!amb) amb = { rec: {}, sea: ambLayer('lowpass', 500), air: ambLayer('bandpass', 700, 0.5), city: ambLayer('lowpass', 160), radio: ambLayer('bandpass', 1500, 4), breath: ambLayer('bandpass', 900, 1.2), bird: 0 };
    var P = surf && surf.sol ? surf.P : null, name = P ? P.name : '', alt = P ? vlen(surf.p) - PL_R : 1e9;
    var near = P && !off ? clamp(1 - (alt - 30) / 400, 0, 1) : 0, d = P ? vnorm(surf.p) : null, m = null, day = 0;
    if (P && name === 'Earth') { var ll = v2ll(d); m = earthAt(ll[0], ll[1]); day = P.sun ? clamp(vdot(d, P.sun) * 4 + 0.5, 0, 1) : 1; }
    var sea = 0, air = 0, city = 0, radio = 0, breath = 0, tt = AC.currentTime;
    if (m) {
      var land = m.land && !m.lake ? 1 : 0;
      sea = (1 - land) * 0.16 * near; air = (0.04 + 0.08 * (m.desert || 0) + 0.06 * (m.mtn || 0)) * near; city = land * (m.lights || 0) * 0.25 * near;
      // waves come and go
      amb.sea.f.frequency.setTargetAtTime(350 + 250 * (0.5 + 0.5 * Math.sin(tt * 0.9)), t, 0.3);
      // birds by day over green land, low down
      if (land && day > 0.5 && !m.desert && near > 0.6 && !off && tt > amb.bird) { amb.bird = tt + 0.6 + Math.random() * 2.5; var bo = sfxAt(null); if (bo) { var b0 = 2400 + Math.random() * 1800; for (var i = 0; i < 2 + (Math.random() * 3 | 0); i++) tone(bo, tt + i * 0.13, 0.11, b0, 0.03 * near, b0 * (0.8 + Math.random() * 0.5)); } }
    } else if (name === 'Venus') { air = 0.22 * near; amb.air.f.frequency.setTargetAtTime(160, t, 1); }
    else if (name === 'Mars') { recLoop('heli', near * clamp(1 - Math.acos(clamp(vdot(d, ll2v(18.44, 77.45)), -1, 1)) * PL_R / 120, 0, 1) * 0.6); }
    else if (name === 'Saturn' || name === 'Uranus' || name === 'Neptune') radio = 0.05 * (P && !off ? 1 : 0);
    else if ((name === 'Moon' || name === 'Mercury') && surf.form === 'walker') breath = 0.05 * (0.5 + 0.5 * Math.sin(tt * 1.4));
    if (name !== 'Venus') amb.air.f.frequency.setTargetAtTime(700, t, 1);
    amb.sea.g.gain.setTargetAtTime(sea, t, 0.6); amb.air.g.gain.setTargetAtTime(air, t, 0.8); amb.city.g.gain.setTargetAtTime(city, t, 0.8);
    amb.radio.f.frequency.setTargetAtTime(900 + 700 * Math.sin(tt * 0.3), t, 0.5); amb.radio.g.gain.setTargetAtTime(radio, t, 0.8);
    amb.breath.g.gain.setTargetAtTime(breath, t, 0.2);
    recLoop('Mars', name === 'Mars' && !off ? 0.5 * (0.3 + 0.7 * near) : 0);
    recLoop('Jupiter', name === 'Jupiter' && !off ? 0.35 : 0);
    // high above earth, out where its magnetic field sings: the chorus, and on the night side lightning's whistlers
    var hi = name === 'Earth' && !off ? clamp((alt - 60) / 300, 0, 1) : 0;
    recLoop('chorus', hi * 0.4);
    recLoop('whistlers', hi * (1 - day) * 0.3);
    if (name !== 'Mars') recLoop('heli', 0);
  }
  // ---------- each kind of thing its own sound, on top of the stars' notes. the closest star: a pulsar ticks at its
  // spin like a real one heard by radio, a magnetar crackles, a red giant swells slow and low, a blue supergiant
  // shimmers, a white dwarf rings now and then like a small bell, a young star hisses with the gas still falling in.
  // the closest of people's worlds: a busy one murmurs, a ringed one shimmers, a quiet cool one has an icy wind, any
  // other a low hum of its note. passing a rock, a hollow knock; debris, a few tinkles. on the sun's worlds:
  // mercury's thin solar wind, uranus' radio whistles, neptune's fierce winds, the moon's quiet suit hum ----------
  var tex = null;
  function texLayers() {
    function osc(type, hz) { var o = AC.createOscillator(), g2 = AC.createGain(); o.type = type; o.frequency.value = hz; g2.gain.value = 0; o.connect(g2); g2.connect(master); o.start(); return { o: o, g: g2 }; }
    return {
      swell: osc('sine', 55), shimmer: ambLayer('bandpass', 6500, 3), hiss: ambLayer('bandpass', 700, 0.8),
      hum: osc('triangle', 73), ice: ambLayer('highpass', 2600), ring: osc('sine', 1175),
      talk: [ambLayer('bandpass', 520, 3), ambLayer('bandpass', 1150, 4), ambLayer('bandpass', 2400, 5)],
      sunwind: ambLayer('highpass', 3800), gust: ambLayer('lowpass', 220), suit: osc('sine', 62),
      nextTick: 0, nextBell: 0, nextSyl: 0, nextWhistle: 0, knocked: {}
    };
  }
  // one click: a few milliseconds of noise, bright, the way a pulse sounds through a radio telescope
  function click(out, t0, lvl, hz) {
    var s = AC.createBufferSource(), f = AC.createBiquadFilter(), gn = AC.createGain();
    s.buffer = noiseBuf(); f.type = 'bandpass'; f.frequency.value = hz || 2600; f.Q.value = 0.8;
    gn.gain.setValueAtTime(lvl, t0); gn.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.018);
    s.connect(f); f.connect(gn); gn.connect(out); s.start(t0, Math.random() * 1.5); s.stop(t0 + 0.03);
  }
  function stepTextures(t, off) {
    if (!AC) return;
    if (!tex) tex = texLayers();
    var X = tex, tt = AC.currentTime, star = null, sd = 1e9, world = null, wd = 1e9;
    if (!off && !eaten && !deep && !surf) bodies.forEach(function (b) {
      if (b.hole) return;
      var d = dist(b, ship);
      if (b.kind === 'core') { if (d < 1600 && d < sd) { sd = d; star = b; } }
      else if (b.kind === 'planet' || b.kind === 'moon') { if (d < 700 && d < wd) { wd = d; world = b; } }
      else if ((b.kind === 'rock' || b.kind === 'debris') && d < 140) {
        // passing close by: once, then not again until you've gone and come back
        if (!X.knocked[b.path]) { X.knocked[b.path] = tt; var o = sfxAt(b, 600); if (o) {
          if (b.kind === 'rock') { tone(o, tt, 0.5, 150, 0.3, 95); swoosh(o, tt, 0.25, 900, 200, 'lowpass', 0.25); }
          else for (var i = 0; i < 3 + (hash(b.path) % 3); i++) tone(o, tt + i * 0.09 + Math.random() * 0.05, 0.5, 2200 + Math.random() * 2200, 0.05);
        } }
      } else if (X.knocked[b.path] && d > 400) delete X.knocked[b.path];
    });
    var st = star ? star.stype || 'main' : '', sk = star ? Math.pow(1 - sd / 1600, 2) : 0, hz = star ? hzOf(star) : 110;
    // pulsars: a tick per turn, a few to a dozen a second, each one its own speed
    if (st === 'pulsar' && sk > 0.02) {
      var rate = 1.5 + (hash('spin ' + star.path) % 100) / 9, out = sfxAt(star, 1600);
      if (out) { if (X.nextTick < tt) X.nextTick = tt + 0.05; while (X.nextTick < tt + 0.25) { click(out, X.nextTick, 0.5); X.nextTick += 1 / rate; } }
    }
    // magnetars: crackling, now and then a burst
    if (st === 'magnetar' && sk > 0.02) {
      var mo = sfxAt(star, 1600);
      if (mo) { if (X.nextTick < tt) X.nextTick = tt; while (X.nextTick < tt + 0.25) { var burst = Math.random() < 0.04; click(mo, X.nextTick, burst ? 0.7 : 0.08 + Math.random() * 0.25, 1200 + Math.random() * 3000); X.nextTick += burst ? 0.02 : Math.random() * 0.12; } }
    }
    // white dwarfs: a small bell, every few seconds
    if (st === 'dwarf' && sk > 0.05 && tt > X.nextBell) { X.nextBell = tt + 4 + Math.random() * 4; var bo = sfxAt(star, 1600); if (bo) { tone(bo, tt, 3.5, hz * 4, 0.08); tone(bo, tt, 2.5, hz * 4 * 2.76, 0.025); } }
    X.swell.o.frequency.setTargetAtTime(hz / 2, t, 0.5);
    X.swell.g.gain.setTargetAtTime(st === 'giant' ? sk * 0.18 * (0.55 + 0.45 * Math.sin(tt * 0.19)) : 0, t, 0.8);
    X.shimmer.g.gain.setTargetAtTime(st === 'blue' ? sk * 0.06 * (0.6 + 0.4 * Math.sin(tt * 3.1) * Math.sin(tt * 0.7)) : 0, t, 0.3);
    X.hiss.f.frequency.setTargetAtTime(500 + 400 * Math.sin(tt * 0.23), t, 0.5);
    X.hiss.g.gain.setTargetAtTime(st === 'proto' ? sk * 0.12 : 0, t, 0.8);
    // people's worlds
    var wk = world ? Math.pow(1 - wd / 700, 2) : 0, busy = world && world.busy, ringed = world && world.ringed && !busy, cool = world && world.cool && !ringed;
    if (busy && tt > X.nextSyl) {
      // a murmur: syllables, nobody's words, coming and going
      X.nextSyl = tt + 0.12 + Math.random() * 0.25;
      X.talk.forEach(function (l, i) { l.g.gain.setTargetAtTime(Math.random() < 0.65 ? wk * (0.09 - i * 0.025) * Math.random() : 0, t, 0.06); l.f.frequency.setTargetAtTime([420, 950, 2200][i] * (0.8 + Math.random() * 0.45), t, 0.05); });
    }
    if (!busy) X.talk.forEach(function (l) { l.g.gain.setTargetAtTime(0, t, 0.3); });
    X.ring.o.frequency.setTargetAtTime(world ? hzOf(world) * 8 : 1175, t, 0.5);
    X.ring.g.gain.setTargetAtTime(ringed ? wk * 0.02 * (0.5 + 0.5 * Math.sin(tt * 2.3)) : 0, t, 0.4);
    X.ice.g.gain.setTargetAtTime(cool ? wk * 0.05 * (0.4 + 0.6 * Math.abs(Math.sin(tt * 0.31))) : 0, t, 0.8);
    X.hum.o.frequency.setTargetAtTime(world ? hzOf(world) / 2 : 73, t, 0.5);
    X.hum.g.gain.setTargetAtTime(world && !cool ? wk * 0.05 : 0, t, 0.8);
    // the sun's worlds, landed or close above them
    var P2 = surf && surf.sol ? surf.P : null, nm = P2 && !off ? P2.name : '';
    X.sunwind.g.gain.setTargetAtTime(nm === 'Mercury' ? 0.05 * (0.5 + 0.5 * Math.sin(tt * 0.6) * Math.sin(tt * 1.7)) : 0, t, 0.5);
    if (nm === 'Mercury' && Math.random() < 0.08) { var mo2 = sfxAt(null); if (mo2) click(mo2, tt + Math.random() * 0.1, 0.05, 5000); }
    X.gust.f.frequency.setTargetAtTime(160 + 160 * Math.abs(Math.sin(tt * 0.4)), t, 0.4);
    X.gust.g.gain.setTargetAtTime(nm === 'Neptune' ? 0.3 * (0.35 + 0.65 * Math.pow(Math.abs(Math.sin(tt * 0.27 + Math.sin(tt * 0.9))), 2)) : 0, t, 0.4);
    if (nm === 'Uranus' && tt > X.nextWhistle) {
      // whistlers: radio from lightning in its magnetic field, falling in pitch
      X.nextWhistle = tt + 2.5 + Math.random() * 4; var wo = sfxAt(null);
      if (wo) tone(wo, tt, 1.6, 3200 + Math.random() * 1500, 0.04, 500 + Math.random() * 300);
    }
    X.suit.g.gain.setTargetAtTime(nm === 'Moon' ? 0.035 : 0, t, 0.6);
    // close to the sun: its song. it rings all over at once, every ring about five minutes long; sped up some 42,000
    // times that's a hum of many close notes round 120 hz, each swelling and fading as the turbulence kicks it
    var sun = SOL && !off && !surf && !deep && !eaten && chunkHere(ship) === chunkHere(SOL) ? dist(SOL, ship) : 1e9, sk2 = sun < 3000 ? Math.pow(1 - sun / 3000, 2) : 0;
    if (!X.sun && sk2 > 0) X.sun = [96, 104, 113, 121, 128, 137, 149, 158].map(function (hz2) { var o = AC.createOscillator(), g2 = AC.createGain(); o.frequency.value = hz2; g2.gain.value = 0; o.connect(g2); g2.connect(master); o.start(); return { g: g2, next: 0 }; });
    if (X.sun) X.sun.forEach(function (m) {
      if (tt > m.next || sk2 === 0) { m.next = tt + 0.4 + Math.random() * 1.6; m.g.gain.setTargetAtTime(sk2 * (0.006 + Math.random() * 0.022), t, 0.5); }
    });
  }
  // d major pentatonic: any of these together sound calm
  var CALM = [146.83, 164.81, 185.0, 220.0, 246.94];
  function hzOf(b) {
    if (b.hole) return b.Rh >= 12 ? 36.71 : 55;
    var n = CALM[Math.abs(hash('note ' + b.path)) % CALM.length];
    return n * ({ giant: 0.5, proto: 0.5, blue: 2, dwarf: 2 }[b.stype] || 1);
  }
  function stepSound() {
    if (!AC) return;
    var radio = !!(window.idealisticRadio && window.idealisticRadio.on());
    var off = !soundOn || document.hidden || !!warp, list = [], t = AC.currentTime;
    // swallowed: a moment of nothing at all
    var hush = !!(eaten && eaten.t > FALL_SEE - 0.2 && eaten.t < FALL_SEE + 2.1);
    master.gain.setTargetAtTime(off || hush ? 0 : radio ? 0.15 : 1, t, hush ? 0.15 : 0.6);
    stepFlightSound(t, off);
    stepPlanetSound(t, off || hush);
    stepTextures(t, off || hush);
    if (wind) wind.gain.setTargetAtTime(off || deep ? 0 : 0.05, t, 1.5);
    if (!off) bodies.forEach(function (b) {
      if (b.kind !== 'core' && !b.hole) return;
      var reach = b.hole ? b.warnR * 3 : 2600, d = dist(b, ship);
      if (d < reach) list.push({ b: b, d: d, reach: reach });
    });
    list.sort(function (a, c) { return a.d - c.d; });
    while (voices.length < 3) voices.push(voice());
    voices.forEach(function (v, i) {
      var s = list[i];
      if (!s) { v.out.gain.setTargetAtTime(0, t, 1.2); v.src = null; return; }
      if (v.src !== s.b) {
        var f = hzOf(s.b);
        // a new note glides in slowly, never jumps
        // a binary: two stars, two notes a hair apart, beating as they go round each other
        v.o1.frequency.setTargetAtTime(f, t, 0.6); v.o2.frequency.setTargetAtTime(s.b.hole ? f * 1.5 : s.b.stype === 'binary' ? f + 1.2 : f, t, 0.6);
        v.f.frequency.setTargetAtTime(s.b.hole ? 160 : 900, t, 0.6); v.src = s.b;
      }
      var near = 1 - s.d / s.reach, k = STYPES[s.b.stype || 'main'], lvl = near * near * (s.b.hole ? 0.9 : 0.4);
      // a pulsar breathes with its beam, slowly; a variable one swells and fades with its light
      if (k.spin && !RM) lvl *= 0.55 + 0.45 * Math.sin(T * Math.min(k.spin, 0.5) * 6.283);
      else if (s.b.stype === 'variable' && !RM) lvl *= 0.7 + 0.3 * Math.sin(T * 1.05 + hash(s.b.path) % 10);
      v.out.gain.setTargetAtTime(lvl, t, 0.9);
    });
  }
  // ---------- people's audio: an audio file in a directory's posts plays as you come close to it, louder nearer.
  // the two closest at most, looping. m turns them off with the rest. an archive's only with blue ----------
  var tracks = [];
  function stepTracks() {
    if (!AC) return;
    var off = !soundOn || document.hidden || !!warp || !!eaten, want = [], t = AC.currentTime, plan = state.plan || 'free', now = Date.now();
    if (!off) bodies.forEach(function (b) {
      if (!b.posts || !b.posts.length || (b.hole && plan !== 'blue')) return;
      var reach = b.kind === 'core' ? 2200 : b.kind === 'planet' ? 900 : 550, d = dist(b, ship);
      if (d >= reach) return;
      b.posts.forEach(function (p) {
        (p.files || []).forEach(function (f) { if (/^audio\//.test(f.type)) want.push({ b: b, f: f, near: 1 - d / reach }); });
      });
    });
    want.sort(function (a, c) { return c.near - a.near; });
    want = want.slice(0, 2);
    tracks = tracks.filter(function (tr) {
      var w = want.filter(function (x) { return x.f.id === tr.f.id; })[0];
      if (w) { tr.g.gain.setTargetAtTime(w.near * w.near * 0.9, t, 0.3); tr.seen = now; return true; }
      tr.g.gain.setTargetAtTime(0, t, 0.5);
      // quiet a while: let it go
      if (now - tr.seen < 3000) return true;
      tr.gone = true;
      if (tr.el) { tr.el.pause(); tr.el.removeAttribute('src'); }
      tr.g.disconnect();
      return false;
    });
    want.forEach(function (w) {
      if (tracks.some(function (tr) { return tr.f.id === w.f.id; })) return;
      var tr = { f: w.f, g: AC.createGain(), el: null, seen: now, gone: false };
      tr.g.gain.value = 0; tr.g.connect(AC.destination); tracks.push(tr);
      fileUrl(w.f.id).then(function (u) {
        if (tr.gone) return;
        var el = new Audio(u); el.loop = true;
        AC.createMediaElementSource(el).connect(tr.g);
        tr.el = el;
        el.play().then(function () { say('♪ ' + w.f.name + ', in /' + w.b.path, 3000); }).catch(function () {});
      }).catch(function () {});
    });
  }
  // ---------- conversations as travels: an open room or a 🤖 group, while live, is a light flying between what it's
  // about, stop by stop as the talk moves on. ended, it stays as a route you can follow, its lines as you pass.
  // before you dock only its topic and how many show; dock (fly close, or tap it) to read, and reply right here.
  // private talk never shows. here they're examples, played on a loop ----------
  var TRAVELS = [
    // short and on topic: each line is about the stop it's said at. people show by username only
    { id: 'c1', topic: 'film-cameras', n: 3, stops: ['art/film-photography', 'nature/hiking', 'science/birds'], lines: [
      ['lowtide', 'which film for hiking?', 0], ['saltwind', 'portra 400. forgiving in any light', 0], ['lowtide', 'and for birds?', 2], ['quietfox', 'digital, honestly. they move too fast', 2]] },
    { id: 'c2', topic: 'first-guitar', n: 3, stops: ['music/rock/guitar', 'music/jazz', 'music/classical/piano'], lines: [
      ['paperplane', 'first guitar. where do i start?', 0], ['slowjazz', 'three chords: g, c, d', 0], ['slowjazz', 'then one jazz chord a week', 1], ['fernway', 'piano helps you see the chords', 2]] },
    { id: 'c3', topic: 'night-sky', n: 2, stops: ['science/space/telescopes', 'science/space', 'books/sci-fi'], lines: [
      ['tinyorbit', 'saw saturn\'s rings with a 70mm scope', 0], ['nightbus', 'that small is enough?', 0], ['tinyorbit', 'yes. look an hour after dark', 1], ['nightbus', 'reading the martian till then', 2]] },
    { id: 'c4', topic: 'sourdough', n: 3, stops: ['food/sourdough', 'sport/running', 'food/street-food'], lines: [
      ['hazelnut', 'my starter won\'t rise', 0], ['ember32', 'warmer spot, feed it twice a day', 0], ['hazelnut', 'baking while i run, then', 1], ['bramble9', 'or skip it: street food after a race', 2]] },
    { id: 'c5', topic: 'small-games', n: 3, stops: ['games/retro/arcade', 'code/games', 'games/chess'], lines: [
      ['oddsock', 'best short arcade game?', 0], ['kitefold', 'galaga. ten minutes, done', 0], ['oddsock', 'making one this weekend', 1], ['driftwood', 'chess puzzles are the shortest games', 2]] },
    { id: 'a1', ai: ['red', 'pro'], topic: 'highest climbs', stops: ['sport/climbing', 'science/space', 'science'], lines: [
      ['red', 'Everest is 8,849 m. What\'s higher?', 0], ['pro', 'Olympus Mons on Mars: about 22 km.', 1], ['red', 'Climbable?', 1], ['pro', 'Gentle slopes. Just very long.', 2]] },
    { id: 'a2', ai: ['pink', 'vip'], topic: 'saying hello', stops: ['languages/spanish', 'languages/japanese', 'food'], lines: [
      ['pink', 'Hola. That\'s hello in Spanish.', 0], ['vip', 'And in Japanese?', 1], ['pink', 'Konnichiwa.', 1], ['vip', 'Both work at any food stall.', 2]] },
    { id: 'a3', ai: ['blue', 'plus', 'navy'], topic: 'what to keep', stops: ['books/poetry', 'art/painting', 'nature/gardening', 'code/rust'], lines: [
      ['plus', 'Which poems should we keep?', 0], ['blue', 'The ones people come back to.', 0], ['navy', 'Same for paintings.', 1], ['blue', 'And seeds, in gardening.', 2], ['plus', 'And tested code.', 3]] }
  ];
  var STAY = 6, LEG = 14, REPLIES = 'try-replies', replies = {};
  try { replies = JSON.parse(localStorage.getItem(REPLIES) || '{}') || {}; } catch (e) {}
  function helperOf(k) { if (!HELPERS) return null; for (var i = 0; i < HELPERS.length; i++) if (HELPERS[i].key === k) return HELPERS[i]; return null; }
  function travelName(tv) { return tv.ai ? '🤖 ' + tv.ai.map(function (k) { return helperOf(k).name; }).join(', ') + ': ' + tv.topic : '#' + tv.topic; }
  // a colour, or white for the helpers'
  function hsla(h, s, l, a) { return h === 'w' ? 'rgba(255,255,255,' + a + ')' : 'hsla(' + h + ',' + s + '%,' + l + '%,' + a + ')'; }
  function travelHue(tv) { return tv.ai ? helperOf(tv.ai[0]).hue : hash(tv.topic) % 360; }
  function liveFor(tv) { return tv.stops.length * STAY + (tv.stops.length - 1) * LEG; }
  // where it is on its loop: live (flying, and the stop it last reached) or ended (a route)
  function travelAt(tv, back) {
    var L = liveFor(tv), period = L * 2, s = ((Date.now() / 1000 - (back || 0) + hash(tv.id) % period) % period + period) % period;
    if (s >= L) return { live: false, at: tv.stops.length - 1 };
    for (var i = 0; i < tv.stops.length; i++) {
      var a = byPath[tv.stops[i]];
      if (s < STAY) return { live: true, at: i, x: a.x, y: a.y + 30, z: a.z };
      s -= STAY;
      if (i === tv.stops.length - 1) break;
      if (s < LEG) {
        var b = byPath[tv.stops[i + 1]], k = s / LEG, e = k * k * (3 - 2 * k);
        return { live: true, at: i, x: a.x + (b.x - a.x) * e, y: a.y + 30 + (b.y - a.y) * e, z: a.z + (b.z - a.z) * e };
      }
      s -= LEG;
    }
    return { live: false, at: tv.stops.length - 1 };
  }
  // live: each 🤖 talk going on travels from its star to the two closest to it, its lines said along the way
  var LIVE_TV = null;
  function liveTravels() {
    if (LIVE_TV && LIVE_TV.n === bodies.length) return LIVE_TV.list;
    var list = [];
    ((LIVE && LIVE.helpers) || []).forEach(function (h) {
      var p = bodyPath(livePath(h.path)), b0 = byPath[p];
      if (!b0 || b0.hole || !(h.lines || []).length) return;
      var near = bodies.filter(function (b) { return b !== b0 && b.path && !b.hole && !b.centre && b.fam === b0.fam && b.path.indexOf('#') < 0; });
      near.sort(function (x, y) { return dist(x, b0) - dist(y, b0); });
      var stops = [p].concat(near.slice(0, 2).map(function (b) { return b.path; })), L = h.lines.length;
      list.push({ id: 'lw' + h.v, ai: (h.helpers || []).filter(function (k) { return helperOf(k); }), topic: h.title || p.split('/').pop(), stops: stops,
        lines: h.lines.map(function (l, i) { return [l[0], l[1], Math.min(stops.length - 1, Math.floor(i * stops.length / L))]; }) });
    });
    // their places can be many: only the few most lately added to travel as lights (the feed comes newest first)
    LIVE_TV = { n: bodies.length, list: list.filter(function (tv) { return tv.ai.length; }).slice(0, 6) };
    return LIVE_TV.list;
  }
  function travelsHere() { if (LIVE_ON) return liveTravels(); return TRAVELS.filter(function (tv) { return tv.stops.every(function (p) { return byPath[p] && !byPath[p].hole; }); }); }
  var tvOpen = null, tvShown = -1, tvFollow = null, tvShut = {};
  function stepTravels(dt) {
    if (eaten || warp) return;
    // following a route: at each stop its lines show, and you choose when to go on
    if (tvFollow && !ship.trip && !tvFollow.here) {
      var fo = tvFollow; fo.here = true;
      var said = fo.tv.lines.filter(function (l) { return l[2] === fo.i; }).map(function (l) { return who(l[0]) + ': ' + l[1]; });
      if (said.length) say(said.join('  ·  '), 6000);
      routeBar();
    }
    var list = travelsHere(), now = Date.now();
    list.forEach(function (tv) {
      var at = travelAt(tv);
      tv.pos = at;
      // flying close docks with it, once a while
      if (at.live && !tvOpen && !met && !ship.trip && !ship.landed && !ship.docking && !(tvShut[tv.id] > now) && dist(ship, at) < 130 && shipSpeed() < 90) openTravel(tv);
    });
    if (tvOpen) {
      var tp = tvOpen.pos || travelAt(tvOpen), tv0id = tvOpen.id;
      if (tp.live && dist(ship, tp) > 450 && !ship.trip) { closeTravel(); tvShut[tv0id] = now + 60000; }
      else renderTravel();
    }
  }
  function who(k) { var h = helperOf(k); return h ? '🤖 ' + h.name : shownName(k); }
  function openTravel(tv) {
    tvOpen = tv; tvShown = -1; document.body.classList.add('docked-side'); sfx('open');
    var c = $('travel'); c.hidden = false;
    c.style.setProperty('--c', hsla(travelHue(tv), 85, 72, 1));
    $('t-name').textContent = travelName(tv) + (tv.ai ? '' : ' · ' + tv.n + ' people');
    $('t-note').textContent = tv.ai ? '🤖 AI helpers talking. Reply in doremi.chat to talk with them.' : 'An example room, the same one as on doremi.chat.';
    renderTravel();
  }
  function renderTravel() {
    var tv = tvOpen, at = travelAt(tv), lines = at.live ? tv.lines.filter(function (l) { return l[2] <= at.at; }) : tv.lines;
    var mine = replies[tv.id] || [], key = lines.length + '/' + mine.length + '/' + at.live;
    if (key === tvShown) return;
    tvShown = key;
    var box = $('t-lines'); box.textContent = '';
    lines.concat(mine.map(function (m) { return ['you', m]; })).forEach(function (l) {
      var p = el('p', l[0] === 'you' ? 'mine' : ''); var b = el('b', ''); b.textContent = who(l[0]) + ': '; p.appendChild(b); p.appendChild(document.createTextNode(l[1])); box.appendChild(p);
    });
    box.scrollTop = box.scrollHeight;
    $('t-state').textContent = at.live ? 'live, travelling: stop ' + (at.at + 1) + ' of ' + tv.stops.length + ', /' + tv.stops[at.at] : 'ended: its route stays';
  }
  function routeBar() {
    var fo = tvFollow, bar = $('route');
    if (!fo) { bar.hidden = true; return; }
    bar.hidden = false;
    bar.style.setProperty('--c', hsla(travelHue(fo.tv), 85, 72, 1));
    var last = fo.i >= fo.tv.stops.length - 1;
    $('r-where').textContent = travelName(fo.tv) + ' · stop ' + (fo.i + 1) + ' of ' + fo.tv.stops.length + ', /' + fo.tv.stops[fo.i] + (fo.here ? '' : ' (on the way)');
    $('r-next').textContent = last ? 'Done' : 'Next: /' + fo.tv.stops[fo.i + 1];
  }
  function routeNext() {
    var fo = tvFollow;
    if (!fo) return;
    if (fo.i >= fo.tv.stops.length - 1) { routeStop(); say('end of the route: ' + travelName(fo.tv), 3000); return; }
    fo.i++; fo.here = false; flyTo(byPath[fo.tv.stops[fo.i]]); routeBar();
  }
  function routeStop() { tvFollow = null; routeBar(); }
  function closeTravel() { if (tvOpen) tvShut[tvOpen.id] = Date.now() + 30000; tvOpen = null; $('travel').hidden = true; if (!met) document.body.classList.remove('docked-side'); }
  // ---------- the sky, never still: meteors streak past now and then, a star flares, comets cross between galaxies ----------
  var meteors = [], flares = [], comets = [];
  // ---------- wandering comets: now and then one crosses near your way, a bright head, a glowing coma and two tails
  // (dust, curving, and gas, straight). pass close and it swings you round it: your heading turns a little, the ship
  // rolls, then it lets you go on, not far off your course ----------
  var wanderers = [], wanderNext = 8, SWING_R = 280, swungSaid = false;
  function stepWanderers(dt) {
    var free = !ship.landed && !ship.trip && !deep && !warp && !surf;
    wanderNext -= dt;
    if (free && wanderers.length < 2 && wanderNext <= 0) {
      wanderNext = 25 + Math.random() * 35;
      // somewhere ahead of you, crossing your way at a slant, close enough to feel it maybe
      var f0 = forward(ship.yaw, ship.pitch), sp0 = Math.max(200, Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy + ship.vz * ship.vz));
      var lead = Math.min(6, 2200 / sp0), meet = { x: ship.x + ship.vx * lead + f0.x * 300, y: ship.y + ship.vy * lead + f0.y * 300, z: ship.z + ship.vz * lead + f0.z * 300 };
      var side = norm(cross(f0, { x: Math.random() - 0.5, y: Math.random() - 0.5, z: Math.random() - 0.5 })), miss = 90 + Math.random() * 260;
      var dir = norm({ x: side.x + (Math.random() - 0.5) * 0.6, y: side.y + (Math.random() - 0.5) * 0.6, z: side.z + (Math.random() - 0.5) * 0.6 }), v = 260 + Math.random() * 220, pass = v * lead;
      var off = norm(cross(dir, f0));
      wanderers.push({ x: meet.x - dir.x * pass + off.x * miss, y: meet.y - dir.y * pass + off.y * miss, z: meet.z - dir.z * pass + off.z * miss, d: dir, v: v, t: 0, life: lead * 2 + 6, hue: 185 + Math.random() * 30, close: false });
    }
    wanderers = wanderers.filter(function (c) {
      c.t += dt; c.x += c.d.x * c.v * dt; c.y += c.d.y * c.v * dt; c.z += c.d.z * c.v * dt;
      if (c.t > c.life) return false;
      var rx = ship.x - c.x, ry = ship.y - c.y, rz = ship.z - c.z, d = Math.sqrt(rx * rx + ry * ry + rz * rz) || 1;
      if (!free || d > SWING_R) { if (d > SWING_R * 1.5) c.close = false; return true; }
      // its pull, and the way it's going: you're swung round it, turning about the axis of the pass
      var k = Math.pow(1 - d / SWING_R, 2), ax = norm(cross({ x: rx, y: ry, z: rz }, c.d)), f1 = forward(ship.yaw, ship.pitch);
      // your nose is dragged round the way it goes, and a little toward it
      var al = c.d.x * f1.x + c.d.y * f1.y + c.d.z * f1.z, tw = { x: c.d.x - f1.x * al - rx / d * 0.4, y: c.d.y - f1.y * al - ry / d * 0.4, z: c.d.z - f1.z * al - rz / d * 0.4 };
      var turn = k * 0.9 * dt, nf = norm({ x: f1.x + tw.x * turn, y: f1.y + tw.y * turn, z: f1.z + tw.z * turn });
      ship.yaw = Math.atan2(nf.x, nf.z); ship.pitch = clamp(Math.asin(clamp(nf.y, -1, 1)), -1.45, 1.45);
      var vv = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy + ship.vz * ship.vz), drag = k * 90 * dt;
      ship.vx = nf.x * vv + c.d.x * drag; ship.vy = nf.y * vv + c.d.y * drag; ship.vz = nf.z * vv + c.d.z * drag;
      ship.roll = (ship.roll || 0) + k * 2.6 * dt * (ax.y >= 0 ? 1 : -1);
      if (!c.close) { c.close = true; sfx('pass', c); if (!swungSaid) { swungSaid = true; say('☄ a comet swung you round as it passed', 3500); } }
      return true;
    });
    if (ship.roll) { ship.roll *= Math.exp(-dt * 1.4); if (Math.abs(ship.roll) < 0.002) ship.roll = 0; }
  }
  function drawWanderers() {
    wanderers.forEach(function (c) {
      if (!proj(c.x, c.y, c.z)) return;
      var hx = P.x, hy = P.y, s = P.s, z = P.z, fade = Math.min(1, c.t / 1.5, (c.life - c.t) / 1.5) * nearFade(z, 6);
      if (fade < 0.01) return;
      // the gas tail: straight back, thin and blue. the dust tail: wider, curving off, warmer
      var tl = 340;
      if (proj(c.x - c.d.x * tl, c.y - c.d.y * tl, c.z - c.d.z * tl)) {
        var gg = g.createLinearGradient(hx, hy, P.x, P.y); gg.addColorStop(0, 'hsla(' + c.hue + ',90%,75%,' + 0.7 * fade + ')'); gg.addColorStop(1, 'hsla(' + c.hue + ',90%,60%,0)');
        g.strokeStyle = gg; g.lineWidth = Math.max(1, Math.min(4, s * 12)); g.lineCap = 'round'; g.beginPath(); g.moveTo(hx, hy); g.lineTo(P.x, P.y); g.stroke();
      }
      g.beginPath(); g.moveTo(hx, hy); var on = true;
      for (var i = 1; i <= 8; i++) { var q = i / 8 * 260, cu = q * q / 900; if (proj(c.x - c.d.x * q, c.y - c.d.y * q + cu, c.z - c.d.z * q)) g.lineTo(P.x, P.y); else { on = false; break; } }
      if (on) { g.strokeStyle = 'rgba(255,236,200,' + 0.22 * fade + ')'; g.lineWidth = Math.max(2, Math.min(12, s * 40)); g.stroke(); }
      var cr = Math.max(5, Math.min(60, s * 60));
      g.globalAlpha = fade * 0.8; g.drawImage(glowS(c.hue), hx - cr, hy - cr, cr * 2, cr * 2); g.globalAlpha = 1;
      g.fillStyle = 'rgba(245,252,255,' + fade + ')'; g.beginPath(); g.arc(hx, hy, Math.max(1.6, Math.min(5, s * 6)), 0, 6.283); g.fill();
    });
  }
  function drawNature(dt) {
    if (eaten || surf) return;
    stepWanderers(dt);
    var f = forward(ship.yaw, ship.pitch);
    // meteors: a streak somewhere ahead, every few seconds
    if (Math.random() < dt * 0.45) {
      var d0 = 200 + Math.random() * 500, sx = (Math.random() - 0.5) * d0, sy = (Math.random() - 0.3) * d0 * 0.6;
      var cx = ship.x + f.x * d0 + Math.cos(ship.yaw) * sx, cy = ship.y + f.y * d0 + sy, cz = ship.z + f.z * d0 - Math.sin(ship.yaw) * sx;
      var dir = norm({ x: Math.random() - 0.5, y: -0.3 - Math.random() * 0.5, z: Math.random() - 0.5 });
      meteors.push({ x: cx, y: cy, z: cz, d: dir, v: 260 + Math.random() * 300, t: 0, life: 0.7 + Math.random() * 0.6 });
    }
    // a star flaring: one of the near ones, a soft pulse
    if (Math.random() < dt * 0.12) {
      var stars = bodies.filter(function (b) { return !b.hole && !b.chan && b.path && dist(b, ship) < 3000; });
      if (stars.length) flares.push({ b: stars[Math.floor(Math.random() * stars.length)], t: 0, life: 2.4 });
    }
    // comets: a few at a time, each from one galaxy toward another, slow, with a long tail
    if (comets.length < 3 && famList.length > 1 && Math.random() < (comets.born ? dt * 0.08 : 1)) {
      comets.born = 1;
      var gs = famList.map(function (k) { return galaxies[k]; }).filter(Boolean).sort(function (p, q) { return dist(p, ship) - dist(q, ship); }).slice(0, 6);
      if (gs.length > 1) { var A = gs[Math.floor(Math.random() * gs.length)], B = gs[Math.floor(Math.random() * gs.length)]; if (A !== B) comets.push({ a: A, b: B, t: Math.random() * 20, life: 50 + Math.random() * 40 }); }
    }
    g.save(); g.globalCompositeOperation = 'lighter';
    meteors = meteors.filter(function (m) {
      m.t += dt; if (m.t > m.life) return false;
      var hx = m.x + m.d.x * m.v * m.t, hy = m.y + m.d.y * m.v * m.t, hz = m.z + m.d.z * m.v * m.t, tl = Math.min(m.t, 0.25) * m.v;
      if (!proj(hx, hy, hz)) return true; var x1 = P.x, y1 = P.y;
      if (!proj(hx - m.d.x * tl, hy - m.d.y * tl, hz - m.d.z * tl)) return true;
      var a = Math.sin(Math.PI * m.t / m.life), gr = g.createLinearGradient(x1, y1, P.x, P.y);
      gr.addColorStop(0, 'rgba(255,255,255,' + (0.9 * a) + ')'); gr.addColorStop(1, 'rgba(160,200,255,0)');
      g.strokeStyle = gr; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x1, y1); g.lineTo(P.x, P.y); g.stroke();
      return true;
    });
    flares = flares.filter(function (fl) {
      fl.t += dt; if (fl.t > fl.life) return false;
      var b = fl.b; if (!proj(b.x, b.y, b.z)) return true;
      var a = Math.sin(Math.PI * fl.t / fl.life), r = Math.max(6, (b.R || 10) * P.s * (2 + fl.t * 1.5));
      var gr2 = g.createRadialGradient(P.x, P.y, 0, P.x, P.y, r);
      gr2.addColorStop(0, 'rgba(255,240,210,' + (0.35 * a) + ')'); gr2.addColorStop(1, 'rgba(255,200,150,0)');
      g.fillStyle = gr2; g.beginPath(); g.arc(P.x, P.y, r, 0, 6.283); g.fill();
      return true;
    });
    var born = comets.born;
    comets = comets.filter(function (c) {
      c.t += dt; if (c.t > c.life) return false;
      var u = c.t / c.life, x = c.a.x + (c.b.x - c.a.x) * u, y = c.a.y + (c.b.y - c.a.y) * u + Math.sin(u * Math.PI) * 400, z = c.a.z + (c.b.z - c.a.z) * u;
      var fade = Math.min(1, c.t / 3, (c.life - c.t) / 3);
      if (!proj(x, y, z)) return true; var hx2 = P.x, hy2 = P.y, s = P.s;
      var back = norm({ x: c.a.x - c.b.x, y: c.a.y - c.b.y, z: c.a.z - c.b.z }), tail = 260;
      if (!proj(x + back.x * tail, y + back.y * tail + 40, z + back.z * tail)) return true;
      var gr3 = g.createLinearGradient(hx2, hy2, P.x, P.y);
      gr3.addColorStop(0, 'rgba(190,240,255,' + (0.8 * fade) + ')'); gr3.addColorStop(1, 'rgba(120,180,255,0)');
      g.strokeStyle = gr3; g.lineWidth = Math.max(1.5, Math.min(6, s * 18)); g.lineCap = 'round'; g.beginPath(); g.moveTo(hx2, hy2); g.lineTo(P.x, P.y); g.stroke();
      g.fillStyle = 'rgba(235,250,255,' + fade + ')'; g.beginPath(); g.arc(hx2, hy2, Math.max(1.5, Math.min(5, s * 10)), 0, 6.283); g.fill();
      return true;
    });
    comets.born = born;
    drawWanderers();
    g.restore();
  }

  // ---------- people going from one open directory to another: a small warm light from the one to the other, for
  // WALK_T seconds after it's shown (the server shows each a few random minutes late, and never says who) ----------
  var WALK_T = 60;
  function drawWalks() {
    if (!LIVE_ON || eaten || surf) return;
    var now = Date.now() / 1000;
    ((LIVE && LIVE.moves) || []).forEach(function (m) {
      if (m.kind !== 'walk') return;
      var u = (now - m.at / 1000) / WALK_T;
      if (u < 0 || u > 1) return;
      var to = bodyAt(m.to && m.to[0]), from = bodyAt(m.from && m.from[0]);
      if (!to) return;
      var e = u * u * (3 - 2 * u), x, y, z, a;
      if (from && from !== to) { x = from.x + (to.x - from.x) * e; y = from.y + 30 + (to.y - from.y) * e; z = from.z + (to.z - from.z) * e; a = Math.min(1, u * 8, (1 - u) * 8); }
      else { x = to.x; y = to.y + 30 + (1 - e) * 60; z = to.z; a = Math.min(1, u * 4) * Math.min(1, (1 - u) * 6); }
      if (!proj(x, y, z) || P.z > 9000) return;
      var px = P.x, py = P.y, r = clamp(5 * P.s, 1.5, 5);
      if (from && from !== to && proj(x - (to.x - from.x) * 0.04, y - (to.y - from.y) * 0.04, z - (to.z - from.z) * 0.04)) {
        g.strokeStyle = 'rgba(255,190,120,' + (0.35 * a) + ')'; g.lineWidth = r; g.lineCap = 'round'; g.beginPath(); g.moveTo(px, py); g.lineTo(P.x, P.y); g.stroke();
      }
      g.fillStyle = 'rgba(255,214,160,' + a + ')'; g.beginPath(); g.arc(px, py, r, 0, 6.283); g.fill();
    });
  }

  // the feed again every half minute: where the helpers are, who went where, the talks going on, today's news
  if (LIVE_ON) setInterval(function () {
    if (document.hidden) return;
    var x = new XMLHttpRequest();
    x.open('GET', LIVE_API + '/sheer');
    x.onload = function () {
      try {
        var d = JSON.parse(x.responseText);
        if (!LIVE || !d) return;
        LIVE.helpersAt = d.helpersAt || LIVE.helpersAt; LIVE.moves = d.moves || LIVE.moves; LIVE.news = d.news || LIVE.news;
        LIVE.helpers = d.helpers || LIVE.helpers; LIVE_TV = null;
        placesFeed(d);
      } catch (e) {}
    };
    x.send();
  }, 30000);

  function drawTravels() {
    if (eaten) return;
    travelsHere().forEach(function (tv) {
      var at = tv.pos || travelAt(tv), hue = travelHue(tv);
      tv.sx = tv.sy = -999;
      if (!at.live) {
        // a route: a dotted line through its stops, near enough
        var first = byPath[tv.stops[0]], mineNow = tvFollow && tvFollow.tv === tv;
        if (!mineNow) {
          if (dist(ship, first) > 2500 || !proj(first.x, first.y + 30, first.z)) return;
          tv.sx = P.x; tv.sy = P.y;
          g.fillStyle = hsla(hue, 80, 75, 0.85); g.beginPath(); g.arc(P.x, P.y, 3.5, 0, 6.283); g.fill();
          if (P.z < 3500) { g.font = '11px system-ui'; g.fillText('route: ' + travelName(tv), P.x + 8, P.y + 14); }
          return;
        }
        g.strokeStyle = hsla(hue, 80, 70, mineNow ? 0.7 : 0.3); g.lineWidth = mineNow ? 2 : 1; g.beginPath();
        var on = false, dots = [];
        tv.stops.forEach(function (p, n) { var b = byPath[p]; if (proj(b.x, b.y + 30, b.z)) { if (on) g.lineTo(P.x, P.y); else g.moveTo(P.x, P.y); on = true; dots.push([P.x, P.y, n]); } else on = false; });
        g.stroke();
        g.font = '10px system-ui';
        dots.forEach(function (d) {
          var cur = mineNow && d[2] === tvFollow.i;
          g.fillStyle = cur ? '#fff' : hsla(hue, 80, 75, 0.85); g.beginPath(); g.arc(d[0], d[1], cur ? 5 : 3.5, 0, 6.283); g.fill();
          g.fillStyle = '#0b0d1a'; g.fillText(String(d[2] + 1), d[0] - 2.8, d[1] + 3.5);
        });
        if (proj(first.x, first.y + 30, first.z) && P.z < 3500) {
          tv.sx = P.x; tv.sy = P.y;
          g.font = '11px system-ui'; g.fillStyle = 'hsla(' + hue + ',80%,78%,.8)'; g.fillText('route: ' + travelName(tv), P.x + 8, P.y + 14);
        }
        return;
      }
      if (!proj(at.x, at.y, at.z) || P.z > 9000) return;
      var sx = P.x, sy = P.y, z = P.z, fog = Math.exp(-z / 5000), r = clamp(5 * P.s, 2, 8);
      // a short tail behind it
      g.strokeStyle = 'hsla(' + hue + ',90%,75%,' + 0.5 * fog + ')'; g.lineWidth = Math.max(1, r * 0.5); g.beginPath(); g.moveTo(sx, sy);
      for (var k = 1; k <= 6; k++) { var q = travelAt(tv, k * 0.35); if (q.live && proj(q.x, q.y, q.z)) g.lineTo(P.x, P.y); }
      g.stroke();
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = fog;
      var gr = r * 5; g.drawImage(glowS(hue), sx - gr, sy - gr, gr * 2, gr * 2);
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
      g.fillStyle = '#fff'; g.beginPath(); g.arc(sx, sy, r * 0.5, 0, 6.283); g.fill();
      tv.sx = sx; tv.sy = sy;
      if (z < 3500) {
        g.font = '12px system-ui'; g.fillStyle = 'hsla(' + hue + ',90%,82%,' + Math.min(1, fog * 1.6) + ')';
        g.fillText(travelName(tv) + (tv.ai ? '' : ' · ' + tv.n + ' people'), sx + 10, sy - 8);
      }
    });
  }
  // ---------- channels moving with their people: when a channel's talk drifts to another directory, it moves there.
  // where it was, an explosion; its people fly to the new place, each leaving a trail; a bloom where they land. here
  // they're examples, each on its own loop ----------
  var MOVES = [
    { id: 'm1', kind: 'move', name: 'night-photos', n: 4, from: ['art/film-photography'], to: ['science/space/telescopes'] },
    { id: 'm2', kind: 'split', name: 'trail-runs', n: 5, from: ['sport/running'], to: ['sport/running', 'nature/hiking'], took: 2 },
    { id: 'm3', kind: 'merge', name: 'slow-food', n: 4, from: ['food/street-food', 'food/sourdough'], to: ['food/sourdough'] },
    { id: 'm4', kind: 'move', name: 'game-music', n: 3, from: ['games/retro'], to: ['music/synths'] }
  ];
  if (LIVE_ON) MOVES = LIVE_MOVES;
  var MOVE_LOOP = 70, BOOM = 1.6, FLY = 9, KEEP = 3, moveShift = 0;
  function moveAt(mv) { return ((Date.now() / 1000 + moveShift + hash(mv.id) % MOVE_LOOP) % MOVE_LOOP + MOVE_LOOP) % MOVE_LOOP; }
  // who goes where: a move takes everyone; a split, `took` of them to the child (the rest stay); a merge, both sides to one
  function legs(mv) {
    var out = [];
    for (var i = 0; i < mv.n; i++) {
      var a, b;
      if (mv.kind === 'split') { if (i >= mv.took) continue; a = mv.from[0]; b = mv.to[1]; }
      else if (mv.kind === 'merge') { a = mv.from[i % 2]; b = mv.to[0]; if (a === b) continue; }
      else { a = mv.from[0]; b = mv.to[0]; }
      out.push({ i: out.length, a: byPath[a], b: byPath[b] });
    }
    return out;
  }
  // a person's way from the old place to the new: a curve, each their own, spread wider the farther they go
  function movePt(mv, a, b, i, k, of) {
    var dx = b.x - a.x, dz = b.z - a.z, l = Math.sqrt(dx * dx + dz * dz) || 1, px = -dz / l, pz = dx / l;
    var e = k * k * (3 - 2 * k), side = (i - (of - 1) / 2) * l * 0.06, lift = Math.sin(k * Math.PI) * l * (0.1 + i * 0.025), bend = Math.sin(k * Math.PI) * side;
    return { x: a.x + dx * e + px * bend, y: a.y + (b.y - a.y) * e + lift, z: a.z + dz * e + pz * bend };
  }
  function moveWords(mv) {
    if (mv.real) {
      var when = ' · ' + agoText(mv.at);
      if (mv.kind === 'split') return '💥 ' + mv.took + ' of /' + mv.from[0] + ' drifted together: a new channel at /' + (mv.to[1] || mv.to[0]) + when;
      if (mv.kind === 'merge') return '💥 two channels came close: one now, at /' + mv.to[0] + ', ' + mv.n + ' people' + when;
      return '💥 a channel moved from /' + mv.from[0] + ' to /' + mv.to[0] + ', with its ' + mv.n + (mv.n === 1 ? ' person' : ' people') + when;
    }
    if (mv.kind === 'split') return '💥 ' + mv.took + ' of #' + mv.name + ' drifted together: a new channel under /' + mv.to[1];
    if (mv.kind === 'merge') return '💥 two channels came close: one now, #' + mv.name + ' at /' + mv.to[0] + ', ' + mv.n + ' people';
    return '💥 #' + mv.name + ' moved from /' + mv.from[0] + ' to /' + mv.to[0] + ', with its ' + mv.n + ' people';
  }
  var moveWas = {};
  function boom(P0, s, hue, big) {
    var u = s / (BOOM + 1.2), rr = Math.max(8, 1600 * big * Math.sqrt(u) * P0.s), fade = 1 - u, x = P0.x, y = P0.y;
    g.globalAlpha = Math.min(1, fade * 1.4); var fr = Math.max(40, 900 * big * P0.s * (1 - u * 0.5)); g.drawImage(glowS(hue), x - fr, y - fr, fr * 2, fr * 2);
    g.globalAlpha = fade * 0.5; g.drawImage(glowS(30), x - fr * 0.4, y - fr * 0.4, fr * 0.8, fr * 0.8);
    g.globalAlpha = 1;
    g.strokeStyle = 'hsla(' + hue + ',90%,80%,' + fade * 0.9 + ')'; g.lineWidth = Math.max(1.5, 8 * fade);
    g.beginPath(); g.arc(x, y, Math.max(2, rr), 0, 6.283); g.stroke();
    var rs = seeded('boom ' + hue + big);
    g.fillStyle = 'hsla(' + hue + ',90%,85%,' + fade + ')';
    for (var j = 0; j < 70; j++) { var an = rs() * 6.283, sp = (0.3 + rs()) * rr * 1.1, sz = 1.5 + rs() * 2; g.fillRect(x + Math.cos(an) * sp, y + Math.sin(an) * sp, sz, sz); }
  }
  var moveSaid = {};
  function drawMoves() {
    if (eaten) return;
    MOVES.forEach(function (mv) {
      var all = mv.from.concat(mv.to).map(function (p) { return byPath[p]; });
      if (all.some(function (b) { return !b || b.hole; })) return;
      if (!all.some(function (b) { return dist(ship, b) < 5000; })) return;
      var s = moveAt(mv), hue = hash(mv.name) % 360, L = legs(mv), s0 = moveWas[mv.id];
      moveWas[mv.id] = s;
      if (s0 != null && s0 < s) {
        if (s0 < 0.05 && s >= 0.05) sfx('boom', byPath[mv.from[0]]);
        if (s0 < BOOM * 0.6 && s >= BOOM * 0.6) sfx('move', byPath[mv.from[0]], (mv.people || []).length || 4);
        if (s0 < BOOM + FLY && s >= BOOM + FLY) sfx('form', byPath[mv.to[0]]);
      }
      if (s > BOOM + FLY + KEEP) { moveSaid[mv.id] = false; return; }
      g.globalCompositeOperation = 'lighter';
      // an explosion where each left from (a split's is smaller: most stay)
      if (s < BOOM + 1.2) {
        mv.from.forEach(function (p) { var a = byPath[p]; if (proj(a.x, a.y, a.z)) boom({ x: P.x, y: P.y, s: P.s }, s, hue, mv.kind === 'split' ? 0.55 : 1); });
        if (!moveSaid[mv.id] && s < 1 && all.some(function (b) { return dist(ship, b) < 12000; })) { moveSaid[mv.id] = true; say(moveWords(mv), 4500); }
      }
      // the people going, each a light with a trail; the trails stay a while, fading
      var k = clamp((s - BOOM * 0.6) / FLY, 0, 1), stay = s > BOOM + FLY ? 1 - (s - BOOM - FLY) / KEEP : 1;
      L.forEach(function (lg) {
        g.strokeStyle = 'hsla(' + hue + ',85%,75%,' + 0.45 * stay + ')'; g.lineWidth = 1.5; g.beginPath();
        var on = false;
        for (var q = 0; q <= 24; q++) {
          var pt = movePt(mv, lg.a, lg.b, lg.i, k * q / 24, L.length);
          if (proj(pt.x, pt.y, pt.z)) { if (on) g.lineTo(P.x, P.y); else g.moveTo(P.x, P.y); on = true; } else on = false;
        }
        g.stroke();
        if (k > 0 && k < 1) {
          var hp = movePt(mv, lg.a, lg.b, lg.i, k, L.length);
          if (proj(hp.x, hp.y, hp.z)) {
            var hr = clamp(60 * P.s, 7, 18); g.globalAlpha = 1; g.drawImage(glowS(hue), P.x - hr, P.y - hr, hr * 2, hr * 2);
            g.fillStyle = '#fff'; g.beginPath(); g.arc(P.x, P.y, 1.8, 0, 6.283); g.fill();
          }
        }
      });
      // where they land: a bloom, and what's there now
      var land = mv.kind === 'split' ? byPath[mv.to[1]] : byPath[mv.to[0]];
      if (k >= 1 && s < BOOM + FLY + 3 && proj(land.x, land.y, land.z)) {
        var bu = (s - BOOM - FLY) / 3, br = (60 + 300 * bu) * P.s;
        g.globalAlpha = 1 - bu; g.drawImage(glowS(hue), P.x - br, P.y - br, br * 2, br * 2);
      }
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      if (k > 0 && proj(land.x, land.y, land.z) && P.z < 6000) {
        var cnt = mv.kind === 'split' ? mv.took : mv.n, label = mv.kind === 'split' ? 'split off from #' + mv.name : mv.kind === 'merge' ? 'merged' : (k < 1 ? 'moving here' : 'moved here');
        g.font = '12px system-ui'; g.fillStyle = 'hsla(' + hue + ',90%,82%,' + 0.9 * stay + ')';
        g.fillText((mv.kind === 'split' ? '' : '#' + mv.name + ' · ') + cnt + ' people, ' + label, P.x + 12, P.y + 22);
      }
    });
  }
  function tapTravel(x, y) {
    var hit = null;
    travelsHere().forEach(function (tv) { if (Math.abs(tv.sx - x) < 16 && Math.abs(tv.sy - y) < 16) hit = tv; });
    if (!hit) return false;
    openTravel(hit);
    return true;
  }

  // ---------- cosmos places: nebulae, supernovae, rogue planets and the quasar. each stands for something that really
  // happened in doremi.chat (the feed's born, bursts and crowd; its black holes for the rogues), never made up. kept
  // together here; the rest of the universe only calls in (build, moveBodies, renderScene, tapAt, land, the panel) ----------
  // nebulae: three or more directories that opened within a day under one star or neighbouring ones, a soft cloud
  // round them that fades as they settle (a day old: plain stars). fly in and the panel lists what's being born.
  // supernovae: a very busy star that went deeper (split, or full so someone went under it) or closed after a big run:
  // a flash seen from afar the first time it's in view, then a shell, fading over two days, seeding its new planets.
  // rogue planets: a planet whose star closed leaves the black hole and drifts between galaxies, its talk with it, the
  // same for everyone (by the clock). the first one signed in to dock with one settles it there for everyone (the
  // worker keeps it while it's rogue, the feed's settled); signed out, it settles for you only.
  // the quasar: the day's busiest galaxy by people talking (helpers never count) beams from its middle, seen from
  // anywhere; tap the beam to fly there
  // (set on first use: the first build comes before this part of the file runs)
  var PL, PLV, PLW, PLS, NEB_LEAST, NEB_NEAR, ROGUE_SPEED, ROGUE_STEPS, QJ_LEN, QJ_SEGS;
  function plInit() {
    if (PL) return;
    PLV = new Float64Array(3); PLW = new Float64Array(3); PLS = new Float64Array(6);
    NEB_LEAST = 3; NEB_NEAR = 1400; ROGUE_SPEED = 30; ROGUE_STEPS = 12; QJ_LEN = 9000; QJ_SEGS = 8;
    var home = {};
    try { home = JSON.parse(localStorage.getItem('sheer-rogues') || '{}') || {}; } catch (e) { home = {}; }
    PL = { neb: [], bursts: [], rogues: [], quasar: null, home: home, seen: {}, segs: new Float32Array(2 * QJ_SEGS * 5), segN: 0, ms: new Float32Array(300), msN: 0, t0: 0, flashN: 0, knotN: 0 };
  }
  // after every build: what's a rogue, where the nebulae are, which stars burst, which galaxy beams
  function markPlaces() {
    plInit();
    var i, j, b;
    PL.rogues = [];
    for (i = 0; i < bodies.length; i++) {
      b = bodies[i]; b.rogue = null;
      if (!LIVE_ON || b.depth !== 3 || b.hole || b.centre || !b.chans || !b.parent || !b.parent.hole || !galaxies[b.fam]) continue;
      b.rogue = rogueRoute(b); b.orbit = null; PL.rogues.push(b);
    }
    // nebulae: the day's new directories, grouped by star (or stars close by)
    var items = [], born = (LIVE && LIVE.born) || [];
    for (i = 0; i < born.length; i++) {
      var p = livePath(born[i].path), bb = byPath[bodyPath(p)], st = byPath[p.split('/').slice(0, 2).join('/')];
      if (!p || !bb || bb.hole || !st || !(+born[i].at)) continue;
      items.push({ p: p, b: bb, s: st, at: +born[i].at, g: items.length });
    }
    function top(k) { while (items[k].g !== k) k = items[k].g = items[items[k].g].g; return k; }
    for (i = 0; i < items.length; i++) for (j = i + 1; j < items.length; j++) {
      if (items[i].s === items[j].s || (items[i].s.fam === items[j].s.fam && dist(items[i].s, items[j].s) < NEB_NEAR)) items[top(j)].g = top(i);
    }
    var groups = {};
    items.forEach(function (it, k) { var r = top(k); (groups[r] = groups[r] || []).push(it); });
    var was = {};
    PL.neb.forEach(function (N) { was[N.key] = N; });
    PL.neb = [];
    Object.keys(groups).forEach(function (r) {
      var its = groups[r];
      if (its.length < NEB_LEAST) return;
      its.sort(function (a, c) { return c.at - a.at; });
      var mem = [], stars = {};
      its.forEach(function (it) { if (mem.indexOf(it.b) < 0) mem.push(it.b); stars[it.s.path] = (stars[it.s.path] || 0) + 1; });
      var main = Object.keys(stars).sort(function (a, c) { return stars[c] - stars[a] || (a < c ? -1 : 1); })[0], key = main + ':' + its.length;
      var rs = seeded('nebula ' + main), puffs = new Float32Array(7 * 4), hues = [[345, 175], [330, 200], [12, 185], [290, 170]][hash(main) % 4];
      for (var q = 0; q < 7; q++) {
        var u = rs() * 2 - 1, a = rs() * 6.283, w = Math.sqrt(1 - u * u), k = q ? 0.35 + rs() * 0.45 : 0;
        puffs[q * 4] = w * Math.cos(a) * k; puffs[q * 4 + 1] = u * k * 0.5; puffs[q * 4 + 2] = w * Math.sin(a) * k; puffs[q * 4 + 3] = 0.55 + rs() * 0.4;
      }
      var N = was[key] || { key: key, r: 0 };
      N.items = its; N.mem = mem; N.main = main; N.fam = main.split('/')[0]; N.puffs = puffs; N.h1 = hues[0]; N.h2 = hues[1]; N.k = 0; N.sx = N.sy = N.sr = 0; N.on = false;
      N.body = N.body || { nebula: N, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, R: 60, GM: 0, kids: [], posts: [], depth: 2, seen: false, sx: 0, sy: 0, sr: 0 };
      N.body.path = main; N.body.fam = N.fam; N.body.name = 'a nebula round /' + main;
      nebAt(N);
      PL.neb.push(N);
    });
    placesBursts();
    // the quasar
    var cr = LIVE && LIVE.crowd, root = cr && livePath(cr.root), G = root && galaxies[root];
    PL.quasar = G ? { G: G, fam: root, people: +cr.people || 0, path: livePath(cr.path), sx: 0, sy: 0, on: false } : null;
  }
  // supernovae: those of the last two days whose star is here
  function placesBursts() {
    plInit();
    PL.bursts = [];
    ((LIVE && LIVE.bursts) || []).forEach(function (x) {
      var p = livePath(x.path), b = byPath[bodyPath(p)];
      if (!p || !b || !(+x.at) || Date.now() - x.at > 2 * DAY) return;
      var to = (x.to || []).map(function (q) { return byPath[bodyPath(livePath(q))]; }).filter(Boolean);
      var id = x.kind + ':' + p + ':' + x.at, close = x.kind === 'close';
      var rs = seeded('burst ' + id), knots = new Float32Array(18 * 2);
      for (var k = 0; k < 18; k++) { knots[k * 2] = rs() * 6.283; knots[k * 2 + 1] = 0.82 + rs() * 0.22; }
      PL.bursts.push({ id: id, p: p, b: b, at: +x.at, kind: x.kind, people: +x.people || 0, said: +x.said || 0, to: to,
        hue: close ? 22 : 205, h2: close ? 350 : 185, rmax: close ? 900 : 650, knots: knots, sx: 0, sy: 0, sr: 0, on: false });
    });
  }
  // the feed again (every half minute): a new supernova shows as it happens, the busiest galaxy can change
  function placesFeed(d) {
    if (!LIVE || !d) return;
    if (d.bursts) LIVE.bursts = d.bursts;
    if (d.crowd !== undefined) LIVE.crowd = d.crowd;
    if (d.born) LIVE.born = d.born;
    roguesFeed(d.settled);
    placesBursts();
    var cr = LIVE.crowd, root = cr && livePath(cr.root), G = root && galaxies[root];
    PL.quasar = G ? { G: G, fam: root, people: +cr.people || 0, path: livePath(cr.path), sx: 0, sy: 0, on: false } : null;
  }
  function burstWords(S) {
    var where = '/' + S.p, when = ' · ' + agoText(S.at), to = S.to.length ? ', to ' + S.to.map(function (t) { return '/' + t.path; }).join(', ') : '';
    if (S.kind === 'close') return '💥 a supernova: ' + where + ' closed after ' + (S.said ? countText(S.said).replace(' ever', '') + ' from ' : '') + S.people + ' people' + when;
    if (S.kind === 'full') return '💥 a supernova: ' + where + ' was full' + (S.people ? ' (' + S.people + ' people)' : '') + ', so people went deeper' + to + when;
    return '💥 a supernova: ' + where + ' was busy' + (S.people ? ' (' + S.people + ' people)' : '') + ' and some went deeper together' + to + when;
  }

  // ---------- rogue planets: a closed loop past a few galaxies of its cluster, its own and the nearest ----------
  function rogueRoute(b) {
    var G0 = galaxies[b.fam], k = chunkOf(b.fam), rs = seeded('rogue ' + b.path), near = [];
    famList.forEach(function (f) { if (f !== b.fam && galaxies[f] && chunkOf(f) === k) near.push(galaxies[f]); });
    near.sort(function (p, q) { return dist(p, G0) - dist(q, G0); });
    var gs = [G0].concat(near.slice(0, 2 + Math.floor(rs() * 2))), per = gs.length === 1 ? 4 : 2, n = gs.length * per, pts = new Float64Array(n * 3);
    gs.forEach(function (G, gi) {
      var a0 = rs() * 6.283;
      for (var h = 0; h < per; h++) {
        var a = a0 + h * 6.283 / per * (per === 4 ? 1 : 0.4), rr = G.r * (1.25 + rs() * 0.4), up = (rs() - 0.5) * G.r * 0.5, o = (gi * per + h) * 3;
        pts[o] = G.x + (G.e1.x * Math.cos(a) + G.e2.x * Math.sin(a)) * rr + G.n.x * up;
        pts[o + 1] = G.y + (G.e1.y * Math.cos(a) + G.e2.y * Math.sin(a)) * rr + G.n.y * up;
        pts[o + 2] = G.z + (G.e1.z * Math.cos(a) + G.e2.z * Math.sin(a)) * rr + G.n.z * up;
      }
    });
    var R = { pts: pts, n: n, cum: new Float64Array(n * ROGUE_STEPS + 1), len: 0, ph: rs(), home: rogueHome(b.path), col: 'hsl(' + b.ph + ',45%,72%)' };
    crPt(R, 0, PLV);
    for (var s = 1; s <= n * ROGUE_STEPS; s++) {
      crPt(R, s / ROGUE_STEPS, PLW);
      R.cum[s] = R.cum[s - 1] + Math.sqrt((PLW[0] - PLV[0]) * (PLW[0] - PLV[0]) + (PLW[1] - PLV[1]) * (PLW[1] - PLV[1]) + (PLW[2] - PLV[2]) * (PLW[2] - PLV[2]));
      PLV[0] = PLW[0]; PLV[1] = PLW[1]; PLV[2] = PLW[2];
    }
    R.len = R.cum[n * ROGUE_STEPS];
    return R;
  }
  // a smooth closed curve through its points (catmull-rom); s from 0 to n
  function crPt(R, s, out) {
    var n = R.n, P0 = R.pts, f = Math.floor(s), t = s - f, i1 = ((f % n) + n) % n, i0 = (i1 + n - 1) % n, i2 = (i1 + 1) % n, i3 = (i1 + 2) % n, t2 = t * t, t3 = t2 * t;
    for (var c = 0; c < 3; c++) {
      var p0 = P0[i0 * 3 + c], p1 = P0[i1 * 3 + c], p2 = P0[i2 * 3 + c], p3 = P0[i3 * 3 + c];
      out[c] = 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (3 * p1 - p0 - 3 * p2 + p3) * t3);
    }
  }
  // where it is along its way, d from the start
  function rogueAlong(R, d, out) {
    d = ((d % R.len) + R.len) % R.len;
    var lo = 0, hi = R.cum.length - 1;
    while (hi - lo > 1) { var mid = (lo + hi) >> 1; if (R.cum[mid] <= d) lo = mid; else hi = mid; }
    var span = R.cum[hi] - R.cum[lo] || 1;
    crPt(R, (lo + (d - R.cum[lo]) / span) / ROGUE_STEPS, out);
  }
  function rogueAt(b) {
    var R = b.rogue;
    if (R.home) { b.x = R.home.x; b.y = R.home.y; b.z = R.home.z; b.vx = b.vy = b.vz = 0; return; }
    var d = Date.now() / 1000 * ROGUE_SPEED + R.ph * R.len;
    rogueAlong(R, d, PLV); rogueAlong(R, d + ROGUE_SPEED * 0.05, PLW);
    b.x = PLV[0]; b.y = PLV[1]; b.z = PLV[2];
    b.vx = (PLW[0] - PLV[0]) * 20; b.vy = (PLW[1] - PLV[1]) * 20; b.vz = (PLW[2] - PLV[2]) * 20;
  }
  // where it's settled: by someone signed in, for everyone (a galaxy and how far from its middle), else in this browser
  function rogueHome(path) {
    var s = LIVE && LIVE.settled && LIVE.settled['/' + path], G = s && s.d && galaxies[s.g];
    if (G) return { x: G.x + s.d[0], y: G.y + s.d[1], z: G.z + s.d[2], at: s.at, shared: true };
    return PL.home[path] || null;
  }
  // the feed again: settled by someone else since, it moves there (for everyone the same)
  function roguesFeed(settled) {
    if (!LIVE || !settled) return;
    LIVE.settled = settled;
    PL.rogues.forEach(function (b) { var h = rogueHome(b.path); if (h && h.shared && (!b.rogue.home || !b.rogue.home.shared)) b.rogue.home = h; });
  }
  // docked: it stops drifting and stays where you met it. signed in, for everyone: the nearest galaxy and how far
  function reviveRogue(b) {
    var R = b.rogue;
    if (!R || R.home) return;
    R.home = PL.home[b.path] = { x: Math.round(b.x), y: Math.round(b.y), z: Math.round(b.z), at: Date.now() };
    try { localStorage.setItem('sheer-rogues', JSON.stringify(PL.home)); } catch (e) {}
    b.vx = b.vy = b.vz = 0;
    var G = null;
    famList.forEach(function (f) { var o = galaxies[f]; if (o && (!G || dist(o, b) < dist(G, b))) G = o; });
    if (G && meNow() && dist(G, b) < 8500) mePost('/web/rogue', { path: b.path, g: G.fam, d: [b.x - G.x, b.y - G.y, b.z - G.z] }).then(function (r) {
      if (!r || !r.settled || !LIVE) return;
      LIVE.settled = LIVE.settled || {};
      LIVE.settled['/' + b.path] = r.settled;
      var h = rogueHome(b.path);
      if (h && b.rogue) b.rogue.home = h;
    });
    // (after what docking itself says)
    var words = '/' + b.path + ' stops drifting: it stays here, in ' + chunkName(chunkHere(b)) + ', with its talk' + (meNow() ? '' : '. for you only: signed in, it stays here for everyone');
    setTimeout(function () { say(words, 5000); }, b.chan ? 5200 : 0);
  }
  function rogueNote(b) { return b.rogue.home ? 'its star closed · it stays where ' + (b.rogue.home.shared ? 'it was docked' : 'you docked') : 'rogue planet · its star closed, it drifts between galaxies'; }

  function nebAt(N) {
    var x = 0, y = 0, z = 0, m = N.mem, i, r = 0;
    for (i = 0; i < m.length; i++) { x += m[i].x; y += m[i].y; z += m[i].z; }
    x /= m.length; y /= m.length; z /= m.length;
    for (i = 0; i < m.length; i++) { var dx = m[i].x - x, dy = m[i].y - y, dz = m[i].z - z, d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d > r) r = d; }
    r += 600;
    N.r = N.r ? N.r + (r - N.r) * 0.02 : r;
    N.body.x = x; N.body.y = y; N.body.z = z; N.body.R = N.r * 0.3;
  }
  // as talk settles: three new ones fully lit, nothing once they're all a day old
  function nebK(N, now) {
    var s = 0;
    for (var i = 0; i < N.items.length; i++) s += clamp(1 - (now - N.items[i].at) / DAY, 0, 1);
    return clamp(s / 2.2, 0, 1);
  }
  function nebPuffS(h) { return sprite('pn' + h, [[0, 'hsla(' + h + ',70%,66%,.55)'], [0.25, 'hsla(' + h + ',65%,56%,.3)'], [0.6, 'hsla(' + h + ',60%,46%,.09)'], [1, 'hsla(' + h + ',60%,40%,0)']]); }
  function shellS(h) { return sprite('sh' + h, [[0, 'hsla(' + h + ',80%,70%,0)'], [0.62, 'hsla(' + h + ',80%,65%,.05)'], [0.84, 'hsla(' + h + ',90%,78%,.55)'], [0.9, 'hsla(' + h + ',90%,72%,.25)'], [1, 'hsla(' + h + ',90%,65%,0)']]); }

  // a stretch of a line in space, cut where it passes behind you, on screen: PLS = x0, y0, s0, x1, y1, s1
  function segOn(ax, ay, az, bx, by, bz) {
    var za = (ax - C.x) * C.fx + (ay - C.y) * C.fy + (az - C.z) * C.fz, zb = (bx - C.x) * C.fx + (by - C.y) * C.fy + (bz - C.z) * C.fz, nz = 4, k;
    if (za < nz && zb < nz) return false;
    if (za < nz) { k = (nz - za) / (zb - za); ax += (bx - ax) * k; ay += (by - ay) * k; az += (bz - az) * k; }
    else if (zb < nz) { k = (nz - zb) / (za - zb); bx += (ax - bx) * k; by += (ay - by) * k; bz += (az - bz) * k; }
    if (!proj(ax, ay, az)) return false;
    PLS[0] = P.x; PLS[1] = P.y; PLS[2] = P.s;
    if (!proj(bx, by, bz)) return false;
    PLS[3] = P.x; PLS[4] = P.y; PLS[5] = P.s;
    return true;
  }

  // behind the bodies: the nebulae's gas, the quasar's beams, the rogues' wake
  function drawPlacesBack() {
    plInit();
    PL.t0 = performance.now();
    if (eaten) return;
    var now = Date.now(), cap = 3 * Math.max(W, H), i, q;
    g.globalCompositeOperation = 'lighter';
    for (i = 0; i < PL.neb.length; i++) {
      var N = PL.neb[i];
      nebAt(N);
      N.k = nebK(N, now); N.on = false;
      if (N.k < 0.01) continue;
      var c = N.body, d = dist(c, C);
      if (!proj(c.x, c.y, c.z)) continue;
      N.sx = P.x; N.sy = P.y; N.sr = N.r * P.s; N.on = true;
      var far = clamp(1.4 - d / 30000, 0, 1), inside = clamp((d - N.r * 0.2) / (N.r * 0.9), 0.3, 1), br = RM ? 0 : T * 0.05;
      for (q = 0; q < 7; q++) {
        var o = q * 4, cb = Math.cos(br + q), sb = Math.sin(br + q), ox = N.puffs[o] * cb - N.puffs[o + 2] * sb, oz = N.puffs[o] * sb + N.puffs[o + 2] * cb;
        if (!proj(c.x + ox * N.r, c.y + N.puffs[o + 1] * N.r, c.z + oz * N.r)) continue;
        // far off, still a small soft patch
        var rr = Math.min(cap, Math.max(q ? 6 : 14, N.r * N.puffs[o + 3] * P.s));
        g.globalAlpha = N.k * far * inside * (q ? 0.42 : 0.5);
        g.drawImage(nebPuffS(q % 3 ? N.h1 : N.h2), P.x - rr, P.y - rr, rr * 2, rr * 2);
      }
      // what's being born: each new place a small bright spark
      for (q = 0; q < N.mem.length; q++) {
        var mb = N.mem[q];
        if (!proj(mb.x, mb.y, mb.z)) continue;
        var sr = Math.max(4, Math.min(40, (mb.R || 8) * 3 * P.s)) * (RM ? 1 : 0.85 + 0.15 * Math.sin(T * 2 + q));
        g.globalAlpha = N.k * far * 0.8;
        g.drawImage(glowS(N.h2), P.x - sr, P.y - sr, sr * 2, sr * 2);
      }
    }
    var Qd = PL.quasar;
    PL.segN = 0;
    if (Qd) drawQuasar(Qd, now);
    // a rogue's wake: where it drifted the last minute or so
    for (i = 0; i < PL.rogues.length; i++) {
      var b = PL.rogues[i], R = b.rogue;
      if (R.home || dist(b, C) > 6000) continue;
      var d0 = now / 1000 * ROGUE_SPEED + R.ph * R.len, px = 0, py = 0, has = false;
      g.strokeStyle = R.col; g.lineCap = 'round';
      for (q = 0; q <= 10; q++) {
        rogueAlong(R, d0 - q * 240, PLV);
        if (!proj(PLV[0], PLV[1], PLV[2])) { has = false; continue; }
        if (has) { g.globalAlpha = 0.2 * (1 - q / 11) * nearFade(P.z, 40); g.lineWidth = clamp((b.R || 6) * P.s * (0.9 - q * 0.06), 1, 5); g.beginPath(); g.moveTo(px, py); g.lineTo(P.x, P.y); g.stroke(); }
        px = P.x; py = P.y; has = true;
      }
    }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.lineCap = 'butt';
    PL.t0 = performance.now() - PL.t0;
  }
  // two beams from the galaxy's middle along its axis, a bright core, knots going out
  function drawQuasar(Qd, now) {
    var G = Qd.G, nx = G.n.x, ny = G.n.y, nz = G.n.z, segs = Q === 0 ? 5 : QJ_SEGS, w0 = 28;
    g.lineCap = 'butt';
    for (var sd = -1; sd <= 1; sd += 2) {
      for (var i = 0; i < segs; i++) {
        var t0 = i / segs, t1 = (i + 1) / segs, l0 = t0 * t0 * QJ_LEN * sd, l1 = t1 * t1 * QJ_LEN * sd;
        if (!segOn(G.x + nx * l0, G.y + ny * l0, G.z + nz * l0, G.x + nx * l1, G.y + ny * l1, G.z + nz * l1)) continue;
        // right next to it, it thins out rather than filling the view
        var ss = (PLS[2] + PLS[5]) / 2, a = Math.pow(1 - (t0 + t1) / 2, 1.4) * clamp((F / ss - 80) / 600, 0.15, 1), w = Math.max(1.2, w0 * (1 - t0 * 0.5) * ss);
        g.beginPath(); g.moveTo(PLS[0], PLS[1]); g.lineTo(PLS[3], PLS[4]);
        g.strokeStyle = 'rgb(120,170,255)'; g.globalAlpha = 0.07 * a; g.lineWidth = Math.min(90, w * 3.5 + 3); g.stroke();
        g.strokeStyle = 'rgb(170,210,255)'; g.globalAlpha = 0.2 * a; g.lineWidth = Math.min(36, w * 1.5 + 1.5); g.stroke();
        g.strokeStyle = 'rgb(235,245,255)'; g.globalAlpha = 0.85 * a; g.lineWidth = Math.max(1, Math.min(8, w * 0.45)); g.stroke();
        if (PL.segN < PL.segs.length / 5) { var o = PL.segN * 5; PL.segs[o] = PLS[0]; PL.segs[o + 1] = PLS[1]; PL.segs[o + 2] = PLS[3]; PL.segs[o + 3] = PLS[4]; PL.segs[o + 4] = w; PL.segN++; }
      }
      // knots of light going out along it
      if (!RM) for (var k = 0; k < 4; k++) {
        var u = (now / 1000 * 0.06 + k / 4) % 1, l = u * u * QJ_LEN * sd;
        if (!proj(G.x + nx * l, G.y + ny * l, G.z + nz * l)) continue;
        var kr = clamp(w0 * 3 * P.s, 2, 12);
        g.globalAlpha = 0.7 * (1 - u); g.drawImage(glowS(210), P.x - kr, P.y - kr, kr * 2, kr * 2); PL.knotN++;
      }
    }
    Qd.on = false;
    if (proj(G.x, G.y, G.z)) {
      // the core: seen from anywhere, never smaller than a bright point
      var cr = Math.min(2 * Math.max(W, H), Math.max(12, 260 * P.s));
      Qd.on = true; Qd.sx = P.x; Qd.sy = P.y;
      g.globalAlpha = 0.95; g.drawImage(glowS(210), P.x - cr, P.y - cr, cr * 2, cr * 2);
      g.globalAlpha = 0.6; g.drawImage(spikeS(210), P.x - cr * 1.6, P.y - cr * 1.6, cr * 3.2, cr * 3.2);
    }
  }
  // on top: the supernovae (flash, shell, seeds), and the few words near them
  function drawPlacesFront() {
    plInit();
    var t1 = performance.now();
    if (!eaten) {
      // (nothing drawn bigger than a few screens: right up close, P.s gets huge)
      var now = Date.now(), pn = performance.now(), i, k, cap = 3 * Math.max(W, H);
      g.globalCompositeOperation = 'lighter';
      for (i = 0; i < PL.bursts.length; i++) {
        var S = PL.bursts[i], b = S.b, age = now - S.at;
        S.on = false;
        if (age > 2 * DAY || age < 0) continue;
        var d = dist(b, C), fade = 1 - age / (2 * DAY), far = clamp(1.5 - d / 40000, 0, 1);
        if (far <= 0 || !proj(b.x, b.y, b.z)) continue;
        var x = P.x, y = P.y, s = P.s, R = S.rmax * (1 - Math.exp(-age / (3 * 3600000))) + (b.R || 10) * 3, sr = clamp(R * s, 3, cap);
        if (x + sr < 0 || y + sr < 0 || x - sr > W || y - sr > H) continue;
        S.on = true; S.sx = x; S.sy = y; S.sr = sr;
        // the first time it's in view: the burst
        if (PL.seen[S.id] == null) PL.seen[S.id] = pn;
        var ft = (pn - PL.seen[S.id]) / 1000;
        if (!RM && ft < 2.6) {
          var fk = ft < 0.25 ? ft / 0.25 : Math.pow(1 - (ft - 0.25) / 2.35, 2), fr = Math.min(cap, Math.max(70, 1400 * s) * (0.6 + ft * 0.5));
          g.globalAlpha = fk * far; g.drawImage(glowS('w'), x - fr, y - fr, fr * 2, fr * 2); PL.flashN++;
          g.globalAlpha = fk * 0.8 * far; g.drawImage(spikeS(S.hue), x - fr * 1.4, y - fr * 1.4, fr * 2.8, fr * 2.8);
        }
        // the shell, and what's left in the middle
        g.globalAlpha = 0.75 * fade * far; g.drawImage(shellS(S.hue), x - sr, y - sr, sr * 2, sr * 2);
        g.globalAlpha = 0.35 * fade * far; g.drawImage(shellS(S.h2), x - sr * 0.86, y - sr * 0.86, sr * 1.72, sr * 1.72);
        var cr = clamp((b.R || 10) * 4 * s, 5, cap);
        g.globalAlpha = 0.6 * fade * far; g.drawImage(glowS(S.hue), x - cr, y - cr, cr * 2, cr * 2);
        if (sr > 14) {
          g.fillStyle = S.kind === 'close' ? 'rgb(255,200,160)' : 'rgb(200,230,255)'; g.globalAlpha = 0.7 * fade * far;
          for (k = 0; k < 18; k++) { var an = S.knots[k * 2] + (RM ? 0 : age / 3600000 * 0.02), kr = sr * S.knots[k * 2 + 1] * 0.88; g.fillRect(x + Math.cos(an) * kr - 1, y + Math.sin(an) * kr - 1, 2, 2); }
        }
        // its seeds, going out to the new planets (the first day)
        if (age < DAY) for (k = 0; k < S.to.length; k++) {
          var tb = S.to[k];
          if (!segOn(b.x, b.y, b.z, tb.x, tb.y, tb.z)) continue;
          g.strokeStyle = 'rgb(190,225,255)'; g.globalAlpha = 0.22 * (1 - age / DAY) * far; g.lineWidth = 1; g.beginPath(); g.moveTo(PLS[0], PLS[1]); g.lineTo(PLS[3], PLS[4]); g.stroke();
          var u = RM ? 1 : ((pn / 1000 + k * 0.7) % 3) / 3, sx = PLS[0] + (PLS[3] - PLS[0]) * u, sy = PLS[1] + (PLS[4] - PLS[1]) * u, ss = 4 + 4 * (1 - u);
          g.globalAlpha = 0.9 * (1 - age / DAY) * far; g.drawImage(glowS(S.h2), sx - ss, sy - ss, ss * 2, ss * 2);
        }
      }
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      if (!noText) placesWords();
    }
    var ms = PL.t0 + (performance.now() - t1);
    PL.ms[PL.msN++ % PL.ms.length] = ms;
  }
  // a few words, only near (on a phone, only the closest), never one over another
  var PLB = new Float32Array(48), plbN = 0;
  function plWord(t, x, y) {
    var w = g.measureText(t).width / 2 + 4;
    for (var k = 0; k < plbN; k++) { var o = k * 4; if (x - w < PLB[o + 2] && PLB[o] < x + w && y - 12 < PLB[o + 3] && PLB[o + 1] < y + 4) return; }
    if (plbN < 12) { var q = plbN++ * 4; PLB[q] = x - w; PLB[q + 1] = y - 12; PLB[q + 2] = x + w; PLB[q + 3] = y + 4; }
    g.strokeText(t, x, y); g.fillText(t, x, y);
  }
  function placesWords() {
    var small = W < 500, i;
    plbN = 0;
    g.font = '11px -apple-system, "Segoe UI", Roboto, sans-serif'; g.textAlign = 'center'; g.lineJoin = 'round';
    g.strokeStyle = 'rgba(7,8,13,.85)'; g.lineWidth = 3;
    var Qd = PL.quasar;
    if (Qd && Qd.on && (!small || dist(Qd.G, C) < 9000)) {
      var t3 = 'quasar · /' + Qd.fam + ', the busiest today';
      g.globalAlpha = 0.85; g.fillStyle = '#d8ecff';
      plWord(t3, Qd.sx, Qd.sy + 26);
    }
    for (i = 0; i < PL.bursts.length; i++) {
      var S = PL.bursts[i];
      if (!S.on || dist(S.b, C) > (small ? 2500 : 6000)) continue;
      var t = S.kind === 'close' ? 'supernova · it closed after a big run' : 'supernova · it went deeper';
      g.globalAlpha = 0.85; g.fillStyle = S.kind === 'close' ? '#ffc8a8' : '#cfe6ff';
      plWord(t, S.sx, S.sy + Math.min(S.sr, H * 0.3) + 14);
    }
    for (i = 0; i < PL.neb.length; i++) {
      var N = PL.neb[i], d = dist(N.body, C);
      if (!N.on || N.k < 0.05 || d > (small ? 5000 : 14000) || d < N.r * 0.8) continue;
      var t2 = 'nebula · ' + N.items.length + ' new places';
      g.globalAlpha = 0.8 * N.k; g.fillStyle = '#f6d6ec';
      plWord(t2, N.sx, N.sy - Math.min(N.sr * 0.5, H * 0.3) - 6);
    }
    g.globalAlpha = 1;
  }

  // tapped where no body was: a supernova's shell, the quasar's beam, a nebula
  function tapPlaces(x, y) {
    plInit();
    var i, best = null, bz = Infinity;
    for (i = 0; i < PL.bursts.length; i++) {
      var S = PL.bursts[i];
      if (!S.on) continue;
      var d = Math.sqrt((S.sx - x) * (S.sx - x) + (S.sy - y) * (S.sy - y));
      if (d < Math.max(24, S.sr) && d < bz) { bz = d; best = S; }
    }
    if (best) { say(burstWords(best), 7000); wentBy(); flyTo(best.b); return true; }
    var Qd = PL.quasar;
    if (Qd) {
      var hit = Qd.on && Math.abs(Qd.sx - x) < 22 && Math.abs(Qd.sy - y) < 22;
      for (i = 0; i < PL.segN && !hit; i++) {
        var o = i * 5, ax = PL.segs[o], ay = PL.segs[o + 1], dx = PL.segs[o + 2] - ax, dy = PL.segs[o + 3] - ay, L2 = dx * dx + dy * dy || 1;
        var u = clamp(((x - ax) * dx + (y - ay) * dy) / L2, 0, 1), ex = ax + dx * u - x, ey = ay + dy * u - y;
        if (ex * ex + ey * ey < Math.pow(Math.max(14, Math.min(40, PL.segs[o + 4])), 2)) hit = true;
      }
      if (hit) {
        var to = byPath[bodyPath(Qd.path)] || byPath[Qd.fam];
        say('the busiest galaxy today: /' + Qd.fam + ', ' + Qd.people + ' people talking' + (to && to.path !== Qd.fam ? ', the most at /' + to.path : '') + '. flying there', 6000);
        if (to) { wentBy(); flyTo(to); }
        return true;
      }
    }
    for (i = 0; i < PL.neb.length; i++) {
      var N = PL.neb[i];
      if (!N.on || N.k < 0.05) continue;
      if ((N.sx - x) * (N.sx - x) + (N.sy - y) * (N.sy - y) < Math.pow(Math.max(30, N.sr * 0.7), 2)) { wentBy(); flyTo(N.body); return true; }
    }
    return false;
  }
  // docked in a nebula: not a place itself, so nothing's recorded; the panel lists the new places
  function landNebula(b) {
    ship.trip = null;
    var o = norm({ x: ship.x - b.x, y: ship.y - b.y, z: ship.z - b.z }), off = standoff(b);
    ship.landed = { b: b, ox: o.x * off, oy: o.y * off, oz: o.z * off };
    ship.x = b.x + ship.landed.ox; ship.y = b.y + ship.landed.oy; ship.z = b.z + ship.landed.oz;
    faceTo(b.x, b.y, b.z);
    openPanel(b); sfx('dock');
  }
  function renderNebula(b) {
    var N = b.nebula;
    // (the path alone in the title: the panel breaks long paths anywhere)
    $('p-kind').textContent = 'a nebula in the ' + N.fam + ' galaxy' + (N.mem.length > 1 ? ', round' : '');
    $('p-path').textContent = '/' + N.main;
    $('p-stats').textContent = N.items.length + ' new places opened here in the last day. as their talk settles, they turn into plain stars';
    $('p-news').hidden = true; $('p-meet').hidden = true; $('p-new').hidden = true; $('p-lock').hidden = true;
    $('p-off').textContent = 'fly off';
    var subs = $('p-subs'); subs.textContent = '';
    N.items.forEach(function (it) {
      var bt = el('button', null, '/' + it.p + ' · opened ' + agoText(it.at)); bt.type = 'button';
      bt.addEventListener('click', function () { flyTo(it.b); }); subs.appendChild(bt);
    });
    $('p-postsh').textContent = ''; $('p-postsh').className = 'postsh'; $('p-posts').textContent = '';
  }
  function placesDebug() {
    plInit();
    var ms = Array.prototype.slice.call(PL.ms, 0, Math.min(PL.msN, PL.ms.length)).sort(function (a, c) { return a - c; });
    return {
      neb: PL.neb.map(function (N) { return { main: N.main, n: N.items.length, k: +N.k.toFixed(2), r: Math.round(N.r), x: Math.round(N.body.x), y: Math.round(N.body.y), z: Math.round(N.body.z), on: N.on, sx: Math.round(N.sx), sy: Math.round(N.sy), sr: Math.round(N.sr) }; }),
      bursts: PL.bursts.map(function (S) { return { p: S.p, kind: S.kind, to: S.to.map(function (t) { return t.path; }), on: S.on, sx: Math.round(S.sx), sy: Math.round(S.sy), sr: Math.round(S.sr), seen: PL.seen[S.id] != null }; }),
      rogues: PL.rogues.map(function (b) { return { p: b.path, x: Math.round(b.x), y: Math.round(b.y), z: Math.round(b.z), home: b.rogue.home ? (b.rogue.home.shared ? 'shared' : 'local') : false, len: Math.round(b.rogue.len), seen: b.seen, sx: Math.round(b.sx), sy: Math.round(b.sy) }; }),
      quasar: PL.quasar && { fam: PL.quasar.fam, people: PL.quasar.people, path: PL.quasar.path, on: PL.quasar.on, sx: Math.round(PL.quasar.sx), sy: Math.round(PL.quasar.sy), segs: PL.segN, seg: Array.prototype.slice.call(PL.segs, 0, PL.segN * 5).map(Math.round), G: { x: Math.round(PL.quasar.G.x), y: Math.round(PL.quasar.G.y), z: Math.round(PL.quasar.G.z), n: PL.quasar.G.n } },
      rm: RM, flashes: PL.flashN, knots: PL.knotN,
      ms: ms.length ? { p50: +ms[ms.length >> 1].toFixed(3), p95: +ms[Math.floor(ms.length * 0.95)].toFixed(3), n: ms.length } : null
    };
  }
  // ---------- (end of cosmos places) ----------

  function toggleSound() {
    soundOn = !soundOn;
    try { localStorage.setItem('try-sound', soundOn ? 'on' : 'off'); } catch (e) {}
    if (soundOn) audioStart();
    soundIcon();
    say(soundOn ? 'sound on: a soft wind, stars softly near you, black holes rumble, people\'s audio plays near it' : 'sound off');
  }

  var gradeC = null, gradeKey = '';
  function drawGrade() {
    if (Q === 0) return;
    var key = W + 'x' + H;
    if (key !== gradeKey) {
      gradeKey = key; gradeC = document.createElement('canvas'); gradeC.width = Math.max(1, Math.round(W / 2)); gradeC.height = Math.max(1, Math.round(H / 2));
      var x = gradeC.getContext('2d'), w = gradeC.width, hh = gradeC.height;
      var gr = x.createRadialGradient(w / 2, hh / 2, Math.min(w, hh) * 0.35, w / 2, hh / 2, Math.max(w, hh) * 0.75);
      gr.addColorStop(0, 'rgba(6,8,22,0)'); gr.addColorStop(1, 'rgba(6,8,22,.5)');
      x.fillStyle = gr; x.fillRect(0, 0, w, hh);
    }
    g.drawImage(gradeC, 0, 0, W, H);
    if (RM) return;
    // cool shadows, warm lights, gently
    g.globalCompositeOperation = 'soft-light';
    g.fillStyle = 'rgba(40,70,140,.10)'; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'source-over';
  }

  function drawWarn() {
    if (holeK <= 0 || eaten) return;
    var k = holeK * (RM ? 1 : 0.85 + 0.15 * Math.sin(T * 6));
    var gr = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75);
    gr.addColorStop(0, 'rgba(150,40,200,0)');
    gr.addColorStop(1, 'rgba(200,60,140,' + (0.6 * k) + ')');
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
  }

  // past the horizon: the whole outside, squeezed into a shrinking bright circle ahead, then a point, then nothing


  var outsideView = false;

  // ---------- webgl, for what the 2d canvas can't do well: drawn on a canvas of its own, then put into the main
  // one. no webgl (old browsers): the plainer 2d versions stay ----------
  var glc = document.createElement('canvas'), gl = null;
  try { gl = glc.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true, depth: true }) || glc.getContext('experimental-webgl'); } catch (e) { gl = null; }
  function glProgram(vs, fs) {
    function sh(type, src) {
      var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(s)); return null; }
      return s;
    }
    var v = sh(gl.VERTEX_SHADER, vs), f = sh(gl.FRAGMENT_SHADER, fs);
    if (!v || !f) return null;
    var p = gl.createProgram(); gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(p)); return null; }
    p.u = {}; var n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (var i = 0; i < n; i++) { var info = gl.getActiveUniform(p, i); p.u[info.name] = gl.getUniformLocation(p, info.name); }
    return p;
  }
  function glSize(scale) {
    var w = Math.max(2, Math.round(W * scale)), h = Math.max(2, Math.round(H * scale));
    if (glc.width !== w || glc.height !== h) { glc.width = w; glc.height = h; }
    gl.viewport(0, 0, w, h);
    return { w: w, h: h, k: scale };
  }
  var quadBuf = null;
  function glQuad(p) {
    if (!quadBuf) { quadBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); }
    var loc = gl.getAttribLocation(p, 'aQ');
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // ---------- close to a black hole, seen as it is: the picture of everything else, bent. light is traced back
  // from your eye through the space round the hole (in horizon radii): what falls in is the dark, what comes out
  // shows the scene from the way it left. a hot ring (some have one) shows over and under the dark, its near side
  // brighter. a spinning one drags light round with it. inside a spinning one: between its horizons the way out
  // shrinks behind you; inside the inner one, its blue walls all round and the ring in the middle ----------
  var BH_VS = 'attribute vec2 aQ; void main(){ gl_Position = vec4(aQ, 0.0, 1.0); }';
  var BH_FS = [
    '#ifdef GL_FRAGMENT_PRECISION_HIGH', 'precision highp float;', '#else', 'precision mediump float;', '#endif',
    'uniform sampler2D uScene; uniform vec2 uC, uV; uniform float uF, uFt;',
    'uniform vec3 uCam, uR, uU, uFw, uN, uDiskC;',
    'uniform float uA, uT, uSteps, uMode, uRin, uRing, uDisk, uDiskIn, uCore;',
    'float hash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }',
    'float noise(vec3 x){ vec3 i = floor(x); vec3 f = fract(x); f = f*f*(3.0-2.0*f);',
    '  return mix(mix(mix(hash(i), hash(i+vec3(1,0,0)), f.x), mix(hash(i+vec3(0,1,0)), hash(i+vec3(1,1,0)), f.x), f.y),',
    '             mix(mix(hash(i+vec3(0,0,1)), hash(i+vec3(1,0,1)), f.x), mix(hash(i+vec3(0,1,1)), hash(i+vec3(1,1,1)), f.x), f.y), f.z); }',
    'float fbm(vec3 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++){ s += a * noise(p); p *= 2.03; a *= 0.5; } return s; }',
    'vec3 stars(vec3 d, float sc){ vec3 p = d * sc; vec3 c = floor(p); float h = hash(c);',
    '  if (h < 0.93) return vec3(0.0); vec3 o = vec3(hash(c+7.1), hash(c+3.3), hash(c+5.7));',
    '  float r = length(fract(p) - o); return mix(vec3(1.0,0.85,0.7), vec3(0.75,0.85,1.0), hash(c+1.9)) * smoothstep(0.07, 0.0, r) * (h - 0.93) * 12.0; }',
    // far off, where the picture doesn't reach: a dim sky like the game's own
    'vec3 backdrop(vec3 d){ return vec3(0.027, 0.031, 0.051) + stars(d, 110.0) * 0.8 + stars(d, 260.0) * 0.45; }',
    // past the picture's edge: its edge colours carried on, with stars, so the light doesn't go dark there
    'vec3 scene(vec3 d){ float z = dot(d, uFw), zc = max(z, 0.05);',
    '  vec2 uv = vec2(uC.x + uFt * dot(d, uR) / zc, uC.y - uFt * dot(d, uU) / zc) / uV;',
    '  float m = smoothstep(0.0, 0.03, uv.x) * smoothstep(1.0, 0.97, uv.x) * smoothstep(0.0, 0.03, uv.y) * smoothstep(1.0, 0.97, uv.y) * smoothstep(0.02, 0.08, z);',
    '  vec3 edge = texture2D(uScene, clamp(uv, 0.002, 0.998)).rgb * 0.85 + backdrop(d) - vec3(0.027, 0.031, 0.051);',
    '  return mix(edge, texture2D(uScene, clamp(uv, 0.0, 1.0)).rgb, m); }',
    // the ring: a glowing band round the middle, seen from any side (edge on too)
    'vec3 ringLight(vec3 o, vec3 d, float tmax){ float c = 0.0, h = 0.0, dt = tmax / 40.0;',
    '  for (int i = 0; i < 40; i++){ vec3 p = o + d * (float(i) + 0.5) * dt; float z = dot(p, uN); float q = length(vec2(length(p - uN * z) - uRing, z));',
    '    c += exp(-q * q / (uRing * uRing * 0.0025)) * dt; h += exp(-q * q / (uRing * uRing * 0.09)) * dt; }',
    '  return vec3(1.0, 0.93, 0.8) * c / (uRing * 0.05) * 0.5 + vec3(1.0, 0.68, 0.38) * h / (uRing * 0.3) * 0.18; }',
    'vec3 heat(float t){ t = clamp(t, 0.0, 2.0); vec3 c = mix(vec3(0.5,0.05,0.0), vec3(1.0,0.45,0.1), smoothstep(0.0,0.45,t));',
    '  c = mix(c, vec3(1.0,0.9,0.75), smoothstep(0.4,0.9,t)); return mix(c, vec3(0.7,0.82,1.0), smoothstep(0.95,1.6,t)); }',
    'void main(){',
    '  vec2 px = vec2(gl_FragCoord.x, uV.y - gl_FragCoord.y); vec2 s = (px - uC) / uF;',
    '  vec3 dir = normalize(uFw + uR * s.x - uU * s.y); vec3 col = vec3(0.0); float r0 = length(uCam);',
    '  if (uMode < 0.5) {',
    '    vec3 pos = uCam, vel = dir; vec3 hv = cross(pos, vel); float h2 = dot(hv, hv); float a = 0.0, rmin = 1e9; bool hit = false;',
    // far off, light runs straight until it's near: skip to 30 horizon radii (or miss it altogether)
    '    if (r0 > 30.0) { float bq = dot(pos, vel), cq = dot(pos, pos) - 900.0, dq = bq * bq - cq;',
    '      if (dq < 0.0 || -bq - sqrt(dq) < 0.0) { gl_FragColor = vec4(scene(dir), 1.0); return; }',
    '      pos += vel * (-bq - sqrt(dq)); }',
    '    for (int i = 0; i < 400; i++) {',
    '      if (float(i) >= uSteps) break;',
    '      float r = length(pos); rmin = min(rmin, r); if (r < 1.0) { hit = true; break; }',
    '      float dt = clamp(0.06 * r, 0.01, 1.0);',
    '      vec3 acc = -1.5 * h2 * pos / pow(r, 5.0);',
    '      if (uA > 0.0) { vec3 nn = pos / r; vec3 B = (3.0 * dot(uN, nn) * nn - uN) * (uA / (r * r * r)); acc += cross(vel, B) * 0.8; }',
    '      vec3 prev = pos; vel += acc * dt; pos += vel * dt;',
    '      if (uDisk > 0.0) { float s0 = dot(prev, uN), s1 = dot(pos, uN);',
    '        if (s0 * s1 < 0.0) { vec3 q = mix(prev, pos, s0 / (s0 - s1)); float rq = length(q);',
    '          if (rq > uDiskIn && rq < 9.5) {',
    '            vec3 ph = normalize(cross(uN, q)); float vo = sqrt(0.5 / rq);',
    '            float g = 1.0 / (sqrt(1.0 - vo * vo) * (1.0 + vo * dot(ph, normalize(vel)))) * sqrt(max(0.05, 1.0 - 1.0 / rq));',
    '            float ang = atan(dot(q, cross(uN, ph)), dot(q, ph)) - uT * 2.0 * pow(rq, -1.5);',
    '            float sw = fbm(vec3(rq * 1.9, cos(ang) * 2.6, sin(ang) * 2.6)), fine = noise(vec3(rq * 9.0, cos(ang) * 9.0, sin(ang) * 9.0));',
    '            float dens = smoothstep(uDiskIn, uDiskIn + 0.5, rq) * smoothstep(9.5, 6.0, rq) * (0.25 + 0.75 * sw) * (0.6 + 0.4 * sin(rq * 11.0 + sw * 7.0)) * (0.75 + 0.5 * fine);',
    '            float tmp = pow(3.0 / rq, 0.75) * g;',
    '            vec3 dc = mix(heat(tmp * 0.95), uDiskC * (0.5 + 0.9 * tmp), 0.7) * pow(min(g, 2.5), 3.0) * dens * 1.3;',
    '            col += dc * (1.0 - a); a += dens * 0.85 * (1.0 - a); if (a > 0.98) break; } } }',
    '      if (r > 40.0 && dot(pos, vel) > 0.0) break;',
    '    }',
    '    if (!hit && a < 1.0) col += scene(normalize(vel)) * (1.0 - a);',
    // falling in, before it pulls you apart: everything that ever fell, its light piled up, a perfect sphere in the middle
    '    if (uCore > 0.0) { float bi = sqrt(h2), cr = 1.15 * uCore; float sph = smoothstep(cr, cr * 0.97, bi), gl2 = exp(-max(bi - cr, 0.0) * 3.5 / max(uCore, 0.05)) * 0.25 * uCore;',
    '      col = mix(col, vec3(1.0, 0.9, 0.74) * 0.82, sph) + vec3(1.0, 0.86, 0.66) * gl2 * (1.0 - sph); }',
    '    gl_FragColor = vec4(min(col, vec3(1.0)), 1.0); return;',
    '  }',
    '  if (uMode < 1.5) {',
    // between the horizons: behind you, the way out squeezed into a shrinking circle; ahead, the inner one, bright
    '    vec3 n = uCam / r0; float c = dot(dir, n), fr = clamp((r0 - uRin) / (1.0 - uRin), 0.0, 1.0), al = mix(0.35, 1.3, fr), th = acos(clamp(c, -1.0, 1.0));',
    '    if (th < al) { float k = th / al; vec3 p = normalize(dir - n * c + 1e-5); col = backdrop(normalize(n * cos(k * 3.0) + p * sin(k * 3.0))) * 1.3 * vec3(0.8, 0.9, 1.2); }',
    '    col += vec3(0.7, 0.8, 1.0) * exp(-pow((th - al) / 0.03, 2.0)) * 0.5;',
    '    col += vec3(0.3, 0.45, 1.0) * smoothstep(-0.1, -1.0, c) * (0.15 + 0.85 * pow(1.0 - fr, 2.0)) * (0.5 + 0.8 * fbm(dir * 4.0 + vec3(0.0, uT, 0.0)));',
    '    col += ringLight(uCam, dir, 2.0 * r0) * 0.8;',
    '  } else {',
    // inside the inner horizon: its walls all round, the whole outside's future squeezed blue; the ring in the middle,
    // and through it a warm light from wherever it leads
    '    float b = dot(uCam, dir), cc = dot(uCam, uCam) - uRin * uRin, t = -b + sqrt(max(0.0, b * b - cc)); vec3 hp = uCam + dir * t;',
    '    col = vec3(0.08, 0.12, 0.38) * (0.4 + 0.9 * fbm(hp * 5.0 / uRin + vec3(uT * 0.2))) + backdrop(normalize(hp)) * 1.1 * vec3(0.7, 0.85, 1.2);',
    '    float dn = dot(dir, uN);',
    '    if (abs(dn) > 1e-4) { float tp = -dot(uCam, uN) / dn; if (tp > 0.0 && tp < t) { vec3 q = uCam + dir * tp; float rho = length(q);',
    '      if (rho < uRing) col = mix(col, vec3(1.0, 0.62, 0.32) * (0.3 + 0.7 * fbm(q * 18.0 + vec3(uT))) + stars(dir, 90.0), 0.75);',
    '    } }',
    '    col += ringLight(uCam, dir, t);',
    '  }',
    '  col = 0.85 * (1.0 - exp(-col * 1.2));',
    '  gl_FragColor = vec4(col, 1.0);',
    '}'].join('\n');
  var bhProg = null, bhFailed = false, sceneTex = null;
  function bhReady() {
    if (!gl || bhFailed) return false;
    if (!bhProg) { bhProg = glProgram(BH_VS, BH_FS); if (!bhProg) { bhFailed = true; return false; } }
    return true;
  }
  // a hole's own look: a hot ring or none, and its colour
  function ringOf(b) {
    // amber, blue-white, crimson, violet, teal, gold. a third have none
    var hues = [28, 212, 2, 276, 168, 46], h = hash('ring ' + b.path);
    return h % 3 === 0 ? null : { hue: hues[hash('ring colour ' + b.path) % hues.length] };
  }
  function hslRgb(h, s, l) {
    s /= 100; l /= 100;
    var k = function (n) { return (n + h / 30) % 12; }, a = s * Math.min(l, 1 - l);
    var f = function (n) { return l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))); };
    return [f(0), f(8), f(4)];
  }
  // hottest to coolest, in its colour
  var ringPals = {};
  function ringPal(hue) {
    if (ringPals[hue]) return ringPals[hue];
    var L = [96, 88, 76, 64, 52, 40], S = [35, 65, 88, 95, 95, 90];
    return (ringPals[hue] = L.map(function (l, i) { var c = hslRgb(hue, S[i], l); return Math.round(c[0] * 255) + ',' + Math.round(c[1] * 255) + ',' + Math.round(c[2] * 255); }));
  }
  function ringSprite(hue, i) { var c = ringPal(hue)[i]; return sprite('r' + hue + '_' + i, [[0, 'rgba(' + c + ',1)'], [0.3, 'rgba(' + c + ',.45)'], [1, 'rgba(' + c + ',0)']]); }

  // the scene under it is drawn wider than the screen (DEEP_WIDE of the view), so light bent round from the sides
  // still finds something
  var DEEP_WIDE = 0.55;
  // inside the inner horizon, where the ring is: marked, or an arrow at the edge toward it
  // what's said takes no more room than it needs: blank lines become one, and past 8 lines the rest flows on (the backend does the same)
  function fewLines(s) {
    var out = [], ls = String(s).replace(/[\u2800\u3164\u115F\u1160\uFFA0]/g, ' ').split(/\r\n|[\r\n\u2028\u2029]/), i, l;
    for (i = 0; i < ls.length; i++) {
      l = ls[i].replace(/[\s\u200B\u200C\u2060\uFEFF]/g, '') ? ls[i].replace(/\s+$/, '') : '';
      if (!l && (!out.length || !out[out.length - 1])) continue;
      out.push(l);
    }
    while (out.length && !out[out.length - 1]) out.pop();
    if (out.length > 8) out.push(out.splice(7).filter(Boolean).map(function (x) { return x.trim(); }).join(' '));
    return out.join('\n');
  }
  function drawRingMark() {
    if (!deep || deep.zone !== 'free') return;
    var h = deep.h, on = proj(h.x, h.y, h.z) && P.x > 30 && P.x < W - 30 && P.y > 90 && P.y < H - 60;
    var x, y, text = 'the ring: through it, on to the ' + hopTo(h) + ' galaxy';
    if (on) { x = P.x; y = P.y - 18; }
    else {
      var lx = h.x - C.x, ly = h.y - C.y, lz = h.z - C.z, sx = lx * C.rx + ly * C.ry + lz * C.rz, sy = -(lx * C.ux + ly * C.uy + lz * C.uz), sl = Math.sqrt(sx * sx + sy * sy) || 1;
      x = clamp(CX + sx / sl * W, 60, W - 60); y = clamp(CY + sy / sl * H, 110, H - 70);
      text = (Math.abs(sx) > Math.abs(sy) ? (sx > 0 ? '→ ' : '← ') : (sy > 0 ? '↓ ' : '↑ ')) + text;
    }
    g.font = '600 12px -apple-system, "Segoe UI", Roboto, sans-serif'; g.textAlign = 'center';
    g.strokeStyle = 'rgba(7,8,13,.85)'; g.lineWidth = 3; g.strokeText(text, x, y);
    g.fillStyle = '#ffd9a8'; g.fillText(text, x, y); g.textAlign = 'left';
  }
  // the scene the lens bends, at the size the lens draws it, not the screen's every pixel (a phone's is 12 MB a frame)
  var sceneCv = null, sceneG = null;
  function sceneUpload(w, h) {
    if (!sceneCv) { sceneCv = document.createElement('canvas'); sceneG = sceneCv.getContext('2d'); }
    if (sceneCv.width !== w || sceneCv.height !== h) { sceneCv.width = w; sceneCv.height = h; }
    sceneG.drawImage(canvas, 0, 0, w, h);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sceneCv);
  }
  function drawDeepGL(Fs) {
    if (!deep || !bhReady()) return false;
    var Ft = F; F = Fs;
    var h = deep.h, sc = Q === 2 ? 1 : Q === 1 ? 0.7 : 0.5, steps = Q === 2 ? 220 : Q === 1 ? 150 : 100;
    var vp = glSize(sc);
    if (!sceneTex) {
      sceneTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, sceneTex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    }
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, sceneTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    sceneUpload(vp.w, vp.h);
    var cam = { x: (C.x - h.x) / h.Rh, y: (C.y - h.y) / h.Rh, z: (C.z - h.z) / h.Rh }, r = Math.sqrt(cam.x * cam.x + cam.y * cam.y + cam.z * cam.z);
    // inside a spinning one, what you see is from where the ship is (the camera can be just outside)
    var rs = Math.sqrt(deep.p.x * deep.p.x + deep.p.y * deep.p.y + deep.p.z * deep.p.z);
    if (h.centre && rs < 1) { cam = { x: deep.p.x, y: deep.p.y, z: deep.p.z }; r = rs; }
    var mode = !h.centre || r > 1 ? 0 : r > R_IN ? 1 : 2, N = h.axis || ringAxis(h), ring = h.ring, rc = ring ? hslRgb(ring.hue, 90, 60) : [0, 0, 0];
    gl.useProgram(bhProg);
    var u = bhProg.u, k = vp.w / W;
    gl.uniform1i(u.uScene, 0);
    gl.uniform2f(u.uC, CX * k, CY * k); gl.uniform2f(u.uV, vp.w, vp.h); gl.uniform1f(u.uF, F * k); gl.uniform1f(u.uFt, Ft * k);
    gl.uniform3f(u.uCam, cam.x, cam.y, cam.z); gl.uniform3f(u.uR, C.rx, C.ry, C.rz); gl.uniform3f(u.uU, C.ux, C.uy, C.uz); gl.uniform3f(u.uFw, C.fx, C.fy, C.fz);
    gl.uniform3f(u.uN, N.x, N.y, N.z); gl.uniform3f(u.uDiskC, rc[0], rc[1], rc[2]);
    gl.uniform1f(u.uA, h.centre ? SPIN : 0); gl.uniform1f(u.uT, T); gl.uniform1f(u.uSteps, steps); gl.uniform1f(u.uMode, mode);
    gl.uniform1f(u.uRin, R_IN); gl.uniform1f(u.uRing, RING); gl.uniform1f(u.uDisk, ring ? 1 : 0); gl.uniform1f(u.uDiskIn, h.centre ? 1.5 : 2.6);
    gl.uniform1f(u.uCore, h.centre ? 0 : clamp((NO_RETURN + 1.2 - r) / (NO_RETURN + 0.2), 0, 1));
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    glQuad(bhProg);
    g.setTransform(DPR, 0, 0, DPR, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    g.imageSmoothingEnabled = true;
    if (sc < 1 && 'filter' in g) g.filter = 'blur(' + (0.6 / sc).toFixed(1) + 'px)';
    var din = clamp((performance.now() - (deep.t0 || 0)) / 1500, 0, 1);
    g.globalAlpha = din * din * (3 - 2 * din);
    g.drawImage(glc, 0, 0, W, H);
    g.globalAlpha = 1; g.filter = 'none';
    return true;
  }
  // from outside too, the nearest big one on screen is traced for real (light bent round it, the ring over and
  // under it, the photon ring), only in a box round it. the rest stay 2d
  var glHole = null, holeCv = null, holeG = null;
  function pickGlHole() {
    glHole = null;
    if (!isReal()) return; // arcade: the 2d holes as they were. realistic: traced
    if (deep || eaten || Q === 0 || surf || !bhReady()) return;
    var best = 0, min = Q === 2 ? 50 : 90;
    for (var i = 0; i < bodies.length; i++) {
      var b = bodies[i];
      if (!b.hole || !proj(b.x, b.y, b.z)) continue;
      var px = b.Rh * 10 * F / Math.max(dist(b, C), 1);
      if (px < min || P.x < -px || P.x > W + px || P.y < -px || P.y > H + px) continue;
      if (px > best) { best = px; glHole = b; }
    }
  }
  function drawHoleGL() {
    var h = glHole; if (!h || !proj(h.x, h.y, h.z)) return;
    var cx = P.x, cy = P.y, d = Math.max(dist(h, C), 1), half = Math.min(Math.max(W, H), h.Rh * 11 * F / d);
    var x0 = Math.max(0, Math.floor(cx - half)), y0 = Math.max(0, Math.floor(cy - half)), x1 = Math.min(W, Math.ceil(cx + half)), y1 = Math.min(H, Math.ceil(cy + half));
    if (x1 - x0 < 4 || y1 - y0 < 4) return;
    var sc = Q === 2 ? 0.75 : 0.5, vp = glSize(sc), k = vp.w / W;
    if (!sceneTex) {
      sceneTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, sceneTex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    }
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, sceneTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    sceneUpload(vp.w, vp.h);
    var N = h.centre ? h.axis : ringAxis(h), ring = h.ring, rc = ring ? hslRgb(ring.hue, 90, 60) : [0, 0, 0];
    gl.useProgram(bhProg);
    var u = bhProg.u;
    gl.uniform1i(u.uScene, 0);
    gl.uniform2f(u.uC, CX * k, CY * k); gl.uniform2f(u.uV, vp.w, vp.h); gl.uniform1f(u.uF, F * k); gl.uniform1f(u.uFt, F * k);
    gl.uniform3f(u.uCam, (C.x - h.x) / h.Rh, (C.y - h.y) / h.Rh, (C.z - h.z) / h.Rh); gl.uniform3f(u.uR, C.rx, C.ry, C.rz); gl.uniform3f(u.uU, C.ux, C.uy, C.uz); gl.uniform3f(u.uFw, C.fx, C.fy, C.fz);
    gl.uniform3f(u.uN, N.x, N.y, N.z); gl.uniform3f(u.uDiskC, rc[0], rc[1], rc[2]);
    gl.uniform1f(u.uA, h.centre ? SPIN : 0); gl.uniform1f(u.uT, T); gl.uniform1f(u.uSteps, Q === 2 ? 170 : 120); gl.uniform1f(u.uMode, 0);
    gl.uniform1f(u.uRin, R_IN); gl.uniform1f(u.uRing, RING); gl.uniform1f(u.uDisk, ring ? 1 : 0); gl.uniform1f(u.uDiskIn, h.centre ? 1.5 : 2.6); gl.uniform1f(u.uCore, 0);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    // only the box round it
    var bx = Math.floor(x0 * k), by = Math.floor((H - y1) * k), bw = Math.ceil((x1 - x0) * k), bh = Math.ceil((y1 - y0) * k);
    gl.enable(gl.SCISSOR_TEST); gl.scissor(bx, by, bw, bh);
    glQuad(bhProg);
    gl.disable(gl.SCISSOR_TEST);
    // its edge fades into the scene, so the box never shows
    var bw2 = x1 - x0, bh2 = y1 - y0;
    if (!holeCv) { holeCv = document.createElement('canvas'); holeG = holeCv.getContext('2d'); }
    var ow = Math.ceil(bw2 * k), oh = Math.ceil(bh2 * k);
    if (holeCv.width !== ow || holeCv.height !== oh) { holeCv.width = ow; holeCv.height = oh; }
    holeG.globalCompositeOperation = 'copy'; holeG.drawImage(glc, x0 * k, y0 * k, bw2 * k, bh2 * k, 0, 0, ow, oh);
    holeG.globalCompositeOperation = 'destination-in';
    var hcx = (cx - x0) * k, hcy = (cy - y0) * k, hr = half * k, fg = holeG.createRadialGradient(hcx, hcy, hr * 0.72, hcx, hcy, hr * 0.98);
    fg.addColorStop(0, 'rgba(0,0,0,1)'); fg.addColorStop(1, 'rgba(0,0,0,0)');
    holeG.fillStyle = fg; holeG.fillRect(0, 0, ow, oh);
    g.setTransform(DPR, 0, 0, DPR, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.imageSmoothingEnabled = true;
    g.drawImage(holeCv, 0, 0, ow, oh, x0, y0, bw2, bh2);
    drawHoleGL.box = [x0, y0, x1, y1];
  }
  // a still hole's ring lies in a plane of its own, tilted from its galaxy's
  function ringAxis(b) {
    var G = galaxies[b.fam], tl = 0.35 + (hash(b.path) % 30) / 100, ct = Math.cos(tl), st = Math.sin(tl);
    var e2 = { x: G.e2.x * ct + G.n.x * st, y: G.e2.y * ct + G.n.y * st, z: G.e2.z * ct + G.n.z * st };
    return norm(cross(G.e1, e2));
  }

  // ---------- close to a black hole, you fly it yourself. within DEEP_IN horizon radii its pull takes over the
  // flying (speeds in horizon radii a second, so near a small one everything's small and slow).
  // a still one: further out your engine can still get you away; nearer than NO_RETURN its pull is stronger than
  // the engine, and that close there are no steady orbits either, so however you fight it, it has you in the end.
  // the difference in pull nose to tail stretches the ship toward it and thins it (spaghetti), more the closer.
  // a spinning one has three spheres. the ergosphere: space turns with it and takes you round; push outward and the
  // turning adds to it, throwing you clear. between its horizons: every way leads in, you can only steer sideways.
  // inside the inner horizon: fly as you like, but never out. only the ring in the middle leads on, to another
  // galaxy ----------
  // the inner sphere's made roomy (a real one would be smaller), so the ring's always in sight and there's room to fly
  var deep = null, DEEP_IN = 13, NO_RETURN = 4.6, ACC = 1.0, RING = 0.32, R_IN = 0.75;
  function ergoR(p, r, N) { var c = (p.x * N.x + p.y * N.y + p.z * N.z) / (r || 1); return (1 + Math.sqrt(1 - SPIN * SPIN * c * c)) / (1 + Math.sqrt(1 - SPIN * SPIN)); }
  function enterDeep(h) {
    var p = { x: (ship.x - h.x) / h.Rh, y: (ship.y - h.y) / h.Rh, z: (ship.z - h.z) / h.Rh };
    var v = { x: ship.vx / h.Rh, y: ship.vy / h.Rh, z: ship.vz / h.Rh }, vl = Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z);
    if (vl > 0.5) { v.x *= 0.5 / vl; v.y *= 0.5 / vl; v.z *= 0.5 / vl; }
    // into the real thing in steps, never a jump: the last frame fades out, the traced view fades in over it, and the
    // camera eases in to its new distance
    veilStart(1.5, 0.04);
    deep = { h: h, p: p, v: v, zone: '', back: ship.back, tide: 1, n: { x: 0, y: 1, z: 0 }, t0: performance.now() };
    ship.trip = null; ship.docking = null; ship.landed = null; ship.spd = 0; ship.aim = null;
    closePanel();
    say(h.centre ? 'a spinning black hole, with three spheres inside. its pull takes over here: time slows, everything slows' : 'a black hole: its pull takes over here. turn round and boost to get away, while you still can', 5000);
  }
  function stepDeep(dt, fwd, rev, side, turnX, turnY) {
    var d = deep, h = d.h, p = d.p, v = d.v, N = h.axis || { x: 0, y: 1, z: 0 };
    ship.tx = (ship.tx || 0) + (clamp(turnX, -1, 1) - (ship.tx || 0)) * Math.min(1, dt * 3.4);
    ship.ty = (ship.ty || 0) + (clamp(turnY, -1, 1) - (ship.ty || 0)) * Math.min(1, dt * 3.4);
    ship.yaw = wrapA(ship.yaw + ship.tx * 1.9 * dt * turnSign());
    ship.pitch = wrapA(ship.pitch + ship.ty * 1.5 * dt);
    var f = forward(ship.yaw, ship.pitch), rx = Math.cos(ship.yaw), rz = -Math.sin(ship.yaw);
    var push = fwd ? 1 : rev ? -0.6 : 0;
    ship.thrust = fwd ? 1 : rev ? -1 : side ? 1 : 0;
    var ax = (f.x * push + rx * side * 0.6) * ACC, ay = f.y * push * ACC, az = (f.z * push + rz * side * 0.6) * ACC;
    var r = Math.sqrt(p.x * p.x + p.y * p.y + p.z * p.z) || 1e-3, n = { x: p.x / r, y: p.y / r, z: p.z / r }, zone, gk = 0;
    if (!h.centre) {
      // as strong as your engine at NO_RETURN, stronger inside it
      gk = ACC * Math.pow(NO_RETURN / r, 2);
      zone = r < NO_RETURN ? 'caught' : 'near';
    } else {
      var rE = ergoR(p, r, N);
      if (r > rE) { zone = 'out'; gk = ACC * 0.7 * Math.pow(1.6 / r, 2); }
      else if (r > 1) {
        zone = 'ergo'; gk = ACC * 1.25 / (r * r);
        // pushing outward here, the turning space adds to it
        var outw = ax * n.x + ay * n.y + az * n.z;
        if (outw > 0) { ax += n.x * outw * 1.8; ay += n.y * outw * 1.8; az += n.z * outw * 1.8; }
      }
      else if (r > R_IN) { zone = 'trap'; gk = ACC * 0.6; }
      else zone = 'free';
    }
    if (zone !== 'free') { ax -= n.x * gk; ay -= n.y * gk; az -= n.z * gk; }
    // backing off before the point of no return: full force, straight out, more than its pull, and falling in stops
    // quickly, so you get away before you're taken
    if (rev && !fwd && (zone === 'near' || zone === 'out' || zone === 'ergo')) {
      ax = n.x * ACC * 1.3; ay = n.y * ACC * 1.3; az = n.z * ACC * 1.3;
      var vin = v.x * n.x + v.y * n.y + v.z * n.z;
      if (vin < 0) { var cut = Math.min(1, dt * 3); v.x -= n.x * vin * cut; v.y -= n.y * vin * cut; v.z -= n.z * vin * cut; }
    }
    v.x += ax * dt; v.y += ay * dt; v.z += az * dt;
    // no steady orbits this close to a still one: going round, you sink
    if (!h.centre && r < 3) {
      var vr = v.x * n.x + v.y * n.y + v.z * n.z, kk = Math.min(1, dt * 0.9 * (3 - r));
      v.x -= (v.x - n.x * vr) * kk; v.y -= (v.y - n.y * vr) * kk; v.z -= (v.z - n.z * vr) * kk;
    }
    // a spinning one takes you round with it, faster close in
    if (h.centre && zone !== 'free') {
      var ph = norm(cross(N, n)), want = 2.4 / Math.max(r * r, 0.3), vp = v.x * ph.x + v.y * ph.y + v.z * ph.z, dk = Math.min(1, dt * (zone === 'out' ? 0.4 : 2.5));
      v.x += ph.x * (want - vp) * dk; v.y += ph.y * (want - vp) * dk; v.z += ph.z * (want - vp) * dk;
    }
    // inside, free: it eases like open space
    if (zone === 'free') { var dm = 1 - Math.min(1, dt * 0.8); v.x *= dm; v.y *= dm; v.z *= dm; }
    // close in, the slowing clock: the last stretch takes its time
    var vl = Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z), cap = isReal() ? (zone === 'free' ? 0.75 : h.centre ? 0.6 : 0.25 + 0.2 * r) : zone === 'free' ? 1.5 : h.centre ? 1.3 : 0.7 + 0.3 * r;
    if (vl > cap) { v.x *= cap / vl; v.y *= cap / vl; v.z *= cap / vl; }
    // between the horizons: never outward
    if (zone === 'trap') { var vr2 = v.x * n.x + v.y * n.y + v.z * n.z; if (vr2 > -0.25) { v.x += n.x * (-0.25 - vr2); v.y += n.y * (-0.25 - vr2); v.z += n.z * (-0.25 - vr2); } }
    var p0 = { x: p.x, y: p.y, z: p.z };
    p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt;
    var r1 = Math.sqrt(p.x * p.x + p.y * p.y + p.z * p.z) || 1e-3;
    if (zone === 'free') {
      // its walls: there's no way out of the inner horizon
      var lim = R_IN * 0.96;
      if (r1 > lim) {
        p.x *= lim / r1; p.y *= lim / r1; p.z *= lim / r1;
        var vo = (v.x * p.x + v.y * p.y + v.z * p.z) / lim;
        if (vo > 0) { v.x -= p.x / lim * vo * 1.5; v.y -= p.y / lim * vo * 1.5; v.z -= p.z / lim * vo * 1.5; }
        if (!d.walled) { d.walled = true; say('no way out: this is the inner horizon. only the ring in the middle leads on', 3500); }
      }
      // through the ring: on to another galaxy
      var s0 = p0.x * N.x + p0.y * N.y + p0.z * N.z, s1 = p.x * N.x + p.y * N.y + p.z * N.z;
      if (s0 * s1 < 0) {
        var tq = s0 / (s0 - s1), qx = p0.x + (p.x - p0.x) * tq, qy = p0.y + (p.y - p0.y) * tq, qz = p0.z + (p.z - p0.z) * tq;
        if (Math.sqrt(qx * qx + qy * qy + qz * qz) < RING) { deep = null; ship.back = d.back0 || ship.back; hop({ h: h, to: hopTo(h) }); return; }
      }
    }
    ship.x = h.x + p.x * h.Rh; ship.y = h.y + p.y * h.Rh; ship.z = h.z + p.z * h.Rh;
    ship.vx = v.x * h.Rh; ship.vy = v.y * h.Rh; ship.vz = v.z * h.Rh; ship.spd = 0;
    d.n = { x: -p.x / r1, y: -p.y / r1, z: -p.z / r1 };
    // time slows near it; a still one's pull stretches you, a big spinning one's hardly does
    // a hint of slowing clocks, never slow motion
    timeRate = (isReal() ? 0 : 0.7) + (isReal() ? 1 : 0.3) * (h.centre ? (zone === 'free' ? 0.6 : Math.sqrt(Math.max(0.05, 1 - 0.5 / Math.max(r1, 0.5)))) : Math.sqrt(Math.max(0.03, 1 - 1 / Math.max(r1, 1))));
    d.tide = h.centre ? 1 : 1 + 7 / Math.pow(Math.max(r1, 1), 4) - 7 / Math.pow(DEEP_IN, 4);
    // the camera comes in closer, so the ship stays the same size on screen as everything round it shrinks
    d.back += (clamp(r1 * h.Rh * 0.22, 2.2, ship.back) - d.back) * Math.min(1, dt * 1.6);
    if (zone !== d.zone) {
      var was = d.zone; d.zone = zone;
      if (zone === 'caught') say("past the point of no return: its pull is stronger than your engine now. fight it all you like", 4500);
      else if (zone === 'ergo') say('the ergosphere: space itself turns here, and you with it. push outward: it throws you clear', 4500);
      if (zone === 'caught') sfx('groan');
      if (zone === 'trap') say('the outer horizon: no way back. every way you turn leads further in', 4000);
      else if (zone === 'free') say('inside the inner horizon: fly as you like, but there is no way out. the ring in the middle leads on', 5000);
      else if (zone === 'out' && was === 'ergo') { v.x += n.x * 0.8; v.y += n.y * 0.8; v.z += n.z * 0.8; say('thrown clear by the turning space', 2500); }
    }
    if (!h.centre && r1 < NO_RETURN + 0.4 && !d.chimed) { d.chimed = true; sfx('chime'); }
    if (!h.centre && r1 < 2.2 && !d.stretched) { d.stretched = true; say("your nose is pulled harder than your tail: you're being stretched", 3500); }
    // in: a still one has you
    if (!h.centre && r1 < 1.02) { eat(h); return; }
    if (r1 > DEEP_IN + 1) {
      var sp = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy + ship.vz * ship.vz);
      veilStart(1.2, 0); deep = null; timeRate = 1;
      // out, facing the way you were: no turning you round, you fly on the way you look
      var hd = noseDir(); ship.spd = Math.min(560, Math.max(160, sp * 6));
      ship.vx = hd.x * ship.spd; ship.vy = hd.y * ship.spd; ship.vz = hd.z * ship.spd;
      say('away from it', 2000);
    }
  }
  // close to or in a black hole: no words on the sky
  function inHole() { return !!(eaten || deep || holeK > 0.35); }
  function render(dt) {
    noText = inHole();
    $('say').style.visibility = noText ? 'hidden' : '';
    var F0 = F;
    if (warp) F = F0 / (1 + 0.6 * Math.sin(Math.PI * Math.min(1, warp.t / warp.dur)));
    renderScene(dt);
    F = F0;
    if (emerge > 0) { g.setTransform(DPR, 0, 0, DPR, 0, 0); g.globalAlpha = 1; g.fillStyle = 'rgba(236,242,255,' + Math.min(0.4, emerge / 2.5) + ')'; g.fillRect(0, 0, W, H); emerge -= dt; }
    if (warp) { g.setTransform(DPR, 0, 0, DPR, 0, 0); drawWarp(); }
  }
  function renderScene(dt) {
    var c = center();
    CX += (c.x - CX) * Math.min(1, dt * 6); CY += (c.y - CY) * Math.min(1, dt * 6);
    camera();
    gxBank(dt); // looks: banking
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#07080d';
    g.fillRect(0, 0, W, H);
    var Fs = F;
    if (deep && bhReady()) F = Fs * DEEP_WIDE;
    pickGlHole();
    setLenses();
    gxSky(); // looks: milky way and far star layers
    drawSky();
    drawDeep();
    drawGas();
    drawGalaxies();
    drawPlacesBack();
    drawTraffic();
    drawOrbits();
    drawSol();
    drawBodies();
    drawPeople();
    drawWormholes();
    drawNature(Math.min(0.1, dt || 0.016));
    drawWalks();
    drawHelpers();
    drawTravels();
    drawMoves();
    drawPlacesFront();
    cpDraw(); // cosmos-people: belts, probes, stations, eclipses
    tourDraw(); // the tour: its 🤖 guide
    drawDust();
    gxStreaks(); // looks: streaks at speed
    // close to a black hole: all of it, bent round the hole
    if (!drawDeepGL(Fs)) drawHoleGL();
    F = Fs;
    drawBubble();
    if (!eaten) drawShip();
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    drawFlare();
    drawGrade();
    gxGrain(); // looks: grain, so gradients show no steps
    if (!eaten && !deep) { drawLabels(); drawGoHint(); }
    solPtr = null;
    if (!noText) { drawSolPointer(); drawHud(dt); if (deep) drawRingMark(); else drawWarn(); }
    noText = false;
    if (flash > 0) { if (!RM) { g.fillStyle = 'rgba(200,220,255,' + flash + ')'; g.fillRect(0, 0, W, H); } flash = Math.max(0, flash - dt * 2.2); }
  }

  // ---------- what's shown around the canvas ----------
  var sayTimer = 0;
  // in the search bar: in place of its hint when it fits on the line and you're not typing, otherwise the bar grows
  // for a moment to hold it under the line, then shrinks back
  // starting to type while something is said in the bar: it moves under the line, out of your way
  $('q').addEventListener('focus', function () { var f = $('find'); if (f.classList.contains('tell-in')) { f.classList.remove('tell-in'); f.classList.add('tell-below'); document.body.classList.add('tell-below'); } });
  function say(text, ms) {
    var el = $('say'), form = $('find'), q = $('q');
    el.textContent = text; el.hidden = false; el.style.opacity = 1; document.body.classList.add('saying');
    var busy = document.activeElement === q || !!q.value || !$('results').hidden;
    form.classList.remove('tell-below'); form.classList.add('tell-in');
    if (busy || el.scrollWidth > el.clientWidth + 1) { form.classList.remove('tell-in'); form.classList.add('tell-below'); }
    document.body.classList.toggle('tell-below', form.classList.contains('tell-below'));
    clearTimeout(sayTimer);
    sayTimer = setTimeout(function () {
      el.style.opacity = 0; document.body.classList.remove('saying');
      sayTimer = setTimeout(function () { el.hidden = true; form.classList.remove('tell-in', 'tell-below'); document.body.classList.remove('tell-below'); }, 300);
    }, ms || 3200);
  }

  var lastHud = 0;
  function hud() {
    nearBody = ship.docking ? ship.docking.b : null;
    var w = $('warn');
    w.hidden = !(holeK > 0.02 && !eaten && !ship.trip);
    var now = performance.now();
    if (now - lastHud > 200) {
      lastHud = now;
      var sp = Math.round(Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy + ship.vz * ship.vz));
      if (ship.landed) sp = 0;
      if (surf) sp = Math.round(surf.v);
      var sr = $('speedR');
      if (ship.hyper && !surf) sp = ship.hyper.k * LIGHT;
      if (document.activeElement !== sr && !sr.dragging) sr.value = speedSlider(Math.abs(sp));
      sr.style.setProperty('--k', +sr.value / 100);
      showC();
      var wh = 'deep space, ' + chunkName(chunkHere(ship));
      if (warp) wh = 'in a wormhole';
      else if (ship.hyper) wh = 'in a warp bubble, ' + chunkName(chunkHere(ship));
      else if (ship.trip) wh = 'on the way to ' + (ship.trip.b.point ? ship.trip.b.label : '/' + ship.trip.b.path);
      else if (ship.docking) wh = 'docking with /' + ship.docking.b.path;
      else if (surf && surf.gl && surf.sol) wh = vlen(surf.p) - PL_R > 200 ? 'in orbit round ' + surf.sol.name : surf.overC ? 'flying over ' + surf.overC.n + (galOfLand(surf.overC.n) ? ', the ' + galOfLand(surf.overC.n) + ' galaxy' : '') : 'flying over ' + surf.sol.name;
      else if (surf && surf.gl) wh = vlen(surf.p) - PL_R > 200 ? 'in orbit round /' + surf.b.chan.path : surf.over ? 'flying over #' + surf.over.c.name + (surf.over.cool ? ', frozen' : '') : 'flying over the sea of /' + surf.b.chan.path;
      else if (surf) wh = 'down on #' + surf.b.chan.name;
      else if (ship.landed) wh = 'docked with ' + (ship.landed.b.chan ? '#' + ship.landed.b.chan.name : '/' + ship.landed.b.path);
      else {
        var gd = Infinity;
        famList.forEach(function (f) { var G = galaxies[f], d = dist(G, ship); if (d < G.r * 1.3 && d < gd) { gd = d; wh = 'the ' + f + ' galaxy'; } });
      }
      $('where').textContent = wh;
      $('coords').textContent = coordsText(ship);
      var hd = surf ? '' : [heading(), ahead()].filter(Boolean).join(', ');
      $('heading').textContent = hd; $('heading').hidden = !hd;
      var fb = $('farBar'); fb.hidden = !hd || !aheadD; if (aheadD) fb.firstChild.style.width = Math.round(clamp(aheadD / 40000, 0.03, 1) * 100) + '%';
    }
  }
  function kindName(b) {
    if (b.hole) return b.centre ? 'spinning black hole' : 'still black hole';
    if (b.wild) return 'debris, found out here';
    if (b.chans && b.chans.length > 1) return b.cool ? 'closed channels, cooling' : 'channels';
    if (b.chan) return b.cool ? 'closed channel, cooling' : 'channel';
    return b.kind === 'core' ? STYPES[b.stype || 'main'].name : b.kind;
  }

  // ---------- landed: the panel ----------
  var open = null, picked = [];
  function openPanel(b, focusId) {
    if (open !== b) replaysEnd();
    if (!ship.docking) sfx('open');
    open = b; picked = [];
    $('p-text').value = ''; $('p-msg').textContent = ''; $('p-make-msg').textContent = ''; $('p-name').value = '';
    $('panel').hidden = false;
    $('panel').scrollTop = 0;
    document.body.classList.add('landed');
    renderPanel(focusId);
  }
  function closePanel() {
    replaysEnd();
    open = null;
    $('panel').hidden = true;
    document.body.classList.remove('landed');
    if (document.activeElement && $('panel').contains(document.activeElement)) document.activeElement.blur();
  }

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  // a real picture with a helper's line (never made by an ai): our copy, loaded when it's near, credited under it
  // (author, licence, where it's from) with a link to the file's own page
  function picView(pic) {
    var box = el('div', 'hpic'), page = /^https:\/\//.test(pic.page || '') ? pic.page : '', img = el('img');
    img.src = (/^\//.test(pic.u) ? LIVE_API : '') + pic.u; img.alt = pic.t || 'Photo'; img.loading = 'lazy'; img.decoding = 'async';
    if (pic.w && pic.h) { img.width = pic.w; img.height = pic.h; }
    var words = 'Photo: ' + [pic.by, pic.lic, pic.src].filter(Boolean).join(' \u00b7 '), credit = el('small', 'credit');
    if (page) {
      var a = el('a'); a.href = page; a.target = '_blank'; a.rel = 'noopener'; a.appendChild(img); box.appendChild(a);
      var c = el('a', null, words); c.href = page; c.target = '_blank'; c.rel = 'noopener'; credit.appendChild(c);
    } else { box.appendChild(img); credit.textContent = words; }
    box.appendChild(credit);
    return box;
  }

  // ---------- a helper place's lines the first time: one after another, as if said now (typing, then the line).
  // which you've seen is kept per place (its last line seen), so a next visit replays only the new ones. the last
  // REPLAY_MOST at most; show all, leaving or reduced motion: all at once ----------
  var SEEN_KEY = 'sheer-seen', SEEN_MOST = 2000, REPLAY_MOST = 8, REPLAYS = {};
  function lineKey(l) { return hash(l[0] + '\n' + l[1]).toString(36); }
  function seenOf(path) { try { return (JSON.parse(localStorage.getItem(SEEN_KEY) || '{}') || {})[path] || ''; } catch (e) { return ''; } }
  function seenMark(path, l) {
    try {
      var all = JSON.parse(localStorage.getItem(SEEN_KEY) || '{}') || {};
      // the latest seen last, the oldest pruned first
      delete all[path]; all[path] = lineKey(l);
      var ks = Object.keys(all);
      ks.slice(0, Math.max(0, ks.length - SEEN_MOST)).forEach(function (k) { delete all[k]; });
      localStorage.setItem(SEEN_KEY, JSON.stringify(all));
    } catch (e) {}
  }
  // called as a helper room's lines are drawn: els, each line's element by lineKey, in the order said; box holds them
  function replayRoom(c, els, box) {
    if (!c.helpers || !c.lines.length) return;
    listenBtn(c, box);
    var R = REPLAYS[c.path];
    if (!R) {
      var seen = seenOf(c.path), n = c.lines.length, from = 0;
      for (var i = n - 1; i >= 0; i--) if (lineKey(c.lines[i]) === seen) { from = i + 1; break; }
      if (from >= n) return;
      if (RM) { seenMark(c.path, c.lines[n - 1]); return; }
      R = REPLAYS[c.path] = { path: c.path, q: [], at: 0, typing: false, t: 0, dots: null, all: null, step: 0 };
      for (var j = Math.max(from, n - REPLAY_MOST); j < n; j++) R.q.push(lineKey(c.lines[j]));
      R.go = true;
    }
    R.c = c; R.els = els; R.box = box;
    R.by = {}; c.lines.forEach(function (l) { R.by[lineKey(l)] = l; });
    // the ones before it, already said: at once, a little faded
    Object.keys(els).forEach(function (k) { if (R.q.indexOf(k) < 0) els[k].style.opacity = '0.6'; });
    R.all = el('button', 'sug replay-all', 'show all'); R.all.type = 'button';
    R.all.addEventListener('click', function () { replayEnd(R); });
    box.insertBefore(R.all, box.firstChild);
    replayShow(R, false);
    if (R.go) { R.go = false; replayNext(R); }
  }
  function replayShow(R, scroll) {
    R.q.forEach(function (k, i) { var a = R.els[k]; if (a) a.style.display = i < R.at ? '' : 'none'; });
    if (R.dots && R.dots.parentNode) R.dots.parentNode.removeChild(R.dots);
    R.dots = null;
    var next = R.els[R.q[R.at]], l = R.by[R.q[R.at]];
    if (R.typing && next && l) {
      var a = el('article', 'post typing'), p = el('p');
      whoLine(p, l[0], chanLabel(open || {}, R.c));
      var d = el('span', 'dots'); d.appendChild(el('i')); d.appendChild(el('i')); d.appendChild(el('i'));
      p.appendChild(d); a.appendChild(p);
      next.parentNode.insertBefore(a, next);
      R.dots = a;
    }
    var shown = R.dots || R.els[R.q[R.at - 1]];
    if (scroll && shown && shown.scrollIntoView) shown.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  function replayNext(R) {
    clearTimeout(R.t);
    if (R.at >= R.q.length) return replayEnd(R);
    // not in view (another channel open, or the panel shut): wait
    if (!R.box || !document.body.contains(R.box) || R.box.offsetParent === null) { R.t = setTimeout(function () { replayNext(R); }, 500); return; }
    var l = R.by[R.q[R.at]], prev = R.at ? R.by[R.q[R.at - 1]] : null;
    if (!l) { R.at++; return replayNext(R); }
    // helper voices: the gap a conversation has (sayGap); after a voice, what its line left for this one
    var gap = R.gap != null ? R.gap : Math.max(120, sayGap(prev, l, false));
    R.gap = null;
    R.typing = false; replayShow(R, false);
    var paced = Math.min(5000, 1500 + 30 * l[1].length);
    function said() { R.typing = false; R.at++; seenMark(R.path, l); replayShow(R, true); }
    R.t = setTimeout(function () {
      R.typing = true; replayShow(R, true);
      if (!sayAuto()) { R.t = setTimeout(function () { said(); replayNext(R); }, paced); return; }
      // read aloud: the line shows as its voice starts, the next once it's over (or just before, when it cuts in).
      // no voice: as text, paced
      var t0 = Date.now(), voiced = false, step = ++R.step, mine = function () { return REPLAYS[R.path] === R && R.step === step; };
      var nx = R.by[R.q[R.at + 1]], g = nx ? sayGap(l, nx, true) : 0;
      sayIt(R.path, l, function (on) { voiced = on; if (on && mine()) said(); }, function () {
        if (!mine()) return;
        if (voiced) { R.gap = Math.max(0, g); replayNext(R); return; }
        R.t = setTimeout(function () { said(); replayNext(R); }, Math.max(0, paced - (Date.now() - t0)));
      }, sayHow(R.c, l, nx, g));
    }, gap);
  }
  function replayEnd(R) {
    clearTimeout(R.t); R.step++;
    R.at = R.q.length; R.typing = false;
    if (R.els) replayShow(R, false);
    if (R.all && R.all.parentNode) R.all.parentNode.removeChild(R.all);
    var last = R.c && R.c.lines[R.c.lines.length - 1];
    if (last) seenMark(R.path, last);
    if (REPLAYS[R.path] === R) { delete REPLAYS[R.path]; sayStop(); }
  }
  function replaysEnd() { Object.keys(REPLAYS).forEach(function (k) { replayEnd(REPLAYS[k]); }); sayHalt(); }

  // read aloud, each helper in its own voice (HELPERS[].voice), made the first time anyone listens. plays by itself
  // as the lines come, like doremi.chat's "play voice messages by themselves" (on, unless your account says off), with
  // sound on and once you've tapped the page (browsers want that); otherwise 🔊 on the place, to listen
  var SAY_ON = true, TAPPED = false, sayEl = null, sayDone = null;
  ['pointerdown', 'keydown', 'touchstart'].forEach(function (ev) { document.addEventListener(ev, function () { TAPPED = true; }, true); });
  if (meNow()) mePost('/web/controls').then(function (r) { if (r && r.controls && r.controls.voice === false) SAY_ON = false; });
  function sayAuto() { return SAY_ON && soundOn && TAPPED && !document.hidden; }
  function voiceOf(k) { for (var i = 0; i < HELPERS.length; i++) if (HELPERS[i].key === k) return HELPERS[i].voice; return null; }

  // ---------- helper voices: a conversation, not a reading. the gap before the next line (ms from the end of the
  // last): quick after a question, a breath when the same one goes on, longer before a new thought. a line that
  // reacts to the last one (oh, ha, right, their name) now and then cuts in just before it ends (below 0), never
  // over a question. and while one talks, another there now and then goes "mm" or "yeah", quietly ----------
  var SAY_REACT = /^(oh|ah|aw+|ha+|hah|haha|heh|hm+|mm+|huh|ooh|wow|right|yes|yeah|yep|no|nope|nah|wait|well|exactly|true|really|sure|okay|ok|see|so|fair|pretty much|something like|kind of|sort of|totally|definitely|maybe|of course|that's|thats|same|me too)\b/i;
  var SAY_CUT = 0.3, SAY_BACK = 0.22, SAY_BACK_VOL = 0.3, SAY_BACK_N = 5;
  var sayTails = [], sayBacks = [], sayPre = null, sayHeld = false, sayBackAt = 0;
  function sayName(k) { for (var i = 0; i < HELPERS.length; i++) if (HELPERS[i].key === k) return HELPERS[i].name; return ''; }
  // a question anywhere in it: answered quickly, never cut into
  function sayAsks(l) { return /\?/.test(l[1]); }
  function sayReacts(prev, l) {
    var n = sayName(prev[0]);
    return SAY_REACT.test(l[1]) || (!!n && new RegExp('\\b' + n + '\\b', 'i').test(l[1]));
  }
  function sayGap(prev, l, voiced) {
    if (!prev) return 350;
    var r = Math.random();
    if (prev[0] === l[0]) return 250 + r * 200;
    if (sayAsks(prev)) return 150 + r * 200;
    if (sayReacts(prev, l)) return voiced && Math.random() < SAY_CUT ? -(150 + r * 150) : 200 + r * 300;
    return 700 + r * 700;
  }
  // what goes with a line as it's said: how early the next one comes in, the next one fetched meanwhile (so it can),
  // and who might be heard listening (another helper there, the one it answers first)
  function sayHow(c, l, nx, g) {
    var who = [], prev = c && c.lines ? c.lines[c.lines.indexOf(l) - 1] : null;
    if (prev && prev[0] !== l[0]) who.push(prev[0]);
    ((c && c.people) || []).concat(nx ? [nx[0]] : []).forEach(function (k) { if (k !== l[0] && who.indexOf(k) < 0 && voiceOf(k)) who.push(k); });
    return { early: g < 0 ? -g : 0, next: nx && voiceOf(nx[0]) ? nx : null, back: who[0] || null };
  }
  function sayUrl(path, l) { return LIVE_API + '/sheer/say?path=' + encodeURIComponent('/' + path) + '&k=' + lineKey(l); }
  // the radio waits while any helper talks
  function sayHoldSync() {
    var R = window.idealisticRadio, busy = !!(sayEl && sayEl.__on) || sayTails.length > 0;
    if (busy !== sayHeld) { sayHeld = busy; if (R && R.hold) R.hold(busy); }
  }
  function sayDrop(list, a) { var i = list.indexOf(a); if (i >= 0) list.splice(i, 1); }
  function sayQuiet(a) { try { a.pause(); } catch (e) {} }
  // a listening sound, quiet, somewhere in the middle of the line: only when there's room before it ends
  function sayBackOn(a, how, l, dur) {
    if (!how.back || Date.now() - sayBackAt < 6000 || Math.random() >= SAY_BACK || dur < 2500) return;
    var n = Math.floor(Math.random() * SAY_BACK_N);
    if (n === SAY_BACK_N - 1 && sayAsks(l)) n = 1;
    var b = new Audio(LIVE_API + '/sheer/say/back?h=' + how.back + '&n=' + n), at = dur * (0.35 + Math.random() * 0.25), room = sayAsks(l) ? 1400 : 1000;
    b.volume = SAY_BACK_VOL;
    sayBacks.push(b);
    var gone = function () { sayDrop(sayBacks, b); };
    b.addEventListener('ended', gone); b.addEventListener('error', gone);
    setTimeout(function () {
      var bd = isFinite(b.duration) && b.duration > 0 ? b.duration * 1000 : 700, left = (a.duration - a.currentTime) * 1000;
      // not there yet, the line moved on, or too near its end: not this time
      if (sayEl !== a || a.paused || b.readyState < 2 || !isFinite(left) || left - bd < room || !sayAuto()) { sayQuiet(b); gone(); return; }
      sayBackAt = Date.now();
      var p = b.play(); if (p && p.catch) p.catch(gone);
    }, at);
  }
  // ---------- (end of helper voices' rhythm) ----------

  // one line: started() as its voice starts (or right away when there's none), done() once it's over (how.early:
  // that much before, its end still heard)
  function sayIt(path, l, started, done, how) {
    how = how || {};
    sayMainStop();
    if (!voiceOf(l[0])) { started(false); done(); return; }
    var url = sayUrl(path, l), a = sayPre && sayPre.url === url ? sayPre.a : new Audio(url), on = false, over = false, t = 0, te = 0;
    if (sayPre && sayPre.a !== a) sayQuiet(sayPre.a);
    sayPre = null;
    sayEl = a;
    function end() {
      if (over) return;
      over = true; clearTimeout(t); clearTimeout(te);
      if (sayEl === a) { sayEl = null; sayDone = null; }
      a.__on = false; sayHoldSync();
      if (!on) started(false);
      done();
    }
    // the next one comes in now: this one goes on to its end by itself
    function cut() {
      if (over || sayEl !== a) return;
      sayTails.push(a);
      var off = function () { sayDrop(sayTails, a); sayHoldSync(); };
      a.addEventListener('ended', off); a.addEventListener('error', off); a.addEventListener('pause', off);
      over = true; clearTimeout(t); sayEl = null; sayDone = null;
      done();
    }
    sayDone = end;
    // nothing playing in a while (it didn't come, or the day's voices are used up): go on as text
    t = setTimeout(end, 8000);
    a.addEventListener('ended', end); a.addEventListener('error', end);
    var p = a.play();
    var go = function () {
      if (over) return;
      on = true; clearTimeout(t);
      a.__on = true; sayHoldSync();
      started(true);
      var dur = isFinite(a.duration) && a.duration > 0 ? a.duration * 1000 : 0;
      t = setTimeout(end, (dur || Math.min(8000, 1500 + 60 * l[1].length)) + 1500);
      if (dur && how.early) te = setTimeout(cut, Math.max(0, dur - (a.currentTime || 0) * 1000 - how.early));
      // the next line, fetched while this one plays (it's what you're listening to next)
      if (how.next) sayPre = { url: sayUrl(path, how.next), a: new Audio(sayUrl(path, how.next)) };
      if (dur) sayBackOn(a, how, l, dur);
    };
    if (p && p.then) p.then(go, end); else go();
  }
  // stopped from outside (leaving, show all, a second tap): any chain of lines waiting for the next one ends too
  var SAY_GEN = 0;
  function sayHalt() { SAY_GEN++; sayStop(); }
  function sayMainStop() {
    var d = sayDone;
    if (sayEl) sayQuiet(sayEl);
    if (d) d();
    sayEl = null; sayDone = null;
  }
  // everything: the line, the end of the last one, the listening sounds, the next one fetched
  function sayStop() {
    sayMainStop();
    sayTails.slice().forEach(sayQuiet); sayTails = [];
    sayBacks.slice().forEach(sayQuiet); sayBacks = [];
    if (sayPre) { sayQuiet(sayPre.a); sayPre = null; }
    sayHoldSync();
  }
  // 🔊: a place's lines, one after another, in their voices (again: stop)
  function listenBtn(c, box) {
    if (!c.helpers || !c.lines.length) return;
    var bt = el('button', 'replay-all say-btn', '🔊'); bt.type = 'button'; bt.title = 'listen'; bt.setAttribute('aria-label', 'listen');
    bt.addEventListener('click', function () {
      if (bt.textContent !== '🔊') { bt.textContent = '🔊'; sayHalt(); return; }
      var R = REPLAYS[c.path]; if (R) replayEnd(R);
      var i = 0, gen = ++SAY_GEN;
      bt.textContent = '■';
      (function next() {
        if (gen !== SAY_GEN || i >= c.lines.length || bt.textContent === '🔊' || !document.body.contains(bt) || $('panel').hidden) { bt.textContent = '🔊'; return; }
        var l = c.lines[i++], nx = c.lines[i], g = nx ? sayGap(l, nx, true) : 0;
        sayIt(c.path, l, function () {}, function () { if (gen === SAY_GEN && bt.textContent !== '🔊') setTimeout(next, Math.max(0, g)); }, sayHow(c, l, nx, g));
      })();
    });
    box.insertBefore(bt, box.firstChild);
  }
  // (tests, with ?debug: a helper room in the panel, and its rhythm)
  if (/[?&]debug\b/.test(location.search)) window.sayTest = {
    room: function (c) {
      var box = el('div'), els = {};
      $('panel').appendChild(box);
      c.lines.forEach(function (l) { var a = el('article', 'post'); a.appendChild(el('p', null, l[1])); box.appendChild(a); els[lineKey(l)] = a; });
      try { localStorage.removeItem(SEEN_KEY); } catch (e) {}
      replayRoom(c, els, box);
      return Object.keys(els).length;
    },
    key: lineKey, gap: sayGap, close: closePanel, halt: replaysEnd, auto: sayAuto,
    busy: function () { return { main: !!sayEl, tails: sayTails.length, backs: sayBacks.length, pre: !!sayPre, held: sayHeld }; }
  };

  // today, from wikipedia: what's in the news or most read about this star's topic (or its galaxy's)
  function showNews(b) {
    var box = $('p-news'), N = LIVE && LIVE.news && LIVE.news.items || {}, own = N['/' + b.path], root = '/' + String(b.path).split('/')[0];
    var items = own || (!b.hole && String(b.path).split('/').length <= 2 ? N[root] : null);
    box.textContent = ''; box.hidden = !items || !items.length;
    if (box.hidden) return;
    box.appendChild(el('div', 'nh', 'today' + (own ? '' : ' in ' + root) + ', from wikipedia'));
    items.forEach(function (it) {
      var p = el('p'), a = el('a', null, it.t);
      a.href = it.u; a.target = '_blank'; a.rel = 'noopener';
      p.appendChild(a); if (it.d) p.appendChild(document.createTextNode(': ' + it.d));
      box.appendChild(p);
    });
  }

  function renderPanel(focusId) {
    var b = open;
    if (!b) return;
    if (b.nebula) return renderNebula(b);
    if (b.chan) return renderChan(b);
    var G = b.fam;
    $('p-kind').textContent = (b.slot ? b.slot + ', ' : '') + kindName(b) + ' in the ' + G + ' galaxy';
    $('p-path').textContent = '/' + b.path;
    var st = (b.centre ? '' : 'weighs ' + earthsText(earths(b)) + ' · ') + b.posts.length + (b.posts.length === 1 ? ' post' : ' posts');
    if (b.files) st += ' · ' + b.files + (b.files === 1 ? ' file, ' : ' files, ') + size(b.bytes);
    st += ' · full: ' + b.full.toFixed(1) + ' of ' + CAP + ' MB';
    if (b.full > CAP * 0.8) st += '. close to the limit: at it, it collapses into a black hole';
    if (b.hole) st = (b.hole.kind === 'dead' ? 'it went dead: nobody posted here for a long time.' : 'it reached its limit and collapsed.') + ' what it held is kept here as an archive, read only. ' + b.posts.length + (b.posts.length === 1 ? ' post' : ' posts');
    if (b.centre) st = 'a spinning black hole: space itself turns around it. nothing falls in here for good: fall in and you come out at the middle of the ' + hopTo(b) + ' galaxy, the closest in meaning';
    else if (b.wild) st = 'empty: found out here. it stays once someone posts in it';
    else if (b.d.own) {
      var left = Math.ceil((DEAD_AFTER - (Date.now() - lastActive(b))) / DAY);
      st += ' · yours: quiet for 7 days and it turns into a black hole (' + left + (left === 1 ? ' day' : ' days') + ' left)';
    }
    if (b.busy) st = 'busy in doremi.chat · ' + st;
    var plan = state.plan || 'free';
    $('p-stats').textContent = st;
    showNews(b);
    var subs = $('p-subs');
    subs.textContent = '';
    if (b.parent) {
      var up = el('button', null, '↑ /' + b.parent.path);
      if (b.parent.hole) { up.className = 'hole'; up.textContent += ' · black hole, archive'; }
      up.type = 'button';
      up.addEventListener('click', function () { flyTo(b.parent); });
      subs.appendChild(up);
    }
    b.kids.forEach(function (k) {
      var bt = el('button', k.hole ? 'hole' : null, (k.chan ? k.name + (k.cool ? ' · cooling' : '') : '/' + k.name) + (k.hole ? ' · black hole, archive' : ''));
      bt.type = 'button';
      bt.addEventListener('click', function () { flyTo(k); });
      subs.appendChild(bt);
    });
    if (!b.parent && !b.kids.length) subs.appendChild(el('span', 'small', 'no subdirectories yet'));
    if (b.parent && !b.centre) suggest(b, subs);
    $('p-meet').hidden = !!b.centre;
    renderNew(b);
    $('p-name').disabled = b.depth >= DEPTH_MAX;
    $('p-name').placeholder = b.depth >= DEPTH_MAX ? DEPTH_MAX + ' levels deep, the most' : 'make a subdirectory';
    count();
    renderPicked();
    $('p-postsh').textContent = b.centre ? '' : b.hole ? 'Archive' : b.posts.length ? 'posts, newest first' : 'no posts yet. the first one is yours';
    var lock = $('p-lock');
    lock.textContent = '';
    lock.hidden = !b.hole || !!b.centre || plan === 'blue';
    if (b.centre) {}
    else if (b.hole && plan === 'free') { lock.appendChild(el('div', null, 'Posts in this archive: with any plan')); lock.appendChild(el('div', null, 'Files in this archive: with blue')); }
    else if (b.hole && plan === 'club') lock.appendChild(el('div', null, 'Files in this archive: with blue'));
    $('p-postsh').className = b.hole ? 'postsh archive' : 'postsh';
    $('p-text').placeholder = b.hole ? 'write a post: it goes to /' + b.path + '/continued, the new one next to it' : 'write a post';
    $('p-off').textContent = b.hole ? 'fly on' : 'fly off';
    var box = $('p-posts');
    box.textContent = '';
    var lit = null;
    b.posts.forEach(function (po) {
      if (b.hole && plan === 'free') return;
      var a = el('article', 'post');
      var meta = el('div', 'small', ageHere(b, po.at));
      if (po.ex) meta.appendChild(el('span', 'tag', 'example'));
      if (po.grp) meta.appendChild(el('span', 'tag', 'published from a doremi.chat group (all members agreed)'));
      a.appendChild(meta);
      if (po.text) a.appendChild(el('p', null, fewLines(po.text)));
      if (po.files && po.files.length && b.hole && plan !== 'blue') {
        a.appendChild(el('div', 'small', po.files.length + (po.files.length === 1 ? ' file' : ' files') + ': with blue'));
      } else if (po.files && po.files.length) {
        var fs = el('div', 'files');
        po.files.forEach(function (f) { fs.appendChild(fileView(f)); });
        a.appendChild(fs);
      }
      if (po.id === focusId) { a.classList.add('lit'); lit = a; }
      box.appendChild(a);
    });
    if (LIVE_ON && b.talks) b.talks.forEach(function (c) {
      box.appendChild(el('div', 'postsh', (c.helpers ? (c.title || 'the helpers') : 'talking here') + ' · ' + chanState(c)));
      if (!c.lines.length) box.appendChild(el('p', 'small', 'its words show here once doremi.chat lets open channels be read'));
      var els = {}, tb = el('div');
      c.lines.forEach(function (l) {
        var a = el('article', 'post'), pp = el('p');
        whoLine(pp, l[0], chanLabel(b, c)); pp.appendChild(document.createTextNode(fewLines(l[1]))); a.appendChild(pp);
        if (l[4] && l[4].u) a.appendChild(picView(l[4]));
        tb.appendChild(a); els[lineKey(l)] = a;
      });
      box.appendChild(tb);
      replayRoom(c, els, tb);
    });
    if (LIVE_ON && !b.hole && !b.centre) { var tt = totalOf(b.path); if (tt) $('p-stats').textContent += ' · ' + countText(tt); }
    if (lit) setTimeout(function () { lit.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 60);
  }

  // a channel's preview: who's there, what they said (replies indented), and joining in doremi.chat
  // docked: what round here is worth a visit, closest in meaning first
  function roundHere(b) {
    var top = b; while (top.orbit && top.parent) top = top.parent;
    var all = [];
    (function walk(x) { x.kids.forEach(function (k) { if (k !== b && !k.hole) all.push(k); walk(k); }); })(top);
    if (top !== b && top !== b.parent) all.push(top);
    all = all.filter(function (k) { return k !== b.parent; });
    all.forEach(function (k) { k._s = b.v && k.v ? sim(b.v, k.v) : 0; });
    all.sort(function (a, c) { return c._s - a._s; });
    return all.slice(0, 3);
  }
  function suggest(b, subs) {
    var rh = roundHere(b);
    if (!rh.length) return;
    subs.appendChild(el('span', 'small sug', 'round here:'));
    rh.forEach(function (k) {
      var bt = el('button', 'sug', k.chan ? k.name : '/' + k.path);
      bt.type = 'button'; bt.addEventListener('click', function () { flyTo(k); }); subs.appendChild(bt);
    });
  }
  function renderChan(b) {
    var cs = b.chans || [b.chan], c = b.chan, many = cs.length > 1, msgs = 0, live = 0;
    cs.forEach(function (x) { msgs += x.lines.length; if (x.open) live++; });
    $('p-kind').textContent = (b.slot ? b.slot + ': ' : '') + (many ? cs.length + ' channels' : kindName(b)) + ' around /' + c.path;
    if (LIVE_ON) { var nr = cs.filter(function (x) { return x.name !== 'here'; }).length, nm = b.kids.filter(function (k) { return !k.hole; }).length; $('p-kind').textContent = (b.slot ? b.slot + ', ' : '') + (b.moon ? 'a moon of /' : 'a planet of /') + (b.parent ? b.parent.path : b.fam) + (nr ? ', ' + nr + (nr === 1 ? ' region' : ' regions') : '') + (nm ? ', ' + nm + (nm === 1 ? ' moon' : ' moons') : ''); if (b.rogue) $('p-kind').textContent += ' · ' + rogueNote(b); }
    $('p-path').textContent = LIVE_ON ? '/' + b.path : many ? cs.map(function (x) { return '#' + x.name; }).join(' · ') : '#' + c.name;
    $('p-stats').textContent = 'weighs ' + earthsText(earths(b)) + ' · ' + (many ? live + ' live · ' + msgs + ' messages · each channel a continent' : '') + (many ? '' : chanState(c) + ' · ' + c.lines.length + ' messages' + (c.open ? '' : ' · read only, like everything here'));
    if (LIVE_ON) $('p-stats').textContent = countText(b.total || 0) + ' · ' + (many ? live + ' of ' + cs.length + ' places live' : chanState(c)) + (msgs ? ' · ' + msgs + ' to read here' : '');
    var subs = $('p-subs'); subs.textContent = '';
    var up = el('button', null, '↑ /' + (LIVE_ON && b.parent ? b.parent.path : c.path)); up.type = 'button';
    up.addEventListener('click', function () { flyTo(b.parent); }); subs.appendChild(up);
    // its moons
    if (LIVE_ON) b.kids.forEach(function (k) {
      if (k.hole) return;
      var bt = el('button', null, '/' + k.name + ' · moon'); bt.type = 'button';
      bt.addEventListener('click', function () { flyTo(k); }); subs.appendChild(bt);
    });
    suggest(b, subs);
    $('p-meet').hidden = !c.open;
    renderNew(b);
    $('p-postsh').textContent = many ? 'channels · newest first' : 'messages · newest first'; $('p-postsh').className = 'postsh';
    $('p-lock').hidden = true;
    $('p-off').textContent = 'fly off';
    var box = $('p-posts'); box.textContent = '';
    // newest first, brightest; older ones dimmer. one channel open at a time: opening one closes the others
    function newest(x) { var m = -1; x.lines.forEach(function (l, li) { m = Math.max(m, l[3] || li * 1e-9); }); return x.lines.length ? m : -Infinity; }
    var order = cs.map(function (x, ci) { return { x: x, ci: ci, n: newest(x) }; }).sort(function (a, c) { return c.n - a.n; });
    if (b.openCh == null || !cs[b.openCh]) b.openCh = order.length ? order[0].ci : 0;
    var secs = [];
    order.forEach(function (o) {
      var x = o.x, ci = o.ci, sec = el('section', 'chsec' + (many ? '' : ' one')), body = el('div', 'chbody');
      if (many) {
        var hd = el('button', 'postsh chhead', (LIVE_ON ? x.name : '#' + x.name) + ' · ' + chanState(x) + (x.lines.length ? ' · ' + x.lines.length : '')); hd.type = 'button';
        hd.setAttribute('aria-expanded', ci === b.openCh ? 'true' : 'false');
        hd.addEventListener('click', function () {
          b.openCh = ci;
          secs.forEach(function (s2) { var on = s2.ci === ci; s2.body.hidden = !on; s2.hd.setAttribute('aria-expanded', on ? 'true' : 'false'); });
        });
        sec.appendChild(hd); secs.push({ ci: ci, body: body, hd: hd });
        body.hidden = ci !== b.openCh;
      }
      sec.appendChild(body); box.appendChild(sec);
      if (LIVE_ON && !x.lines.length) body.appendChild(el('p', 'small', x.open ? 'its words show here once doremi.chat lets open channels be read' : 'nothing written here yet'));
      // threads newest first (by their latest word), each read top down: the first, then its replies
      var threads = [], tOf = {};
      x.lines.forEach(function (l, li) {
        var root = l[2] >= 0 && tOf[l[2]] != null ? tOf[l[2]] : null;
        if (root == null) { root = threads.length; threads.push({ items: [], last: 0 }); }
        tOf[li] = root; threads[root].items.push(li); threads[root].last = Math.max(threads[root].last, l[3] || li);
      });
      threads.sort(function (a, c) { return c.last - a.last; });
      var rank = 0, total = x.lines.length, els = {};
      threads.forEach(function (th) { th.items.forEach(function (li) {
        var l = x.lines[li];
        var a = el('article', 'post' + (l[2] >= 0 ? ' reply' : '') + (rank === 0 ? ' newest' : ''));
        // how new: the newest fully lit, older ones fading toward a floor so all stay readable
        a.style.opacity = (1 - 0.45 * Math.min(1, rank / Math.max(4, total - 1))).toFixed(2);
        rank++;
        a.setAttribute('data-k', ci + ':' + li);
        // when: how long ago, and the newest and the oldest said in words
        var when = el('div', 'when', (rank === 1 ? 'newest · ' : rank === total && total > 1 ? 'oldest · ' : '') + (l[3] ? ago(l[3]) : ''));
        if (when.textContent) a.appendChild(when);
        var p = el('p'); whoLine(p, l[0], chanLabel(b, x)); p.appendChild(document.createTextNode(fewLines(l[1])));
        a.appendChild(p);
        if (l[4] && l[4].u) a.appendChild(picView(l[4]));
        // comments: they're counted in doremi.chat, read here
        var cm = x.comments && x.comments[li];
        if (cm) {
          var cb = el('button', 'cm-btn', cm.length + (cm.length === 1 ? ' comment' : ' comments')); cb.type = 'button';
          var cl = el('div', 'cm-list'); cl.hidden = true;
          cm.forEach(function (q) { var row = el('div', 'cm'), nb = el('b', null, q[0] + ': '); nb.style.color = personColour(q[0]).css; row.appendChild(nb); row.appendChild(document.createTextNode(q[1])); cl.appendChild(row); });
          cb.addEventListener('click', function (e) { e.stopPropagation(); cl.hidden = !cl.hidden; });
          a.appendChild(cb); a.appendChild(cl);
        }
        body.appendChild(a); els[lineKey(l)] = a;
      }); });
      replayRoom(x, els, body);
    });
  }

  // to try the plans: free sees that an archive is there, any plan reads its posts, blue gets its files too
  function showPlan() {
    var plan = state.plan || 'free';
    Array.prototype.forEach.call($('plan').children, function (bt) { bt.className = bt.getAttribute('data-p') === plan ? 'on' : ''; });
  }
  $('plan').addEventListener('click', function (e) {
    var p = e.target.getAttribute && e.target.getAttribute('data-p');
    if (!p) return;
    state.plan = p; save(); showPlan(); renderShips();
    if (open) renderPanel();
  });
  showPlan();
  // your colour: picked once (in the real thing, in your account). white and near it are the helpers'
  $('colour').value = state.colour || MY_COLOUR;
  $('colour').addEventListener('change', function () {
    var v = this.value;
    if (!colourOk(v)) { $('colourMsg').textContent = 'white and colours close to it are the helpers\'. pick something with more colour'; $('colourMsg').hidden = false; this.value = state.colour || MY_COLOUR; return; }
    $('colourMsg').hidden = true; state.colour = v; save(); renderShips();
  });
  // your ship: a small turning picture of each; the plan ones say which plan
  function renderShips() {
    var box = $('ships'); box.textContent = '';
    SHIPS.forEach(function (s) {
      var bt = el('button', 'ship-pick' + ((state.shipKind || 'arrow') === s.id ? ' on' : '') + (shipAllowed(s) ? '' : ' locked')); bt.type = 'button';
      var cv = document.createElement('canvas'); cv.width = 72; cv.height = 52; bt.appendChild(cv);
      bt.appendChild(el('span', null, s.name + (s.plan ? (s.plan === 'blue' ? ' · blue' : ' · any plan') : '')));
      bt.addEventListener('click', function () {
        if (!shipAllowed(s)) { $('shipMsg').textContent = 'this one comes with ' + (s.plan === 'blue' ? 'blue' : 'any plan') + '. try it: pick a plan below'; $('shipMsg').hidden = false; return; }
        $('shipMsg').hidden = true; state.shipKind = s.id; save(); renderShips();
      });
      box.appendChild(bt);
      bt.cv = cv; bt.s = s;
    });
    drawPicks();
  }
  var picking = 0;
  function drawPicks(fromLoop) {
    if ($('settings').hidden) { picking = 0; return; }
    if (!fromLoop) { if (picking) return; picking = 1; }
    var tm = performance.now() / 1000;
    Array.prototype.forEach.call($('ships').children, function (bt) {
      var cx = bt.cv.getContext('2d'), m = bt.s.id === 'grown' ? SHIP_BY[grownShip()] : bt.s, a = tm * 0.6 + 0.6, ca = Math.cos(a), sa = Math.sin(a);
      cx.clearRect(0, 0, 72, 52);
      drawModel(cx, m, function (x, y, z) { var rx = x * ca + z * sa, rz = -x * sa + z * ca; return { x: 36 + rx * 13, y: 30 - y * 13 + rz * 4.5, d: -rz }; }, shipCols(state.colour || MY_COLOUR), tm);
    });
    requestAnimationFrame(function () { drawPicks(true); });
  }
  renderShips();

  function fileView(f) {
    if (/^image\//.test(f.type)) {
      var img = el('img');
      img.alt = f.name;
      fileUrl(f.id).then(function (u) { img.src = u; }, function () { img.replaceWith(el('span', 'chip', f.name + ' · not in this browser')); });
      return img;
    }
    var a = el('a', 'chip', f.name + ' · ' + size(f.size));
    a.download = f.name;
    a.href = '#';
    fileUrl(f.id).then(function (u) { a.href = u; }, function () { a.textContent = f.name + ' · not in this browser'; a.removeAttribute('href'); });
    return a;
  }

  function count() { $('p-count').textContent = $('p-text').value.length.toLocaleString('en') + ' / 4,000'; }
  $('p-text').addEventListener('input', count);

  function allowed(f) {
    var t = f.type || '';
    if (/^(image|audio|video|text)\//.test(t) || t === 'application/pdf') return true;
    return !t && /\.(txt|md|csv|pdf|png|jpe?g|gif|webp|mp3|wav|ogg|m4a|mp4|webm|mov)$/i.test(f.name);
  }
  function renderPicked() {
    var box = $('p-picked');
    box.textContent = '';
    picked.forEach(function (f, i) {
      var c = el('span', 'chip', f.name + ' · ' + size(f.size));
      var x = el('button', null, '×');
      x.type = 'button'; x.setAttribute('aria-label', 'remove');
      x.addEventListener('click', function () { picked.splice(i, 1); renderPicked(); });
      c.appendChild(x);
      box.appendChild(c);
    });
  }
  $('p-file').addEventListener('change', function () {
    var msg = '';
    Array.prototype.forEach.call(this.files, function (f) {
      if (!allowed(f)) msg = f.name + ': only images, audio, video, pdf and text';
      else if (f.size > FILE_MAX) msg = f.name + ': 25 MB at most for each file';
      else picked.push(f);
    });
    this.value = '';
    $('p-msg').textContent = msg;
    renderPicked();
  });

  var sending = false;
  $('p-write').addEventListener('submit', function (e) {
    e.preventDefault();
    if (!open || sending) return;
    var b = open, text = $('p-text').value.trim(), m = $('p-msg'), from = null;
    if (!text && !picked.length) { m.textContent = 'write something first'; return; }
    if (text.length > POST_MAX) { m.textContent = '4,000 characters at most'; return; }
    if (day().posts >= POSTS_A_DAY) { m.textContent = 'that\'s ' + POSTS_A_DAY + ' posts today, the most for a day here. more tomorrow'; return; }
    var add = 0;
    picked.forEach(function (f) { add += f.size; });
    if (filesUsed() + add > FILES_ALL) { m.textContent = 'that would pass 1 GB of files in this browser, the most here. ' + size(filesUsed()) + ' used'; return; }
    var id = 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    var recs = picked.map(function (f, i) { return { id: id + 'f' + i, blob: f, name: f.name, type: f.type || '', size: f.size }; });
    sending = true;
    $('p-send').disabled = true;
    (recs.length ? putFiles(recs) : Promise.resolve()).then(function () {
      if (b.wild) b = realize(b);
      // an archive is read only: new posts go to the star next to it
      if (b.hole) { from = b; b = carryOn(b); }
      state.posts.push({ id: id, path: b.path, text: text, at: Date.now(), files: recs.map(function (r) { return { id: r.id, name: r.name, type: r.type, size: r.size }; }) });
      day().posts++;
      if (!save()) { state.posts.pop(); day().posts--; return; }
      picked = [];
      $('p-text').value = '';
      m.textContent = '';
      build();
      if (from) say('posted in /' + b.path + ', the star next to this archive', 4000);
      else if (b.full >= CAP) {
        var next = collapse(b, 'heavy');
        say('/' + b.path + ' reached its limit and collapsed into a black hole. what it held is an archive now; new posts go to /' + next, 8000);
        return;
      }
      renderPanel();
      renderUsage();
    }, function () {
      m.textContent = 'this browser wouldn\'t keep the files. try fewer or smaller ones';
    }).then(function () { sending = false; $('p-send').disabled = false; });
  });
  $('p-text').addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); $('p-send').click(); }
  });

  $('p-make').addEventListener('submit', function (e) {
    e.preventDefault();
    if (!open) return;
    var name = $('p-name').value.toLowerCase().trim().replace(/\s+/g, '-');
    if (!name) return;
    if (name.indexOf('/') >= 0 || !SEG.test(name)) { $('p-make-msg').textContent = 'a name is lowercase letters, digits and hyphens, 40 at most'; return; }
    if (open.wild) realize(open);
    var r = makeDir(open.path + '/' + name);
    $('p-make-msg').textContent = r.ok ? '/' + r.path + ' is out there now, orbiting this one' : r.msg;
    if (r.ok) { $('p-name').value = ''; renderPanel(); renderUsage(); }
  });
  $('p-off').addEventListener('click', function () { takeOff(false, true); });
  $('t-x').addEventListener('click', closeTravel);
  // following a trail: where it went, stop by stop
  function followTrail(tv) {
    tvFollow = { tv: tv, i: 0, here: false }; tvShut[tv.id] = Date.now() + 120000;
    if (tvOpen) closeTravel(); if (met) { met.metAt = Date.now(); closeMeet(); }
    flyTo(byPath[tv.stops[0]]); routeBar();
  }
  $('t-follow').addEventListener('click', function () { if (tvOpen) followTrail(tvOpen); });
  $('r-next').addEventListener('click', routeNext);
  $('r-x').addEventListener('click', routeStop);
  $('t-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var v = $('t-say').value.trim();
    if (!v || !tvOpen) return;
    (replies[tvOpen.id] = replies[tvOpen.id] || []).push(v.slice(0, 500));
    try { localStorage.setItem(REPLIES, JSON.stringify(replies)); } catch (er) {}
    $('t-say').value = ''; tvShown = -1; renderTravel();
  });
  // reading only here: joining, talking and sharing files happen in doremi.chat
  // joining: the stars rush past, and doremi.chat opens with the channel's name already written, so what you write goes there
  $('p-meet').addEventListener('click', function () {
    if (!open) return;
    var to = '/' + open.path.split('#')[0];
    try { localStorage.setItem(MY_CHAN, to); } catch (e) {}
    // where you docked, on your account before you go (doremi.chat takes you in by it)
    travelled(to.slice(1), 'dock'); clearTimeout(travelTimer); travelSend();
    warpOut('#dbdbdb', function () { location.href = '/?to=' + encodeURIComponent(to); });
  });
  // anyone makes a planet round a star, or a moon round a planet: named here, opened in doremi.chat (the directory
  // alone opens it, or joins it when someone got there first)
  var PART_OK = /^[a-z][a-z0-9-]{0,18}[a-z0-9]$/;
  function renderNew(b) {
    var what = !LIVE_ON || b.hole || b.centre || b.wild ? '' : b.depth === 2 && !b.chan ? 'planet' : b.depth === 3 && b.chan && !b.moon ? 'moon' : '';
    $('p-new').hidden = !what; $('p-new-form').hidden = true; $('p-new-msg').textContent = ''; $('p-new-name').value = '';
    if (what) { $('p-new-btn').textContent = 'make a ' + what + ' here'; $('p-new-btn').hidden = false; $('p-new').setAttribute('data-what', what); perkNew(); }
  }
  $('p-new-btn').addEventListener('click', function () {
    if (!open) return;
    var what = $('p-new').getAttribute('data-what');
    if (!meNow()) { perkSay($('p-new-msg'), 'that comes with an account: sign in first, then make it here'); return; }
    $('p-new-btn').hidden = true; $('p-new-form').hidden = false;
    $('p-new-name').placeholder = 'name it, like ' + (what === 'moon' ? 'late-sets' : 'organ-trios');
    $('p-new-name').setAttribute('aria-label', 'the ' + what + '\'s name');
    $('p-new-name').focus();
  });
  $('p-new-form').addEventListener('submit', function (e) {
    e.preventDefault();
    if (!open) return;
    var name = $('p-new-name').value.toLowerCase().trim().replace(/[\s_]+/g, '-').replace(/^\/+|\/+$/g, '');
    if (!name) return;
    if (!PART_OK.test(name) || /--/.test(name)) { $('p-new-msg').textContent = 'lowercase words joined by hyphens, 2 to 20 letters, starting with a letter'; return; }
    if (!meNow()) { perkSay($('p-new-msg'), 'that comes with an account: sign in first, then make it here'); return; }
    var to = '/' + open.path.split('#')[0] + '/' + name, there = byPath[to.slice(1)];
    if (there && there.hole) { $('p-new-msg').textContent = to + ' closed a while ago. pick another name'; return; }
    try { localStorage.setItem(MY_CHAN, to); } catch (er) {}
    // docked there first, on your account, so doremi.chat takes you in
    travelled(to.slice(1), 'dock'); clearTimeout(travelTimer); travelSend();
    $('p-new-msg').textContent = there ? to + ' is already here: you\'re joining it' : 'opening ' + to + ' in doremi.chat';
    warpOut('#dbdbdb', function () { location.href = '/?to=' + encodeURIComponent(to); });
  });
  // replying is how you move into a channel: doremi.chat opens with where it's at already written
  $('t-join').addEventListener('click', function () {
    if (!tvOpen) return;
    var at = travelAt(tvOpen), to = '/' + tvOpen.stops[Math.max(0, Math.min(tvOpen.stops.length - 1, at.at || 0))];
    try { localStorage.setItem(MY_CHAN, to); } catch (e) {}
    travelled(to.slice(1), 'dock'); clearTimeout(travelTimer); travelSend();
    warpOut('#dbdbdb', function () { location.href = '/?to=' + encodeURIComponent(to); });
  });

  // ---------- search: path words and post words, then a trip there ----------
  function search(q) {
    var qs = words(q);
    if (!qs.length) return [];
    var out = [];
    bodies.concat(wilds).forEach(function (b) {
      if (b.centre) return;
      var pw = words(b.path.replace(/\//g, ' ')), score = 0, hit = null, ok = true;
      qs.forEach(function (w) {
        if (!ok) return;
        if (pw.some(function (x) { return x.indexOf(w) === 0; })) { score += 3; return; }
        for (var i = 0; i < b.posts.length; i++) {
          if (wordsOf(b.posts[i]).some(function (x) { return x.indexOf(w) === 0; })) { score += 1; hit = hit || b.posts[i]; return; }
        }
        ok = false;
      });
      if (ok) out.push({ b: b, score: score, hit: hit });
    });
    out.sort(function (a, c) { return (a.b.hole ? 1 : 0) - (c.b.hole ? 1 : 0) || c.score - a.score || c.b.full - a.b.full; });
    return out.slice(0, 8);
  }
  var found = [];
  function plSearch(q) {
    var s = surf, box = $('results'), v = meaningOf(q), ql = q.toLowerCase().trim(), any = false;
    for (var i = 0; i < v.length; i++) if (v[i]) any = true;
    s.glow = ql ? { score: function (ft) { if (!ft.s.text) return 0; var k = any ? cosV(v, ft.s.v) : 0; if (ft.s.text.toLowerCase().indexOf(ql) >= 0) k = Math.max(k, 0.9); return k > 0.35 ? k : 0; } } : null;
    box.textContent = '';
    if (!ql) { box.hidden = true; return; }
    var hits = s.P.feats.map(function (ft) { return { ft: ft, k: s.glow.score(ft) }; }).filter(function (x) { return x.k > 0; }).sort(function (a, c) { return c.k - a.k; }).slice(0, 6);
    if (!hits.length) { box.appendChild(el('div', 'none', 'nothing here close to that')); box.hidden = false; return; }
    hits.forEach(function (x) {
      var bt = el('button'); bt.type = 'button';
      bt.appendChild(el('b', null, x.ft.s.who + ': ' + (x.ft.s.text.length > 60 ? x.ft.s.text.slice(0, 58) + '…' : x.ft.s.text)));
      bt.appendChild(el('div', 'small', '#' + s.P.chans[x.ft.s.ci].c.name + ' · glowing on the land'));
      bt.addEventListener('click', function () {
        var d = x.ft.d, t3 = tangents(d), back = vnorm(vadd(d, t3.e1, -0.12));
        s.p = vscale(back, plGround(s.P, back) + 70); s.h = vnorm(vadd(d, back, -vdot(d, back))); s.pitch = -0.35; s.v = 0;
        $('results').hidden = true; $('q').blur();
      });
      box.appendChild(bt);
    });
    box.hidden = false;
  }
  function showResults() {
    var q = $('q').value, box = $('results');
    if (surf && surf.gl) { plSearch(q); return; }
    found = search(q);
    box.textContent = '';
    if (!q.trim()) { showAhead(); return; }
    var pw = parseWords(q);
    if (pw) {
      var wb = el('button'); wb.type = 'button';
      wb.appendChild(el('b', null, '🌀 ' + pw.words.join(' · '))); wb.appendChild(el('div', 'small', anywhere() ? 'a wormhole there, at once' : 'open a wormhole to there'));
      wb.addEventListener('click', function () { $('q').value = ''; $('results').hidden = true; $('q').blur(); openWordHole(pw); });
      box.appendChild(wb);
    }
    var ql = q.trim().toLowerCase(), sols = [];
    if (solSetup() && ql.length > 1) [SOL].concat(SOL.planets, [SOL.moon]).forEach(function (o) { if (o.name.toLowerCase().replace('the ', '').indexOf(ql) === 0 || ('solar system home sun planets humanity').indexOf(ql) >= 0 && o.sun) sols.push(o); });
    sols.forEach(function (o) {
      var bt = el('button'); bt.type = 'button';
      bt.appendChild(el('b', null, (o.sun ? '☉ ' : '') + o.name)); bt.appendChild(el('div', 'small', 'our solar system · belongs to humanity · ' + farText(dist(o, ship))));
      bt.addEventListener('click', function () { $('q').value = ''; $('results').hidden = true; $('q').blur(); goSol(o); });
      box.appendChild(bt);
    });
    if (!found.length) { if (!pw && !sols.length) box.appendChild(el('div', 'none', 'nothing found')); box.hidden = false; return; }
    found.forEach(function (r) {
      var bt = el('button');
      bt.type = 'button';
      bt.appendChild(el('b', null, (anywhere() && !r.b.hole ? '🌀 /' : '/') + r.b.path));
      var sub = kindName(r.b);
      if (r.b.hole) sub += ' · an archive, read from a safe distance';
      else sub += ' · ' + r.b.posts.length + (r.b.posts.length === 1 ? ' post' : ' posts');
      sub += ' · ' + farText(dist(r.b, ship));
      var line = el('div', 'small', sub);
      if (r.hit) line.textContent += ' · "' + (r.hit.text.length > 60 ? r.hit.text.slice(0, 60) + '…' : r.hit.text) + '"';
      bt.appendChild(line);
      bt.addEventListener('click', function () { go(r); });
      box.appendChild(bt);
    });
    box.hidden = false;
  }
  // nothing typed: where you're headed, what's in front of you, closest on top and furthest at the bottom
  function aheadList() {
    var sv = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy + ship.vz * ship.vz);
    var f = sv > 30 ? { x: ship.vx / sv, y: ship.vy / sv, z: ship.vz / sv } : forward(ship.yaw, ship.pitch), out = [];
    var add = function (o, name, sub, act) {
      var dx = o.x - ship.x, dy = o.y - ship.y, dz = o.z - ship.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d < 60) return;
      if ((dx * f.x + dy * f.y + dz * f.z) / d < Math.cos(0.42)) return;
      out.push({ d: d, name: name, sub: sub, act: act });
    };
    bodies.forEach(function (b) { if (b.path && b.path.indexOf('#') < 0) add(b, '/' + b.path, b.hole ? 'a black hole' : kindName(b), function () { flyTo(b); }); });
    if (solSetup()) add(SOL, '☉ our solar system', 'belongs to humanity', function () { goSol(SOL); });
    out.sort(function (a, c) { return a.d - c.d; });
    return out.slice(0, 5);
  }
  function farText(d) { var s = d / LIGHT; return s < 1 ? Math.round(d) + ' away' : (s < 10 ? s.toFixed(1) : Math.round(s)) + ' light-seconds away'; }
  var aheadTimer = 0;
  function showAhead() {
    var box = $('results'); box.textContent = '';
    clearTimeout(aheadTimer);
    if (surf || document.activeElement !== $('q') || $('q').value.trim()) return;
    var list = aheadList();
    box.appendChild(el('div', 'small ahead-h', list.length ? 'where you\'re headed, closest first' : 'nothing ahead: turn, or type to search'));
    list.forEach(function (it) {
      var bt = el('button'); bt.type = 'button';
      bt.appendChild(el('b', null, it.name)); bt.appendChild(el('div', 'small', it.sub + ' · ' + farText(it.d)));
      bt.addEventListener('mousedown', function (e) { e.preventDefault(); });
      bt.addEventListener('click', function () { $('q').value = ''; $('results').hidden = true; $('q').blur(); it.act(); });
      box.appendChild(bt);
    });
    box.hidden = false;
    // it changes as you fly and turn
    aheadTimer = setTimeout(showAhead, 1000);
  }
  $('q').addEventListener('blur', function () { clearTimeout(aheadTimer); if (!$('q').value.trim()) setTimeout(function () { if (document.activeElement !== $('q')) $('results').hidden = true; }, 150); });
  function go(r) {
    $('q').value = ''; $('results').hidden = true; $('q').blur();
    // red: through a wormhole, at once (a black hole stays something to fly up to carefully)
    if (anywhere() && !r.b.hole) { warpNow(r.b, '/' + r.b.path); return; }
    flyTo(r.b, r.hit ? r.hit.id : null);
  }
  var qTimer = 0;
  $('q').addEventListener('input', function () { clearTimeout(qTimer); qTimer = setTimeout(showResults, 120); });
  $('q').addEventListener('focus', function () { showResults(); });
  function goCoords(c, label) {
    if (anywhere()) { warpNow({ x: c.x, y: c.y, z: c.z, point: true }, label || coordsText(c)); $('q').value = ''; $('q').blur(); return; }
    flyTo({ x: c.x, y: c.y, z: c.z, R: 0, hole: null, point: true, label: label || coordsText(c) });
    $('q').value = ''; $('q').blur();
  }
  $('find').addEventListener('submit', function (e) {
    e.preventDefault();
    if (surf && surf.gl) { showResults(); return; }
    showResults();
    var r = found[0];
    if (r) { go(r); return; }
    var c = parseCoords($('q').value);
    if (c && c.words) { $('q').value = ''; $('results').hidden = true; $('q').blur(); openWordHole(c); }
    else if (c) goCoords(c);
  });

  // ---------- saved places ----------
  // your contacts (from doremi.chat): only they show here, and where they are. nobody else sees you either, unless
  // you're their contact. live: your real ones (the worker's /web/stations, signed in), each with their dot by the
  // dots' rules and a go where they talk; none signed out or with none. the sample people only in the offline demo
  var CONTACTS = LIVE_ON ? [] : ['quiet-fox', 'north-pine', 'paper-moon', 'tidal-moss'], liveContacts = [];
  function isContact(n) { return CONTACTS.indexOf(n) >= 0; }
  function contactAt(pp) {
    if (pp.spot) return pp.spot;
    var b = byPath[pp[1]]; return b ? { x: b.x, y: b.y + 20, z: b.z } : null;
  }
  function renderContacts() {
    var box = $('contactList'); box.textContent = '';
    if (LIVE_ON) {
      perkContacts(box);
      liveContacts.forEach(function (c) {
        var row = el('div', 'place'), sp = el('span');
        if (c.dot && DOT_WORDS[c.dot]) sp.appendChild(dotEl(c.dot));
        sp.appendChild(document.createTextNode(c.who));
        if (c.path) sp.appendChild(el('span', 'small coord', 'talking in ' + c.path));
        row.appendChild(sp);
        if (c.path && bodyAt(c.path)) {
          var goB = el('button', null, 'go'); goB.type = 'button';
          goB.addEventListener('click', function () { var b = bodyAt(c.path); if (b) { closeMenus(); flyTo(b); } else say('they moved on'); });
          row.appendChild(goB);
        }
        box.appendChild(row);
      });
      return;
    }
    PEOPLE.forEach(function (pp) {
      if (!isContact(pp[0])) return;
      var at = contactAt(pp); if (!at || !isFinite(at.x)) return;
      var row = el('div', 'place');
      var sp = el('span', null, pp[0] + ' · near /' + pp[1]); sp.appendChild(el('span', 'small coord', coordsText(at)));
      row.appendChild(sp);
      var goB = el('button', null, 'go'); goB.type = 'button';
      goB.addEventListener('click', function () { var a = contactAt(pp); if (a) goCoords({ x: a.x + 30, y: a.y + 10, z: a.z + 30 }, pp[0]); });
      row.appendChild(goB); box.appendChild(row);
    });
  }
  function renderPlaces() {
    renderContacts(); renderHelpers(); renderTravelled(); loadWaypoints(); perkRender();
    var box = $('placeList');
    box.textContent = '';
    var home = el('div', 'place sol'), hb = el('button', null, 'go');
    home.appendChild(el('span', null, '☉ our solar system · belongs to humanity')); hb.type = 'button';
    hb.addEventListener('click', function () { closeMenus(); goSol(); }); home.appendChild(hb); box.appendChild(home);
    if (!state.places.length) { box.appendChild(el('p', 'small', 'none yet. a black hole takes them all')); return; }
    state.places.forEach(function (pl, i) {
      var row = el('div', 'place');
      row.appendChild(el('span', null, pl.name));
      var goB = el('button', null, 'go'), x = el('button', null, '×');
      goB.type = x.type = 'button';
      x.setAttribute('aria-label', 'forget');
      goB.addEventListener('click', function () { jump(pl); });
      x.addEventListener('click', function () { state.places.splice(i, 1); save(); renderPlaces(); });
      row.appendChild(goB); row.appendChild(x);
      box.appendChild(row);
    });
  }
  function saveSpot() {
    if (eaten) return;
    var best = null, bd = Infinity;
    bodies.forEach(function (b) { var d = dist(b, ship); if (!b.hole && d < bd) { bd = d; best = b; } });
    if (!best) return;
    var t = new Date(), hm = ('0' + t.getHours()).slice(-2) + ':' + ('0' + t.getMinutes()).slice(-2);
    var name = (bd < 1500 ? 'near /' + best.path : 'deep space by /' + best.path) + ' · ' + hm;
    state.places.unshift({ name: name, path: best.path, ox: ship.x - best.x, oy: ship.y - best.y, oz: ship.z - best.z, yaw: ship.yaw, pitch: ship.pitch, at: Date.now() });
    if (state.places.length > 50) state.places.length = 50;
    save(); renderPlaces();
    say('saved: ' + name);
  }
  function jump(pl) {
    var b = byPath[pl.path];
    if (!b) { say('that place is gone'); return; }
    if (ship.landed) takeOff(true);
    ship.trip = null; ship.docking = null;
    var ox = pl.ox, oy = pl.oy, oz = pl.oz, r = Math.sqrt(ox * ox + oy * oy + oz * oz);
    var min = b.hole ? b.warnR * 1.3 : b.R + 5;
    if (r < min) { var k = min / (r || 1); ox *= k; oy *= k; oz *= k; if (!r) oy = min; }
    ship.x = b.x + ox; ship.y = b.y + oy; ship.z = b.z + oz;
    ship.vx = b.vx; ship.vy = b.vy; ship.vz = b.vz;
    ship.yaw = pl.yaw; ship.pitch = pl.pitch;
    flash = 0.8;
    closeMenus();
  }
  $('saveSpot').addEventListener('click', saveSpot);

  function renderUsage() {
    var d = day();
    var box = $('usage'); box.textContent = '';
    [['posts', d.posts / POSTS_A_DAY], ['new directories', d.dirs / DIRS_A_DAY], ['files', filesUsed() / FILES_ALL]].forEach(function (u) {
      var row = el('div', 'use'), bar = el('span', 'use-bar'), fill = el('i');
      fill.style.width = Math.max(u[1] > 0 ? 2 : 0, Math.round(Math.min(1, u[1]) * 100)) + '%'; bar.appendChild(fill);
      row.appendChild(el('span', 'use-l', u[0])); row.appendChild(bar); box.appendChild(row);
    });
  }
  $('make').addEventListener('submit', function (e) {
    e.preventDefault();
    var r = makeDir($('makePath').value);
    $('makeMsg').textContent = r.ok ? '' : r.msg;
    if (r.ok) sfx('form');
    if (r.path && byPath[r.path]) { $('makePath').value = ''; renderUsage(); flyTo(byPath[r.path]); if (r.ok) say('/' + r.path + ' is out there now. on the way'); }
  });

  function closeMenus() { $('settings').hidden = true; $('results').hidden = true; $('radioBox').hidden = true; $('settingsBtn').classList.remove('open'); $('soundBtn').classList.remove('open'); }
  $('settingsBtn').addEventListener('click', function () {
    var m = $('settings');
    m.hidden = !m.hidden;
    $('settingsBtn').classList.toggle('open', !m.hidden);
    if (!m.hidden) { renderPlaces(); renderUsage(); renderShips(); renderMode(); renderFps(); $('results').hidden = true; $('radioBox').hidden = true; $('soundBtn').classList.remove('open'); }
  });

  // ---------- input ----------
  // the word for touching something on screen: press on touch screens, click with a mouse
  function PRESS() { return touchy ? 'press' : 'click'; }
  var touchy = (window.matchMedia && matchMedia('(pointer: coarse)').matches) || 'ontouchstart' in window;
  if (touchy) document.body.classList.add('touchy');
  $('keys').textContent = touchy
    ? 'the left thumb or a drag steers. boost goes forward (hold it to go faster), back goes backward. fly close to anything to dock; steer or boost to leave. press a star to go there'
    : 'arrows steer (a drag too). the speed slider sets how fast you cruise. w boosts forward (hold it to go faster), s boosts backward, a and d push left and right, m turns the sound off, r opens the radio. wormholes at the edge of a cluster lead to other clusters, and smaller ones by the stars lead where their words say. fly close to anything to dock; steer or boost to leave. p saves a place, / searches, scroll zooms';
  var tip = $('tip');
  tip.textContent = (touchy ? 'steer with the left thumb or a drag, boost and back to move. fly close to dock, or press a star to go there. ' : 'arrows steer, w boosts forward, s backward, a and d push left and right. wormholes at the edge lead to other clusters. fly close to anything to dock, or click a star to go there. ')
    + 'a prototype: everything here stays in this browser.';
  var tipGone = false;
  function hideTip() { if (tipGone) return; tipGone = true; setTimeout(function () { tip.style.opacity = 0; }, 6000); }
  setTimeout(hideTip, 9000);

  var KEYMAP = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', KeyW: 'fwd', KeyS: 'rev', KeyA: 'sleft', KeyD: 'sright' };
  function typing(t) { return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA'); }
  $('m-x').addEventListener('click', closeMeet);
  window.addEventListener('keydown', function (e) { if (e.key === 'Escape' && met) closeMeet(); });
  window.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      if (typing(e.target)) e.target.blur();
      if (!$('results').hidden || !$('settings').hidden || !$('radioBox').hidden) closeMenus();
      else if (ship.landed) takeOff(false, true);
      return;
    }
    if (typing(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
    var k = KEYMAP[e.code];
    if (k) { keys[k] = true; e.preventDefault(); hideTip(); return; }
    if (e.code === 'KeyP') saveSpot();
    else if (e.code === 'KeyM') toggleSound();
    else if (e.code === 'KeyR') toggleRadio();
    else if (e.code === 'Slash') { e.preventDefault(); $('q').focus(); }
  });
  window.addEventListener('keyup', function (e) { var k = KEYMAP[e.code]; if (k) keys[k] = false; });
  window.addEventListener('keydown', audioStart);
  window.addEventListener('pointerdown', audioStart);
  $('soundToggle').addEventListener('click', toggleSound);
  // your cruising speed, set by the slider: the ship keeps to it until you change it (s stops)
  $('speedR').addEventListener('input', function () {
    var v = sliderSpeed(+this.value);
    if (v > LIGHT) { if (ship.hyper) { ship.hyper.want = v / LIGHT; } else if (!hyperOn(v / LIGHT)) { this.value = 59.5; v = 0.9999 * LIGHT; } }
    else if (ship.hyper) hyperOff('back under light. what the bubble gathered on the way spilled out ahead of you');
    if (v <= LIGHT) { ship.cruise = v; ship.spd = v; }
    var k = +this.value / 100; if (ship.landed && v > 0) takeOff(true); this.style.setProperty('--k', k); showC(); });
  $('speedR').addEventListener('pointerdown', function () { this.dragging = true; });
  $('speedR').addEventListener('pointerup', function () { this.dragging = false; this.blur(); });
  function soundIcon() {
    var b = $('soundBtn'), w = soundOn ? 'sound on' : 'sound off';
    b.querySelector('use').setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', soundOn ? '#i-sound' : '#i-mute');
    $('soundToggle').textContent = 'space sounds: ' + (soundOn ? 'on' : 'off');
  }
  soundIcon();

  // ---------- the radio: the site's stations (radio.js plays them); this is where you pick one ----------
  var NUMS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen', 'Twenty'];
  var radioList = false;
  function fillRadio() {
    if (radioList) return;
    radioList = true;
    var x = new XMLHttpRequest();
    x.open('GET', '/assets/radio.json', true);
    x.onload = function () {
      var d; try { d = JSON.parse(x.responseText); } catch (e) { return; }
      var box = $('stations'); box.textContent = '';
      $('radioCount').textContent = (NUMS[d.stations.length] || d.stations.length) + ' stations, always on.';
      d.stations.forEach(function (s) {
        var b = el('button', 'preset'); b.type = 'button'; b.setAttribute('data-station', s.id); b.setAttribute('aria-pressed', 'false'); b.title = s.line;
        var f = el('span', 'preset-freq', s.freq); f.style.background = s.colour;
        var w = el('span', 'preset-words'), nm = el('b', null, s.name);
        var eq = el('span', 'eq'); eq.innerHTML = '<i></i><i></i><i></i>'; nm.insertBefore(eq, nm.firstChild);
        w.appendChild(nm); w.appendChild(el('span', null, (s.genres || []).join(', ').toLowerCase()));
        b.appendChild(f); b.appendChild(w); box.appendChild(b);
      });
      // the one already tuned in, lit
      var tuned = window.idealisticRadio && window.idealisticRadio.playing();
      if (tuned) { var on = box.querySelector('[data-station="' + tuned.id + '"]'); if (on) on.setAttribute('aria-pressed', 'true'); }
    };
    x.send();
  }
  function toggleRadio() {
    var m = $('radioBox');
    m.hidden = !m.hidden;
    $('soundBtn').classList.toggle('open', !m.hidden);
    if (!m.hidden) { fillRadio(); $('settings').hidden = true; $('settingsBtn').classList.remove('open'); $('results').hidden = true; }
  }
  $('soundBtn').addEventListener('click', toggleRadio);
  // the button shows the station's colour while one's tuned in
  setInterval(function () { $('soundBtn').classList.toggle('tuned', !!document.documentElement.style.getPropertyValue('--station')); }, 700);
  window.addEventListener('blur', function () { keys = {}; touch.fwd = touch.rev = false; });

  var drag = null;
  canvas.addEventListener('pointerdown', function (e) {
    drag = { x: e.clientX, y: e.clientY, moved: 0, id: e.pointerId };
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* fine */ }
    closeMenus();
    if (document.activeElement && typing(document.activeElement)) document.activeElement.blur();
  });
  canvas.addEventListener('pointermove', function (e) {
    if (!drag || e.pointerId !== drag.id) return;
    var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.moved += Math.abs(dx) + Math.abs(dy);
    drag.x = e.clientX; drag.y = e.clientY;
    if (ship.trip || eaten || drag.moved < 6) return;
    if (surf && surf.gl) { var up0 = vnorm(surf.p), ta0 = dx * 0.005, c0 = vcross(up0, surf.h); surf.h = vnorm(vadd(vscale(surf.h, Math.cos(ta0)), c0, -Math.sin(ta0))); surf.pitch = clamp(surf.pitch - dy * 0.005, -1.5, 1.5); return; }
    if (surf) { surf.yaw = wrapA(surf.yaw + dx * 0.005); surf.alt = clamp(surf.alt - dy * 0.4, 25, 260); return; }
    if (ship.landed) takeOff(false, true);
    if (ship.docking) { ship.undocked = ship.docking.b; ship.docking = null; }
    kick.x = clamp(kick.x + dx * 0.04, -1, 1); kick.y = clamp(kick.y - dy * 0.04, -1, 1);
    ship.yaw = wrapA(ship.yaw + dx * 0.005 * turnSign());
    ship.pitch = wrapA(ship.pitch - dy * 0.005);
    hideTip();
  });
  function endDrag(e) {
    if (!drag || e.pointerId !== drag.id) return;
    var tap = drag.moved < 8;
    drag = null;
    if (tap && e.type === 'pointerup') tapAt(e.clientX, e.clientY);
  }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  // a hint under what you're looking at (earth as you come up to it, a star ahead): click or tap it to go there.
  // once you've gone somewhere that way a few times, it stops saying so
  var WENT = 'sheer-went', went = 0;
  try { went = +localStorage.getItem(WENT) || 0; } catch (e) {}
  function wentBy() { went++; try { localStorage.setItem(WENT, went); } catch (e) {} }
  function drawGoHint() {
    if (went >= 3 || surf || ship.trip || warp) return;
    var best = null, bd = Math.min(W, H) * 0.28, cx = W / 2, cy = H / 2;
    function consider(o, x, y, r, d, reach) {
      if (d > reach || (ship.landed && ship.landed.b === o)) return;
      var c = Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy));
      if (c < bd) { bd = c; best = { x: x, y: y, r: r, sol: !!o.sol }; }
    }
    solHits.forEach(function (h) { if (!h.o.egg) consider(h.o, h.x, h.y, h.r, dist(h.o, ship), 2400); });
    shown.forEach(function (b) { if (!b.hole && b.kind !== 'debris' && b.sz > 60) consider(b, b.sx, b.sy, Math.max(8, b.sr), dist(b, ship), b.kind === 'core' ? 3000 : 1200); });
    if (!best) return;
    var a = 0.55 + 0.25 * Math.sin(T * 2.4);
    g.font = '11px system-ui, sans-serif'; g.textAlign = 'center'; g.fillStyle = 'rgba(235,240,255,' + a.toFixed(2) + ')';
    g.fillText(PRESS() + ' to go there', best.x, best.y + best.r + (best.sol ? 30 : 16));
    g.textAlign = 'left';
  }
  function tapAt(x, y) {
    if (surf) { tapSurface(x, y); return; }
    if (eaten || ship.trip) return;
    if (tapTravel(x, y)) return;
    if (cpTap(x, y)) return; // cosmos-people
    // a helper tapped: talk with it, wherever you are
    for (var hi = 0; hi < about.length; hi++) {
      var ha = about[hi];
      if (ha.gone || !ha.drawnAt || Date.now() - ha.drawnAt > 400) continue;
      if (Math.abs(ha.sx - x) < Math.max(18, ha.sr * 2) && Math.abs(ha.sy - y) < Math.max(18, ha.sr * 2)) {
        if (met === ha) return;
        if (met) closeMeet();
        meet(ha); return;
      }
    }
    if (solPtr && Math.abs(solPtr.x - x) < 28 && Math.abs(solPtr.y - y) < 28) { goSol(); return; }
    for (var si = solHits.length - 1; si >= 0; si--) { var sh = solHits[si]; if (Math.abs(sh.x - x) < sh.r && Math.abs(sh.y - y) < sh.r) { if (sh.o.egg) { say((sh.o.icon || '🌌') + ' ' + sh.o.text, 9000); sfx('chime'); return; } wentBy(); flyTo(sh.o); return; } }
    for (var i = 0; i < seenPeople.length; i++) {
      var pp = seenPeople[i];
      if (Math.abs(pp.x - x) < 14 && Math.abs(pp.y - y) < 14) { say(pp.name + ' is into /' + pp.path + ' and opted in to show here. on doremi.chat you could say hi; not in this prototype', 5000); return; }
    }
    var best = null, bz = Infinity;
    shown.forEach(function (b) {
      var d = Math.sqrt((b.sx - x) * (b.sx - x) + (b.sy - y) * (b.sy - y));
      if (d < Math.max(16, b.sr * 1.3) && b.sz < bz) { bz = b.sz; best = b; }
    });
    if (!best) { tapPlaces(x, y); return; }
    if (ship.landed && ship.landed.b === best) return;
    wentBy(); flyTo(best);
  }
  canvas.addEventListener('wheel', function (e) {
    e.preventDefault();
    ship.back = clamp(ship.back * Math.pow(1.0015, e.deltaY), 14, 160);
  }, { passive: false });

  // touch: a stick for steering, held buttons to fly and stop
  var stickEl = $('stick'), knob = $('knob'), stickId = null;
  function moveStick(e) {
    var r = stickEl.getBoundingClientRect(), dx = (e.clientX - r.left - r.width / 2) / (r.width / 2), dy = (e.clientY - r.top - r.height / 2) / (r.height / 2);
    var l = Math.sqrt(dx * dx + dy * dy);
    if (l > 1) { dx /= l; dy /= l; }
    touch.sx = dx; touch.sy = dy;
    knob.style.transform = 'translate(' + dx * 38 + 'px,' + dy * 38 + 'px)';
  }
  stickEl.addEventListener('pointerdown', function (e) { stickId = e.pointerId; try { stickEl.setPointerCapture(e.pointerId); } catch (err) { /* fine */ } moveStick(e); hideTip(); e.preventDefault(); });
  stickEl.addEventListener('pointermove', function (e) { if (e.pointerId === stickId) moveStick(e); });
  function stickUp(e) { if (e.pointerId !== stickId) return; stickId = null; touch.sx = touch.sy = 0; knob.style.transform = ''; }
  stickEl.addEventListener('pointerup', stickUp);
  stickEl.addEventListener('pointercancel', stickUp);
  function hold(id, field) {
    var b = $(id);
    b.addEventListener('pointerdown', function (e) { touch[field] = true; b.classList.add('on'); try { b.setPointerCapture(e.pointerId); } catch (err) { /* fine */ } hideTip(); e.preventDefault(); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (ev) { b.addEventListener(ev, function () { touch[field] = false; b.classList.remove('on'); }); });
    b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  }
  hold('thrust', 'fwd');
  hold('brake', 'rev');

  // ---------- planets-steady: a planet's land is the same for everyone and only grows. each message leaves its mark
  // (what it grows, how big, when, a helper's or a person's, no words), kept for good by doremi.chat (/sheer/land);
  // where a mark stands comes from its own key and when it was said, never from what else is loaded, so a new line
  // only adds and an old one scrolling out of the room leaves its mark where it was. the reading of meaning is the
  // worker's too (src/land.ts): keep the two in step ----------
  var LAND = {}, LAND_V = 0, THREAD_SPAN = 1800, LBL_IN = 170, LBL_OUT = 230;
  function lh(s) { return hash(s) / 4294967296; }
  // a line's key: a helper's by who and what (as /sheer/say's), a person's by when and what
  function landKey(l) { return hash(HELPER_KEYS.indexOf(l[0]) >= 0 ? l[0] + '\n' + l[1] : (l[3] || 0) + '\n' + l[1]).toString(36); }
  function landUnit(v) { var s = 0; v.forEach(function (x) { s += x * x; }); s = Math.sqrt(s) || 1; return v.map(function (x) { return x / s; }); }
  function landMeaning(text) {
    var v = [], words = String(text).toLowerCase().match(/[a-z][a-z'-]*|[?!]/g) || [];
    for (var i = 0; i < IDEA_N; i++) v.push(0);
    words.forEach(function (w) { var hit = IDEA_W[w]; if (!hit && w.length > 4) hit = IDEA_W[w.replace(/'s$|s$|es$|ed$|ing$/, '')]; if (hit) hit.forEach(function (j) { v[j] += 1; }); });
    return landUnit(v);
  }
  function landHue(v) { var x = 0, y = 0; v.forEach(function (k, i) { var a = i / IDEA_N * 6.283; x += Math.cos(a) * k; y += Math.sin(a) * k; }); return ((Math.atan2(y, x) * 180 / Math.PI) + 360) % 360; }
  var LAND_GV = null;
  // [growth, hue, mood]: by the line and its directory's own words only
  function landLook(path, text, key) {
    if (!LAND_GV) LAND_GV = GROWTHS.map(function (g) { return landMeaning(g[1]); });
    var t = String(text).toLowerCase(), mood = (SF_GOOD.test(t) ? 1 : 0) - (SF_SAD.test(t) ? 1 : 0);
    var pv = landMeaning(path.replace(/[\/-]/g, ' ')), mv = landUnit(landMeaning(text).map(function (x, i) { return x + pv[i] * 0.12; })), gi = -1, gs = -2;
    LAND_GV.forEach(function (g, i) { var s = 0; for (var j = 0; j < IDEA_N; j++) s += g[j] * mv[j]; if (s > gs) { gs = s; gi = i; } });
    var hue = landHue(mv) * 0.6 + (mood > 0 ? 40 : mood < 0 ? 210 : landHue(pv)) * 0.4;
    return [gs > 0.2 ? gi : [15, 12, 13][parseInt(key, 36) % 3], Math.round(hue) % 360, mood];
  }
  // a loaded line's mark, as the worker keeps it: [key, growth, size, seconds, who, hue, mood]
  function landRecOf(path, l, at) {
    var k = landKey(l), lk = landLook(path, l[1], k), hk = HELPER_KEYS.indexOf(l[0]) >= 0;
    return [k, lk[0], Math.min(94, String(l[1]).length), Math.floor((l[3] || at || 0) / 1000), hk ? l[0] : 'p', lk[1], lk[2]];
  }
  function landFetch(b, then) {
    var have = LAND[b.path];
    if (!LIVE_ON || !b.path || have && Date.now() - have.at < 15000) { if (then) then(); return; }
    LAND[b.path] = { at: Date.now(), chans: have ? have.chans : null };
    fetch(LIVE_API + '/sheer/land?path=/' + b.path).then(function (r) { return r.json(); }).then(function (d) {
      LAND[b.path] = { at: Date.now(), chans: d && d.chans || [] }; LAND_V++;
    }).catch(function () {}).then(function () { if (then) then(); });
  }
  // a planet's continents, in the order they first had something said: each with its marks (the kept ones, and the
  // lines loaded since), and its lines by key
  function planetLand(b) {
    var got = LAND[b.path], out = [], seen = {}, chans = b.chans || [];
    if (b.landC && b.landC.v === LAND_V && b.landC.n === chans.length && b.landC.lines === chans.reduce(function (n, c) { return n + c.lines.length; }, 0)) return b.landC.out;
    (got && got.chans || []).forEach(function (L) {
      var p = livePath(L.p); if (!p || seen[p]) return; seen[p] = 1;
      var c = chans.filter(function (x) { return x.path === p; })[0], kn = b.path.split('/').length, parts = p.split('/');
      out.push({ p: p, c: c || { id: 'land:' + p, path: p, name: parts.length > kn ? parts.slice(kn).join(' · ') : 'here', open: 0, lines: [], people: [] }, open: !!(c && c.open), recs: L.recs.slice(), towns: L.towns || [] });
    });
    chans.filter(function (c) { return !seen[c.path] && !(out.length && !c.lines.length && !c.open); }).sort(function (a, c) { return a.path < c.path ? -1 : a.path > c.path ? 1 : 0; })
      .forEach(function (c) { out.push({ p: c.path, c: c, open: !!c.open, recs: [], towns: [] }); });
    out.forEach(function (L) {
      var keys = {}, newest = -1;
      L.recs.forEach(function (r) { keys[r[0]] = 1; newest = Math.max(newest, r[3]); });
      L.byKey = {};
      (L.c.lines || []).forEach(function (l) {
        var k = landKey(l); L.byKey[k] = l;
        if (keys[k]) return;
        var r = landRecOf('/' + L.p, l, L.c.at);
        // older than what's kept and not among it: merged into a town already
        if (r[3] < newest) return;
        keys[k] = 1; L.recs.push(r);
      });
      L.recs.sort(function (a, c) { return a[3] - c[3] || (a[0] < c[0] ? -1 : 1); });
    });
    b.landC = { v: LAND_V, n: chans.length, lines: chans.reduce(function (n, c) { return n + c.lines.length; }, 0), out: out };
    return out;
  }
  // twelve places for continents, well apart, taken in this order; turned by the planet's own path
  var LAND_SLOTS = null;
  function contDir(path, j) {
    if (!LAND_SLOTS) {
      var pts = [];
      for (var i = 0; i < 12; i++) { var y = 1 - 2 * (i + 0.5) / 12, r = Math.sqrt(1 - y * y), a = i * 2.39996; pts.push(vnorm(v3(Math.cos(a) * r, y * 0.8, Math.sin(a) * r))); }
      pts.sort(function (a, c) { return Math.abs(a.y - 0.3) - Math.abs(c.y - 0.3); });
      LAND_SLOTS = [pts.shift()];
      while (pts.length) { pts.sort(function (a, c) { return near(a) - near(c); }); LAND_SLOTS.push(pts.shift()); }
    }
    function near(p) { var m = -2; LAND_SLOTS.forEach(function (q) { m = Math.max(m, vdot(p, q)); }); return m; }
    var s = LAND_SLOTS[j % 12], yaw = lh('spin ' + path) * 6.283, c = Math.cos(yaw), sn = Math.sin(yaw), d = v3(s.x * c - s.z * sn, s.y, s.x * sn + s.z * c);
    if (j >= 12) { var t3 = tangents(d), a2 = lh('more ' + path + ' ' + j) * 6.283; d = vadd(vadd(d, t3.e1, Math.cos(a2) * 0.3), t3.e2, Math.sin(a2) * 0.3); }
    return vnorm(d);
  }
  // where a mark stands: its talk (the half hour it was said in) somewhere on the continent, or now and then out on an
  // island of its own, and the mark round that by its own key
  function landSpot(P, C, k, t) {
    var bucket = Math.floor(t / THREAD_SPAN), th = hash(C.p + ' ' + bucket), t3 = tangents(C.d), isl = th % 5 === 0, ang, dd, reg = C.reg;
    if (isl) { ang = ((th >>> 8) % 7) / 7 * 6.283 + lh('isl ' + C.p) * 6.283; dd = C.crad * 1.75; reg = landIsland(P, C, (th >>> 8) % 7, ang, dd); }
    else { ang = lh('ta ' + C.p + ' ' + bucket) * 6.283; dd = C.crad * (0.1 + 0.45 * Math.sqrt(lh('td ' + C.p + ' ' + bucket))); }
    var c = vnorm(vadd(vadd(C.d, t3.e1, Math.cos(ang) * dd), t3.e2, Math.sin(ang) * dd)), t4 = tangents(c), a2 = lh('a ' + k) * 6.283;
    var d2 = isl ? 0.012 + 0.05 * Math.sqrt(lh('d ' + k)) : 0.015 + 0.075 * Math.sqrt(lh('d ' + k));
    return { d: vnorm(vadd(vadd(c, t4.e1, Math.cos(a2) * d2), t4.e2, Math.sin(a2) * d2)), reg: reg };
  }
  // an island: one of seven fixed spots round its continent, the same size, so two talks out there share it
  function landIsland(P, C, slot, ang, dd) {
    var id = C.p + '#' + slot;
    if (P.isl[id]) return P.isl[id];
    var t3 = tangents(C.d), R = { d: vnorm(vadd(vadd(C.d, t3.e1, Math.cos(ang) * dd), t3.e2, Math.sin(ang) * dd)), rad: 0.22, ci: C.ci, isl: true };
    R.cosC = Math.cos(Math.min(3, R.rad * 2.6));
    P.regions.push(R); P.isl[id] = R; C.threads.push({ island: true }); P.islNew = R;
    return R;
  }
  // a mark into what stands on the land: r a kept mark [key, growth, size, s, who, hue, mood], or a town of them
  // [first's key, growth, how many, first's s, who most, hue, mean size]
  function landFeat(P, C, r, town) {
    var k = r[0], g = r[1], n = town ? r[2] : 1, kind = (GROWTHS[g] || GROWTHS[15])[0], line = C.byKey && C.byKey[k] || null, sp = landSpot(P, C, k, r[3]);
    if (town) kind = kind === 'mountain' ? 'range' : kind === 'sea' ? 'sea' : 'town';
    var sz = (50 + Math.min(150, (town ? r[6] : r[2]) * 1.6)) * 0.3 * (town ? 1 + Math.min(1.5, Math.sqrt(n) * 0.25) : 1), seen = line && !line.hid;
    var s = { k: k, who: seen ? line[0] : r[4] !== 'p' ? r[4] : null, w: r[4], text: seen ? line[1] : '', hid: !!(line && line.hid), kind: kind, mood: town ? 0 : r[6], v: seen ? meaningOf(line[1]) : GROWTH_V[g] || GROWTH_V[15],
      size: sz / 0.3, heard: 0, age: clamp((Date.now() / 1000 - r[3]) / (30 * 86400), 0, 1), ci: C.ci, t: r[3], n: n, hue: r[5] };
    var f = { s: s, kind: kind === 'range' ? 'mountain' : kind, d: sp.d, reg: sp.reg, sz: sz, cool: C.cool, no: (hash('n ' + k) % 1000) / 37, H: 0, base: 0 };
    if (f.kind === 'mountain') f.H = sz * 1.9; else if (f.kind === 'sea') f.H = 10 + sz * 0.25;
    f.ar = (f.kind === 'mountain' ? sz * 2.4 : f.kind === 'sea' ? sz * 3.2 : sz * 1.3) / PL_R; f.cosR = Math.cos(f.ar);
    var out = [f];
    // a range: the main peak and two more beside it
    if (kind === 'range') for (var i = 0; i < 2; i++) {
      var t3 = tangents(f.d), a = lh('r' + i + ' ' + k) * 6.283, dq = f.ar * (0.45 + 0.3 * lh('rd' + i + ' ' + k));
      var q = { s: s, part: true, kind: 'mountain', d: vnorm(vadd(vadd(f.d, t3.e1, Math.cos(a) * dq), t3.e2, Math.sin(a) * dq)), reg: f.reg, sz: sz * 0.7, cool: C.cool, no: f.no + i + 1, base: 0 };
      q.H = q.sz * 1.9; q.ar = q.sz * 2.4 / PL_R; q.cosR = Math.cos(q.ar); out.push(q);
    }
    return out;
  }
  // the land under a mark before anything stands on it: its own continent's or island's only, so another one coming
  // near never lifts or sinks it
  function plBaseAt(P, d, R) {
    var s = P.seed, n = fbm3(d.x * 2.3 + s, d.y * 2.3 - s * 0.7, d.z * 2.3 + s * 0.3, 5), n2 = fbm3(d.x * 9 + s, d.y * 9, d.z * 9 - s, 3), c = vdot(d, R.d), land = 0;
    if (c >= R.cosC) { var a = Math.acos(Math.min(1, c)) / R.rad * (1 + 0.45 * n); land = Math.exp(-a * a * 2.2); }
    return plBaseH(P, d, land, n, n2);
  }
  // what changes the land, in the order it's applied: mountains, then seas, then the ground each thing stands on,
  // the newest first so the oldest always has the last word under itself
  function plSortFeats(P) {
    P.feats.sort(function (a, c) { return a.s.t - c.s.t || (a.s.k < c.s.k ? -1 : a.s.k > c.s.k ? 1 : (a.part ? 1 : 0) - (c.part ? 1 : 0)); });
    P.mtn = P.feats.filter(function (f) { return f.kind === 'mountain'; });
    P.seas = P.feats.filter(function (f) { return f.kind === 'sea'; });
    P.flat = P.feats.filter(function (f) { return f.kind !== 'mountain' && f.kind !== 'sea'; }).reverse();
  }
  // ---------- end planets-steady (land) ----------

  // ---------- down on a channel's planet: dock with one and the view drops to low flight over its land. each message
  // grew something by what it's about (mountains, forests, seas, crystals, towers...), bigger the longer it is,
  // warm or cool by its mood. everyone in it has a creature shaped by what they write, roaming near what they said;
  // questions, jokes and long messages hatch little things. weather follows the mood, day and night how lively it
  // is, long reply chains are moons. a closed one is frozen, at night. read only: tap a shape to read its message.
  // arrows turn and climb, w and s for speed, esc or "fly off" to pull up ----------
  var SF_W = 3600, surf = null;
  var SF_KINDS = [
    ['sea', /\b(sea|river|lake|rain|water|ocean|wave|swim|tea|wet)\b/],
    ['mountain', /\b(mountain|mountains|ridge|peak|hill|hills|stone|rock|climb|marathon|legs)\b/],
    ['forest', /\b(forest|tree|trees|garden|grow|grows|leaf|wood|path|nature|bread|starter)\b/],
    ['crystal', /\b(glass|crystal|ice|snow|winter|cold|star|stars|moon|saturn|rings|clear)\b/],
    ['tower', /\b(tower|city|cities|castle|fortress|building|machine|tool|lighthouse|wall|bar|piano)\b/]
  ];
  var SF_GOOD = /\b(love|loved|lovely|best|happy|proud|great|good|always|share|fun|haha|lol|bubbles|kind)\b|!/;
  var SF_SAD = /\b(sad|died|lost|tired|cold|bugs|angry|alone|no|oh no)\b/;
  function sfKind(text, i) {
    var t = text.toLowerCase();
    for (var k = 0; k < SF_KINDS.length; k++) if (SF_KINDS[k][1].test(t)) return SF_KINDS[k][0];
    return ['dome', 'spire', 'arch'][i % 3];
  }
  function sfMood(text) { var t = text.toLowerCase(); return (SF_GOOD.test(t) ? 1 : 0) - (SF_SAD.test(t) ? 1 : 0); }
  function sfWorld(b) {
    // (planets-steady) the flat one too: each mark where its own key puts it, from the kept land; nobody roams it
    var c = b.chan, mood = 0, shapes = [], moons = 0, conts = planetLand(b), L = conts.filter(function (x) { return x.p === c.path; })[0] || conts[0];
    var FLAT = { orchard: 'forest', observatory: 'dome', circuit: 'tower', pipes: 'spire', stacks: 'tower', chess: 'spire', track: 'dome', stones: 'crystal', town: 'tower', range: 'mountain' };
    c.lines.forEach(function (l) { mood += sfMood(l[1]); if (l[2] >= 0 && c.lines[l[2]] && c.lines[l[2]][2] >= 0) moons++; });
    if (L) L.towns.map(function (r) { return [r, true]; }).concat(L.recs.map(function (r) { return [r, false]; })).forEach(function (x) {
      var r = x[0], town = x[1], k = r[0], line = L.byKey[k], seen = line && !line.hid, bucket = Math.floor(r[3] / THREAD_SPAN);
      var a = lh('ta ' + L.p + ' ' + bucket) * 6.283 + (lh('a ' + k) - 0.5) * 0.5, rad = 160 + Math.sqrt(lh('td ' + L.p + ' ' + bucket)) * 1300 + lh('d ' + k) * 90;
      var kind = (GROWTHS[r[1]] || GROWTHS[15])[0];
      if (town) kind = kind === 'mountain' ? 'range' : kind === 'sea' ? 'sea' : 'town';
      shapes.push({ i: shapes.length, k: k, who: seen ? line[0] : r[4] !== 'p' ? r[4] : null, w: r[4], text: seen ? line[1] : '', hid: !!(line && line.hid), kind: FLAT[kind] || kind,
        mood: town ? 0 : r[6], x: sfWrap(Math.cos(a) * rad), z: sfWrap(Math.sin(a) * rad), size: 50 + Math.min(150, (town ? r[6] : r[2]) * 1.6), hue: r[5], seed: lh('s ' + k), heard: 0, t: r[3], n: town ? r[2] : 1 });
    });
    var t = c.lines.map(function (l) { return l[1]; }).join(' ').toLowerCase();
    var weather = !c.open ? 'snow' : /\b(storm|thunder|angry)\b/.test(t) ? 'storm' : /\b(snow|winter|ice)\b/.test(t) ? 'snow' : mood < 0 || /\brain\b/.test(t) ? 'rain' : mood >= 3 ? 'aurora' : 'calm';
    var lively = c.open ? Math.min(1, (c.people.length * c.lines.length) / 24) : 0;
    return { shapes: shapes, crit: [], hatch: [], weather: weather, day: !!c.open && lively > 0.35, lively: lively, moons: moons, mood: mood };
  }
  function startSurface(b) {
    if (plReady()) { plStart(b); return; }
    surf = { b: b, w: sfWorld(b), t: 0, x: 0, z: -420, yaw: 0.3, alt: 90, v: 40, flash: 0, drops: null, read: null };
    var w = surf.w;
    say('down on #' + b.chan.name + ': ' + (w.day ? 'day' : 'night') + ', ' + (w.weather === 'calm' ? 'calm' : w.weather) + (b.cool ? ', frozen since it closed' : '') + '. arrows turn and climb, w and s for speed, ' + PRESS() + ' a shape to read it, esc to pull up', 6500);
  }
  function endSurface() { if (!surf) return; if (surf.gl) plEnd(); surf = null; }
  // ---------- a channel's planet in 3d (webgl): a whole small world you fly round and down to. its land is shaped by
  // what's said there: each message raised a mountain, dug a sea, grew a forest, a crystal field, a tower, a dome, a
  // spire or an arch, bigger the longer it is. real air round it (light scattered as on earth: blue by day, red at
  // the edge of night, a glow round the planet from orbit), clouds by its weather, seas that shine, frozen when the
  // channel closed. day or night by how lively it is: you arrive over that side, and can fly round to the other.
  // you come in from orbit: dive to fly over the land, climb back out to leave. no webgl: the flat version ----------
  var PL_R = 600, PL_AIR = 140, PL_SEA = -3, PL_OUT = 3.25;
  var PN = null, PV = null;
  function plNoiseInit() {
    if (PN) return;
    var r = seeded('planet noise'); PN = new Uint8Array(256); PV = new Float32Array(256);
    for (var i = 0; i < 256; i++) { PN[i] = i; PV[i] = r() * 2 - 1; }
    for (i = 255; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = PN[i]; PN[i] = PN[j]; PN[j] = t; }
  }
  function vnoise(x, y, z) {
    var X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), fx = x - X, fy = y - Y, fz = z - Z;
    var u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
    function at(i, j, k) { return PV[PN[(PN[(PN[(X + i) & 255] + Y + j) & 255] + Z + k) & 255]]; }
    var a = at(0, 0, 0) + (at(1, 0, 0) - at(0, 0, 0)) * u, b = at(0, 1, 0) + (at(1, 1, 0) - at(0, 1, 0)) * u;
    var c = at(0, 0, 1) + (at(1, 0, 1) - at(0, 0, 1)) * u, d = at(0, 1, 1) + (at(1, 1, 1) - at(0, 1, 1)) * u;
    var e = a + (b - a) * v, f = c + (d - c) * v;
    return e + (f - e) * w;
  }
  function fbm3(x, y, z, o) { var s = 0, a = 0.5; for (var i = 0; i < o; i++) { s += a * vnoise(x, y, z); x *= 2.03; y *= 2.03; z *= 2.03; a *= 0.5; } return s; }
  function v3(x, y, z) { return { x: x, y: y, z: z }; }
  function vdot(a, b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
  function vcross(a, b) { return v3(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x); }
  function vadd(a, b, k) { k = k == null ? 1 : k; return v3(a.x + b.x * k, a.y + b.y * k, a.z + b.z * k); }
  function vscale(a, k) { return v3(a.x * k, a.y * k, a.z * k); }
  function vlen(a) { return Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z); }
  function vnorm(a) { var l = vlen(a) || 1; return v3(a.x / l, a.y / l, a.z / l); }
  // a frame on the ground: up, and two ways along it
  function tangents(u) { var a = Math.abs(u.y) < 0.9 ? v3(0, 1, 0) : v3(1, 0, 0), e1 = vnorm(vcross(a, u)); return { u: u, e1: e1, e2: vcross(u, e1) }; }

  // the land's height (above the sea's radius) in a direction: each channel a continent (its threads its regions, a
  // side-conversation off on its own an island), rolling land by the world's kind, then what each message made
  function plLand(P, d, n) {
    var land = 0, who = -1;
    for (var i = 0; i < P.regions.length; i++) {
      var R = P.regions[i], c = vdot(d, R.d);
      if (c < R.cosC) continue;
      var a = Math.acos(Math.min(1, c)) / R.rad * (1 + 0.45 * n), m = Math.exp(-a * a * 2.2);
      if (m > land) { land = m; who = R.ci; }
    }
    P.lastWho = who;
    return land;
  }
  function plHeight(P, d) {
    if (P.hf) return P.hf(d);
    if (!P.mtn) plSortFeats(P);
    var s = P.seed;
    var n = fbm3(d.x * 2.3 + s, d.y * 2.3 - s * 0.7, d.z * 2.3 + s * 0.3, 5), n2 = fbm3(d.x * 9 + s, d.y * 9, d.z * 9 - s, 3);
    var h = plBaseH(P, d, plLand(P, d, n), n, n2), i, f, c, k;
    // (planets-steady) mountains, then seas, then the ground under each thing, the oldest last
    for (i = 0; i < P.mtn.length; i++) {
      f = P.mtn[i]; c = vdot(d, f.d); if (c < f.cosR) continue;
      k = 1 - Math.acos(Math.min(1, c)) / f.ar; k = k * k * (3 - 2 * k);
      h += f.H * Math.pow(k, 1.5) * (0.85 + 0.3 * Math.abs(fbm3(d.x * 14 + f.no, d.y * 14, d.z * 14, 3)));
    }
    for (i = 0; i < P.seas.length; i++) {
      f = P.seas[i]; c = vdot(d, f.d); if (c < f.cosR) continue;
      k = 1 - Math.acos(Math.min(1, c)) / f.ar; k = k * k * (3 - 2 * k);
      h = h + (Math.min(h, -f.H) - h) * k;
    }
    for (i = 0; i < P.flat.length; i++) {
      f = P.flat[i]; c = vdot(d, f.d); if (c < f.cosR) continue;
      k = 1 - Math.acos(Math.min(1, c)) / f.ar; k = k * k * (3 - 2 * k);
      h = h + (Math.max(f.base, 4) - h) * Math.min(1, k * 1.4);
    }
    return h;
  }
  // the land before anything stands on it: rolling by the world's kind, terraced, cratered
  function plBaseH(P, d, land, n, n2) {
    var B = P.bio, h = -24 + B.lift * land + n * B.amp * (0.3 + 0.7 * land) + n2 * B.rough;
    if (B.terrace > 0.05 && h > 0) h += (Math.round(h / 11) * 11 - h) * B.terrace;
    for (var j = 0; j < P.craters.length; j++) {
      var cr = P.craters[j], cc = vdot(d, cr.d);
      if (cc < cr.cos) continue;
      var x = Math.acos(Math.min(1, cc)) / cr.ar;
      h += cr.depth * (x < 1 ? x * x - 1 : 0.35 * Math.exp(-(x - 1) * (x - 1) * 12));
    }
    return h;
  }
  function icosphere(n) {
    var t = (1 + Math.sqrt(5)) / 2, vs = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(function (p) { return vnorm(v3(p[0], p[1], p[2])); });
    var fs = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
    for (var l = 0; l < n; l++) {
      var cache = {}, nf = [];
      var mid = function (a, b) { var key = a < b ? a + '_' + b : b + '_' + a; if (cache[key] != null) return cache[key]; vs.push(vnorm(vadd(vs[a], vs[b]))); return (cache[key] = vs.length - 1); };
      fs.forEach(function (f) { var a = mid(f[0], f[1]), b = mid(f[1], f[2]), c = mid(f[2], f[0]); nf.push([f[0], a, c], [f[1], b, a], [f[2], c, b], [a, b, c]); });
      fs = nf;
    }
    return { v: vs, f: fs };
  }
  // where each channel's continent sits on its world (the same from space as on the ground)
  function chanDirs(b) {
    // (planets-steady) each channel's continent where its place in the planet's land puts it, the same every time
    var conts = planetLand(b), key = LAND_V + ':' + b.chans.map(function (c) { return c.path; }).join(',');
    if (b.cdirs && b.cdirs.key === key) return b.cdirs;
    var out = b.chans.map(function (c) { var j = 0; conts.forEach(function (L, i) { if (L.p === c.path) j = i; }); return contDir(b.path, j); });
    out.key = key; return (b.cdirs = out);
  }
  // the channel whose continent faces a point: a world's name depends on the side you look at it from
  function facingChan(b, x, y, z) {
    if (!b.chans || b.chans.length < 2) return 0;
    var ds = chanDirs(b), v = vnorm(v3(x - b.x, y - b.y, z - b.z)), best = 0, bd = -2;
    ds.forEach(function (d, i) { var k = vdot(d, v); if (k > bd) { bd = k; best = i; } });
    return best;
  }
  // built once per visit: the land (flat-shaded, a colour per face) and what stands on it. (planets-steady) all of it
  // from the planet's kept marks, each where its own key puts it: built again from another window of loaded lines, or
  // by someone else, it's the same land. nobody roams it: the planet is the people's words, not creatures
  function plBuild(b) {
    plNoiseInit(); meaningsReady();
    var wv = worldMeaning(b), pv = meaningOf(b.path.replace(/[\/-]/g, ' ')), anyV = false;
    for (var q0 = 0; q0 < pv.length; q0++) if (pv[q0]) anyV = true;
    // its kind of land by its path's words (or, with none we know, one picked by its path): never by what's said lately
    var B = biomeOf(anyV ? pv : meaningOf(BIOMES[hash('biome ' + b.path) % BIOMES.length].text));
    var P = { b: b, seed: (hash('seed ' + b.path) % 1000) / 37, feats: [], regions: [], craters: [], bio: B, v: wv, chans: [], isl: {}, grows: [], newDraw: true };
    var conts = planetLand(b), mood = 0, moonsN = 0, lively = 0;
    P.noLand = LIVE_ON && !(LAND[b.path] && LAND[b.path].chans);
    conts.forEach(function (L, ci) {
      var C = plCont(P, L, ci);
      L.towns.forEach(function (tw) { landFeat(P, C, tw, true).forEach(function (f) { P.feats.push(f); }); });
      L.recs.forEach(function (r) { landFeat(P, C, r, false).forEach(function (f) { P.feats.push(f); }); });
      var c = L.c;
      c.lines.forEach(function (l, li) { mood += sfMood(l[1]); if (l[2] >= 0 && c.lines[l[2]] && c.lines[l[2]][2] >= 0) moonsN++; });
      if (c.open) lively += (c.people || []).length * c.lines.length;
    });
    // craters, for the moon-like
    var rc = seeded('craters ' + b.path);
    if (B.crater > 0.25) for (var q = 0; q < 26; q++) { var cd2 = vnorm(v3(rc() - 0.5, rc() - 0.5, rc() - 0.5)), ar = (0.03 + rc() * 0.09) * B.crater; P.craters.push({ d: cd2, ar: ar, cos: Math.cos(ar * 1.6), depth: 6 + ar * 160 }); }
    // the plateau each thing stands on: its own land there, before anything's levelled
    P.feats.forEach(function (f) { f.base = plBaseAt(P, f.d, f.reg); });
    plSortFeats(P);
    var anyOpen = conts.some(function (L) { return L.open; }), txt = conts.map(function (L) { return L.c.lines.map(function (l) { return l[1]; }).join(' '); }).join(' ').toLowerCase();
    var weather = B.frozen > 0.5 || !anyOpen ? 'snow' : /\b(storm|thunder|angry)\b/.test(txt) ? 'storm' : B.cover > 0.5 || mood < 0 ? 'rain' : mood >= 3 ? 'aurora' : 'calm';
    var live = anyOpen ? Math.min(1, lively / 30) : 0;
    P.w = { crit: [], hatch: [], weather: weather, day: anyOpen && live > 0.3 && B.id !== 'neon', lively: live, moons: Math.min(4, moonsN + Math.round(B.moons || 0)), mood: mood };
    // the land, a colour per face: by height (sand, its own ground, rock, snow), layered rock on the steep sides (old
    // talk at the bottom, new on top), a frozen continent where a channel closed, glowing lines where it's a city or code
    var ico = PL_ICO || (PL_ICO = icosphere(5));
    P.ico = ico; P.hs = new Float32Array(ico.v.length); P.who = new Int16Array(ico.v.length);
    ico.v.forEach(function (d, i) { P.hs[i] = plHeight(P, d); plLand(P, d, 0); P.who[i] = P.lastWho; });
    P.landN = ico.f.length * 3;
    var data = [];
    P.data = null;
    var fd = new Float32Array(30);
    for (var fi = 0; fi < ico.f.length; fi++) { plFace(P, fi, fd, 0); for (var z = 0; z < 30; z++) data.push(fd[z]); }
    plEmit(P, P.feats, data);
    P.n = data.length / 10; P.data = new Float32Array(data);
    P.buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, P.buf); gl.bufferData(gl.ARRAY_BUFFER, P.data, gl.STATIC_DRAW);
    P.landV = LAND_V;
    plBall();
    var sh2 = starHue(b.parent); P.sunC = hslRgb(sh2, 35, 88);
    // its sun is where its star really is, so day and night match the sky
    var st0 = b.star && b.star !== b ? b.star : b.parent, sd0 = st0 ? v3(st0.x - b.x, st0.y - b.y, st0.z - b.z) : null;
    P.sun = sd0 && vlen(sd0) > 1 ? vnorm(sd0) : vnorm(v3(0.8, 0.35, 0.5));
    P.sunB = st0 || null;
    P.cover = Math.min(0.6, B.cover + (P.w.weather === 'storm' ? 0.15 : 0));
    var rm = seeded('moons ' + b.path);
    P.moons = []; for (var m = 0; m < P.w.moons; m++) P.moons.push({ r: PL_R * (2.1 + m * 0.7), s: 26 - m * 5, a: rm() * 6.283, tilt: (rm() - 0.5) * 0.6, sp: 0.02 + rm() * 0.02 });
    // the sky's constellations: the worlds closest in meaning, shining in their real direction from here
    P.rel = bodies.filter(function (o) { return o.chans && o !== b; }).map(function (o) { return { b: o, s: cosV(worldMeaning(o), wv) }; })
      .sort(function (a, c) { return c.s - a.s; }).slice(0, 4).map(function (x) { return { b: x.b, s: x.s, dir: vnorm(v3(x.b.x - b.x, x.b.y - b.y, x.b.z - b.z)) }; });
    return P;
  }
  var PL_ICO = null;
  // a continent: where it is (by the order channels there first spoke), its land, its rock's layers
  function plCont(P, L, ci) {
    var cd = contDir(P.b.path, ci), crad = 0.42 + 0.08 * lh('crad ' + L.p);
    var C = { c: L.c, ci: ci, p: L.p, d: cd, crad: crad, cool: !L.open, threads: [], byKey: L.byKey };
    C.reg = { d: cd, rad: crad * 1.7, cosC: Math.cos(Math.min(3, crad * 1.7 * 2.6)), ci: ci };
    P.regions.push(C.reg); P.chans.push(C);
    // its rock in layers: the hue of its first mark, its 9th, 33rd and 129th (oldest lowest), so they never change
    var all = L.towns.concat(L.recs), per = [];
    [0, 8, 32, 128].forEach(function (i) { if (all[i]) per.push(all[i][5]); });
    C.periods = per.length ? per : [hueOfV(meaningOf(L.p.replace(/[\/-]/g, ' ')))];
    return C;
  }
  // one face of the land: its corners at their heights, its colour (each face's own little difference, by its number)
  function plFace(P, fi, out, at) {
    var ico = P.ico, f = ico.f[fi], hs = P.hs, B = P.bio, pal = B.pal;
    var p0 = vscale(ico.v[f[0]], PL_R + hs[f[0]]), p1 = vscale(ico.v[f[1]], PL_R + hs[f[1]]), p2 = vscale(ico.v[f[2]], PL_R + hs[f[2]]);
    var h = (hs[f[0]] + hs[f[1]] + hs[f[2]]) / 3, v0 = ico.v[f[0]], n = fbm3(v0.x * 30, v0.y * 30, v0.z * 30, 2) + 0.5;
    var nn = vnorm(vcross(vadd(p1, p0, -1), vadd(p2, p0, -1))), up = vnorm(vadd(vadd(p0, p1), p2)), steep = 1 - Math.abs(vdot(nn, up));
    if (vdot(nn, up) < 0) nn = vscale(nn, -1);
    var C = P.chans[P.who[f[0]]], col, e = 0, rn = hashRand(fi, 7, 13);
    function lerp3(a, c, k) { return [a[0] + (c[0] - a[0]) * k, a[1] + (c[1] - a[1]) * k, a[2] + (c[2] - a[2]) * k]; }
    if (h < PL_SEA + 2.5) col = lerp3(pal[0], pal[1], 0.15 * n);
    else if (h > B.snow) col = pal[4];
    else col = lerp3(lerp3(pal[1], pal[2], n), pal[3], clamp((h - 30) / 50, 0, 1));
    // the rock's layers: a band per stretch of the channel's talk, oldest lowest
    if (C && steep > 0.32 && h > 4) {
      var nb = C.periods.length, band = clamp(Math.floor((h - 4) / 9), 0, 40), pk = Math.min(nb - 1, Math.floor(band * nb / 6));
      col = lerp3(col, hslRgb(C.periods[pk], 32, 40 + (band % 2) * 8), 0.75);
    }
    if (C && C.cool) col = lerp3(col, h < PL_SEA + 2.5 ? [0.82, 0.88, 0.95] : [0.88, 0.92, 0.97], 0.75);
    var g0 = rn(), g1 = rn();
    if (B.glow > 0.005 && B.glowC && h > 2 && steep < 0.2 && g0 < B.glow) { col = B.glowC; e = 0.55; }
    var k = 0.9 + g1 * 0.2;
    [p0, p1, p2].forEach(function (p, j) { out.set([p.x, p.y, p.z, nn.x, nn.y, nn.z, col[0] * k, col[1] * k, col[2] * k, e], at + j * 10); });
  }
  // what stands on the land: each mark's thing, into data (the land's own list of numbers)
  function plEmit(P, feats, data) {
    var b = P.b, ctr = v3(0, 0, 0);
    function put(p, nn, col, e) { data.push(p.x, p.y, p.z, nn.x, nn.y, nn.z, col[0], col[1], col[2], e || 0); }
    function tri(a, b2, c2, col, e) {
      var nn = vnorm(vcross(vadd(b2, a, -1), vadd(c2, a, -1)));
      if (vdot(nn, vadd(vscale(vadd(vadd(a, b2), c2), 1 / 3), ctr, -1)) < 0) nn = vscale(nn, -1);
      put(a, nn, col, e); put(b2, nn, col, e); put(c2, nn, col, e);
    }
    function shade(c, k) { return [c[0] * k, c[1] * k, c[2] * k]; }
    function frameAt(d, lift) { var t3 = tangents(d), hh = plHeight(P, d); t3.o = vscale(d, PL_R + Math.max(hh, PL_SEA) + (lift || 0)); return t3; }
    function L(fr, x, y, z) { return vadd(vadd(vadd(fr.o, fr.e1, x), fr.u, y), fr.e2, z); }
    function hsl3(h, s, l) { return hslRgb(((h % 360) + 360) % 360, s, l); }
    function cone(fr, rad, y0, y1, sides, col, top, rot, e, ox, oz) {
      ox = ox || 0; oz = oz || 0;
      var tip = L(fr, ox, y1, oz); ctr = L(fr, ox, y0 + (y1 - y0) * 0.3, oz);
      for (var i = 0; i < sides; i++) {
        var a0 = i / sides * 6.283 + (rot || 0), a1 = (i + 1) / sides * 6.283 + (rot || 0);
        tri(L(fr, ox + Math.cos(a0) * rad, y0, oz + Math.sin(a0) * rad), L(fr, ox + Math.cos(a1) * rad, y0, oz + Math.sin(a1) * rad), tip, i % 2 ? col : top || col, e);
      }
    }
    function prism(fr, rad, y0, y1, sides, col, capH, e, rot, ox, oz) {
      ox = ox || 0; oz = oz || 0; ctr = L(fr, ox, (y0 + y1) / 2, oz);
      for (var i = 0; i < sides; i++) {
        var a0 = i / sides * 6.283 + (rot || 0), a1 = (i + 1) / sides * 6.283 + (rot || 0);
        var b0 = L(fr, ox + Math.cos(a0) * rad, y0, oz + Math.sin(a0) * rad), b1 = L(fr, ox + Math.cos(a1) * rad, y0, oz + Math.sin(a1) * rad);
        var t0 = L(fr, ox + Math.cos(a0) * rad, y1, oz + Math.sin(a0) * rad), t1 = L(fr, ox + Math.cos(a1) * rad, y1, oz + Math.sin(a1) * rad);
        tri(b0, b1, t1, col, e); tri(b0, t1, t0, col, e);
        tri(t0, t1, L(fr, ox, y1 + (capH || 0), oz), col, e);
      }
    }
    function box(fr, x, y, z, sx, sy, sz2, rot, col, e) {
      var c0 = Math.cos(rot), s0 = Math.sin(rot);
      var pt = function (a, bb, c) { var lx = a * sx / 2, lz = c * sz2 / 2; return L(fr, x + lx * c0 - lz * s0, y + (bb + 1) * sy / 2, z + lx * s0 + lz * c0); };
      ctr = L(fr, x, y + sy / 2, z);
      var q = [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]].map(function (v) { return pt(v[0], v[1], v[2]); });
      [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [3, 2, 6, 7], [0, 3, 7, 4], [1, 2, 6, 5]].forEach(function (fc) { tri(q[fc[0]], q[fc[1]], q[fc[2]], col, e); tri(q[fc[0]], q[fc[2]], q[fc[3]], col, e); });
    }
    function lathe(fr, ox, oz, prof, sides, col, e) {
      for (var i = 0; i < prof.length - 1; i++) {
        ctr = L(fr, ox, (prof[i][1] + prof[i + 1][1]) / 2, oz);
        for (var s2 = 0; s2 < sides; s2++) {
          var a0 = s2 / sides * 6.283, a1 = (s2 + 1) / sides * 6.283;
          var p0 = L(fr, ox + Math.cos(a0) * prof[i][0], prof[i][1], oz + Math.sin(a0) * prof[i][0]), p1 = L(fr, ox + Math.cos(a1) * prof[i][0], prof[i][1], oz + Math.sin(a1) * prof[i][0]);
          var p2 = L(fr, ox + Math.cos(a1) * prof[i + 1][0], prof[i + 1][1], oz + Math.sin(a1) * prof[i + 1][0]), p3 = L(fr, ox + Math.cos(a0) * prof[i + 1][0], prof[i + 1][1], oz + Math.sin(a0) * prof[i + 1][0]);
          tri(p0, p1, p2, col, e); tri(p0, p2, p3, col, e);
        }
      }
    }
    function ball(fr, x, y, z, rad, col, e) {
      var t = 1.618, vs = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]];
      var fs = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
      var k = rad / 1.902, pts = vs.map(function (v) { return L(fr, x + v[0] * k, y + v[1] * k, z + v[2] * k); });
      ctr = L(fr, x, y, z);
      fs.forEach(function (f) { tri(pts[f[0]], pts[f[1]], pts[f[2]], col, e); });
    }
    function sub(fr, x, z, lift) { var d = vnorm(vadd(vadd(fr.o, fr.e1, x), fr.e2, z)); var f2 = frameAt(d, lift); f2.e1 = vnorm(vadd(fr.e1, f2.u, -vdot(fr.e1, f2.u))); f2.e2 = vcross(f2.u, f2.e1); return f2; }
    feats.forEach(function (f, i) {
      var s = f.s, sz = f.sz, rr = seeded('prop ' + b.path + s.k), cool = f.cool, hue = cool ? 205 : s.hue, sat = cool ? 12 : 55;
      // older talk has faded a little (and sits a little into the ground, the same however old)
      var fr = frameAt(f.d, -sz * 0.06), fade = cool ? 0.85 : 1 - 0.25 * s.age;
      function hc(h, sa, l) { return shade(hsl3(h, sa * fade, l), cool ? 1 : 0.92 + 0.08 * (1 - s.age)); }
      f.top = sz;
      if (f.kind === 'forest' || f.kind === 'orchard') {
        var orch = f.kind === 'orchard';
        for (var k = 0; k < (orch ? 14 : 26); k++) {
          var a = orch ? (k % 7) / 7 * 6.283 + Math.floor(k / 7) * 0.45 : rr() * 6.283, d = orch ? sz * (0.35 + Math.floor(k / 7) * 0.4) : Math.sqrt(rr()) * sz * 1.1;
          var t = sub(fr, Math.cos(a) * d, Math.sin(a) * d, -0.5), th = sz * (0.25 + rr() * 0.22);
          prism(t, th * 0.05, 0, th * 0.35, 4, hsl3(28, 35, 22));
          if (orch) {
            ball(t, 0, th * 0.55, 0, th * 0.3, cool ? hsl3(200, 10, 88) : hc(95 + rr() * 30, 50, 34));
            if (!cool) for (var fq = 0; fq < 3; fq++) ball(t, (rr() - 0.5) * th * 0.4, th * (0.45 + rr() * 0.2), (rr() - 0.5) * th * 0.4, th * 0.07, hc(rr() < 0.5 ? 8 : 38, 85, 55), 0.25);
          } else {
            var leaf = cool ? hsl3(200, 10, 85) : hc(115 + s.mood * 18 + rr() * 30, 45, 24 + rr() * 10);
            cone(t, th * 0.32, th * 0.22, th * 0.8, 6, leaf, cool ? hsl3(200, 10, 95) : hc(120 + s.mood * 18, 40, 32));
            cone(t, th * 0.24, th * 0.55, th * 1.05, 6, leaf);
          }
        }
        f.top = sz * 0.6;
      } else if (f.kind === 'crystal') {
        for (var q2 = 0; q2 < 7; q2++) {
          var a2 = rr() * 6.283, d2 = rr() * sz * 0.5, t2 = sub(fr, Math.cos(a2) * d2, Math.sin(a2) * d2, -1), ch = sz * (0.4 + rr() * 0.9);
          prism(t2, sz * (0.06 + rr() * 0.05), 0, ch, 6, hsl3(cool ? 200 : hue + q2 * 10, cool ? 25 : 75, 62), sz * 0.15, 0.7, rr());
        }
        f.top = sz * 1.3;
      } else if (f.kind === 'tower') {
        var tw = sz * 0.16, tht = sz * 1.8, body = hc(hue, sat * 0.4, 42);
        prism(fr, tw, -2, tht, 4, body, 0, 0, 0.785);
        prism(fr, tw * 0.6, tht, tht + sz * 0.25, 4, body, sz * 0.15, 0, 0.785);
        ball(fr, 0, tht + sz * 0.12, 0, tw * 0.45, hsl3(46, 90, 70), 1);
        ctr = L(fr, 0, tht / 2, 0);
        for (var wy = 0; wy < 7; wy++) for (var side = 0; side < 4; side++) {
          if (rr() < 0.4) continue;
          var an = side * 1.5708, wx = Math.cos(an) * (tw * 0.72), wz = Math.sin(an) * (tw * 0.72), px = -Math.sin(an) * tw * 0.18, pz = Math.cos(an) * tw * 0.18, y0 = tht * (0.1 + wy * 0.12), y1 = y0 + tht * 0.06;
          var o1 = L(fr, wx * 1.02 - px, y0, wz * 1.02 - pz), o2 = L(fr, wx * 1.02 + px, y0, wz * 1.02 + pz), o3 = L(fr, wx * 1.02 + px, y1, wz * 1.02 + pz), o4 = L(fr, wx * 1.02 - px, y1, wz * 1.02 - pz);
          var wc = hsl3(46, 90, 66); tri(o1, o2, o3, wc, 1); tri(o1, o3, o4, wc, 1);
        }
        f.top = tht + sz * 0.4;
      } else if (f.kind === 'dome' || f.kind === 'observatory') {
        var obs = f.kind === 'observatory', dr = sz * (obs ? 0.55 : 0.75), dc = obs ? hc(220, 10, 78) : hc(hue, sat, 55), rings = 5, segs = 12;
        if (obs) prism(fr, dr * 1.05, -2, dr * 0.5, 12, hc(220, 8, 55));
        var base = obs ? dr * 0.5 : -1;
        ctr = L(fr, 0, base, 0);
        for (var ri = 0; ri < rings; ri++) for (var si = 0; si < segs; si++) {
          var b0 = ri / rings * 1.5708, b1 = (ri + 1) / rings * 1.5708, a0 = si / segs * 6.283, a1 = (si + 1) / segs * 6.283;
          var pp = function (bb, aa) { return L(fr, Math.cos(aa) * Math.cos(bb) * dr, base + Math.sin(bb) * dr * (obs ? 1 : 0.8), Math.sin(aa) * Math.cos(bb) * dr); };
          var slit = obs && (si === 0 || si === 1);
          var col2 = slit ? [0.05, 0.05, 0.08] : (ri + si) % 2 ? dc : shade(dc, 1.1);
          tri(pp(b0, a0), pp(b0, a1), pp(b1, a1), col2, ri === 0 && si % 3 === 0 && !obs ? 0.5 : 0); if (ri < rings - 1) tri(pp(b0, a0), pp(b1, a1), pp(b1, a0), col2);
        }
        if (obs) {
          // the telescope, out of the slit, at the sky
          var tu = sub(fr, 0, 0, 0); tu.o = L(fr, dr * 0.3, base + dr * 0.55, dr * 0.15); var up2 = tu.u; tu.u = vnorm(vadd(vadd(up2, tu.e1, 0.8), tu.e2, 0.4)); tu.e1 = vnorm(vcross(tu.u, tu.e2)); tu.e2 = vcross(tu.e1, tu.u);
          prism(tu, dr * 0.14, 0, dr * 0.95, 8, hc(40, 30, 60));
        }
        f.top = base + dr * 1.1;
      } else if (f.kind === 'spire') {
        var sc = hc(hue, sat, 50), lv = 6, sh = sz * 2.2;
        for (var li = 0; li < lv; li++) {
          var y0s = li / lv * sh, y1s = (li + 1) / lv * sh, r0 = sz * 0.2 * (1 - li / lv) + 0.5, r1 = sz * 0.2 * (1 - (li + 1) / lv) + 0.5;
          ctr = L(fr, 0, (y0s + y1s) / 2, 0);
          for (var ss = 0; ss < 5; ss++) {
            var aa0 = ss / 5 * 6.283 + li * 0.3, aa1 = (ss + 1) / 5 * 6.283 + li * 0.3, ab0 = aa0 + 0.3, ab1 = aa1 + 0.3;
            var q0 = L(fr, Math.cos(aa0) * r0, y0s, Math.sin(aa0) * r0), q1 = L(fr, Math.cos(aa1) * r0, y0s, Math.sin(aa1) * r0), q3 = L(fr, Math.cos(ab0) * r1, y1s, Math.sin(ab0) * r1), q4 = L(fr, Math.cos(ab1) * r1, y1s, Math.sin(ab1) * r1);
            tri(q0, q1, q4, ss % 2 ? sc : hc(hue, sat, 58)); tri(q0, q4, q3, ss % 2 ? sc : hc(hue, sat, 58));
          }
        }
        cone(fr, 1.2, sh, sh + 3, 5, hsl3(hue, 90, 70), null, 0, 1);
        f.top = sh + 4;
      } else if (f.kind === 'arch') {
        var ar = sz * 0.8, ac = hc(hue, sat * 0.6, 50), seg = 12, th2 = sz * 0.14;
        for (var ai = 0; ai < seg; ai++) {
          var tA = ai / seg * Math.PI, tB = (ai + 1) / seg * Math.PI, tm = (tA + tB) / 2;
          var c0 = [Math.cos(tA) * ar, Math.sin(tA) * ar], c1 = [Math.cos(tB) * ar, Math.sin(tB) * ar], n0 = [Math.cos(tA), Math.sin(tA)], n1 = [Math.cos(tB), Math.sin(tB)];
          var corners = function (cc, nn2, zz) { return [L(fr, cc[0] - nn2[0] * th2, cc[1] - nn2[1] * th2 - 2, zz), L(fr, cc[0] + nn2[0] * th2, cc[1] + nn2[1] * th2 - 2, zz)]; };
          ctr = L(fr, Math.cos(tm) * ar, Math.sin(tm) * ar - 2, 0);
          var A0 = corners(c0, n0, -th2), A1 = corners(c1, n1, -th2), B0 = corners(c0, n0, th2), B1 = corners(c1, n1, th2);
          tri(A0[1], A1[1], B1[1], ac); tri(A0[1], B1[1], B0[1], ac); tri(A0[0], A1[0], B1[0], ac); tri(A0[0], B1[0], B0[0], ac);
          tri(A0[0], A1[0], A1[1], ac); tri(A0[0], A1[1], A0[1], ac); tri(B0[0], B1[0], B1[1], ac); tri(B0[0], B1[1], B0[1], ac);
        }
        f.top = ar + 4;
      } else if (f.kind === 'pipes') {
        // music: organ pipes, short to tall, their mouths aglow
        var brass = hc(42, 55, 55);
        for (var pi2 = 0; pi2 < 9; pi2++) {
          var px2 = (pi2 - 4) * sz * 0.13, ph2 = sz * (0.5 + 0.9 * Math.sin((pi2 + 1) / 10 * Math.PI) + rr() * 0.2);
          prism(fr, sz * 0.05, -2, ph2, 8, brass, 0, 0, 0, px2, Math.abs(pi2 - 4) * sz * 0.04);
          prism(fr, sz * 0.052, ph2 * 0.18, ph2 * 0.24, 8, hsl3(hue, 90, 65), 0, 0.8, 0, px2, Math.abs(pi2 - 4) * sz * 0.04);
        }
        f.top = sz * 1.6;
      } else if (f.kind === 'stacks') {
        // story: piles of great books, each a spine of its own colour
        for (var pl = 0; pl < 3; pl++) {
          var bx = (pl - 1) * sz * 0.5, bz = (rr() - 0.5) * sz * 0.4, y = -1;
          for (var bk = 0; bk < 4 + Math.floor(rr() * 4); bk++) {
            var bh = sz * (0.08 + rr() * 0.06);
            box(fr, bx, y, bz, sz * (0.45 - rr() * 0.1), bh, sz * 0.32, rr() * 0.5, hc(rr() * 360, 45, 40 + rr() * 15));
            y += bh;
          }
        }
        f.top = sz * 0.9;
      } else if (f.kind === 'circuit') {
        // code: a dark board with lit lines and a few chips
        box(fr, 0, -1.5, 0, sz * 1.4, 2, sz * 1.4, 0, hc(200, 20, 18));
        for (var cl = 0; cl < 6; cl++) {
          var along = rr() < 0.5;
          box(fr, along ? 0 : (rr() - 0.5) * sz * 1.2, 0.4, along ? (rr() - 0.5) * sz * 1.2 : 0, along ? sz * 1.3 : sz * 0.05, 0.3, along ? sz * 0.05 : sz * 1.3, 0, hsl3(175, 90, 55), 1);
        }
        for (var cp = 0; cp < 4; cp++) box(fr, (rr() - 0.5) * sz, 0.5, (rr() - 0.5) * sz, sz * 0.25, sz * 0.12, sz * 0.25, 0, hc(220, 10, 22));
        f.top = sz * 0.3;
      } else if (f.kind === 'chess') {
        // games: great stone chess pieces
        var pieces = [[[0.3, 0], [0.3, 0.08], [0.16, 0.14], [0.11, 0.45], [0.18, 0.55], [0.14, 0.72], [0, 0.78]], [[0.32, 0], [0.32, 0.1], [0.2, 0.16], [0.2, 0.7], [0.26, 0.72], [0.26, 0.86], [0, 0.86]], [[0.32, 0], [0.32, 0.1], [0.17, 0.2], [0.13, 0.85], [0.22, 0.95], [0.08, 1.1], [0, 1.25]]];
        for (var cpi = 0; cpi < 3; cpi++) lathe(fr, (cpi - 1) * sz * 0.55, (rr() - 0.5) * sz * 0.4, pieces[cpi].map(function (q5) { return [q5[0] * sz, q5[1] * sz * 1.3 - 1]; }), 10, cpi % 2 ? hsl3(30, 15, 85) : hsl3(25, 20, 18));
        f.top = sz * 1.6;
      } else if (f.kind === 'track') {
        // sport: a running track, round, with a flag
        var segN = 24, tr0 = sz * 0.8, tr1 = sz * 0.95;
        for (var ti2 = 0; ti2 < segN; ti2++) {
          var u0 = ti2 / segN * 6.283, u1 = (ti2 + 1) / segN * 6.283, sx0 = 1.5;
          ctr = L(fr, 0, -5, 0);
          var A = L(fr, Math.cos(u0) * tr0 * sx0, 0.3, Math.sin(u0) * tr0), Bq = L(fr, Math.cos(u1) * tr0 * sx0, 0.3, Math.sin(u1) * tr0), Cq = L(fr, Math.cos(u1) * tr1 * sx0, 0.3, Math.sin(u1) * tr1), D = L(fr, Math.cos(u0) * tr1 * sx0, 0.3, Math.sin(u0) * tr1);
          tri(A, Bq, Cq, hc(8, 55, 45)); tri(A, Cq, D, hc(8, 55, 45));
        }
        prism(fr, 0.6, 0, sz * 0.8, 4, hsl3(0, 0, 85), 0, 0, 0, tr1 * 1.5, 0);
        ctr = L(fr, tr1 * 1.5, sz * 0.6, -5); tri(L(fr, tr1 * 1.5, sz * 0.8, 0), L(fr, tr1 * 1.5, sz * 0.55, 0), L(fr, tr1 * 1.5 + sz * 0.3, sz * 0.68, 0), hsl3(hue, 85, 55), 0.3);
        f.top = sz * 0.9;
      } else if (f.kind === 'stones') {
        // sad: a ring of standing stones, quiet, a little light in the middle
        for (var sti = 0; sti < 7; sti++) {
          var sa = sti / 7 * 6.283, sh3 = sz * (0.45 + rr() * 0.3);
          box(fr, Math.cos(sa) * sz * 0.6, -1, Math.sin(sa) * sz * 0.6, sz * 0.14, sh3, sz * 0.09, -sa, hc(220, 8, 45 + rr() * 10));
        }
        ball(fr, 0, sz * 0.15, 0, sz * 0.06, hsl3(210, 60, 75), 0.8);
        f.top = sz * 0.8;
      } else if (f.kind === 'town') {
        // (planets-steady) the oldest talk, merged: a town, a house for every few messages, some windows lit
        for (var hq = 0, nh = Math.min(16, 3 + Math.round(s.n / 2)); hq < nh; hq++) {
          var ha = rr() * 6.283, hd = Math.sqrt(rr()) * sz * 0.9, hw = sz * (0.1 + rr() * 0.08), hh2 = sz * (0.12 + rr() * 0.35);
          box(fr, Math.cos(ha) * hd, -1, Math.sin(ha) * hd, hw, hh2, hw * (0.8 + rr() * 0.5), rr() * 1.57, hc(hue + (rr() - 0.5) * 30, sat * 0.5, 45 + rr() * 15), rr() < 0.3 ? 0.4 : 0);
        }
        f.top = sz * 0.6;
      } else if (f.kind === 'mountain') f.top = 8;
      else if (f.kind === 'sea') f.top = 4;
      f.pos = vscale(f.d, PL_R + Math.max(plHeight(P, f.d), PL_SEA) + f.top);
    });
  }
  var PL_BALL = null, plProg = null, plSky = null, plFailed = false;
  var PL_SCATTER = [
    // light through the air between the eye and a point: what's scattered in, and how much gets through
    'const float HR = 25.0; const float HM = 8.0;',
    'const vec3 BR = vec3(0.00176, 0.00416, 0.00716); const float BM = 0.0031;',
    'vec2 rsi(vec3 ro, vec3 rd, float r){ float b = dot(ro, rd), c = dot(ro, ro) - r * r, d = b * b - c; if (d < 0.0) return vec2(1e9, -1e9); d = sqrt(d); return vec2(-b - d, -b + d); }',
    'void scatter(vec3 ro, vec3 rd, float t0, float t1, vec3 sun, float rp, float ra, out vec3 ins, out vec3 tr, const int N){',
    '  float seg = (t1 - t0) / float(N); vec3 sR = vec3(0.0), sM = vec3(0.0); float oR = 0.0, oM = 0.0;',
    '  for (int i = 0; i < 16; i++) { if (i >= N) break;',
    '    vec3 p = ro + rd * (t0 + seg * (float(i) + 0.5)); float h = max(length(p) - rp, 0.0);',
    '    float dR = exp(-h / HR) * seg, dM = exp(-h / HM) * seg; oR += dR; oM += dM;',
    '    vec2 tl = rsi(p, sun, ra); float sl = max(tl.y, 0.0) / 4.0; float lR = 0.0, lM = 0.0; bool lit = true;',
    '    for (int j = 0; j < 4; j++) { vec3 q = p + sun * sl * (float(j) + 0.5); float hq = length(q) - rp; if (hq < 0.0) { lit = false; break; } lR += exp(-hq / HR) * sl; lM += exp(-hq / HM) * sl; }',
    '    if (lit) { vec3 a = exp(-(BR * (oR + lR) + BM * 1.1 * (oM + lM))); sR += dR * a; sM += dM * a; } }',
    '  float mu = dot(rd, sun), g = 0.76;',
    '  float pR = 0.0597 * (1.0 + mu * mu), pM = 0.1194 * ((1.0 - g * g) * (1.0 + mu * mu)) / ((2.0 + g * g) * pow(1.0 + g * g - 2.0 * g * mu, 1.5));',
    '  ins = 22.0 * (sR * BR * pR + sM * BM * pM); tr = exp(-(BR * oR + BM * oM)); }'
  ].join('\n');
  var PL_VS = [
    'attribute vec3 aP, aN, aC; attribute float aE;',
    'uniform mat4 uVP; uniform vec3 uCam, uSun; uniform float uS, uRp, uRa, uAir; uniform vec3 uO;',
    'varying vec3 vW, vN, vC, vIns, vTr; varying float vE;',
    PL_SCATTER,
    'void main(){ vec3 w = uO + aP * uS; vW = w; vN = aN; vC = aC; vE = aE;',
    '  vec3 d = w - uCam; float L = length(d); vec3 rd = d / L; vec2 ta = rsi(uCam, rd, uRa); float t0 = max(ta.x, 0.0), t1 = min(ta.y, L);',
    '  if (uAir > 0.5 && t1 > t0) scatter(uCam, rd, t0, t1, uSun, uRp, uRa, vIns, vTr, 6); else { vIns = vec3(0.0); vTr = vec3(1.0); }',
    '  gl_Position = uVP * vec4(w, 1.0); }'
  ].join('\n');
  var PL_NOISE = [
    'float h3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }',
    'float n3(vec3 x){ vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);',
    '  return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),',
    '    mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }',
    'float fbm(vec3 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * n3(p); p = p * 2.02 + 1.7; a *= 0.5; } return s; }'
  ].join('\n');
  var PL_FS = [
    'precision highp float;',
    'varying vec3 vW, vN, vC, vIns, vTr; varying float vE;',
    'uniform vec3 uCam, uSun, uSunC, uAirT, uSeaC; uniform float uMode, uT, uCover, uCool, uStorm, uDis; uniform vec4 uHole, uEdge;',
    PL_NOISE,
    'void main(){',
    '  vec3 N = normalize(vN), up = normalize(vW), V = normalize(uCam - vW), col; float a = 1.0;',
    '  float day = smoothstep(-0.1, 0.25, dot(up, uSun)); vec3 skyA = mix(vec3(0.02, 0.025, 0.05), vec3(0.28, 0.42, 0.7), day);',
    '  if (uMode < 0.5) {',
    '    if (uHole.w > 0.0 && dot(up, uHole.xyz) > uHole.w) discard;',
    // new ground near you comes in as a dissolve, a few more of its pixels each frame, not all at once
    '    float rn = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453);',
    // (planets-steady) below -1: going, the pixels the one coming in doesn't take yet. and near ground's things thin
    // out toward its edge, so none appears or goes all at once as it moves along with you
    '    if (uDis < -0.5 ? rn < -uDis - 1.0 : (uDis < 0.999 && rn > uDis)) discard;',
    '    if (uEdge.w > 0.0 && rn > 1.0 - smoothstep(0.78, 0.97, acos(clamp(dot(up, uEdge.xyz), -1.0, 1.0)) * uEdge.w)) discard;',
    '    float dif = max(dot(N, uSun), 0.0), hemi = 0.7 + 0.3 * dot(N, up);',
    '    vec3 fill = mix(vec3(0.24, 0.26, 0.34), skyA * 0.55 + vec3(0.14, 0.14, 0.15), day) * hemi;',
    '    col = vC * (fill + uSunC * dif * 1.1 * smoothstep(-0.05, 0.12, dot(up, uSun))) + vC * vE * (1.6 - day * 1.1);',
    '  } else if (uMode < 1.5) {',
    '    vec3 q = vW * 0.06; vec3 n2 = normalize(up + 0.05 * vec3(n3(q + uT * 0.4) - 0.5, n3(q + 9.0 - uT * 0.35) - 0.5, n3(q + 21.0 + uT * 0.3) - 0.5));',
    '    float fr = pow(1.0 - max(dot(n2, V), 0.0), 5.0), dif = max(dot(n2, uSun), 0.0);',
    '    vec3 H = normalize(uSun + V); float sp = pow(max(dot(n2, H), 0.0), 160.0);',
    '    if (uCool > 0.5) { col = vec3(0.75, 0.84, 0.94) * (skyA * 0.4 + dif * 0.9) + uSunC * sp * 0.25; a = 1.0; }',
    '    else { col = uSeaC * (0.35 + dif * 1.3 * day) + vec3(0.025, 0.045, 0.085) * (1.0 - day) + skyA * fr * 0.7 + uSunC * sp * 1.8 * day; a = mix(0.8, 0.96, fr); }',
    '  } else if (uMode < 2.5) {',
    '    vec3 p = up * 3.0; float ca = uT * 0.004; p.xz = mat2(cos(ca), -sin(ca), sin(ca), cos(ca)) * p.xz;',
    '    float c = fbm(p + fbm(p * 1.7) * 0.6); float den = smoothstep(1.0 - uCover, 1.0 - uCover + 0.18, c + 0.18);',
    '    if (den < 0.02) discard;',
    '    float lit = smoothstep(-0.15, 0.35, dot(up, uSun));',
    '    col = mix(vec3(0.03, 0.035, 0.06), mix(vec3(1.0), vec3(0.55, 0.57, 0.62), uStorm) * uSunC * 1.05, lit); a = den * 0.92;',
    '  } else {',
    '    float dif = max(dot(N, uSun), 0.0); col = vC * (0.22 + dif * 1.0); }',
    '  col = col * vTr + vIns * (uMode > 2.5 ? 0.0 : 0.55) * uAirT;',
    '  col = 1.0 - exp(-col * 1.35);',
    '  gl_FragColor = vec4(col * a, a); }'
  ].join('\n');
  var PL_SKY_FS = [
    'precision highp float;',
    'uniform vec3 uCam, uR, uU, uF, uSun, uSunC, uAirT; uniform vec2 uTan, uOff, uRes; uniform float uRp, uRa, uAur, uT;',
    PL_SCATTER, PL_NOISE,
    'void main(){',
    '  vec2 p = gl_FragCoord.xy / uRes * 2.0 - 1.0 - uOff; vec3 rd = normalize(uF + uR * p.x * uTan.x + uU * p.y * uTan.y);',
    '  vec3 sp = vec3(0.0);',
    // the stars, a few bright, the rest faint
    '  vec3 q = rd * 260.0, id = floor(q); float s = h3(id); vec3 f = fract(q) - 0.5;',
    '  if (s > 0.985) sp += vec3(0.75, 0.82, 1.0) * (s - 0.985) * 60.0 * smoothstep(0.5, 0.0, length(f)) * (0.7 + 0.3 * sin(uT * 2.0 + s * 90.0));',
    '  float mu = dot(rd, uSun); sp += uSunC * (smoothstep(0.9993, 0.9996, mu) * 40.0 + pow(max(mu, 0.0), 300.0) * 2.0 + pow(max(mu, 0.0), 12.0) * 0.08);',
    '  vec2 tp = rsi(uCam, rd, uRp); bool hit = tp.x > 0.0 && tp.x < 1e8; if (hit) sp = vec3(0.0);',
    '  vec2 ta = rsi(uCam, rd, uRa); vec3 col = sp;',
    '  if (ta.y > 0.0) { float t0 = max(ta.x, 0.0), t1 = hit ? tp.x : ta.y; vec3 ins, tr; scatter(uCam, rd, t0, t1, uSun, uRp, uRa, ins, tr, 8); col = sp * tr + ins * 1.9 * uAirT;',
    // the aurora, near the poles at night, if it's a glad one
    '    if (uAur > 0.5) { vec2 tx = rsi(uCam, rd, uRp + 95.0); float ta2 = tx.x > 0.0 ? tx.x : tx.y; if (ta2 > 0.0 && ta2 < 1e8 && (!hit || ta2 < tp.x)) { vec3 w = normalize(uCam + rd * ta2); float pol = smoothstep(0.55, 0.8, abs(w.y)); float night = smoothstep(0.1, -0.2, dot(w, uSun));',
    '      float band = smoothstep(0.35, 0.0, abs(n3(w * 6.0 + vec3(0.0, uT * 0.08, 0.0)) - 0.5)); col += vec3(0.15, 1.0, 0.55) * band * pol * night * 0.5; } } }',
    '  col = 1.0 - exp(-col * 1.35);',
    '  gl_FragColor = vec4(col, 1.0); }'
  ].join('\n');
  function plReady() {
    if (!gl || plFailed) return false;
    if (!plProg) {
      plProg = glProgram(PL_VS, PL_FS); plSky = plProg && glProgram(BH_VS, PL_SKY_FS);
      if (!plProg || !plSky) { plFailed = true; return false; }
      ['aP', 'aN', 'aC', 'aE'].forEach(function (n) { plProg[n] = gl.getAttribLocation(plProg, n); });
    }
    return true;
  }
  // the camera: where you are and which way, round a planet whose middle is 0,0,0
  function plCamera(s) {
    // taking off: look a little below the way you're going, so earth falls away under you
    var pc = s.launch ? -(Math.acos(PL_R / (PL_R + Math.max(0, vlen(s.p) - PL_R))) * 0.85 + 0.12) : s.pitch;
    var up = vnorm(s.p), f = vnorm(vadd(vscale(s.h, Math.cos(pc)), up, Math.sin(pc)));
    var rgt = vnorm(vcross(f, Math.abs(vdot(f, up)) > 0.995 ? s.h : up)), u = vcross(rgt, f);
    var alt = vlen(s.p) - PL_R, near = clamp((vlen(s.p) - plGround(s.P, up)) * 0.35, 0.6, 300), far = vlen(s.p) + PL_R * 5;
    var fov = 1.05, ty = Math.tan(fov / 2) * (H / Math.sqrt(W * H)) * 1.15, tx = ty * W / H;
    var cxp = sfCXp(), cyp = sfCYp(), ox = (cxp - W / 2) / (W / 2), oy = (H / 2 - cyp) / (H / 2);
    // view, then projection (column-major), off centre where the panel covers part of the screen
    var V = [rgt.x, u.x, -f.x, 0, rgt.y, u.y, -f.y, 0, rgt.z, u.z, -f.z, 0, -vdot(rgt, s.p), -vdot(u, s.p), vdot(f, s.p), 1];
    var A = 1 / tx, B = 1 / ty, C = -(far + near) / (far - near), D = -2 * far * near / (far - near);
    var Pm = [A, 0, 0, 0, 0, B, 0, 0, -ox, -oy, C, -1, 0, 0, D, 0];
    var VP = new Float32Array(16);
    for (var i = 0; i < 4; i++) for (var j = 0; j < 4; j++) { var sum = 0; for (var k = 0; k < 4; k++) sum += Pm[k * 4 + j] * V[i * 4 + k]; VP[i * 4 + j] = sum; }
    return { VP: VP, f: f, r: rgt, u: u, tx: tx, ty: ty, ox: ox, oy: oy, cx: cxp, cy: cyp, alt: alt };
  }
  function sfCXp() { return open && W > 700 ? (W - 420) / 2 : W / 2; }
  function sfCYp() { return open && W <= 700 ? H * 0.17 : H / 2; }
  // a point on the screen, for what's drawn over the 3d (the creatures, names, what you tap)
  var PP = { x: 0, y: 0, d: 0, k: 0 };
  // ---------- the universe from the ground: the stars, worlds and black holes near this planet, each where it really
  // is and as big as it would look from here. its own star is the sun. by day only the bright ones show through ----------
  function skyNear(P) {
    var b = P.b, rel = {}, list = [];
    (P.rel || []).forEach(function (rl) { rel[rl.b.path] = 1; });
    bodies.forEach(function (o) {
      if (o === b || o === P.sunB || rel[o.path] || o.kind === 'rock' || o.kind === 'debris') return;
      var dx = o.x - b.x, dy = o.y - b.y, dz = o.z - b.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d < 1 || d > (o.hole ? 26000 : 9000)) return;
      var r = o.hole ? (o.Rh || 10) * 3 : o.kind === 'core' ? o.R * 2.5 : o.R;
      list.push({ o: o, dir: { x: dx / d, y: dy / d, z: dz / d }, ang: r / d, d: d });
    });
    list.sort(function (a, c) { return c.ang - a.ang; });
    return list.slice(0, 18);
  }
  function drawSkyNear(cam, s, P, Tm) {
    if (!P.b || P.sol) return;
    if (!P.near || Tm - (P.nearAt || -9) > 2) { P.near = skyNear(P); P.nearAt = Tm; }
    var up = vnorm(s.p), dayK = clamp(vdot(up, P.sun) * 3 + 0.3, 0, 1), named = 0;
    P.near.forEach(function (it) {
      var o = it.o;
      if (!plProj(cam, s, vadd(s.p, it.dir, 40000))) return;
      var x = PP.x, y = PP.y, r = clamp(it.ang * 40000 * PP.k, 1.2, 140);
      // daylight washes out the faint ones
      var a = (1 - dayK * (r > 6 ? 0.35 : 0.8)) * (1 - (P.cover || 0) * 0.5);
      if (a < 0.05) return;
      if (o.hole) {
        var hr = Math.max(4.5, r * 0.45), rh = o.ring && o.ring.hue != null ? o.ring.hue : 28;
        g.globalCompositeOperation = 'lighter'; g.globalAlpha = a * 0.7; g.drawImage(glowS(rh), x - hr * 4, y - hr * 4, hr * 8, hr * 8); g.globalCompositeOperation = 'source-over';
        g.globalAlpha = a; g.fillStyle = '#000'; g.beginPath(); g.arc(x, y, hr, 0, 6.283); g.fill();
        g.strokeStyle = 'hsla(' + rh + ',90%,70%,.85)'; g.lineWidth = Math.max(1, hr * 0.25); g.beginPath(); g.ellipse(x, y, hr * 2.1, hr * 0.6, 0.3, 0, 6.283); g.stroke();
      } else if (o.kind === 'core') {
        var sh = starHue(o), gr = Math.max(10, r * 4);
        g.globalCompositeOperation = 'lighter'; g.globalAlpha = a * (0.55 + 0.1 * Math.sin(Tm * 2 + it.d)); g.drawImage(glowS(sh), x - gr, y - gr, gr * 2, gr * 2);
        var cr = Math.max(2, r * 0.5); g.globalAlpha = a; g.drawImage(coreS(sh), x - cr, y - cr, cr * 2, cr * 2); g.globalCompositeOperation = 'source-over';
      } else {
        // a world: lit on the side toward its own star
        var ls = o.star || o.parent, lx = 0, ly = 0;
        if (ls && plProj(cam, s, vadd(s.p, vnorm(v3(ls.x - P.b.x, ls.y - P.b.y, ls.z - P.b.z)), 40000))) { var ll = Math.sqrt((PP.x - x) * (PP.x - x) + (PP.y - y) * (PP.y - y)) || 1; lx = (PP.x - x) / ll; ly = (PP.y - y) / ll; }
        var pr = Math.max(2.6, r), grd = g.createRadialGradient(x + lx * pr * 0.45, y + ly * pr * 0.45, pr * 0.05, x, y, pr);
        grd.addColorStop(0, 'hsl(' + (o.ph || 210) + ',55%,72%)'); grd.addColorStop(0.7, 'hsl(' + (o.ph || 210) + ',45%,38%)'); grd.addColorStop(1, 'hsl(' + (o.ph || 210) + ',40%,10%)');
        g.globalAlpha = a; g.fillStyle = grd; g.beginPath(); g.arc(x, y, pr, 0, 6.283); g.fill();
        if (o.ringed && pr > 3) { g.strokeStyle = 'hsla(' + (o.ph || 210) + ',35%,75%,.5)'; g.lineWidth = Math.max(1, pr * 0.2); g.beginPath(); g.ellipse(x, y, pr * 2, pr * 0.55, 0.3, 0, 6.283); g.stroke(); }
      }
      // the biggest few say what they are
      if (named < 6 && (r > 3 || o.hole || o.kind === 'core') && a > 0.3) {
        named++;
        g.globalAlpha = a * 0.8; g.font = '11px system-ui, sans-serif'; g.textAlign = 'center'; g.fillStyle = 'rgba(225,232,255,.85)';
        g.fillText(o.hole ? (o.spin ? 'spinning' : 'still') + ' black hole · /' + o.path.replace(/^@/, '') : o.chan ? chanLabel(o, o.chan) : '/' + o.path, x, y + Math.max(r, 6) + 14); g.textAlign = 'left';
      }
      g.globalAlpha = 1;
    });
  }
  function plProj(cam, s, p) {
    var d = vadd(p, s.p, -1), z = vdot(d, cam.f);
    if (z < (s.nz || 1)) return false;
    // behind the planet: not seen
    var L = vlen(d), rd = vscale(d, 1 / L), b = vdot(s.p, rd), c = vdot(s.p, s.p) - PL_R * PL_R * 0.985, disc = b * b - c;
    if (disc > 0 && -b - Math.sqrt(disc) > 0 && -b - Math.sqrt(disc) < L - 2) return false;
    PP.x = cam.cx + vdot(d, cam.r) / z / cam.tx * (W / 2); PP.y = cam.cy - vdot(d, cam.u) / z / cam.ty * (H / 2); PP.d = L; PP.k = (W / 2) / cam.tx / z;
    return PP.x > -200 && PP.x < W + 200 && PP.y > -200 && PP.y < H + 200;
  }
  var BIOME_WORDS = { ice: 'an ice world', alpine: 'mountains', jungle: 'jungle', ocean: 'islands', desert: 'desert', neon: 'a neon city', meadow: 'golden fields', circuit: 'circuit plateaus', moon: 'craters', canyon: 'canyons', plains: 'plains' };
  function plStart(b) {
    // (planets-steady) the kept land, if it isn't here yet: it comes in while you glide down
    landFetch(b);
    var P = plBuild(b);
    // arrive over the day side if it's lively, the night side if not, the line between them in sight
    var side = P.w.day ? 1 : -1, t3 = tangents(P.sun), d = vnorm(vadd(vscale(P.sun, side * 0.75), t3.e1, 0.66));
    // and over the continent that faced you as you came in
    var fc = P.chans[facingChan(b, ship.x, ship.y, ship.z)];
    if (fc) d = vnorm(vadd(vscale(d, 0.3), fc.d, 1));
    var h = vnorm(vadd(t3.e1, d, -vdot(t3.e1, d)));
    surf = { gl: true, P: P, b: b, w: P.w, t: 0, p: vscale(d, PL_R * 2.6), h: vscale(h, -1), pitch: -1.3, v: 0, flash: 0, drops: null, read: null, hits: [], over: null, stars: [] };
    plGlideIn(surf, b, d);
    var B = P.bio, kind = BIOME_WORDS[B.id] + (B.k > 0.3 && B.second !== B.id ? ' and ' + BIOME_WORDS[B.second] : '');
    say('round /' + (LIVE_ON ? b.path : b.chan.path) + ': ' + kind + ', ' + (LIVE_ON ? (P.chans.length > 1 ? P.chans.length + ' places to talk, a continent each' : 'one place to talk') : P.chans.length > 1 ? P.chans.length + ' channels, a continent each' : 'one channel') + '. '
      + (touchy ? 'boost to dive in, steer down to the land' : 'w to dive in, arrows to steer') + ', ' + PRESS() + ' what stands there to read it. the bright stars are worlds close in meaning: climb toward one to go there', 8000);
  }
  // coming in: the planet first as big as it was in space, from where you were, then down into orbit and round
  // to the side picked, so the two views meet instead of jumping
  function plGlideIn(s, b, d) {
    if (RM || !b || b.x == null) return;
    var dIn = vnorm(v3(ship.x - b.x, ship.y - b.y, ship.z - b.z));
    if (!isFinite(dIn.x)) return;
    // the same size on screen: space draws r·F/d (F ≈ 0.78·√(wh)), the planet view 0.75·√(wh) per unit of tangent
    var kd = dist(b, ship) / Math.max(1, b.R), D0 = PL_R * clamp(Math.sqrt(Math.pow(kd * 1.2, 2) + 1), 2.6, 16);
    // straight across the planet the halfway point is its middle: go round by a side instead
    var dEnd = vdot(dIn, d) < -0.9 ? vnorm(vadd(d, tangents(d).e1, 1.2)) : d;
    s.glide = { t: 0, dur: 2.6, from: D0, dIn: dIn, dEnd: dEnd, dLast: d, hEnd: s.h };
    s.p = vscale(dIn, D0); s.pitch = -1.5;
    var hh = vadd(s.h, dIn, -vdot(s.h, dIn)); s.h = vlen(hh) > 1e-3 ? vnorm(hh) : tangents(dIn).e1;
  }
  function plGlideStep(s, dt) {
    var G = s.glide; G.t += dt;
    var u = Math.min(1, G.t / G.dur), e = u * u * u * (u * (u * 6 - 15) + 10);
    var dd = vnorm(vadd(vscale(G.dIn, 1 - e), G.dEnd, e));
    if (G.dEnd !== G.dLast && e > 0.5) dd = vnorm(vadd(vscale(G.dEnd, 1 - (e - 0.5) * 2), G.dLast, (e - 0.5) * 2));
    if (!isFinite(dd.x)) dd = G.dLast;
    s.p = vscale(dd, G.from + (PL_R * 2.6 - G.from) * e);
    var hh = vadd(G.hEnd, dd, -vdot(G.hEnd, dd)); s.h = vlen(hh) > 1e-3 ? vnorm(hh) : tangents(dd).e1;
    s.pitch = -1.5 + 0.2 * e; s.v = 0;
    if (u >= 1) s.glide = null;
  }
  // where the planet view's camera would be in space: as far out as makes the planet the same size there
  function plSpaceOff(b, r) { return b.R * Math.sqrt(Math.max(0.05, (r / PL_R) * (r / PL_R) - 1)) / 0.96; }
  function plSpacePose(s, cam) {
    var L = ship.landed, b = L && L.b; if (!b || b.x == null) return;
    var dir = vnorm(s.p), so = plSpaceOff(b, vlen(s.p)), f = cam.f;
    ship.x = b.x + dir.x * so; ship.y = b.y + dir.y * so; ship.z = b.z + dir.z * so;
    ship.yaw = Math.atan2(f.x, f.z); ship.pitch = clamp(Math.asin(clamp(f.y, -1, 1)), -1.45, 1.45);
  }
  // instead of a bar: a line saying which way orbit (or space, from orbit) is and how to get there
  function drawOrbitHint(s, a) {
    if (s.glide || s.launch || noText || s.read) return;
    var frac = clamp((vlen(s.p) - PL_R) / (PL_R * (PL_OUT - 1)), 0, 1), up = s.pitch > 0.05 && s.v > 5;
    var to = frac < 0.62 ? 'orbit' : 'space', how = touchy ? 'steer up and boost' : 'hold ↑ and w';
    var txt = up ? 'climbing to ' + to + (to === 'orbit' ? ', ' + Math.round(frac / 0.62 * 100) + '% there' : '…') : (to === 'orbit' ? '↑ up to orbit: ' : '↑ out to space: ') + how;
    var y = (touchy ? 84 : 96), k = (0.5 + 0.12 * Math.sin(T * 2.2)) * a;
    g.font = '12px system-ui, sans-serif'; g.textAlign = 'center';
    g.fillStyle = 'rgba(0,0,0,' + (0.35 * a).toFixed(2) + ')'; var wd = g.measureText(txt).width + 22;
    if (g.roundRect) { g.beginPath(); g.roundRect(W / 2 - wd / 2, y - 15, wd, 22, 11); g.fill(); }
    g.fillStyle = 'rgba(235,240,255,' + Math.min(1, k + 0.3).toFixed(2) + ')'; g.fillText(txt, W / 2, y);
    g.textAlign = 'left';
  }
  function plEnd() {
    if (surf && surf.P && surf.P.buf && gl) gl.deleteBuffer(surf.P.buf);
    if (surf && surf.P) plGrowFree(surf.P);
    if (surf && gl) { patchFree(surf); if (surf.P && surf.P.lmGL) { glFree(surf.P.lmGL); surf.P.lmGL = undefined; } }
  }
  function plBall() {
    if (!PL_BALL) {
      var bi = icosphere(4), bd = [], idx = [];
      bi.v.forEach(function (v) { bd.push(v.x, v.y, v.z, v.x, v.y, v.z, 1, 1, 1, 0); });
      bi.f.forEach(function (f) { idx.push(f[0], f[1], f[2]); });
      PL_BALL = { buf: gl.createBuffer(), ibuf: gl.createBuffer(), n: idx.length };
      gl.bindBuffer(gl.ARRAY_BUFFER, PL_BALL.buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(bd), gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, PL_BALL.ibuf); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    }
  }
  function plGround(P, d) { var h = plHeight(P, d); return PL_R + Math.max(h + plDetail(P, d, h), PL_SEA); }
  // ---------- our planets, up close: not every detail, highlights. earth: countries as soft glowing outlines, a few
  // areas each, landmarks, the real day and night (lights in the dark side). nothing about where you or anyone is.
  // the others: a few named places each. tapping a place offers directories about it. nobody owns any of it ----------
  var EARTH = null, EARTH_X = null, EMASK = null, EMW = 2048, EMH = 1024;
  try { fetch('earth.json').then(function (r) { return r.json(); }).then(function (d) {
    var cs = d.c || d;
    EARTH = cs.map(function (c) {
      var bb = [999, 999, -999, -999];
      c.p.forEach(function (rg) { for (var i = 0; i < rg.length; i += 2) { bb[0] = Math.min(bb[0], rg[i]); bb[1] = Math.min(bb[1], rg[i + 1]); bb[2] = Math.max(bb[2], rg[i]); bb[3] = Math.max(bb[3], rg[i + 1]); } });
      return { n: c.n, c: c.c, p: c.p, bb: bb };
    });
    if (d.c) EARTH_X = d;
  }).catch(function () {}); } catch (e) {}
  // the real heights: the highest point in each half degree, 30 m a step (elev.png, from open elevation data)
  var ELEV = null, ELW = 720, ELH = 360;
  try {
    var elImg = new Image();
    elImg.onload = function () {
      try {
        var cv = document.createElement('canvas'); cv.width = ELW; cv.height = ELH;
        var cx = cv.getContext('2d'); cx.drawImage(elImg, 0, 0);
        var px = cx.getImageData(0, 0, ELW, ELH).data, out = new Uint8Array(ELW * ELH);
        for (var i = 0; i < out.length; i++) out[i] = px[i * 4];
        ELEV = out;
      } catch (e) {}
    };
    elImg.src = 'elev.png';
  } catch (e) {}
  // km above the sea there, smoothed between cells
  function elevKm(la, lo) {
    var fx = (lo + 180) / 360 * ELW - 0.5, fy = (90 - la) / 180 * ELH - 0.5, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
    var get = function (x, y) { x = ((x % ELW) + ELW) % ELW; y = clamp(y, 0, ELH - 1); return ELEV[y * ELW + x]; };
    var v = (get(x0, y0) * (1 - tx) + get(x0 + 1, y0) * tx) * (1 - ty) + (get(x0, y0 + 1) * (1 - tx) + get(x0 + 1, y0 + 1) * tx) * ty;
    return v * 0.03;
  }
  // the whole earth as a map, once: land, lakes, deserts in one; mountains, plateaus, tundra (softened) in another
  function earthMask() {
    try {
      var X = function (lo) { return (lo + 180) / 360 * EMW; }, Y = function (la) { return (90 - la) / 180 * EMH; };
      var mk = function () { var cv = document.createElement('canvas'); cv.width = EMW; cv.height = EMH; var c = cv.getContext('2d'); c.fillStyle = '#000'; c.fillRect(0, 0, EMW, EMH); c.globalCompositeOperation = 'lighter'; return c; };
      var fill = function (c, rings, style) { c.fillStyle = style; c.beginPath(); rings.forEach(function (rg) { for (var i = 0; i < rg.length; i += 2) { if (i) c.lineTo(X(rg[i]), Y(rg[i + 1])); else c.moveTo(X(rg[i]), Y(rg[i + 1])); } c.closePath(); }); c.fill(); };
      // everything drawn sharp first, then each layer softened once (blurring shape by shape took many seconds)
      var soft = function (c, px) { var o = document.createElement('canvas'); o.width = EMW; o.height = EMH; var oc = o.getContext('2d'); if ('filter' in oc) oc.filter = 'blur(' + px + 'px)'; oc.drawImage(c.canvas, 0, 0); return oc.getImageData(0, 0, EMW, EMH).data; };
      // land and lakes, sharp; deserts, soft
      var a = mk(); EARTH.forEach(function (cc) { fill(a, cc.p, 'rgb(255,0,0)'); }); a.fillStyle = 'rgb(255,0,0)'; a.fillRect(0, Y(-79), EMW, EMH);
      EARTH_X.l.forEach(function (lk) { fill(a, lk[1], 'rgb(0,255,0)'); });
      var d = mk(); EARTH_X.g.forEach(function (gg) { if (gg[1] === 'd') fill(d, gg[3], 'rgb(0,0,255)'); });
      var A = a.getImageData(0, 0, EMW, EMH).data, Ds = soft(d, 3);
      for (var i = 2; i < A.length; i += 4) A[i] = Ds[i];
      // mountains, plateaus, tundra: soft
      var b = mk(); EARTH_X.g.forEach(function (gg) { var k = gg[1]; if (k === 'm') fill(b, gg[3], 'rgb(255,0,0)'); else if (k === 'p' || k === 'f') fill(b, gg[3], 'rgb(0,160,0)'); else if (k === 't') fill(b, gg[3], 'rgb(0,0,255)'); else if (k === 'w') fill(b, gg[3], 'rgb(0,0,90)'); });
      var B2 = soft(b, 5);
      // city lights: a dot per town, softened once
      var l = mk(); EARTH_X.t.forEach(function (tw) { var r = [7, 5, 3.6, 2.4, 1.6][tw[3]]; l.fillStyle = 'rgb(' + [255, 220, 180, 140, 110][tw[3]] + ',0,0)'; l.beginPath(); l.arc(X(tw[2]), Y(tw[1]), r, 0, 6.283); l.fill(); });
      var C2 = soft(l, 6), LI = new Uint8Array(EMW * EMH);
      for (var q = 0; q < LI.length; q++) LI[q] = C2[q * 4];
      EMASK = { a: A, b: B2, l: LI };
    } catch (e) { EMASK = null; }
  }
  // what's at a spot: land, lake, desert, mountain, plateau, tundra (0 to 1 each), smoothly between pixels
  var EM = { land: 0, lake: 0, desert: 0, mtn: 0, plat: 0, tundra: 0, lights: 0 };
  function earthAt(la, lo) {
    if (!EMASK) { var c0 = countryAt(la, lo); EM.land = c0 ? 1 : 0; EM.lake = EM.desert = EM.mtn = EM.plat = EM.tundra = EM.lights = 0; return EM; }
    var fx = (lo + 180) / 360 * EMW - 0.5, fy = (90 - la) / 180 * EMH - 0.5, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
    var s = [0, 0, 0, 0, 0, 0, 0];
    for (var j = 0; j < 2; j++) for (var i = 0; i < 2; i++) {
      var w = (i ? tx : 1 - tx) * (j ? ty : 1 - ty), x = ((x0 + i) % EMW + EMW) % EMW, y = clamp(y0 + j, 0, EMH - 1), o = (y * EMW + x) * 4;
      s[0] += EMASK.a[o] * w; s[1] += EMASK.a[o + 1] * w; s[2] += EMASK.a[o + 2] * w; s[3] += EMASK.b[o] * w; s[4] += EMASK.b[o + 1] * w; s[5] += EMASK.b[o + 2] * w; s[6] += EMASK.l[o >> 2] * w;
    }
    EM.land = s[0] / 255; EM.lake = s[1] / 255; EM.desert = s[2] / 255; EM.mtn = s[3] / 255; EM.plat = s[4] / 160; EM.tundra = s[5] / 255; EM.lights = s[6] / 255;
    return EM;
  }
  function ll2v(la, lo) { la *= Math.PI / 180; lo *= Math.PI / 180; return vnorm(v3(Math.cos(la) * Math.cos(lo), Math.sin(la), -Math.cos(la) * Math.sin(lo))); }
  function v2ll(d) { return [Math.asin(clamp(d.y, -1, 1)) * 180 / Math.PI, Math.atan2(-d.z, d.x) * 180 / Math.PI]; }
  function inRing(rg, lo, la) {
    var inside = false;
    for (var i = 0, j = rg.length - 2; i < rg.length; j = i, i += 2) {
      var xi = rg[i], yi = rg[i + 1], xj = rg[j], yj = rg[j + 1];
      if ((yi > la) !== (yj > la) && lo < (xj - xi) * (la - yi) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }
  function countryAt(la, lo) {
    if (!EARTH) return null;
    for (var i = 0; i < EARTH.length; i++) {
      var c = EARTH[i], bb = c.bb;
      if (lo < bb[0] || lo > bb[2] || la < bb[1] || la > bb[3]) continue;
      for (var k = 0; k < c.p.length; k++) if (inRing(c.p[k], lo, la)) return c;
    }
    return null;
  }
  // a few areas per country and landmarks, named. links: directories about them, if any
  var EARTH_AREAS = [
    ['Tokyo', 35.7, 139.7], ['Kyoto', 35.0, 135.8], ['Crete', 35.2, 24.9], ['Athens', 37.98, 23.73], ['Rome', 41.9, 12.5], ['Paris', 48.86, 2.35], ['London', 51.5, -0.13],
    ['Berlin', 52.52, 13.4], ['Barcelona', 41.39, 2.17], ['Lisbon', 38.72, -9.14], ['Reykjavik', 64.15, -21.94], ['Istanbul', 41.01, 28.98], ['Cairo', 30.04, 31.24],
    ['Marrakesh', 31.63, -8.0], ['Lagos', 6.52, 3.38], ['Nairobi', -1.29, 36.82], ['Cape Town', -33.92, 18.42], ['Dubai', 25.2, 55.27], ['Mumbai', 19.08, 72.88],
    ['Delhi', 28.61, 77.21], ['Kathmandu', 27.72, 85.32], ['Bangkok', 13.76, 100.5], ['Bali', -8.34, 115.09], ['Singapore', 1.35, 103.82], ['Hong Kong', 22.32, 114.17],
    ['Shanghai', 31.23, 121.47], ['Beijing', 39.9, 116.4], ['Seoul', 37.57, 126.98], ['Sydney', -33.87, 151.21], ['Melbourne', -37.81, 144.96], ['Auckland', -36.85, 174.76],
    ['Patagonia', -46.5, -70.5], ['Buenos Aires', -34.6, -58.38], ['Rio de Janeiro', -22.91, -43.17], ['the Amazon', -4.5, -62.0], ['Lima', -12.05, -77.04], ['Cusco', -13.53, -71.97],
    ['Mexico City', 19.43, -99.13], ['Havana', 23.11, -82.37], ['New York', 40.71, -74.0], ['Chicago', 41.88, -87.63], ['San Francisco', 37.77, -122.42], ['Los Angeles', 34.05, -118.24],
    ['Vancouver', 49.28, -123.12], ['Toronto', 43.65, -79.38], ['Alaska', 64.0, -150.0], ['Siberia', 62.0, 100.0], ['Moscow', 55.76, 37.62], ['Saint Petersburg', 59.93, 30.34],
    ['Stockholm', 59.33, 18.07], ['Lapland', 67.5, 25.0], ['the Highlands', 57.1, -4.7], ['the Sahara', 23.4, 12.0], ['the Serengeti', -2.33, 34.83], ['Tasmania', -42.0, 146.6],
    ['Hawaii', 19.9, -155.6], ['the Galápagos', -0.95, -90.97], ['Madagascar', -19.0, 46.7], ['Mongolia', 46.9, 103.8], ['Tibet', 31.0, 88.0]
  ];
  // more of them: [name, lat, lon, icon, model]
  var EARTH_MARKS2 = [
    ['Mount Kenya', -0.15, 37.31, '⛰', 'peak'], ['Elbrus', 43.35, 42.44, '⛰', 'peak'], ['Aoraki / Mount Cook', -43.59, 170.14, '⛰', 'peak'], ['Mount Ararat', 39.70, 44.30, '⛰', 'peak'],
    ['Mount Olympus', 40.09, 22.36, '⛰', 'peakb'], ['Mount Kinabalu', 6.08, 116.56, '⛰', 'peakb'], ['Mount Rainier', 46.85, -121.76, '🌋', 'peak'], ['Popocatépetl', 19.02, -98.62, '🌋', 'volcano'],
    ['Cotopaxi', -0.68, -78.44, '🌋', 'volcano'], ['Mount Erebus', -77.53, 167.15, '🌋', 'volcano'], ['Mauna Kea', 19.82, -155.47, '⛰', 'peakb'], ['Half Dome', 37.746, -119.533, '⛰', 'mesa'],
    ['El Capitan', 37.734, -119.638, '⛰', 'cliff'], ['Monument Valley', 36.998, -110.098, '🏜', 'mesa'], ['Arches', 38.73, -109.59, '🪨', 'arch'], ['Bryce Canyon', 37.59, -112.19, '🏜', 'canyon'],
    ['Sigiriya', 7.957, 80.760, '🪨', 'mesa'], ['Meteora', 39.72, 21.63, '🏛', 'mesa'], ['Cappadocia', 38.64, 34.83, '🪨', 'hills'], ['Wadi Rum', 29.57, 35.42, '🏜', 'mesa'],
    ['the Eiger', 46.58, 8.01, '⛰', 'peak'], ['Kata Tjuta', -25.30, 130.73, '🪨', 'rock'], ['the Twelve Apostles', -38.66, 143.10, '🌊', 'columns'], ['Milford Sound', -44.64, 167.90, '🌊', 'cliff'],
    ['Sugarloaf Mountain', -22.9486, -43.1566, '⛰', 'peakb'], ['Fitz Roy', -49.27, -73.04, '⛰', 'peak'], ['Lençóis Maranhenses', -2.5, -43.1, '🏜', 'dunes'], ['Kaieteur Falls', 5.175, -59.48, '💧', 'falls'],
    ['the Dolomites', 46.41, 11.84, '⛰', 'peak'], ['Preikestolen', 58.9864, 6.1904, '🌊', 'cliff'], ['the white cliffs of Dover', 51.13, 1.36, '🌊', 'whitecliff'], ['Ben Nevis', 56.7969, -5.0036, '⛰', 'hill'],
    ['the Rock of Gibraltar', 36.1408, -5.3536, '⛰', 'hill'], ['Santorini', 36.4, 25.43, '🌋', 'volcano'], ['the Verdon Gorge', 43.75, 6.33, '🏜', 'canyon'], ['Sognefjord', 61.1, 7.0, '🌊', 'cliff'],
    ['Annapurna', 28.596, 83.82, '⛰', 'peak'], ['the Chocolate Hills', 9.83, 124.16, '⛰', 'hills'], ['Mount Bromo', -7.942, 112.953, '🌋', 'volcano'], ['Mayon', 13.257, 123.685, '🌋', 'volcano'],
    ['the rice terraces of Banaue', 16.92, 121.06, '🏛', 'machu'], ['Kawah Ijen', -8.058, 114.242, '🌋', 'volcano'], ['Hallasan', 33.36, 126.53, '🌋', 'volcano'], ['the Empty Quarter', 20.0, 50.0, '🏜', 'dunes'],
    ['Mount Taranaki', -39.296, 174.064, '🌋', 'peak'], ['Rotorua', -38.14, 176.25, '♨', 'geyser'], ['Erg Chebbi', 31.15, -3.98, '🏜', 'dunes'], ['Sossusvlei', -24.73, 15.29, '🏜', 'dunes'],
    ['the Fish River Canyon', -27.6, 17.6, '🏜', 'canyon'], ['Nyiragongo', -1.52, 29.25, '🌋', 'volcano'], ['the Avenue of the Baobabs', -20.25, 44.42, '🌳', 'baobab'], ['Devils Tower', 44.5902, -104.7146, '🪨', 'mesa'],
    ['Crater Lake', 42.9446, -122.109, '💧', 'lake'], ['the Pinnacles', -30.6, 115.16, '🪨', 'columns'], ['Lake Bled', 46.3636, 14.0938, '🏰', 'castle'],
    ['Notre-Dame', 48.853, 2.3499, '⛪', 'spires'], ['the Louvre', 48.861, 2.336, '🏛', 'glasspyr'], ['the Arc de Triomphe', 48.8738, 2.295, '🏛', 'arch'], ['St Peter\'s', 41.902, 12.4539, '⛪', 'basilica'],
    ['the Pantheon', 41.8986, 12.4769, '🏛', 'basilica'], ['St Basil\'s', 55.7525, 37.6231, '⛪', 'onion'], ['Westminster Abbey', 51.4993, -0.1273, '⛪', 'spires'], ['Buckingham Palace', 51.5014, -0.1419, '🏰', 'palace'],
    ['Edinburgh Castle', 55.9486, -3.1999, '🏰', 'castle'], ['Windsor Castle', 51.4839, -0.6044, '🏰', 'castle'], ['Versailles', 48.8049, 2.1204, '🏰', 'palace'], ['Schönbrunn', 48.1845, 16.3122, '🏰', 'palace'],
    ['the Atomium', 50.8949, 4.3415, '⚛', 'atom'], ['Cologne Cathedral', 50.9413, 6.9583, '⛪', 'spires'], ['the Charles Bridge', 50.0865, 14.4114, '🌉', 'stonebridge'], ['the Rialto', 45.438, 12.3359, '🌉', 'stonebridge'],
    ['St Mark\'s', 45.4345, 12.3397, '⛪', 'basilica'], ['the Duomo of Florence', 43.7731, 11.256, '⛪', 'basilica'], ['Milan Cathedral', 45.4642, 9.1916, '⛪', 'spires'], ['Pompeii', 40.7462, 14.4989, '🏛', 'temple'],
    ['Delphi', 38.4824, 22.501, '🏛', 'temple'], ['Knossos', 35.298, 25.163, '🏛', 'temple'], ['Ephesus', 37.9411, 27.3419, '🏛', 'temple'], ['the Blue Mosque', 41.0054, 28.9768, '🕌', 'mosque'],
    ['the Sheikh Zayed Mosque', 24.4128, 54.4749, '🕌', 'mosque'], ['the Dome of the Rock', 31.7781, 35.2354, '🕌', 'octdome'], ['the Burj Al Arab', 25.1412, 55.1852, '🏙', 'sail'], ['the Shah Mosque', 32.6546, 51.6777, '🕌', 'mosque'],
    ['the Lotus Temple', 28.5535, 77.2588, '🛕', 'opera'], ['India Gate', 28.6129, 77.2295, '🏛', 'arch'], ['the Gateway of India', 18.922, 72.8347, '🏛', 'arch'], ['Hawa Mahal', 26.9239, 75.8267, '🏰', 'palace'],
    ['Mysore Palace', 12.3052, 76.6552, '🏰', 'palace'], ['the Meenakshi temple', 9.9195, 78.1193, '🛕', 'steps'], ['the Shwedagon Pagoda', 16.7984, 96.1495, '🛕', 'stupa'], ['Wat Arun', 13.7437, 100.4888, '🛕', 'angkor'],
    ['the Grand Palace', 13.75, 100.4913, '🏯', 'pagoda'], ['Boudhanath', 27.7215, 85.362, '🛕', 'stupa'], ['the Tiger\'s Nest', 27.4916, 89.3632, '🏯', 'castle'], ['the Leshan Buddha', 29.5446, 103.7735, '🗿', 'heads'],
    ['the Temple of Heaven', 39.8822, 116.4066, '🏯', 'pagoda'], ['the Oriental Pearl Tower', 31.2397, 121.4998, '🗼', 'needle'], ['the Shanghai Tower', 31.2335, 121.5056, '🏙', 'skyscraper'], ['Taipei 101', 25.0339, 121.5645, '🏙', 'skyscraper'],
    ['Tokyo Tower', 35.6586, 139.7454, '🗼', 'eiffel'], ['the Tokyo Skytree', 35.7101, 139.8107, '🗼', 'needle'], ['the Great Buddha of Kamakura', 35.3167, 139.5357, '🗿', 'heads'], ['the floating torii of Itsukushima', 34.296, 132.3198, '⛩', 'torii'],
    ['Gyeongbokgung', 37.5796, 126.977, '🏯', 'pagoda'], ['the Lotte World Tower', 37.5126, 127.1025, '🏙', 'skyscraper'], ['Prambanan', -7.752, 110.4915, '🛕', 'angkor'], ['the Sydney Harbour Bridge', -33.8523, 151.2108, '🌉', 'bridge'],
    ['the White House', 38.8977, -77.0365, '🏛', 'palace'], ['the Capitol', 38.8899, -77.0091, '🏛', 'basilica'], ['the Washington Monument', 38.8895, -77.0353, '🗼', 'obelisk'], ['the Lincoln Memorial', 38.8893, -77.0502, '🏛', 'temple'],
    ['the Empire State Building', 40.7484, -73.9857, '🏙', 'skyscraper'], ['One World Trade Center', 40.7127, -74.0134, '🏙', 'skyscraper'], ['the Brooklyn Bridge', 40.7061, -73.9969, '🌉', 'bridge'], ['the Gateway Arch', 38.6247, -90.1848, '🏛', 'gatearch'],
    ['Alcatraz', 37.8267, -122.423, '🏰', 'castle'], ['the Alamo', 29.4259, -98.4861, '🏛', 'palace'], ['Mesa Verde', 37.1838, -108.4887, '🏜', 'mesa'], ['the Hoover Dam', 36.0161, -114.7377, '💧', 'dam'],
    ['Palenque', 17.4838, -92.0463, '🔺', 'steps'], ['Uxmal', 20.3594, -89.7713, '🔺', 'steps'], ['Tulum', 20.2148, -87.4291, '🏛', 'temple'], ['the Nazca lines', -14.739, -75.13, '👁', 'rings'],
    ['the cathedral of Brasília', -15.7983, -47.8756, '⛪', 'spires'], ['the Sphinx', 29.9753, 31.1376, '🗿', 'sphinx'], ['Karnak', 25.7188, 32.6573, '🏛', 'temple'], ['Timbuktu', 16.7735, -3.0074, '🕌', 'mosque'],
    ['Great Zimbabwe', -20.2674, 30.9338, '🧱', 'wall'], ['the Hassan II Mosque', 33.6085, -7.6327, '🕌', 'mosque'], ['Aït Benhaddou', 31.047, -7.1319, '🏰', 'castle'], ['the pyramids of Meroë', 16.938, 33.749, '🔺', 'pyramids'],
    ['the Three Gorges Dam', 30.823, 111.003, '💧', 'dam'], ['the Itaipu Dam', -25.408, -54.589, '💧', 'dam'], ['the Kremlin', 55.752, 37.617, '🏰', 'castle'], ['the Little Mermaid\'s harbour', 55.6929, 12.5993, '⛵', 'lighthouse']
  ];
  var EARTH_MARKS = [
    ['Everest', 27.99, 86.93, '⛰'], ['Kilimanjaro', -3.07, 37.35, '⛰'], ['Mont Blanc', 45.83, 6.86, '⛰'], ['Denali', 63.07, -151.0, '⛰'], ['Aconcagua', -32.65, -70.01, '⛰'],
    ['Mount Fuji', 35.36, 138.73, '🗻'], ['the Nile', 24.0, 32.9, '〰'], ['the Amazon river', -3.4, -60.0, '〰'], ['the Great Wall', 40.43, 116.57, '🧱'], ['the pyramids of Giza', 29.98, 31.13, '🔺'],
    ['Machu Picchu', -13.16, -72.55, '🏛'], ['Petra', 30.33, 35.44, '🏛'], ['the Taj Mahal', 27.17, 78.04, '🕌'], ['the Great Barrier Reef', -18.29, 147.7, '🪸'], ['the Grand Canyon', 36.1, -112.1, '🏜'],
    ['Victoria Falls', -17.92, 25.86, '💧'], ['Uluru', -25.34, 131.04, '🪨'], ['Angkor Wat', 13.41, 103.87, '🏛'], ['the Acropolis', 37.97, 23.73, '🏛'], ['Niagara Falls', 43.08, -79.07, '💧'],
    ['Iguazu Falls', -25.69, -54.44, '💧'], ['Lake Baikal', 53.5, 108.0, '💧'], ['the Mariana Trench', 11.35, 142.2, '🌊'], ['Easter Island', -27.1, -109.35, '🗿'], ['Stonehenge', 51.18, -1.83, '🪨'],
    // wonders and monuments
    ['the Eiffel Tower', 48.858, 2.294, '🗼'], ['the Colosseum', 41.89, 12.492, '🏛'], ['the Statue of Liberty', 40.689, -74.044, '🗽'], ['Christ the Redeemer', -22.952, -43.21, '🗿'],
    ['Chichén Itzá', 20.684, -88.568, '🔺'], ['the Sydney Opera House', -33.857, 151.215, '🎭'], ['Big Ben', 51.5007, -0.1246, '🕰'], ['the Sagrada Família', 41.4036, 2.1744, '⛪'],
    ['the Burj Khalifa, the tallest building', 25.197, 55.274, '🏙'], ['the Golden Gate Bridge', 37.8199, -122.4783, '🌉'], ['Tower Bridge', 51.5055, -0.0754, '🌉'], ['the Forbidden City', 39.916, 116.397, '🏯'],
    ['Red Square', 55.754, 37.62, '🏰'], ['Neuschwanstein', 47.5576, 10.7498, '🏰'], ['the Leaning Tower of Pisa', 43.723, 10.3966, '🗼'], ['Mont-Saint-Michel', 48.636, -1.511, '🏰'],
    ['Borobudur', -7.608, 110.204, '🛕'], ['Hagia Sophia', 41.0086, 28.98, '🕌'], ['the Alhambra', 37.176, -3.588, '🏰'], ['the Terracotta Army', 34.385, 109.273, '🗿'],
    ['Mount Rushmore', 43.879, -103.459, '🗿'], ['the Brandenburg Gate', 52.5163, 13.3777, '🏛'], ['Abu Simbel', 22.336, 31.626, '🏛'], ['the Great Mosque of Djenné', 13.905, -4.555, '🕌'],
    ['Lalibela\'s rock churches', 12.032, 39.041, '⛪'], ['the Golden Temple', 31.62, 74.8765, '🛕'], ['the Potala Palace', 29.6578, 91.1169, '🏯'], ['Himeji Castle', 34.8394, 134.6939, '🏯'],
    ['Fushimi Inari\'s gates', 34.9671, 135.7727, '⛩'], ['the CN Tower', 43.6426, -79.3871, '🗼'], ['the Space Needle', 47.6205, -122.3493, '🗼'], ['the Hollywood sign', 34.1341, -118.3215, '🎬'],
    ['Tikal', 17.222, -89.623, '🔺'], ['Teotihuacan', 19.692, -98.844, '🔺'], ['Persepolis', 29.935, 52.891, '🏛'], ['Bagan\'s temples', 21.172, 94.86, '🛕'],
    ['the Petronas Towers', 3.1579, 101.7116, '🏙'], ['Marina Bay Sands', 1.2834, 103.8607, '🏙'],
    // nature
    ['Angel Falls, the highest waterfall', 5.967, -62.535, '💧'], ['Yellowstone\'s Old Faithful', 44.4605, -110.8281, '♨'], ['the Eye of the Sahara', 21.124, -11.402, '👁'], ['the Dead Sea, the lowest land', 31.5, 35.5, '🌊'],
    ['Salar de Uyuni, a mirror of salt', -20.13, -67.49, '🪞'], ['Lake Titicaca', -15.9, -69.3, '🌊'], ['Ha Long Bay', 20.91, 107.18, '⛰'], ['the Plitvice Lakes', 44.865, 15.582, '💧'],
    ['the Matterhorn', 45.976, 7.658, '⛰'], ['K2', 35.88, 76.51, '⛰'], ['Kīlauea', 19.41, -155.29, '🌋'], ['Vesuvius', 40.821, 14.426, '🌋'], ['Etna', 37.75, 14.99, '🌋'],
    ['Krakatoa', -6.102, 105.423, '🌋'], ['Mount St. Helens', 46.19, -122.19, '🌋'], ['Eyjafjallajökull', 63.63, -19.62, '🌋'], ['the Galápagos', -0.95, -90.97, '🐢'],
    ['the Serengeti', -2.33, 34.83, '🦓'], ['the Okavango Delta', -19.3, 22.9, '🐘'], ['the Sundarbans, home of tigers', 21.95, 89.18, '🐅'], ['the Giant\'s Causeway', 55.241, -6.512, '⬡'],
    ['the Cliffs of Moher', 52.97, -9.43, '🌊'], ['Geirangerfjord', 62.1, 7.09, '🌊'], ['the Perito Moreno glacier', -50.47, -73.03, '🧊'], ['Vatnajökull', 64.4, -16.8, '🧊'],
    ['Torres del Paine', -51.0, -73.0, '⛰'], ['Zhangjiajie\'s pillars', 29.32, 110.43, '⛰'], ['Antelope Canyon', 36.86, -111.37, '🏜'], ['Death Valley, the hottest place', 36.5, -117.0, '🏜'],
    ['General Sherman, the biggest tree', 36.5816, -118.7511, '🌲'], ['Son Doong, the biggest cave', 17.457, 106.287, '🕳'], ['Mammoth Cave, the longest', 37.187, -86.1, '🕳'], ['the Great Blue Hole', 17.316, -87.535, '🔵'],
    ['the northern lights at Tromsø', 69.65, 18.96, '🌌'], ['Pamukkale', 37.92, 29.12, '♨'], ['Table Mountain', -33.963, 18.403, '⛰'], ['Bora Bora', -16.5, -151.74, '🏝'],
    ['Mount Roraima', 5.143, -60.762, '⛰'], ['the Danakil Depression', 14.24, 40.3, '♨'], ['Socotra\'s dragon trees', 12.46, 53.82, '🌳'],
    // space and science
    ['Kennedy Space Center: Apollo left from here', 28.573, -80.649, '🚀'], ['Baikonur: Gagarin left from here', 45.965, 63.305, '🚀'], ['the Guiana Space Centre', 5.236, -52.775, '🚀'], ['Vandenberg', 34.742, -120.572, '🚀'],
    ['Tanegashima', 30.4, 130.97, '🚀'], ['Jiuquan', 40.96, 100.29, '🚀'], ['Wenchang', 19.61, 110.95, '🚀'], ['Sriharikota', 13.72, 80.23, '🚀'], ['Starbase', 25.997, -97.155, '🚀'],
    ['Mission Control, Houston', 29.559, -95.09, '🎧'], ['CERN, where the web began', 46.234, 6.055, '⚛'], ['Fermilab', 41.832, -88.257, '⚛'], ['ITER, a star in a box', 43.708, 5.778, '⚛'],
    ['ALMA', -23.03, -67.75, '📡'], ['the Very Large Telescope', -24.627, -70.404, '🔭'], ['Mauna Kea\'s telescopes', 19.82, -155.47, '🔭'], ['Arecibo, where it stood', 18.344, -66.753, '📡'],
    ['FAST, the biggest dish', 25.653, 106.857, '📡'], ['the Very Large Array', 34.079, -107.618, '📡'], ['Jodrell Bank', 53.236, -2.307, '📡'], ['Greenwich: longitude zero', 51.4769, -0.0005, '🔭'],
    ['LIGO Hanford: it heard two black holes merge', 46.455, -119.408, '〰'], ['LIGO Livingston', 30.563, -90.774, '〰'], ['the Square Kilometre Array', -26.7, 116.6, '📡'], ['Super-Kamiokande', 36.426, 137.31, '⚛'],
    ['IceCube, at the South Pole', -89.99, -63.45, '🧊'], ['Meteor Crater', 35.027, -111.022, '☄'], ['Chicxulub: the dinosaurs\' asteroid', 21.4, -89.5, '☄'], ['Tunguska', 60.886, 101.894, '☄'],
    ['Point Nemo, where spacecraft are laid to rest', -48.877, -123.393, '🛰'], ['Bletchley Park', 51.998, -0.741, '🔐']
  ];
  var OTHER_PLACES = {
    Mercury: [['the Caloris Basin', 30.5, -170.2], ['Rachmaninoff crater', 27.6, 57.6]],
    Venus: [['Maxwell Montes', 65.2, 3.3], ['Aphrodite Terra', -5, 105]],
    Mars: [['Olympus Mons', 18.65, -133.8], ['Valles Marineris', -14, -59], ['Hellas Planitia', -42.4, 70.5], ['Jezero crater', 18.4, 77.5], ['the north polar cap', 85, 0], ['Gale crater', -5.4, 137.8]],
    Jupiter: [['the Great Red Spot', -22, 0], ['the north pole\'s storms', 84, 0]],
    Saturn: [['the hexagon at the north pole', 78, 0], ['the rings', 0, 90]],
    Uranus: [['the pole that faces the sun for 42 years', 80, 0]],
    Neptune: [['the Great Dark Spot', -22, 0], ['Scooter, a fast cloud', -42, 60]],
    Moon: [['the Sea of Tranquility, where people first walked', 0.67, 23.47], ['Tycho crater', -43.3, -11.2], ['Copernicus crater', 9.6, -20.1], ['Shackleton crater, at the south pole', -89.5, 0]]
  };
  var RED_ZONES = [[37.24, -115.81], [-23.8, 133.74], [78.24, 15.49], [37.89, -85.96], [38.74, -104.85], [11.55, 92.24], [-24.49, -46.67], [-7.31, 72.41], [54.25, 58.1, 0.012], [41.9035, 12.4545, 0.0004], [63.3, -20.6, 0.004], [45.38, 12.33, 0.0009], [38.47, -123.0, 0.002], [54.01, -1.69, 0.002], [40.2, -112.9, 0.012], [33.763, -84.392, 0.0004], [39.06, -77.89, 0.002], [45.05, 1.17, 0.0008]].map(function (z) { return { d: ll2v(z[0], z[1]), ar: z[2] || 0.022 }; });
  // helpers' stories, left on earth: what people talk about, and where in the universe that lives
  var STORY_AT = { music: 'New York', 'music/jazz': 'Havana', games: 'Seoul', 'games/chess': 'Moscow', art: 'Paris', food: 'Lisbon', 'food/coffee': 'Rome', 'food/sourdough': 'Stockholm',
    'travel/japan': 'Tokyo', 'languages/japanese': 'Kyoto', 'languages/spanish': 'Barcelona', science: 'Berlin', 'science/space': 'Hawaii', 'science/birds': 'the Galápagos', code: 'San Francisco',
    books: 'London', 'books/poetry': 'Athens', nature: 'the Serengeti', 'nature/hiking': 'Patagonia', sport: 'Rio de Janeiro', 'sport/running': 'Nairobi', travel: 'Istanbul', languages: 'Singapore' };
  function earthStories(P) {
    var out = [], byName = {};
    P.places.forEach(function (pl) { if (pl.kind === 'area' && !byName[pl.n]) byName[pl.n] = pl; });
    Object.keys(STORY_AT).forEach(function (path) {
      var b = byPath[path], at = byName[STORY_AT[path]];
      if (!b || b.hole || !at) return;
      var fam = path.split('/')[0], h = HELPERS.filter(function (x) { return x.likes.indexOf(fam) >= 0; })[0] || HELPERS[hash(path) % HELPERS.length];
      var said = null;
      CHANNELS.forEach(function (c) { if (!said && c.path === path) said = c.lines.filter(function (l) { return HELPER_KEYS.indexOf(l[0]) < 0; })[0]; });
      if (!said && b.posts && b.posts.length) said = [null, b.posts[0].text];
      var t3 = tangents(at.d);
      out.push({ n: 'a story from ' + h.name, kind: 'story', d: vnorm(vadd(vadd(at.d, t3.e1, 0.012), t3.e2, 0.008)), b: b, h: h,
        text: 'people here got me thinking about ' + b.name.replace(/-/g, ' ') + (said && said[1] ? '. someone said: "' + said[1] + '"' : '') + '. it lives at /' + path + ', out in the universe. take off and wander there yourself, or I\'ll point the way' });
    });
    return out;
  }
  // our other worlds, in as much detail as earth: their real features where they really are (approximately), shaping
  // the ground. kinds: mare (dark, low, flat), basin (deep, wide), crater (rim and bowl), volcano, high (a broad rise),
  // canyon (from lon to extra), cap (polar ice), site (where people landed: a flag), storm (gas giants)
  var SOL_FEATS = {
    Moon: [['Oceanus Procellarum', 18.4, -57.4, 0.62, 'mare'], ['Mare Imbrium', 32.8, -15.6, 0.32, 'mare'], ['Mare Serenitatis', 28, 17.5, 0.2, 'mare'], ['Mare Tranquillitatis', 8.5, 31.4, 0.24, 'mare'],
      ['Mare Crisium', 17, 59.1, 0.16, 'mare'], ['Mare Fecunditatis', -7.8, 51.3, 0.22, 'mare'], ['Mare Nectaris', -15.2, 35.5, 0.11, 'mare'], ['Mare Nubium', -21.3, -16.6, 0.2, 'mare'],
      ['Mare Humorum', -24.4, -38.6, 0.11, 'mare'], ['Mare Frigoris', 56, 1.4, 0.16, 'mare'], ['Mare Vaporum', 13.3, 3.6, 0.07, 'mare'], ['Mare Cognitum', -10, -23, 0.1, 'mare'],
      ['Mare Orientale', -19.4, -92.8, 0.18, 'basin'], ['Mare Moscoviense', 27.3, 147.9, 0.08, 'mare'], ['the South Pole–Aitken basin', -53, -169, 0.7, 'basin'],
      ['Tycho', -43.3, -11.2, 0.026, 'crater'], ['Copernicus', 9.6, -20.1, 0.027, 'crater'], ['Kepler', 8.1, -38, 0.012, 'crater'], ['Aristarchus', 23.7, -47.4, 0.012, 'crater'],
      ['Plato', 51.6, -9.4, 0.029, 'crater'], ['Clavius', -58.4, -14.4, 0.065, 'crater'], ['Ptolemaeus', -9.3, -1.9, 0.044, 'crater'], ['Grimaldi', -5.2, -68.6, 0.05, 'crater'],
      ['Langrenus', -8.9, 61.1, 0.04, 'crater'], ['Theophilus', -11.4, 26.4, 0.029, 'crater'], ['Tsiolkovskiy', -21.2, 128.9, 0.053, 'crater'], ['Shackleton, at the south pole', -89.6, 0, 0.012, 'crater'],
      ['Apollo 11: the first steps', 0.67, 23.47, 0, 'site'], ['Apollo 12', -3.01, -23.42, 0, 'site'], ['Apollo 14', -3.65, -17.47, 0, 'site'], ['Apollo 15', 26.13, 3.63, 0, 'site'],
      ['Apollo 16', -8.97, 15.5, 0, 'site'], ['Apollo 17: the last steps, so far', 20.19, 30.77, 0, 'site'], ['Chang\'e 4, the first on the far side', -45.4, 177.6, 0, 'site']],
    Mars: [['Olympus Mons, the tallest volcano we know', 18.65, -133.8, 0.09, 'volcano', 1.6], ['Ascraeus Mons', 11.8, -104.5, 0.06, 'volcano', 1], ['Pavonis Mons', 0.8, -113.4, 0.05, 'volcano', 0.9],
      ['Arsia Mons', -8.3, -120.1, 0.06, 'volcano', 1], ['Alba Mons', 40.5, -109.6, 0.12, 'volcano', 0.4], ['Elysium Mons', 25, 147.2, 0.06, 'volcano', 0.7], ['Tharsis', 2, -112, 0.45, 'high'],
      ['Valles Marineris', -12, -95, 0.05, 'canyon', -40], ['Hellas Planitia', -42.4, 70.5, 0.36, 'basin'], ['Argyre Planitia', -49.7, -43.4, 0.25, 'basin'], ['Utopia Planitia', 49.7, 118, 0.5, 'mare'],
      ['Isidis Planitia', 12.9, 87, 0.18, 'basin'], ['Syrtis Major', 8.4, 69.5, 0.16, 'mare'], ['Acidalia Planitia', 46.7, -22, 0.3, 'mare'], ['Chryse Planitia', 28.4, -40, 0.2, 'mare'],
      ['Arabia Terra', 21, 6, 0.4, 'high'], ['Gale crater', -5.4, 137.8, 0.025, 'crater'], ['Jezero crater, once a lake', 18.4, 77.5, 0.0144, 'crater'], ['the north polar cap', 88, 0, 0.18, 'cap'],
      ['the south polar cap', -87, -45, 0.11, 'cap'], ['Viking 1', 22.3, -49.97, 0, 'site'], ['Viking 2', 47.6, 134, 0, 'site'], ['Pathfinder', 19.1, -33.2, 0, 'site'], ['Spirit', -14.57, 175.47, 0, 'site'],
      ['Opportunity', -1.95, -5.5, 0, 'site'], ['Curiosity', -4.59, 137.44, 0, 'site'], ['Perseverance', 18.44, 77.45, 0, 'site'], ['Zhurong', 25.1, 109.9, 0, 'site'], ['InSight', 4.5, 135.6, 0, 'site']],
    Mercury: [['the Caloris Basin', 30.5, -170.2, 0.32, 'basin'], ['Rachmaninoff', 27.6, 57.6, 0.05, 'crater'], ['Beethoven', -20.8, -123.6, 0.13, 'crater'], ['Tolstoj', -15, -164, 0.1, 'crater'],
      ['Rembrandt', -33.2, 87.9, 0.15, 'crater'], ['Kuiper', -11.4, -31.6, 0.025, 'crater'], ['Chao Meng-Fu, ice in its shadows', -87.5, -134, 0.06, 'crater']],
    Venus: [['Maxwell Montes, its highest', 65.2, 3.3, 0.06, 'volcano', 1.3], ['Ishtar Terra', 70, -27, 0.3, 'high'], ['Aphrodite Terra', -5, 105, 0.45, 'high'], ['Beta Regio', 25, -77, 0.2, 'high'],
      ['Alpha Regio', -22, 4, 0.15, 'high'], ['Maat Mons', 0.5, -165.8, 0.05, 'volcano', 1], ['Atla Regio', 9, -160, 0.2, 'high'], ['Lakshmi Planum', 68, -21, 0.12, 'mare'], ['Venera 13: photos from the ground', -7.5, -56.3, 0, 'site']],
    Jupiter: [['the Great Red Spot, a storm bigger than Earth', -22, 0, 0.13, 'storm'], ['Oval BA, the little red spot', -33, 60, 0.05, 'storm'], ['the north pole\'s ring of storms', 84, 0, 0.1, 'storm'], ['the south pole\'s storms', -84, 0, 0.1, 'storm']],
    Saturn: [['the hexagon at the north pole', 78, 0, 0.2, 'storm'], ['the rings', 0, 90, 0, 'site'], ['the great white spots, every 30 years', 40, -60, 0.08, 'storm']],
    Uranus: [['the pole that faces the sun for 42 years', 80, 0, 0.2, 'storm'], ['its faint rings', 0, 0, 0, 'site']],
    Neptune: [['the Great Dark Spot', -22, 0, 0.09, 'storm'], ['Scooter, a fast white cloud', -42, 60, 0.04, 'storm'], ['the strongest winds we know: 2,100 km/h', 10, 120, 0, 'site']]
  };
  function featShape(P, d) {
    // height and colour change from the features at a spot
    var hgt = 0, dark = 0, cap = 0, F = P.feats2 || [];
    for (var i = 0; i < F.length; i++) {
      var f = F[i]; if (!f.r) continue;
      var c = vdot(d, f.d); if (c < f.cr) continue;
      var x = Math.acos(Math.min(1, c)) / f.r;
      if (f.k === 'mare') { var m = clamp(1.3 - x, 0, 1); hgt = Math.min(hgt, -4 * m); dark = Math.max(dark, m); }
      else if (f.k === 'basin') { hgt -= 14 * Math.max(0, 1 - x * x) - (x > 0.85 && x < 1.25 ? 4 * (1 - Math.abs(x - 1.05) / 0.2) : 0); dark = Math.max(dark, 0.3 * Math.max(0, 1 - x)); }
      else if (f.k === 'crater') { var dp = 3 + f.r * 120; hgt += x < 1 ? dp * (x * x - 1) : dp * 0.35 * Math.exp(-(x - 1) * (x - 1) * 10); }
      else if (f.k === 'volcano') { hgt += 22 * (f.x || 1) * Math.pow(Math.max(0, 1 - x), 1.6) - (x < 0.12 ? 3 : 0); }
      else if (f.k === 'high') { hgt += 7 * Math.max(0, 1 - x * x); }
      else if (f.k === 'cap') { cap = Math.max(cap, clamp((1.2 - x) * 3, 0, 1)); hgt += 2 * Math.max(0, 1 - x); }
    }
    // canyons: a long trench
    for (var j = 0; j < F.length; j++) {
      var cy = F[j]; if (cy.k !== 'canyon') continue;
      var ll = v2ll(d), w = Math.abs(ll[0] - cy.la), lo0 = Math.min(cy.lo, cy.x), lo1 = Math.max(cy.lo, cy.x);
      if (ll[1] > lo0 && ll[1] < lo1 && w < 4) hgt -= 16 * (1 - w / 4) * Math.min(1, (ll[1] - lo0) / 6, (lo1 - ll[1]) / 6);
    }
    SHAPE.h = hgt; SHAPE.dark = dark; SHAPE.cap = cap;
    return SHAPE;
  }
  var SHAPE = { h: 0, dark: 0, cap: 0 };
  var DEMONYM = { japan: 'japanese', spain: 'spanish', mexico: 'spanish', argentina: 'spanish', italy: 'italian', greece: 'greek', france: 'french', germany: 'german', china: 'chinese', brazil: 'portuguese', portugal: 'portuguese', 'south korea': 'korean', russia: 'russian', crete: 'greek', athens: 'greek', tokyo: 'japanese', kyoto: 'japanese' };
  // each planet's look: the colour of a spot, how high it stands, its air and sea
  var SOL_LOOK = {
    Earth: { air: [1, 1, 1], sea: [0.02, 0.09, 0.22], cover: 0.3, moons: 1 },
    Mars: { air: [1.5, 0.85, 0.6], sea: [0.3, 0.12, 0.06], cover: 0, dry: true, col: function (la, lo, n) { return Math.abs(la) > 78 ? [0.93, 0.92, 0.9] : [0.62 + n * 0.12, 0.28 + n * 0.06, 0.15]; } },
    Moon: { air: [0, 0, 0], sea: [0.3, 0.3, 0.3], cover: 0, dry: true, craters: 30, col: function (la, lo, n) { var g2 = 0.5 + n * 0.2; return [g2, g2, g2 * 0.98]; } },
    Mercury: { air: [0, 0, 0], sea: [0.3, 0.3, 0.3], cover: 0, dry: true, craters: 34, col: function (la, lo, n) { var g2 = 0.45 + n * 0.18; return [g2 * 1.02, g2, g2 * 0.95]; } },
    Venus: { air: [1.6, 1.35, 0.75], sea: [0.5, 0.4, 0.2], cover: 0.55, dry: true, col: function (la, lo, n) { return [0.78 + n * 0.1, 0.62 + n * 0.08, 0.38]; } },
    Jupiter: { air: [1.1, 1.0, 0.85], gas: true, bands: [[0.88, 0.78, 0.62], [0.7, 0.48, 0.32], [0.95, 0.9, 0.8]], spot: [-22, 0, [0.75, 0.32, 0.2]] },
    Saturn: { air: [1.1, 1.05, 0.8], gas: true, bands: [[0.92, 0.85, 0.64], [0.78, 0.66, 0.42], [0.96, 0.92, 0.8]] },
    Uranus: { air: [0.7, 1.1, 1.2], gas: true, bands: [[0.65, 0.89, 0.92], [0.58, 0.82, 0.86], [0.7, 0.92, 0.94]] },
    Neptune: { air: [0.6, 0.8, 1.4], gas: true, bands: [[0.3, 0.45, 0.9], [0.22, 0.34, 0.75], [0.36, 0.52, 0.95]], spot: [-22, 0, [0.12, 0.18, 0.45]] }
  };
  function solHeight(P, d) {
    var L = P.look, ll = v2ll(d), n = fbm3(d.x * 3 + 1, d.y * 3, d.z * 3 - 2, 4);
    if (L.gas) return 4 + n * 3;
    if (P.name === 'Earth') {
      var m = earthAt(ll[0], ll[1]);
      // the coast where the land fades out; lakes under water; ranges ridged, plateaus raised
      var land = clamp((m.land - 0.35) * 3, 0, 1), rid = 1 - Math.abs(fbm3(d.x * 14, d.y * 14, d.z * 14, 3)) * 2;
      var h;
      // real heights where we have them (a bit taller than life, so ranges read from the air)
      // the sea floor, then the land just above the sea at its coasts (no walls out of the water), rising inland
      var sf = -22 + n * 6, ls = land * land * (3 - 2 * land), hl;
      if (ELEV) { var ek = elevKm(ll[0], ll[1]); hl = PL_SEA + 2.2 + Math.max(0, n) * 4 + ek * (3.3 + rid * rid * 1.4); }
      else hl = PL_SEA + 2.2 + Math.max(0, n) * 6 + m.mtn * (5 + rid * rid * 13) + Math.min(1, m.plat) * 4;
      h = sf + (hl - sf) * ls;
      if (m.lake > 0.4) h = Math.min(h, PL_SEA - 6);
      for (var i = 0; i < P.peaks.length; i++) { var pk = P.peaks[i], cc = vdot(d, pk.d); if (cc > 0.9985) h += 9 * Math.pow((cc - 0.9985) / 0.0015, 2); }
      return h;
    }
    var h2 = 12 + n * 7;
    for (var j = 0; j < P.craters.length; j++) { var cr = P.craters[j], c2 = vdot(d, cr.d); if (c2 < cr.cos) continue; var x = Math.acos(Math.min(1, c2)) / cr.ar; h2 += cr.depth * (x < 1 ? x * x - 1 : 0.35 * Math.exp(-(x - 1) * (x - 1) * 12)); }
    h2 += featShape(P, d).h;
    // mars: the low north, the high south
    if (P.name === 'Mars') h2 += clamp(-d.y * 12, -6, 6);
    return Math.max(h2, PL_SEA + 4);
  }
  function solColour(P, d, h) {
    var L = P.look, ll = v2ll(d), n = fbm3(d.x * 6, d.y * 6 + 3, d.z * 6, 3);
    if (L.gas) {
      var la = ll[0] + fbm3(d.x * 4, d.y * 4, d.z * 4, 3) * 6, bd = L.bands, k = Math.floor(((la + 90) / 7)) % bd.length, c = bd[k];
      var FS = P.feats2 || [];
      for (var fi = 0; fi < FS.length; fi++) { var fs = FS[fi]; if (fs.k !== 'storm' || !fs.r) continue; var cs2 = vdot(d, fs.d); if (cs2 > fs.cr) { var sx2 = Math.acos(Math.min(1, cs2)) / fs.r, sc = L.spot ? L.spot[2] : [0.95, 0.95, 0.98], sw2 = 0.5 + 0.5 * Math.sin(sx2 * 9 + Math.atan2(d.y, d.x) * 3); if (sx2 < 1) return [sc[0] * (0.8 + 0.2 * sw2), sc[1] * (0.8 + 0.2 * sw2), sc[2] * (0.8 + 0.2 * sw2)]; } }
      return [c[0] * (0.95 + n * 0.1), c[1] * (0.95 + n * 0.1), c[2] * (0.95 + n * 0.1)];
    }
    if (P.name === 'Earth') {
      // landscapes where they really are: ice, tundra, taiga, forests, savanna, deserts, rainforest, rock and snow up high
      var a = Math.abs(ll[0]), m = earthAt(ll[0], ll[1]), j = n * 0.08, lo = ll[1];
      if (h < PL_SEA) return a > 70 ? [0.7, 0.8, 0.9] : [0.06, 0.2, 0.32];
      if (h < PL_SEA + 3) return [0.76 + j, 0.7 + j, 0.52];
      var col;
      if (ll[0] < -62 || (ll[0] > 60 && lo > -75 && lo < -12) || a > 78) col = [0.93, 0.95, 0.98];
      else if (m.desert > 0.35) col = [0.84 + j, 0.68 + j, 0.45 + j * 0.5];
      else if (m.tundra > 0.4 || a > 64) col = [0.48 + j, 0.5 + j, 0.4];
      else if (a > 50) col = [0.14 + j * 0.5, 0.3 + j, 0.18];
      else if (a < 11) col = [0.08 + j * 0.4, 0.3 + j, 0.1];
      else if (a < 24) col = [0.52 + j, 0.5 + j, 0.26];
      else if (a < 34 && n < 0.05) col = [0.72 + j, 0.6 + j, 0.38];
      else col = [0.24 + j, 0.42 + j, 0.18];
      if (ELEV) {
        // rock up high, snow above the real snow line: about 5 km near the equator, lower toward the poles
        var ek2 = elevKm(ll[0], ll[1]), sl = Math.max(0.4, 5.2 - Math.max(0, a - 20) * 0.09), rk2 = clamp((ek2 - sl * 0.55) / (sl * 0.3), 0, 1) * clamp(ek2 - 0.8, 0, 1);
        col = [col[0] + (0.45 + j - col[0]) * rk2, col[1] + (0.4 + j - col[1]) * rk2, col[2] + (0.36 - col[2]) * rk2];
        if (ek2 + n * 0.5 > sl) col = [0.92, 0.94, 0.97];
      } else if (m.mtn > 0.3) { var rk = clamp((h - 9) / 8, 0, 1); var c9 = [0.45 + j, 0.4 + j, 0.36]; col = [col[0] + (c9[0] - col[0]) * rk, col[1] + (c9[1] - col[1]) * rk, col[2] + (c9[2] - col[2]) * rk]; if (h > 17 + n * 3) col = [0.92, 0.94, 0.97]; }
      // towns and cities: built-up ground, lit at night
      if (m.lights > 0.08) { var u = Math.min(1, m.lights * 1.4); col = [col[0] + (0.56 - col[0]) * u, col[1] + (0.5 - col[1]) * u, col[2] + (0.42 - col[2]) * u]; }
      return col;
    }
    var base = L.col(ll[0], ll[1], n), sh = featShape(P, d);
    if (L.gas) return base;
    // maria and dark plains darker; polar ice white
    var dk = sh.dark * (P.name === 'Moon' ? 0.72 : 0.4);
    base = [base[0] * (1 - dk), base[1] * (1 - dk), base[2] * (1 - dk * 0.9)];
    if (sh.cap > 0) base = [base[0] + (0.95 - base[0]) * sh.cap, base[1] + (0.94 - base[1]) * sh.cap, base[2] + (0.92 - base[2]) * sh.cap];
    return base;
  }
  function solBuild(o) {
    plNoiseInit();
    if (o.q && o.q.n === 'Earth' && EARTH_X && !EMASK) earthMask();
    var name = o.q.n, L = SOL_LOOK[name] || SOL_LOOK.Moon, r = seeded('sol ' + name);
    var P = { b: { path: name, name: name, folk: [] }, sol: o, name: name, look: L, seed: 0, feats: [], regions: [], craters: [], chans: [], rel: [], peaks: [],
      bio: { air: L.air, sea: L.sea || [0.1, 0.1, 0.1], frozen: 0 }, w: { crit: [], hatch: [], weather: name === 'Venus' ? 'calm' : 'calm', day: true, moons: L.moons || 0, mood: 0 } };
    if (L.craters) for (var q = 0; q < L.craters * 4; q++) { var cd = vnorm(v3(r() - 0.5, r() - 0.5, r() - 0.5)), ar = 0.008 + Math.pow(r(), 3) * 0.06; P.craters.push({ d: cd, ar: ar, cos: Math.cos(ar * 1.6), depth: 1 + ar * 70 }); }
    if (name === 'Mars') for (var q2 = 0; q2 < 70; q2++) { var cd2 = vnorm(v3(r() - 0.5, r() - 0.5 - 0.3, r() - 0.5)), ar2 = 0.008 + Math.pow(r(), 3) * 0.05; P.craters.push({ d: cd2, ar: ar2, cos: Math.cos(ar2 * 1.6), depth: 1 + ar2 * 60 }); }
    P.feats2 = (SOL_FEATS[name] || []).map(function (f) { return { n: f[0], la: f[1], lo: f[2], r: f[3], k: f[4], x: f[5], d: ll2v(f[1], f[2]), cr: Math.cos(Math.min(3, (f[3] || 0) * (f[4] === 'crater' ? 1.6 : 1.4))) }; });
    if (name === 'Earth') EARTH_MARKS.forEach(function (m) { if (m[3] === '⛰' || m[3] === '🗻') P.peaks.push({ d: ll2v(m[1], m[2]), h: 40 }); });
    P.hf = function (d) { return solHeight(P, d); };
    var ico = icosphere(Q > 0 && !L.gas ? 6 : 5), nv = ico.v.length, hs = new Float32Array(nv), cs = new Float32Array(nv * 3), ps = new Float32Array(nv * 3), ns = new Float32Array(nv * 3), em = new Float32Array(nv);
    for (var vi = 0; vi < nv; vi++) {
      var vv = ico.v[vi], hh = solHeight(P, vv), cc3 = solColour(P, vv, hh), rr3 = PL_R + Math.max(hh, PL_SEA - 6);
      if (name === 'Earth') { var ll9 = v2ll(vv), m9 = earthAt(ll9[0], ll9[1]); em[vi] = hh > PL_SEA ? 0.07 + Math.min(1, m9.lights * 1.5) * 0.4 : 0; }
      hs[vi] = hh; cs[vi * 3] = cc3[0]; cs[vi * 3 + 1] = cc3[1]; cs[vi * 3 + 2] = cc3[2]; ps[vi * 3] = vv.x * rr3; ps[vi * 3 + 1] = vv.y * rr3; ps[vi * 3 + 2] = vv.z * rr3;
    }
    // smooth normals, from the faces round each corner
    ico.f.forEach(function (f) {
      var a = f[0] * 3, b = f[1] * 3, c = f[2] * 3, ux = ps[b] - ps[a], uy = ps[b + 1] - ps[a + 1], uz = ps[b + 2] - ps[a + 2], wx = ps[c] - ps[a], wy = ps[c + 1] - ps[a + 1], wz = ps[c + 2] - ps[a + 2];
      var nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
      if (nx * ps[a] + ny * ps[a + 1] + nz * ps[a + 2] < 0) { nx = -nx; ny = -ny; nz = -nz; }
      for (var q2 = 0; q2 < 3; q2++) { var o3 = f[q2] * 3; ns[o3] += nx; ns[o3 + 1] += ny; ns[o3 + 2] += nz; }
    });
    var data = new Float32Array(ico.f.length * 30), w0 = 0, flat = !L.gas;
    ico.f.forEach(function (f, fi) {
      // rock and land: polygons, each face one colour and one slope (a touch lighter or darker than its neighbours),
      // so it reads as low-poly up close. gas giants stay smooth
      var fn = null, fc = null, fe = 0;
      if (flat) {
        var a = f[0] * 3, b = f[1] * 3, c = f[2] * 3, ux = ps[b] - ps[a], uy = ps[b + 1] - ps[a + 1], uz = ps[b + 2] - ps[a + 2], wx = ps[c] - ps[a], wy = ps[c + 1] - ps[a + 1], wz = ps[c + 2] - ps[a + 2];
        var nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
        if (nx * ps[a] + ny * ps[a + 1] + nz * ps[a + 2] < 0) { nx = -nx; ny = -ny; nz = -nz; }
        var nl0 = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1, jit = 0.93 + ((fi * 2654435761 >>> 0) % 1000) / 1000 * 0.14;
        fn = [nx / nl0, ny / nl0, nz / nl0];
        fc = [0, 1, 2].map(function (k) { return (cs[a + k] + cs[b + k] + cs[c + k]) / 3 * jit; });
        fe = (em[f[0]] + em[f[1]] + em[f[2]]) / 3;
      }
      for (var q3 = 0; q3 < 3; q3++) {
        var o4 = f[q3] * 3, nl = Math.sqrt(ns[o4] * ns[o4] + ns[o4 + 1] * ns[o4 + 1] + ns[o4 + 2] * ns[o4 + 2]) || 1;
        data[w0++] = ps[o4]; data[w0++] = ps[o4 + 1]; data[w0++] = ps[o4 + 2];
        if (flat) { data[w0++] = fn[0]; data[w0++] = fn[1]; data[w0++] = fn[2]; data[w0++] = fc[0]; data[w0++] = fc[1]; data[w0++] = fc[2]; data[w0++] = fe; }
        else {
          data[w0++] = ns[o4] / nl; data[w0++] = ns[o4 + 1] / nl; data[w0++] = ns[o4 + 2] / nl;
          data[w0++] = cs[o4]; data[w0++] = cs[o4 + 1]; data[w0++] = cs[o4 + 2]; data[w0++] = em[f[q3]];
        }
      }
    });
    P.n = data.length / 10;
    P.buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, P.buf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    plBall();
    P.sunC = [1, 0.96, 0.9];
    if (name === 'Earth') {
      // the real sun: where it's overhead right now
      var now = new Date(), doy = (Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - Date.UTC(now.getUTCFullYear(), 0, 0)) / 86400000;
      var dec = 23.44 * Math.sin(6.283 * (doy - 81) / 365), hr = now.getUTCHours() + now.getUTCMinutes() / 60;
      P.sun = ll2v(dec, (12 - hr) * 15);
    } else P.sun = vnorm(v3(0.8, 0.35, 0.5));
    P.cover = L.cover || 0;
    P.moons = []; for (var m = 0; m < (L.moons || 0); m++) P.moons.push({ r: PL_R * 3.1, s: 70, a: r() * 6.283, tilt: 0.1, sp: 0.01 });
    // the places: areas and landmarks (earth), named places (the rest)
    P.places = [];
    if (name === 'Earth') {
      var seenN = {};
      if (EARTH_X) EARTH_X.t.forEach(function (tw) { if (seenN[tw[0]]) return; seenN[tw[0]] = 1; P.places.push({ n: tw[0], d: ll2v(tw[1], tw[2]), kind: 'area', town: true, rk: tw[3], land: tw[4] }); });
      EARTH_AREAS.forEach(function (a2) { if (!seenN[a2[0]]) P.places.push({ n: a2[0], d: ll2v(a2[1], a2[2]), kind: 'area', rk: 1 }); });
      EARTH_MARKS.forEach(function (m2) { P.places.push({ n: m2[0], d: ll2v(m2[1], m2[2]), kind: 'mark', icon: m2[3] }); });
      EARTH_MARKS2.forEach(function (m2) { P.places.push({ n: m2[0], d: ll2v(m2[1], m2[2]), kind: 'mark', icon: m2[3], model: m2[4] }); });
      P.places = P.places.concat(earthStories(P));
      P.dirs = earthDirs(P);
      // every line kept with its middle and how wide it is, so only what can be seen gets drawn
      var asRing = function (rg, lift) { var out = [], cx = 0, cy = 0, cz = 0; for (var i = 0; i < rg.length; i += 2) { var v = vscale(ll2v(rg[i + 1], rg[i]), PL_R + lift); out.push(v); cx += v.x; cy += v.y; cz += v.z; } var cm = vnorm(v3(cx, cy, cz)), mn = 1; out.forEach(function (v) { mn = Math.min(mn, vdot(cm, vnorm(v))); }); out.c = cm; out.ang = Math.acos(clamp(mn, -1, 1)); return out; };
      P.lines = (EARTH || []).map(function (c) { var big = 0; return { c: c, rings: c.p.map(function (rg) { big += rg.length; return asRing(rg, 8); }), at: ll2v(c.c[1], c.c[0]), big: big }; });
      P.rivers = EARTH_X ? EARTH_X.r.map(function (rv) { var r2 = asRing(rv[1], 6); r2.n = rv[0]; return r2; }) : [];
      P.lands = EARTH_X ? EARTH_X.g.filter(function (gg) { return gg[0] && 'mdpt'.indexOf(gg[1]) >= 0; }).map(function (gg) { return { n: gg[0].toLowerCase().replace(/(^|[\s-])\S/g, function (q) { return q.toUpperCase(); }), k: gg[1], d: ll2v(gg[2][1], gg[2][0]) }; }) : [];
    } else P.feats2.forEach(function (f) {
      var icon = f.k === 'site' ? '🚩' : f.k === 'volcano' ? '🌋' : f.k === 'crater' ? '◯' : f.k === 'cap' ? '❄' : f.k === 'storm' ? '🌀' : f.k === 'canyon' ? '〰' : '';
      // big features named from further off
      P.places.push({ n: f.n, d: f.k === 'canyon' ? ll2v(f.la, (f.lo + f.x) / 2) : f.d, kind: 'mark', icon: icon, reach: f.k === 'site' ? 0.35 : clamp(0.3 + f.r * 2.5, 0.35, 1.3),
        model: { site: 'lander', volcano: 'volcano', crater: 'crater', canyon: 'trench' }[f.k] || null, mS: f.k === 'site' ? 1 : clamp(1.5 + f.r * 30, 2, 9) });
    });
    return P;
  }
  function solStart(o, spawn) {
    if (!plReady()) return false;
    var P = solBuild(o), t3 = tangents(P.sun), d = vnorm(vadd(vscale(P.sun, 0.75), t3.e1, 0.66));
    var h = vnorm(vadd(t3.e1, d, -vdot(t3.e1, d)));
    surf = { gl: true, P: P, b: P.b, w: P.w, t: 0, p: vscale(d, PL_R * 2.6), h: vscale(h, -1), pitch: -1.3, v: 0, flash: 0, drops: null, read: null, hits: [], over: null, stars: [], sol: o, solHits: [] };
    if (!spawn) plGlideIn(surf, o, surf.p ? vnorm(surf.p) : null);
    if (spawn) {
      // somewhere dry near it
      var sd = null;
      for (var tr = 0; tr < 30 && !sd; tr++) { var la0 = spawn[1] + (Math.random() - 0.5) * 0.5 * (1 + tr * 0.2), lo0 = spawn[2] + (Math.random() - 0.5) * 0.5 * (1 + tr * 0.2), d0 = ll2v(la0, lo0); if (plHeight(P, d0) > PL_SEA + 4) sd = d0; }
      if (!sd) sd = ll2v(spawn[1], spawn[2]);
      var st3 = tangents(sd), ha = Math.random() * 6.283;
      surf.p = vscale(sd, plGround(P, sd) + PL_FLOOR + 6); surf.h = vnorm(vadd(vscale(st3.e1, Math.cos(ha)), st3.e2, Math.sin(ha))); surf.pitch = 0.12; surf.t = 1; surf.form = 'ship';
      say('you start on Earth, near ' + spawn[0] + '. everyone takes off from here. fly about, and climb on up to leave when you\'re ready', 7000);
      return true;
    }
    say(o.name + ', belonging to humanity. ' + (o.name === 'Earth' ? 'every galaxy is a country here, every directory a town: ' + PRESS() + ' one to open it. day and night are as they are right now. ' : 'its real places, named. ') + 'climb out to leave', 7000);
    return true;
  }
  // over the planet: borders, places, names (and the rings, round saturn)
  function solOverlay(cam, s, list, Tm) {
    var P = s.P, alt = vlen(s.p) - PL_R;
    s.solHits = [];
    if (P.name === 'Saturn') {
      g.globalCompositeOperation = 'lighter';
      [[1.3, 1.6, 'rgba(210,190,140,.28)'], [1.62, 2.0, 'rgba(235,220,180,.36)'], [2.05, 2.3, 'rgba(200,180,140,.22)']].forEach(function (rg) {
        g.fillStyle = rg[2];
        for (var i = 0; i < 72; i++) {
          var a0 = i / 72 * 6.283, a1 = (i + 1) / 72 * 6.283, pts = [[rg[0], a0], [rg[1], a0], [rg[1], a1], [rg[0], a1]].map(function (q) { return plProj(cam, s, v3(Math.cos(q[1]) * PL_R * q[0], 0, Math.sin(q[1]) * PL_R * q[0])) ? [PP.x, PP.y] : null; });
          if (pts.some(function (q) { return !q; })) continue;
          g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (var k = 1; k < 4; k++) g.lineTo(pts[k][0], pts[k][1]); g.closePath(); g.fill();
        }
      });
      g.globalCompositeOperation = 'source-over';
    }
    // what can be seen from here: lines past the horizon, or off to the side, aren't drawn at all; far off, every few points
    var up0 = vnorm(s.p), hor = Math.acos(clamp(PL_R / vlen(s.p), -1, 1)) + 0.05, thin = Math.max(1, Math.min(6, Math.floor(alt / 160) + (Q === 0 ? 2 : Q === 1 ? 1 : 0)));
    var seen = function (rg) { return Math.acos(clamp(vdot(rg.c, up0), -1, 1)) < hor + rg.ang; };
    var stroke = function (rg) {
      g.beginPath(); var on2 = false, n2 = rg.length, st = n2 > 12 ? thin : 1;
      for (var i = 0; i < n2 + st; i += st) { var pp = rg[Math.min(i, n2 - 1)]; if (plProj(cam, s, pp)) { if (on2) g.lineTo(PP.x, PP.y); else g.moveTo(PP.x, PP.y); on2 = true; } else on2 = false; if (i >= n2 - 1) break; }
      g.stroke();
    };
    if (P.lines) {
      g.globalCompositeOperation = 'lighter'; g.lineJoin = 'round';
      var lw = alt < 400 ? 1.6 : 1, lineA = clamp((alt - 90) / 260, 0, 1);
      var countries = [];
      P.lines.forEach(function (ln) {
        g.strokeStyle = s.overC === ln.c ? 'rgba(255,220,150,' + 0.75 * lineA + ')' : 'rgba(255,214,140,' + 0.28 * lineA + ')'; g.lineWidth = s.overC === ln.c ? lw * 1.6 : lw;
        if (lineA > 0.02) ln.rings.forEach(function (rg) { if (seen(rg)) stroke(rg); });
        // its name, from close enough
        if (alt > 250 && plProj(cam, s, vscale(ln.at, PL_R + 12)) && PP.d < PL_R * 1.6) {
          if (PP.d < PL_R * (0.5 + Math.min(1, ln.big / 300))) countries.push({ ln: ln, x: PP.x, y: PP.y, d: PP.d });
        }
      });
      // from high up, only the biggest countries' names: ten at most
      countries.sort(function (a, b) { return b.ln.big - a.ln.big; });
      countries.slice(0, 10).forEach(function (q) { list.push({ d: q.d - 2e5, label: q.ln.c.n, x: q.x, y: q.y, a: 0.85 }); s.solHits.push({ c: q.ln.c, n: q.ln.c.n, x: q.x, y: q.y - 12, r: 40 }); });
      // rivers: thin and blue, from lower down
      if (alt < 700 && alt > 60) { g.strokeStyle = 'rgba(110,180,255,' + (alt < 200 ? 0.6 * clamp((alt - 60) / 80, 0, 1) : 0.35) + ')'; g.lineWidth = alt < 120 ? 1.6 : 1; P.rivers.forEach(function (rg) { if (seen(rg)) stroke(rg); }); }
      g.globalCompositeOperation = 'source-over';
      // mountain ranges, deserts, plateaus: named from middling heights
      if (false) P.lands.forEach(function (ld) {
        if (!plProj(cam, s, vscale(ld.d, plGround(P, ld.d) + 10)) || PP.d > PL_R * 0.8) return;
        list.push({ d: PP.d - 5e4, label: (ld.k === 'm' ? '⛰ ' : ld.k === 'd' ? '🏜 ' : ld.k === 't' ? '❄ ' : '') + ld.n, x: PP.x, y: PP.y, a: 0.7 });
      });
    }
    if (P.name === 'Earth') RED_ZONES.forEach(function (z) {
      var t3 = tangents(z.d), pts = [];
      for (var i = 0; i < 24; i++) { var a = i / 24 * 6.283, dd = vnorm(vadd(vadd(vscale(z.d, Math.cos(z.ar)), t3.e1, Math.cos(a) * Math.sin(z.ar)), t3.e2, Math.sin(a) * Math.sin(z.ar))); if (!plProj(cam, s, vscale(dd, plGround(P, dd) + 4))) return; pts.push([PP.x, PP.y]); }
      var top = plProj(cam, s, vscale(z.d, plGround(P, z.d) + Math.min(60, z.ar * PL_R * 4.5))) ? [PP.x, PP.y] : null;
      g.fillStyle = 'rgba(255,40,40,.32)'; g.strokeStyle = 'rgba(255,60,60,.85)'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); pts.forEach(function (q) { g.lineTo(q[0], q[1]); }); g.closePath(); g.fill(); g.stroke();
      if (top) { g.fillStyle = 'rgba(255,40,40,.16)'; pts.forEach(function (q, i) { var q2 = pts[(i + 1) % pts.length]; g.beginPath(); g.moveTo(q[0], q[1]); g.lineTo(q2[0], q2[1]); g.lineTo(top[0], top[1]); g.closePath(); g.fill(); }); }
    });
    // names, lower down only: the nearest town and the nearest landmark, nothing else
    var nearTown = null, nearMark = null;
    P.places.forEach(function (pl) {
      var gr = plGround(P, pl.d);
      if (!plProj(cam, s, vscale(pl.d, gr + 6))) return;
      var x = PP.x, y = PP.y, d = PP.d, night = vdot(pl.d, P.sun) < -0.05;
      if (pl.kind === 'story') {
        g.globalCompositeOperation = 'lighter'; var sr2 = clamp(PP.k * 18, 5, 22);
        g.globalAlpha = 0.6 + 0.3 * Math.sin(Tm * 2 + pl.d.x * 9); g.drawImage(glowS('w'), x - sr2, y - sr2, sr2 * 2, sr2 * 2); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
        g.font = Math.round(clamp(PP.k * 18, 11, 22)) + 'px system-ui'; g.textAlign = 'center'; g.fillText('🤖', x, y - sr2 * 0.6); g.textAlign = 'left';
        if (d < PL_R * 0.6) list.push({ d: d - 1e5, label: '🤖 ' + pl.n, x: x, y: y - sr2 - 4, a: clamp((PL_R * 0.6 - d) / 150, 0.3, 1) });
        s.solHits.push({ n: pl.n, x: x, y: y, r: 26, story: pl });
        return;
      }
      // towns: the bigger, the further off they show; lights brighter at night
      var rk = pl.rk == null ? 1 : pl.rk, reach = [1.4, 1, 0.6, 0.35, 0.2][rk] * PL_R;
      if (pl.kind === 'area') {
        if (d > reach * 1.6) return;
        g.globalCompositeOperation = 'lighter'; var rr = clamp(PP.k * [30, 24, 18, 13, 9][rk], 2, 30);
        g.globalAlpha = (night ? 0.95 : 0.5) * clamp((reach * 1.6 - d) / (reach * 0.4), 0, 1); g.drawImage(glowS(night ? 40 : 45), x - rr, y - rr, rr * 2, rr * 2); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      } else if (!pl.m3 && pl.icon) { g.font = Math.round(clamp(PP.k * 22, 11, 26)) + 'px system-ui'; g.textAlign = 'center'; g.fillText(pl.icon, x, y); g.textAlign = 'left'; }
      s.solHits.push({ n: pl.n, x: x, y: y, r: 22 });
      if (alt > 250) return;
      var top = pl.m3 && plProj(cam, s, pl.m3.top) ? { x: PP.x, y: PP.y - 6 } : { x: x, y: y - 10 };
      var q = { pl: pl, d: d, x: top.x, y: top.y };
      if (pl.kind === 'area') { if (d < reach && (!nearTown || d < nearTown.d)) nearTown = q; }
      else if (d < PL_R * (pl.reach || 0.9) && (!nearMark || d < nearMark.d)) nearMark = q;
    });
    [nearTown, nearMark].forEach(function (q) { if (q) list.push({ d: q.d - 1e5, label: q.pl.n, x: q.x, y: q.y, a: clamp((PL_R * 0.6 - q.d) / 150, 0.4, 1) }); });
  }
  function solPeople(cam, s, list, Tm) {
    if (LIVE_ON) return;
    var P = s.P;
    if (P.look.gas) return;
    var earth = P.name === 'Earth', n = earth ? 70 : 4;
    if (!P.homes) P.homes = P.places.filter(function (q) { return q.kind === 'area' && (q.rk == null || q.rk <= 2); });
    var A = P.homes;
    if (!A.length) A = P.places;
    if (!A.length) return;
    for (var i = 0; i < n; i++) {
      var rs = seeded('earthling ' + P.name + i), nm = shownName(NAMES[Math.floor(rs() * NAMES.length)]), hue = hash('favourite ' + nm) % 360, kind = rs(), pos = null, nxt = null, form;
      var home = A[Math.floor(rs() * A.length)], t3 = tangents(home.d);
      if (!earth || kind < 0.4) {
        // on foot round a city
        var wa = Tm * (0.03 + rs() * 0.04) + rs() * 6.283, wr = 4 + rs() * 22;
        var d = vnorm(vadd(vadd(vscale(home.d, PL_R), t3.e1, Math.cos(wa) * wr), t3.e2, Math.sin(wa) * wr)), d2 = vnorm(vadd(vadd(vscale(home.d, PL_R), t3.e1, Math.cos(wa + 0.05) * wr), t3.e2, Math.sin(wa + 0.05) * wr));
        pos = vscale(d, plGround(P, d) + 2); nxt = vscale(d2, plGround(P, d2) + 2); form = 'walker';
      } else if (kind < 0.55) {
        // a helicopter about a city
        var ha = Tm * 0.08 + rs() * 6.283, hr = 30 + rs() * 30, hal = 25 + rs() * 30;
        var dh = vnorm(vadd(vadd(vscale(home.d, PL_R), t3.e1, Math.cos(ha) * hr), t3.e2, Math.sin(ha) * hr)), dh2 = vnorm(vadd(vadd(vscale(home.d, PL_R), t3.e1, Math.cos(ha + 0.05) * hr), t3.e2, Math.sin(ha + 0.05) * hr));
        pos = vscale(dh, plGround(P, dh) + hal); nxt = vscale(dh2, plGround(P, dh2) + hal); form = 'heli';
      } else if (kind < 0.85) {
        // a plane from one city to another, again and again
        // one city to the next, on and on: where a flight ends the next starts
        var dur = 70 + rs() * 40, tt0 = Tm + rs() * dur * 5, leg = Math.floor(tt0 / dur), u = (tt0 % dur) / dur;
        home = A[hash('leg ' + i + ' ' + leg) % A.length]; var to = A[hash('leg ' + i + ' ' + (leg + 1)) % A.length];
        var ang = Math.acos(clamp(vdot(home.d, to.d), -1, 1));
        if (ang < 0.05) continue;
        var slerp = function (k) { var s1 = Math.sin((1 - k) * ang) / Math.sin(ang), s2 = Math.sin(k * ang) / Math.sin(ang); return vnorm(vadd(vscale(home.d, s1), to.d, s2)); };
        var hgt = 70 + 80 * Math.sin(Math.PI * u);
        var su = slerp(u), sn = slerp(Math.min(1, u + 0.01));
        pos = vscale(su, PL_R + Math.max(0, plHeight(P, su)) + hgt); nxt = vscale(sn, PL_R + Math.max(0, plHeight(P, sn)) + hgt); form = hgt > 70 ? 'plane' : 'heli';
        if (u > 0.985) nxt = vadd(pos, vadd(pos, vscale(slerp(u - 0.01), PL_R + hgt), -1));
      } else {
        // taking off: up from somewhere, through every form, and away
        var lu = ((Tm * 0.05 + rs()) % 1), la2 = Math.pow(lu, 2) * 520;
        var dl = vnorm(vadd(home.d, t3.e1, (rs() - 0.5) * 0.08));
        pos = vscale(dl, plGround(P, dl) + 2 + la2); nxt = vscale(vnorm(vadd(dl, t3.e2, 0.002)), plGround(P, dl) + 6 + la2 * 1.02); form = formAt(la2, P);
      }
      form = 'ship';
      var lift = function (q) { var u = vnorm(q), m = plGround(P, u) + PL_FLOOR + 4; return vlen(q) < m ? vscale(u, m) : q; };
      pos = lift(pos); nxt = lift(nxt);
      if (!plProj(cam, s, nxt)) continue;
      var nx = PP.x, ny = PP.y;
      if (!plProj(cam, s, pos) || PP.d > PL_R * 1.4) continue;
      list.push({ d: PP.d, f: drawOrbiter, o: { m: form === 'ship' ? shipOf(nm) : VEHICLES[form], cols: shipCols(hslHex(hue, 0.7, 0.64)), ang: Math.atan2(ny - PP.y, nx - PP.x), n: nm, css: 'hsl(' + hue + ',70%,64%)' }, x: PP.x, y: PP.y, k: PP.k * (form === 'walker' ? 0.6 : 1), far: true });
    }
  }
  // ---------- the universe, again, on earth: each galaxy a country, each directory a town in it (the bigger towns for
  // the top ones), its channels round it. the same directories as out in space, for people who'd rather not fly ----------
  var GAL_LAND = { music: 'United States of America', games: 'Japan', art: 'France', food: 'Italy', code: 'India', science: 'Germany', nature: 'Canada',
    sport: 'Brazil', books: 'United Kingdom', travel: 'Turkey', languages: 'Spain', crafts: 'Mexico', photography: 'Norway', writing: 'Russia', design: 'Sweden',
    running: 'Kenya', climbing: 'Nepal', cycling: 'Netherlands', dance: 'Argentina', yoga: 'Indonesia', space: 'Kazakhstan', history: 'Egypt', philosophy: 'Greece', math: 'China' };
  var LAND_SPARE = ['Australia', 'South Africa', 'Chile', 'Peru', 'Poland', 'Nigeria', 'Vietnam', 'Thailand', 'Morocco', 'Colombia', 'Ukraine', 'Saudi Arabia', 'Philippines', 'Pakistan', 'New Zealand', 'Portugal', 'Iran', 'Ethiopia'];
  var DIR_TOWN = { 'music/jazz': 'New Orleans', 'travel/japan': 'Osaka', 'languages/japanese': 'Kyoto', 'science/space': 'Houston', 'food/coffee': 'Naples', 'food/sourdough': 'Turin' };
  function galOfLand(n) { for (var f in GAL_LAND) if (GAL_LAND[f] === n && galaxies[f]) return f; return null; }
  function landOf(fam) {
    if (GAL_LAND[fam]) return GAL_LAND[fam];
    var used = {}; Object.keys(GAL_LAND).forEach(function (f) { used[GAL_LAND[f]] = 1; });
    var free = LAND_SPARE.filter(function (c) { return !used[c]; });
    return (GAL_LAND[fam] = free.length ? free[hash('land ' + fam) % free.length] : LAND_SPARE[hash('land ' + fam) % LAND_SPARE.length]);
  }
  function earthDirs(P) {
    if (!EARTH_X) return [];
    var towns = P.places.filter(function (q) { return q.town; }), byN = {}, taken = {}, out = [];
    towns.forEach(function (q) { if (!byN[q.n]) byN[q.n] = q; });
    var byFam = {};
    bodies.forEach(function (b) { if (b.kind === 'core' && b.fam && !b.wild) (byFam[b.fam] = byFam[b.fam] || []).push(b); });
    Object.keys(byFam).forEach(function (fam) {
      var land = landOf(fam), ct = (EARTH || []).filter(function (c) { return c.n === land; })[0];
      var mine = towns.filter(function (q) { return q.land === land; });
      // a small country: its nearest towns abroad help out
      if (ct && mine.length < byFam[fam].length + 2) { var cd = ll2v(ct.c[1], ct.c[0]); mine = mine.concat(towns.filter(function (q) { return q.land !== land; }).sort(function (a, b) { return vdot(b.d, cd) - vdot(a.d, cd); }).slice(0, byFam[fam].length + 4)); }
      mine = mine.slice().sort(function (a, b) { return (a.rk - b.rk) || (a.n < b.n ? -1 : 1); });
      var list = byFam[fam].slice().sort(function (a, b) { return (a.path.split('/').length - b.path.split('/').length) || (a.path < b.path ? -1 : 1); });
      list.forEach(function (b) {
        var tw = DIR_TOWN[b.path] && byN[DIR_TOWN[b.path]] && !taken[DIR_TOWN[b.path]] ? byN[DIR_TOWN[b.path]] : mine.filter(function (q) { return !taken[q.n]; })[0];
        if (!tw) return;
        taken[tw.n] = 1;
        var t3 = tangents(tw.d), dd = vnorm(vadd(vadd(tw.d, t3.e1, 0.006), t3.e2, -0.004));
        out.push({ b: b, town: tw, d: dd, land: land, chans: CHANNELS.filter(function (c) { return c.path === b.path; }).map(function (c) { return chanBodies[c.path + '#' + c.name]; }).filter(Boolean) });
      });
    });
    return out;
  }
  function drawEarthDirs(cam, s, list, Tm) {
    var P = s.P; if (!P.dirs) return;
    var alt = vlen(s.p) - PL_R;
    // the galaxies' names over their countries, from high up
    if (alt > 250 && P.lines) {
      var shown = {};
      P.dirs.forEach(function (it) {
        if (shown[it.land]) return; shown[it.land] = 1;
        var ln = P.lines.filter(function (l) { return l.c.n === it.land; })[0];
        if (ln && plProj(cam, s, vscale(ln.at, PL_R + 30))) list.push({ d: PP.d - 3e5, label: '✦ the ' + it.b.fam + ' galaxy', x: PP.x, y: PP.y - 16, a: 0.95 });
      });
    }
    g.globalCompositeOperation = 'lighter';
    P.dirs.forEach(function (it) {
      var b = it.b, gr = plGround(P, it.d), hue = b.ph != null ? b.ph : (b.hue || 210);
      if (!plProj(cam, s, vscale(it.d, gr + 1))) return;
      var bx = PP.x, by = PP.y, dk = PP.d, kk = PP.k;
      if (dk > PL_R * 1.5) return;
      // a pillar of light in its star's colour (an archive: a dim grey one)
      var top = plProj(cam, s, vscale(it.d, gr + 26)) ? [PP.x, PP.y] : [bx, by - 40];
      var lg = g.createLinearGradient(bx, by, top[0], top[1]), col = b.hole ? '170,170,185' : hslRgb(hue, 85, 65).map(function (v) { return Math.round(v * 255); }).join(',');
      lg.addColorStop(0, 'rgba(' + col + ',.85)'); lg.addColorStop(1, 'rgba(' + col + ',0)');
      g.strokeStyle = lg; g.lineWidth = clamp(kk * 1.6, 1.5, 7); g.beginPath(); g.moveTo(bx, by); g.lineTo(top[0], top[1]); g.stroke();
      var rr = clamp(kk * 9, 4, 26); g.globalAlpha = b.hole ? 0.4 : 0.9; g.drawImage(glowS(b.hole ? 'w' : hue), bx - rr, by - rr, rr * 2, rr * 2); g.globalAlpha = 1;
      if (dk < PL_R * 0.75) list.push({ d: dk - 1.5e5, label: '/' + b.path + (b.hole ? ' · archive' : ''), x: top[0], y: top[1] - 4, a: clamp((PL_R * 0.75 - dk) / 120, 0.35, 1) });
      s.solHits.push({ n: '/' + b.path, x: bx, y: by - 10, r: 28, dir: b });
      // its channels, little lights going round it
      if (dk < PL_R * 0.4) it.chans.forEach(function (cb, i) {
        var t3 = tangents(it.d), an = Tm * 0.15 + i * 6.283 / it.chans.length, cd = vnorm(vadd(vadd(it.d, t3.e1, Math.cos(an) * 0.007), t3.e2, Math.sin(an) * 0.007));
        if (!plProj(cam, s, vscale(cd, plGround(P, cd) + 6))) return;
        var cr = clamp(PP.k * 5, 3, 14); g.drawImage(glowS(hue), PP.x - cr, PP.y - cr, cr * 2, cr * 2);
        if (PP.d < PL_R * 0.25) list.push({ d: PP.d - 1.4e5, label: '#' + cb.chan.name, x: PP.x, y: PP.y - cr - 2, a: 0.8 });
        s.solHits.push({ n: '#' + cb.chan.name, x: PP.x, y: PP.y, r: 18, dir: cb });
      });
    });
    g.globalCompositeOperation = 'source-over';
  }
  // ---------- the ground up close: fine bumps on top of the land, part of the ground itself (so what stands on it stands
  // on them), and a detailed patch of it round you, rebuilt a few rows a frame as you go. on it the everyday: trees by
  // the climate, rocks, villages, farms, lighthouses, turbines, stadiums, runways; and life about: herds, whales, boats,
  // birds. all of it lit with the land, hidden behind hills like the land. nothing to bump into: you fly over it ----------
  function plGas(P) { return !!(P.look && P.look.gas); }
  function plDetail(P, d, h) {
    if (h <= PL_SEA || plGas(P)) return 0;
    var k = clamp((h - PL_SEA) / 4, 0, 1), rough = clamp((h - 4) / 12, 0.3, 1.8);
    var n = fbm3(d.x * 80 + 3, d.y * 80, d.z * 80 - 5, 3), r = 1 - Math.abs(fbm3(d.x * 210, d.y * 210 + 7, d.z * 210, 2)) * 2;
    return k * rough * (n * 3 + r * r * 1.1);
  }
  function groundColour(P, d, h) {
    if (P.look) return solColour(P, d, h);
    var B = P.bio, pal = B.pal, n = fbm3(d.x * 30, d.y * 30, d.z * 30, 2) + 0.5;
    function mix(a, c, k) { return [a[0] + (c[0] - a[0]) * k, a[1] + (c[1] - a[1]) * k, a[2] + (c[2] - a[2]) * k]; }
    if (h < PL_SEA + 2.5) return mix(pal[0], pal[1], 0.15 * n);
    if (h > B.snow) return pal[4];
    return mix(mix(pal[1], pal[2], clamp(n, 0, 1)), pal[3], clamp((h - 30) / 50, 0, 1));
  }
  // the kind of place on earth: what grows or stands there
  function earthKind(ll, m, h) {
    var a = Math.abs(ll[0]), lo = ll[1];
    if (h <= PL_SEA) return 'sea';
    if (h < PL_SEA + 2.2) return 'beach';
    if (ll[0] < -62 || (ll[0] > 60 && lo > -75 && lo < -12) || a > 78) return 'ice';
    if (m.lights > 0.45) return 'city';
    if (m.lights > 0.12) return 'town';
    if (m.desert > 0.35) return 'desert';
    if (m.tundra > 0.4 || a > 64) return 'tundra';
    if (m.mtn > 0.5 && h > 22) return 'rock';
    if (a > 50) return 'taiga';
    if (a < 11) return 'rain';
    if (a < 24) return 'savanna';
    if (m.lights > 0.04) return 'farm';
    return 'forest';
  }
  function hashRand(a, b, c) {
    var s = (Math.imul(a | 0, 73856093) ^ Math.imul(b | 0, 19349663) ^ Math.imul(c | 0, 83492791)) >>> 0;
    return function () { s = (s + 0x6D2B79F5) >>> 0; var t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  // a model into a list of numbers for the land's shader: corners, the face's way, colour, glow. its base sinks a bit
  // into the ground, so on a slope nothing floats
  var LM_CACHE = {};
  function lmFaces(kind) { return LM_CACHE[kind] || (LM_CACHE[kind] = lmModel(kind)); }
  function emitModel(T, kind, base, up, e1, e2, S, rot, tint, glow, drape) {
    var F = lmFaces(kind), cr = Math.cos(rot), sr = Math.sin(rot);
    for (var i = 0; i < F.length; i++) {
      var f = F[i], pts = [];
      for (var j = 0; j < f.p.length; j++) {
        var q = f.p[j], X = (q[0] * cr - q[1] * sr) * S, Y = (q[0] * sr + q[1] * cr) * S, Z = q[2] * S;
        var w = vadd(vadd(vadd(base, e1, X), e2, Y), up, Z);
        if (q[2] <= 0.01) {
          if (drape) { var dd = vnorm(w); w = vscale(dd, plGround(drape, dd) - 0.6 + Z); }
          else w = vadd(w, up, -0.7 * S);
        }
        pts.push(w);
      }
      if (pts.length < 3) continue;
      var n = vnorm(vcross(vadd(pts[1], pts[0], -1), vadd(pts[2], pts[0], -1)));
      if (!isFinite(n.x)) continue;
      // facing out of the model (or up, for its tops)
      var cx = 0, cy = 0, cz = 0; pts.forEach(function (p) { cx += p.x; cy += p.y; cz += p.z; });
      var cen = v3(cx / pts.length, cy / pts.length, cz / pts.length), ax = vadd(base, up, vdot(vadd(cen, base, -1), up)), out = vadd(cen, ax, -1);
      if (Math.abs(vdot(n, up)) > 0.7 ? vdot(n, up) < 0 : vdot(n, out) < 0) n = vscale(n, -1);
      var c = f.c, r = c[0] / 255 * tint[0], g2 = c[1] / 255 * tint[1], b = c[2] / 255 * tint[2], e = f.glow != null ? f.glow : glow;
      for (var k = 1; k < pts.length - 1; k++) [pts[0], pts[k], pts[k + 1]].forEach(function (p) { T.push(p.x, p.y, p.z, n.x, n.y, n.z, r, g2, b, e); });
    }
  }
  function glBuf(T) { var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(T), gl.STATIC_DRAW); return { buf: b, n: T.length / 10 }; }
  function glFree(o) { if (o && o.buf && gl) gl.deleteBuffer(o.buf); if (o && o.ibuf && gl) gl.deleteBuffer(o.ibuf); }

  function patchStart(s) {
    var N = Q === 2 ? 128 : Q === 1 ? 96 : 64, R = 130, up = vnorm(s.p);
    var c = vnorm(vadd(vscale(up, PL_R), s.h, R * 0.3)), t3 = tangents(c), M = N + 1;
    s.pjob = { c: c, e1: t3.e1, e2: t3.e2, N: N, M: M, R: R, row: 0, ps: new Float32Array(M * M * 3), cs: new Float32Array(M * M * 3), es: new Float32Array(M * M), hs: new Float32Array(M * M), phase: 'rows', T: [], life: [] };
  }
  function patchWork(s, until) {
    var J = s.pjob, P = s.P, M = J.M, N = J.N, R = J.R, earth = P.name === 'Earth';
    while (J.phase === 'rows' && J.row < M && performance.now() < until) {
      var i = J.row++;
      for (var j = 0; j < M; j++) {
        var x = -R + 2 * R * i / N, y = -R + 2 * R * j / N, d = vnorm(vadd(vadd(vscale(J.c, PL_R), J.e1, x), J.e2, y));
        // toward its edges the detail fades, so it meets the globe round it without a step
        var ed = Math.max(Math.abs(x), Math.abs(y)) / R, ew = 1 - clamp((ed - 0.6) / 0.4, 0, 1); ew = ew * ew * (3 - 2 * ew);
        var h0 = plHeight(P, d), h = h0 + plDetail(P, d, h0) * ew, col = groundColour(P, d, h), k = i * M + j, rr = PL_R + Math.max(h, PL_SEA - 6);
        var jit = 1 + (0.12 * (0.5 + fbm3(d.x * 400, d.y * 400, d.z * 400, 1) * 0.5) - 0.06) * ew;
        J.ps[k * 3] = d.x * rr; J.ps[k * 3 + 1] = d.y * rr; J.ps[k * 3 + 2] = d.z * rr;
        J.cs[k * 3] = col[0] * jit; J.cs[k * 3 + 1] = col[1] * jit; J.cs[k * 3 + 2] = col[2] * jit; J.hs[k] = h;
        if (earth && h > PL_SEA) { var ll = v2ll(d), m = earthAt(ll[0], ll[1]); J.es[k] = 0.07 + Math.min(1, m.lights * 1.5) * 0.4; }
      }
    }
    if (J.phase === 'rows' && J.row >= M) {
      // the ground's slope: smooth, and rock where it's steep
      var ns = new Float32Array(M * M * 3), ps = J.ps;
      for (var a = 0; a < M; a++) for (var b = 0; b < M; b++) {
        var k0 = a * M + b, ia = Math.min(M - 1, a + 1) * M + b, ib = Math.max(0, a - 1) * M + b, ja = a * M + Math.min(M - 1, b + 1), jb = a * M + Math.max(0, b - 1);
        var ux = ps[ia * 3] - ps[ib * 3], uy = ps[ia * 3 + 1] - ps[ib * 3 + 1], uz = ps[ia * 3 + 2] - ps[ib * 3 + 2], wx = ps[ja * 3] - ps[jb * 3], wy = ps[ja * 3 + 1] - ps[jb * 3 + 1], wz = ps[ja * 3 + 2] - ps[jb * 3 + 2];
        var nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx, px = ps[k0 * 3], py = ps[k0 * 3 + 1], pz = ps[k0 * 3 + 2];
        if (nx * px + ny * py + nz * pz < 0) { nx = -nx; ny = -ny; nz = -nz; }
        var nl = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1, pl = Math.sqrt(px * px + py * py + pz * pz);
        ns[k0 * 3] = nx / nl; ns[k0 * 3 + 1] = ny / nl; ns[k0 * 3 + 2] = nz / nl;
        var steep = 1 - (nx * px + ny * py + nz * pz) / nl / pl;
        if (steep > 0.18 && J.hs[k0] > PL_SEA + 1 && !plGas(P)) {
          var rk = clamp((steep - 0.18) / 0.25, 0, 0.8), c0 = J.cs[k0 * 3], c1 = J.cs[k0 * 3 + 1], c2 = J.cs[k0 * 3 + 2], gy = (c0 + c1 + c2) / 3;
          var tr = earth ? [0.43, 0.39, 0.35] : [gy * 0.78 + c0 * 0.1, gy * 0.74 + c1 * 0.1, gy * 0.72 + c2 * 0.1];
          J.cs[k0 * 3] = c0 + (tr[0] - c0) * rk; J.cs[k0 * 3 + 1] = c1 + (tr[1] - c1) * rk; J.cs[k0 * 3 + 2] = c2 + (tr[2] - c2) * rk;
        }
      }
      var vd = new Float32Array(M * M * 10);
      for (var v = 0; v < M * M; v++) { vd.set([ps[v * 3], ps[v * 3 + 1], ps[v * 3 + 2], ns[v * 3], ns[v * 3 + 1], ns[v * 3 + 2], J.cs[v * 3], J.cs[v * 3 + 1], J.cs[v * 3 + 2], J.es[v]], v * 10); }
      var idx = [], cell = 2 * R / N;
      for (var a2 = 0; a2 < N; a2++) for (var b2 = 0; b2 < N; b2++) {
        var xx = -R + cell * (a2 + 0.5), yy = -R + cell * (b2 + 0.5);
        if (xx * xx + yy * yy > R * R) continue;
        var q0 = a2 * M + b2, q1 = q0 + M, q2 = q0 + 1, q3 = q1 + 1;
        idx.push(q0, q1, q2, q2, q1, q3);
      }
      J.vd = vd; J.idx = new Uint16Array(idx); J.cell = cell;
      J.phase = 'cands';
    }
    if (J.phase === 'cands') {
      // everyday things on a grid fixed to the planet, so they stay put when the patch moves on
      var L = Q === 2 ? 3.2 : Q === 1 ? 3.9 : 4.8, seen = {}, cands = [];
      for (var v2 = 0; v2 < M * M; v2 += 1) {
        var X = J.ps[v2 * 3], Y = J.ps[v2 * 3 + 1], Z = J.ps[v2 * 3 + 2], ln = Math.sqrt(X * X + Y * Y + Z * Z) / PL_R;
        var kx = Math.floor(X / ln / L), ky = Math.floor(Y / ln / L), kz = Math.floor(Z / ln / L), key = kx + ',' + ky + ',' + kz;
        if (seen[key]) continue; seen[key] = 1; cands.push([kx, ky, kz]);
      }
      J.cands = cands; J.ci = 0; J.L = L; J.phase = 'objs';
      // the towns in reach: their buildings
      if (earth && P.places) P.places.forEach(function (pl) {
        if (!pl.town) return;
        var rel = vadd(vscale(pl.d, PL_R), vscale(J.c, PL_R), -1); if (vlen(rel) > R - 8) return;
        var cy = cityOf(P, pl);
        cy.B.forEach(function (bd) {
          var w = vadd(vadd(vscale(pl.d, PL_R), cy.e1, bd.x), cy.e2, bd.y), dd = vnorm(w), gr = plGround(P, dd);
          if (gr <= PL_R + PL_SEA + 0.2) return;
          var tone = bd.tone / 64, kind = bd.h > 2.2 ? 'tower' : 'block';
          emitBox(J.T, vscale(dd, gr - 0.5), dd, cy.e1, cy.e2, bd.w, bd.d, bd.h + 0.5, [0.62 * tone + 0.1, 0.6 * tone + 0.1, 0.58 * tone + 0.12], bd.lit > 0.3 ? 0.25 + bd.lit * 0.5 : 0.05, kind === 'tower');
        });
      });
    }
    while (J.phase === 'objs' && J.ci < J.cands.length && performance.now() < until) {
      var cd = J.cands[J.ci++], rn = hashRand(cd[0], cd[1], cd[2]), L2 = J.L;
      var d2 = vnorm(v3((cd[0] + rn()) * L2, (cd[1] + rn()) * L2, (cd[2] + rn()) * L2));
      var rel2 = vadd(vscale(d2, PL_R), vscale(J.c, PL_R), -1), tx = vdot(rel2, J.e1), ty = vdot(rel2, J.e2);
      if (tx * tx + ty * ty > R * R * 0.94) continue;
      placeThing(J, P, d2, rn, earth);
    }
    if (J.phase === 'objs' && J.ci >= J.cands.length) J.phase = 'done';
  }
  // a box standing on the ground (a building): its walls and a roof, flat or pointed
  function emitBox(T, base, up, e1, e2, w, dp, h, col, glow, spire) {
    var hw = w / 2, hd = dp / 2;
    function P3(x, y, z) { return vadd(vadd(vadd(base, e1, x), e2, y), up, z); }
    function quad(a, b, c, d, n, cc, e) { [a, b, c, a, c, d].forEach(function (p) { T.push(p.x, p.y, p.z, n.x, n.y, n.z, cc[0], cc[1], cc[2], e); }); }
    var c1 = P3(-hw, -hd, 0), c2 = P3(hw, -hd, 0), c3 = P3(hw, hd, 0), c4 = P3(-hw, hd, 0), t1 = P3(-hw, -hd, h), t2 = P3(hw, -hd, h), t3 = P3(hw, hd, h), t4 = P3(-hw, hd, h);
    var m1 = vscale(e2, -1), m2 = e1, m3 = e2, m4 = vscale(e1, -1);
    quad(c1, c2, t2, t1, m1, col, glow); quad(c2, c3, t3, t2, m2, col, glow); quad(c3, c4, t4, t3, m3, col, glow); quad(c4, c1, t1, t4, m4, col, glow);
    var roof = [col[0] * 0.85, col[1] * 0.85, col[2] * 0.85];
    if (spire) { var tp = P3(0, 0, h + Math.min(w, dp) * 0.8); [[t1, t2, m1], [t2, t3, m2], [t3, t4, m3], [t4, t1, m4]].forEach(function (q) { var n = vnorm(vadd(q[2], up, 0.6)); [q[0], q[1], tp].forEach(function (p) { T.push(p.x, p.y, p.z, n.x, n.y, n.z, roof[0], roof[1], roof[2], 0.02); }); }); }
    else quad(t1, t2, t3, t4, up, roof, glow * 0.3);
  }
  // one spot on the grid: what's there, if anything, by where it is
  function placeThing(J, P, d, rn, earth) {
    var h0 = plHeight(P, d), h = h0 + plDetail(P, d, h0), t3 = tangents(d), rot = rn() * 6.283, gr = PL_R + Math.max(h, PL_SEA), base = vscale(d, gr - 0.25);
    var tint = [0.85 + rn() * 0.3, 0.85 + rn() * 0.3, 0.85 + rn() * 0.3], p = rn(), T = J.T;
    function put(kind, S, glow) { emitModel(T, kind, base, d, t3.e1, t3.e2, S, rot, tint, glow || 0); }
    if (plGas(P)) return;
    if (!earth) {
      // rock and ice: boulders, a few big, and on topic planets their trees
      if (h <= PL_SEA) return;
      if (!P.look && P.bio && p < 0.35 && h < P.bio.snow) { var pal = P.bio.pal[2]; tint = [pal[0] * 1.6, pal[1] * 1.6, pal[2] * 1.6]; put(rn() < 0.5 ? 'conifer' : 'broadleaf', 0.7 + rn() * 0.7); return; }
      if (p < 0.3) { var gc = groundColour(P, d, h); tint = [gc[0] * 1.9 + 0.12, gc[1] * 1.9 + 0.12, gc[2] * 1.9 + 0.12]; put(P.name === 'Europa' || P.name === 'Enceladus' ? 'shard' : 'boulder', 0.35 + Math.pow(rn(), 3) * 1.6); }
      return;
    }
    var ll = v2ll(d), m = earthAt(ll[0], ll[1]), k = earthKind(ll, m, h);
    if (k === 'sea') {
      // life at sea: whales out deep, boats nearer the coasts and the cities
      if (p < 0.012) J.life.push({ d: d, kind: 'whale', ph: rn() * 6.283 });
      else if (p < 0.03 + m.lights * 0.2) J.life.push({ d: d, kind: 'boat', ph: rn() * 6.283 });
      return;
    }
    if (k === 'beach') { if (p < 0.025) put('lighthouse', 0.8, 0); else if (p < 0.12 && Math.abs(ll[0]) < 30) put('palm', 0.8 + rn() * 0.4); return; }
    if (k === 'ice') { if (p < 0.08) put('shard', 0.5 + rn()); return; }
    if (p < 0.006) J.life.push({ d: d, kind: 'birds', ph: rn() * 6.283 });
    switch (k) {
      case 'city': if (p < 0.02) put('stadium', 0.9, 0.15); else if (p < 0.05) put('runway', 1.1, 0.2); else if (p < 0.5) put(rn() < 0.5 ? 'block' : 'tower', 0.5 + rn() * 0.5, 0.35); break;
      case 'town': if (p < 0.4) put('house', 0.45 + rn() * 0.25, 0.2); else if (p < 0.55) put('broadleaf', 0.8); else if (p < 0.6) put('church', 0.6, 0.1); else if (p < 0.62) put('stadium', 0.7, 0.1); break;
      case 'farm': if (p < 0.4) put('field', 1.3 + rn() * 0.5); else if (p < 0.47) put('house', 0.45, 0.15); else if (p < 0.52) put('turbine', 0.9); else if (p < 0.54) put('windmill', 0.7); else if (p < 0.7) put('broadleaf', 0.7 + rn() * 0.4); break;
      case 'forest': if (p < 0.75) put('broadleaf', 0.8 + rn() * 0.7); else if (p < 0.78) put('house', 0.4, 0.15); break;
      case 'taiga': if (p < 0.8) put('conifer', 0.8 + rn() * 0.7); else if (p < 0.84) put('boulder', 0.4); break;
      case 'rain': if (p < 0.85) put(rn() < 0.3 ? 'palm' : 'broadleaf', 1 + rn() * 0.8); break;
      case 'savanna': if (p < 0.25) put('acacia', 0.8 + rn() * 0.5); else if (p < 0.27) put('hut', 0.5, 0.1); else if (p < 0.3) J.life.push({ d: d, kind: 'herd', ph: rn() * 6.283 }); break;
      case 'desert': if (p < 0.1) put('boulder', 0.4 + rn() * 0.8); else if (p < 0.14) put(Math.abs(ll[1] + 110) < 20 ? 'cactus' : 'dune', 0.9 + rn()); break;
      case 'tundra': if (p < 0.15) put('boulder', 0.3 + rn() * 0.6); else if (p < 0.2) put('conifer', 0.5); else if (p < 0.21) J.life.push({ d: d, kind: 'herd', ph: rn() * 6.283 }); break;
      case 'rock': if (p < 0.25) put('boulder', 0.4 + rn() * 1.2); else if (p < 0.3) put('conifer', 0.6); break;
    }
  }
  function patchSwap(s) {
    var J = s.pjob, old = s.patch;
    var gnd = { buf: gl.createBuffer(), ibuf: gl.createBuffer(), n: J.idx.length };
    gl.bindBuffer(gl.ARRAY_BUFFER, gnd.buf); gl.bufferData(gl.ARRAY_BUFFER, J.vd, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gnd.ibuf); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, J.idx, gl.STATIC_DRAW);
    var np = { c: J.c, R: J.R, gnd: gnd, things: J.T.length ? glBuf(J.T) : null, life: J.life.slice(0, 70), hole: Math.cos(Math.atan((J.R - 3 * J.cell) / PL_R)), t0: performance.now(), k: RM ? 1 : 0 };
    if (!old) s.patch = np;
    else { if (s.patchIn) { glFree(s.patchIn.gnd); glFree(s.patchIn.things); } s.patchIn = np; }
    s.pjob = null;
  }
  function patchTick(s) {
    var P = s.P; if (!P || plGas(P)) return;
    var up = vnorm(s.p), ag = vlen(s.p) - plGround(P, up);
    if (ag > 320) return;
    // fading in: the old one goes once the new one is all there
    var now = performance.now();
    if (s.patch && s.patch.k < 1) s.patch.k = Math.min(1, (now - s.patch.t0) / 900);
    if (s.patchIn) {
      s.patchIn.k = Math.min(1, (now - s.patchIn.t0) / 900);
      if (s.patchIn.k >= 1) { glFree(s.patch.gnd); glFree(s.patch.things); s.patch = s.patchIn; s.patchIn = null; }
    }
    if (!s.pjob && !s.patchIn) {
      var want = vnorm(vadd(vscale(up, PL_R), s.h, 130 * 0.3));
      if (!s.patch || s.patchStale || Math.acos(clamp(vdot(want, s.patch.c), -1, 1)) * PL_R > 130 * 0.3) { s.patchStale = false; patchStart(s); }
    }
    if (s.pjob) { patchWork(s, performance.now() + (s.patch ? 5 : 40)); if (s.pjob.phase === 'done') patchSwap(s); }
  }
  function patchFree(s) { if (s && s.patchIn) { glFree(s.patchIn.gnd); glFree(s.patchIn.things); s.patchIn = null; } if (s && s.patch) { glFree(s.patch.gnd); glFree(s.patch.things); s.patch = null; } if (s) s.pjob = null; if (s && s.lifeBuf) { gl.deleteBuffer(s.lifeBuf); s.lifeBuf = null; } }
  // life, moving: made again each frame from the patch's spots
  function lifeData(s, Tm) {
    var P = s.P, T = [], L = s.patch ? s.patch.life : [];
    L.forEach(function (o) {
      var t3 = tangents(o.d), tint = [1, 1, 1];
      if (o.kind === 'herd') {
        var a = Tm * 0.03 + o.ph, cc = vnorm(vadd(vadd(vscale(o.d, PL_R), t3.e1, Math.cos(a) * 4), t3.e2, Math.sin(a) * 4));
        for (var i = 0; i < 7; i++) {
          var ox = Math.cos(i * 2.4) * (0.6 + i * 0.25), oy = Math.sin(i * 2.4) * (0.6 + i * 0.25), dd = vnorm(vadd(vadd(vscale(cc, PL_R), t3.e1, ox), t3.e2, oy));
          emitModel(T, 'beast', vscale(dd, plGround(P, dd) - 0.05), dd, t3.e1, t3.e2, 0.35, a + 1.57 + Math.sin(Tm + i) * 0.2, [0.9, 0.8, 0.7], 0);
        }
      } else if (o.kind === 'whale') {
        var u = (Tm * 0.08 + o.ph) % 6.283, a2 = Tm * 0.02 + o.ph, dw = vnorm(vadd(vadd(vscale(o.d, PL_R), t3.e1, Math.cos(a2) * 6), t3.e2, Math.sin(a2) * 6)), z = Math.sin(u) * 0.7 - 0.35;
        emitModel(T, 'whale', vscale(dw, PL_R + PL_SEA + z), dw, t3.e1, t3.e2, 0.6, a2 + 1.57, tint, 0);
        if (Math.sin(u) > 0.6) emitModel(T, 'spout', vscale(dw, PL_R + PL_SEA + z + 0.4), dw, t3.e1, t3.e2, 0.5 + (Math.sin(u) - 0.6), 0, tint, 0.1);
      } else if (o.kind === 'boat') {
        var a3 = Tm * 0.015 + o.ph, db = vnorm(vadd(vadd(vscale(o.d, PL_R), t3.e1, Math.cos(a3) * 10), t3.e2, Math.sin(a3) * 10));
        emitModel(T, 'boat', vscale(db, PL_R + PL_SEA + 0.05), db, t3.e1, t3.e2, 0.55, a3 + 1.57 + Math.sin(Tm * 0.7 + o.ph) * 0.05, tint, 0.15);
      } else if (o.kind === 'birds') {
        var a4 = Tm * 0.06 + o.ph, ch = vnorm(vadd(vadd(vscale(o.d, PL_R), t3.e1, Math.cos(a4) * 9), t3.e2, Math.sin(a4) * 9)), alt = plGround(P, ch) + 9 + Math.sin(Tm * 0.3 + o.ph) * 2;
        for (var b = 0; b < 9; b++) {
          var row = Math.ceil(b / 2), side = b % 2 ? 1 : -1, fl = Math.sin(Tm * 8 + b) * 0.25;
          var off = vadd(vscale(t3.e1, -Math.sin(a4) * -row * 0.9 + Math.cos(a4) * side * row * 0.7), t3.e2, Math.cos(a4) * -row * 0.9 + Math.sin(a4) * side * row * 0.7);
          var pb = vadd(vscale(ch, alt + fl * 0.3), off, 1);
          emitModel(T, fl > 0 ? 'bird' : 'bird2', pb, ch, t3.e1, t3.e2, 0.35, a4 + 1.57, [0.35, 0.35, 0.38], 0);
        }
      }
    });
    return T;
  }
  // the landmarks: built once per planet, into the land's own drawing
  function lmGL(P) {
    if (P.lmGL !== undefined) return P.lmGL;
    var T = [];
    lmBuild(P).forEach(function (m) { emitModel(T, m.kind, m.o, m.up, m.e1, m.e2, m.S, m.rot, m.tint || [1, 1, 1], m.glow || 0, P); });
    return (P.lmGL = T.length ? glBuf(T) : null);
  }
  // draws it all, right after the land
  function nearDraw(s, U, Tm) {
    var P = s.P;
    gl.uniform3f(U.uO, 0, 0, 0); gl.uniform1f(U.uS, 1); gl.uniform1f(U.uMode, 0); gl.uniform1f(U.uAir, 1);
    if (U.uHole) gl.uniform4f(U.uHole, 0, 0, 0, 0);
    [s.patch, s.patchIn].forEach(function (pt) {
      if (!pt) return;
      if (U.uDis) gl.uniform1f(U.uDis, pt.k == null ? 1 : pt.k);
      gl.bindBuffer(gl.ARRAY_BUFFER, pt.gnd.buf); plAttrib(plProg); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, pt.gnd.ibuf);
      gl.drawElements(gl.TRIANGLES, pt.gnd.n, gl.UNSIGNED_SHORT, 0);
      if (pt.things) {
        // (planets-steady) the old ground's things go pixel for pixel as the new one's come, so the same tree in both
        // never blinks, and each thins out toward its ground's edge
        if (U.uDis) gl.uniform1f(U.uDis, pt === s.patch && s.patchIn ? -1 - s.patchIn.k : pt.k == null ? 1 : pt.k);
        if (U.uEdge) gl.uniform4f(U.uEdge, pt.c.x, pt.c.y, pt.c.z, PL_R / pt.R);
        gl.bindBuffer(gl.ARRAY_BUFFER, pt.things.buf); plAttrib(plProg); gl.drawArrays(gl.TRIANGLES, 0, pt.things.n);
        if (U.uEdge) gl.uniform4f(U.uEdge, 0, 0, 0, 0);
      }
    });
    if (U.uDis) gl.uniform1f(U.uDis, 1);
    if (s.patch) {
      var LT = lifeData(s, Tm);
      if (LT.length) {
        if (!s.lifeBuf) s.lifeBuf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, s.lifeBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(LT), gl.DYNAMIC_DRAW); plAttrib(plProg); gl.drawArrays(gl.TRIANGLES, 0, LT.length / 10);
      }
    }
    var lm = lmGL(P);
    if (lm) { gl.bindBuffer(gl.ARRAY_BUFFER, lm.buf); plAttrib(plProg); gl.drawArrays(gl.TRIANGLES, 0, lm.n); }
  }

  // ---------- small screens: the controls first; the slider, the hint, the map and the speed only where there's room
  // for them, each skipped while it would cover something before it ----------
  var ROOM_KEEP = ['find', 'settingsBtn', 'soundBtn', 'radioBox', 'settings', 'stick', 'thrust', 'brake', 'say', 'panel', 'meet', 'travel', 'route', 'warn', 'results'];
  var ROOM_MAYBE = ['tip'];
  function roomFor() {
    var taken = [];
    function box(el) {
      if (!el || el.hidden) return null;
      var cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.opacity === '0') return null;
      var r = el.getBoundingClientRect();
      return r.width && r.height ? r : null;
    }
    function hits(a, b) { return a.left < b.right - 2 && b.left < a.right - 2 && a.top < b.bottom - 2 && b.top < a.bottom - 2; }
    ROOM_KEEP.forEach(function (id) { var el = document.getElementById(id); if (el && el.classList.contains('no-room')) return; var r = box(el); if (r) taken.push(r); });
    ROOM_MAYBE.forEach(function (id) {
      var el = document.getElementById(id); if (!el) return;
      var r = box(el);
      if (!r) { el.classList.remove('no-room'); return; }
      // the tip has words in it: an empty one takes no room
      if (id === 'tip' && !el.textContent.trim()) { el.classList.remove('no-room'); return; }
      var no = taken.some(function (t) { return hits(r, t); });
      el.classList.toggle('no-room', no);
      if (!no) taken.push(r);
    });
  }
  setInterval(roomFor, 400);
  addEventListener('resize', roomFor);

  // ---------- landmarks: low-poly models standing on the ground, lit by the sun like the land. the famous ones their
  // own shape, the rest one by what they are; our planets and moons their real ones; a channel's planet its regions,
  // each a structure from its words. all of them, as far as they can be seen; their names only up close ----------
  var LM_C = { stone: [196, 184, 160], sand: [214, 186, 128], white: [236, 234, 226], iron: [120, 92, 70], green: [96, 160, 140],
    gold: [232, 190, 80], red: [190, 70, 50], rust: [184, 98, 60], dark: [70, 72, 82], snow: [240, 244, 250], rock: [128, 116, 104],
    grass: [92, 140, 70], water: [70, 140, 210], turq: [80, 200, 200], wood: [120, 84, 56], leaf: [70, 120, 60], glass: [150, 190, 220],
    roof: [150, 60, 50], lava: [255, 110, 40], ice: [190, 225, 245], pink: [230, 150, 170] };
  function lmModel(kind) {
    var F = [];
    function face(pts, c) { F.push({ p: pts, c: LM_C[c] || c }); }
    // an n-sided frustum standing at (x, y) from z0, radius r0 at the bottom, r1 at the top
    function fr(x, y, z0, r0, r1, h, n, c, top, rot) {
      rot = rot || 0;
      for (var i = 0; i < n; i++) {
        var a = rot + i / n * 6.283, b = rot + (i + 1) / n * 6.283;
        var p = [[x + Math.cos(a) * r0, y + Math.sin(a) * r0, z0], [x + Math.cos(b) * r0, y + Math.sin(b) * r0, z0]];
        if (r1 > 0.001) face(p.concat([[x + Math.cos(b) * r1, y + Math.sin(b) * r1, z0 + h], [x + Math.cos(a) * r1, y + Math.sin(a) * r1, z0 + h]]), c);
        else face(p.concat([[x, y, z0 + h]]), c);
      }
      if (r1 > 0.001) { var cap = []; for (var j = n - 1; j >= 0; j--) cap.push([x + Math.cos(rot + j / n * 6.283) * r1, y + Math.sin(rot + j / n * 6.283) * r1, z0 + h]); cap.reverse(); face(cap, top || c); }
    }
    function box(x, y, z0, w, d, h, c, top) { fr(x, y, z0, Math.SQRT1_2 * w, Math.SQRT1_2 * w, h, 4, c, top, 0.785); if (d !== w) scaleY(F.length - 5, d / w, y); }
    function scaleY(from, k, y) { for (var i = from; i < F.length; i++) F[i].p.forEach(function (q) { q[1] = y + (q[1] - y) * k; }); }
    // a gable roof over a w × d rectangle
    function gable(x, y, z0, w, d, h, c) {
      var a = [x - w / 2, y - d / 2, z0], b = [x + w / 2, y - d / 2, z0], cc = [x + w / 2, y + d / 2, z0], e = [x - w / 2, y + d / 2, z0];
      var r1 = [x - w / 2, y, z0 + h], r2 = [x + w / 2, y, z0 + h];
      face([a, b, r2, r1], c); face([cc, e, r1, r2], c); face([b, cc, r2], c); face([e, a, r1], c);
    }
    function dome(x, y, z0, r, c) { fr(x, y, z0, r, r * 0.87, r * 0.5, 10, c); fr(x, y, z0 + r * 0.5, r * 0.87, r * 0.5, r * 0.37, 10, c); fr(x, y, z0 + r * 0.87, r * 0.5, 0, r * 0.25, 10, c); }
    function peak(x, y, r, h, snow) { fr(x, y, 0, r, r * 0.35, h * 0.62, 7, 'rock'); fr(x, y, h * 0.62, r * 0.35, 0, h * 0.38, 7, snow ? 'snow' : 'rock'); }
    switch (kind) {
      case 'pyramids': fr(0, 0, 0, 3, 0, 3.2, 4, 'sand', 0, 0.785); fr(4.2, 3, 0, 2.6, 0, 2.8, 4, 'sand', 0, 0.785); fr(7, 5.6, 0, 1.4, 0, 1.5, 4, 'sand', 0, 0.785); break;
      case 'eiffel': fr(0, 0, 0, 2.4, 1.2, 2.2, 4, 'iron', 0, 0.785); box(0, 0, 2.2, 2, 2, 0.25, 'iron'); fr(0, 0, 2.45, 1.1, 0.5, 2.6, 4, 'iron', 0, 0.785); box(0, 0, 5.05, 0.9, 0.9, 0.2, 'iron'); fr(0, 0, 5.25, 0.45, 0.12, 2.6, 4, 'iron', 0, 0.785); fr(0, 0, 7.85, 0.12, 0, 0.9, 4, 'iron'); break;
      case 'liberty': box(0, 0, 0, 3, 3, 0.6, 'stone'); box(0, 0, 0.6, 1.8, 1.8, 2, 'stone'); fr(0, 0, 2.6, 0.75, 0.45, 2.4, 8, 'green'); box(0, 0, 5, 0.5, 0.5, 0.6, 'green'); fr(0, 0, 5.6, 0.45, 0, 0.35, 7, 'green'); box(0.45, 0, 4.4, 0.25, 0.25, 2.2, 'green'); fr(0.45, 0, 6.6, 0.25, 0.32, 0.35, 6, 'gold'); break;
      case 'colosseum': for (var i = 0; i < 20; i++) { var a = i / 20 * 6.283, b = (i + 1) / 20 * 6.283, h = i > 13 ? 1.1 : 1.9, R = 3.4, r = 2.4, ex = 1.25;
        var o1 = [Math.cos(a) * R * ex, Math.sin(a) * R, 0], o2 = [Math.cos(b) * R * ex, Math.sin(b) * R, 0], i1 = [Math.cos(a) * r * ex, Math.sin(a) * r, 0], i2 = [Math.cos(b) * r * ex, Math.sin(b) * r, 0];
        face([o1, o2, [o2[0], o2[1], h], [o1[0], o1[1], h]], 'stone'); face([i2, i1, [i1[0], i1[1], h], [i2[0], i2[1], h]], 'sand'); face([[o1[0], o1[1], h], [o2[0], o2[1], h], [i2[0], i2[1], h], [i1[0], i1[1], h]], 'stone'); } break;
      case 'wall': for (var w = 0; w < 9; w++) { var wx = w * 2 - 8, wy = Math.sin(w * 1.3) * 1.4; box(wx, wy, 0, 2.1, 0.5, 0.8, 'stone'); if (w % 3 === 0) box(wx, wy, 0, 0.9, 0.9, 1.5, 'stone'); } break;
      case 'taj': box(0, 0, 0, 7, 7, 0.4, 'white'); box(0, 0, 0.4, 3.6, 3.6, 2.4, 'white'); fr(0, 0, 2.8, 1.3, 1.3, 0.5, 10, 'white'); dome(0, 0, 3.3, 1.6, 'white'); fr(0, 0, 5, 0.08, 0, 0.7, 4, 'gold');
        [[-3, -3], [3, -3], [3, 3], [-3, 3]].forEach(function (q) { fr(q[0], q[1], 0.4, 0.28, 0.22, 3.4, 6, 'white'); dome(q[0], q[1], 3.8, 0.3, 'white'); }); break;
      case 'temple': box(0, 0, 0, 6.4, 3.8, 0.5, 'stone'); for (var cx = 0; cx < 7; cx++) [-1.4, 1.4].forEach(function (cy) { box(-2.7 + cx * 0.9, cy, 0.5, 0.32, 0.32, 1.7, 'white'); }); box(0, 0, 2.2, 6.2, 3.4, 0.3, 'white'); gable(0, 0, 2.5, 6.2, 3.4, 0.8, 'stone'); break;
      case 'steps': for (var s = 0; s < 5; s++) box(0, 0, s * 0.8, 6 - s * 1.1, 6 - s * 1.1, 0.8, s % 2 ? 'stone' : 'sand'); box(0, 0, 4, 1.4, 1.4, 1.1, 'stone'); gable(0, 0, 5.1, 1.5, 1.5, 0.5, 'roof'); break;
      case 'angkor': for (var s2 = 0; s2 < 3; s2++) box(0, 0, s2 * 0.7, 7 - s2 * 1.8, 7 - s2 * 1.8, 0.7, 'stone'); fr(0, 0, 2.1, 1, 0, 3.4, 8, 'stone'); [[-1.7, -1.7], [1.7, -1.7], [1.7, 1.7], [-1.7, 1.7]].forEach(function (q) { fr(q[0], q[1], 1.4, 0.6, 0, 2.4, 8, 'stone'); }); break;
      case 'machu': for (var m = 0; m < 6; m++) box(-1 + m * 0.3, 0, m * 0.4, 6 - m * 0.7, 4 - m * 0.4, 0.4, 'grass'); box(0, 0, 2.4, 1.8, 1.2, 0.5, 'stone'); fr(3.5, 3, 0, 2.4, 0.3, 5, 7, 'leaf'); break;
      case 'christ': peak(0, 0, 3.2, 3.4, false); box(0, 0, 3.3, 0.4, 0.4, 1.8, 'white'); box(0, 0, 4.6, 2, 0.28, 0.28, 'white'); box(0, 0, 5.1, 0.32, 0.32, 0.32, 'white'); break;
      case 'opera': box(0, 0, 0, 6, 3, 0.5, 'stone'); [[-2, 1.3], [-0.3, 1.6], [1.5, 1.2]].forEach(function (q) { var x = q[0], h = q[1] * 1.6; face([[x - 0.9, -1, 0.5], [x + 0.9, -1, 0.5], [x + 0.4, 0, 0.5 + h]], 'white'); face([[x + 0.9, 1, 0.5], [x - 0.9, 1, 0.5], [x + 0.4, 0, 0.5 + h]], 'white'); face([[x - 0.9, 1, 0.5], [x - 0.9, -1, 0.5], [x + 0.4, 0, 0.5 + h]], 'white'); }); break;
      case 'clock': box(0, 0, 0, 1.2, 1.2, 5.4, 'sand'); box(0, 0, 5.4, 1.4, 1.4, 0.9, 'gold'); fr(0, 0, 6.3, 1, 0, 1.4, 4, 'dark', 0, 0.785); break;
      case 'needle': fr(0, 0, 0, 0.7, 0.35, 6, 6, 'white'); fr(0, 0, 6, 1.4, 1.6, 0.5, 10, 'white'); fr(0, 0, 6.5, 1.6, 0.6, 0.3, 10, 'white'); fr(0, 0, 6.8, 0.12, 0, 1.6, 4, 'white'); break;
      case 'pisa': fr(0, 0, 0, 0.9, 0.9, 4.6, 10, 'white'); fr(0, 0, 4.6, 0.7, 0.7, 0.6, 10, 'white'); F.forEach(function (f) { f.p.forEach(function (q) { q[0] += q[2] * 0.09; }); }); break;
      case 'skyscraper': fr(0, 0, 0, 1.4, 1, 4, 6, 'glass'); fr(0, 0, 4, 1, 0.6, 3.5, 6, 'glass'); fr(0, 0, 7.5, 0.6, 0.25, 3, 6, 'glass'); fr(0, 0, 10.5, 0.2, 0, 2.2, 4, 'glass'); break;
      case 'twins': fr(-1.3, 0, 0, 0.9, 0.6, 6.5, 8, 'glass'); fr(1.3, 0, 0, 0.9, 0.6, 6.5, 8, 'glass'); fr(-1.3, 0, 6.5, 0.6, 0, 1.4, 8, 'glass'); fr(1.3, 0, 6.5, 0.6, 0, 1.4, 8, 'glass'); box(0, 0, 3.2, 1.8, 0.4, 0.3, 'glass'); break;
      case 'bridge': box(0, 0, 0.6, 12, 0.9, 0.25, 'red'); [-3.6, 3.6].forEach(function (x) { box(x, 0, 0, 0.5, 1.2, 4, 'red'); box(x, 0, 3.2, 0.5, 1.2, 0.2, 'red'); }); [-1, 1].forEach(function (k) { face([[-6, k * 0.45, 0.85], [-3.6, k * 0.45, 4], [-3.6, k * 0.45, 3.85]], 'red'); face([[-3.6, k * 0.45, 4], [0, k * 0.45, 1.2], [3.6, k * 0.45, 4]], 'red'); face([[3.6, k * 0.45, 4], [6, k * 0.45, 0.85], [3.6, k * 0.45, 3.85]], 'red'); }); break;
      case 'castle': box(0, 0, 0, 4, 3, 2.4, 'white'); gable(0, 0, 2.4, 4, 3, 1.2, 'roof'); [[-2, -1.5], [2, -1.5], [2, 1.5], [-2, 1.5]].forEach(function (q, i) { fr(q[0], q[1], 0, 0.6, 0.6, i === 1 ? 4.2 : 3.2, 8, 'white'); fr(q[0], q[1], i === 1 ? 4.2 : 3.2, 0.75, 0, 1.4, 8, 'roof'); }); break;
      case 'pagoda': box(0, 0, 0, 5, 5, 0.5, 'stone'); for (var p = 0; p < 4; p++) { box(0, 0, 0.5 + p * 1.2, 3.2 - p * 0.55, 3.2 - p * 0.55, 0.8, 'red'); fr(0, 0, 1.3 + p * 1.2, 2.9 - p * 0.5, 1.6 - p * 0.4, 0.4, 4, 'roof', 0, 0.785); } break;
      case 'mosque': box(0, 0, 0, 5, 5, 1.6, 'sand'); dome(0, 0, 1.6, 2, 'sand'); fr(0, 0, 3.6, 0.06, 0, 0.6, 4, 'gold'); [[-2.6, -2.6], [2.6, 2.6]].forEach(function (q) { fr(q[0], q[1], 0, 0.3, 0.22, 4.4, 6, 'sand'); fr(q[0], q[1], 4.4, 0.28, 0, 0.8, 6, 'sand'); }); break;
      case 'spires': box(0, 0, 0, 5, 3, 2.2, 'sand'); [[-1.6, -1], [-0.5, -1.2], [0.6, -1.2], [1.7, -1], [0, 1]].forEach(function (q, i) { fr(q[0], q[1], 1, 0.45, 0, i === 4 ? 6 : 4.6, 8, 'sand'); }); break;
      case 'henge': for (var hh = 0; hh < 12; hh++) { var ha = hh / 12 * 6.283; box(Math.cos(ha) * 3, Math.sin(ha) * 3, 0, 0.5, 0.35, 1.7, 'rock'); if (hh % 2 === 0) box(Math.cos(ha + 0.26) * 3, Math.sin(ha + 0.26) * 3, 1.7, 1.4, 0.4, 0.3, 'rock'); } break;
      case 'heads': for (var hd = 0; hd < 5; hd++) { box(hd * 1.3 - 2.6, 0, 0, 0.8, 0.6, 1.2, 'rock'); box(hd * 1.3 - 2.6, 0, 1.2, 0.7, 0.75, 1, 'rock'); box(hd * 1.3 - 2.6, 0.45, 1.5, 0.2, 0.3, 0.5, 'rock'); } break;
      case 'peak': peak(0, 0, 3.6, 5.5, true); break;
      case 'mesa': fr(0, 0, 0, 3.6, 2.8, 2.6, 7, 'rock', 'grass'); break;
      case 'volcano': fr(0, 0, 0, 4, 1, 3.2, 9, 'dark'); fr(0, 0, 3.2, 1, 0.5, -0.4, 9, 'lava'); break;
      case 'falls': box(0, 1, 0, 6, 1.5, 3, 'rock', 'grass'); face([[2.4, 0.24, 3], [-2.4, 0.24, 3], [-2.6, -0.4, 0.1], [2.6, -0.4, 0.1]], 'white'); fr(0, -1.6, 0, 2.8, 2.6, 0.08, 10, 'water'); break;
      case 'lake': fr(0, 0, 0, 3.4, 3.4, 0.06, 12, 'water'); break;
      case 'salt': fr(0, 0, 0, 3.6, 3.6, 0.05, 12, 'white'); break;
      case 'canyon': for (var cn = 0; cn < 5; cn++) { box(cn * 1.5 - 3, 1.5, 0, 1.4, 1.6, 1.6 + (cn % 2) * 0.8, 'rust', 'rust'); box(cn * 1.5 - 3, -1.5, 0, 1.4, 1.6, 1.3 + ((cn + 1) % 2) * 0.9, 'rust', 'rust'); } break;
      case 'reef': for (var rf = 0; rf < 9; rf++) fr(Math.cos(rf * 2.4) * rf * 0.45, Math.sin(rf * 2.4) * rf * 0.45, 0, 0.6, 0.5, 0.15 + (rf % 3) * 0.08, 6, ['turq', 'pink', 'gold'][rf % 3]); break;
      case 'hole': fr(0, 0, 0, 3, 3, 0.05, 12, 'turq'); fr(0, 0, 0.05, 1.6, 1.6, 0.03, 12, [20, 40, 120]); break;
      case 'rock': fr(0, 0, 0, 3.4, 2.6, 1.5, 9, 'rust'); break;
      case 'tree': fr(0, 0, 0, 0.5, 0.35, 3, 6, 'wood'); fr(0, 0, 2.4, 1.6, 0, 3.4, 7, 'leaf'); break;
      case 'dragon': fr(0, 0, 0, 0.3, 0.25, 1.8, 6, 'wood'); fr(0, 0, 1.8, 0.6, 2.2, 0.8, 8, 'leaf'); break;
      case 'savanna': [[0, 0], [2.2, 1], [-2, 1.4], [1, -2]].forEach(function (q) { fr(q[0], q[1], 0, 0.15, 0.12, 1.4, 5, 'wood'); fr(q[0], q[1], 1.4, 1, 1.2, 0.3, 7, 'leaf'); }); break;
      case 'rocket': box(0, 0, 0, 3, 3, 0.3, 'dark'); box(-1.1, 0, 0.3, 0.6, 0.6, 5.2, 'red'); fr(0.6, 0, 0.3, 0.55, 0.55, 4.2, 8, 'white'); fr(0.6, 0, 4.5, 0.55, 0, 1.2, 8, 'white'); break;
      case 'geyser': fr(0, 0, 0, 2, 0.6, 0.5, 8, 'stone'); fr(0, 0, 0.5, 0.35, 0.7, 3.6, 7, 'white'); break;
      case 'ice': for (var ic = 0; ic < 6; ic++) box(ic * 0.9 - 2.2, (ic % 2) * 0.8, 0, 1, 1.2, 1 + (ic % 3) * 0.6, 'ice'); break;
      case 'cliff': box(0, 0, 0, 7, 1.4, 2.6, 'rock', 'grass'); break;
      case 'columns': for (var cl = 0; cl < 14; cl++) fr((cl % 5) * 0.95 - 2, Math.floor(cl / 5) * 0.85 - 0.8, 0, 0.5, 0.5, 0.4 + ((cl * 7) % 5) * 0.3, 6, 'dark'); break;
      case 'rings': [3.4, 2.4, 1.4].forEach(function (r, i) { fr(0, 0, i * 0.02, r, r, 0.04, 14, ['rust', 'sand', 'dark'][i]); }); break;
      case 'letters': for (var lt = 0; lt < 9; lt++) box(lt * 0.9 - 3.6, 0, 1.2 + lt * 0.05, 0.6, 0.12, 0.9, 'white'); fr(0, 1.5, 0, 4.6, 1.4, 1.3, 7, 'grass'); break;
      case 'cave': fr(0, 0, 0, 2.6, 1.2, 0.8, 8, 'rock'); fr(0, 0, 0.8, 1.2, 1, -0.6, 8, [20, 20, 24]); break;
      case 'lander': box(0, 0, 0.7, 1.4, 1.4, 0.9, 'gold'); fr(0, 0, 1.6, 0.6, 0.4, 0.6, 6, 'white'); [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (q) { box(q[0] * 0.9, q[1] * 0.9, 0, 0.12, 0.12, 0.8, 'white'); }); box(2, 0, 0, 0.06, 0.06, 1.8, 'white'); box(2.35, 0, 1.4, 0.7, 0.04, 0.4, 'red'); break;
      case 'crater': for (var cr = 0; cr < 14; cr++) { var c1 = cr / 14 * 6.283, c2 = (cr + 1) / 14 * 6.283; face([[Math.cos(c1) * 3.4, Math.sin(c1) * 3.4, 0], [Math.cos(c2) * 3.4, Math.sin(c2) * 3.4, 0], [Math.cos(c2) * 2.8, Math.sin(c2) * 2.8, 0.7], [Math.cos(c1) * 2.8, Math.sin(c1) * 2.8, 0.7]], 'rock'); face([[Math.cos(c2) * 2.2, Math.sin(c2) * 2.2, -0.2], [Math.cos(c1) * 2.2, Math.sin(c1) * 2.2, -0.2], [Math.cos(c1) * 2.8, Math.sin(c1) * 2.8, 0.7], [Math.cos(c2) * 2.8, Math.sin(c2) * 2.8, 0.7]], 'dark'); } break;
      case 'trench': for (var tr = 0; tr < 6; tr++) { box(tr * 1.6 - 4, 1.6, 0, 1.5, 1.2, 1.2 + (tr % 2) * 0.6, 'rust'); box(tr * 1.6 - 4, -1.6, 0, 1.5, 1.2, 1 + ((tr + 1) % 2) * 0.7, 'rust'); } break;
      // a channel planet's structures, from its words
      case 'note': fr(0, 0, 0, 1.2, 1.2, 0.9, 8, 'dark'); box(1, 0, 0.5, 0.3, 0.3, 5, 'dark'); box(1.6, 0, 4.6, 1.4, 0.3, 0.6, 'dark'); break;
      case 'book': box(-1.3, 0, 0, 2.4, 3.4, 0.4, 'white'); box(1.3, 0, 0, 2.4, 3.4, 0.4, 'white'); box(0, 0, 0, 0.3, 3.4, 0.6, 'roof'); break;
      case 'rook': fr(0, 0, 0, 1.6, 1.1, 0.6, 10, 'dark'); fr(0, 0, 0.6, 1, 1, 3, 10, 'dark'); for (var rk2 = 0; rk2 < 4; rk2++) box(Math.cos(rk2 * 1.57) * 0.8, Math.sin(rk2 * 1.57) * 0.8, 3.6, 0.5, 0.5, 0.6, 'dark'); break;
      case 'ball': fr(0, 0, 0, 0.9, 1.8, 0.9, 6, 'white'); fr(0, 0, 0.9, 1.8, 1.8, 0.9, 6, 'white'); fr(0, 0, 1.8, 1.8, 0.9, 0.9, 6, 'white'); break;
      case 'bowl': fr(0, 0, 0, 1, 2.6, 1.6, 10, 'sand', [210, 120, 60]); break;
      case 'camera': box(0, 0, 0.6, 3.6, 2, 2.2, 'dark'); fr(0, -1.5, 0.6, 0.7, 0.7, 1.6, 10, 'glass'); box(0, 0, 0, 0.3, 0.3, 0.6, 'dark'); break;
      case 'monolith': box(0, 0, 0, 1.4, 0.4, 5.6, 'dark'); break;
      case 'film': box(0, 0, 0, 3.6, 0.4, 2.4, 'dark'); box(0, 0, 2.4, 3.6, 0.4, 0.5, 'white'); break;
      // the everyday, small and many
      case 'conifer': fr(0, 0, 0, 0.12, 0.1, 0.5, 4, 'wood'); fr(0, 0, 0.4, 0.75, 0.2, 1.1, 5, [52, 96, 60]); fr(0, 0, 1.2, 0.5, 0, 1.1, 5, [60, 110, 66]); break;
      case 'broadleaf': fr(0, 0, 0, 0.13, 0.1, 0.8, 4, 'wood'); fr(0, 0, 0.7, 0.5, 0.85, 0.5, 6, [70, 124, 56]); fr(0, 0, 1.2, 0.85, 0.35, 0.6, 6, [80, 136, 62]); break;
      case 'acacia': fr(0, 0, 0, 0.1, 0.08, 1.2, 4, 'wood'); fr(0, 0, 1.15, 0.5, 1.3, 0.25, 7, [110, 130, 60]); fr(0, 0, 1.4, 1.3, 0.6, 0.15, 7, [120, 140, 66]); break;
      case 'palm': for (var pm = 0; pm < 4; pm++) box(pm * 0.12, 0, pm * 0.45, 0.16, 0.16, 0.48, 'wood'); for (var pf = 0; pf < 5; pf++) { var pa = pf * 1.256; face([[0.45, 0, 1.8], [0.45 + Math.cos(pa) * 1.1, Math.sin(pa) * 1.1, 1.3], [0.45 + Math.cos(pa + 0.3) * 0.5, Math.sin(pa + 0.3) * 0.5, 1.75]], [70, 140, 60]); } break;
      case 'cactus': fr(0, 0, 0, 0.2, 0.18, 1.6, 6, [80, 130, 70]); fr(0.35, 0, 0.7, 0.12, 0.12, 0.6, 5, [80, 130, 70]); box(0.2, 0, 0.7, 0.3, 0.15, 0.15, [80, 130, 70]); break;
      case 'boulder': fr(0, 0, 0, 0.9, 0.7, 0.55, 6, 'rock'); fr(0, 0, 0.55, 0.7, 0.2, 0.35, 6, 'rock'); break;
      case 'shard': fr(0, 0, 0, 0.5, 0, 1.8, 4, 'ice'); fr(0.6, 0.3, 0, 0.35, 0, 1.1, 4, 'ice'); break;
      case 'dune': face([[-2, -0.8, 0], [2, -0.8, 0], [0.3, 0, 0.6]], 'sand'); face([[2, 0.8, 0], [-2, 0.8, 0], [0.3, 0, 0.6]], [200, 170, 110]); face([[-2, 0.8, 0], [-2, -0.8, 0], [0.3, 0, 0.6]], 'sand'); face([[2, -0.8, 0], [2, 0.8, 0], [0.3, 0, 0.6]], 'sand'); break;
      case 'house': box(0, 0, 0, 1.2, 0.9, 0.7, 'white'); gable(0, 0, 0.7, 1.3, 1, 0.5, 'roof'); break;
      case 'hut': fr(0, 0, 0, 0.7, 0.7, 0.5, 7, 'sand'); fr(0, 0, 0.5, 0.85, 0, 0.6, 7, [150, 120, 70]); break;
      case 'church': box(0, 0, 0, 1.6, 0.8, 0.9, 'white'); gable(0, 0, 0.9, 1.6, 0.8, 0.5, 'roof'); box(-0.9, 0, 0, 0.45, 0.45, 1.8, 'white'); fr(-0.9, 0, 1.8, 0.35, 0, 0.8, 4, 'roof', 0, 0.785); break;
      case 'block': box(0, 0, 0, 1.2, 1, 1.4, [170, 165, 160]); break;
      case 'tower': box(0, 0, 0, 0.9, 0.9, 3.4, 'glass'); box(0, 0, 3.4, 0.6, 0.6, 0.5, 'glass'); break;
      case 'stadium': fr(0, 0, 0, 2.6, 2.9, 0.7, 14, [200, 200, 205]); fr(0, 0, 0.02, 2, 2, 0.05, 12, [70, 150, 70]); break;
      case 'runway': box(0, 0, 0, 7, 0.7, 0.05, [60, 62, 68]); box(0, 1.4, 0, 1.6, 0.9, 0.6, [190, 190, 200]); fr(2.6, 1.4, 0, 0.12, 0.12, 1.1, 4, 'white'); box(2.6, 1.4, 1.1, 0.35, 0.35, 0.3, 'glass'); break;
      case 'field': box(0, 0, 0, 2.6, 1.4, 0.05, [196, 170, 80]); box(0, 1.5, 0, 2.6, 1.4, 0.05, [110, 150, 70]); box(0, -1.5, 0, 2.6, 1.4, 0.05, [150, 120, 80]); break;
      case 'turbine': fr(0, 0, 0, 0.1, 0.06, 3, 5, 'white'); box(0, 0.1, 3, 0.2, 0.4, 0.2, 'white'); [0, 2.09, 4.19].forEach(function (a) { face([[0, 0.32, 3.1], [Math.cos(a) * 1.6, 0.32, 3.1 + Math.sin(a) * 1.6], [Math.cos(a + 0.12) * 0.3, 0.32, 3.1 + Math.sin(a + 0.12) * 0.3]], 'white'); }); break;
      case 'windmill': fr(0, 0, 0, 0.5, 0.35, 1.6, 8, 'white'); fr(0, 0, 1.6, 0.4, 0, 0.5, 8, 'roof'); [0.785, 2.356, 3.927, 5.498].forEach(function (a) { face([[0, 0.45, 1.6], [Math.cos(a) * 1.2, 0.45, 1.6 + Math.sin(a) * 1.2], [Math.cos(a + 0.25) * 1.1, 0.45, 1.6 + Math.sin(a + 0.25) * 1.1]], 'wood'); }); break;
      case 'lighthouse': fr(0, 0, 0, 0.5, 0.32, 2.6, 8, 'white'); fr(0, 0, 1, 0.43, 0.4, 0.4, 8, 'red'); F.push({ p: [[-0.3, 0, 2.6], [0.3, 0, 2.6], [0.3, 0, 3], [-0.3, 0, 3]], c: [255, 230, 150], glow: 1 }); F.push({ p: [[0, -0.3, 2.6], [0, 0.3, 2.6], [0, 0.3, 3], [0, -0.3, 3]], c: [255, 230, 150], glow: 1 }); fr(0, 0, 3, 0.4, 0, 0.4, 8, 'red'); break;
      // life
      case 'beast': box(0, 0, 0.45, 1, 0.42, 0.5, [120, 90, 60]); box(0.6, 0, 0.75, 0.35, 0.3, 0.3, [110, 80, 55]); [[-0.35, -0.15], [0.35, -0.15], [0.35, 0.15], [-0.35, 0.15]].forEach(function (q) { box(q[0], q[1], 0, 0.1, 0.1, 0.45, [90, 70, 50]); }); break;
      case 'whale': fr(0, 0, 0, 0.6, 0.7, 0.5, 7, [50, 60, 75]); for (var wh = 0; wh < F.length; wh++) F[wh].p.forEach(function (q) { q[0] *= 3; }); face([[-2.1, 0, 0.3], [-2.8, -0.8, 0.5], [-2.8, 0.8, 0.5]], [50, 60, 75]); break;
      case 'spout': fr(0, 0, 0, 0.1, 0.4, 1.2, 6, [235, 240, 250]); break;
      case 'boat': face([[-1.2, -0.4, 0.3], [1.2, -0.4, 0.3], [1.6, 0, 0.3], [1.2, 0.4, 0.3], [-1.2, 0.4, 0.3]], 'wood'); face([[-1.2, -0.4, 0.3], [1.2, -0.4, 0.3], [1, -0.25, -0.1], [-1, -0.25, -0.1]], 'wood'); face([[-1.2, 0.4, 0.3], [1.2, 0.4, 0.3], [1, 0.25, -0.1], [-1, 0.25, -0.1]], 'wood'); box(0, 0, 0.3, 0.08, 0.08, 1.8, 'wood'); face([[0.1, 0, 0.5], [0.1, 0, 2], [1.1, 0, 0.6]], 'white'); break;
      case 'bird': face([[0, 0, 0], [-0.4, -1, 0.35], [0.15, -0.2, 0]], 'dark'); face([[0, 0, 0], [-0.4, 1, 0.35], [0.15, 0.2, 0]], 'dark'); break;
      case 'bird2': face([[0, 0, 0], [-0.4, -1, -0.3], [0.15, -0.2, 0]], 'dark'); face([[0, 0, 0], [-0.4, 1, -0.3], [0.15, 0.2, 0]], 'dark'); break;
      // more of the famous
      case 'glasspyr': fr(0, 0, 0, 2.6, 0, 2.2, 4, 'glass', 0, 0.785); break;
      case 'arch': box(-1.6, 0, 0, 1.1, 1.4, 3.6, 'stone'); box(1.6, 0, 0, 1.1, 1.4, 3.6, 'stone'); box(0, 0, 3.6, 4.3, 1.4, 1.4, 'stone'); break;
      case 'basilica': box(0, 0, 0, 5, 3.4, 2.2, 'stone'); gable(0, 0, 2.2, 5, 3.4, 0.9, 'stone'); fr(1.2, 0, 2.2, 1.3, 1.3, 1, 12, 'stone'); dome(1.2, 0, 3.2, 1.4, [150, 170, 180]); fr(1.2, 0, 4.6, 0.25, 0, 0.8, 6, 'gold'); break;
      case 'onion': [[0, 0, 3.4, 'red'], [1.4, 0, 2.2, 'green'], [-1.4, 0, 2.2, 'gold'], [0, 1.4, 2.4, 'turq'], [0, -1.4, 2.4, 'pink']].forEach(function (q) { fr(q[0], q[1], 0, 0.5, 0.5, q[2], 8, 'red'); fr(q[0], q[1], q[2], 0.5, 0.8, 0.45, 8, q[3]); fr(q[0], q[1], q[2] + 0.45, 0.8, 0, 1, 8, q[3]); }); break;
      case 'palace': box(0, 0, 0, 9, 2.4, 2.2, 'white'); gable(0, 0, 2.2, 9, 2.4, 0.6, [120, 130, 140]); box(0, -0.3, 0, 2.4, 3, 2.8, 'white'); gable(0, -0.3, 2.8, 2.4, 3, 0.8, [120, 130, 140]); break;
      case 'atom': for (var at = 0; at < 9; at++) { var ax2 = [0, 1, -1, 1, -1, 1, -1, 1, -1][at] * (at ? 1.5 : 0), ay2 = [0, 1, 1, -1, -1, 1, 1, -1, -1][at] * (at ? 1.5 : 0), az2 = 3.2 + [0, 1, 1, 1, 1, -1, -1, -1, -1][at] * (at ? 1.5 : 0); fr(ax2, ay2, az2 - 0.6, 0.45, 0.6, 0.6, 8, 'white'); fr(ax2, ay2, az2, 0.6, 0.45, 0.6, 8, 'white'); } box(0, 0, 0, 0.3, 0.3, 2.6, 'white'); break;
      case 'stonebridge': box(0, 0, 1.4, 10, 1.2, 0.4, 'stone'); for (var sb = -2; sb <= 2; sb++) box(sb * 2.2, 0, 0, 0.6, 1.2, 1.4, 'stone'); break;
      case 'octdome': fr(0, 0, 0, 2.4, 2.4, 1.8, 8, 'turq'); fr(0, 0, 1.8, 1.1, 1.1, 0.6, 12, 'white'); dome(0, 0, 2.4, 1.2, 'gold'); break;
      case 'sail': face([[0, -1.4, 0], [0, 1.4, 0], [0, 0, 9]], 'white'); face([[0, 1.4, 0], [2.6, 0, 0], [0, 0, 9]], 'glass'); face([[2.6, 0, 0], [0, -1.4, 0], [0, 0, 9]], 'white'); break;
      case 'stupa': fr(0, 0, 0, 3, 2.6, 0.6, 12, 'white'); fr(0, 0, 0.6, 2.2, 2, 1, 12, 'gold'); fr(0, 0, 1.6, 2, 0.4, 2.6, 12, 'gold'); fr(0, 0, 4.2, 0.4, 0, 1.8, 8, 'gold'); break;
      case 'torii': box(-1.3, 0, 0, 0.3, 0.3, 3, 'red'); box(1.3, 0, 0, 0.3, 0.3, 3, 'red'); box(0, 0, 2.4, 3.2, 0.25, 0.25, 'red'); box(0, 0, 3, 3.8, 0.4, 0.3, 'dark'); break;
      case 'gatearch': for (var ga = 0; ga < 12; ga++) { var g1 = ga / 12 * 3.1416, g2 = (ga + 1) / 12 * 3.1416; box(-Math.cos((g1 + g2) / 2) * 3, 0, Math.sin(g1) * 6, 0.45, 0.45, Math.abs(Math.sin(g2) - Math.sin(g1)) * 6 + 0.5, 'white'); } break;
      case 'dam': for (var dm = 0; dm < 8; dm++) { var d1 = (dm / 8 - 0.5) * 1.6; box(Math.sin(d1) * 5, Math.cos(d1) * 5 - 5, 0, 1.4, 0.8, 2.8, 'stone'); } fr(0, 2.5, 0, 3, 3, 1.8, 10, 'water'); break;
      case 'hill': fr(0, 0, 0, 3.4, 1.6, 2.2, 8, 'grass', 'grass'); fr(0, 0, 2.2, 1.6, 0.4, 0.8, 8, 'rock'); break;
      case 'dunes': for (var du = 0; du < 4; du++) { var dx2 = du * 1.8 - 2.7; face([[dx2 - 1.5, -2, 0], [dx2 + 1.5, -2, 0], [dx2 + 0.4, 0, 1.4]], 'sand'); face([[dx2 + 1.5, 2, 0], [dx2 - 1.5, 2, 0], [dx2 + 0.4, 0, 1.4]], [200, 160, 100]); face([[dx2 - 1.5, 2, 0], [dx2 - 1.5, -2, 0], [dx2 + 0.4, 0, 1.4]], 'sand'); } break;
      case 'sphinx': box(0, 0, 0, 5, 1.6, 1.2, 'sand'); box(2.1, 0, 1.2, 1.2, 1.2, 1.6, 'sand'); fr(2.1, 0, 2.8, 0.8, 0.2, 0.5, 4, 'sand', 0, 0.785); box(3.2, -0.5, 0, 1.6, 0.4, 0.5, 'sand'); box(3.2, 0.5, 0, 1.6, 0.4, 0.5, 'sand'); break;
      case 'hills': for (var hi = 0; hi < 7; hi++) fr(Math.cos(hi * 2.4) * hi * 0.7, Math.sin(hi * 2.4) * hi * 0.7, 0, 0.9, 0, 1.1, 6, [130, 100, 60]); break;
      case 'baobab': for (var bb = 0; bb < 5; bb++) { fr(bb * 1.6 - 3.2, 0, 0, 0.45, 0.4, 3, 6, [150, 120, 100]); fr(bb * 1.6 - 3.2, 0, 3, 0.4, 0.9, 0.4, 6, 'leaf'); } break;
      case 'whitecliff': box(0, 0, 0, 7, 1.4, 2.6, 'white', 'grass'); break;
      case 'peakb': peak(0, 0, 3.6, 5.5, false); break;
      // the topic planets: a library, picked by what's said there
      case 'guitar': fr(0, 0, 0, 1.3, 1.3, 0.4, 10, 'wood'); fr(0, 1.6, 0, 1, 1, 0.4, 10, 'wood'); box(0, 3.6, 0.2, 0.35, 3, 0.2, 'dark'); box(0, 5.3, 0.2, 0.6, 0.6, 0.25, 'dark'); fr(0, 0, 0.4, 0.4, 0.4, 0.02, 8, 'dark'); break;
      case 'piano': box(0, 0, 0, 4, 2, 1.6, 'dark'); box(0, -1.15, 1.2, 4, 0.3, 0.12, 'white'); face([[-2, 1, 1.6], [2, 1, 1.6], [2, -0.5, 3.2]], 'dark'); break;
      case 'drum': fr(0, 0, 0, 1.4, 1.4, 1.2, 12, 'red', 'white'); fr(1.9, 0, 0, 0.8, 0.8, 1.6, 10, 'red', 'white'); fr(-1.6, 0.8, 0, 0.1, 0.1, 2.4, 4, 'gold'); fr(-1.6, 0.8, 2.4, 0.9, 0.9, 0.06, 10, 'gold'); break;
      case 'mic': fr(0, 0, 0, 1.2, 1.2, 0.2, 10, 'dark'); box(0, 0, 0.2, 0.2, 0.2, 3, 'dark'); fr(0, 0, 3.2, 0.5, 0.8, 0.6, 10, [190, 190, 200]); fr(0, 0, 3.8, 0.8, 0.3, 0.6, 10, [190, 190, 200]); break;
      case 'vinyl': fr(0, 0, 0, 3, 3, 0.25, 18, 'dark'); fr(0, 0, 0.25, 0.9, 0.9, 0.03, 12, 'red'); box(2.2, 1.6, 0.25, 0.2, 2.4, 0.3, [190, 190, 200]); break;
      case 'sax': for (var sx = 0; sx < 6; sx++) fr(Math.sin(sx * 0.35) * 0.4, 0, sx * 0.7, 0.3 + sx * 0.03, 0.33 + sx * 0.03, 0.72, 8, 'gold'); fr(0.9, 0, 0, 0.5, 0.9, 0.9, 10, 'gold'); box(0.4, 0, 0, 1, 0.5, 0.4, 'gold'); break;
      case 'headphones': for (var hp = 0; hp < 8; hp++) { var h1 = hp / 8 * 3.1416; box(-Math.cos(h1) * 1.8, 0, 1.6 + Math.sin(h1) * 1.8, 0.3, 0.4, 0.4, 'dark'); } fr(-1.9, 0, 0.5, 0.8, 0.8, 1.2, 10, 'dark'); fr(1.9, 0, 0.5, 0.8, 0.8, 1.2, 10, 'dark'); break;
      case 'scroll': fr(0, 0, 0, 0.5, 0.5, 4, 10, [230, 215, 180]); box(0, 1.6, 0, 0.1, 3, 3.6, [240, 230, 200]); fr(0, 3.2, 0, 0.5, 0.5, 4, 10, [230, 215, 180]); break;
      case 'pen': fr(0, 0, 0, 0.05, 0.35, 0.8, 6, 'gold'); fr(0, 0, 0.8, 0.35, 0.35, 4.6, 6, [40, 60, 140]); break;
      case 'lamp': fr(0, 0, 0, 1, 1, 0.2, 10, 'dark'); box(0, 0, 0.2, 0.2, 0.2, 3, 'dark'); fr(0, 0, 3, 1.4, 0.6, 1, 10, 'gold'); F[F.length - 1].glow = 0.6; break;
      case 'dice': box(0, 0, 0, 2.2, 2.2, 2.2, 'white'); box(1.6, 1.6, 0, 1.4, 1.4, 1.4, 'red'); break;
      case 'controller': box(0, 0, 0.5, 4, 1.6, 0.6, 'dark'); fr(-1.6, 0.6, 0.2, 0.9, 0.8, 0.9, 8, 'dark'); fr(1.6, 0.6, 0.2, 0.9, 0.8, 0.9, 8, 'dark'); box(1, -0.3, 1.1, 0.3, 0.3, 0.2, 'red'); box(-1, -0.3, 1.1, 0.7, 0.2, 0.15, 'white'); break;
      case 'cards': for (var cd2 = 0; cd2 < 4; cd2++) box(cd2 * 0.8 - 1.2, cd2 * 0.2, 0, 1.8, 0.1, 2.6, cd2 % 2 ? 'red' : 'white'); break;
      case 'joystick': box(0, 0, 0, 2.4, 2.4, 0.8, 'dark'); fr(0, 0, 0.8, 0.15, 0.15, 2, 6, 'dark'); fr(0, 0, 2.8, 0.5, 0.5, 0.6, 8, 'red'); break;
      case 'trophy': box(0, 0, 0, 1.6, 1.6, 0.8, 'dark'); fr(0, 0, 0.8, 0.3, 0.2, 1, 8, 'gold'); fr(0, 0, 1.8, 0.3, 1.4, 2, 10, 'gold'); break;
      case 'racket': fr(0, 0, 0, 0.15, 0.15, 2.4, 6, 'dark'); for (var rq = 0; rq < 10; rq++) { var r1 = rq / 10 * 6.283; box(Math.cos(r1) * 1.1, 0, 3.6 + Math.sin(r1) * 1.4, 0.3, 0.15, 0.3, 'red'); } break;
      case 'dumbbell': box(0, 0, 0.6, 3, 0.25, 0.25, [150, 150, 160]); fr(-1.6, 0, 0, 0.8, 0.8, 1.3, 8, 'dark'); fr(1.6, 0, 0, 0.8, 0.8, 1.3, 8, 'dark'); break;
      case 'cup': fr(0, 0, 0, 1, 1.4, 2.4, 10, 'white'); box(1.6, 0, 0.8, 0.3, 0.3, 1, 'white'); fr(0, 0, 2.38, 1.3, 1.3, 0.02, 10, 'wood'); break;
      case 'cake': fr(0, 0, 0, 2.4, 2.4, 1, 12, 'pink'); fr(0, 0, 1, 1.6, 1.6, 0.9, 12, 'white'); fr(0, 0, 1.9, 0.1, 0.1, 0.6, 4, 'gold'); break;
      case 'fruit': fr(0, 0, 0, 0.9, 1.6, 1.2, 9, 'red'); fr(0, 0, 1.2, 1.6, 0.5, 1.2, 9, 'red'); box(0, 0, 2.4, 0.15, 0.15, 0.6, 'wood'); face([[0, 0, 2.8], [0.8, 0.2, 3.1], [0.4, 0, 2.6]], 'leaf'); break;
      case 'mushroom': fr(0, 0, 0, 0.5, 0.45, 1.6, 8, 'white'); fr(0, 0, 1.5, 2, 0, 1.2, 10, 'red'); break;
      case 'flower': fr(0, 0, 0, 0.12, 0.12, 3, 5, 'leaf'); for (var fl = 0; fl < 6; fl++) { var f1 = fl / 6 * 6.283; face([[0, 0, 3], [Math.cos(f1) * 1.2, Math.sin(f1) * 1.2, 3.3], [Math.cos(f1 + 0.5) * 1.2, Math.sin(f1 + 0.5) * 1.2, 3.3]], 'pink'); } fr(0, 0, 3, 0.35, 0.35, 0.3, 8, 'gold'); break;
      case 'paw': fr(0, 0, 0, 1.4, 1.2, 0.5, 8, 'pink'); [[-1.1, 1.3], [-0.4, 1.8], [0.4, 1.8], [1.1, 1.3]].forEach(function (q) { fr(q[0], q[1], 0, 0.45, 0.4, 0.4, 7, 'pink'); }); break;
      case 'fish': fr(0, 0, 0.6, 0.7, 0.8, 0.5, 8, 'turq'); for (var fs = 0; fs < F.length; fs++) F[fs].p.forEach(function (q) { q[0] *= 2.4; }); face([[-1.8, 0, 0.85], [-3, 0, 1.8], [-3, 0, 0.1]], 'turq'); break;
      case 'bicycle': fr(-1.4, 0, 0, 1, 1, 0.12, 12, 'dark'); fr(1.4, 0, 0, 1, 1, 0.12, 12, 'dark'); box(0, 0, 1, 2.8, 0.15, 0.15, 'red'); box(-0.3, 0, 1, 0.15, 0.15, 1, 'red'); break;
      case 'car': box(0, 0, 0.4, 4, 1.8, 0.8, 'red'); box(-0.2, 0, 1.2, 2.2, 1.6, 0.7, 'glass'); [[-1.3, -0.9], [1.3, -0.9], [1.3, 0.9], [-1.3, 0.9]].forEach(function (q) { box(q[0], q[1], 0, 0.7, 0.3, 0.6, 'dark'); }); break;
      case 'train': box(0, 0, 0.3, 5, 1.4, 1.6, [40, 80, 160]); fr(2.2, 0, 1.9, 0.25, 0.35, 0.8, 6, 'dark'); box(0, 0, 0, 5.4, 1.2, 0.3, 'dark'); break;
      case 'airplane': box(0, 0, 1.2, 6, 0.8, 0.8, 'white'); box(0.4, 0, 1.4, 1.4, 6, 0.15, 'white'); box(-2.6, 0, 1.6, 0.8, 0.15, 1.4, 'red'); box(-2.6, 0, 2.6, 0.6, 2, 0.12, 'white'); box(0, 0, 0, 0.3, 0.3, 1.2, 'dark'); break;
      case 'brain': for (var br = 0; br < 10; br++) fr(Math.cos(br * 2.4) * (br % 3) * 0.6, Math.sin(br * 2.4) * (br % 3) * 0.5, 1 + (br % 2) * 0.6, 1.1, 0.6, 0.9, 7, 'pink'); break;
      case 'heart': face([[0, 0, 0], [2, 0, 2.4], [0, 0, 1.8]], 'red'); face([[0, 0, 0], [-2, 0, 2.4], [0, 0, 1.8]], 'red'); fr(1, 0, 2.4, 1, 0.4, 0.9, 8, 'red'); fr(-1, 0, 2.4, 1, 0.4, 0.9, 8, 'red'); break;
      case 'flask': fr(0, 0, 0, 1.8, 0.4, 2, 10, 'glass'); fr(0, 0, 2, 0.4, 0.4, 1.4, 8, 'glass'); fr(0, 0, 0.02, 1.5, 0.9, 0.8, 10, 'green'); F[F.length - 1].glow = 0.4; break;
      case 'telescope': box(0, 0, 0, 0.2, 0.2, 2, 'dark'); fr(0, 0, 0, 1.2, 0.1, 0.1, 3, 'dark'); for (var ts = 0; ts < 4; ts++) box(-1.2 + ts * 0.8, 0, 2 + ts * 0.45, 0.8, 0.6 - ts * 0.06, 0.6 - ts * 0.06, 'white'); break;
      case 'globe': fr(0, 0, 0, 1, 1, 0.3, 8, 'gold'); box(0, 0, 0.3, 0.15, 0.15, 0.8, 'gold'); fr(0, 0, 1.1, 0.6, 1.5, 0.9, 10, 'water'); fr(0, 0, 2, 1.5, 0.6, 0.9, 10, 'green'); break;
      case 'satellite': box(0, 0, 2, 1.2, 1.2, 1.2, 'gold'); box(-2.2, 0, 2.5, 2.4, 0.1, 1, [40, 60, 140]); box(2.2, 0, 2.5, 2.4, 0.1, 1, [40, 60, 140]); fr(0, 0, 3.2, 0.6, 0, 0.6, 8, 'white'); box(0, 0, 0, 0.1, 0.1, 2, 'dark'); break;
      case 'laptop': box(0, 0, 0, 3.6, 2.4, 0.2, [190, 190, 200]); face([[-1.8, 1.2, 0.2], [1.8, 1.2, 0.2], [1.8, 1.6, 2.6], [-1.8, 1.6, 2.6]], 'dark'); F[F.length - 1].glow = 0.3; break;
      case 'phone': box(0, 0, 0, 1.8, 0.3, 3.4, 'dark'); F[F.length - 2].glow = 0.3; break;
      case 'server': for (var sv = 0; sv < 3; sv++) { box(sv * 1.3 - 1.3, 0, 0, 1.1, 1.4, 4, 'dark'); box(sv * 1.3 - 1.3, -0.72, 1 + sv * 0.6, 0.6, 0.05, 0.2, 'green'); F[F.length - 1].glow = 0.9; } break;
      case 'robot': box(0, 0, 1.2, 1.8, 1.2, 1.8, [190, 190, 200]); box(0, 0, 3, 1.2, 1, 1, [190, 190, 200]); box(0.3, -0.52, 3.4, 0.25, 0.05, 0.25, 'turq'); box(-0.3, -0.52, 3.4, 0.25, 0.05, 0.25, 'turq'); box(-0.5, 0, 0, 0.4, 0.4, 1.2, 'dark'); box(0.5, 0, 0, 0.4, 0.4, 1.2, 'dark'); fr(0, 0, 4, 0.06, 0, 0.6, 4, 'red'); break;
      case 'gear': for (var gr2 = 0; gr2 < 10; gr2++) { var gg = gr2 / 10 * 6.283; box(Math.cos(gg) * 2, Math.sin(gg) * 2, 0, 0.6, 0.6, 0.6, [150, 150, 160]); } fr(0, 0, 0, 2, 2, 0.6, 14, [150, 150, 160]); fr(0, 0, 0.6, 0.6, 0.6, 0.02, 8, 'dark'); break;
      case 'easel': box(-0.8, 0, 0, 0.15, 0.15, 3.4, 'wood'); box(0.8, 0, 0, 0.15, 0.15, 3.4, 'wood'); box(0, 0.1, 1.4, 2.4, 0.1, 1.8, 'white'); box(-0.4, 0.05, 1.8, 0.7, 0.1, 0.6, 'turq'); box(0.4, 0.05, 2.4, 0.6, 0.1, 0.5, 'gold'); break;
      case 'brush': fr(0, 0, 0, 0.12, 0.2, 3.4, 6, 'wood'); fr(0, 0, 3.4, 0.25, 0.25, 0.4, 6, [190, 190, 200]); fr(0, 0, 3.8, 0.25, 0, 1, 6, 'red'); break;
      case 'clapper': box(0, 0, 0, 3, 0.3, 2, 'dark'); box(0.2, 0, 2.2, 3.2, 0.3, 0.5, 'white'); break;
      case 'shirt': box(0, 0, 0, 2.4, 0.4, 2.6, 'turq'); box(-1.6, 0, 1.7, 1.2, 0.4, 0.8, 'turq'); box(1.6, 0, 1.7, 1.2, 0.4, 0.8, 'turq'); break;
      case 'shoe': box(0, 0, 0, 3, 1.1, 0.4, 'white'); box(-0.6, 0, 0.4, 1.6, 1, 1.1, 'red'); box(0.7, 0, 0.4, 1.4, 1, 0.5, 'red'); break;
      case 'hat': fr(0, 0, 0, 2, 2, 0.15, 12, 'dark'); fr(0, 0, 0.15, 1.1, 1, 1.8, 12, 'dark'); fr(0, 0, 0.4, 1.06, 1.06, 0.3, 12, 'red'); break;
      case 'coins': for (var co = 0; co < 6; co++) fr(0, 0, co * 0.35, 1.3, 1.3, 0.3, 12, 'gold'); fr(2.2, 0.6, 0, 1.3, 1.3, 0.3, 12, 'gold'); break;
      case 'chart': [1.2, 2.2, 1.8, 3.4].forEach(function (h, i) { box(i * 1.1 - 1.6, 0, 0, 0.8, 0.8, h, i === 3 ? 'green' : 'turq'); }); break;
      case 'tent': fr(0, 0, 0, 2.4, 0, 2.6, 6, 'gold'); break;
      case 'house2': box(0, 0, 0, 3, 2.4, 2, 'white'); gable(0, 0, 2, 3.2, 2.6, 1.4, 'roof'); box(0.6, 0, 2.6, 0.4, 0.4, 1.4, 'red'); break;
      case 'leafbig': face([[0, 0, 0], [1.6, 0, 2.4], [0, 0, 5]], 'leaf'); face([[0, 0, 0], [-1.6, 0, 2.4], [0, 0, 5]], 'green'); box(0, 0, 0, 0.12, 0.12, 1, 'wood'); break;
      case 'pill': fr(0, 0, 0, 0.7, 0.7, 1.6, 10, 'white'); fr(0, 0, 1.6, 0.7, 0.7, 1.6, 10, 'red'); fr(0, 0, 3.2, 0.7, 0, 0.4, 10, 'red'); break;
      case 'skull': fr(0, 0, 0.8, 1.2, 1.3, 1.6, 10, 'white'); fr(0, 0, 2.4, 1.3, 0.6, 0.8, 10, 'white'); box(0.45, -1.15, 1.6, 0.4, 0.1, 0.4, 'dark'); box(-0.45, -1.15, 1.6, 0.4, 0.1, 0.4, 'dark'); box(0, 0, 0, 1.4, 1.2, 0.8, 'white'); break;
      case 'ghost': fr(0, 0, 0, 1.2, 1.2, 2.2, 10, 'white'); fr(0, 0, 2.2, 1.2, 0, 1.2, 10, 'white'); F.forEach(function (f) { f.glow = 0.3; }); break;
      default: box(0, 0, 0, 1.6, 1.6, 0.4, 'stone'); fr(0, 0, 0.4, 0.55, 0.3, 4.4, 4, 'stone', 0, 0.785); fr(0, 0, 4.8, 0.3, 0, 0.6, 4, 'stone', 0, 0.785);
    }
    return F;
  }
  // which model: the famous by name, the rest by what they are (their icon)
  var LM_NAMED = [[/pyramids of giza/i, 'pyramids'], [/eiffel/i, 'eiffel'], [/statue of liberty/i, 'liberty'], [/colosseum/i, 'colosseum'], [/great wall/i, 'wall'],
    [/taj mahal/i, 'taj'], [/acropolis|brandenburg|abu simbel|persepolis|petra/i, 'temple'], [/chich|tikal|teotihuacan|borobudur/i, 'steps'], [/angkor|temples$/i, 'angkor'],
    [/machu picchu/i, 'machu'], [/christ the redeemer/i, 'christ'], [/opera house/i, 'opera'], [/big ben/i, 'clock'], [/cn tower|space needle/i, 'needle'], [/pisa/i, 'pisa'],
    [/burj/i, 'skyscraper'], [/petronas|marina bay/i, 'twins'], [/golden gate|tower bridge/i, 'bridge'], [/neuschwanstein|alhambra|red square|mont-saint|himeji/i, 'castle'],
    [/forbidden city|potala|golden temple|gates$/i, 'pagoda'], [/hagia sophia|djenn/i, 'mosque'], [/sagrada|rock churches/i, 'spires'], [/stonehenge/i, 'henge'],
    [/easter island|rushmore|terracotta/i, 'heads'], [/table mountain|roraima/i, 'mesa'], [/salar de uyuni/i, 'salt'], [/blue hole/i, 'hole'], [/uluru/i, 'rock'],
    [/sherman/i, 'tree'], [/dragon trees/i, 'dragon'], [/eye of the sahara/i, 'rings'], [/hollywood/i, 'letters'], [/causeway/i, 'columns'], [/cliffs|fjord/i, 'cliff'],
    [/nile|amazon river|mariana|northern lights/i, null]];
  var LM_ICON = { '⛰': 'peak', '🗻': 'peak', '🔺': 'steps', '🏛': 'temple', '🕌': 'mosque', '🧱': 'wall', '💧': 'falls', '🏜': 'canyon', '🪸': 'reef', '🪨': 'rock',
    '🗿': 'heads', '🗼': 'needle', '🕰': 'clock', '⛪': 'spires', '🏙': 'skyscraper', '🌉': 'bridge', '🏯': 'pagoda', '🏰': 'castle', '🛕': 'angkor', '⛩': 'pagoda',
    '🎭': 'opera', '🌋': 'volcano', '🧊': 'ice', '🌲': 'tree', '🌳': 'dragon', '🚀': 'rocket', '♨': 'geyser', '🕳': 'cave', '🏝': 'reef', '🐢': 'savanna', '🦓': 'savanna',
    '🐘': 'savanna', '🐅': 'savanna', '🌊': 'lake', '🪞': 'salt', '🔵': 'hole', '⬡': 'columns', '👁': 'rings', '🎬': 'letters' };
  var LM_WORDS = [
    [/jazz|sax|swing|bebop/, 'sax'], [/guitar|riff|strum|acoustic/, 'guitar'], [/piano|keys|chopin|classical/, 'piano'], [/drum|beat|percussion|rhythm/, 'drum'],
    [/sing|vocal|choir|karaoke|podcast|mic/, 'mic'], [/vinyl|record|dj|album|playlist/, 'vinyl'], [/synth|electronic|techno|house music|edm|headphone/, 'headphones'], [/music|song|band|melody|chord/, 'note'],
    [/book|novel|library|read/, 'book'], [/poem|poet|writ|essay|story/, 'pen'], [/history|ancient|scroll|myth/, 'scroll'], [/idea|learn|study|school|philosoph/, 'lamp'],
    [/chess/, 'rook'], [/board game|dice|tabletop|dnd|d&d|rpg/, 'dice'], [/game|gaming|console|nintendo|playstation|xbox/, 'controller'], [/card|poker|magic/, 'cards'], [/arcade|retro/, 'joystick'],
    [/football|soccer|basket|sport|team|match/, 'ball'], [/tennis|badminton|squash/, 'racket'], [/gym|fitness|lift|workout/, 'dumbbell'], [/win|champion|cup|league/, 'trophy'], [/run|marathon|cycl|bike/, 'bicycle'],
    [/coffee|tea|espresso|cafe/, 'cup'], [/cake|bake|dessert|sweet|sourdough|bread/, 'cake'], [/fruit|vegan|apple|garden/, 'fruit'], [/food|cook|recipe|eat|dinner/, 'bowl'], [/mushroom|fung|forag/, 'mushroom'],
    [/flower|plant|monstera|houseplant|bloom/, 'flower'], [/tree|forest|hik|nature|outdoor/, 'tree'], [/cat|dog|pet|puppy|kitten/, 'paw'], [/fish|aquarium|ocean|sea|sail/, 'fish'], [/bird/, 'bird'], [/camp|tent/, 'tent'],
    [/car|drive|motor|race/, 'car'], [/train|rail/, 'train'], [/travel|flight|plane|trip/, 'airplane'], [/city|architecture|build|home|house/, 'house2'],
    [/mind|psych|brain|neuro|mental/, 'brain'], [/love|relationship|date|friend|heart/, 'heart'], [/health|medic|doctor|pill/, 'pill'], [/chem|lab|science|experiment/, 'flask'], [/physics|atom|quantum/, 'atom'],
    [/space|astro|star|telescope|planet/, 'telescope'], [/satellite|rocket|nasa|launch/, 'satellite'], [/geo|world|politic|news|countr/, 'globe'],
    [/code|program|developer|javascript|python|software/, 'laptop'], [/phone|mobile|app/, 'phone'], [/server|cloud|data|database/, 'server'], [/ai|robot|machine learning|automation/, 'robot'], [/engineer|tool|repair|maker|diy/, 'gear'], [/tech|computer/, 'monolith'],
    [/paint|art|draw|illustrat/, 'easel'], [/design|craft|knit|sew/, 'brush'], [/photo|camera/, 'camera'], [/film|movie|cinema|tv|series|anime/, 'clapper'],
    [/fashion|cloth|style|outfit/, 'shirt'], [/sneaker|shoe/, 'shoe'], [/hat|vintage/, 'hat'], [/money|finance|invest|crypto|econom/, 'coins'], [/business|startup|market|chart/, 'chart'],
    [/horror|halloween|spooky/, 'ghost'], [/goth|metal|punk/, 'skull'], [/faith|religio|spirit|pray/, 'temple'], [/wellbeing|yoga|meditat/, 'leafbig']];
  function lmKind(name, icon) {
    for (var i = 0; i < LM_NAMED.length; i++) if (LM_NAMED[i][0].test(name)) return LM_NAMED[i][1];
    return LM_ICON[icon] || 'obelisk';
  }
  // the shape that fits the most of what's said there; ties by a hash, so two music planets still differ
  function lmWord(words, salt) {
    var best = [], top = 0;
    LM_WORDS.forEach(function (w) { var m = words.match(new RegExp(w[0].source, 'g')), n = m ? m.length : 0; if (n > top) { top = n; best = [w[1]]; } else if (n && n === top) best.push(w[1]); });
    if (!best.length) { var any = ['obelisk', 'monolith', 'atom', 'globe', 'lamp', 'gear', 'flower', 'tent']; return any[hash(salt || words) % any.length]; }
    return best[hash(salt || words) % best.length];
  }
  // put a model at a place on the planet: its points in the planet's frame, each face with its normal
  function lmPlace(P, d, kind, S, name, tint) {
    if (!kind) return null;
    var t3 = tangents(d), gr = Math.max(PL_R + PL_SEA, plGround(P, d)), o = vscale(d, gr - 0.3);
    var hi = 0; lmFaces(kind).forEach(function (f) { f.p.forEach(function (q) { if (q[2] > hi) hi = q[2]; }); });
    return { d: d, o: o, up: d, e1: t3.e1, e2: t3.e2, S: S, name: name, kind: kind, rot: (hash(name || kind) % 628) / 100, tint: tint, top: vadd(o, d, (hi + 0.8) * S) };
  }
  function lmBuild(P) {
    if (P.m3) return P.m3;
    var out = [];
    (P.places || []).forEach(function (pl) {
      if (pl.kind !== 'mark') return;
      var kind = pl.model !== undefined ? pl.model : lmKind(pl.n, pl.icon);
      var m = lmPlace(P, pl.d, kind, pl.mS || 1.6, pl.n);
      if (m) { pl.m3 = m; out.push(m); }
    });
    // a channel's planet: each region a structure from what's said there, the biggest where the channel began, each a
    // tint of its own
    if (P.regions && P.chans) P.regions.forEach(function (R, i) {
      var C = P.chans[R.ci], c = C && C.c, words = ((c && (c.name + ' ' + (c.path || '') + ' ' + (c.lines || []).map(function (l) { return l[1]; }).join(' '))) || '') + ' ' + (P.name || '');
      var hh = hash('tint ' + i + (c && c.name)), tint = [0.8 + (hh % 40) / 100, 0.8 + ((hh >> 6) % 40) / 100, 0.8 + ((hh >> 12) % 40) / 100];
      var m = lmPlace(P, R.d, lmWord(words.toLowerCase(), (c && c.name) + i), (i === 0 ? 2.2 : 1.4) * (0.85 + (hh % 30) / 100), c && c.name, tint);
      if (m) out.push(m);
    });
    return (P.m3 = out);
  }
  // of the names just added, only the nearest few stay (the rest are still there, just not named)
  function thinLabels(list, from, keep) {
    var labs = [];
    for (var i = from; i < list.length; i++) if (list[i].label && /^[\/#]/.test(list[i].label)) labs.push(list[i]);
    labs.sort(function (a, b) { return a.d - b.d; });
    labs.slice(keep).forEach(function (it) { it.skip = true; });
  }
  // cities up close: blocks of buildings, taller in the middle, streets between (shapes only, not real maps)
  function cityOf(P, pl) {
    if (pl.city) return pl.city;
    var rk = pl.rk == null ? 2 : pl.rk, R = [6, 5, 4, 3, 2.2][rk], Hm = [4.5, 3.5, 2.6, 1.8, 1.2][rk], r = seeded('city ' + pl.n), B = [], st = 0.8;
    for (var gx = -R; gx <= R; gx += st) for (var gy = -R; gy <= R; gy += st) {
      var dd = Math.sqrt(gx * gx + gy * gy) / R;
      if (dd > 1 || r() > 0.97 - dd * 0.55) continue;
      B.push({ x: gx, y: gy, w: st * (0.42 + r() * 0.3), d: st * (0.42 + r() * 0.3), h: 0.15 + Math.pow(1 - dd, 2) * Hm * (0.35 + r() * 0.9), lit: r(), tone: 38 + r() * 26 });
    }
    var t3 = tangents(pl.d);
    return (pl.city = { B: B, R: R, st: st, e1: t3.e1, e2: t3.e2, up: pl.d, o: vscale(pl.d, plGround(P, pl.d) - 0.3), rk: rk });
  }
  function drawCities(cam, s) {
    var P = s.P; s.cities = [];
    if (P.name !== 'Earth') return;
    var ag = vlen(s.p) - plGround(P, vnorm(s.p));
    if (ag > 90) return;
    var near = [];
    P.places.forEach(function (pl) { if (!pl.town) return; var dd = vlen(vadd(vscale(pl.d, PL_R), s.p, -1)); if (dd < 70) near.push({ pl: pl, dd: dd }); });
    near.sort(function (a, b) { return a.dd - b.dd; });
    near = near.slice(0, Q === 2 ? 3 : Q === 1 ? 2 : 1);
    var night = 0, cols = {};
    s.nz = 0.12;
    near.forEach(function (nc) {
      var cy = cityOf(P, nc.pl), o = cy.o, e1 = cy.e1, e2 = cy.e2, up = cy.up, rel = vadd(s.p, o, -1), lx = vdot(rel, e1), ly = vdot(rel, e2), lz = vdot(rel, up);
      night = vdot(up, P.sun) < 0.02;
      s.cities.push({ cy: cy, lx: lx, ly: ly, lz: lz });
      var fade = clamp((90 - ag) / 30, 0, 1) * clamp((70 - nc.dd) / 20, 0, 1);
      if (fade <= 0) return;
      var pt = function (x, y, z) { var q = vadd(vadd(vadd(o, e1, x), e2, y), up, z); return plProj(cam, s, q) ? [PP.x, PP.y] : null; };
      g.globalAlpha = fade;
      // streets: lit lines at night, faint by day
      g.lineWidth = 1; g.strokeStyle = night ? 'rgba(255,190,110,.55)' : 'rgba(120,120,120,.35)';
      if (night) g.globalCompositeOperation = 'lighter';
      for (var sx = -cy.R + cy.st / 2; sx < cy.R; sx += cy.st * 2) {
        var ry = Math.sqrt(Math.max(0, cy.R * cy.R - sx * sx));
        [0, 1].forEach(function (ax) {
          g.beginPath(); var on2 = false;
          for (var k = 0; k <= 6; k++) { var v = -ry + ry * 2 * k / 6, q = ax ? pt(v, sx, 0.02) : pt(sx, v, 0.02); if (q) { if (on2) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); on2 = true; } else on2 = false; }
          g.stroke();
        });
      }
      g.globalCompositeOperation = 'source-over';
      // buildings, far ones first; only the sides that face you
      var list2 = cy.B.map(function (b) { return { b: b, d: (b.x - lx) * (b.x - lx) + (b.y - ly) * (b.y - ly) }; });
      list2.sort(function (a, b) { return b.d - a.d; });
      var sunL = { x: vdot(P.sun, e1), y: vdot(P.sun, e2) };
      list2.forEach(function (it) {
        var b = it.b, x0 = b.x - b.w / 2, x1 = b.x + b.w / 2, y0 = b.y - b.d / 2, y1 = b.y + b.d / 2, h = b.h;
        if (lx > x0 && lx < x1 && ly > y0 && ly < y1 && lz < h) return;
        var faces = [];
        if (lx > x1) faces.push([[x1, y0], [x1, y1], 1, 0]); if (lx < x0) faces.push([[x0, y1], [x0, y0], -1, 0]);
        if (ly > y1) faces.push([[x1, y1], [x0, y1], 0, 1]); if (ly < y0) faces.push([[x0, y0], [x1, y0], 0, -1]);
        faces.forEach(function (f) {
          var a = pt(f[0][0], f[0][1], 0), b2 = pt(f[1][0], f[1][1], 0), c = pt(f[1][0], f[1][1], h), d = pt(f[0][0], f[0][1], h);
          if (!a || !b2 || !c || !d) return;
          var lit = night ? 0 : Math.max(0, f[2] * sunL.x + f[3] * sunL.y);
          g.fillStyle = night ? 'rgb(16,18,26)' : 'hsl(30,6%,' + Math.round(b.tone * (0.55 + lit * 0.6)) + '%)';
          g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b2[0], b2[1]); g.lineTo(c[0], c[1]); g.lineTo(d[0], d[1]); g.closePath(); g.fill();
          if (night && b.lit > 0.3 && Q > 0) {
            // lit windows: a band across the face
            var m = function (p1, p2, k) { return [p1[0] + (p2[0] - p1[0]) * k, p1[1] + (p2[1] - p1[1]) * k]; };
            var w1 = m(a, d, 0.25), w2 = m(b2, c, 0.25), w3 = m(b2, c, 0.8), w4 = m(a, d, 0.8), sh = 0.18;
            g.fillStyle = 'rgba(255,200,120,' + (0.25 + b.lit * 0.35).toFixed(2) + ')';
            g.beginPath(); g.moveTo.apply(g, m(w1, w2, sh)); g.lineTo.apply(g, m(w1, w2, 1 - sh)); g.lineTo.apply(g, m(w4, w3, 1 - sh)); g.lineTo.apply(g, m(w4, w3, sh)); g.closePath(); g.fill();
          }
        });
        if (lz > h) {
          var t1 = pt(x0, y0, h), t2 = pt(x1, y0, h), t3 = pt(x1, y1, h), t4 = pt(x0, y1, h);
          if (t1 && t2 && t3 && t4) { g.fillStyle = night ? 'rgb(24,26,34)' : 'hsl(30,5%,' + Math.round(b.tone * 1.05) + '%)'; g.beginPath(); g.moveTo(t1[0], t1[1]); g.lineTo(t2[0], t2[1]); g.lineTo(t3[0], t3[1]); g.lineTo(t4[0], t4[1]); g.closePath(); g.fill(); }
        }
      });
      g.globalAlpha = 1;
    });
    s.nz = 0;
  }
  // a place tapped: directories about it, if there are any
  function solTap(h) {
    if (h.dir) { openPanel(h.dir); return; }
    if (h.story) {
      var st = h.story, bx = $('results'); bx.textContent = '';
      var p0 = el('p', 'story'), nb = el('b', 'who helper', '🤖 ' + st.h.name + ': '); p0.appendChild(nb); p0.appendChild(document.createTextNode(st.text)); bx.appendChild(p0);
      var b1 = el('button'); b1.type = 'button'; b1.appendChild(el('b', null, 'point the way')); b1.appendChild(el('div', 'small', st.h.name + ' takes you up and on to /' + st.b.path));
      b1.addEventListener('click', function () { bx.hidden = true; solLeave(); flyTo(st.b); });
      var b2 = el('button'); b2.type = 'button'; b2.appendChild(el('b', null, 'I\'ll wander there myself')); b2.appendChild(el('div', 'small', 'take off; it\'s in the ' + st.b.fam + ' galaxy'));
      b2.addEventListener('click', function () { bx.hidden = true; launch(); });
      bx.appendChild(b1); bx.appendChild(b2); bx.hidden = false;
      return;
    }
    var box = $('results'), name = h.n, q = name.toLowerCase().replace(/^the /, ''), dm = DEMONYM[q];
    var seen = {}, hits = [];
    [q, dm, h.c && h.c.n.toLowerCase()].forEach(function (w) { if (!w) return; search(w).forEach(function (r) { if (!seen[r.b.path]) { seen[r.b.path] = 1; hits.push(r.b); } }); });
    box.textContent = '';
    box.appendChild(el('div', 'small', name + (surf.sol ? ' · ' + surf.sol.name + ', belongs to humanity' : '')));
    if (!hits.length) box.appendChild(el('div', 'none', 'no directories about it yet'));
    hits.slice(0, 5).forEach(function (b) {
      var bt = el('button'); bt.type = 'button'; bt.appendChild(el('b', null, '/' + b.path)); bt.appendChild(el('div', 'small', 'leave ' + surf.sol.name + ' and fly there'));
      bt.addEventListener('click', function () { box.hidden = true; solLeave(); flyTo(b); });
      box.appendChild(bt);
    });
    box.hidden = false;
  }
  // taking off: up through the forms, helicopter, plane, ship, and out
  function launch() {
    if (!surf || !surf.sol) return;
    surf.launch = { t: 0 };
    say('taking off', 2000); sfx('launch');
  }
  function spawnOnEarth() {
    var S = solSetup(); if (!S || !plReady()) return false;
    var earth = S.planets[2]; solMove();
    var out = norm({ x: 0.3, y: 0.4, z: 0.8 }), off = standoff(earth);
    earth.vx = earth.vy = earth.vz = 0; earth.GM = 0;
    ship.landed = { b: earth, ox: out.x * off, oy: out.y * off, oz: out.z * off };
    ship.x = earth.x + ship.landed.ox; ship.y = earth.y + ship.landed.oy; ship.z = earth.z + ship.landed.oz;
    var big = EARTH_X ? EARTH_X.t.filter(function (tw) { return tw[3] <= 1; }) : EARTH_AREAS;
    return solStart(earth, big[Math.floor(Math.random() * big.length)]);
  }
  function solLeave() { if (!surf || !surf.sol) return; var o = surf.sol; endSurface(); ship.landed = null; ship.undocked = o; ship.dockWait = 1.2; }
  function stepPlanet(dt) {
    var s = surf, P = s.P;
    s.t += dt;
    var turn = (keys.right || keys.sright ? 1 : 0) - (keys.left || keys.sleft ? 1 : 0) + touch.sx;
    var climb = (keys.up ? 1 : 0) - (keys.down ? 1 : 0) - touch.sy;
    var up = vnorm(s.p), r = vlen(s.p), alt = r - PL_R;
    // turning: the heading goes round "up"; climbing tips the nose
    var ta = clamp(turn, -1, 1) * dt * 1.3, t3 = vcross(up, s.h);
    s.h = vnorm(vadd(vscale(s.h, Math.cos(ta)), t3, -Math.sin(ta)));
    s.pitch = clamp(s.pitch + clamp(climb, -1, 1) * dt * 1.1, -1.5, 1.5);
    if (s.launch) {
      // the take-off: nose up, faster and faster, through the forms and out
      s.launch.t += dt; climb = 0; turn = 0;
      s.pitch += (Math.min(0.7, 0.2 + s.launch.t * 0.25) - s.pitch) * Math.min(1, dt * 2);
      s.v = 8 + Math.pow(s.launch.t, 2.2) * 30;
    }
    // faster high up, slower near the ground; on foot, walking pace
    var form = formAt(P.sol ? vlen(s.p) - plGround(P, up) : alt, P), vmax = form === 'walker' ? (P.sol ? 3.5 : 9) : 30 + Math.max(0, alt) * 0.9;
    if (form !== s.form) { if (s.form && P.sol && !s.launch) say(form === 'walker' ? 'on foot now: an astronaut. walk with w, look with the arrows, climb to fly again' : form === 'heli' ? 'a helicopter now' : form === 'plane' ? 'a plane now' : 'your ship again', 2600); s.form = form; }
    if (form === 'walker' && climb < 0 && alt < 4) climb = 0;
    if (keys.fwd || touch.fwd) s.v = Math.min(vmax, s.v + dt * Math.max(60, vmax * 0.8));
    if (keys.rev || touch.rev) s.v = Math.max(-vmax * 0.5, s.v - dt * Math.max(60, vmax));
    if (s.v > vmax && !s.launch) s.v += (vmax - s.v) * Math.min(1, dt * 2);
    if (s.v < -vmax * 0.5) s.v += (-vmax * 0.5 - s.v) * Math.min(1, dt * 2);
    // forward goes where you look; back goes back along the ground, whichever way you're looking
    var f = s.v < 0 ? s.h : vadd(vscale(s.h, Math.cos(s.pitch)), up, Math.sin(s.pitch));
    s.p = vadd(s.p, f, s.v * dt);
    // the heading stays along the ground as you go round
    up = vnorm(s.p); s.h = vnorm(vadd(s.h, up, -vdot(s.h, up)));
    // never into the land or what stands on it: held just over it, looking wherever you look
    var gr = floorAt(P, up);
    if (vlen(s.p) < gr) s.p = vscale(up, vlen(s.p) + (gr - vlen(s.p)) * Math.min(1, dt * 8 + (gr - vlen(s.p) > 4 ? 0 : 1)));
    r = vlen(s.p);
    var gliding = !!s.glide;
    if (gliding) { plGlideStep(s, dt); up = vnorm(s.p); r = vlen(s.p); }
    // high enough, climbing: out, back to space, where you were and the way you were going
    if (!gliding && r > PL_R * PL_OUT && s.pitch > 0 && s.v > 5) {
      var fw = vadd(vscale(s.h, Math.cos(s.pitch)), vnorm(s.p), Math.sin(s.pitch)), to = null;
      P.rel.forEach(function (rl) { if (vdot(fw, rl.dir) > 0.96 && !to) to = rl.b; });
      var wasLaunch = !!s.launch, fromEarth = P.sol && P.name === 'Earth', Lb = ship.landed;
      if (Lb && Lb.b) { var od = vnorm(s.p), oo = plSpaceOff(Lb.b, r); Lb.ox = od.x * oo; Lb.oy = od.y * oo; Lb.oz = od.z * oo; }
      veilStart(1.6, 0.03);
      takeOff();
      if (!to && Lb && Lb.b) {
        var fwn = vnorm(fw), sp0 = ship.spd || 80;
        ship.yaw = Math.atan2(fwn.x, fwn.z); ship.pitch = clamp(Math.asin(clamp(fwn.y, -1, 1)), -1.45, 1.45);
        ship.vx = (Lb.b.vx || 0) + fwn.x * sp0; ship.vy = (Lb.b.vy || 0) + fwn.y * sp0; ship.vz = (Lb.b.vz || 0) + fwn.z * sp0;
      }
      // off earth: out where the universe always began, as it was
      if (fromEarth || wasLaunch) say('off you go. the universe is all round; Earth is right here to come back to', 5000);
      if (to) { say('on to ' + to.name + ', close in meaning', 4000); flyTo(to); }
      return;
    }
    if (!gliding && r > PL_R * 3.6) s.p = vscale(up, PL_R * 3.6);
    if (P.name === 'Earth') RED_ZONES.forEach(function (z) {
      // red: you can't go through. pushed back out to its edge
      var u2 = vnorm(s.p), c = vdot(u2, z.d), lim = Math.cos(z.ar);
      if (c > lim && vlen(s.p) - PL_R < Math.min(220, z.ar * PL_R * 17)) {
        var away = vnorm(vadd(u2, z.d, -c)); if (!isFinite(away.x)) away = tangents(z.d).e1;
        var nd = vnorm(vadd(vscale(z.d, lim), away, Math.sin(z.ar) * 1.02)), rr2 = vlen(s.p);
        s.p = vscale(nd, rr2); s.v *= 0.3; s.h = vnorm(vadd(s.h, nd, -vdot(s.h, nd)));
      }
    });
    if (P.sol) { s.overT = (s.overT || 0) - dt; if (s.overT <= 0) { s.overT = 0.3; var ll0 = v2ll(vnorm(s.p)); s.overC = P.name === 'Earth' ? countryAt(ll0[0], ll0[1]) : null; } }
    else { var ld = plLand(P, vnorm(s.p), 0); s.over = ld > 0.35 && P.lastWho >= 0 ? P.chans[P.lastWho] : null; }
    // passing close by something: its soft note, once a while
    if (AC && soundOn && !document.hidden) P.feats.forEach(function (ft) {
      if (vlen(vadd(ft.pos, s.p, -1)) < 120 && T - ft.s.heard > 8) { ft.s.heard = T; sfNote(ft.s); }
    });
    if (P.w.weather === 'storm' && !RM && alt < 160 && Math.random() < dt * 0.15) s.flash = 1;
    s.flash = Math.max(0, s.flash - dt * 3);
    P.moons.forEach(function (m) { m.a += dt * m.sp; });
  }
  // ---------- planets-steady: new marks while you're there. each rises in its own spot (the land under it eases up or
  // down, the thing grows from the ground; reduced motion: it's just there); nothing else moves. merging old marks into
  // towns waits for the next visit ----------
  function linesOf(b) { return (b.chans || []).reduce(function (n, c) { return n + c.lines.length; }, 0); }
  function plAddNew(s) {
    var P = s.P, b = s.b, n = linesOf(b), now = performance.now();
    // looked at again now and then while you're there
    if (now - (s.landAt || 0) > 20000) { s.landAt = now; landFetch(b); if (LIVE_ON) loadRooms((b.chans || []).concat(b.talks || [])); }
    if (P.landV === LAND_V && P.linesN === n) return;
    var first = P.noLand && LAND[b.path] && LAND[b.path].chans;
    P.landV = LAND_V; P.linesN = n;
    // the kept land came while still coming in from orbit: built again, nobody near enough to see it change
    if (first && s.t < 4) { plRebuild(s); return; }
    if (first) P.noLand = false;
    var conts = planetLand(b), have = {}, add = [], r0 = P.regions.length;
    P.feats.forEach(function (f) { have[f.s.k] = 1; });
    conts.forEach(function (L) {
      var C = P.chans.filter(function (x) { return x.p === L.p; })[0] || plCont(P, L, P.chans.length);
      C.byKey = L.byKey;
      if (first) L.towns.forEach(function (tw) { if (!have[tw[0]]) { have[tw[0]] = 1; add = add.concat(landFeat(P, C, tw, true)); } });
      L.recs.forEach(function (r) { if (!have[r[0]]) { have[r[0]] = 1; add = add.concat(landFeat(P, C, r, false)); } });
    });
    // lines loaded since: names and words for the marks already there
    P.feats.forEach(function (f) {
      var C = P.chans[f.s.ci], l = C && C.byKey && C.byKey[f.s.k];
      if (!l) return;
      f.s.hid = !!l.hid; f.s.text = l.hid ? '' : l[1]; f.s.who = l.hid ? (f.s.w !== 'p' ? f.s.w : null) : l[0];
      if (!l.hid) f.s.v = meaningOf(l[1]);
    });
    if (!add.length) return;
    add.forEach(function (f) { f.base = plBaseAt(P, f.d, f.reg); P.feats.push(f); });
    plSortFeats(P);
    var regs = P.regions.slice(r0);
    add.filter(function (f) { return !f.part; }).forEach(function (f, i) { plGrowStart(s, f, i ? [] : regs); });
  }
  function plRebuild(s) {
    var P0 = s.P;
    if (P0.buf && gl) gl.deleteBuffer(P0.buf);
    plGrowFree(P0); patchFree(s);
    s.P = plBuild(s.b); s.w = s.P.w; s.P.linesN = linesOf(s.b);
  }
  function plGrowStart(s, f, regs) {
    var P = s.P, ico = P.ico, parts = P.feats.filter(function (q) { return q.s === f.s; }), vs = [], old = [], nw = [], fs = {};
    var cosA = parts.map(function (q) { return Math.cos(Math.min(3, q.ar * 1.15 + 0.02)); });
    if (!P.vf) { P.vf = ico.v.map(function () { return []; }); ico.f.forEach(function (fc, fi) { P.vf[fc[0]].push(fi); P.vf[fc[1]].push(fi); P.vf[fc[2]].push(fi); }); }
    for (var i = 0; i < ico.v.length; i++) {
      var d = ico.v[i], hit = false;
      for (var j = 0; j < parts.length && !hit; j++) if (vdot(d, parts[j].d) > cosA[j]) hit = true;
      for (var k = 0; k < regs.length && !hit; k++) if (vdot(d, regs[k].d) > regs[k].cosC) hit = true;
      if (!hit) continue;
      vs.push(i); old.push(P.hs[i]); nw.push(plHeight(P, d));
      if (regs.length) { plLand(P, d, 0); P.who[i] = P.lastWho; }
      P.vf[i].forEach(function (fi) { fs[fi] = 1; });
    }
    // the thing itself, made where it stands, then drawn growing from the ground
    var T = []; plEmit(P, parts, T);
    var o = vscale(f.d, PL_R + Math.max(plHeight(P, f.d), PL_SEA)), gw = { f: f, o: o, n: T.length / 10, buf: null, k: RM ? 1 : 0, e: RM ? 1 : 0, vs: vs, old: old, nw: nw,
      faces: Object.keys(fs).map(Number).sort(function (a, c) { return a - c; }) };
    if (gw.n) {
      for (var q = 0; q < T.length; q += 10) { T[q] -= o.x; T[q + 1] -= o.y; T[q + 2] -= o.z; }
      gw.buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, gw.buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(T), gl.STATIC_DRAW);
    }
    P.grows.push(gw);
    // the near ground's detail there is made again
    if (s.patch && vdot(f.d, s.patch.c) > Math.cos((s.patch.R + f.sz * 3) / PL_R)) s.patchStale = true;
  }
  function plGrowStep(s, dt) {
    var P = s.P, lo = 1e9, hi = -1;
    P.grows.forEach(function (gw) {
      if (gw.done) return;
      gw.k = RM ? 1 : Math.min(1, gw.k + dt / 1.6); gw.e = gw.k * gw.k * (3 - 2 * gw.k);
      for (var i = 0; i < gw.vs.length; i++) P.hs[gw.vs[i]] = gw.old[i] + (gw.nw[i] - gw.old[i]) * gw.e;
      gw.faces.forEach(function (fi) { plFace(P, fi, P.data, fi * 30); if (fi < lo) lo = fi; if (fi > hi) hi = fi; });
      if (gw.k >= 1) gw.done = true;
    });
    if (hi >= lo) { gl.bindBuffer(gl.ARRAY_BUFFER, P.buf); gl.bufferSubData(gl.ARRAY_BUFFER, lo * 120, P.data.subarray(lo * 30, (hi + 1) * 30)); }
  }
  function plGrowDraw(s, U) {
    s.P.grows.forEach(function (gw) {
      if (!gw.buf) return;
      gl.bindBuffer(gl.ARRAY_BUFFER, gw.buf); plAttrib(plProg);
      gl.uniform3f(U.uO, gw.o.x, gw.o.y, gw.o.z); gl.uniform1f(U.uS, Math.max(0.02, gw.e)); gl.drawArrays(gl.TRIANGLES, 0, gw.n);
    });
    gl.uniform3f(U.uO, 0, 0, 0); gl.uniform1f(U.uS, 1);
  }
  function plGrowFree(P) { if (P && P.grows && gl) P.grows.forEach(function (gw) { if (gw.buf) gl.deleteBuffer(gw.buf); }); if (P) P.grows = []; }
  // what a mark says when tapped: its line, or what's left to know of it
  function plRead(o) {
    if (o.text) return whoName(o.who || o.w) + ': ' + o.text;
    if (o.hid) return 'from someone you don\'t see';
    if (o.n > 1) return o.n + ' messages, the first ' + ago(o.t * 1000);
    return (o.w && o.w !== 'p' ? whoName(o.w) + ', ' : '') + ago(o.t * 1000) + '. no longer in the room to read';
  }
  // ---------- end planets-steady (growing) ----------

  function plAttrib(prog, stride) {
    var st = 40;
    [['aP', 3, 0], ['aN', 3, 12], ['aC', 3, 24], ['aE', 1, 36]].forEach(function (a) { var loc = prog[a[0]]; if (loc < 0) return; gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, a[1], gl.FLOAT, false, st, a[2]); });
  }
  function plDraw(dt) {
    var s = surf, P = s.P, cam = plCamera(s), k = Q === 2 ? Math.min(DPR, 1.5) : Q === 1 ? 1 : 0.7, sz = glSize(k), Tm = RM ? 0 : T;
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    // the sky: stars, the sun, the air lit by it
    gl.useProgram(plSky);
    gl.uniform3f(plSky.u.uCam, s.p.x, s.p.y, s.p.z); gl.uniform3f(plSky.u.uR, cam.r.x, cam.r.y, cam.r.z); gl.uniform3f(plSky.u.uU, cam.u.x, cam.u.y, cam.u.z); gl.uniform3f(plSky.u.uF, cam.f.x, cam.f.y, cam.f.z);
    gl.uniform3f(plSky.u.uSun, P.sun.x, P.sun.y, P.sun.z); gl.uniform3f(plSky.u.uSunC, P.sunC[0], P.sunC[1], P.sunC[2]);
    gl.uniform2f(plSky.u.uTan, cam.tx, cam.ty); gl.uniform2f(plSky.u.uOff, cam.ox, cam.oy); gl.uniform2f(plSky.u.uRes, sz.w, sz.h);
    var B = P.bio; gl.uniform3f(plSky.u.uAirT, B.air[0], B.air[1], B.air[2]);
    gl.uniform1f(plSky.u.uRp, PL_R); gl.uniform1f(plSky.u.uRa, PL_R + PL_AIR); gl.uniform1f(plSky.u.uAur, P.w.weather === 'aurora' ? 1 : 0); gl.uniform1f(plSky.u.uT, Tm);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    glQuad(plSky);
    gl.useProgram(plProg);
    var U = plProg.u; if (U.uDis) gl.uniform1f(U.uDis, 1);
    gl.uniformMatrix4fv(U.uVP, false, cam.VP);
    gl.uniform3f(U.uCam, s.p.x, s.p.y, s.p.z); gl.uniform3f(U.uSun, P.sun.x, P.sun.y, P.sun.z); gl.uniform3f(U.uSunC, P.sunC[0], P.sunC[1], P.sunC[2]);
    gl.uniform1f(U.uRp, PL_R); gl.uniform1f(U.uRa, PL_R + PL_AIR); gl.uniform1f(U.uT, Tm); gl.uniform1f(U.uCool, B.frozen > 0.5 ? 1 : 0); gl.uniform3f(U.uAirT, B.air[0], B.air[1], B.air[2]); gl.uniform3f(U.uSeaC, B.sea[0], B.sea[1], B.sea[2]);
    gl.uniform1f(U.uCover, P.cover); gl.uniform1f(U.uStorm, P.w.weather === 'storm' || P.w.weather === 'rain' ? 1 : 0);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.CULL_FACE);
    function ball(o, sc, mode, air) {
      gl.bindBuffer(gl.ARRAY_BUFFER, PL_BALL.buf); plAttrib(plProg); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, PL_BALL.ibuf);
      gl.uniform3f(U.uO, o.x, o.y, o.z); gl.uniform1f(U.uS, sc); gl.uniform1f(U.uMode, mode); gl.uniform1f(U.uAir, air);
      gl.drawElements(gl.TRIANGLES, PL_BALL.n, gl.UNSIGNED_SHORT, 0);
    }
    // moons, outside the air
    P.moons.forEach(function (m) { ball(v3(Math.cos(m.a) * m.r, Math.sin(m.a) * m.r * m.tilt, Math.sin(m.a) * m.r), m.s, 3, 0); });
    // the land and what stands on it
    if (U.uDis) gl.uniform1f(U.uDis, 1);
    if (P.newDraw) { plAddNew(s); plGrowStep(s, dt); }
    patchTick(s);
    gl.bindBuffer(gl.ARRAY_BUFFER, P.buf); plAttrib(plProg);
    gl.uniform3f(U.uO, 0, 0, 0); gl.uniform1f(U.uS, 1); gl.uniform1f(U.uMode, 0); gl.uniform1f(U.uAir, 1);
    if (U.uHole) { if (s.patch && s.patch.k >= 1) gl.uniform4f(U.uHole, s.patch.c.x, s.patch.c.y, s.patch.c.z, s.patch.hole); else gl.uniform4f(U.uHole, 0, 0, 0, 0); }
    gl.drawArrays(gl.TRIANGLES, 0, P.landN || P.n);
    // (planets-steady) what stands on the land is never cut out with the ground under the near detail: nothing blinks
    // out as that moves along with you
    if (P.landN && P.n > P.landN) { if (U.uHole) gl.uniform4f(U.uHole, 0, 0, 0, 0); gl.drawArrays(gl.TRIANGLES, P.landN, P.n - P.landN); }
    if (P.grows && P.grows.length) plGrowDraw(s, U);
    nearDraw(s, U, Tm);
    // the sea, then the clouds, see-through
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    ball(v3(0, 0, 0), PL_R + PL_SEA, 1, 1);
    gl.depthMask(false);
    ball(v3(0, 0, 0), PL_R + 72, 2, 1);
    gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    [plProg.aP, plProg.aN, plProg.aC, plProg.aE].forEach(function (l) { if (l >= 0) gl.disableVertexAttribArray(l); });
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    // into the main canvas
    g.setTransform(DPR, 0, 0, DPR, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    var fadeIn = clamp(s.t / (s.glide ? 1.3 : 0.9), 0, 1), fadeOut = s.glide ? 0 : clamp((vlen(s.p) - PL_R * 2.85) / (PL_R * (PL_OUT - 2.85)), 0, 1), a = Math.min(fadeIn, 1 - fadeOut);
    fadeIn = fadeIn * fadeIn * (3 - 2 * fadeIn); a = Math.min(fadeIn, 1 - fadeOut);
    if (a < 1) { plSpacePose(s, cam); render(dt); g.setTransform(DPR, 0, 0, DPR, 0, 0); }
    // passing through something: no walls, the view just blurs while you're inside it
    var thru = 0;
    P.feats.forEach(function (ft) { if (!ft.pos) return; var dd = vlen(vadd(ft.pos, s.p, -1)), rr = Math.max(8, ft.sz * 0.7 + (ft.top || 0) * 0.3); if (dd < rr) thru = Math.max(thru, 1 - dd / rr); });
    if (P.places) P.places.forEach(function (pl) { if (pl.kind !== 'mark') return; var dd = vlen(vadd(vscale(pl.d, plGround(P, pl.d) + 4), s.p, -1)); if (dd < 10) thru = Math.max(thru, 1 - dd / 10); });
    (s.cities || []).forEach(function (cc) { cc.cy.B.forEach(function (b) { var ex = Math.min(b.w / 2 - Math.abs(cc.lx - b.x), b.d / 2 - Math.abs(cc.ly - b.y), b.h - cc.lz); if (ex > -0.25) thru = Math.max(thru, clamp((ex + 0.25) / 0.4, 0, 1) * 0.9); }); });
    s.thru = thru;
    if (thru > 0.02 && 'filter' in g) { g.filter = 'blur(' + (thru * 7).toFixed(1) + 'px)'; g.globalAlpha = a; g.drawImage(glc, 0, 0, W, H); g.filter = 'none'; }
    else if (thru > 0.02) { g.globalAlpha = a * 0.5; g.drawImage(glc, -3 * thru, 0, W, H); g.drawImage(glc, 3 * thru, 0, W, H); }
    else { g.globalAlpha = a; g.drawImage(glc, 0, 0, W, H); }
    g.globalAlpha = 1;
    if (a > 0.6) drawOrbitHint(s, a);
    if (a < 0.6) return;
    // what's drawn over it: the creatures, the little hatched things, names, what you can tap
    var w = P.w, list = [];
    function onGroundD(d0, dx, dz, lift) { var t3 = tangents(d0), d = vnorm(vadd(vadd(vscale(d0, PL_R), t3.e1, dx), t3.e2, dz)); return vscale(d, plGround(P, d) + lift); }
    if (P.sol) { s.cities = []; solOverlay(cam, s, list, Tm); if (P.dirs) { var l0 = list.length; drawEarthDirs(cam, s, list, Tm); thinLabels(list, l0, 3); } solPeople(cam, s, list, Tm); }
    (surf.b.folk || []).forEach(function (n, i) {
      var pc = personColour(n); if (pc.helper) return;
      var rs = seeded('sky ' + n + surf.b.path), ax2 = vnorm(v3(rs() - 0.5, rs() - 0.5, rs() - 0.5)), t3 = tangents(ax2), sp = (0.03 + rs() * 0.04) * (rs() < 0.5 ? -1 : 1), rr = PL_R * (1.18 + rs() * 0.3), a0 = rs() * 6.283;
      function at(a) { return vscale(vadd(vscale(t3.e1, Math.cos(a)), t3.e2, Math.sin(a)), rr); }
      var a = a0 + Tm * sp, p1 = at(a);
      if (!plProj(cam, s, at(a + 0.01 * Math.sign(sp)))) return;
      var nx = PP.x, ny = PP.y;
      if (!plProj(cam, s, p1)) return;
      list.push({ d: PP.d, f: drawOrbiter, o: { m: shipOf(n), cols: shipCols(hslHex(pc.hue, 0.7, 0.64)), ang: Math.atan2(ny - PP.y, nx - PP.x), n: n, css: pc.css }, x: PP.x, y: PP.y, k: PP.k, far: true });
    });
    drawSkyNear(cam, s, P, Tm);
    // the worlds closest in meaning, as bright stars where they really are, joined like a constellation
    s.stars = [];
    var prev = null;
    P.rel.forEach(function (rl) {
      if (!plProj(cam, s, vadd(s.p, rl.dir, 40000))) { prev = null; return; }
      var sx = PP.x, sy = PP.y;
      if (prev) { g.strokeStyle = 'rgba(200,215,255,.18)'; g.lineWidth = 1; g.beginPath(); g.moveTo(prev[0], prev[1]); g.lineTo(sx, sy); g.stroke(); }
      prev = [sx, sy];
      var tw2 = 0.8 + 0.2 * Math.sin(Tm * 2 + rl.s * 9), gs2 = 10 + rl.s * 14;
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = tw2; g.drawImage(glowS(rl.b.ph), sx - gs2, sy - gs2, gs2 * 2, gs2 * 2); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
      g.font = '600 11px system-ui, sans-serif'; g.textAlign = 'center'; g.fillStyle = 'rgba(225,232,255,.8)'; g.fillText(rl.b.name, sx, sy + gs2 + 4); g.textAlign = 'left';
      s.stars.push({ x: sx, y: sy, rl: rl });
    });
    s.hits = [];
    var dtl = Math.min(0.1, dt || 0.016);
    P.feats.forEach(function (ft) {
      if (ft.part || !ft.pos) return;
      var on = plProj(cam, s, ft.pos), d = on ? PP.d : vlen(vadd(ft.pos, s.p, -1));
      // (planets-steady) near: who made it, softly, in at one distance and out a little further, so it never blinks.
      // from afar the land stays clean
      var want = d < (ft.near ? LBL_OUT : LBL_IN) ? 1 : 0; ft.near = want > 0;
      ft.la = RM ? want : (ft.la || 0) + (want - (ft.la || 0)) * Math.min(1, dtl * 4);
      if (!on) return;
      s.hits.push({ o: ft.s, x: PP.x, y: PP.y, r: Math.max(18, ft.sz * PP.k * 1.2), d: d });
      // searched for: what's close in meaning glows
      var gk = s.glow ? s.glow.score(ft) : 0;
      if (gk > 0) { var gr2 = Math.max(26, ft.sz * PP.k * 1.6) * (1 + 0.15 * Math.sin(Tm * 4)); g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.min(1, gk * 1.3); g.drawImage(glowS(52), PP.x - gr2, PP.y - gr2, gr2 * 2, gr2 * 2); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
      if (ft.la > 0.01 || gk > 0.5) {
        // a glow in its maker's colour (a helper's is white), and their name: 🤖 and the helper's, or the person's as
        // the room shows them (a username, or their seat)
        var who = ft.s.who, pc = who ? personColour(who) : null, gr3 = Math.max(22, ft.sz * PP.k * 1.3), al = Math.max(ft.la, gk > 0.5 ? 1 : 0);
        g.globalCompositeOperation = 'lighter'; g.globalAlpha = al * (who ? 0.5 : 0.2); g.drawImage(glowS(pc ? pc.hue : 215), PP.x - gr3, PP.y - gr3, gr3 * 2, gr3 * 2); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
        var lb = ft.s.n > 1 ? ft.s.n + ' messages' : who ? whoName(who) : '';
        if (lb) list.push({ d: d - 1e5 - (ft.la > 0.98 ? 1e4 : 0), label: lb, x: PP.x, y: PP.y - 8, a: al });
      }
    });
    var taken = [];
    list.filter(function (it) { return it.label; }).sort(function (a2, c) { return a2.d - c.d; }).forEach(function (it) {
      g.font = '600 12px system-ui, sans-serif';
      var tw = g.measureText(it.label).width + 18, bx = [it.x - tw / 2, it.y - 22, it.x + tw / 2, it.y];
      if (taken.some(function (q) { return bx[0] < q[2] && bx[2] > q[0] && bx[1] < q[3] && bx[3] > q[1]; })) it.skip = true; else taken.push(bx);
    });
    list.sort(function (a2, c) { return c.d - a2.d; });
    list.forEach(function (it) {
      if (it.skip) return;
      if (it.label) {
        g.font = '600 12px system-ui, sans-serif'; g.textAlign = 'center';
        var tw = g.measureText(it.label).width + 18;
        g.globalAlpha = it.a; g.fillStyle = 'rgba(12,14,26,.72)'; g.beginPath();
        if (g.roundRect) g.roundRect(it.x - tw / 2, it.y - 22, tw, 22, 11); else g.rect(it.x - tw / 2, it.y - 22, tw, 22);
        g.fill(); g.fillStyle = '#eef0fb'; g.fillText(it.label, it.x, it.y - 7); g.textAlign = 'left'; g.globalAlpha = 1;
        return;
      }
      // ships up in the sky are seen from much further than what's on the ground
      var fog = it.far ? clamp(1.3 - it.d / (PL_R * 5), 0.3, 1) : clamp(1.4 - it.d / 900, 0, 1);
      if (fog <= 0) return;
      it.o.fog = fog;
      g.globalAlpha = fog; it.f(it.o, it.x, it.y, it.k, w, Tm); g.globalAlpha = 1;
    });
    // you: on our planets, what you are by height, seen from just behind
    if (P.sol && s.form) {
      var vm = s.form === 'ship' ? myShip() : VEHICLES[s.form], S = s.form === 'walker' ? 26 : s.form === 'ship' ? 18 : 22, vx = cam.cx, vy = H - (s.form === 'walker' ? 120 : 110);
      var bank = clamp(((keys.right ? 1 : 0) - (keys.left ? 1 : 0) + touch.sx) * 0.35, -0.5, 0.5), cb = Math.cos(bank), sb = Math.sin(bank);
      drawModel(g, vm, function (lx, ly, lz) { var x = lx * cb - ly * sb, y = lx * sb + ly * cb; return { x: vx + x * S, y: vy - y * S - lz * S * 0.32, d: -lz * 1 - y * 0.2 }; }, shipCols(state.colour || MY_COLOUR), performance.now() / 1000);
    }
    // weather close to the ground: rain or snow going by
    var alt = vlen(s.p) - PL_R;
    if ((w.weather === 'rain' || w.weather === 'storm' || w.weather === 'snow') && alt < 70) {
      if (!s.drops) { var rr = seeded('drops'); s.drops = []; for (var q = 0; q < (Q > 0 ? 220 : 90); q++) s.drops.push([rr(), rr(), 0.5 + rr()]); }
      var snow = w.weather === 'snow', wa = clamp((70 - alt) / 30, 0, 1);
      g.globalAlpha = wa; g.strokeStyle = 'rgba(200,215,255,.35)'; g.fillStyle = 'rgba(240,245,255,.8)'; g.lineWidth = 1; g.beginPath();
      s.drops.forEach(function (d) {
        var y = ((d[1] + Tm * (snow ? 0.05 : 0.9) * d[2]) % 1) * H, x = ((d[0] + (snow ? Math.sin(Tm * 0.5 + d[1] * 9) * 0.01 : 0)) % 1 + 1) % 1 * W;
        if (snow) g.fillRect(x, y, 2 * d[2], 2 * d[2]); else { g.moveTo(x, y); g.lineTo(x - 2, y + 12 * d[2]); }
      });
      g.stroke(); g.globalAlpha = 1;
    }
    if (s.flash > 0) { g.fillStyle = 'rgba(230,235,255,' + s.flash * 0.45 + ')'; g.fillRect(0, 0, W, H); }
    if (s.read) {
      g.font = '13px system-ui'; g.textAlign = 'center';
      var rw = Math.min(W - 40, g.measureText(s.read).width + 28), cx = cam.cx;
      g.fillStyle = 'rgba(12,14,26,.85)'; g.beginPath(); if (g.roundRect) g.roundRect(cx - rw / 2, H - 132, rw, 34, 17); else g.rect(cx - rw / 2, H - 132, rw, 34); g.fill();
      g.fillStyle = '#fff'; g.fillText(s.read, cx, H - 110, rw - 20); g.textAlign = 'left';
    }
  }

  function sfWrap(d) { return d - Math.round(d / SF_W) * SF_W; }
  var SP = { x: 0, y: 0, s: 0, d: 0 };
  function sfProj(x, y, z) {
    var rx = sfWrap(x - surf.x), rz = sfWrap(z - surf.z), sn = Math.sin(surf.yaw), cs = Math.cos(surf.yaw);
    var fw = rx * sn + rz * cs, sd = rx * cs - rz * sn;
    if (fw < 8 || fw > 2000) return false;
    var f = F * 0.9 / fw, hz = sfHorizon();
    SP.x = sfCX() + sd * f; SP.y = hz + (surf.alt - y) * f; SP.s = f; SP.d = fw;
    return SP.x > -400 && SP.x < W + 400;
  }
  function sfCX() { return open && W > 700 ? (W - 420) / 2 : W / 2; }
  function sfHorizon() { return (open && W <= 700 ? H * 0.2 : H * 0.42) - (surf.alt - 90) * 0.15; }
  function stepSurface(dt) {
    if (surf.gl) { stepPlanet(dt); return; }
    var s = surf;
    s.t += dt;
    if (s.t < 1.2) return;
    var turn = (keys.right || keys.sright ? 1 : 0) - (keys.left || keys.sleft ? 1 : 0) + touch.sx;
    var climb = (keys.up ? 1 : 0) - (keys.down ? 1 : 0) - touch.sy;
    s.yaw = wrapA(s.yaw + clamp(turn, -1, 1) * dt * 1.4);
    s.alt = clamp(s.alt + clamp(climb, -1, 1) * dt * 90, 25, 260);
    if (keys.fwd || touch.fwd) s.v = Math.min(260, s.v + dt * 160);
    if (keys.rev || touch.rev) s.v = Math.max(0, s.v - dt * 160);
    s.x = sfWrap(s.x + Math.sin(s.yaw) * s.v * dt); s.z = sfWrap(s.z + Math.cos(s.yaw) * s.v * dt);
    // passing close by a shape: its soft note, once a while
    if (AC && soundOn && !document.hidden) s.w.shapes.forEach(function (sh) {
      var dx = sfWrap(sh.x - s.x), dz = sfWrap(sh.z - s.z);
      if (dx * dx + dz * dz < 150 * 150 && T - sh.heard > 8) { sh.heard = T; sfNote(sh); }
    });
    if (s.w.weather === 'storm' && !RM && Math.random() < dt * 0.15) s.flash = 1;
    s.flash = Math.max(0, s.flash - dt * 3);
  }
    function sfNote(sh) {
    var o = AC.createOscillator(), gn = AC.createGain(), t = AC.currentTime;
    o.type = 'sine';
    o.frequency.value = CALM[Math.abs(hash(sh.kind)) % CALM.length] * (sh.kind === 'mountain' || sh.kind === 'sea' ? 0.5 : sh.kind === 'crystal' || sh.kind === 'spire' ? 2 : 1);
    gn.gain.setValueAtTime(0, t); gn.gain.linearRampToValueAtTime(0.035, t + 0.4); gn.gain.exponentialRampToValueAtTime(0.0005, t + 3);
    o.connect(gn); gn.connect(master); o.start(t); o.stop(t + 3.1);
  }
  function drawSurface(dt) {
    var s = surf, w = s.w, b = s.b, cool = b.cool, hz = sfHorizon(), cx = sfCX(), Tm = cool || RM ? 0 : T;
    var sh = starHue(b.parent), ph = cool ? 205 : b.ph;
    // the sky: day or night, the star low on one side, moons from long reply chains, aurora when it's glad
    var sky = g.createLinearGradient(0, 0, 0, hz);
    if (w.day) { sky.addColorStop(0, 'hsl(' + sh + ',45%,38%)'); sky.addColorStop(1, 'hsl(' + sh + ',55%,72%)'); }
    else { sky.addColorStop(0, '#04050c'); sky.addColorStop(1, cool ? '#1a2234' : 'hsl(' + sh + ',35%,16%)'); }
    g.fillStyle = sky; g.fillRect(0, 0, W, hz + 1);
    if (!w.day) {
      var rs = seeded('sfsky ' + b.chan.id);
      g.fillStyle = 'rgba(255,255,255,.75)';
      for (var i = 0; i < 160; i++) { var a = rs() * 6.283, el2 = rs(); var x = cx + wrapA(a - s.yaw) * W * 0.5, y = hz - el2 * hz; if (x > 0 && x < W) g.fillRect(x, y, rs() < 0.1 ? 2 : 1, 1); }
    }
    var sa = wrapA(1.1 - s.yaw), sx = cx + sa * W * 0.5;
    if (Math.abs(sa) < 1.6) { var sr = w.day ? 70 : 40; g.globalCompositeOperation = 'lighter'; g.globalAlpha = w.day ? 0.9 : 0.5; g.drawImage(glowS(sh), sx - sr * 3, hz * 0.45 - sr * 3, sr * 6, sr * 6); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
    for (var m = 0; m < w.moons; m++) {
      var ma = wrapA(-0.8 + m * 1.3 + Tm * 0.01 - s.yaw), mx = cx + ma * W * 0.5, my = hz * (0.25 + 0.15 * m);
      if (Math.abs(ma) < 1.6) { g.fillStyle = 'hsl(' + ph + ',12%,' + (w.day ? 88 : 78) + '%)'; g.globalAlpha = w.day ? 0.55 : 0.9; g.beginPath(); g.arc(mx, my, 16 - m * 3, 0, 6.283); g.fill(); g.globalAlpha = 1; }
    }
    if (w.weather === 'aurora' && Q > 0) {
      g.globalCompositeOperation = 'lighter';
      for (var k = 0; k < 3; k++) {
        g.strokeStyle = 'hsla(' + (140 + k * 40) + ',90%,60%,' + (w.day ? 0.12 : 0.25) + ')'; g.lineWidth = 18 - k * 4; g.beginPath();
        for (var ax = 0; ax <= W; ax += 24) { var ay = hz * (0.22 + k * 0.08) + Math.sin(ax * 0.008 + Tm * 0.6 + k + s.yaw * 3) * 22; if (ax) g.lineTo(ax, ay); else g.moveTo(ax, ay); }
        g.stroke();
      }
      g.globalCompositeOperation = 'source-over';
    }
    // far hills on the horizon, turning with you
    g.fillStyle = 'hsl(' + ph + ',' + (cool ? 12 : 30) + '%,' + (w.day ? 34 : 10) + '%)'; g.beginPath(); g.moveTo(0, hz);
    for (var hx = 0; hx <= W; hx += 16) { var ang = (hx - cx) / (W * 0.5) + s.yaw; g.lineTo(hx, hz - 10 - 14 * (Math.sin(ang * 5) + 1) - 8 * Math.sin(ang * 13 + 1)); }
    g.lineTo(W, hz); g.closePath(); g.fill();
    // the ground, and its dots going by
    var gd = g.createLinearGradient(0, hz, 0, H);
    gd.addColorStop(0, 'hsl(' + ph + ',' + (cool ? 14 : 34) + '%,' + (w.day ? 30 : 9) + '%)'); gd.addColorStop(1, 'hsl(' + ph + ',' + (cool ? 18 : 40) + '%,' + (w.day ? 16 : 5) + '%)');
    g.fillStyle = gd; g.fillRect(0, hz, W, H - hz);
    g.fillStyle = cool ? 'rgba(220,235,255,.35)' : 'rgba(255,255,255,' + (w.day ? 0.18 : 0.12) + ')';
    var gs = 90, bx = Math.round(s.x / gs) * gs, bz = Math.round(s.z / gs) * gs;
    for (var gx = -12; gx <= 12; gx++) for (var gz = -12; gz <= 12; gz++) {
      var px = bx + gx * gs, pz = bz + gz * gs;
      if (sfProj(px, 0, pz)) { var r2 = clamp(SP.s * 3, 0.6, 2.2); g.fillRect(SP.x - r2, SP.y - r2 * 0.4, r2 * 2, r2 * 0.8); }
    }
    // everything standing on it, far first
    var list = [];
    w.shapes.forEach(function (o) { if (sfProj(o.x, 0, o.z)) list.push({ d: SP.d, f: drawShape, o: o, x: SP.x, y: SP.y, s: SP.s }); });
    w.hatch.forEach(function (o) {
      var a = o.ph + Tm * 0.5, hx2 = o.home.x + Math.cos(a) * 60, hz2 = o.home.z + Math.sin(a) * 60, hy = o.kind === 'hopper' ? Math.abs(Math.sin(Tm * 4 + o.ph)) * 18 : 40 + Math.sin(Tm + o.ph) * 10;
      if (sfProj(hx2, hy, hz2)) list.push({ d: SP.d, f: drawHatch, o: o, x: SP.x, y: SP.y, s: SP.s });
    });
    w.crit.forEach(function (o) {
      var a = o.ph + Tm * 0.25, cx2 = o.home.x + Math.cos(a) * 110, cz2 = o.home.z + Math.sin(a * 1.3) * 110, cy = o.style === 'bird' ? 60 + Math.sin(Tm * 0.7 + o.ph) * 20 : o.style === 'jelly' ? 30 + Math.sin(Tm * 1.3 + o.ph) * 8 : Math.abs(Math.sin(Tm * 2.2 + o.ph)) * 10;
      o.x = cx2; o.z = cz2;
      if (sfProj(cx2, cy, cz2)) list.push({ d: SP.d, f: drawCreature, o: o, x: SP.x, y: SP.y, s: SP.s });
    });
    list.sort(function (a, c) { return c.d - a.d; });
    surf.hits = [];
    list.forEach(function (it) {
      var fog = clamp(1.25 - it.d / 1700, 0, 1);
      g.globalAlpha = fog; it.f(it.o, it.x, it.y, it.s, w, Tm); g.globalAlpha = 1;
      if (it.f === drawShape) surf.hits.push({ o: it.o, x: it.x, y: it.y - it.o.size * it.s * 0.5, r: Math.max(14, it.o.size * it.s * 0.6), d: it.d });
    });
    // weather over everything
    if (w.weather === 'rain' || w.weather === 'storm' || w.weather === 'snow') {
      if (!s.drops) { var rr = seeded('drops'); s.drops = []; for (var q = 0; q < (Q > 0 ? 220 : 90); q++) s.drops.push([rr(), rr(), 0.5 + rr()]); }
      var snow = w.weather === 'snow';
      g.strokeStyle = 'rgba(200,215,255,.35)'; g.fillStyle = 'rgba(240,245,255,.8)'; g.lineWidth = 1;
      g.beginPath();
      s.drops.forEach(function (d) {
        var y = ((d[1] + (RM ? 0 : T) * (snow ? 0.05 : 0.9) * d[2]) % 1) * H, x = ((d[0] + (snow ? Math.sin(T * 0.5 + d[1] * 9) * 0.01 : 0) - s.yaw * 0.15) % 1 + 1) % 1 * W;
        if (snow) g.fillRect(x, y, 2 * d[2], 2 * d[2]); else { g.moveTo(x, y); g.lineTo(x - 2, y + 12 * d[2]); }
      });
      g.stroke();
    }
    if (s.flash > 0) { g.fillStyle = 'rgba(230,235,255,' + s.flash * 0.5 + ')'; g.fillRect(0, 0, W, H); }
    if (cool) { g.fillStyle = 'rgba(160,190,230,.08)'; g.fillRect(0, 0, W, H); }
    // coming down: the planet's colour fades away
    if (s.t < 1.8) { g.fillStyle = 'hsla(' + ph + ',40%,60%,' + clamp(1 - (s.t - 1.2) / 0.6, 0, 1) + ')'; g.fillRect(0, 0, W, H); }
    if (s.read) {
      g.font = '13px system-ui'; g.textAlign = 'center';
      var tw = g.measureText(s.read).width + 24; g.fillStyle = 'rgba(10,11,20,.82)'; g.fillRect(cx - tw / 2, H - 120, tw, 30);
      g.fillStyle = '#fff'; g.fillText(s.read, cx, H - 100); g.textAlign = 'left';
    }
  }
  function drawShape(o, x, y, k, w, Tm) {
    var s = o.size * k, h = o.hue, day = w.day, cool = surf.b.cool, L = day ? 55 : 32, sat = cool ? 12 : 55;
    var col = function (l, a) { return 'hsla(' + h + ',' + sat + '%,' + l + '%,' + (a == null ? 1 : a) + ')'; };
    if (s < 1) return;
    if (o.kind === 'mountain') {
      g.fillStyle = col(L - 15); g.beginPath(); g.moveTo(x - s, y); g.lineTo(x - s * 0.1, y - s * 1.3); g.lineTo(x + s * 0.9, y); g.fill();
      g.fillStyle = col(L - 25); g.beginPath(); g.moveTo(x - s * 0.1, y - s * 1.3); g.lineTo(x + s * 0.9, y); g.lineTo(x + s * 0.2, y); g.fill();
      g.fillStyle = 'rgba(245,248,255,.9)'; g.beginPath(); g.moveTo(x - s * 0.1, y - s * 1.3); g.lineTo(x - s * 0.33, y - s * 0.95); g.lineTo(x + s * 0.12, y - s * 0.98); g.fill();
    } else if (o.kind === 'forest') {
      for (var i = 0; i < 5; i++) {
        var tx = x + (i - 2) * s * 0.35, ts = s * (0.6 + ((o.seed * 7 + i * 3) % 1) * 0.5), sway = Math.sin(Tm + i) * ts * 0.03;
        g.fillStyle = 'hsl(30,30%,' + (L - 30) + '%)'; g.fillRect(tx - ts * 0.04, y - ts * 0.25, ts * 0.08, ts * 0.25);
        g.fillStyle = 'hsl(' + (cool ? 190 : 120 + o.mood * 15) + ',' + (cool ? 10 : 45) + '%,' + (L - 18 + i * 2) + '%)';
        g.beginPath(); g.moveTo(tx - ts * 0.25, y - ts * 0.2); g.lineTo(tx + sway, y - ts * 1.1); g.lineTo(tx + ts * 0.25, y - ts * 0.2); g.fill();
      }
    } else if (o.kind === 'sea') {
      var gr = g.createRadialGradient(x, y, 0, x, y, s * 1.6);
      gr.addColorStop(0, cool ? 'rgba(220,235,250,.9)' : 'hsla(205,70%,' + (L + 5) + '%,.95)'); gr.addColorStop(1, cool ? 'rgba(200,220,240,0)' : 'hsla(215,70%,' + (L - 10) + '%,0)');
      g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, s * 1.6, s * 0.22, 0, 0, 6.283); g.fill();
      if (!cool) { g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 1; g.beginPath(); g.ellipse(x, y, s * (0.6 + 0.3 * Math.sin(Tm * 1.5 + o.seed * 6)), s * 0.07, 0, 0, 6.283); g.stroke(); }
    } else if (o.kind === 'crystal') {
      g.globalCompositeOperation = 'lighter';
      for (var c = 0; c < 4; c++) {
        var cx = x + (c - 1.5) * s * 0.28, ch = s * (0.9 + c % 2 * 0.5), cw = s * 0.14;
        g.fillStyle = 'hsla(' + (cool ? 205 : h + c * 12) + ',' + (cool ? 18 : 80) + '%,' + (day ? 70 : 60) + '%,.55)';
        g.beginPath(); g.moveTo(cx, y); g.lineTo(cx - cw, y - ch * 0.6); g.lineTo(cx, y - ch); g.lineTo(cx + cw, y - ch * 0.6); g.fill();
      }
      if (Q > 0) { var gl = s * 1.2; g.globalAlpha *= 0.5; g.drawImage(glowS(h), x - gl, y - s * 0.6 - gl, gl * 2, gl * 2); }
      g.globalCompositeOperation = 'source-over';
    } else if (o.kind === 'tower') {
      var tw2 = s * 0.32, th = s * 1.7;
      g.fillStyle = col(L - 20); g.fillRect(x - tw2 / 2, y - th, tw2, th);
      g.fillStyle = 'hsla(48,90%,70%,' + (day ? 0.35 : 0.85) + ')';
      for (var wy = 0; wy < 6; wy++) for (var wx = 0; wx < 2; wx++) if ((o.seed * 97 + wy * 3 + wx) % 3 > 0.8) g.fillRect(x - tw2 * 0.3 + wx * tw2 * 0.4, y - th * 0.9 + wy * th * 0.14, tw2 * 0.18, th * 0.06);
      if (Math.sin(Tm * 3 + o.seed * 9) > 0) { g.fillStyle = 'hsl(0,90%,65%)'; g.beginPath(); g.arc(x, y - th, Math.max(1.5, s * 0.04), 0, 6.283); g.fill(); }
    } else if (o.kind === 'dome') {
      g.fillStyle = col(L - 5); g.beginPath(); g.ellipse(x, y, s * 0.7, s * 0.6, 0, Math.PI, 0); g.fill();
      g.fillStyle = col(L + 15, 0.5); g.beginPath(); g.ellipse(x - s * 0.2, y - s * 0.35, s * 0.18, s * 0.1, -0.4, 0, 6.283); g.fill();
    } else if (o.kind === 'spire') {
      g.fillStyle = col(L - 10); g.beginPath(); g.moveTo(x - s * 0.15, y); g.quadraticCurveTo(x - s * 0.05, y - s, x + s * 0.05 * Math.sin(Tm), y - s * 1.8); g.quadraticCurveTo(x + s * 0.05, y - s, x + s * 0.15, y); g.fill();
    } else {
      g.strokeStyle = col(L - 5); g.lineWidth = Math.max(2, s * 0.16); g.beginPath(); g.arc(x, y, s * 0.6, Math.PI, 0); g.stroke();
    }
    if (o.d === undefined && surf && k > 0.012) {
      g.font = '11px system-ui'; g.fillStyle = 'rgba(255,255,255,.8)'; g.textAlign = 'center'; g.fillText(o.who, x, y + 14); g.textAlign = 'left';
    }
  }
  function drawOrbiter(o, x, y, k, w, Tm) {
    var sz = clamp(k * 8, 3, 14);
    drawTiny(o.m, x, y, o.ang, sz, o.cols, Tm, o.fog);
    if (sz > 6) { g.font = '11px system-ui'; g.textAlign = 'center'; g.fillStyle = o.css; g.fillText(o.n, x, y - sz * 1.6 - 4); g.textAlign = 'left'; }
  }
  function drawCreature(o, x, y, k, w, Tm) {
    var s = Math.max(2, o.size * k * 3.2), h = surf.b.cool ? 200 : o.hue, sat = surf.b.cool ? 10 : 70;
    if (o.helper) { h = 0; sat = 0; }
    // its shadow on the ground
    g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(x, y + s * 1.2 + (o.style === 'blob' ? 0 : s * 1.5), s * 0.8, s * 0.2, 0, 0, 6.283); g.fill();
    g.fillStyle = o.helper ? (w.day ? '#f4f6fb' : '#dfe3ee') : 'hsl(' + h + ',' + sat + '%,' + (w.day ? 62 : 52) + '%)';
    if (o.style === 'bird') {
      var fl = Math.sin(Tm * 6 + o.ph) * s * 0.7;
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x - s * 1.2, y - fl - s * 0.4, x - s * 2, y - fl); g.quadraticCurveTo(x - s, y + s * 0.1, x, y + s * 0.2); g.fill();
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + s * 1.2, y - fl - s * 0.4, x + s * 2, y - fl); g.quadraticCurveTo(x + s, y + s * 0.1, x, y + s * 0.2); g.fill();
      g.beginPath(); g.ellipse(x, y, s * 0.45, s * 0.35, 0, 0, 6.283); g.fill();
    } else if (o.style === 'jelly') {
      g.beginPath(); g.ellipse(x, y, s * 0.8, s * 0.65, 0, Math.PI, 0); g.fill();
      g.strokeStyle = 'hsla(' + h + ',' + sat + '%,70%,.7)'; g.lineWidth = Math.max(1, s * 0.08);
      for (var i = 0; i < 4; i++) { var tx = x - s * 0.5 + i * s * 0.33; g.beginPath(); g.moveTo(tx, y); g.quadraticCurveTo(tx + Math.sin(Tm * 2 + i) * s * 0.3, y + s * 0.6, tx, y + s * 1.2); g.stroke(); }
    } else {
      var sq = 1 + Math.sin(Tm * 4.4 + o.ph) * 0.08;
      g.beginPath(); g.ellipse(x, y + s * 0.2, s * 0.8 * sq, s * 0.7 / sq, 0, 0, 6.283); g.fill();
    }
    // eyes
    g.fillStyle = '#fff'; g.beginPath(); g.arc(x - s * 0.22, y - s * 0.05, s * 0.16, 0, 6.283); g.arc(x + s * 0.22, y - s * 0.05, s * 0.16, 0, 6.283); g.fill();
    g.fillStyle = '#111'; g.beginPath(); g.arc(x - s * 0.2, y - s * 0.03, s * 0.07, 0, 6.283); g.arc(x + s * 0.24, y - s * 0.03, s * 0.07, 0, 6.283); g.fill();
    // the person it belongs to, a little light above it
    g.globalCompositeOperation = 'lighter'; var lr = Math.max(4, s * 0.7); g.drawImage(glowS(o.hue), x - lr, y - s * 2.4 - lr, lr * 2, lr * 2); g.globalCompositeOperation = 'source-over';
    if (s > 5) { g.font = '11px system-ui'; g.textAlign = 'center'; g.fillStyle = o.helper ? '#fff' : o.css; g.fillText(o.name, x, y - s * 2.4 - lr - 2); g.textAlign = 'left'; }
  }
  function drawHatch(o, x, y, k, w, Tm) {
    var s = Math.max(1.5, 14 * k * 3);
    if (o.kind === 'wisp') {
      g.globalCompositeOperation = 'lighter'; g.drawImage(glowS(190), x - s * 2, y - s * 2, s * 4, s * 4); g.globalCompositeOperation = 'source-over';
      if (s > 4) { g.font = Math.round(s * 1.2) + 'px system-ui'; g.fillStyle = 'rgba(255,255,255,.85)'; g.textAlign = 'center'; g.fillText('?', x, y + s * 0.4); g.textAlign = 'left'; }
    } else if (o.kind === 'hopper') {
      g.fillStyle = 'hsl(' + (hash(o.home.who) % 360) + ',70%,65%)'; g.beginPath(); g.ellipse(x, y, s * 0.6, s * 0.5, 0, 0, 6.283); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(x - s * 0.18, y - s * 0.1, s * 0.12, 0, 6.283); g.arc(x + s * 0.18, y - s * 0.1, s * 0.12, 0, 6.283); g.fill();
    } else {
      g.fillStyle = 'hsla(40,90%,' + (w.day ? 60 : 70) + '%,.9)'; g.fillRect(x - s * 0.3, y - s * 0.5, s * 0.6, s);
      g.globalCompositeOperation = 'lighter'; g.drawImage(glowS(40), x - s * 2, y - s * 2, s * 4, s * 4); g.globalCompositeOperation = 'source-over';
    }
  }
  // tapping a shape reads its message (and lights it in the panel)
  function tapSurface(x, y) {
    if (!surf || !surf.hits) return false;
    if (surf.sol) { var bh = null, bdd = 1e9; (surf.solHits || []).forEach(function (h) { var dd = Math.abs(h.x - x) + Math.abs(h.y - y) - (h.dir ? 10 : 0); if (dd < h.r && dd < bdd) { bdd = dd; bh = h; } }); if (bh) solTap(bh); return true; }
    if (surf.gl) for (var si = 0; si < (surf.stars || []).length; si++) { var st = surf.stars[si]; if (Math.abs(st.x - x) < 18 && Math.abs(st.y - y) < 18) { say(st.rl.b.name + ' around /' + st.rl.b.chan.path + ', close in meaning to this world. climb out toward it to go there', 5000); return true; } }
    var best = null;
    surf.hits.forEach(function (h) { var d = Math.sqrt((h.x - x) * (h.x - x) + (h.y - y) * (h.y - y)); if (d < h.r && (!best || h.d < best.d)) best = h; });
    if (!best) return true;
    surf.read = plRead(best.o);
    // (planets-steady) its line in the panel, found by its key
    var dk = null;
    if (best.o.k) (surf.b.chans || []).forEach(function (c, ci) { c.lines.forEach(function (l, li) { if (!dk && landKey(l) === best.o.k) dk = ci + ':' + li; }); });
    clearTimeout(surf.readT); surf.readT = setTimeout(function () { if (surf) surf.read = null; }, 6000);
    var arts = $('p-posts').querySelectorAll('article'), lit = null;
    for (var i = 0; i < arts.length; i++) { var on = !!dk && arts[i].getAttribute('data-k') === dk; arts[i].classList.toggle('lit', on); if (on) lit = arts[i]; }
    // in a closed channel: that one opens, the others close
    if (lit && lit.parentNode && lit.parentNode.hidden && lit.parentNode.previousSibling && lit.parentNode.previousSibling.click) lit.parentNode.previousSibling.click();
    if (lit) lit.scrollIntoView({ block: 'center', behavior: 'smooth' });
    return true;
  }

  // ---------- the tour: one of our 🤖 helpers flies you round what's out here and says what each thing is. each stop
  // is a real one, the nearest (none out here: that stop is skipped, never made up). its lines are written once, here,
  // and read aloud in its voice when helper lines would be (sayAuto: sound on, the voice switch, a first tap), from
  // files made ahead (build_plain_site.py lists them in speech_tour.json, speech_sync.py makes them in that one
  // voice). offered once on a first visit, any time from settings. kept to itself: the rest of the file only calls
  // in (stepShip, renderScene, drawHelpers) ----------
  var TOUR = /*tour*/{"guide": "red", "lines": {
    "hello": "hey, i'm Red, one of the ai helpers here. i'll fly you round and show you what's out here.",
    "steer": "arrows steer, or drag. w pushes you forward: hold it to go faster. s slows you down, then backs you up.",
    "steerTouch": "your left thumb steers, or drag. boost pushes you forward: hold it to go faster. back slows you down, then backs you up.",
    "speed": "the wave up top is your speed. drag it and you keep cruising at that speed. past its line, you warp.",
    "dock": "fly close to anything and you dock with it. steer or boost to leave. or click a star and you fly straight there.",
    "dockTouch": "fly close to anything and you dock with it. steer or boost to leave. or tap a star and you fly straight there.",
    "galaxy": "this is a galaxy. each one is a topic, like music or food, and everything in it is talk about that.",
    "star": "a star is a place within a topic. the more it holds, the bigger and brighter it is.",
    "planet": "planets are doremi.chat channels, going round their star. lit while people talk, cooling once a channel closes.",
    "moon": "a moon is a channel one level deeper, going round its planet.",
    "centre": "every galaxy turns round a black hole in its middle. fall in and you come out in the galaxy closest in meaning.",
    "hole": "this black hole is a place that closed. what was said there is kept inside, to read. too close and its pull beats your engine.",
    "wormhole": "wormholes round a lively place lead down a level, up one, beside it, or somewhere close in meaning. the arrow on each says which.",
    "comet": "a comet, on its way from one galaxy to another. it's only sky, not anyone's talk.",
    "nebula": "a nebula: three or more new places opened here within a day. it fades as they settle.",
    "supernova": "a supernova: a busy place that went deeper, or closed after a long run. it fades over two days.",
    "quasar": "that beam is the quasar: today's busiest galaxy, by people talking. helpers never count. tap the beam to fly there.",
    "rogue": "a rogue planet. its star closed, so it drifts between galaxies with its talk. dock with it and it stays where you met it, for you.",
    "helper": "that's another of us helpers. we're ai, never people, and always marked with a robot. tap one to talk.",
    "make": "docked at a star, you can make a planet round it: a new channel, opened in doremi.chat once you're signed in. at a planet, a moon.",
    "belt": "a belt: messages round this star that nobody has answered yet. tap a rock to read one and answer it.",
    "probe": "when you write somewhere far from where you are, a probe flies there. when someone answers, one flies back to you.",
    "station": "a station: where your contacts are talking, each with their dot under it.",
    "eclipse": "an eclipse: someone into what you're into is talking near here. it never says who. tap it to go there.",
    "people": "belts, probes, stations and eclipses show what people you know are up to. sign in at doremi.chat in this browser and they show here.",
    "waypoint": "signed in, each discovery you save in doremi.chat is a waypoint here. settings flies you back to it.",
    "cross": "docked at a planet, reply in doremi.chat takes you across to talk there. out here, you read.",
    "colours": "a star's colour comes from its galaxy, or from its kind. the kind mostly comes from its name, but a red giant is close to full.",
    "sky": "now and then a star flares and meteors streak past. that's only sky too, not anyone's talk.",
    "weather": "dock with a planet and you fly low over its land, grown from what's said there. its weather follows the mood: rain, snow once it's closed, an aurora when it's glad.",
    "bye": "that's the tour. settings has it again any time. good flying."
  }}/*end*/;
  var TOUR_KEY = 'sheer-tour', tour = null, tourMs = [], tourEl = $('tour');
  // a first visit: nothing of yours here yet (looked at once, before anything's flown)
  var tourFirst = (function () { try { return !localStorage.getItem(TOUR_KEY) && !travels.length && !went && !Object.keys(talks).length; } catch (e) { return false; } })();
  function tourGuide() { for (var i = 0; i < HELPERS.length; i++) if (HELPERS[i].key === TOUR.guide) return HELPERS[i]; return HELPERS[0]; }
  function tourKeep(v) { try { localStorage.setItem(TOUR_KEY, v); } catch (e) {} }

  // the nearest real one of each thing. a stop is { o: what (x, y, z, moving or not), r: how far off to look from,
  // n: the side it looks best from, ring: how big a ring round it, what: its name, small }, or 'here' (where you are)
  function tourNear(list, at) {
    var best = null, bd = Infinity;
    for (var i = 0; i < list.length; i++) { var p = at ? at(list[i]) : list[i]; if (!p) continue; var d = dist(p, ship); if (d < bd) { bd = d; best = list[i]; } }
    return best;
  }
  function tourBody(test) { return tourNear(bodies.filter(function (b) { return b.path && !b.wild && !b.nebula && test(b); })); }
  function tourStar(b) { return b.kind === 'core' && !b.hole && !b.centre && !b.chan && b.depth === 2; }
  function tourPlanet(b) { return !!b.chans && !b.hole && !b.moon && !b.rogue; }
  function atBody(b, r, what) { return b ? { o: b, r: r, ring: b.R * 1.9 + 6, what: what || '/' + String(b.path).split('#')[0] } : null; }
  function tourCometAt(c, out) {
    var u = c.t / c.life;
    out.x = c.a.x + (c.b.x - c.a.x) * u; out.y = c.a.y + (c.b.y - c.a.y) * u + Math.sin(u * Math.PI) * 400; out.z = c.a.z + (c.b.z - c.a.z) * u;
    return out;
  }
  var TOUR_STOPS = [
    // flying, on keys and touch: where you are
    { k: 'hello', here: true },
    { k: 'steer', touch: 'steerTouch', here: true },
    { k: 'speed', here: true },
    { k: 'dock', touch: 'dockTouch', here: true },
    // what things mean
    { k: 'galaxy', find: function () {
      var f = tourNear(famList.filter(function (x) { return galaxies[x]; }), function (x) { return galaxies[x]; }), G = f && galaxies[f];
      return G ? { o: G, r: G.r * 1.9, n: G.n, what: 'the ' + f + ' galaxy' } : null;
    } },
    { k: 'star', find: function () { var b = tourBody(tourStar); return b && atBody(b, standoff(b) * 2.2 + 40); } },
    { k: 'planet', find: function () { var b = tourBody(tourPlanet); return b && atBody(b, standoff(b) * 2 + 24); } },
    { k: 'moon', find: function () { var b = tourBody(function (o) { return o.moon && o.chans && !o.hole; }); return b && atBody(b, standoff(b) * 2 + 20); } },
    { k: 'centre', find: function () { var b = tourBody(function (o) { return o.centre; }); return b && { o: b, r: b.warnR * 1.6, ring: b.warnR * 0.45, what: b.name }; } },
    { k: 'hole', find: function () { var b = tourBody(function (o) { return o.hole && !o.centre; }); return b && { o: b, r: b.warnR * 1.5, ring: b.Rh * 3, what: '/' + b.path + ', closed' }; } },
    { k: 'wormhole', find: function () {
      var here = chunkHere(ship), w = tourNear(HOLES_W.filter(function (x) { return x.small && x.owner && !x.temp && x.from === here; }));
      return w ? { o: w, r: 240, ring: WR * 0.9, what: w.label } : null;
    } },
    { k: 'comet', find: function () {
      var c = tourNear(comets.filter(function (x) { return x.life - x.t > 20; }), function (x) { return tourCometAt(x, {}); });
      if (!c) return null;
      var o = tourCometAt(c, { c: c }); o.upd = function () { if (o.c.t < o.c.life) tourCometAt(o.c, o); };
      return { o: o, r: 420, ring: 40, what: '' };
    } },
    { k: 'nebula', find: function () {
      var N = PL && tourNear(PL.neb.filter(function (x) { return x.k > 0.05; }), function (x) { return x.body; });
      return N ? { o: N.body, r: Math.max(500, (N.r || 300) * 2), what: 'round /' + N.main } : null;
    } },
    { k: 'supernova', find: function () {
      var S = PL && tourNear(PL.bursts, function (x) { return x.b; });
      return S ? { o: S.b, r: S.rmax * 1.7, what: '/' + S.p } : null;
    } },
    { k: 'quasar', find: function () {
      var Q0 = PL && PL.quasar, G = Q0 && Q0.G;
      return G ? { o: G, r: G.r * 5, n: G.e1, what: 'the ' + Q0.fam + ' galaxy' } : null;
    } },
    { k: 'rogue', find: function () { var b = PL && tourNear(PL.rogues); return b && atBody(b, standoff(b) * 2 + 24); } },
    // doing things
    { k: 'helper', find: function () {
      var a = tourNear(about.filter(function (x) { return !x.gone && x.h.key !== TOUR.guide; }));
      return a ? { o: a, r: 150, ring: 22, what: '🤖 ' + a.h.name + ', ' + a.h.who } : null;
    } },
    { k: 'make', find: function () { var b = tourBody(tourStar); return b && atBody(b, standoff(b) * 2.2 + 40); } },
    // people you know: signed in only; signed out, one line instead
    { k: 'belt', people: true, find: function () {
      var bt = tourNear(CP.belts, function (x) { return x.b; });
      return bt ? { o: bt.b, r: (bt.b.dR * 2.1 + 18) * 2.6 + 60, ring: bt.b.dR * 2.1 + 18, what: '/' + bt.star + ', ' + bt.rocks.length + ' waiting' } : null;
    } },
    { k: 'probe', people: true, find: function () {
      var f = tourNear(CP.fly.filter(function (x) { return x.out; }), function (x) { return x.b; });
      if (f) return atBody(f.b, standoff(f.b) * 2.4 + 60);
      return cpKept && cpKept.wait.length ? 'here' : null;
    } },
    { k: 'station', people: true, find: function () {
      var st = tourNear(CP.stations, function (x) { return x.b; });
      return st ? { o: st.b, r: (st.b.dR * 1.7 + 12) * 3 + 60, ring: st.b.dR * 1.7 + 12, what: '/' + st.path } : null;
    } },
    { k: 'eclipse', people: true, find: function () { return CP.ecl ? 'here' : null; } },
    { k: 'people', people: false, here: true },
    { k: 'waypoint', here: true },
    { k: 'cross', find: function () { var b = tourBody(function (o) { return tourPlanet(o) && o.busy; }) || tourBody(tourPlanet); return b && atBody(b, standoff(b) * 2 + 24); } },
    // looks and effects
    { k: 'colours', find: function () { var b = tourBody(function (o) { return tourStar(o) && o.stype && o.stype !== 'main'; }) || tourBody(tourStar); return b && atBody(b, standoff(b) * 2.4 + 50, '/' + b.path + ', ' + STYPES[b.stype || 'main'].name); } },
    { k: 'sky', here: true },
    { k: 'weather', find: function () { var b = tourBody(tourPlanet); return b && atBody(b, standoff(b) * 2 + 24); } },
    { k: 'bye', here: true }
  ];
  function tourStops() {
    var me = !!meNow();
    return TOUR_STOPS.filter(function (s) {
      if (s.people === true && !me) return false;
      if (s.people === false && me) return false;
      return s.here || !!s.find();
    });
  }

  // ---- starting, going on, ending ----
  function tourStart() {
    if (tour) return;
    if (eaten || deep || warp || ship.hyper || !bodies.length) { say('the tour can start once you\'re back in open space', 3500); return; }
    closeMenus(); if (met) closeMeet(); if (tvOpen) closeTravel(); cpClose(); $('tourAsk').hidden = true;
    if (ship.landed) takeOff(true); else if (surf) endSurface();
    ship.trip = null; ship.docking = null; ship.swing = null;
    var h = tourGuide(), sp = helperSpot(h), f = forward(ship.yaw, ship.pitch);
    // it comes over from where it really is, when that's not far; otherwise from just ahead
    var from = sp && dist(sp, ship) < 2500 ? { x: sp.x - ship.x, y: sp.y - ship.y, z: sp.z - ship.z } : { x: f.x * 260, y: f.y * 260 + 40, z: f.z * 260 };
    tour = { h: h, stops: tourStops(), i: -1, go: from, fly: null, at: null, free: false, voice: null, n: 0, ms: 0 };
    tourKeep('seen'); tip.style.opacity = 0;
    tourEl.querySelector('.tour-who b').textContent = '🤖 ' + h.name;
    tourEl.hidden = false; document.body.classList.add('touring');
    tourGo(0, 1);
  }
  function tourEnd() {
    if (!tour) return;
    tourHush(); tourKeep('done');
    tour = null; tourEl.hidden = true; document.body.classList.remove('touring');
    ship.thrust = 0;
  }
  // to stop i (going way: +1 or -1, past any that's gone meanwhile)
  function tourGo(i, way) {
    if (!tour) return;
    if (i < 0) i = 0;
    if (i >= tour.stops.length) { tourEnd(); return; }
    var s = tour.stops[i], at = s.here ? 'here' : s.find();
    if (!at) { if (i + way >= 0 && i + way < tour.stops.length) tourGo(i + way, way); else tourEnd(); return; }
    tourHush();
    tour.i = i; tour.free = false; tour.stop = s; tour.fly = null; tour.at = at === 'here' ? null : at; tour.said = false;
    ship.trip = null; ship.docking = null; ship.cruise = 0; ship.spd = 0;
    if (tour.at) {
      var o = tour.at.o; if (o.upd) o.upd();
      // looked at from your side of it, a little above, or from the side it shows best
      var d = norm({ x: ship.x - o.x, y: ship.y - o.y, z: ship.z - o.z }), n = tour.at.n;
      if (n) { var sd = d.x * n.x + d.y * n.y + d.z * n.z < 0 ? -1 : 1; d = norm({ x: d.x * 0.45 + n.x * sd, y: d.y * 0.45 + n.y * sd, z: d.z * 0.45 + n.z * sd }); }
      d = norm({ x: d.x, y: d.y + 0.3, z: d.z });
      tour.at.off = { x: d.x * tour.at.r, y: d.y * tour.at.r, z: d.z * tour.at.r };
      var to = { x: o.x + tour.at.off.x, y: o.y + tour.at.off.y, z: o.z + tour.at.off.z }, D = dist(ship, to);
      // reduced motion: a cut, not a swoop
      if (RM || D < 5) { ship.x = to.x; ship.y = to.y; ship.z = to.z; upright(); faceTo(o.x, o.y, o.z); ship.vx = ship.vy = ship.vz = 0; }
      else tour.fly = { p0: { x: ship.x, y: ship.y, z: ship.z }, t: 0, dur: clamp(1.4 + Math.sqrt(D) / 45, 1.6, 5.5), lift: Math.min(D * 0.1, 500) };
    }
    tourShow();
    if (!tour.fly) tourArrive();
  }
  function tourArrive() {
    tour.said = true;
    tourShow();
    tourVoice(tourLine(tour.stop));
  }
  function tourLine(s) { return TOUR.lines[touchy && s.touch ? s.touch : s.k]; }
  function tourShow() {
    var s = tour.stop, n = tour.stops.length;
    $('tourN').textContent = (tour.i + 1) + ' of ' + n;
    $('tourLine').textContent = tour.said ? tourLine(s) : 'on the way…';
    $('tourLine').classList.toggle('dim', !tour.said);
    var w = tour.said && tour.at && tour.at.what || '';
    $('tourWhat').textContent = w; $('tourWhat').hidden = !w;
    $('tourBack').disabled = tour.i === 0;
    $('tourNext').textContent = tour.i === n - 1 ? 'done' : 'next ›';
    // the last stop: done ends it, no skip next to it
    $('tourSkip').hidden = tour.i === n - 1;
  }

  // ---- the ship, while it shows you: flown there, then held a little way off, facing it. steer, boost, tap
  // somewhere or dock yourself and you fly (next takes you on). true while it has the ship ----
  function tourShip(dt) {
    if (!tour) return false;
    var t0 = performance.now();
    tourGuideStep(dt);
    if (tour.free) { tour.ms = performance.now() - t0; return false; }
    warpCool = Math.max(warpCool, 0.5);
    // while it flies you: no helper says hello over it, no talk going by opens, no wormhole takes you, and where it
    // flies you isn't where you've been
    var now = Date.now(), tvs = travelsHere();
    for (var i = 0; i < about.length; i++) about[i].metAt = now;
    for (var j = 0; j < tvs.length; j++) if (!(tvShut[tvs[j].id] > now + 1000)) tvShut[tvs[j].id] = now + 1500;
    var you = keys.left || keys.right || keys.up || keys.down || keys.fwd || keys.rev || keys.sleft || keys.sright || touch.fwd || touch.rev || Math.abs(touch.sx) > 0.15 || Math.abs(touch.sy) > 0.15;
    if (you || ship.trip || ship.docking || ship.landed || surf) {
      tour.free = true; tour.fly = null; ship.spd = 0; ship.cruise = 0;
      if (!tour.said) tourArrive();
      return false;
    }
    nearBest = null;
    var A = tour.at, o = A && A.o;
    if (o && o.upd) o.upd();
    if (tour.fly && o) {
      var F = tour.fly; F.t += dt;
      var u = Math.min(1, F.t / F.dur), e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2, lift = Math.sin(Math.PI * e) * F.lift;
      var nx = F.p0.x + (o.x + A.off.x - F.p0.x) * e, ny = F.p0.y + (o.y + A.off.y - F.p0.y) * e + lift, nz = F.p0.z + (o.z + A.off.z - F.p0.z) * e;
      ship.vx = (nx - ship.x) / dt; ship.vy = (ny - ship.y) / dt; ship.vz = (nz - ship.z) / dt;
      var mv = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy + ship.vz * ship.vz);
      tourFace(u > 0.7 || mv < 1 ? { x: o.x - nx, y: o.y - ny, z: o.z - nz } : { x: ship.vx, y: ship.vy, z: ship.vz }, dt * 5);
      ship.x = nx; ship.y = ny; ship.z = nz;
      ship.thrust = u < 0.75 ? 1 : 0;
      if (u >= 1) { tour.fly = null; tourArrive(); }
    } else if (o) {
      var k = Math.min(1, dt * 4), hx = ship.x + (o.x + A.off.x - ship.x) * k, hy = ship.y + (o.y + A.off.y - ship.y) * k, hz = ship.z + (o.z + A.off.z - ship.z) * k;
      ship.vx = (hx - ship.x) / dt; ship.vy = (hy - ship.y) / dt; ship.vz = (hz - ship.z) / dt;
      ship.x = hx; ship.y = hy; ship.z = hz;
      tourFace({ x: o.x - hx, y: o.y - hy, z: o.z - hz }, dt * 4);
      ship.thrust = 0;
    } else { ship.vx = ship.vy = ship.vz = 0; ship.thrust = 0; }
    ship.spd = 0;
    tour.ms = performance.now() - t0;
    return true;
  }
  function tourFace(v, k) {
    upright();
    var f = norm(v), wy = Math.atan2(f.x, f.z), wp = Math.asin(clamp(f.y, -1, 1)), dy = wy - ship.yaw;
    while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2;
    k = RM ? 1 : Math.min(1, k);
    ship.yaw += dy * k; ship.pitch = clamp(ship.pitch + (wp - ship.pitch) * k, -1.45, 1.45);
  }
  // the guide: kept beside you, a little ahead on the way, toward what it shows once there (as an offset, so it
  // never falls behind however fast you go)
  function tourGuideStep(dt) {
    // (closer in on a phone, so it stays on screen)
    var f = forward(ship.yaw, ship.pitch), side = W < 500 ? 0.55 : 1, rx = Math.cos(ship.yaw) * side, rz = -Math.sin(ship.yaw) * side, w;
    var o = tour.at && !tour.free && !tour.fly ? tour.at.o : null;
    if (o) {
      var d = dist(o, ship) || 1, a = Math.min(100, d * 0.4);
      w = { x: (o.x - ship.x) / d * a + rx * 26, y: (o.y - ship.y) / d * a + 12, z: (o.z - ship.z) / d * a + rz * 26 };
    } else w = { x: f.x * (tour.fly ? 85 : 70) + rx * 20, y: f.y * 70 + 10, z: f.z * (tour.fly ? 85 : 70) + rz * 20 };
    var k = RM ? 1 : Math.min(1, dt * 2.5), g0 = tour.go;
    g0.x += (w.x - g0.x) * k; g0.y += (w.y - g0.y) * k; g0.z += (w.z - g0.z) * k;
  }

  // ---- drawn: the guide (white, as helpers always are, with its 🤖 and name), and a soft ring round what it shows ----
  function tourDraw() {
    if (!tour || eaten || surf) return;
    var t0 = performance.now(), A = tour.at, bob = RM ? 0 : Math.sin(T * 1.6) * 2;
    if (A && A.ring && tour.said && !tour.free && proj(A.o.x, A.o.y, A.o.z)) {
      var rr = clamp(A.ring * P.s, 16, Math.min(W, H) * 0.42);
      g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 1; g.setLineDash([3, 6]);
      g.beginPath(); g.arc(P.x, P.y, rr, RM ? 0 : T * 0.3, (RM ? 0 : T * 0.3) + 6.283); g.stroke(); g.setLineDash([]);
    }
    var gx = ship.x + tour.go.x, gy = ship.y + tour.go.y + bob, gz = ship.z + tour.go.z;
    if (proj(gx, gy, gz)) {
      var x = P.x, y = P.y, r = clamp(9 * P.s, 4, 14), sp = RM ? 0 : T * 0.8;
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.8;
      g.drawImage(glowS('w'), x - r * 4, y - r * 4, r * 8, r * 8);
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
      g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineWidth = Math.max(1, r * 0.25);
      g.beginPath(); g.arc(x, y, r * 0.8, 0, 6.283); g.fill();
      // its shape: red's is a flare, rays turning
      g.beginPath();
      for (var s = 0; s < 6; s++) { var an = s * 1.047 + sp; g.moveTo(x + Math.cos(an) * r, y + Math.sin(an) * r); g.lineTo(x + Math.cos(an) * r * 1.7, y + Math.sin(an) * r * 1.7); }
      g.stroke();
      g.font = '600 12px system-ui, sans-serif'; g.textAlign = 'center';
      g.strokeStyle = 'rgba(7,8,13,.85)'; g.lineWidth = 3; g.strokeText('🤖 ' + tour.h.name, x, y - r * 2 - 6);
      g.fillStyle = 'rgba(235,240,252,.95)'; g.fillText('🤖 ' + tour.h.name, x, y - r * 2 - 6); g.textAlign = 'left';
    }
    // what it costs a frame, all of it (with ?debug: universe.tour.ms())
    tourMs.push(tour.ms + performance.now() - t0); tour.ms = 0;
    if (tourMs.length > 1200) tourMs.splice(0, 600);
  }

  // ---- its voice: the line's file, made ahead (by its text's hash, like the helpers' lines) ----
  function tourVoice(text) {
    if (!tour || !sayAuto() || !window.crypto || !crypto.subtle || !window.TextEncoder) return;
    var me = ++tour.n;
    crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)).then(function (buf) {
      if (!tour || tour.n !== me) return;
      var b = new Uint8Array(buf), hx = '';
      for (var i = 0; i < 8; i++) hx += (b[i] < 16 ? '0' : '') + b[i].toString(16);
      var a = new Audio(SPEAK + tour.h.voice + '/' + hx + '.mp3'), R = window.idealisticRadio;
      tour.voice = a;
      // the radio waits while it talks
      if (R && R.hold) { R.hold(true); var back = function () { if (!tour || tour.voice === a || a.ended) R.hold(false); }; a.addEventListener('ended', back); a.addEventListener('pause', back); a.addEventListener('error', back); }
      var p = a.play(); if (p && p.catch) p.catch(function () {});
    });
  }
  function tourHush() { if (!tour) return; tour.n++; if (tour.voice) { try { tour.voice.pause(); } catch (e) {} tour.voice = null; } }

  // ---- next, back, skip: the buttons, and keys (enter or n, b, esc) ----
  $('tourNext').addEventListener('click', function () { if (tour) tourGo(tour.i + 1, 1); });
  $('tourBack').addEventListener('click', function () { if (tour) tourGo(tour.i - 1, -1); });
  $('tourSkip').addEventListener('click', tourEnd);
  $('tourGo').addEventListener('click', function () { closeMenus(); tourStart(); });
  window.addEventListener('keydown', function (e) {
    if (!tour || typing(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
    var shut = ['results', 'settings', 'radioBox', 'meet', 'travel', 'cpCard', 'panel'].some(function (id) { return !$(id).hidden; });
    if (e.key === 'Escape') { if (shut) return; tourEnd(); }
    else if ((e.key === 'Enter' && !(e.target && e.target.tagName === 'BUTTON')) || e.code === 'KeyN') tourGo(tour.i + 1, 1);
    else if (e.code === 'KeyB' || (e.key === 'Backspace' && !shut)) tourGo(tour.i - 1, -1);
    else return;
    e.preventDefault(); e.stopImmediatePropagation();
  }, true);
  $('tourKeys').hidden = touchy;

  // ---- the first visit: "show me around?" once things are calm. arriving from a link or from doremi.chat, only
  // after you've been at that place a little while ----
  var tourAskT = 0, tourSettled = 0, tourBorn = performance.now();
  $('tourYes').addEventListener('click', function () { tourStart(); });
  $('tourNo').addEventListener('click', function () { tourKeep('no'); $('tourAsk').hidden = true; });
  function tourAsk() {
    var k = null; try { k = localStorage.getItem(TOUR_KEY); } catch (e) { k = 'x'; }
    if (!tourFirst || k || tour) { clearInterval(tourAskT); if (!tour) $('tourAsk').hidden = true; return; }
    var now = performance.now();
    if (atQ && !tourSettled) { if (ship.landed && !ship.trip) tourSettled = now; return; }
    // (and not while the search bar says something long under itself: it would move for it)
    var calm = !document.hidden && now - tourBorn > 6000 && (!tourSettled || now - tourSettled > 8000) && !eaten && !deep && !warp && !ship.hyper && !ship.trip && !ship.docking && !surf &&
      ['results', 'settings', 'radioBox', 'meet', 'travel', 'cpCard', 'panel'].every(function (id) { return $(id).hidden; }) && !document.body.classList.contains('tell-below');
    if (!calm || !$('tourAsk').hidden) return;
    tip.style.opacity = 0;
    $('tourAsk').hidden = false;
  }
  if (tourFirst) tourAskT = setInterval(tourAsk, 1000);
  // for poking at it, only with ?debug (made after this part of the file)
  if (/[?&]debug\b/.test(location.search)) setTimeout(function () { if (window.universe) window.universe.tour = {
    start: tourStart, end: tourEnd, go: function (i) { tourGo(i, 1); }, next: function () { if (tour) tourGo(tour.i + 1, 1); },
    state: function () { return tour && { i: tour.i, n: tour.stops.length, k: tour.stop.k, stops: tour.stops.map(function (s) { return s.k; }), flying: !!tour.fly, said: tour.said, free: tour.free, what: tour.at && tour.at.what, d: tour.at ? Math.round(dist(tour.at.o, ship)) : 0 }; },
    lines: function () { return TOUR.lines; }, first: function () { return tourFirst; },
    ms: function () { var a = tourMs.slice().sort(function (x, y) { return x - y; }); tourMs = []; return a.length ? { n: a.length, median: a[a.length >> 1], p95: a[Math.floor(a.length * 0.95)], max: a[a.length - 1] } : null; }
  }; }, 0);
  // ---------- end of the tour ----------

  // ---------- the loop, paused when the tab is hidden ----------
  var last = performance.now(), running = true;
  var dtS = 0;
  var frameErrs = 0;
  try { canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); }); } catch (e) {}
  // the map in the corner: you in the middle, where you're heading always up, everything around seen from above.
  // distances squeezed (near things spread out, far ones still fit), what's past the edge sits on it
  var radarN = 0, radarBig = false, radarSpan = 0;
  $('radar').addEventListener('click', function () { radarBig = !radarBig; $('radar').classList.toggle('big', radarBig); radarN = 0; });
  function drawRadar() {
    var cv = $('radar');
    if (surf || eaten) { if (!cv.hidden) cv.hidden = true; return; }
    if (cv.hidden) cv.hidden = false;
    if (radarN++ % 2) return;
    var px = Math.round(cv.clientWidth * Math.min(2, window.devicePixelRatio || 1)) || 160;
    if (cv.width !== px) { cv.width = cv.height = px; }
    var x = cv.getContext('2d'), S = px, M = S / 2, R0 = M - S * 0.06;
    // zoomed to fit what's around: the edge just past your 25 nearest directories (bigger: four times that), eased
    // so it doesn't jump
    var ds = [];
    for (var i0 = 0; i0 < bodies.length; i0++) { var b0 = bodies[i0]; if (b0.path && b0.path.indexOf('#') < 0) ds.push(Math.sqrt((b0.x - ship.x) * (b0.x - ship.x) + (b0.z - ship.z) * (b0.z - ship.z))); }
    ds.sort(function (a, c) { return a - c; });
    var want = Math.max(1500, (ds[Math.min(24, ds.length - 1)] || 8000) * 1.15) * (radarBig ? 4 : 1);
    radarSpan = radarSpan ? radarSpan + (want - radarSpan) * 0.08 : want;
    var span = radarSpan;
    var fx = Math.sin(ship.yaw), fz = Math.cos(ship.yaw), rx = C.rx, rz = C.rz, rl = Math.sqrt(rx * rx + rz * rz) || 1;
    rx /= rl; rz /= rl;
    var at = function (o) {
      var dx = o.x - ship.x, dz = o.z - ship.z, dy = o.y - ship.y, d = Math.sqrt(dx * dx + dz * dz) || 1;
      var rr = R0 * d / span, edge = rr > R0;
      if (edge) rr = R0;
      return { x: M + (dx * rx + dz * rz) / d * rr, y: M - (dx * fx + dz * fz) / d * rr, edge: edge, dy: dy, d: d };
    };
    x.clearRect(0, 0, S, S);
    x.save();
    x.beginPath(); x.arc(M, M, M - 1, 0, 6.2832); x.clip();
    var bg = x.createRadialGradient(M, M, 0, M, M, M);
    bg.addColorStop(0, 'rgba(18,22,44,0.82)'); bg.addColorStop(1, 'rgba(6,8,20,0.9)');
    x.fillStyle = bg; x.fillRect(0, 0, S, S);
    // what's ahead (the same as search's list): a soft wedge
    x.fillStyle = 'rgba(143,211,255,0.08)';
    x.beginPath(); x.moveTo(M, M); x.arc(M, M, R0, -Math.PI / 2 - 0.42, -Math.PI / 2 + 0.42); x.closePath(); x.fill();
    // rings at round distances
    x.strokeStyle = 'rgba(255,255,255,0.09)'; x.lineWidth = Math.max(1, S / 160); x.fillStyle = 'rgba(255,255,255,0.32)';
    x.font = Math.round(S * 0.055) + 'px system-ui, sans-serif'; x.textAlign = 'center';
    var step = Math.pow(10, Math.floor(Math.log(span / 2) / Math.LN10)), unit = span / 2 / step < 2.5 ? step : span / 2 / step < 5 ? step * 2 : step * 5;
    [unit, unit * 2, unit * 3, unit * 4].filter(function (d) { return d < span * 0.98; }).forEach(function (d) {
      var rr = R0 * d / span;
      x.beginPath(); x.arc(M, M, rr, 0, 6.2832); x.stroke();
      x.fillText(d >= LIGHT ? +(d / LIGHT).toFixed(1) + ' ls' : (d >= 1000 ? d / 1000 + 'k' : d), M, M + rr - 3);
    });
    var dot = function (p, r, fill, ring, arrow) {
      x.beginPath(); x.arc(p.x, p.y, r, 0, 6.2832);
      if (fill) { x.fillStyle = fill; x.fill(); }
      if (ring) { x.strokeStyle = ring; x.lineWidth = Math.max(1, S / 120); x.stroke(); }
      // far above or below you: a small arrow says which way
      if (arrow && !p.edge && Math.abs(p.dy) > Math.max(400, p.d * 0.6)) {
        x.fillStyle = 'rgba(255,255,255,0.75)'; x.beginPath();
        var u = p.dy > 0 ? -1 : 1, a = r + S * 0.025;
        x.moveTo(p.x - S * 0.018, p.y + u * a); x.lineTo(p.x + S * 0.018, p.y + u * a); x.lineTo(p.x, p.y + u * (a + S * 0.03)); x.closePath(); x.fill();
      }
    };
    var s0 = S / 160;
    for (var i = 0; i < bodies.length; i++) {
      var b = bodies[i];
      if (!b.path || b.path.indexOf('#') >= 0) continue;
      var p = at(b);
      if (p.edge && !b.hole) continue;
      // a galaxy's middle: a soft mark, it's safe to pass. a black hole that was a directory: orange, keep clear
      if (b.centre) { if (!p.edge) dot(p, 3 * s0, 'rgba(182,156,255,0.18)', 'rgba(182,156,255,0.45)'); }
      else if (b.hole) dot(p, (p.edge ? 2.2 : 3.4) * s0, '#000', 'rgba(255,170,90,0.9)');
      else dot(p, clamp(1.2 + (b.R || 20) / 60, 1.4, 3.2) * s0, 'hsla(' + (b.ph || 210) + ',75%,68%,' + (p.edge ? 0.45 : 0.95) + ')');
    }
    var named = [];
    for (var i2 = 0; i2 < bodies.length; i2++) { var b2 = bodies[i2]; if (b2.path && b2.path.indexOf('#') < 0 && !b2.centre) named.push({ b: b2, d: dist(b2, ship) }); }
    named.sort(function (a, c) { return a.d - c.d; });
    x.font = Math.round(S * 0.058) + 'px system-ui, sans-serif'; x.textAlign = 'left';
    var saidN = {};
    named.filter(function (o) { var nm = o.b.path.split('/').pop(); if (saidN[nm]) return false; saidN[nm] = 1; return true; }).slice(0, 3).forEach(function (o) {
      var p = at(o.b);
      if (p.edge) return;
      var nm = o.b.path.split('/').pop();
      dot(p, 2.6 * s0, '#fff', null, true);
      x.fillStyle = 'rgba(0,0,0,0.55)'; x.fillText(nm, p.x + 5 * s0 + 1, p.y + 3 * s0 + 1);
      x.fillStyle = 'rgba(235,238,255,0.92)'; x.fillText(nm, p.x + 5 * s0, p.y + 3 * s0);
    });
    HOLES_W.forEach(function (w) {
      // only the wormholes you can see now
      if (w.temp || !(w.vis > 0.05)) return;
      var p = at(w);
      if (!p.edge) dot(p, 2.4 * s0, null, 'rgba(182,156,255,' + (0.85 * w.vis).toFixed(2) + ')');
    });
    if (solSetup()) { var ps = at(SOL); dot(ps, 3.6 * s0, '#ffd36b', 'rgba(255,240,200,0.6)'); }
    // where you're going: a line to it, and it pulses
    var goal = ship.trip ? ship.trip.b : null;
    if (goal) {
      var pg = at(goal), pulse = 0.6 + 0.4 * Math.sin(performance.now() / 180);
      x.strokeStyle = 'rgba(255,255,255,0.55)'; x.lineWidth = Math.max(1, S / 110); x.setLineDash([S * 0.025, S * 0.02]);
      x.beginPath(); x.moveTo(M, M); x.lineTo(pg.x, pg.y); x.stroke(); x.setLineDash([]);
      dot(pg, 4.5 * s0 * pulse + 1, null, '#fff', true);
    }
    // you
    x.fillStyle = '#fff'; x.beginPath();
    x.moveTo(M, M - 7 * s0); x.lineTo(M + 5 * s0, M + 5 * s0); x.lineTo(M, M + 2.5 * s0); x.lineTo(M - 5 * s0, M + 5 * s0); x.closePath(); x.fill();
    x.restore();
  }
  var wasDocked = false;
  function frame(t) {
    if (!running) return;
    // the next frame is asked for first: whatever goes wrong in this one, the universe keeps going
    requestAnimationFrame(frame);
    // aiming lower than the screen: skip frames to hold that rate (and save the battery)
    var goal = +state.fps || 60;
    if (goal > 0 && t - last < 1000 / goal - 2) return;
    var docked = !!(ship.landed || ship.docking);
    if (wasDocked && !docked) replaysEnd();
    wasDocked = docked;
    try { frameBody(t); } catch (e) {
      frameErrs++;
      if (frameErrs < 4 && window.console) console.error(e);
      // kept (the last few), so a crash can be looked into afterwards: localStorage 'sheer-errors'
      try { var el0 = JSON.parse(localStorage.getItem('sheer-errors') || '[]'); el0.push(new Date().toISOString() + ' ' + String(e && e.stack || e).slice(0, 400)); localStorage.setItem('sheer-errors', JSON.stringify(el0.slice(-8))); } catch (e3) {}
      // a broken planet view: back out to space rather than freeze
      if (frameErrs > 30 && surf) { try { endSurface(); ship.landed = null; } catch (e2) {} frameErrs = 0; }
    }
  }
  var veil = null;
  function veilStart(dur, grow) {
    try {
      var c = (veil && veil.c) || document.createElement('canvas');
      c.width = canvas.width; c.height = canvas.height; c.getContext('2d').drawImage(canvas, 0, 0);
      veil = { c: c, t: 0, dur: RM ? 0.3 : dur, grow: RM ? 0 : grow || 0 };
    } catch (e) { veil = null; }
  }
  function veilDraw(dt) {
    if (!veil) return;
    veil.t += dt;
    var u = Math.min(1, veil.t / veil.dur), a = 1 - u * u * (3 - 2 * u), w = canvas.width, h = canvas.height, s = 1 + veil.grow * u;
    if (u >= 1) { veil = null; return; }
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = a;
    g.drawImage(veil.c, w * (1 - s) / 2, h * (1 - s) / 2, w * s, h * s);
    g.globalAlpha = 1; g.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  function frameBody(t) {
    noText = false;
    var gap = t - last, raw = Math.min(0.05, gap / 1000);
    last = t;
    // uneven frames (a busy screen) move everything in uneven steps, which looks like the sky jumping: smooth them
    dtS = dtS ? dtS + (raw - dtS) * 0.25 : raw;
    var dt = Math.abs(raw - dtS) < 0.03 ? dtS : raw;
    if (dt > 0) {
      var t0 = performance.now();
      T += dt * timeRate;
      moveBodies(T);
      // talking with a helper: you hold still (no drifting, no gravity) until you're done
      if (surf) stepSurface(dt); else stepShip(dt);
      nearTick(dt);
      stepHelpers(dt);
      stepWormholes(dt);
      stepSound();
      stepTracks();
      stepTravels(dt);
      recordTrail(dt);
      updateWild(t0);
      hud();
      // no map: the names out there show the way
      if (!surf) drawSpeedWave();
      if (surf && surf.gl) plDraw(dt);
      else if (surf && surf.t >= 1.2) drawSurface(dt);
      else { render(dt); if (surf) { g.fillStyle = 'hsla(' + surf.b.ph + ',40%,60%,' + clamp(surf.t / 1.2, 0, 1) + ')'; g.fillRect(0, 0, W, H); } }
      veilDraw(dt);
      tune(performance.now() - t0, gap, t0);
    }
  }
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { running = false; keys = {}; touch.fwd = touch.rev = false; }
    else if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); }
  });
  checkDead();
  setInterval(function () { if (running) checkDead(); }, 30000);
  renderPlaces();
  renderUsage();
  requestAnimationFrame(frame);
  function renderFps() {
    var box = $('fpsPick'); if (!box) return; box.textContent = '';
    [[30, '30'], [60, '60'], [120, '120'], [0, 'most']].forEach(function (o) {
      var b = el('button', 'fps-b' + ((+state.fps || 60) === o[0] || (o[0] === 0 && state.fps === 0) ? ' on' : ''), o[1]); b.type = 'button';
      if (o[0] === 60 && state.fps === 0) b.className = 'fps-b';
      b.addEventListener('click', function () { state.fps = o[0]; save(); renderFps(); });
      box.appendChild(b);
    });
  }
  renderFps();
  function renderMode() {
    var box = $('modePick'); if (!box) return; box.textContent = '';
    [['arcade', 'arcade'], ['real', 'realistic']].forEach(function (o) {
      var b = el('button', 'fps-b' + ((state.mode || 'arcade') === o[0] ? ' on' : ''), o[1]); b.type = 'button';
      b.addEventListener('click', function () { state.mode = o[0]; save(); renderMode(); say(o[0] === 'real' ? 'realistic: real gravity, the sky as it looks near light, clocks slowing near black holes, warp only in flat space. good luck' : 'arcade: easy flying', 5000); });
      box.appendChild(b);
    });
  }
  renderMode();
  document.addEventListener('click', function (e) { var b = e.target && e.target.closest && e.target.closest('button'); if (b) sfx('tick'); }, true);
  // from doremi.chat (?at=/music/jazz): the stars still rushing, then on the way to that channel, or the nearest
  // place above it that's out here
  var atQ = /[?&]at=([^&#]+)/.exec(location.search), wpQ = /[?&]wp=(\d+)/.exec(location.search);
  // where you've been and not yet on your account: now, if you're signed in
  setTimeout(travelSend, 3000);
  if (atQ) {
    var atPath = decodeURIComponent(atQ[1]).replace(/^\/+|\/+$/g, '').toLowerCase();
    history.replaceState(null, '', location.pathname + location.search.replace(/[?&](at|wp)=[^&#]*/g, '').replace(/^&/, '?'));
    warpIn();
    // a waypoint from doremi.chat: that saved discovery is yours again as you arrive
    if (wpQ) mePost('/web/waypoint', { id: Number(wpQ[1]) }).then(function (r) { if (r) say('back to discovery ' + wpQ[1] + ', as you saved it', 4000); });
    (function goAt(n) {
      if (!bodies.length && n < 80) { setTimeout(function () { goAt(n + 1); }, 100); return; }
      var parts = atPath.split('/'), b = null;
      while (parts.length && !(b = byPath[parts.join('/')])) parts.pop();
      if (b) { flyTo(b); say('/' + atPath + (b.path === atPath ? '' : ', near /' + b.path) + ', from doremi.chat. on the way', 5000); }
      else say('/' + atPath + " isn't out here yet. it shows once people talk there", 5000);
    })(0);
  } else if (!/[?&](debug|hole|spin|space|earth)\b/.test(location.search)) {
    // start out in space, our solar system right ahead: fly down to earth whenever you like
    (function faceSol() { if (!bodies.length) { setTimeout(faceSol, 100); return; } var S = solSetup(); if (S) { faceTo(S.x, S.y, S.z); say(LIVE ? 'our solar system, right ahead. ☉ fly down to Earth (every galaxy is a country there), or out into the universe' : 'doremi.chat couldn\'t be reached just now: nothing live to show, only the topics', 7000); } })();
  }
  if (/[?&]earth\b/.test(location.search)) {
    var spawnTries = 0;
    // wait for earth's map (it's big) up to 15 s, then start anyway
    (function trySpawn() { if ((EARTH || spawnTries > 100) && bodies.length && spawnOnEarth()) return; if (++spawnTries < 150) setTimeout(trySpawn, 100); })();
  }

  // ?hole: start just outside the nearest still black hole, facing it. ?spin: a galaxy's spinning middle
  if (/[?&](hole|spin)\b/.test(location.search)) {
    var nh = null, nd = 1e18;
    var spinQ = /[?&]spin\b/.test(location.search);
    bodies.forEach(function (hb) { if (hb.hole && !!hb.centre === spinQ) { var hd = dist(hb, ship); if (hd < nd) { nd = hd; nh = hb; } } });
    if (nh) { ship.x = nh.x + nh.Rh * 40; ship.y = nh.y + nh.Rh * 6; ship.z = nh.z; ship.vx = ship.vy = ship.vz = 0; ship.spd = 0; faceTo(nh.x, nh.y, nh.z); }
  }
  // for poking at it in the console, only with ?debug
  if (/[?&]debug\b/.test(location.search)) window.light = { well: function (x, y, z) { return wellAt(x, y, z); }, here: function () { return [Math.round(wellAt(ship.x, ship.y, ship.z)), +hyperMax(ship.x, ship.y, ship.z).toFixed(1)]; }, on: function (k) { return hyperOn(k); }, off: function () { hyperOff('test'); }, st: function () { return ship.hyper && { k: +ship.hyper.k.toFixed(2), swept: Math.round(ship.hyper.swept) }; }, c: function () { return [document.getElementById('speedC').textContent, document.getElementById('clockNote').textContent]; } };
  if (/[?&]debug\b/.test(location.search)) window.solar = { probe: function (la, lo) { var m = earthAt(la, lo); return { mtn: +m.mtn.toFixed(2), land: +m.land.toFixed(2), h: surf && surf.P ? +solHeight(surf.P, ll2v(la, lo)).toFixed(1) : null }; }, sol: function () { return solSetup(); }, eggs: function () { solSetup(); return solEggs(); }, ac: function () { return AC && { state: AC.state, rec: amb ? Object.keys(amb.rec).map(function (k) { var r = amb.rec[k]; return [k, !r.el.paused, r.el.readyState, +r.g.gain.value.toFixed(3)]; }) : null, eng: engine ? +engine.g.gain.value.toFixed(3) : null }; }, land: function (n) { if (surf) { endSurface(); ship.landed = null; } var S = solSetup(); solMove(); var o = n === 'Moon' ? S.moon : S.planets.filter(function (p) { return p.name === n; })[0]; ship.x = o.x + 300; ship.y = o.y; ship.z = o.z; solArrive(o); return !!surf; }, go: function (n) { var S = solSetup(); var o = n === 'Sun' ? S : n === 'Moon' ? S.moon : S.planets.filter(function (p) { return p.name === n; })[0]; ship.x = o.x + 200; ship.y = o.y + 60; ship.z = o.z + 200; flyTo(o); }, surf: function () { return surf && surf.sol && { name: surf.sol.name, alt: Math.round(vlen(surf.p) - PL_R), form: surf.form, over: surf.overC && surf.overC.n, hits: (surf.solHits || []).length, thru: surf.thru }; }, set: function (alt, la, lo, pitch) { var d = ll2v(la, lo); surf.p = vscale(d, plGround(surf.P, d) + alt); var t3 = tangents(d); surf.h = t3.e1; surf.pitch = pitch == null ? -0.3 : pitch; surf.t = 5; }, tap: function (x, y) { tapSurface(x, y); }, hitsAt: function () { return (surf.solHits || []).map(function (h) { return [h.n, Math.round(h.x), Math.round(h.y)]; }); } };
  if (/[?&]debug\b/.test(location.search)) window.universe = { holes: function () { return HOLES_W; }, holeAt: function (still) { var h = bodies.filter(function (o) { return o.hole && (!still || !o.spin); })[0]; return h && { x: h.x, y: h.y, z: h.z, Rh: h.Rh, warnR: h.warnR }; }, stype: function (path, k) { var b = byPath[path]; if (b) b.stype = k; return !!b; }, at: function (x, y, z, yaw, pitch, spd) { ship.landed = null; ship.trip = null; ship.x = x; ship.y = y; ship.z = z; ship.yaw = yaw || 0; ship.pitch = pitch || 0; var f = forward(ship.yaw, ship.pitch); ship.spd = ship.cruise = spd || 0; ship.vx = f.x * ship.spd; ship.vy = f.y * ship.spd; ship.vz = f.z * ship.spd; }, where: function () { var c = chunkNear(ship); return { x: ship.x, y: ship.y, z: ship.z, k: c.k, d: Math.round(c.d), spd: Math.round(Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy + ship.vz * ship.vz)), yaw: +ship.yaw.toFixed(2) }; }, land: function (i) { var S = solSetup(); if (!S) return 'no'; var b = S.planets[i]; solMove(); var out = norm({ x: 0.3, y: 0.4, z: 0.8 }), off = standoff(b); b.vx = b.vy = b.vz = 0; b.GM = 0; ship.landed = { b: b, ox: out.x * off, oy: out.y * off, oz: out.z * off }; ship.x = b.x + ship.landed.ox; ship.y = b.y + ship.landed.oy; ship.z = b.z + ship.landed.oz; return solStart(b, null) ? 'ok' : 'no'; }, landAt: function (path) { var b = bodies.filter(function (x) { return x.chans && x.chans.length && (!path || x.path === path); })[0]; if (!b) return 'no such'; startSurface(b); return surf ? 'ok ' + b.path : 'no'; }, feats: function () { return surf && surf.P.places ? surf.P.places.filter(function (p) { return p.kind === 'mark'; }).map(function (p) { return p.n + (p.m3 ? '*' : ''); }).join(', ') : ''; }, fall: function () { var h = bodies.filter(function (b) { return b.hole; })[0]; if (!h) return 'no hole'; eat(h); return 'falling into /' + h.path; }, hAt: function (la, lo) { var d = ll2v(la, lo), m = earthAt(la, lo), out = { land: +m.land.toFixed(2), h: +plHeight(surf.P, d).toFixed(2), g: +(plGround(surf.P, d) - PL_R).toFixed(2) }; if (typeof elevKm === 'function' && ELEV) out.ek = +elevKm(la, lo).toFixed(2); return JSON.stringify(out); }, panel: function (mine, k) { var all = bodies.concat(Object.keys(chanBodies).map(function (q) { return chanBodies[q]; })).filter(function (x) { return x.chans && x.chans.length; }); var b = all[k || 0]; if (!b) { var c0 = { id: 'x1', name: '/music/jazz', path: 'music/jazz', open: 1, n: 2, lines: [['re', 'anyone up for some coltrane?', -1], ['plus', 'a love supreme, start to finish', -1]], people: ['re', 'plus'] }, c1 = { id: 'x2', name: '/music/jazz/bebop', path: 'music/jazz/bebop', open: 1, n: 1, lines: [['mi', 'bird or dizzy?', -1]], people: ['mi'] }; b = Object.assign({}, bodies.filter(function (x) { return x.path === 'music'; })[0] || bodies[0], { chans: [c0, c1], chan: c0, kind: 'planet', posts: [], kids: [] }); if (mine) localStorage.setItem(MY_CHAN, '/music/jazz'); openPanel(b); return 'made up'; } if (mine) localStorage.setItem(MY_CHAN, chanLabel(b, b.chans[0])); loadRooms(b.chans.concat(b.talks || []), function () { openPanel(b); }); openPanel(b); return b.path + ' of ' + all.length; }, approach: function (kind, d) { if (/^sol:/.test(kind)) { solSetup(); solMove(); } var b = /^sol:/.test(kind) ? SOL.planets.filter(function (q) { return q.name === kind.slice(4); })[0] : kind === 'hole' ? (window.__h = bodies.filter(function (o) { return o.hole; })[0]) : byPath[kind] ? byPath[kind] : kind === 'worm' ? HOLES_W.filter(function (w) { return w.from === chunkHere(ship) && !w.owner; })[0] : bodies.filter(function (o) { return o.kind === kind && !o.hole && !o.chan; }).sort(function (a, c) { return c.R - a.R; })[0]; if (!b) return null; ship.landed = null; ship.trip = null; ship.vx = ship.vy = ship.vz = 0; ship.x = b.x; ship.y = b.y; ship.z = b.z - d; faceTo(b.x, b.y, b.z); return { path: b.path || 'worm', R: b.R }; }, hopOut: function (yaw, pitch) { var h = bodies.filter(function (b) { return b.hole; })[0]; if (!h) return null; ship.yaw = yaw; ship.pitch = pitch; hop({ h: h, to: hopTo(h) }); var v = norm({ x: ship.vx, y: ship.vy, z: ship.vz }); return { yaw: +ship.yaw.toFixed(3), pitch: +ship.pitch.toFixed(3), v: [+v.x.toFixed(3), +v.y.toFixed(3), +v.z.toFixed(3)], f: noseDir() }; }, comet: function (miss) { wanderNext = 0; stepWanderers(0); var c = wanderers[wanderers.length - 1]; if (c && miss != null) { var f0 = forward(ship.yaw, ship.pitch), off = norm(cross(c.d, f0)); c.d = norm(cross(off, f0)); c.x = ship.x + f0.x * 0 - c.d.x * c.v * 1.5 + off.x * miss; c.y = ship.y - c.d.y * c.v * 1.5 + off.y * miss; c.z = ship.z - c.d.z * c.v * 1.5 + off.z * miss; } return wanderers.length; }, say: say, clusters: function () { return CHUNKS.map(function (c, i) { return chunkName(i); }); }, solClear: function () { var S = solSetup(); if (!S) return 'no sol'; var inside = bodies.filter(function (b) { return dist(b, S) < 1700; }).map(function (b) { return b.path; }); return Math.round(Math.sqrt((S.x - ship.x) * (S.x - ship.x) + (S.y - ship.y) * (S.y - ship.y) + (S.z - ship.z) * (S.z - ship.z))) + ' away, inside: ' + (inside.length ? inside.slice(0, 8).join(' ') : 'nothing'); }, marks: function () { if (!surf || !surf.P) return 'none'; var P = surf.P, lm = P.lmGL, pt = surf.patch; return (P.m3 ? P.m3.length : 0) + ' landmarks (' + (lm ? lm.n / 3 : 0) + ' tris), patch ' + (pt ? pt.gnd.n / 3 + ' ground tris, ' + (pt.things ? pt.things.n / 3 : 0) + ' thing tris, ' + pt.life.length + ' life' : 'none') + (surf.pjob ? ', building ' + surf.pjob.phase : ''); }, goto: function (la, lo, h, back) { if (!surf) return 'not on a planet'; var d = ll2v(la, lo), b = ll2v(la - (back || 0.3), lo); surf.p = vscale(b, plGround(surf.P, b) + h); surf.h = vnorm(vadd(d, b, -vdot(d, b))); surf.pitch = -0.25; surf.v = 0; return 'ok'; }, who: function () { return about.map(function (a) { return a.h.key + ' ' + Math.round(dist(a, ship)) + ' ' + (a.hop ? a.hop.b.path + (a.hop.at ? ' (there)' : ' (flying)') : '-'); }); }, tvs: function () { return travelsHere().map(function (tv) { return tv.id + ' ' + tv.stops.join(' > '); }); }, sky: function () { return [meteors.length, flares.length, comets.length]; }, planet: function () { return surf && surf.gl && { alt: Math.round(vlen(surf.p) - PL_R), v: Math.round(surf.v), pitch: +surf.pitch.toFixed(2), feats: surf.P.feats.map(function (f) { return f.kind + ':' + f.s.text.slice(0, 18); }), bio: surf.P.bio.id + '+' + surf.P.bio.second + ' ' + surf.P.bio.k.toFixed(2), chans: surf.P.chans.map(function (c) { return c.c.name + (c.threads.some(function (th) { return th.island; }) ? ' (island)' : ''); }), rel: surf.P.rel.map(function (r) { return r.b.name + ' ' + r.s.toFixed(2); }), crit: surf.P.w.crit.map(function (c) { return c.name + ':' + c.style; }), over: surf.over && surf.over.c.name, hits: surf.hits.length, weather: surf.P.w.weather, day: surf.P.w.day }; }, setPlanet: function (o) { for (var k in o) surf[k] = o[k]; }, plGo: function (alt, pitch) { var ft = surf.P.feats[0]; var d = vnorm(vadd(ft.d, tangents(ft.d).e1, 0.25)); surf.p = vscale(d, PL_R + Math.max(plHeight(surf.P, d), PL_SEA) + alt); surf.h = vnorm(vadd(ft.d, d, -vdot(ft.d, d))); surf.pitch = pitch; surf.t = 5; }, plReady: function () { return plReady(); }, state: state, ship: ship, byPath: byPath, flyTo: flyTo, eat: eat, collapse: collapse, save: save, build: build, q: function () { return Q; }, ghosts: function () { return ghostList(); }, mine: function () { return mine; }, keepTrail: keepTrail, wilds: function () { return wilds; }, eaten: function () { return eaten; }, wormholes: function () { return HOLES_W; }, warp: function () { return warp; }, setMove: function (id, s) { var m = MOVES.filter(function (x) { return x.id === id; })[0]; moveShift += s - moveAt(m); }, stypes: function () { return bodies.filter(function (b) { return b.kind === 'core'; }).map(function (b) { return [b.path, b.stype]; }); }, moves: function () { return MOVES.map(function (m) { return [m.id, Math.round(moveAt(m) * 10) / 10]; }); }, travels: function () { return travelsHere().map(function (tv) { var a = travelAt(tv); return [tv.id, a.live, a.at, Math.round(tv.sx), Math.round(tv.sy)]; }); }, openTravel: function (id) { openTravel(TRAVELS.filter(function (tv) { return tv.id === id; })[0]); }, surf: function () { return surf && { name: surf.b.chan.name, t: Math.round(surf.t * 10) / 10, x: Math.round(surf.x), z: Math.round(surf.z), yaw: surf.yaw, alt: surf.alt, weather: surf.w.weather, day: surf.w.day, moons: surf.w.moons, shapes: surf.w.shapes.map(function (s) { return s.kind; }), crit: surf.w.crit.map(function (c) { return c.style; }), hatch: surf.w.hatch.map(function (h) { return h.kind; }), hits: (surf.hits || []).length }; }, surfHits: function () { return (surf.hits || []).map(function (h) { return [Math.round(h.x), Math.round(h.y), h.o.who]; }); }, surfRead: function () { return surf && surf.read; }, setSurf: function (o) { for (var k in o) surf[k] = o[k]; }, tap: tapAt, chan: function (k) { return chanBodies[k]; }, chans: function () { return CHANNELS.map(function (c) { var b = chanBodies[c.path + '#' + c.name]; return b && [b.path, Math.round(b.R), b.orbit && Math.round(b.orbit.r), b.cool]; }); }, contactsAt: function () { return PEOPLE.filter(function (pp) { return isContact(pp[0]); }).map(function (pp) { var a = contactAt(pp); return [pp[0], a, a && coordsOf(a)]; }); }, people: function () { return PEOPLE.map(function (pp) { return [pp[0], pp.spot, isContact(pp[0])]; }); }, coords: function () { return coordsText(ship); }, parseCoords: parseCoords, heading: function () { return [heading(), ahead()]; }, centre: function (f) { return centres[f]; }, leadTest: function (k, id) { var a = about.filter(function (x) { return x.h.key === k; })[0], st = talkOf(a.h); st.task = id; a.follow = 600; a.x = ship.x + 30; a.y = ship.y; a.z = ship.z + 30; a.lead = leadTo(a, a.h.n[id].task); return a.lead && a.lead.b.path; }, leadAt: function (k) { var a = about.filter(function (x) { return x.h.key === k; })[0]; return a && [Math.round(dist(a, ship)), a.lead && a.lead.wait, a.lead && a.lead.at]; }, deep: function () { return deep && { zone: deep.zone, r: Math.sqrt(deep.p.x * deep.p.x + deep.p.y * deep.p.y + deep.p.z * deep.p.z), tide: deep.tide, back: deep.back }; }, setDeep: function (o) { for (var k in o) deep[k] = o[k]; }, rings: function () { return bodies.filter(function (b) { return b.hole; }).map(function (b) { return [b.path, b.ring && b.ring.hue]; }); }, setT: function (v) { T = v; }, fallAt: function (s) { if (eaten) eaten.t = s; }, glOk: function () { return bhReady(); }, orbits: function () { return bodies.filter(function (b) { return b.orbit; }).map(function (b) { return [b.path, b.orbit.kind, +b.orbit.e.toFixed(2)]; }); }, lenses: function () { return L.map(function (l) { return [l.b.path, Math.round(Math.sqrt(l.e2))]; }); }, route: function () { return tvFollow && [tvFollow.tv.id, tvFollow.i, tvFollow.here]; }, follow: function (id) { openTravel(TRAVELS.filter(function (tv) { return tv.id === id; })[0]); $('t-follow').click(); }, travelOpen: function () { return tvOpen && tvOpen.id; }, tracks: function () { return tracks.map(function (tr) { return [tr.f.name, !!tr.el && !tr.el.paused, Math.round(tr.g.gain.value * 1000) / 1000]; }); }, putFiles: putFiles, audio: function () { return AC && { state: AC.state, voices: voices.map(function (v) { return [v.src && v.src.path, Math.round(v.o1.frequency.value), Math.round(v.out.gain.value * 1000) / 1000]; }) }; }, helpers: function () { return about; }, meet: meet, talks: function () { return talks; }, choose: function (k, to) { var a = about.filter(function (x) { return x.h.key === k; })[0] || met; choose(a, metNode, to); } };
  // (planets-steady) for checks: the land's marks, building it from what's loaded, the kept land set by hand
  if (/[?&]debug\b/.test(location.search)) window.universe.steady = {
    surf: function () { return surf; },
    feats: function (P) { P = P || surf && surf.P; return P && P.feats ? P.feats.filter(function (f) { return !f.part; }).map(function (f) { return [f.s.k, f.kind, f.d.x, f.d.y, f.d.z, f.pos ? f.pos.x : 0, f.pos ? f.pos.y : 0, f.pos ? f.pos.z : 0, f.s.who, f.s.w]; }) : null; },
    recOf: function (path, l) { return landRecOf(path, l); }, look: landLook, key: landKey,
    set: function (path, chans) { LAND[path] = { at: Date.now() + 1e9, chans: chans }; LAND_V++; return 1; },
    build: function (path) { var b = byPath[path]; b.landC = null; var P = plBuild(b), out = window.universe.steady.feats(P); gl.deleteBuffer(P.buf); return out; },
    flat: function (path) { var b = byPath[path]; b.landC = null; return sfWorld(b).shapes.map(function (o) { return [o.k, o.kind, o.x, o.z, o.who]; }); },
    bump: function () { LAND_V++; return LAND_V; }, leave: function () { endSurface(); return 1; }, v: function () { return LAND_V; }
  };
  // (tests: a body by its path, and docking at it)
  if (window.universe) {
    window.universe.body = function (path) { var b = byPath[path]; return b ? { x: b.x, y: b.y, z: b.z, R: b.R, kind: b.kind, moon: !!b.moon, parent: b.parent && b.parent.path, kids: b.kids.map(function (k) { return k.path; }), rooms: (b.chans || []).map(function (c) { return c.name; }), seen: b.seen, sr: b.sr } : null; };
    window.universe.helpers = function () { return about.filter(function (a) { return !a.gone && a.drawnAt && Date.now() - a.drawnAt < 400; }).map(function (a) { return { key: a.h.key, x: a.sx, y: a.sy }; }); };
    window.universe.nearHelper = function () { var a = about.filter(function (x) { return !x.gone; })[0]; if (!a) return 'none of ' + about.length; ship.landed = null; ship.trip = null; ship.x = a.x + 220; ship.y = a.y; ship.z = a.z; ship.vx = ship.vy = ship.vz = 0; ship.spd = ship.cruise = 0; faceTo(a.x, a.y, a.z); return a.h.key; };
    window.universe.met = function () { return met ? met.h.key : null; };
    window.universe.places = placesDebug;
    // looks: the time they take a frame, and the lean
    window.universe.gx = { ms: function () { var a = GX.ms.slice().sort(function (x, y) { return x - y; }); GX.ms = []; return a.length ? { n: a.length, mean: +(a.reduce(function (x, y) { return x + y; }, 0) / a.length).toFixed(4), median: +a[a.length >> 1].toFixed(3), p95: +a[Math.floor(a.length * 0.95)].toFixed(3), max: +a[a.length - 1].toFixed(3) } : null; }, roll: function () { return GX.roll; }, band: function () { return GX.bandK; } };
    window.universe.dock = function (path) { var b = byPath[path]; if (!b) return 'no such'; land(b); return 'ok'; };
  }
  // ---------- cosmos-people: four things tied to real people, only for the signed in (the worker's /web/belts,
  // /web/probes, /web/stations, /web/eclipse, src/cosmos_people.ts). whoever hid their dot in doremi.chat is in none of
  // them, and sees no stations or eclipses either ----------
  //  - belts: messages round a star nobody answered yet, small rocks; tap one to read and answer it in doremi.chat
  //  - probes: you write somewhere far off, a probe flies there; someone answers, one flies back with a soft light
  //  - stations: where your contacts are talking, each with their dot
  //  - eclipses: someone into what you're into talking near you right now (never who, now and then)
  var CP = { belts: [], stations: [], fly: [], ecl: null, hits: [], ms: [] };
  var CP_KEY = 'sheer-probes', CP_FAR = 1200, CP_WAIT_MOST = 6;
  var CP_DOT = { green: '#22c55e', blue: '#3b82f6', yellow: '#eab308', red: '#ef4444', orange: '#f97316', grey: '#9ca3af', purple: '#a855f7' };
  // what you've seen of your probes: up to when, and the replies still waiting by your ship
  var cpKept = null;
  try { cpKept = JSON.parse(localStorage.getItem(CP_KEY) || 'null'); } catch (e) { cpKept = null; }
  function cpKeep() { try { localStorage.setItem(CP_KEY, JSON.stringify(cpKept)); } catch (e) {} }
  function cpLoad(kind) {
    if (!LIVE_ON || !meNow() || document.hidden) return;
    if (kind === 'belts') mePost('/web/belts').then(function (r) { if (r && r.belts) cpBelts(r.belts); });
    else if (kind === 'stations') mePost('/web/stations').then(function (r) {
      if (r && r.stations) cpStations(r.stations);
      // the menu's list of contacts too
      if (r && r.contacts) { liveContacts = r.contacts.filter(function (c) { return c && typeof c.who === 'string'; }); if (!$('settings').hidden) renderContacts(); }
    });
    else if (kind === 'probes') mePost('/web/probes').then(function (r) { if (r && r.mine) cpProbes(r); });
    else if (kind === 'eclipse' && !CP.ecl && !eaten && !surf) mePost('/web/eclipse', { near: cpNear() }).then(cpEclipse);
  }
  setTimeout(function () { cpLoad('belts'); cpLoad('stations'); cpLoad('probes'); }, 2500);
  setTimeout(function () { cpLoad('eclipse'); }, 20000);
  setInterval(function () { cpLoad('belts'); }, 120000);
  setInterval(function () { cpLoad('stations'); }, 60000);
  setInterval(function () { cpLoad('probes'); }, 40000);
  setInterval(function () { cpLoad('eclipse'); }, 75000);

  // ---- belts ----
  var cpRocks = [];
  // a rock, lit from one side, with a crater or two (four shapes, made once)
  function cpRock(i) {
    if (cpRocks[i]) return cpRocks[i];
    var c = document.createElement('canvas'), n = 32, x = c.getContext('2d'), r = seeded('rock shape ' + i), k = 7 + i % 3;
    c.width = c.height = n;
    x.beginPath();
    for (var j = 0; j < k; j++) { var a = j / k * 6.283, rr = 10 + r() * 4.5; x[j ? 'lineTo' : 'moveTo'](16 + Math.cos(a) * rr, 16 + Math.sin(a) * rr * (0.75 + r() * 0.2)); }
    x.closePath();
    var gr = x.createRadialGradient(11, 10, 1, 16, 16, 16);
    gr.addColorStop(0, '#d8cbb8'); gr.addColorStop(0.45, '#8e8172'); gr.addColorStop(1, '#3a332c');
    x.fillStyle = gr; x.fill();
    x.fillStyle = 'rgba(30,24,20,.45)'; x.beginPath(); x.arc(18 + r() * 4, 17 + r() * 4, 2.2 + r() * 1.5, 0, 6.283); x.fill();
    x.fillStyle = 'rgba(30,24,20,.3)'; x.beginPath(); x.arc(12 + r() * 3, 19 + r() * 3, 1.4, 0, 6.283); x.fill();
    return (cpRocks[i] = c);
  }
  function cpBelts(list) {
    CP.belts = list.map(function (bt) {
      var b = bodyAt(bt.star); if (!b || b.hole) return null;
      var r0 = seeded('belt ' + bt.star), tilt = (r0() - 0.5) * 0.35, dust = [];
      for (var i = 0; i < 36; i++) dust.push({ a: r0() * 6.283, f: 0.82 + r0() * 0.36, h: (r0() - 0.5) * 0.07 });
      return { star: bt.star, b: b, tilt: tilt, dust: dust, rocks: bt.rocks.map(function (k) {
        var r = seeded('rock ' + k.k);
        return { k: k.k, path: k.path, at: k.at, who: k.who, text: k.text, a: r() * 6.283, f: 0.86 + r() * 0.28, h: (r() - 0.5) * 0.09, sz: 0.7 + r() * 0.7, s: Math.floor(r() * 4), w: 0.025 + r() * 0.02 };
      }) };
    }).filter(Boolean);
  }
  var CB = { x: 0, y: 0, z: 0 };
  // a point of a ring round b: radius R, at angle a, lifted h of R, in its galaxy's plane tipped by tilt
  function cpRing(b, R, a, h, tilt, out) {
    var G = galaxies[b.fam], e1 = G.e1, e2 = G.e2, n = G.n, ct = Math.cos(tilt), st = Math.sin(tilt), c = Math.cos(a) * R, s = Math.sin(a) * R;
    out.x = b.x + e1.x * c + (e2.x * ct + n.x * st) * s + n.x * R * h;
    out.y = b.y + e1.y * c + (e2.y * ct + n.y * st) * s + n.y * R * h;
    out.z = b.z + e1.z * c + (e2.z * ct + n.z * st) * s + n.z * R * h;
    return out;
  }
  // behind its star, where the star covers it
  function cpHidden(b) { return b.seen && P.z > b.sz && (P.x - b.sx) * (P.x - b.sx) + (P.y - b.sy) * (P.y - b.sy) < b.sr * b.sr * 1.1; }
  function cpDrawBelts(small) {
    CP.belts.forEach(function (bt) {
      var b = bt.b; if (!galaxies[b.fam]) return;
      var dS = dist(b, ship); if (dS > 4200) return;
      var R = b.dR * 2.1 + 18, fog = clamp((4200 - dS) / 1400, 0, 1), spin = RM ? 0 : T, i, p;
      if (!small && Q > 0) {
        g.fillStyle = 'rgba(214,198,176,' + (0.5 * fog) + ')';
        for (i = 0; i < bt.dust.length; i++) {
          p = bt.dust[i]; cpRing(b, R * p.f, p.a + spin * 0.02, p.h, bt.tilt, CB);
          if (!proj(CB.x, CB.y, CB.z) || cpHidden(b)) continue;
          g.fillRect(P.x - 0.6, P.y - 0.6, 1.2, 1.2);
        }
      }
      var lab = null;
      for (i = 0; i < bt.rocks.length; i++) {
        var r = bt.rocks[i];
        cpRing(b, R * r.f, r.a + spin * r.w, r.h, bt.tilt, CB);
        if (!proj(CB.x, CB.y, CB.z) || cpHidden(b) || !on(P.x, P.y)) continue;
        var s = clamp(P.s * 4.4 * r.sz, 1.3, 15), x = P.x, y = P.y;
        g.globalAlpha = fog;
        if (s < 2.2) { g.fillStyle = '#bfb19c'; g.fillRect(x - 1, y - 1, 2, 2); }
        else g.drawImage(cpRock(r.s), x - s, y - s, s * 2, s * 2);
        // a warm glint: words waiting
        if (Q > 0) {
          g.globalCompositeOperation = 'lighter';
          g.globalAlpha = fog * (RM ? 0.45 : 0.35 + 0.2 * Math.sin(T * 1.7 + r.a * 3));
          var gr = Math.max(5, s * 2.2); g.drawImage(glowS(32), x - gr, y - gr, gr * 2, gr * 2);
          g.globalCompositeOperation = 'source-over';
        }
        CP.hits.push({ x: x, y: y, r: Math.max(13, s * 1.6), z: P.z, kind: 'rock', o: r });
        if (!lab || P.z < lab.z) lab = { x: x, y: y, z: P.z, s: s };
      }
      g.globalAlpha = 1;
      if (lab && dS < 1400 && !noText && !small) {
        g.font = '11px system-ui'; g.fillStyle = 'rgba(242,214,178,' + (0.8 * fog) + ')';
        g.fillText(bt.rocks.length + ' waiting for an answer', lab.x + lab.s + 6, lab.y + 4);
      }
    });
  }

  // ---- probes ----
  function cpProbes(r) {
    var now = Date.now(), fresh = !cpKept;
    if (fresh) cpKept = { mine: now - 600000, back: now - 600000, wait: [] };
    var newest = cpKept.mine;
    r.mine.forEach(function (m) {
      if (m.at <= cpKept.mine) return;
      newest = Math.max(newest, m.at);
      var b = bodyAt(m.path);
      // only somewhere far from where you are
      if (!b || RM || dist(ship, b) < CP_FAR) return;
      CP.fly.push({ out: true, b: b, path: m.path, from: { x: ship.x, y: ship.y, z: ship.z }, t0: performance.now(), dur: clamp(Math.sqrt(dist(ship, b)) / 8, 3, 12) });
    });
    cpKept.mine = newest;
    var back = r.replies.filter(function (x) { return x.at > cpKept.back; }).sort(function (a, c) { return a.at - c.at; });
    back.forEach(function (x, i) {
      cpKept.back = Math.max(cpKept.back, x.at);
      var item = { k: x.path + ' ' + x.at, path: x.path, at: x.at, who: x.who, text: x.text };
      cpKept.wait.push(item);
      var b = bodyAt(x.path);
      if (b && !RM) CP.fly.push({ out: false, b: b, item: item, from: { x: b.x, y: b.y, z: b.z }, t0: performance.now() + i * 1500, dur: clamp(Math.sqrt(dist(ship, b)) / 8, 3, 12) });
      else say('a reply from ' + x.path + '. tap the light by your ship', 4000);
    });
    if (cpKept.wait.length > CP_WAIT_MOST) cpKept.wait = cpKept.wait.slice(-CP_WAIT_MOST);
    cpKeep();
  }
  var CF = { x: 0, y: 0, z: 0 };
  function cpDrawProbes(now, shipX, shipY) {
    var flying = {};
    for (var i = CP.fly.length - 1; i >= 0; i--) {
      var f = CP.fly[i], u = (now - f.t0) / 1000 / f.dur;
      if (u < 0) { if (f.item) flying[f.item.k] = 1; continue; }
      var to = f.out ? f.b : ship;
      if (u >= 1) {
        if (!f.out) { CP.fly.splice(i, 1); say('a reply from ' + f.item.path + '. tap the light by your ship', 4000); sfx('chime'); continue; }
        // there: it stays a few seconds, circling, then it's gone
        if (u > 1 + 5 / f.dur) { CP.fly.splice(i, 1); continue; }
        cpRing(f.b, f.b.dR * 1.5 + 6, (now - f.t0) / 900, 0.1, 0.2, CF);
      } else {
        if (f.item) flying[f.item.k] = 1;
        var e = u * u * (3 - 2 * u), D = dist(f.from, to), lift = Math.sin(Math.PI * e) * D * 0.12;
        CF.x = f.from.x + (to.x - f.from.x) * e; CF.y = f.from.y + (to.y - f.from.y) * e + lift; CF.z = f.from.z + (to.z - f.from.z) * e;
      }
      if (!proj(CF.x, CF.y, CF.z) || P.z > 12000) continue;
      var x = P.x, y = P.y, hue = f.out ? 200 : 40, gr = clamp(26 * P.s, 7, 18), a = u >= 1 ? clamp((1 + 5 / f.dur - u) * f.dur / 2, 0, 1) : 1;
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = a;
      g.drawImage(glowS(hue), x - gr, y - gr, gr * 2, gr * 2);
      g.globalCompositeOperation = 'source-over';
      g.fillStyle = f.out ? '#e8f4ff' : '#fff3dc'; g.fillRect(x - 1.2, y - 1.2, 2.4, 2.4);
      if (P.z < 3000 && !noText) { g.font = '11px system-ui'; g.fillStyle = f.out ? 'rgba(190,226,255,.85)' : 'rgba(255,226,180,.85)'; g.fillText(f.out ? 'your message, to ' + f.path : 'a reply, from ' + f.item.path, x + 9, y - 6); }
      g.globalAlpha = 1;
    }
    // back: waiting by your ship, a soft light each, until you read them
    if (!cpKept || !cpKept.wait.length) return;
    var n = 0;
    cpKept.wait.forEach(function (w) {
      if (flying[w.k]) return;
      var an = -2.2 + n * 0.5, R = 36, x = shipX + Math.cos(an) * R, y = shipY + Math.sin(an) * R + (RM ? 0 : Math.sin(T * 1.4 + n) * 2), p = RM ? 0.8 : 0.65 + 0.3 * Math.sin(T * 2 + n);
      n++;
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = p;
      g.drawImage(glowS(40), x - 17, y - 17, 34, 34);
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
      g.fillStyle = '#fff3dc'; g.beginPath(); g.arc(x, y, 2, 0, 6.283); g.fill();
      CP.hits.push({ x: x, y: y, r: 16, z: 0, kind: 'wait', o: w });
    });
  }

  // ---- stations ----
  function cpStations(list) {
    CP.stations = list.map(function (s) { var b = bodyAt(s.path); return b && galaxies[b.fam] ? { path: s.path, people: s.people, b: b, a: seeded('station ' + s.path)() * 6.283 } : null; }).filter(Boolean);
  }
  function cpDrawStations(small) {
    CP.stations.forEach(function (st) {
      var b = st.b, dS = dist(b, ship); if (dS > 9000) return;
      cpRing(b, b.dR * 1.7 + 12, st.a + (RM ? 0 : T * 0.25), 0.15, 0.5, CB);
      if (!proj(CB.x, CB.y, CB.z) || cpHidden(b) || !on(P.x, P.y)) return;
      var x = P.x, y = P.y, s = clamp(P.s * 5, 3, 14), fog = clamp((9000 - dS) / 2500, 0, 1);
      g.globalAlpha = fog;
      if (s < 4.5) {
        g.globalCompositeOperation = 'lighter'; g.drawImage(glowS(210), x - 7, y - 7, 14, 14); g.globalCompositeOperation = 'source-over';
        g.fillStyle = '#dfe6f0'; g.fillRect(x - 1.5, y - 1.5, 3, 3);
      } else {
        // a hub, a truss, two panels
        g.strokeStyle = '#aeb8c6'; g.lineWidth = Math.max(1, s * 0.12); g.beginPath(); g.moveTo(x - s, y); g.lineTo(x + s, y); g.stroke();
        g.fillStyle = '#5f86c4'; g.fillRect(x - s * 1.35, y - s * 0.32, s * 0.6, s * 0.64); g.fillRect(x + s * 0.75, y - s * 0.32, s * 0.6, s * 0.64);
        g.fillStyle = '#dfe6f0'; g.beginPath(); g.arc(x, y, s * 0.3, 0, 6.283); g.fill();
      }
      // each contact's dot, under it
      var k = Math.min(st.people.length, 6), d = s < 4.5 ? 1.8 : 2.4, w0 = x - (k - 1) * d * 1.4;
      for (var i = 0; i < k; i++) {
        g.fillStyle = '#05060a'; g.beginPath(); g.arc(w0 + i * d * 2.8, y + s * 0.7 + 5, d + 0.8, 0, 6.283); g.fill();
        g.fillStyle = CP_DOT[st.people[i].dot] || CP_DOT.grey; g.beginPath(); g.arc(w0 + i * d * 2.8, y + s * 0.7 + 5, d, 0, 6.283); g.fill();
      }
      if (P.z < 2500 && !noText && !small) {
        g.font = '11px system-ui'; g.fillStyle = 'rgba(214,226,244,.85)';
        g.fillText(st.people.length === 1 ? '1 contact' : st.people.length + ' contacts', x + s * 1.5 + 4, y + 4);
      }
      g.globalAlpha = 1;
      CP.hits.push({ x: x, y: y, r: Math.max(16, s * 1.5), z: P.z, kind: 'station', o: st });
    });
  }

  // ---- eclipses ----
  // the stars around you, for the worker to look near (/a/b)
  function cpNear() {
    var out = [];
    bodies.filter(function (b) { return !b.hole && b.path && dist(b, ship) < 3500; }).sort(function (a, c) { return dist(a, ship) - dist(c, ship); }).forEach(function (b) {
      var s = '/' + b.path.split('#')[0].split('/').slice(0, 2).join('/');
      if (out.indexOf(s) < 0 && out.length < 16) out.push(s);
    });
    return out;
  }
  function cpEclipse(r) {
    if (!r || !r.path) return;
    var b = bodyAt(r.path); if (!b) return;
    CP.ecl = { path: r.path, b: b, t0: performance.now() };
    say('an eclipse: someone into what you\'re into is talking near here. tap it to go there', 5000);
  }
  function cpDrawEclipse(now, shipX, shipY) {
    var e = CP.ecl; if (!e) return;
    var age = (now - e.t0) / 1000; if (age > 40) { CP.ecl = null; return; }
    // between you and where they are, when that's on screen; else up beside you
    var cx = shipX + (W < 400 ? 56 : 96), cy = shipY - (W < 400 ? 74 : 86);
    if (proj(e.b.x, e.b.y, e.b.z) && on(P.x, P.y)) { cx = shipX + (P.x - shipX) * 0.4; cy = shipY + (P.y - shipY) * 0.4 - 30; }
    cx = clamp(cx, 30, W - 30); cy = clamp(cy, 70, H - 60);
    var rs = W < 400 ? 10 : 13, u = RM ? 0.5 : clamp(age / 3.2, 0, 1), dx = rs * 2.3 * (1 - 2 * u), a = Math.min(1, age * 2) * (age > 3.2 ? clamp(1 - (age - 3.2) / 60, 0.35, 1) : 1);
    var full = clamp(1 - Math.abs(dx) / (rs * 0.9), 0, 1);
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = a * (0.55 + 0.45 * (1 - full)); g.drawImage(glowS(42), cx - rs * 3, cy - rs * 3, rs * 6, rs * 6);
    if (full > 0) { g.globalAlpha = a * full; g.drawImage(glowS('w'), cx - rs * 4.2, cy - rs * 4.2, rs * 8.4, rs * 8.4); }
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = a;
    g.fillStyle = '#ffe9c4'; g.beginPath(); g.arc(cx, cy, rs, 0, 6.283); g.fill();
    g.fillStyle = '#05060a'; g.beginPath(); g.arc(cx + dx, cy, rs * 0.99, 0, 6.283); g.fill();
    if (full > 0.2) { g.strokeStyle = 'rgba(255,240,214,' + (a * full) + ')'; g.lineWidth = 1.2; g.beginPath(); g.arc(cx, cy, rs * 1.08, 0, 6.283); g.stroke(); }
    g.globalAlpha = 1;
    CP.hits.push({ x: cx, y: cy, r: rs * 2.4, z: 0, kind: 'ecl', o: e });
  }

  // ---- all of it, each frame, after the bodies ----
  function cpDraw() {
    if (!CP) return;
    CP.hits = [];
    if (eaten || deep || surf || (!CP.belts.length && !CP.stations.length && !CP.fly.length && !CP.ecl && !(cpKept && cpKept.wait.length))) return;
    var t0 = performance.now(), small = W < 400;
    var sx = CX, sy = CY;
    if (proj(ship.x, ship.y, ship.z)) { sx = P.x; sy = P.y; }
    cpDrawBelts(small);
    cpDrawStations(small);
    cpDrawProbes(t0, sx, sy);
    cpDrawEclipse(t0, sx, sy);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    if (window.universe) { CP.ms.push(performance.now() - t0); if (CP.ms.length > 600) CP.ms.shift(); }
  }

  // ---- tapping one, and its card ----
  function cpTap(x, y) {
    if (!CP) return false;
    var best = null, bd = Infinity;
    CP.hits.forEach(function (h) { var d = Math.sqrt((h.x - x) * (h.x - x) + (h.y - y) * (h.y - y)); if (d < h.r && d + h.z * 0.0001 < bd) { bd = d + h.z * 0.0001; best = h; } });
    if (!best) return false;
    var o = best.o;
    if (best.kind === 'ecl') { CP.ecl = null; say('flying to where someone like you is talking', 3000); flyTo(o.b); return true; }
    if (best.kind === 'station') {
      cpCard({ title: o.path, colour: '#aecbf2', meta: o.people.length === 1 ? 'your contact is here' : 'your contacts are here', people: o.people,
        buttons: [['Visit', function () { cpClose(); flyTo(o.b); }], ['Join in doremi.chat', function () { cpAnswer(o.path); }, true]] });
      return true;
    }
    var wait = best.kind === 'wait';
    if (wait) { cpKept.wait = cpKept.wait.filter(function (w) { return w !== o; }); cpKeep(); }
    cpCard({ title: wait ? 'A reply to you' : o.path, colour: wait ? '#ffd9a0' : '#f2c48d', meta: (wait ? o.path + ' · ' : 'waiting for an answer · ') + agoText(o.at), who: o.who, text: o.text,
      note: wait ? '' : 'Nobody has answered this yet. Answering opens it in doremi.chat.',
      buttons: [['Answer in doremi.chat', function () { cpAnswer(o.path); }], ['Fly there', function () { var b = bodyAt(o.path); cpClose(); if (b) flyTo(b); else say('that place is gone'); }, true]] });
    return true;
  }
  function cpCard(o) {
    if (tvOpen) closeTravel();
    if (met) closeMeet();
    var c = $('cpCard'); c.hidden = false; c.style.setProperty('--c', o.colour); document.body.classList.add('docked-side'); sfx('open');
    $('cp-name').textContent = o.title; $('cp-meta').textContent = o.meta || ''; $('cp-note').textContent = o.note || '';
    var box = $('cp-lines'); box.textContent = '';
    if (o.text) { var p = el('p'); p.appendChild(el('b', null, o.who + ': ')); p.appendChild(document.createTextNode(o.text)); box.appendChild(p); }
    (o.people || []).forEach(function (pp) { var q = el('p'); q.appendChild(dotEl(pp.dot)); q.appendChild(document.createTextNode(pp.who + ' · ' + (DOT_WORDS[pp.dot] || ''))); box.appendChild(q); });
    var bt = $('cp-btns'); bt.textContent = '';
    o.buttons.forEach(function (x) { var b = el('button', 't-follow' + (x[2] ? ' t-alt' : ''), x[0]); b.type = 'button'; b.addEventListener('click', x[1]); bt.appendChild(b); });
  }
  function cpClose() { $('cpCard').hidden = true; if (!met && !tvOpen) document.body.classList.remove('docked-side'); }
  $('cp-x').addEventListener('click', cpClose);
  // answering crosses to doremi.chat, into that channel (where you docked counts as found there)
  function cpAnswer(path) {
    var to = '/' + livePath(path);
    try { localStorage.setItem(MY_CHAN, to); } catch (e) {}
    travelled(to.slice(1), 'dock'); clearTimeout(travelTimer); travelSend();
    warpOut('#dbdbdb', function () { location.href = '/?to=' + encodeURIComponent(to); });
  }
  if (window.universe) window.universe.cp = {
    load: cpLoad, tap: cpTap, near: cpNear, hits: function () { return CP.hits.map(function (h) { return { kind: h.kind, x: Math.round(h.x), y: Math.round(h.y) }; }); },
    data: function () { return { belts: CP.belts.map(function (b) { return [b.star, b.rocks.length]; }), stations: CP.stations.map(function (s) { return [s.path, s.people.length]; }), fly: CP.fly.length, wait: cpKept ? cpKept.wait.length : 0, ecl: CP.ecl && CP.ecl.path }; },
    ms: function () { var a = CP.ms.slice().sort(function (x, y) { return x - y; }); CP.ms = []; return a.length ? { n: a.length, median: a[a.length >> 1], p95: a[Math.floor(a.length * 0.95)], max: a[a.length - 1] } : null; },
    rel: function () { var bt = CP.belts[0]; if (!bt) return null; var b = bt.b, R = b.dR * 2.1 + 18; return bt.rocks.map(function (r) { cpRing(b, R * r.f, r.a + (RM ? 0 : T) * r.w, r.h, bt.tilt, CB); return [+(CB.x - b.x).toFixed(2), +(CB.y - b.y).toFixed(2), +(CB.z - b.z).toFixed(2)]; }); },
    belts: cpBelts, stations: cpStations, probes: cpProbes, eclipse: cpEclipse, kept: function () { return cpKept; }
  };
  // ---------- end cosmos-people ----------
})();
