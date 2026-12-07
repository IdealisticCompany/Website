// idealistic.click: water. a click or a tap drops a stone in: rings spread from it and fade. move across the water
// and it ripples behind you, the way water does: each ring is carried the way you were going, and slows as the water
// takes it, and rings made while moving bunch up ahead of you and spread out behind (a moving source, like a boat's
// bow wave). a ring is squashed along the way it's carried, round again once it's still. drawn on a canvas, only
// while there's something to draw
// written the old way (var, no arrow functions) so it runs in internet explorer 11 too, like the stylesheet
(function () {
  'use strict';

  var pond = document.getElementById('pond');
  var SPEED = 0.22; // how fast a ring grows, px a millisecond: the speed of a wave in this water
  var CARRY = 0.25; // how much of your speed a ring takes with it
  var DRAG = 450; // ms for the water to take most of a ring's speed away
  var LIFE = 1700; // ms a ring lasts
  var EVERY = 40; // ms between rings while you move
  var MOST = 140; // rings at once: the oldest go first, so it never stutters
  var FASTEST = 3; // px a millisecond: a hard flick
  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var rings = [];
  var drawing = false;
  var canvas;
  var ctx;
  var scale = 1;
  var last = null; // where you were, and when: your speed comes from it
  var lastRing = 0;

  if (!pond || !document.createElement('canvas').getContext) {
    return;
  }
  canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  pond.appendChild(canvas);
  ctx = canvas.getContext('2d');

  function now() {
    return window.performance && performance.now ? performance.now() : new Date().getTime();
  }

  // the canvas, as big as the water, sharp on any screen
  function size() {
    var box = pond.getBoundingClientRect();
    scale = window.devicePixelRatio || 1;
    canvas.width = Math.round(box.width * scale);
    canvas.height = Math.round(box.height * scale);
  }

  // a ring: where it started, the speed it was given, when, and how strong
  function ring(x, y, vx, vy, delay, strength) {
    if (rings.length >= MOST) {
      rings.shift();
    }
    rings.push({x: x, y: y, vx: still ? 0 : vx * CARRY, vy: still ? 0 : vy * CARRY, born: now() + delay, strength: strength});
    // the first frame right away (a busy or hidden tab may wait long for the next), the rest frame by frame
    if (!drawing) {
      drawing = true;
      draw();
    }
  }

  function draw() {
    var t = now();
    var i;
    var r;
    var age;
    var gone;
    var cx;
    var cy;
    var vx;
    var vy;
    var v;
    var radius;
    var squash;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    rings = rings.filter(function (x) { return t - x.born < LIFE; });

    for (i = 0; i < rings.length; i++) {
      r = rings[i];
      age = t - r.born;

      if (age < 0) {
        continue;
      }
      // carried, slowing down: where it is now, and how fast it still goes
      gone = 1 - Math.exp(-age / DRAG);
      cx = r.x + r.vx * DRAG * gone;
      cy = r.y + r.vy * DRAG * gone;
      vx = r.vx * (1 - gone);
      vy = r.vy * (1 - gone);
      v = Math.sqrt(vx * vx + vy * vy);
      radius = 2 + SPEED * age;
      // the faster it's carried, the flatter along the way it goes
      squash = 1 / (1 + 0.8 * v / SPEED);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(v > 0.001 ? Math.atan2(vy, vx) : 0);
      ctx.scale(squash, 1);
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.restore();
      ctx.lineWidth = 1 + 2.5 * r.strength * (1 - age / LIFE);
      ctx.strokeStyle = 'rgba(255, 255, 255, ' + (r.strength * Math.pow(1 - age / LIFE, 1.5)).toFixed(3) + ')';
      ctx.stroke();
    }

    if (rings.length) {
      (window.requestAnimationFrame || function (f) { return setTimeout(f, 16); })(draw);
    } else {
      drawing = false;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }

  function at(clientX, clientY) {
    var box = pond.getBoundingClientRect();
    return {x: clientX - box.left, y: clientY - box.top};
  }

  // your speed, px a millisecond, from where you were a moment ago. two moves closer together than 8 ms say nothing
  // true about it (it would come out huge, and carry the rings off the water), and no hand goes faster than FASTEST
  function speed(p, t) {
    var v = {x: 0, y: 0};
    var fast;

    if (last && t - last.t >= 8 && t - last.t < 120) {
      v.x = (p.x - last.x) / (t - last.t);
      v.y = (p.y - last.y) / (t - last.t);
      fast = Math.sqrt(v.x * v.x + v.y * v.y);

      if (fast > FASTEST) {
        v.x *= FASTEST / fast;
        v.y *= FASTEST / fast;
      }
    }
    return v;
  }

  // a stone: three rings, one after another, carried the way you were going
  function drop(clientX, clientY) {
    var p = at(clientX, clientY);
    var v = speed(p, now());

    ring(p.x, p.y, v.x, v.y, 0, 1);
    ring(p.x, p.y, v.x, v.y, 140, 0.7);
    ring(p.x, p.y, v.x, v.y, 280, 0.45);
  }

  // moving across the water: a small ring every little while, carried along with you
  function move(clientX, clientY) {
    var t = now();
    var p = at(clientX, clientY);
    var v = speed(p, t);
    var fast = Math.sqrt(v.x * v.x + v.y * v.y);

    if (!still && fast > 0.08 && t - lastRing >= EVERY) {
      ring(p.x, p.y, v.x, v.y, 0, Math.min(0.7, 0.3 + fast * 0.3));
      lastRing = t;
    }
    last = {x: p.x, y: p.y, t: t};
  }

  size();
  window.addEventListener('resize', size);
  pond.addEventListener('mousemove', function (event) {
    move(event.clientX, event.clientY);
  });
  pond.addEventListener('mouseleave', function () {
    last = null;
  });
  pond.addEventListener('mousedown', function (event) {
    drop(event.clientX, event.clientY);
  });
  pond.addEventListener('touchstart', function (event) {
    var i;
    var t = event.changedTouches;

    for (i = 0; i < t.length; i++) {
      last = null;
      drop(t[i].clientX, t[i].clientY);
      last = {x: at(t[i].clientX, t[i].clientY).x, y: at(t[i].clientX, t[i].clientY).y, t: now()};
    }
    // a tap makes its ripple here, not a click as well
    event.preventDefault();
  });
  pond.addEventListener('touchmove', function (event) {
    var t = event.changedTouches;

    if (t.length) {
      move(t[0].clientX, t[0].clientY);
    }
    event.preventDefault();
  });
  // the keyboard too: enter or space drops one in the middle
  pond.addEventListener('keydown', function (event) {
    var box;

    if (event.key === 'Enter' || event.key === ' ' || event.keyCode === 13 || event.keyCode === 32) {
      box = pond.getBoundingClientRect();
      last = null;
      drop(box.left + box.width / 2, box.top + box.height / 2);
      event.preventDefault();
    }
  });

  // ---------- the page you came from (its click icon, site.js): a part at a time under the ripples, and back ----------
  // each part stays long enough to read it and think it over, then fades into the next, all of them, round again
  var from = null;

  try {
    from = JSON.parse(sessionStorage.getItem('idealistic-click') || 'null');
  } catch (e) {
    from = null;
  }
  // only when you came here from that page just now (the bell's link, or an old tab, is the water alone)
  var came = (document.referrer || '').split('#')[0];

  if (!from || !from.url || from.url.split('#')[0] !== came || from.url.indexOf(location.protocol + '//' + location.host + '/') !== 0) {
    return;
  }
  var back = document.getElementById('click-back');
  var go = document.getElementById('click-back-go');

  go.href = from.url;
  go.lastChild.textContent = 'Back to ' + (from.title || 'the page');
  document.getElementById('click-from').textContent = 'Its words are in the water now, a part at a time. After the last, you go back to it.';
  back.hidden = false;

  var parts = from.parts || [];
  var words = document.getElementById('pond-words');
  var inner = document.getElementById('pond-inner');
  var count = document.getElementById('pond-count');
  var on = 0;

  if (!parts.length) {
    return;
  }
  words.hidden = false;

  function span(cls, said) {
    var el = document.createElement('span');

    el.className = cls;
    el.textContent = said;
    inner.appendChild(el);
  }

  // back a step whenever; forward only to a step already shown (one waited for), never past it
  var prev = document.getElementById('step-prev');
  var next = document.getElementById('step-next');
  var reached = 0;
  var timer = null;

  on = Math.min(parts.length - 1, Math.max(0, from.start || 0));
  reached = on;
  document.getElementById('click-steps').hidden = false;

  function buttons() {
    prev.disabled = on === 0;
    next.disabled = on >= reached;
  }

  // the crawl's place on its tilted plane: below the water's foot (y = its own height), or far up and away
  function place(y, ms, fade) {
    var t = 'rotateX(28deg) translateY(' + y + 'px)';

    inner.style.transition = ms ? 'transform ' + ms + 'ms linear, opacity 1500ms ease ' + Math.max(0, ms - 1500) + 'ms' : 'none';
    inner.style.transform = t;
    inner.style.msTransform = t;
    inner.style.opacity = fade ? '0' : '1';
  }

  // show step i (now, when asked for; else as the last one ends)
  function turn(i) {
    clearTimeout(timer);
    on = i;
    reached = Math.max(reached, on);
    show();
  }

  function show() {
    var part = parts[on];
    var items = part.items || [part];
    var n = 0;

    inner.innerHTML = '';
    for (var k = 0; k < items.length; k++) {
      span('pond-head', items[k].h);
      span('pond-text', items[k].t);
      n += (items[k].h + ' ' + items[k].t).split(/\s+/).length;
    }
    count.textContent = (on + 1) + ' of ' + parts.length;
    buttons();
    // long enough for the slowest readers: 100 words a minute (0.6 seconds a word), and 5 seconds more to think it
    // over, 10 at the least. after the last step, back to the page it came from
    var ms = Math.max(10000, n * 600 + 5000);

    if (still) {
      words.className = 'pond-words still';
      inner.style.marginTop = -Math.round(inner.offsetHeight / 2) + 'px';
      inner.style.opacity = '1';
    } else {
      // from just under the water's foot, up the plane until it's small and far, fading at the end
      words.className = 'pond-words';
      place(inner.offsetHeight, 0, false);
      void inner.offsetHeight;
      place(-(inner.offsetHeight + words.offsetHeight * 2.2), ms, true);
    }
    timer = setTimeout(function () {
      if (on + 1 < parts.length) {
        turn(on + 1);
        return;
      }
      location.href = from.url;
    }, ms + (still ? 0 : 300));
  }

  prev.onclick = function () {
    if (on > 0) {
      turn(on - 1);
    }
  };
  next.onclick = function () {
    if (on < reached) {
      turn(on + 1);
    }
  };
  show();
})();
