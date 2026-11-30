(function () {
  'use strict';

  // the doremi.chat page: your app and your notifications play how it works, step by step, and the step they're on
  // lights up next to them. only small bubbles move: nothing blurred, nothing fading in on scroll (that flickered)

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const canWatch = 'IntersectionObserver' in window;

  // ---------- what the bot really says: api.doremi.chat/showcase ----------
  // demo accounts run the page's examples and its story through the real bot (src/showcase.ts in the backend), so
  // what's shown is always what it really says. it comes with how long it stays good (the server's one constant):
  // kept in local storage that long, so each visitor asks at most once in that time
  const STORE = 'doremi-showcase';
  // a failed try is never kept: only, for a few seconds, no new try is made, so taps don't flood the server
  const RETRY_AFTER = 20 * 1000;
  const apiHolder = document.querySelector('[data-api]');
  const api = (apiHolder && apiHolder.getAttribute('data-api')) || 'https://api.doremi.chat';
  let loading = null;
  let failedAt = 0;

  function showcase() {
    if (!loading && Date.now() - failedAt < RETRY_AFTER) {
      return Promise.reject(new Error('showcase: wait'));
    }
    if (!loading) {
      try {
        const kept = JSON.parse(localStorage.getItem(STORE) || 'null');

        if (kept && kept.until > Date.now() && kept.answers && kept.scene) {
          loading = Promise.resolve(kept);
          return loading;
        }
      } catch (error) {
        // nothing kept, or no storage: ask
      }
      loading = fetch(api + '/showcase').then(function (res) {
        if (!res.ok) {
          throw new Error('showcase');
        }
        return res.json();
      }).then(function (got) {
        const kept = {until: Date.now() + (got.ttl || 0) * 1000, answers: got.answers || {}, scene: got.scene || []};

        try {
          localStorage.setItem(STORE, JSON.stringify(kept));
        } catch (error) {
          // not kept: the browser's own cache still has it
        }
        return kept;
      }).catch(function (error) {
        loading = null;
        failedAt = Date.now();
        throw error;
      });
    }
    return loading;
  }

  // the bot writes a little html (bold, italics, links): only those make it onto the page, the rest is text
  function render(html, into) {
    const parsed = new DOMParser().parseFromString('<div>' + html + '</div>', 'text/html').body.firstChild;

    function copy(from, to) {
      from.childNodes.forEach(function (node) {
        if (node.nodeType === 3) {
          node.textContent.split('\n').forEach(function (line, i) {
            if (i) {
              to.appendChild(document.createElement('br'));
            }
            to.appendChild(document.createTextNode(line));
          });
          return;
        }
        if (node.nodeType !== 1) {
          return;
        }
        const tag = node.tagName.toLowerCase();
        let el = null;

        if (tag === 'b' || tag === 'strong' || tag === 'i' || tag === 'em') {
          el = document.createElement(tag);
        } else if (tag === 'a' && /^https:\/\//.test(node.getAttribute('href') || '')) {
          el = document.createElement('a');
          el.href = node.getAttribute('href');
          el.rel = 'noopener';
        }
        if (el) {
          copy(node, el);
          to.appendChild(el);
        } else {
          copy(node, to);
        }
      });
    }
    copy(parsed, into);
  }


  // ---------- the scene ----------
  // one timeline for both panes, in the order of data-i: it only moves forward, showing one more line each tick.
  // scrolling away or hiding the tab just stops the clock, nothing that's showing goes away. at the end it all
  // fades out together and starts over
  const how = document.querySelector('.dm-how');
  const scene = how && how.querySelector('.dm-scene');

  if (scene) {
    let events = [];

    function collect() {
      events = Array.from(scene.querySelectorAll('[data-i]')).sort(function (a, b) {
        return +a.dataset.i - +b.dataset.i;
      });
    }
    collect();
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

    // the story as the bot really plays it (the page's own copy shows until then, or if it can't load): what you
    // write and what it answers on the left, your notifications on the right, someone typing before each answer
    const chat = scene.querySelector('.dm-chat-body');
    const notes = scene.querySelector('.dm-notes-body');

    function line(item, i) {
      const el = document.createElement('div');
      el.setAttribute('data-step', item.step);
      el.setAttribute('data-i', i);

      if (item.kind === 'note') {
        const icon = notes.querySelector('.dm-card-icon');
        el.className = 'dm-card';
        el.innerHTML = (icon ? icon.outerHTML : '') + '<span class="dm-card-text"><strong></strong><span></span></span><small>now</small>';
        el.querySelector('strong').textContent = item.title;
        el.querySelector('.dm-card-text span').textContent = item.body;
      } else if (item.kind === 'bot') {
        el.className = 'dm-msg dm-bot';
        render(item.html, el);
      } else {
        el.className = 'dm-msg dm-me';
        el.textContent = item.text;
      }
      return el;
    }

    function rebuild(lines) {
      if (!lines || !lines.length || !chat || !notes) {
        return;
      }
      const icon = notes.querySelector('.dm-card-icon');
      const keepIcon = icon ? icon.cloneNode(true) : null;
      chat.textContent = '';
      notes.textContent = '';

      if (keepIcon) {
        // line() copies it from here
        const holder = document.createElement('div');
        holder.hidden = true;
        holder.appendChild(keepIcon);
        notes.appendChild(holder);
      }
      let i = 0;
      lines.forEach(function (item) {
        if (item.kind === 'bot') {
          const typing = document.createElement('div');
          typing.className = 'dm-typing';
          typing.setAttribute('data-step', item.step);
          typing.setAttribute('data-i', i++);
          typing.innerHTML = '<i></i><i></i><i></i>';
          chat.appendChild(typing);
        }
        (item.kind === 'note' ? notes : chat).appendChild(line(item, i++));
      });
      stop();
      collect();
      cursor = 0;
      scene.classList.remove('is-fading');
      showUpTo(0);
      go();
    }

    showcase().then(function (got) {
      rebuild(got.scene);
    }).catch(function () {
      // the page's own copy keeps playing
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

  // ---------- the command documentation ----------
  const docs = document.querySelector('.dm-commands');

  if (docs) {
    // in each category, the stacked single-use tiles set how tall the others are; longer ones scroll beyond that
    const sizeTiles = function () {
      docs.querySelectorAll('.dm-group').forEach(function (group) {
        let tallest = 0;
        group.querySelectorAll('.dm-stack').forEach(function (stack) {
          tallest = Math.max(tallest, stack.offsetHeight);
        });
        group.style.setProperty('--tile-h', (tallest || 320) + 'px');
      });
    };
    let sizing = null;
    window.addEventListener('resize', function () {
      clearTimeout(sizing);
      sizing = setTimeout(sizeTiles, 150);
    });
    sizeTiles();

    // the answer scrolls into view: inside its tile (which scrolls) and on the page
    function reveal(reply) {
      if (reply.isConnected) {
        reply.scrollIntoView({block: 'nearest', behavior: reduceMotion.matches ? 'auto' : 'smooth'});
      }
    }

    docs.addEventListener('click', function (event) {
      const button = event.target.closest('.dm-try');

      if (!button) {
        return;
      }
      const row = button.closest('div');
      const open = row.querySelector('.dm-reply');

      if (open) {
        open.remove();
        button.setAttribute('aria-expanded', 'false');
        return;
      }
      // one answer open at a time
      docs.querySelectorAll('.dm-reply').forEach(function (other) {
        const owner = other.parentNode.querySelector('.dm-try');

        if (owner) {
          owner.setAttribute('aria-expanded', 'false');
        }
        other.remove();
      });
      const reply = document.createElement('div');
      reply.className = 'dm-reply';
      reply.setAttribute('role', 'status');
      reply.textContent = '…';
      row.appendChild(reply);
      button.setAttribute('aria-expanded', 'true');
      showcase().then(function (got) {
        const html = got.answers[button.getAttribute('data-how')];
        reply.textContent = '';
        const who = document.createElement('span');
        who.className = 'dm-reply-who';
        who.textContent = 'doremi.chat';
        reply.appendChild(who);
        const body = document.createElement('div');

        if (html) {
          render(html, body);
        } else {
          body.textContent = 'No example answer for this one yet.';
        }
        reply.appendChild(body);
        reveal(reply);
      }).catch(function () {
        reply.textContent = 'The example answer couldn\'t load right now. Try again in a moment.';
        reveal(reply);
      });
    });
  }
})();
