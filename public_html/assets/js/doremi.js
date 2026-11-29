(function () {
  'use strict';

  // the doremi.chat page: your app and your notifications play how it works, step by step, and the step they're on
  // lights up next to them. only small bubbles move: nothing blurred, nothing fading in on scroll (that flickered)

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const canWatch = 'IntersectionObserver' in window;

  // ---------- the scene ----------
  // one timeline for both panes, in the order of data-i: it only moves forward, showing one more line each tick.
  // scrolling away or hiding the tab just stops the clock, nothing that's showing goes away. at the end it all
  // fades out together and starts over
  const how = document.querySelector('.dm-how');
  const scene = how && how.querySelector('.dm-scene');

  if (scene) {
    const events = Array.from(scene.querySelectorAll('[data-i]')).sort(function (a, b) {
      return +a.dataset.i - +b.dataset.i;
    });
    const steps = Array.from(how.querySelectorAll('.dm-step'));
    let cursor = 0;
    let timer = null;
    let visible = !canWatch;

    function mark(step) {
      steps.forEach(function (item, index) {
        item.classList.toggle('is-active', index === step);
      });
    }

    function later(fn, ms) {
      clearTimeout(timer);
      timer = setTimeout(fn, ms);
    }

    // show everything before `upTo` at once (no animation), and nothing after
    function showUpTo(upTo) {
      events.forEach(function (el, i) {
        const shown = i < upTo && !el.classList.contains('dm-typing');
        el.classList.toggle('is-shown', shown);
        el.classList.toggle('is-instant', shown);
      });
    }

    function tick() {
      timer = null;

      if (cursor >= events.length) {
        // the end: hold, fade out together, start over
        later(function () {
          scene.classList.add('is-fading');
          later(function () {
            cursor = 0;
            showUpTo(0);
            scene.classList.remove('is-fading');
            later(tick, 500);
          }, 450);
        }, 2600);
        return;
      }
      const el = events[cursor];
      const step = +el.dataset.step;
      mark(step);
      el.classList.remove('is-instant');
      el.classList.add('is-shown');

      if (el.classList.contains('dm-typing')) {
        // someone typing, then their answer takes its place
        later(function () {
          el.classList.remove('is-shown');
          cursor++;
          tick();
        }, 1000);
        return;
      }
      cursor++;
      const next = events[cursor];
      const pause = el.classList.contains('dm-card') ? 1600 : 1100;
      later(tick, next && +next.dataset.step !== step ? pause + 1300 : pause);
    }

    function stop() {
      clearTimeout(timer);
      timer = null;
    }

    function go() {
      if (reduceMotion.matches) {
        stop();
        showUpTo(events.length);
        mark(-1);
      } else if (visible && !document.hidden) {
        if (timer === null) {
          later(tick, 400);
        }
      } else {
        stop();
      }
    }

    // tapping a step plays the story from there
    steps.forEach(function (item, index) {
      function jump(event) {
        if (event.target.closest('a, .hint') || reduceMotion.matches) {
          return;
        }
        const first = events.findIndex(function (el) { return +el.dataset.step === index; });
        cursor = first < 0 ? 0 : first;
        scene.classList.remove('is-fading');
        showUpTo(cursor);
        mark(index);
        later(tick, 300);
      }
      item.addEventListener('click', jump);
      item.addEventListener('keydown', function (event) {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          jump(event);
        }
      });
    });

    if (canWatch) {
      new IntersectionObserver(function (entries) {
        visible = entries[0].isIntersecting;
        go();
      }, {threshold: 0.1}).observe(scene);
    }
    document.addEventListener('visibilitychange', go);
    reduceMotion.addEventListener('change', go);
    go();
  }

  // ---------- commands: typed one at a time ----------
  const typer = document.querySelector('.dm-type');

  if (typer) {
    const commands = JSON.parse(typer.dataset.commands || '[]');
    const field = typer.querySelector('.dm-type-text');
    const what = typer.querySelector('.dm-type-what');
    let typeRun = 0;
    let index = 0;
    let seen = !canWatch;

    function pause(ms, id) {
      return new Promise(function (resolve, reject) {
        setTimeout(function () {
          if (id === typeRun) {
            resolve();
          } else {
            reject(new Error('stopped'));
          }
        }, ms);
      });
    }

    async function type() {
      const id = ++typeRun;

      try {
        for (;;) {
          await pause(2200, id);
          index = (index + 1) % commands.length;
          const command = commands[index];

          // backspace the old one, type the new one
          while (field.textContent.length) {
            field.textContent = field.textContent.slice(0, -1);
            await pause(40, id);
          }
          what.textContent = '';
          await pause(200, id);

          for (const letter of command[0]) {
            field.textContent += letter;
            await pause(100, id);
          }
          what.textContent = command[1];
        }
      } catch (error) {
        // stopped
      }
    }

    function typeWhenSeen() {
      if (reduceMotion.matches || !seen || document.hidden) {
        typeRun++;
      } else {
        type();
      }
    }

    if (commands.length) {
      if (canWatch) {
        new IntersectionObserver(function (entries) {
          seen = entries[0].isIntersecting;
          typeWhenSeen();
        }, {threshold: 0.3}).observe(typer);
      }
      document.addEventListener('visibilitychange', typeWhenSeen);
      typeWhenSeen();
    }
  }

  // links to /doremi.chat/#commands open the full list
  const all = document.querySelector('.dm-all');

  if (all && location.hash === '#commands') {
    all.open = true;
  }
})();
