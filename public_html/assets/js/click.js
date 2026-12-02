// idealistic.click: water. a click or a tap makes ripples where it lands, a few rings each, and they fade away, drawn
// the way old games drew water (site.css). only a handful at once: the oldest go first, so it never stutters
// written the old way (var, no arrow functions) so it runs in internet explorer 11 too, like the stylesheet
(function () {
  'use strict';

  var pond = document.getElementById('pond');
  var count = document.getElementById('ripples');
  var made = 0;
  var MOST = 12; // rings in the water at once
  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (!pond) {
    return;
  }

  // one ring: it grows from where you touched, and goes once it's faded (its animation ends)
  function ring(x, y, delay, size, big) {
    var all = pond.querySelectorAll('.ripple');
    var r = document.createElement('span');

    if (all.length >= MOST) {
      pond.removeChild(all[0]);
    }
    r.className = 'ripple' + (big ? ' big' : '') + (still ? ' still' : '');
    r.style.left = x + 'px';
    r.style.top = y + 'px';
    r.style.width = size + 'px';
    r.style.height = size + 'px';
    r.style.marginLeft = -size / 2 + 'px';
    r.style.marginTop = -size / 2 + 'px';
    r.style.animationDelay = delay + 'ms';
    pond.appendChild(r);
    setTimeout(function () {
      if (r.parentNode) {
        r.parentNode.removeChild(r);
      }
    }, delay + 2000);
  }

  // the splash: a little square where it landed, like a pixel thrown in
  function splash(x, y) {
    var s = document.createElement('span');
    s.className = 'splash';
    s.style.left = x + 'px';
    s.style.top = y + 'px';
    pond.appendChild(s);
    setTimeout(function () {
      if (s.parentNode) {
        s.parentNode.removeChild(s);
      }
    }, 700);
  }

  // where it landed, in the water: three rings, one after another, like a stone thrown in
  function drop(clientX, clientY) {
    var box = pond.getBoundingClientRect();
    var x = clientX - box.left;
    var y = clientY - box.top;
    var size = Math.max(box.width, box.height) * 0.7;

    if (!still) {
      splash(x, y);
    }
    ring(x, y, 0, size, true);
    ring(x, y, 200, size * 0.75, false);
    ring(x, y, 400, size * 0.5, false);
    made++;
    count.textContent = made === 1 ? '1 ripple' : made + ' ripples';
  }

  pond.addEventListener('mousedown', function (event) {
    drop(event.clientX, event.clientY);
  });
  pond.addEventListener('touchstart', function (event) {
    var i;

    for (i = 0; i < event.changedTouches.length; i++) {
      drop(event.changedTouches[i].clientX, event.changedTouches[i].clientY);
    }
    // a tap makes its ripple here, not a click as well
    event.preventDefault();
  });
  // the keyboard too: enter or space drops one in the middle
  pond.addEventListener('keydown', function (event) {
    var box;

    if (event.key === 'Enter' || event.key === ' ' || event.keyCode === 13 || event.keyCode === 32) {
      box = pond.getBoundingClientRect();
      drop(box.left + box.width / 2, box.top + box.height / 2);
      event.preventDefault();
    }
  });
})();
