(function () {
  'use strict';

  // doremi.chat's tutorial, in its chat: step by step, the bot explains, then the step's examples play. they come from
  // api.doremi.chat/showcase: demo accounts play them through the real bot, so nothing here is made up

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  // ---------- the examples: what the bot really says ----------

  const STORE = 'doremi-showcase';
  const RETRY_AFTER = 20 * 1000;
  const docs = document.getElementById('lessons');
  const api = (docs && docs.getAttribute('data-api')) || 'https://api.doremi.chat';
  const LIVE_WAIT = 3000; // how long the live examples get before the recorded ones step in
  let loading = null;
  let failedAt = 0;

  function showcase() {
    if (!loading && Date.now() - failedAt < RETRY_AFTER) {
      return Promise.reject(new Error('showcase: wait'));
    }
    if (!loading) {
      try {
        const kept = JSON.parse(localStorage.getItem(STORE) || 'null');

        // kept from before the examples came with it: ask again
        if (kept && kept.until > Date.now() && kept.scene && kept.scene.length && kept.answers) {
          loading = Promise.resolve(kept);
          return loading;
        }
      } catch (error) {
        // nothing kept, or no storage: ask
      }
      // the live answers, if they come quickly; otherwise the same, recorded from the real bot (shipped with the
      // site), so a step never waits on dots that don't end
      const get = function (url) {
        return fetch(url).then(function (res) {
          if (!res.ok) {
            throw new Error('showcase');
          }
          return res.json();
        });
      };
      const live = get(api + '/showcase');
      const late = new Promise(function (resolve, reject) {
        setTimeout(function () { reject(new Error('showcase: slow')); }, LIVE_WAIT);
      });
      loading = Promise.race([live, late]).catch(function () {
        return get('/assets/showcase.json').then(function (got) {
          got.ttl = 0; // recorded: not kept, the live ones get their chance next time
          return got;
        });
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

  // ---------- the tutorial, in the chat: one step at a time, the bot explaining, then its examples for real ----------

  const lessons = Array.from(document.querySelectorAll('#lessons [data-lesson]'));
  const kinds = document.getElementById('demo-kinds');
  const intro = document.getElementById('intro');
  const tour = document.getElementById('tour');

  // one line from its template: you, someone typing, the bot (its own html) or a notification
  function line(kind, l) {
    const el = kinds.content.querySelector('[data-kind="' + kind + '"]').cloneNode(true);
    el.removeAttribute('data-kind');
    el.setAttribute('data-scene', kind);
    const text = el.querySelector('[data-text]');

    if (kind === 'me') {
      text.textContent = l.text || '';
    } else if (kind === 'bot') {
      render(l.html || '', text);
    } else if (kind === 'note') {
      el.querySelector('[data-title]').textContent = l.title || '';
      text.textContent = l.body || '';
    }
    return el;
  }

  // a step's new line in view: the chat scrolls down to it, never back up
  function reveal(lesson, el) {
    const below = el.getBoundingClientRect().bottom - intro.getBoundingClientRect().bottom;

    if (below > 0) {
      intro.scrollTop += below;
    }
  }

  // a step's examples: what you type (as you'd type it: "!re again" is !re) and what the bot really answered,
  // or the story of a conversation ("scene"). the bot types first, unless motion is reduced
  // a step's examples: what you type (as you'd type it: "!re again" is !re) and what the bot really answered,
  // or the story of a conversation ("scene"). the bot types first, unless motion is reduced. it says when it's done
  // (the tour waits for it before reading on)
  function play(lesson) {
    const box = lesson.querySelector('[data-examples]');

    if (box.hasAttribute('data-played')) {
      return Promise.resolve();
    }
    box.setAttribute('data-played', '');
    const keys = JSON.parse(box.getAttribute('data-examples') || '[]');

    // a step that's only the bot explaining
    if (!keys.length) {
      return Promise.resolve();
    }
    const waiting = line('typing', {});
    box.appendChild(waiting);
    reveal(lesson, box);
    return showcase().then(function (got) {
      const lines = [];
      keys.forEach(function (key) {
        if (key === 'scene') {
          (got.scene || []).forEach(function (l) {
            if (l && (l.kind === 'me' || l.kind === 'bot' || l.kind === 'note')) {
              lines.push(l);
            }
          });
        } else if (got.answers && got.answers[key]) {
          lines.push({kind: 'me', text: key.replace(/ again$/, ''), starts: true});
          lines.push({kind: 'bot', html: got.answers[key]});
        }
      });
      waiting.remove();

      if (!lines.length) {
        throw new Error('showcase: nothing for this step');
      }
      // a conversation's story: your app on one side, the notifications on your phone on the other
      let app = box;
      let phone = box;

      if (keys.indexOf('scene') !== -1) {
        box.classList.add('scene');
        app = document.createElement('div');
        app.className = 'scene-app';
        phone = document.createElement('div');
        phone.className = 'scene-phone';
        box.appendChild(app);
        box.appendChild(phone);
      }
      // more than one example: each its own little chat, side by side on a computer
      const pairs = keys.length > 1 && keys.indexOf('scene') === -1;

      if (pairs) {
        box.classList.add('pairs');
      }
      const into = function (l) {
        if (pairs && l.starts) {
          app = document.createElement('div');
          app.className = 'pair';
          box.appendChild(app);
        }
        return l.kind === 'note' ? phone : app;
      };
      const moving = !reduce.matches;
      let at = 0;
      return new Promise(function (done) {
        const next = function () {
          const l = lines[at++];
          const after = function (wait) {
            if (at < lines.length) {
              if (moving) {
                setTimeout(next, wait);
              } else {
                next();
              }
            } else {
              done();
            }
          };

          if (l.kind === 'bot' && moving) {
            const typing = line('typing', {});
            app.appendChild(typing);
            reveal(lesson, box);
            setTimeout(function () {
              typing.remove();
              app.appendChild(line('bot', l));
              reveal(lesson, box);
              after(900);
            }, 900);
            return;
          }
          into(l).appendChild(line(l.kind, l));
          reveal(lesson, box);
          after(700);
        };
        next();
      });
    }).catch(function () {
      // no made-up example instead: just say so (and try again the next time this step comes)
      waiting.remove();
      box.removeAttribute('data-played');
      const none = document.createElement('p');
      none.className = 'muted small';
      none.setAttribute('data-demo-none', '');
      none.textContent = 'The examples couldn\'t load right now.';
      box.appendChild(none);
    });
  }

  if (lessons.length && kinds && 'content' in kinds && tour) {
    const at = document.getElementById('tour-at');
    const back = document.getElementById('tour-back');
    const next = document.getElementById('tour-next');
    const skip = document.getElementById('tour-skip');
    const pages = Array.from(tour.querySelectorAll('[data-page]'));
    let step = 0;
    let arrived = false; // they moved through the steps themselves (the email field only takes the cursor then)
    // on its own: each step reads for its time (data-read, after its examples), then the next, until the first time
    // it reaches the end. anything they do themselves stops it. not with less motion
    const clock = tour.querySelector('.tour-clock');
    const hand = clock.querySelector('span');
    let auto = !reduce.matches;
    let timer = null;
    const stopAuto = function () {
      auto = false;
      clearTimeout(timer);
      clock.hidden = true;
    };

    // one step at a time, from its top: nobody gets lost, nothing to scroll back for
    const go = function (n) {
      step = n;
      lessons.forEach(function (lesson, i) {
        lesson.hidden = i !== n;
      });
      at.textContent = lessons[n].getAttribute('data-note') + ' · ' + lessons[n].querySelector('b').textContent;
      // the buttons never move under the cursor: back and skip keep their place when they don't apply, and the last
      // step's next starts over
      const last = n === lessons.length - 1;
      back.style.visibility = n === 0 ? 'hidden' : '';
      back.disabled = n === 0;
      skip.style.visibility = last ? 'hidden' : '';
      skip.disabled = last;
      next.textContent = last ? 'Start over' : 'Next';
      pages.forEach(function (dot, i) {
        dot.classList.toggle('on', i === n);
        dot.setAttribute('aria-current', i === n ? 'step' : 'false');
      });
      lessons[n].querySelectorAll('[data-demo-none]').forEach(function (el) { el.remove(); });
      const played = play(lessons[n]);
      intro.scrollTop = 0;
      readOn(n, played);

      if (n === lessons.length - 1 && arrived) {
        invite(true);
      }
    };
    // the email area lights up: it all starts there (and the cursor goes in, with a mouse)
    const invite = function (focus) {
      const box = document.getElementById('sign-in');
      const email = document.getElementById('chat-email');

      if (!box) {
        return;
      }
      box.classList.remove('glow');
      void box.offsetWidth; // from the start again
      box.classList.add('glow');

      if (focus && email && !email.hidden && window.matchMedia('(pointer: fine)').matches) {
        email.focus({preventScroll: true});
      }
    };
    // the clock: when step n has been read (its examples played first), the next comes. the last step ends it
    const readOn = function (n, played) {
      if (!auto) {
        return;
      }
      if (n === lessons.length - 1) {
        stopAuto();
        played.then(function () { invite(false); });
        return;
      }
      hand.style.transition = 'none';
      hand.style.width = '0';
      played.then(function () {
        if (!auto || step !== n) {
          return;
        }
        const seconds = Number(lessons[n].getAttribute('data-read')) || 8;
        clock.hidden = false;
        void hand.offsetWidth; // starts again from empty
        hand.style.transition = 'width ' + seconds + 's linear';
        hand.style.width = '100%';
        timer = setTimeout(function () {
          if (auto && step === n) {
            go(n + 1);
          }
        }, seconds * 1000);
      });
    };
    tour.addEventListener('click', function (event) {
      if (event.target.closest('button')) {
        stopAuto();
      }
    });
    document.getElementById('chat-email').addEventListener('focus', function () {
      if (arrived || !auto) {
        return;
      }
      stopAuto();
    });
    next.addEventListener('click', function () {
      arrived = true;
      go(step === lessons.length - 1 ? 0 : step + 1);
    });
    back.addEventListener('click', function () {
      arrived = true;
      go(Math.max(0, step - 1));
    });
    // skip: the tour stops where it is, and the email area lights up
    skip.addEventListener('click', function () {
      arrived = true;
      stopAuto();
      invite(true);
    });
    // a page's dot: that step
    pages.forEach(function (dot) {
      dot.addEventListener('click', function () {
        arrived = true;
        go(Number(dot.getAttribute('data-page')));
      });
    });
    tour.hidden = false;

    // a step's own address (/#privacy, /#install): that step, in view
    const byAddress = function () {
      // a step's address, or one it took over (/#devices is notifications now)
      const i = lessons.findIndex(function (l) { return '#' + l.id === location.hash || (l.getAttribute('data-also') || '').split(' ').indexOf(location.hash.slice(1)) !== -1; });

      if (i < 0) {
        return false;
      }
      go(i);
      document.getElementById('room').scrollIntoView();
      return true;
    };
    window.addEventListener('hashchange', byAddress);

    // the first step's examples play once the chat comes into view
    if (byAddress()) {
      // already there
    } else if ('IntersectionObserver' in window && !reduce.matches) {
      const watch = new IntersectionObserver(function (entries) {
        if (entries[0].isIntersecting) {
          watch.disconnect();
          go(0);
        }
      }, {threshold: 0.2});
      watch.observe(intro);
    } else {
      go(0);
    }
  }
})();
