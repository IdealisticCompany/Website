(function () {
  'use strict';

  // doremi.chat's guide: the example plays line by line, the commands type themselves, and each command's example
  // shows what the bot really answers. both come from api.doremi.chat/showcase: demo accounts play them through the
  // real bot, so nothing here is made up

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  // ---------- commands: typed one at a time, like a message ----------

  const typer = document.querySelector('[data-commands]');
  const text = document.getElementById('typer-text');
  const what = document.getElementById('typer-what');

  if (typer && text && !reduce.matches) {
    const commands = JSON.parse(typer.getAttribute('data-commands') || '[]');
    let index = 0;
    const wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

    (async function () {
      for (;;) {
        await wait(2200);
        index = (index + 1) % commands.length;
        // backspace the old one, type the new one
        while (text.textContent.length) {
          text.textContent = text.textContent.slice(0, -1);
          await wait(45);
        }
        what.textContent = ' ';

        for (const ch of commands[index][0]) {
          text.textContent += ch;
          await wait(90);
        }
        what.textContent = commands[index][1];
      }
    })();
  }

  // ---------- how close: the slider says what to send, 50% to 95% ----------

  const range = document.getElementById('n-range');

  if (range) {
    const command = document.getElementById('n-command');
    const what = document.getElementById('n-what');
    range.addEventListener('input', function () {
      const n = Number(range.value);
      command.value = n + '%';
      what.value = 'Messages reach you from a ' + n + '% match.' + (n <= 55 ? ' That\'s a lot of them.' : n >= 90 ? ' Only the closest.' : '');
    });
  }

  // ---------- find a command: the boxes that don't match step aside ----------

  const find = document.getElementById('find');

  if (find) {
    const count = document.getElementById('find-count');
    // each command's box
    const boxes = Array.from(document.querySelectorAll('[data-find]'));
    find.addEventListener('input', function () {
      const words = find.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
      let shown = 0;
      boxes.forEach(function (box) {
        const about = box.getAttribute('data-find');
        box.hidden = !words.every(function (w) { return about.indexOf(w) !== -1; });
        shown += box.hidden ? 0 : 1;
      });
      // a category with nothing left goes too
      document.querySelectorAll('[data-group-box]').forEach(function (group) {
        group.hidden = !group.querySelector('[data-find]:not([hidden])');
      });
      count.value = words.length ? (shown === 1 ? '1 command' : shown + ' commands') : '';
    });
  }

  // ---------- examples: what the bot really says ----------

  const STORE = 'doremi-showcase';
  const RETRY_AFTER = 20 * 1000;
  const docs = document.getElementById('commands-docs') || document.getElementById('demo');
  const api = (docs && docs.getAttribute('data-api')) || 'https://api.doremi.chat';
  let loading = null;
  let failedAt = 0;

  function showcase() {
    if (!loading && Date.now() - failedAt < RETRY_AFTER) {
      return Promise.reject(new Error('showcase: wait'));
    }
    if (!loading) {
      try {
        const kept = JSON.parse(localStorage.getItem(STORE) || 'null');

        // kept from before the example came with it: ask again
        if (kept && kept.until > Date.now() && kept.answers && kept.scene && kept.scene.length) {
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

    (function copy(from, to) {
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

        if (['b', 'strong', 'i', 'em'].indexOf(tag) !== -1) {
          el = document.createElement(tag);
        } else if (tag === 'code') {
          el = document.createElement('tt');
        } else if (tag === 'a' && /^https?:\/\//i.test(node.getAttribute('href') || '')) {
          el = document.createElement('a');
          el.href = node.getAttribute('href');
          el.target = '_blank';
          el.rel = 'noopener';
        }
        if (el) {
          copy(node, el);
          to.appendChild(el);
        } else {
          copy(node, to);
        }
      });
    })(parsed, into);
  }

  // ---------- the example: played for real by demo accounts (the showcase's scene), line by line ----------

  const demo = document.getElementById('demo');
  const kinds = document.getElementById('demo-kinds');
  const steps = Array.from(document.querySelectorAll('#how [data-step-row]'));

  // the step it's at: its icon filled
  function step(n) {
    steps.forEach(function (row, i) {
      row.classList.toggle('on', i === n);
    });
  }

  // one line of the scene, from its template: you, the bot (its own html) or a notification
  function sceneLine(line, kind) {
    const el = kinds.content.querySelector('[data-kind="' + kind + '"]').cloneNode(true);
    el.removeAttribute('data-kind');
    el.setAttribute('data-step', String(Number(line.step) || 0));
    el.setAttribute('data-scene', kind);
    const text = el.querySelector('[data-text]');

    if (kind === 'me') {
      text.textContent = line.text || '';
    } else if (kind === 'bot') {
      render(line.html || '', text);
    } else if (kind === 'note') {
      el.querySelector('[data-title]').textContent = line.title || '';
      text.textContent = line.body || '';
    }
    return el;
  }

  if (demo && kinds && 'content' in kinds) {
    const wait = demo.querySelector('[data-demo-wait]');
    const moving = !reduce.matches && 'IntersectionObserver' in window;

    // it loads once it comes into view (straight away with less motion), the bot typing meanwhile
    const seen = new Promise(function (resolve) {
      if (!moving) {
        resolve();
        return;
      }
      const watch = new IntersectionObserver(function (entries) {
        if (entries[0].isIntersecting) {
          watch.disconnect();
          resolve();
        }
      }, {threshold: 0.2});
      watch.observe(demo);
    });

    seen.then(showcase).then(function (got) {
      const scene = (got.scene || []).filter(function (l) {
        return l && (l.kind === 'me' || l.kind === 'bot' || l.kind === 'note');
      });

      if (!scene.length) {
        throw new Error('showcase: no scene');
      }
      // the bot types before each answer
      const lines = [];
      scene.forEach(function (l) {
        if (l.kind === 'bot') {
          lines.push(sceneLine(l, 'typing'));
        }
        lines.push(sceneLine(l, l.kind));
      });
      lines.forEach(function (el, i) {
        el.setAttribute('data-i', String(i));
        // nothing plays with less motion: the typing has nothing to wait for
        el.hidden = moving || el.getAttribute('data-scene') === 'typing';
        demo.insertBefore(el, wait);
      });
      wait.remove();

      if (!moving) {
        step(0);
        return;
      }
      let at = 0;
      const typing = function (el) { return el.getAttribute('data-scene') === 'typing'; };
      const play = function () {
        const l = lines[at];
        l.hidden = false;
        step(Number(l.getAttribute('data-step')));
        const prev = lines[at - 1];

        // someone typing goes once the answer comes
        if (prev && typing(prev)) {
          prev.hidden = true;
        }
        at++;

        if (at < lines.length) {
          setTimeout(play, typing(l) ? 1100 : 1600);
        }
      };
      play();
    }).catch(function () {
      // no made-up example instead: just say so
      const none = document.createElement('p');
      none.className = 'muted small';
      none.setAttribute('data-demo-none', '');
      none.textContent = 'The example couldn\'t load right now.';
      demo.querySelectorAll('[data-scene]').forEach(function (el) { el.remove(); });
      demo.insertBefore(none, wait.parentNode ? wait : null);
      wait.remove();
      step(0);
    });
  }

  // one answer open at a time, right under its example (tap it again to close it)
  document.addEventListener('click', function (event) {
    const button = event.target.closest ? event.target.closest('[data-how]') : null;

    if (!button) {
      return;
    }
    const dd = button.parentNode.nextElementSibling;
    const open = dd && dd.querySelector('[data-reply]');
    document.querySelectorAll('[data-reply]').forEach(function (other) { other.remove(); });

    if (open) {
      return;
    }
    // the answer: a bubble from the bot, right under its example
    const reply = document.createElement('div');
    reply.className = 'msg';
    reply.setAttribute('data-reply', '');
    reply.setAttribute('role', 'status');
    const who = document.createElement('span');
    who.className = 'meta';
    who.textContent = 'doremi.chat answers';
    const body = document.createElement('div');
    body.className = 'bubble';
    body.textContent = '…';
    reply.appendChild(who);
    reply.appendChild(body);
    dd.appendChild(reply);
    showcase().then(function (got) {
      const html = got.answers[button.getAttribute('data-how')];
      body.textContent = '';

      if (html) {
        render(html, body);
      } else {
        body.textContent = 'No example answer for this one yet.';
      }
    }).catch(function () {
      body.textContent = 'The example answer couldn\'t load right now. Try again in a moment.';
    });
  });
})();
