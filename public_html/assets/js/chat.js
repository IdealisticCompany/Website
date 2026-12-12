(function () {
  'use strict';

  // doremi.chat on the web, ours, next to the messaging apps (same account, same commands)
  // one page, the chat. signed out, it says hello and the message box signs you in (signed in, the tutorial's card):
  // your email gets a code (a one-time password, 123456), or a link with it after # (no server ever sees that part). signed
  // in, it's the chat: messages travel in batches (what you type while one request is out goes together in the next),
  // replies and channels arrive live over a socket
  // the look is the stylesheet's (site.css): each message a rounded bubble, yours on the right

  const view = document.getElementById('chat');

  if (!view) {
    return;
  }
  // while the radio plays, our pages change in place (site.js): the chat lives on meanwhile, as it is, its connection
  // too, out of the page, and comes back as it was left (back, below)
  function here() {
    return document.documentElement.contains(view);
  }

  // its own parts, found in it whether it's on the page or away; the rest (the bell) on the page
  function byId(id) {
    return view.querySelector('#' + id) || document.getElementById(id);
  }
  const api = view.getAttribute('data-api') || 'https://api.doremi.chat';
  const STORE = 'doremi-web';
  const BATCH = 20; // the most messages in one request (WEB_BATCH_MAX in the backend)

  let session = load();

  // the whole page is the chat: the room fills the window under the places, the footer after it. on a phone,
  // where the places take much of the window, it fills the window once you're there
  const room = byId('room');

  function fit() {
    if (!here()) {
      return;
    }
    // in a system's look the stylesheet sizes it, in the look's own scale
    if (document.documentElement.getAttribute('data-os')) {
      room.style.height = '';
      return;
    }
    // what's really on the screen: the page's zoom (a 100px line, as drawn), where the room starts, and where the
    // bar at the bottom (the tab bar, the app bar) or the phone's home indicator begins. the box stays above them
    const probe = document.createElement('div');
    probe.style.cssText = 'position:absolute;visibility:hidden;width:1px;height:100px';
    room.appendChild(probe);
    const zoom = probe.getBoundingClientRect().height / 100 || 1;
    room.removeChild(probe);
    const safe = document.createElement('div');
    safe.style.cssText = 'position:fixed;visibility:hidden;left:0;bottom:0;width:1px;height:env(safe-area-inset-bottom,0px)';
    document.body.appendChild(safe);
    let bottom = window.innerHeight - safe.getBoundingClientRect().height;
    document.body.removeChild(safe);
    Array.prototype.forEach.call(document.querySelectorAll('nav, header, .top, .sys-home, .sys-tabs'), function (bar) {
      const r = bar.getBoundingClientRect();
      if (getComputedStyle(bar).position === 'fixed' && r.height > 0 && r.top > window.innerHeight / 2 && r.top < bottom) {
        bottom = r.top;
      }
    });
    const top = room.getBoundingClientRect().top + window.pageYOffset;
    const above = top < window.innerHeight / 3 ? top : 12;
    room.style.height = Math.max(300, (bottom - above - 12) / zoom) + 'px';
  }
  fit();
  window.addEventListener('resize', fit);

  // ---------- small helpers ----------

  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(STORE) || 'null');
      return s && s.inbox && s.token ? s : null;
    } catch (error) {
      return null;
    }
  }

  function keep(s) {
    session = s;
    try {
      if (s) {
        localStorage.setItem(STORE, JSON.stringify(s));
      } else {
        localStorage.removeItem(STORE);
      }
    } catch (error) {
      // not kept: this tab stays signed in until it closes
    }
    // the person and the bell (site.js) follow at once
    window.dispatchEvent(new Event('idealistic-account'));
  }

  // this browser and device (site.js), with every sign-in: kept as evidence if the rules are broken (see privacy)
  function device() {
    return window.idealisticDevice ? window.idealisticDevice() : undefined;
  }

  function post(path, body) {
    return fetch(api + path, {
      method: 'POST',
      headers: {'content-type': 'application/json'},
      body: JSON.stringify(body)
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        return {status: res.status, data: data};
      });
    });
  }

  function minutes(seconds) {
    return seconds >= 120 ? Math.ceil(seconds / 60) + ' minutes' : seconds + ' seconds';
  }

  // an element with its classes and its words
  function make(tag, cls, text) {
    const el = document.createElement(tag);

    if (cls) {
      el.className = cls;
    }
    if (text) {
      el.textContent = text;
    }
    return el;
  }

  // a channel's name as shown: a path (/music/jazz) as it is, the older names (jazz42) with their #
  function chName(n) {
    return /^\//.test(String(n)) ? String(n) : '#' + n;
  }

  // which device and browser this is ("Safari on iPhone"), for %'s list
  function label() {
    const ua = navigator.userAgent;
    const ipad = /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    const device = ipad ? 'iPad' : /iPhone|iPod/.test(ua) ? 'iPhone' : /Android/.test(ua) ? 'Android'
      : /CrOS/.test(ua) ? 'ChromeOS' : /Macintosh/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows'
        : /Linux/.test(ua) ? 'Linux' : 'this device';
    const browser = /Edg(e|A|iOS)?\//.test(ua) ? 'Edge' : /SamsungBrowser/.test(ua) ? 'Samsung Internet'
      : /OPR\/|Opera/.test(ua) ? 'Opera' : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /Chrome|CriOS/.test(ua) ? 'Chrome'
        : /Safari/.test(ua) ? 'Safari' : 'Browser';
    return browser + ' on ' + device;
  }

  // the chat has a fixed height and scrolls inside: the conversation once signed in, the example and sign-in before
  function scroller() {
    return byId(session ? 'chat-log' : 'intro');
  }

  function nearBottom() {
    const s = scroller();
    return s.scrollTop + s.clientHeight >= s.scrollHeight - 160;
  }

  function toBottom() {
    const s = scroller();
    s.scrollTop = s.scrollHeight;
  }

  // ---------- the captcha: only when the backend asks (too many codes, too fast) ----------

  let turnstileLoading = null;

  function captcha(siteKey) {
    if (!siteKey) {
      return Promise.resolve('');
    }
    const where = view.querySelector('[data-captcha]');
    const holder = where.querySelector('[data-turnstile]');

    if (!turnstileLoading) {
      // cloudflare's check, only when it's needed. it can't come from us (cloudflare serves it), so when it doesn't
      // load in 15 seconds the page says so, and the next try loads it again
      turnstileLoading = new Promise(function (resolve) {
        window.onChatTurnstile = function () {
          resolve(true);
        };
        const script = document.createElement('script');
        script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=onChatTurnstile';
        script.async = true;
        script.onerror = function () {
          resolve(false);
        };
        setTimeout(function () {
          resolve(false);
        }, 15000);
        document.head.appendChild(script);
      });
    }
    return turnstileLoading.then(function (loaded) {
      if (!loaded || !window.turnstile) {
        turnstileLoading = null;
        where.hidden = false;
        holder.textContent = 'The check didn\'t load. Check your connection and try again in a moment.';
        return '';
      }
      return new Promise(function (resolve) {
        where.hidden = false;
        holder.textContent = '';
        window.turnstile.render(holder, {
          sitekey: siteKey,
          theme: 'light',
          callback: function (answer) {
            where.hidden = true;
            resolve(answer);
          },
          'error-callback': function () {
            where.hidden = true;
            resolve('');
          }
        });
      });
    });
  }

  // ---------- signed in or out: what shows ----------

  // what just came in comes softly, instead of all at once
  function appear(el) {
    el.classList.remove('appear');
    void el.offsetWidth;
    el.classList.add('appear');
  }

  function signedView(on) {
    view.querySelectorAll('[data-signed-in]').forEach(function (el) {
      if (on && el.hidden) {
        appear(el);
      }
      el.hidden = !on;
    });
    view.querySelectorAll('[data-signed-out]').forEach(function (el) {
      if (!on && el.hidden) {
        appear(el);
      }
      el.hidden = on;
    });
    // signed in, the conversation is the page: the footer goes, so its end is where you write (the chat's page's own)
    const footer = document.getElementById('footer');
    if (footer && here()) {
      footer.hidden = on;
    }
    // the header shows only signed in: where the chat starts moved, so its height again
    fit();
  }

  // to the newest message, the keyboard ready where there's a real one
  function select(_, focus) {
    if (session) {
      toBottom();
    }
    if (focus && window.matchMedia('(pointer: fine)').matches) {
      (session ? field : emailInput).focus({preventScroll: true});
    }
  }

  // a way in: #chat (write, or sign in)
  function openPart(hash) {
    const id = decodeURIComponent(hash.slice(1));

    if (id === 'chat' || id === 'sign-in') {
      byId('room').scrollIntoView({block: 'end'});
      toBottom();
      (session ? field : emailInput).focus({preventScroll: true});
      return true;
    }
    return false;
  }

  document.addEventListener('click', function (event) {
    if (!here()) {
      return;
    }
    const link = event.target.closest ? event.target.closest('a[href]') : null;
    const href = link ? link.getAttribute('href') || '' : '';
    const m = /^(?:\/|\/doremi\.chat\/)?(#[\w-]+)$/.exec(href);

    if (m && openPart(m[1])) {
      event.preventDefault();
    }
  }, true);

  // ---------- signing in (signed out): a conversation in the chat. your email, then its code, in the message box ----

  const sign = byId('chat-sign');
  const emailRow = byId('chat-email');
  const codeRow = byId('chat-code');
  const emailInput = byId('chat-email');
  // on a phone, starting without an email sits beside it: the box asks only for the email
  if (window.matchMedia('(max-width: 699px)').matches) {
    emailInput.placeholder = 'Your email…';
  }
  const codeInput = byId('chat-code');
  const again = byId('chat-again');
  const thread = byId('sign-thread');
  let waitingBubble = null; // "sending…", "checking…": the answer takes its place
  let checking = false;

  // a message in the sign-in conversation: yours on the right, the bot's on the left
  function say(mine, text) {
    const m = make('div', 'msg' + (mine ? ' mine' : ''));
    m.appendChild(make('span', 'meta', mine ? 'you' : 'doremi.chat'));
    const b = make('div', 'bubble', text);
    m.appendChild(b);
    thread.appendChild(m);
    toBottom();
    return b;
  }

  // the bot answers (an empty answer just takes the waiting one away)
  function signSay(text) {
    if (waitingBubble) {
      if (text) {
        waitingBubble.textContent = text;
      } else {
        waitingBubble.parentNode.remove();
      }
      waitingBubble = null;
      return;
    }
    if (text) {
      say(false, text);
    }
  }

  function signWait(text) {
    signSay('');
    waitingBubble = say(false, text);
  }

  // the code goes out (answer: the captcha's, when one was asked for; shown: the email is in the chat already)
  function askCode(answer, shown) {
    const email = emailInput.value.trim();

    if (!email) {
      emailInput.focus();
      return;
    }
    if (!answer && !shown) {
      say(true, email);
    }
    signWait('Sending you a code…');
    post('/web/code', {email: email, captcha: answer || undefined, device: device()}).then(function (r) {
      if (r.status === 200) {
        emailRow.hidden = true;
        codeRow.hidden = false;
        again.hidden = false;
        codeInput.value = '';
        codeInput.focus();
        signSay('I emailed ' + email + '. Click the link in it, or paste the link or its code below.');
      } else if (r.data && r.data.error === 'closed') {
        signSay('That email can\'t be used on doremi.chat: an account with it was closed for breaking the rules.');
      } else if (r.data && r.data.error === 'throwaway') {
        signSay('Use your own email here, not a throwaway one.');
      } else if (r.status === 429 && r.data.captcha) {
        signSay('One quick check first.');
        captcha(r.data.captcha).then(function (a) {
          if (a) {
            askCode(a);
          } else {
            signSay('The check didn\'t load. Reload the page and try again.');
          }
        });
      } else if (r.status === 429 && r.data.wait) {
        signSay('Too many tries from here. Try again in ' + minutes(r.data.wait) + '.');
      } else if (r.status === 429) {
        signSay('I\'ve sent a few emails already. Try again in an hour.');
      } else if (r.data.error === 'email') {
        signSay('That doesn\'t look like an email. Try again.');
      } else {
        signSay('I couldn\'t send the email just now. Try again in a minute.');
      }
    }).catch(function () {
      signSay('That didn\'t work. Check your connection and try again.');
    });
  }

  function useCode(email, code, answer) {
    if (checking) {
      return;
    }
    checking = true;

    if (!answer) {
      // a password: shown as dots, never in the page
      say(true, '••••••');
    }
    signWait('Checking your code…');
    codeInput.value = '';
    post('/web/session', {email: email, code: code, label: label(), captcha: answer || undefined, device: device()}).then(function (r) {
      checking = false;

      if (r.status === 200) {
        keep({inbox: r.data.inbox, token: r.data.token, email: email});
        signSay('');
        thread.textContent = '';
        enter();
        select('chat', true);
      } else if (r.status === 429 && r.data.captcha) {
        signSay('One quick check first.');
        captcha(r.data.captcha).then(function (a) {
          if (a) {
            useCode(email, code, a);
          }
        });
      } else if (r.status === 429) {
        signSay('Too many wrong codes from here. Try again in ' + minutes(r.data.wait || 600) + '.');
      } else {
        signSay('That code doesn\'t match, or it ran out. Check the latest email, or send a new code.');
        codeInput.focus();
      }
    }).catch(function () {
      checking = false;
      signSay('That didn\'t work. Check your connection and try again.');
    });
  }

  // the code: its 6 digits, or the email's link pasted whole (…#email=…&code=123456)
  function codeOf(typed) {
    const link = /[#&?]code=(\d{6})(?!\d)/.exec(typed);
    return link ? link[1] : typed.replace(/\D/g, '').slice(0, 6);
  }

  // their email: used only once they say yes, and a no forgets it
  function askFirst() {
    const email = emailInput.value.trim();

    if (!email) {
      emailInput.focus();
      return;
    }
    say(true, email);
    const b = say(false, 'May I use ' + email + ' to sign you up? I\'d email it a link, and nothing else. You can say no.');
    const yes = make('button', 'btn s', 'Yes, sign me up');
    const no = make('button', 'btn s soft', 'No');
    yes.type = 'button';
    no.type = 'button';
    yes.setAttribute('data-ask-yes', '');
    no.setAttribute('data-ask-no', '');
    const choice = make('div', 'choice');
    choice.appendChild(yes);
    choice.appendChild(document.createTextNode(' '));
    choice.appendChild(no);
    b.appendChild(choice);
    toBottom();
    const answer = function (ok) {
      choice.remove();
      say(true, ok ? 'Yes' : 'No');

      if (ok) {
        emailInput.value = email;
        guestShows();
        askCode('', true);
      } else {
        emailInput.value = '';
        guestShows();
        say(false, 'Then I won\'t use it, and it\'s forgotten. Write another one whenever you like.');
      }
    };
    yes.addEventListener('click', function () { answer(true); });
    no.addEventListener('click', function () { answer(false); });
  }

  sign.addEventListener('submit', function (event) {
    event.preventDefault();

    if (codeRow.hidden) {
      askFirst();
    } else {
      const code = codeOf(codeInput.value);

      if (code.length === 6) {
        useCode(emailInput.value.trim().toLowerCase(), code, '');
      } else {
        codeInput.focus();
      }
    }
  });

  // the code is 6 digits: signing in starts by itself once they're there (typed, or the link pasted)
  codeInput.addEventListener('input', function () {
    const code = codeOf(codeInput.value);
    codeInput.value = code;

    if (code.length === 6) {
      useCode(emailInput.value.trim().toLowerCase(), code, '');
    }
  });

  // no email: an account right away, deleted after 24 hours unless an email comes (on the account page)
  function startGuest(answer) {
    if (!answer) {
      say(true, 'Without an email');
    }
    signWait('Starting your account…');
    post('/web/guest', {label: label(), captcha: answer || undefined, device: device()}).then(function (r) {
      if (r.status === 200) {
        keep({inbox: r.data.inbox, token: r.data.token, email: ''});
        signSay('');
        thread.textContent = '';
        enter();
        select('chat', true);
      } else if (r.status === 429 && r.data.captcha) {
        signSay('One quick check first.');
        captcha(r.data.captcha).then(function (a) {
          if (a) {
            startGuest(a);
          }
        });
      } else if (r.status === 429) {
        signSay('Too many new accounts from here. Try again in ' + minutes(r.data.wait || 600) + '.');
      } else {
        signSay('That didn\'t work. Try again in a moment.');
      }
    }).catch(function () {
      signSay('That didn\'t work. Check your connection and try again.');
    });
  }

  const guestButton = byId('chat-guest');
  guestButton.addEventListener('click', function () {
    // an account without an email this browser signed out of: back to it, the same chat (site.js keeps it)
    const r = window.idealisticResume && window.idealisticResume.take();

    if (r) {
      keep({inbox: r.inbox, token: r.token, email: ''});
      signSay('');
      thread.textContent = '';
      enter();
      select('chat', true);
      guestLabel();
      return;
    }
    startGuest('');
  });

  // and while there's one to come back to, the button says so
  function guestLabel() {
    const back = window.idealisticResume && window.idealisticResume.get();

    guestButton.lastChild.textContent = back ? 'Continue where you left off' : 'Start without an email';
  }
  guestLabel();

  // "start without an email" only while nothing's typed: typing an email is the other way in. it comes back once
  // the box is empty again
  function guestShows() {
    guestButton.hidden = emailInput.value !== '';
  }
  emailInput.addEventListener('input', guestShows);

  function showForm(text) {
    codeRow.hidden = true;
    again.hidden = true;
    emailRow.hidden = false;
    signSay(text || '');
  }

  again.addEventListener('click', function () {
    showForm('Which email, then? Write it below.');
    emailInput.value = '';
    guestShows();
    emailInput.focus();
  });

  // ---------- the conversation (signed in) ----------

  const who = byId('chat-who');
  const welcomeLine = who.textContent;
  const log = byId('chat-log');
  const write = byId('chat-write');
  const field = byId('chat-text');
  const roomStatus = byId('chat-status');
  // while the bot's answering: a message of its own, three dots, always the last one in the chat
  const typing = document.createElement('div');
  typing.className = 'msg typing';
  typing.setAttribute('role', 'status');
  typing.innerHTML = '<span class="meta">doremi.chat</span><span class="bubble dots" aria-label="Answering"><span></span><span></span><span></span></span>';

  function answering(on) {
    if (!on) {
      typing.remove();
      return;
    }
    const stick = nearBottom();
    log.appendChild(typing);

    if (stick) {
      toBottom();
    }
  }
  // a 🤖 helper typing in a channel: its own dots, under everything, gone when its line comes (or after a while)
  const typers = {};
  function typer(t) {
    if (!t || !t.who) {
      return;
    }
    const key = t.who + ' ' + t.channel;
    const had = typers[key];
    if (had) {
      clearTimeout(had.timer);
      had.el.remove();
      delete typers[key];
    }
    if (!t.on) {
      return;
    }
    const el = document.createElement('div');
    el.className = 'msg typing helper-typing';
    el.setAttribute('role', 'status');
    el.appendChild(make('span', 'meta', t.who + ' · ' + chName(t.channel)));
    const dots = make('span', 'bubble dots');
    dots.setAttribute('aria-label', t.who + ' is typing');
    dots.innerHTML = '<span></span><span></span><span></span>';
    el.appendChild(dots);
    const stick = nearBottom();
    log.appendChild(el);
    typers[key] = {el: el, who: t.who, timer: setTimeout(function () { typer({who: t.who, channel: t.channel, on: false}); }, 20000)};
    if (stick) {
      toBottom();
    }
  }

  const EMPTY = log.innerHTML;
  let socket = null;
  let retry = 0;
  let pinger = null;
  let last = 0; // the newest message shown (its number)
  const shown = new Set();
  const queue = []; // typed, not sent yet: {text}
  let sending = false;

  // the bot writes a small html subset (<b>, <i>, <a href>): only that is kept, everything else becomes text
  function safe(html, into) {
    const doc = new DOMParser().parseFromString('<body>' + html + '</body>', 'text/html');

    // a card's link (the backend's /c/<code>): it's for the apps' previews, and here it would only lead back here
    function isCard(node) {
      return /\/c\/[A-Za-z0-9_-]{8}$/.test(node.getAttribute('href') || '');
    }

    (function copy(from, to) {
      from.childNodes.forEach(function (node) {
        if (node.nodeType === 3) {
          // blank lines become one: a message can't push everyone else's off the screen (the backend keeps it to 8 lines)
          node.textContent.replace(/\n[\s\u2800\u3164\u200B]*\n(?:[\s\u2800\u3164\u200B]*\n)+/g, '\n\n').split('\n').forEach(function (line, i) {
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

        // the bot's buttons: drawn under its newest message instead (choicesNow)
        if (tag === 'choice') {
          return;
        }
        if (tag === 'b' || tag === 'strong' || tag === 'i' || tag === 'em' || tag === 'code' || tag === 'details' || tag === 'summary') {
          el = document.createElement(tag);
        } else if (tag === 'a' && isCard(node)) {
          // a card (in an answer kept from before): not shown here
          return;
        } else if (tag === 'a' && /^https?:\/\//i.test(node.getAttribute('href') || '')) {
          el = document.createElement('a');
          el.href = node.getAttribute('href');

          if (el.origin !== location.origin) {
            el.target = '_blank';
            el.rel = 'noopener';
          }
        }
        if (el) {
          copy(node, el);
          to.appendChild(el);
        } else {
          copy(node, to);
        }
      });
    })(doc.body, into);
  }

  // the buttons a bot's message comes with: <choice send="Ijoin bread">Join #bread42</choice>, five at most
  function choicesOf(html) {
    if (html.indexOf('<choice') === -1) {
      return [];
    }
    const doc = new DOMParser().parseFromString('<body>' + html + '</body>', 'text/html');
    return Array.prototype.map.call(doc.querySelectorAll('choice'), function (c) {
      return {send: c.getAttribute('send') || '', label: c.textContent};
    }).filter(function (c) { return c.send && c.label; }).slice(0, 5);
  }

  // they're only under the bot's newest message, while nothing newer has come (yours or the bot's): a tap sends
  // what it says, as your message
  function choicesNow() {
    log.querySelectorAll('.choices').forEach(function (c) { c.remove(); });
    const rows = log.querySelectorAll('[data-n], [data-pending]');
    const newest = rows[rows.length - 1];

    if (!newest || newest.hasAttribute('data-pending') || !newest._choices || !newest._choices.length) {
      return;
    }
    const box = make('div', 'choices');
    newest._choices.forEach(function (c) {
      const b = make('button', 'btn s soft', c.label);
      b.type = 'button';
      b.addEventListener('click', function () { tapSend(c.send); });
      box.appendChild(b);
    });
    newest.appendChild(box);
  }

  // a button's words, as if typed and sent
  function tapSend(text) {
    if (!session) {
      return;
    }
    const row = pendingRow(text, true);
    toBottom();
    queue.push({text: text, files: null, el: row.tr, control: true});
    choicesNow();
    flush('');
  }

  // signed out: one of the examples the backend played for real (its /showcase, cases), a different one each visit
  (function example() {
    const box = byId('example');

    if (!box || session) {
      return;
    }
    const lines = byId('example-lines');
    const next = byId('example-next');
    fetch(api + '/showcase').then(function (r) { return r.json(); }).then(function (body) {
      const cases = (body && body.cases) || [];

      if (!cases.length) {
        return;
      }
      let at = Math.floor(Math.random() * cases.length);

      function draw() {
        const c = cases[at % cases.length];
        byId('example-title').textContent = c.title;
        lines.textContent = '';
        c.lines.forEach(function (l) {
          const wrap = make('div', 'msg' + (l.kind === 'me' ? ' mine' : ''));
          wrap.appendChild(make('span', 'meta', l.kind === 'me' ? 'you, in your app' : l.kind === 'note' ? 'a notification, on your phone' : 'doremi.chat'));

          if (l.kind === 'note') {
            const card = make('div', 'card plain note');
            card.appendChild(make('b', 'small', l.title));
            card.appendChild(document.createElement('br'));
            card.appendChild(document.createTextNode(l.body));
            wrap.appendChild(card);
          } else {
            const bubble = make('span', 'bubble');

            if (l.kind === 'me') {
              bubble.textContent = l.text;
            } else {
              safe(l.html, bubble);
            }
            wrap.appendChild(bubble);
          }
          lines.appendChild(wrap);
        });
        box.hidden = false;
      }
      draw();
      next.hidden = cases.length < 2;
      next.addEventListener('click', function () {
        at += 1;
        draw();
      });
    }).catch(function () {});
  })();

  // photos with a message: small, side by side, each opens in full in a new tab
  function pictures(urls) {
    const box = document.createElement('div');
    urls.slice(0, 3).forEach(function (url) {
      if (!/^(https?:|blob:)/.test(url)) {
        return;
      }
      const a = document.createElement('a');
      a.href = url;
      a.target = '_blank';
      a.rel = 'noopener';
      const img = document.createElement('img');
      img.src = url;
      img.alt = 'Photo';
      img.loading = 'lazy';
      img.width = 180;
      img.border = 0;
      img.hspace = 2;
      img.vspace = 4;
      img.addEventListener('load', function () {
        if (nearBottom()) {
          toBottom();
        }
      });
      a.appendChild(img);
      box.appendChild(a);
    });
    return box;
  }

  // a real picture with a helper's line (never made by an ai): our copy of it, loaded when it's near, and its credit
  // under it (author, licence, where it's from), linking to the file's own page
  function helperPic(pic) {
    const box = document.createElement('div');
    box.className = 'hpic';
    const page = /^https:\/\//.test(pic.page || '') ? pic.page : '';
    const img = document.createElement('img');
    img.src = (/^\//.test(pic.u) ? api : '') + pic.u;
    img.alt = pic.t || 'Photo';
    img.loading = 'lazy';
    img.decoding = 'async';
    if (pic.w && pic.h) {
      img.width = pic.w;
      img.height = pic.h;
    }
    img.addEventListener('load', function () {
      if (nearBottom()) {
        toBottom();
      }
    });
    const credit = document.createElement('small');
    credit.className = 'credit';
    const words = 'Photo: ' + [pic.by, pic.lic, pic.src].filter(Boolean).join(' \u00b7 ');
    if (page) {
      const a = document.createElement('a');
      a.href = page;
      a.target = '_blank';
      a.rel = 'noopener';
      a.appendChild(img);
      box.appendChild(a);
      const c = document.createElement('a');
      c.href = page;
      c.target = '_blank';
      c.rel = 'noopener';
      c.textContent = words;
      credit.appendChild(c);
    } else {
      box.appendChild(img);
      credit.textContent = words;
    }
    box.appendChild(credit);
    return box;
  }

  // one message: a bubble, yours on the right in blue, the bot's on the left, who and when above it
  function line(mine, at) {
    const empty = log.querySelector('[data-empty]');

    if (empty) {
      empty.remove();
    }
    const wrap = make('div', 'msg ' + (mine ? 'mine' : 'theirs'));
    const when = at ? new Date(at).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'}) : 'sending…';
    wrap.appendChild(make('span', 'meta', (mine ? '' : 'doremi.chat · ') + when));
    const text = make('div', 'bubble');
    text.setAttribute('data-text', '');
    wrap.appendChild(text);

    if (at) {
      wrap.title = new Date(at).toLocaleString();
      wrap.setAttribute('data-at', at);
    }
    return {tr: wrap, text: text};
  }

  // ---------- your own messages, as they read: a tap on the controls says what it did, in words (Iconnect re
  // jazz42 friend is "Connect with re in #jazz42, friend"), a question for the helper or a message to one person shows
  // its words, who it went to above it ----------
  const SEAT = /^(do|re|mi|fa|sol|la|si)$/;
  // a slash word that's a command, not a path
  const SLASH_WORDS = /^\/(help|bot|start|join|topic|tutorial|ai|opt|accept|add|mute|block|leave|stop|lang|strict|off|on)\b/i;

  // re jazz42: "re in #jazz42", a username as it is
  function whoWords(w) {
    const m = /^(\S+)\s+#?(\S+)$/.exec(String(w).trim());
    return m && SEAT.test(m[1]) ? m[1] + ' in ' + chName(m[2]) : String(w).replace(/^@/, '');
  }

  function describe(t) {
    t = String(t).trim();
    let m;
    if ((m = /^Iconnect\s+-\s*(.+)$/i.exec(t))) {
      return 'No to ' + whoWords(m[1]) + ', or not a contact any more';
    }
    if ((m = /^Iconnect\s+(.+?)(?:\s+(contact|friend|close friend|family|trusted|work))?$/i.exec(t))) {
      return 'Connect with ' + whoWords(m[1]) + (m[2] ? ', ' + m[2].toLowerCase() : '');
    }
    if ((m = /^Imute\s+#(\S+)$/i.exec(t))) {
      return 'Mute ' + chName(m[1]) + ', or let it back';
    }
    if ((m = /^Ireport\s+(.+)$/i.exec(t))) {
      return 'Report ' + whoWords(m[1]) + '\'s last message as spam';
    }
    if ((m = /^Imute\s+(.+?)\s+block$/i.exec(t))) {
      return 'Block ' + whoWords(m[1]) + ', or unblock';
    }
    if ((m = /^Imute\s+(.+)$/i.exec(t))) {
      return 'Mute ' + whoWords(m[1]) + ', or unmute';
    }
    const words = {
      'idiscover save': 'Save this discovery', 'idiscover back': 'Back to the save', 'idiscover reset': 'Empty this discovery',
      'idiscover new': 'A new discovery', 'idiscover': 'Your discoveries', 'ibot off': 'Others\' AI: off', 'ibot on': 'Others\' AI: on',
      '%': 'How notifications are set', '0%': 'Notifications: paused', '*all': 'Strangers can ask: yes', '*nobody': 'Strangers can ask: no',
      'ihelp': 'Help', 'ihelp tour': 'The tutorial', 'ihelp tour off': 'Skip the tutorial', 'iweb off': 'Sign every browser out',
      'imute': 'Who\'s muted or blocked', 'i': 'Your contacts'
    };
    if (words[t.toLowerCase()]) {
      return words[t.toLowerCase()];
    }
    if ((m = /^Idiscover\s+(\d+)$/i.exec(t))) {
      return 'Use discovery ' + m[1];
    }
    if ((m = /^(\d{1,3})\s*%$/.exec(t))) {
      return 'Notifications: ' + m[1] + '%';
    }
    if ((m = /^Ijoin\s+(\S+)$/i.exec(t))) {
      return 'Open ' + chName(m[1]);
    }
    return t;
  }

  // what a message of yours shows: its words, and where it went in its line on top
  function dress(row, raw, control) {
    const meta = row.tr.querySelector('.meta');
    const to = function (words) {
      meta.textContent += ' · ' + words;
    };
    let m;
    if (control) {
      row.tr.className += ' action';
      row.text.textContent = describe(raw);
    } else if ((m = /^Ibot\s+(?!(?:on|off)\s*$)([\s\S]+)$/i.exec(raw))) {
      row.tr.className += ' to-ai';
      row.text.textContent = m[1];
      to('to the AI helper');
    } else if ((m = /^@((?:do|re|mi|fa|sol|la|si)\s+#\S+|[\w.-]+)\s+([\s\S]+)$/i.exec(raw)) && !/^@bot\b/i.test(raw)) {
      row.tr.className += ' to-one';
      row.text.textContent = m[2];
      to('only to ' + whoWords(m[1].replace('#', '')));
    } else if ((m = /^(\/[a-z0-9-]+(?:\/[a-z0-9-]+)*)\s+([\s\S]+)$/i.exec(raw)) && !SLASH_WORDS.test(raw)) {
      row.text.textContent = m[2];
      to('→ ' + m[1]);
    } else if ((m = /^Ijoin\s+(\S+)\s+([\s\S]+)$/i.exec(raw))) {
      row.text.textContent = m[2];
      to('→ ' + chName(m[1]));
    }
  }

  // one of yours, waiting to go: the words as sent kept on it, so its copy from the backend finds it
  function pendingRow(raw, control) {
    const row = line(true, 0);
    row.tr.setAttribute('data-pending', '');
    row.tr.setAttribute('data-said', raw);
    row.tr.className += ' pending';
    row.text.textContent = raw;
    dress(row, raw, control);
    log.appendChild(row.tr);
    return row;
  }

  // the line under a message: reply, share
  function actsOf(row) {
    let acts = row.querySelector('.share-line');
    if (!acts) {
      acts = make('div', 'share-line');
      row.appendChild(acts);
    }
    return acts;
  }

  // a channel's message (or yours that went to one): a Reply under it, plain to see. yours goes there then
  function replyable(row, m, ch) {
    if (row.querySelector('.reply-to')) {
      return;
    }
    const button = make('button', 'reply-to', '↩ Reply');
    button.type = 'button';
    button.setAttribute('aria-label', 'Reply to this, in ' + chName(ch));
    button.addEventListener('click', function () { replying({n: m.n, channel: ch}); });
    const acts = actsOf(row);
    acts.insertBefore(button, acts.firstChild);
  }

  // a channel's message starts with who wrote it (re: hello, or re and an invisible mark then @lena: hello when they
  // show their username): their name is a button, it opens what you can do with them, by their seat
  function seatName(bubble, ch, near) {
    for (let i = 0; i < bubble.childNodes.length; i++) {
      const node = bubble.childNodes[i];
      const m = node.nodeType === 3 ? /^(do|re|mi|fa|sol|la|si)(?:\u2063(@[\w.-]+))?: /.exec(node.textContent) : null;
      if (!m) {
        continue;
      }
      const shown = m[2] || m[1];
      const b = make('button', 'who-btn', shown);
      b.type = 'button';
      b.setAttribute('aria-label', shown + ': connect, mute, block or write to them');
      b.addEventListener('click', function () { person(b, {seat: m[1], channel: ch, shown: m[2] || ''}); });
      node.textContent = node.textContent.slice(m[0].length - 2);
      bubble.insertBefore(b, node);
      // and where they are: your channel (with you) or another, close to yours
      const at = make('span', 'who-in', '');
      at.setAttribute('data-ch', ch);
      at.setAttribute('data-near', near ? '1' : '');
      bubble.insertBefore(at, node);
      whereNow(at);
      return;
    }
  }

  // vip's entrance: its joined line comes with an invisible mark (the apps get the line plain). the mark goes, and a
  // small "Vip arrived" in vip's gold shows with it; it shines once when it's new, never with less motion
  function entrance(row, m) {
    const walk = document.createTreeWalker(row.text, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      if (n.nodeValue.indexOf('\u2064') >= 0) {
        n.nodeValue = n.nodeValue.replace(/\u2064/g, '');
      }
    }
    row.tr.classList.add('entrance');
    const badge = make('span', 'entrance-badge', 'Vip arrived');
    if (m.at && Date.now() - m.at < 60000) {
      badge.classList.add('fresh');
    }
    row.text.appendChild(document.createTextNode(' '));
    row.text.appendChild(badge);
  }

  // a name's channel: with you while it's the one you talk in, nearby otherwise. it changes as you move
  function whereNow(at) {
    const ch = at.getAttribute('data-ch'), mine = ch === currentChannel();
    at.textContent = chName(ch) + (mine ? ' · with you' : ' · nearby');
    at.className = 'who-in' + (mine ? ' mine' : '');
  }

  // a message only to you: its "(answer: @re #jazz42 and a message)" becomes a button that writes back to them alone
  function dmReply(row, bubble) {
    for (let i = 0; i < bubble.childNodes.length; i++) {
      const node = bubble.childNodes[i];
      const m = node.nodeType === 3 ? /\s*\(answer: @(.+?) and a message\)\s*$/.exec(node.textContent) : null;
      if (!m) {
        continue;
      }
      node.textContent = node.textContent.slice(0, m.index);
      const who = m[1];
      const b = make('button', 'reply-to', '↩ Reply to them alone');
      b.type = 'button';
      b.addEventListener('click', function () { writeAlone(who.replace('#', ''), whoWords(who.replace('#', ''))); });
      actsOf(row).appendChild(b);
      return;
    }
  }

  // ---------- a contact request, in the chat: how close, accept, decline, mute. once answered, it says so ----------
  // the request's own buttons (Accept, Decline: Iconnect re jazz42, Iconnect -re jazz42) say who it is
  function requestOf(choices) {
    for (let i = 0; i < choices.length; i++) {
      const m = /^Iconnect\s+-(.+)$/i.exec(choices[i].send);
      if (m) {
        return m[1].trim();
      }
    }
    return '';
  }

  function plainWho(w) {
    return String(w).replace(/[@#]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
  }

  function requestOpen(who) {
    return hints.requests.some(function (q) {
      return plainWho(q.seat + (q.channel ? ' ' + q.channel : '')) === plainWho(who) || plainWho(q.seat) === plainWho(who);
    });
  }

  function requestCard(row, who) {
    const card = make('div', 'ask-card');
    card.setAttribute('data-ask', who);
    row.appendChild(card);
    drawRequest(card);
  }

  function drawRequest(card) {
    const who = card.getAttribute('data-ask');
    card.textContent = '';
    if (!requestOpen(who)) {
      card.appendChild(make('span', 'muted small', 'Answered.'));
      return;
    }
    const tier = tierPick('contact', 'What they are to you');
    tier.disabled = false;
    card.appendChild(tier);
    card.appendChild(ctlButton('Accept', 'solid', function () { ctlSend('Iconnect ' + who + tierWords(tier.value)); }));
    card.appendChild(ctlButton('Decline', 'soft', function () { ctlSend('Iconnect -' + who); }));
    card.appendChild(ctlButton('Mute', 'plain', function (b) {
      sure(b, {title: 'Mute ' + whoWords(who) + '?', text: 'Their messages stop coming, and they never know.', yes: 'Mute'}, function () {
        ctlSend('Imute ' + who);
      });
    }));
  }

  // the requests' cards follow what's waiting (answered here, in another browser or in an app)
  function requestsNow() {
    log.querySelectorAll('.ask-card').forEach(drawRequest);
  }

  // a reply that's only for now (help, the lists, the helper's answers): it goes once it's been on screen long
  // enough for the slowest readers, counted only while the page is in front and it's in view. then it's gone in
  // every browser of theirs
  const fleets = [];
  let fleetTimer = null;

  function fleeting(el, m) {
    el.className += ' fleeting';
    fleets.push({el: el, n: m.n, ms: m.fleeting, read: 0});
    fleetTimer = fleetTimer || setInterval(fleetTick, 500);
  }

  function fleetTick() {
    const front = document.visibilityState === 'visible';
    const view = window.innerHeight || document.documentElement.clientHeight;
    for (let i = fleets.length - 1; i >= 0; i--) {
      const f = fleets[i];
      if (!f.el.parentNode) {
        fleets.splice(i, 1);
        continue;
      }
      const box = f.el.getBoundingClientRect();
      if (front && box.bottom > 0 && box.top < view) {
        f.read += 500;
      }
      if (f.read >= f.ms) {
        fleets.splice(i, 1);
        f.el.className += ' fading';
        setTimeout(function () { f.el.remove(); }, 450);
        if (socket && socket.readyState === 1) {
          socket.send(JSON.stringify({gone: f.n}));
        }
      }
    }
    if (!fleets.length) {
      clearInterval(fleetTimer);
      fleetTimer = null;
    }
  }

  // messages from the backend, in order; each is shown once (an answer and the socket can both bring it)
  function show(list) {
    if (!list || !list.length) {
      return;
    }
    const stick = nearBottom();

    list.forEach(function (m) {
      if (shown.has(m.n)) {
        // shown already: the channel it opened may have come since
        shareable(log.querySelector('[data-n="' + m.n + '"]'), m);
        return;
      }
      shown.add(m.n);
      last = Math.max(last, m.n);
      const row = line(m.mine, m.at);
      safe(m.html, row.text);
      row.tr._choices = m.mine ? [] : choicesOf(m.html);
      const raw = row.text.textContent;
      // a contact request: its own card, not the bot's buttons
      const ask = m.mine ? '' : requestOf(row.tr._choices);

      if (ask) {
        row.tr._choices = [];
      }
      if (m.mine) {
        dress(row, raw, m.control);
      } else if (m.channel && !ask) {
        seatName(row.text, m.channel, /^nearby\b/.test(raw));
      } else if (!m.channel) {
        dmReply(row.tr, row.text);
      }
      if (!m.mine && raw.indexOf('\u2064') >= 0) {
        entrance(row, m);
      }
      if (m.images && m.images.length) {
        row.text.appendChild(pictures(m.images));
      }
      if (m.pic && m.pic.u) {
        row.text.appendChild(helperPic(m.pic));
      }
      if (m.voice) {
        voiceMessage(row, m);
      }
      // your own message arrived: its waiting copy goes (one written in another browser has none here)
      if (m.mine) {
        const waiting = Array.prototype.filter.call(log.querySelectorAll('[data-pending]'), function (w) {
          return w.getAttribute('data-said') === raw;
        })[0];

        if (waiting) {
          waiting.remove();
        }
      }
      // in order of their numbers, whichever way they came (the socket can bring yours before the answer does)
      row.tr.setAttribute('data-n', m.n);
      let before = null;

      for (const el of log.querySelectorAll('[data-n]')) {
        if (Number(el.getAttribute('data-n')) > m.n) {
          before = el;
          break;
        }
      }
      log.insertBefore(row.tr, before || log.querySelector('[data-pending]'));
      appear(row.tr);
      if (ask) {
        requestCard(row.tr, ask);
      }
      shareable(row.tr, m);

      if (m.fleeting && !m.mine) {
        fleeting(row.tr, m);
      }
      // a list's change answered: the list shows it
      ctlAnswer(m);
      // a group's message (or yours that went to one): reply to it and yours goes there (it's your group then), as
      // in the apps
      const ch = m.mine ? (m.channel || m.opened) : m.channel;
      if (ch && !ask && !/\b(action|to-ai|to-one)\b/.test(row.tr.className)) {
        replyable(row.tr, m, ch);
      }
    });
    choicesNow();
    // a helper's line came: its dots go. the others' stay below everything
    Object.keys(typers).forEach(function (k) {
      if (list.some(function (m) { return !m.mine && String(m.html).indexOf(typers[k].who + ':') >= 0; })) {
        typer({who: typers[k].who, channel: k.slice(typers[k].who.length + 1), on: false});
      } else {
        log.appendChild(typers[k].el);
      }
    });
    // still answering: the dots stay below everything
    if (typing.parentNode) {
      log.appendChild(typing);
    }
    if (stick) {
      toBottom();
    }
  }


  // ---------- voice messages: new ones in the channel you're in play by themselves, one after another ----------
  // (on unless switched off on the account). browsers let sound start only after a tap: until then they wait, and the
  // first tap plays them. the radio, or the reading aloud, waits while one plays and comes back after. the sound from
  // space is made once, when one is recorded (voice.js)
  const VOICE_READY = true; // sending them is here: the switch shows
  const VOICE_KEY = 'doremi-voiceplay';
  const voiceSince = Date.now();
  const voiceQueue = []; // [{a, ch}]
  let voicePlaying = null;
  let voiceHeld = ''; // 'speech' or 'radio': who waits for it
  let voiceBlocked = false; // the browser said not before a tap

  function voiceOn() {
    if (ctl && typeof ctl.voice === 'boolean') {
      return ctl.voice;
    }
    try {
      return localStorage.getItem(VOICE_KEY) !== 'off';
    } catch (e) {
      return true;
    }
  }

  function voiceKeep(on) {
    try {
      localStorage.setItem(VOICE_KEY, on ? 'on' : 'off');
    } catch (e) {}
  }

  function voiceMessage(row, m) {
    if (!/^(https?:|blob:)/.test(m.voice)) {
      return;
    }
    const a = document.createElement('audio');
    a.controls = true;
    a.preload = 'none';
    a.src = m.voice;
    a.style.cssText = 'display:block;width:240px;max-width:100%;height:40px;margin-top:6px';
    a.setAttribute('aria-label', 'Voice message');
    // pressed by them: it plays like one from the queue, and the queue waits for it
    a.addEventListener('play', function () {
      if (voicePlaying && voicePlaying !== a) {
        voicePlaying.pause();
      }
      voicePlaying = a;
      voiceHold();
    });
    a.addEventListener('pause', function () {
      if (voicePlaying === a && !a.ended) {
        voicePlaying = null;
        voiceRelease();
      }
    });
    a.addEventListener('ended', voiceDone);
    a.addEventListener('error', voiceDone);
    row.text.appendChild(a);
    // new, someone else's, in the channel open now
    if (!m.mine && m.channel && m.channel === currentChannel() && m.at >= voiceSince - 2000 && voiceOn()) {
      voiceQueue.push({a: a, ch: m.channel});
      // once it's on the page
      setTimeout(voiceNext, 0);
    }
  }

  function voiceDone() {
    if (voicePlaying === this) {
      voicePlaying = null;
    }
    voiceNext();
  }

  function voiceNext() {
    if (voicePlaying) {
      return;
    }
    while (voiceQueue.length) {
      const q = voiceQueue[0];
      if (!q.a.isConnected || q.ch !== currentChannel() || !voiceOn()) {
        voiceQueue.shift();
        continue;
      }
      // not now: the page is away, or the browser waits for a tap. it waits too
      if (voiceBlocked || !here() || document.visibilityState !== 'visible') {
        break;
      }
      voiceQueue.shift();
      voicePlaying = q.a;
      const p = q.a.play();
      // the radio waits once it really plays (a play refused leaves it be)
      if (p && p.then) {
        p.then(voiceHold, function (e) {
          if (voicePlaying === q.a) {
            voicePlaying = null;
          }
          // the browser wants a tap first: back at the front until one comes
          if (e && e.name === 'NotAllowedError') {
            voiceBlocked = true;
            voiceQueue.unshift(q);
            voiceRelease();
          } else {
            voiceNext();
          }
        });
      } else {
        voiceHold();
      }
      return;
    }
    voiceRelease();
  }

  function voiceHold() {
    if (voiceHeld) {
      return;
    }
    if (window.idealisticSpeech && window.idealisticSpeech.hold(true)) {
      voiceHeld = 'speech';
    } else {
      voiceHeld = 'radio';
      if (window.idealisticRadio && window.idealisticRadio.hold) {
        window.idealisticRadio.hold(true, 'Back after the voice message.');
      }
    }
  }

  function voiceRelease() {
    if (voiceHeld === 'speech' && window.idealisticSpeech) {
      window.idealisticSpeech.hold(false);
    } else if (voiceHeld === 'radio' && window.idealisticRadio && window.idealisticRadio.hold) {
      window.idealisticRadio.hold(false);
    }
    voiceHeld = '';
  }

  function voiceTap() {
    if (voiceBlocked) {
      voiceBlocked = false;
      voiceNext();
    }
  }

  ['pointerdown', 'keydown', 'touchend'].forEach(function (type) {
    document.addEventListener(type, voiceTap, true);
  });
  document.addEventListener('visibilitychange', function () { voiceNext(); });

  function voiceSwitch() {
    const on = ctl.voice !== false;
    voiceKeep(on);
    return ctlSwitch('Play voice messages by themselves', on, function (now) {
      voiceKeep(now);
      if (!now) {
        voiceQueue.length = 0;
      }
      post('/web/voiceplay', {inbox: session.inbox, token: session.token, off: !now}).then(fetchCtl);
    });
  }

  // ---------- sharing: your message with its channel's card, or a channel a message came in, as an invite ----------
  // (never anyone else's words). on phones the system's share sheet, on computers a menu of places to post it
  const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;

  function shareable(row, m) {
    if (!row || row.querySelector('.share') || row.hasAttribute('data-pending')) {
      return;
    }
    const ch = m.mine ? (m.opened || m.channel) : m.channel;
    const said = (row.querySelector('[data-text]') || {}).textContent || '';

    if (!ch || (m.mine && isCommand(said)) || /\b(action|to-ai|to-one)\b/.test(row.className) || row.querySelector('.ask-card')) {
      return;
    }
    const button = make('button', 'share', m.mine ? 'Share' : 'Invite to ' + chName(ch));
    button.type = 'button';
    button.title = m.mine ? 'Share your message: whoever opens the link can join ' + chName(ch) : 'Share ' + chName(ch) + ': whoever opens the link can join it';
    button.addEventListener('click', function () {
      share(m.mine ? {n: m.n} : {channel: ch}, button);
    });
    // on a line of its own under the message, with its reply (its menu opens under it)
    actsOf(row).appendChild(button);
    // yours that opened a channel (it's known a moment later): a reply goes there too
    if (m.mine && !row.querySelector('.reply-to')) {
      replyable(row, m, ch);
    }
  }

  // a command (Iconnect re, Imute #jazz42, I alone, #jazz, @re hi...) isn't something to share
  function isCommand(t) {
    t = t.trim();
    if (/^[\/#@!*&%$.]/.test(t) || t === 'I') {
      return true;
    }
    const w = /^I([a-z]+)(\s|$)/.exec(t);
    return Boolean(w) && COMMANDS.some(function (c) { return c[0] === w[1]; });
  }

  const PLACES = [
    ['X', function (d) { return 'https://x.com/intent/post?text=' + encodeURIComponent(d.text) + '&url=' + encodeURIComponent(d.url); }],
    ['Bluesky', function (d) { return 'https://bsky.app/intent/compose?text=' + encodeURIComponent(d.text + ' ' + d.url); }],
    ['Threads', function (d) { return 'https://www.threads.net/intent/post?text=' + encodeURIComponent(d.text + ' ' + d.url); }],
    ['Facebook', function (d) { return 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(d.url); }],
    ['LinkedIn', function (d) { return 'https://www.linkedin.com/sharing/share-offsite/?url=' + encodeURIComponent(d.url); }],
    ['Reddit', function (d) { return 'https://www.reddit.com/submit?url=' + encodeURIComponent(d.url) + '&title=' + encodeURIComponent(d.text); }],
    ['WhatsApp', function (d) { return 'https://wa.me/?text=' + encodeURIComponent(d.text + ' ' + d.url); }],
    ['Telegram', function (d) { return 'https://t.me/share/url?url=' + encodeURIComponent(d.url) + '&text=' + encodeURIComponent(d.text); }]
  ];

  function share(what, button) {
    if (!session) {
      return;
    }
    const was = button.textContent;
    button.disabled = true;
    post('/web/share', Object.assign({inbox: session.inbox, token: session.token}, what)).then(function (r) {
      button.disabled = false;

      if (r.status !== 200 || !r.data.url) {
        button.textContent = 'Nothing to share yet';
        setTimeout(function () { button.textContent = was; }, 2500);
        return;
      }
      // the system's share sheet: on phones always, and on computers too once they have a look (mac, windows have one)
      if (navigator.share && (coarse || (window.idealistic && window.idealistic.looks()))) {
        navigator.share({text: r.data.text, url: r.data.url}).catch(function () {});
        return;
      }
      places(button, r.data);
    }).catch(function () {
      button.disabled = false;
    });
  }

  // the link to copy by hand, in the device's own alert where it has one
  function copyBy(url) {
    if (window.idealistic && window.idealistic.alert) {
      window.idealistic.alert({title: 'Copy the link:', value: url});
    } else {
      prompt('Copy the link:', url);
    }
  }

  function places(button, d) {
    const open = button.parentNode.querySelector('.share-menu');

    if (open) {
      open.remove();
      return;
    }
    const menu = make('div', 'share-menu');
    menu.setAttribute('role', 'group');
    menu.setAttribute('aria-label', 'Share on');
    PLACES.forEach(function (p) {
      const a = make('a', null, p[0]);
      a.href = p[1](d);
      a.target = '_blank';
      a.rel = 'noopener';
      menu.appendChild(a);
    });
    const copy = make('button', null, 'Copy link');
    copy.type = 'button';
    copy.addEventListener('click', function () {
      const done = function () { copy.textContent = 'Copied'; };
      if (navigator.clipboard) {
        navigator.clipboard.writeText(d.url).then(done).catch(function () { copyBy(d.url); });
      } else {
        copyBy(d.url);
      }
    });
    menu.appendChild(copy);
    button.parentNode.insertBefore(menu, button.nextSibling);
  }

  // ---------- an invite: a shared link brought them (?invite=), kept until they're signed in, then used once ----------
  function pendingInvite() {
    const m = /[?&]invite=([^&#]+)/.exec(location.search);
    try {
      if (m) {
        sessionStorage.setItem('doremi-invite', decodeURIComponent(m[1]));
        history.replaceState(null, '', location.pathname + location.hash);
      }
      return sessionStorage.getItem('doremi-invite');
    } catch (error) {
      return m ? decodeURIComponent(m[1]) : null;
    }
  }

  var inviting = false; // var: hints may come before this line has run

  function useInvite() {
    const invite = pendingInvite();

    if (!invite || !session) {
      return;
    }
    inviting = true;
    try {
      sessionStorage.removeItem('doremi-invite');
    } catch (error) {
      // kept for this page only
    }
    const note = byId('invite-note');
    if (note) {
      note.remove();
    }
    post('/web/invite', {inbox: session.inbox, token: session.token, invite: invite}).catch(function () {}).then(function () {
      inviting = false;
    });
  }

  // ---------- a link with ?add= brought them: Contacts opens with that name waiting in its box, for them to send.
  // never sent by itself ----------
  const addParam = /[?&]add=([a-z0-9-]{1,63})(?:[&#]|$)/.exec(location.search);
  try {
    if (addParam) {
      sessionStorage.setItem('doremi-add', addParam[1]);
    }
  } catch (error) {
    // kept for this page only
  }

  function useAdd() {
    let name = addParam ? addParam[1] : null;
    try {
      name = sessionStorage.getItem('doremi-add') || name;
      sessionStorage.removeItem('doremi-add');
    } catch (error) {
      // kept for this page only
    }
    if (!name || !session) {
      return;
    }
    addPrefill = name;
    if (area !== 'contacts') {
      openArea('contacts');
    }
  }

  // ---------- shared to the installed app from another one (the manifest's share_target sends ?title=&text=&url=):
  // it waits in the box the same way, once they're signed in. never sent by itself ----------
  let sharedNow = null;

  function keepShared(q) {
    let words = '';

    ['title', 'text', 'url'].forEach(function (k) {
      const part = (q.get(k) || '').trim();

      if (part && words.indexOf(part) < 0) {
        words = words ? words + ' ' + part : part;
      }
    });
    if (!words) {
      return false;
    }
    sharedNow = words.slice(0, 4096);
    try {
      sessionStorage.setItem('doremi-shared', sharedNow);
    } catch (error) {
      // kept for this page only
    }
    return true;
  }

  const arrivedAt = location.href;

  // they came for something: a channel from sheer.wtf, a shared link, someone's profile, an invite, or something shared
  // to the app. no tutorial in the way (the backend ends it quietly once they're signed in), kept through signing in
  const cameFor = /[?&](to|shared|add|invite|title|text|url)=/.test(location.search) || /\/sheer\.wtf\//.test(document.referrer);
  try {
    if (cameFor) {
      sessionStorage.setItem('doremi-came-for', '1');
    }
  } catch (error) {
    // kept for this page only
  }
  if (/[?&]shared=1/.test(location.search)) {
    history.replaceState(null, '', location.pathname + location.search.replace(/[?&]shared=1/, '').replace(/^&/, '?') + location.hash);
  }
  function cameForSomething() {
    try {
      return cameFor || sessionStorage.getItem('doremi-came-for') === '1';
    } catch (error) {
      return cameFor;
    }
  }
  let tourEnding = false;

  // back from sheer.wtf (?to=/music/jazz): the channel's name already written, so what you write goes there
  // signed in, you're taken there as the page opens (where you docked counts as found, even without red)
  const toParam = /[?&]to=(%2F[^&#]{1,160}|\/[^&#]{1,160})/.exec(location.search);
  let arriveTo = '';
  if (toParam) {
    const to = decodeURIComponent(toParam[1]).toLowerCase();
    if (session && /^(\/[a-z0-9][a-z0-9_-]{0,40}){1,8}$/.test(to)) {
      arriveTo = to;
    } else if (/^(\/[a-z0-9][a-z0-9_-]{0,40}){1,8}$/.test(to)) {
      sharedNow = to + ' ';
      try {
        sessionStorage.setItem('doremi-shared', sharedNow);
      } catch (error) {
        // kept for this page only
      }
    }
    history.replaceState(null, '', location.pathname + location.search.replace(/[?&]to=[^&#]*/, '').replace(/^&/, '?') + location.hash);
  }

  if (keepShared(new URLSearchParams(location.search))) {
    // what was shared isn't kept in the address
    const left = new URLSearchParams(location.search);
    ['title', 'text', 'url'].forEach(function (k) {
      left.delete(k);
    });
    history.replaceState(null, '', location.pathname + (left.toString() ? '?' + left : '') + location.hash);
  }
  // the app already open: the browser brings it to the front (launch_handler) and hands over what was shared here
  if ('launchQueue' in window) {
    window.launchQueue.setConsumer(function (launch) {
      if (launch.targetURL && launch.targetURL !== arrivedAt && keepShared(new URL(launch.targetURL).searchParams)) {
        useShared();
      }
    });
  }

  function useShared() {
    let words = sharedNow;
    try {
      words = sessionStorage.getItem('doremi-shared') || words;
    } catch (error) {
      // kept for this page only
    }
    if (!words || !session || field.value) {
      return;
    }
    sharedNow = null;
    try {
      sessionStorage.removeItem('doremi-shared');
    } catch (error) {
      // kept for this page only
    }
    field.value = words;
    suggest();
    buttons();
  }

  function inviteNote() {
    const invite = pendingInvite();
    const intro = byId('intro');

    if (!invite || !intro || byId('invite-note')) {
      return;
    }
    const note = make('p', 'invite-note', 'You\'re invited to ' + chName(invite.split('~')[0]) + '. Sign in, or start without an email, and you\'re in.');
    note.id = 'invite-note';
    intro.insertBefore(note, intro.firstChild);
  }

  function roomSay(text) {
    roomStatus.textContent = text;
  }

  // send what's waiting, up to 20 together. what doesn't fit in the limit comes back and goes in the next one
  function flush(answer) {
    if (sending || !queue.length || !session) {
      return;
    }
    sending = true;
    answering(true);
    const batch = queue.slice(0, BATCH);
    // their photos go up first (each its own request, the bytes as they are), then the messages in one batch
    Promise.all(batch.map(prepare)).then(function () {
      // a message left with nothing (its only photos refused): it goes, and so does its waiting copy
      const empty = batch.filter(function (q) { return !q.text && !(q.ids && q.ids.length) && !q.voiceId; });
      empty.forEach(function (q) {
        queue.splice(queue.indexOf(q), 1);
        batch.splice(batch.indexOf(q), 1);

        if (q.el) {
          q.el.remove();
        }
      });
      if (!batch.length) {
        return {status: 200, data: {sent: 0}};
      }
      return post('/web/say', {
        inbox: session.inbox, token: session.token, after: last,
        texts: batch.map(function (q) {
          if (q.voiceId) {
            return q.replyTo ? {text: '', voice: q.voiceId, replyTo: q.replyTo} : {text: '', voice: q.voiceId};
          }
          if (!(q.ids && q.ids.length) && !q.replyTo && !q.control) {
            return q.text;
          }
          const o = {text: q.text};

          if (q.control) {
            o.control = true;
          }

          if (q.ids && q.ids.length) {
            o.images = q.ids;
          }
          if (q.replyTo) {
            o.replyTo = q.replyTo;
          }
          return o;
        }),
        captcha: answer || undefined
      });
    }).then(function (r) {
      sending = false;
      answering(false);

      if (r.status === 401) {
        signedOut('You were signed out. Sign in again to carry on.');
        return;
      }
      const sent = r.data.sent || 0;
      queue.splice(0, sent);
      show(r.data.said);
      useHints(r.data.hints);
      // and once more in a moment: what a message moved (its discovery's squares) can come just after its answer
      if (sent) {
        refreshHints();
      }

      if (r.status === 429 && r.data.captcha) {
        roomSay('One quick check, then your messages go.');
        captcha(r.data.captcha).then(function (a) {
          roomSay('');
          flush(a);
        });
        return;
      }
      if (r.status === 429) {
        const wait = r.data.wait || 2;
        roomSay('A little fast: the rest go in ' + minutes(wait) + '.');
        setTimeout(function () {
          roomSay('');
          flush('');
        }, wait * 1000);
        return;
      }
      if (r.status !== 200) {
        throw new Error('say');
      }
      roomSay('');
      flush('');
    }).catch(function (error) {
      sending = false;
      answering(false);

      if (error && error.out) {
        signedOut('You were signed out. Sign in again to carry on.');
        return;
      }
      if (error && error.wait) {
        roomSay((error.voice ? 'That\'s a lot of voice messages' : 'That\'s a lot of photos') + ': the rest go in ' + minutes(error.wait) + '.');
        setTimeout(function () { flush(''); }, error.wait * 1000);
        return;
      }
      roomSay('Not sent yet: trying again…');
      setTimeout(function () { flush(''); }, 3000);
    });
  }

  // a message's photos, uploaded once (a retry doesn't upload them again)
  function prepare(q) {
    if (q.voice && !q.voiceId) {
      return voiceUp(q.voice).then(function (id) {
        q.voiceId = id;
        q.voice = null;
        if (!id && q.el) {
          q.el.remove();
        }
      });
    }
    if (!q.files || q.ids) {
      return Promise.resolve();
    }
    return Promise.all(q.files.map(upload)).then(function (ids) {
      q.ids = ids.filter(Boolean);
    });
  }

  function upload(file) {
    return fetch(api + '/web/image?inbox=' + encodeURIComponent(session.inbox), {
      method: 'POST',
      headers: {'content-type': file.type || 'image/jpeg', 'x-doremi-token': session.token},
      body: file
    }).then(function (res) {
      if (res.status === 401) {
        throw Object.assign(new Error('out'), {out: true});
      }
      if (res.status === 429) {
        return res.json().catch(function () { return {}; }).then(function (d) {
          throw Object.assign(new Error('wait'), {wait: d.wait || 60});
        });
      }
      if (res.status === 413) {
        roomSay('A photo was too big to send.');
        return null;
      }
      if (res.status === 415) {
        roomSay('Only photos can be sent: JPEG, PNG or WebP.');
        return null;
      }
      if (!res.ok) {
        throw new Error('upload');
      }
      return res.json().then(function (d) { return d.id || null; });
    });
  }

  // a voice message, uploaded once: heard on our side first (its words are checked, never shown). null: it can't go
  function voiceUp(blob) {
    return fetch(api + '/web/voice?inbox=' + encodeURIComponent(session.inbox), {
      method: 'POST',
      headers: {'content-type': blob.type || 'audio/webm', 'x-doremi-token': session.token},
      body: blob
    }).then(function (res) {
      if (res.status === 401) {
        throw Object.assign(new Error('out'), {out: true});
      }
      if (res.status === 429) {
        return res.json().catch(function () { return {}; }).then(function (d) {
          throw Object.assign(new Error('wait'), {wait: d.wait || 60, voice: true});
        });
      }
      if (!res.ok && res.status < 500) {
        return res.json().catch(function () { return {}; }).then(function (d) {
          // email perks: no email after all, so the email's asked for right there
          if (d.error === 'email') {
            lockNote(write, LOCK_VOICE, true);
          }
          roomSay(d.error === 'email' ? 'Voice messages need an account with an email. Add yours to send them.'
            : d.error === 'empty' ? 'Nothing heard in that voice message, so it wasn\'t sent.'
              : d.error === 'size' || d.error === 'long' ? 'That voice message was too long to send.'
                : 'That voice message couldn\'t be sent.');
          return null;
        });
      }
      if (!res.ok) {
        throw new Error('voice');
      }
      return res.json().then(function (d) { return d.id || null; });
    });
  }

  // ---------- where your message goes: shown above the box, a tap changes it ----------
  // a reply goes to its message's channel; otherwise the channel you talk in now, or, outside one, a new place its
  // meaning picks. a tap opens your channels and the nearby ones, or a path typed (/music/jazz): the message goes with
  // it in front. the helper (the AI button) and writing to one person go where they say
  let replyTo = null; // {n, channel}
  let pathTo = null; // a channel picked, or a path typed
  let dmTo = null; // {target, label}: only to them
  let aiOn = false; // to the AI helper
  let voiceButton = null; // the voice message button, once it's there (it hides for the helper and one person)
  const toLine = make('div', 'send-to');
  toLine.id = 'chat-to';
  toLine.setAttribute('aria-live', 'polite');
  const where = make('div', 'where');
  where.id = 'chat-where';
  where.hidden = true;
  const aiButton = byId('chat-ai');
  const placeholder = field.placeholder;

  function currentChannel() {
    const c = ((hints && hints.channels) || []).filter(function (x) { return x.current; })[0];
    return c ? c.name : '';
  }

  function mode(kind, value) {
    replyTo = kind === 'reply' ? value : null;
    pathTo = kind === 'path' ? value : null;
    dmTo = kind === 'dm' ? value : null;
    aiOn = kind === 'ai';
    if (aiButton) {
      aiButton.setAttribute('aria-pressed', String(aiOn));
      aiButton.classList.toggle('on', aiOn);
    }
    field.placeholder = aiOn ? 'Ask the AI helper…' : dmTo ? 'Only to ' + dmTo.label + '…' : placeholder;
    drawTo();
    if (voiceButton) {
      buttons();
    }
  }

  function drawTo() {
    toLine.textContent = '';
    const off = function (label) {
      const x = make('button', 'send-to-off', '×');
      x.type = 'button';
      x.setAttribute('aria-label', label);
      x.addEventListener('click', function () { mode(''); field.focus({preventScroll: true}); });
      return x;
    };
    toLine.className = 'send-to' + (aiOn ? ' ai' : dmTo ? ' one' : replyTo ? ' reply' : '');
    if (aiOn) {
      toLine.appendChild(make('span', null, 'To the AI helper · only you see its answers'));
      toLine.appendChild(off('Not to the AI helper'));
      return;
    }
    if (dmTo) {
      toLine.appendChild(make('span', null, 'Only to ' + dmTo.label));
      toLine.appendChild(off('Not only to them'));
      return;
    }
    if (replyTo) {
      toLine.appendChild(make('span', null, '↩ Replying in ' + chName(replyTo.channel)));
      toLine.appendChild(off('Don\'t reply'));
      return;
    }
    const now = pathTo || currentChannel();
    const fresh = pathTo && !known(pathTo);
    const pick = make('button', 'send-to-pick', '→ ' + (now ? (fresh ? 'new channel ' : '') + chName(now) + (fresh ? ' · your message starts it' : '') : 'a new place, picked by meaning'));
    pick.type = 'button';
    pick.setAttribute('aria-expanded', String(!where.hidden));
    pick.setAttribute('aria-controls', 'chat-where');
    pick.title = 'Where it goes: tap to change';
    pick.addEventListener('click', function () { wherePick(where.hidden); });
    toLine.appendChild(pick);
    if (pathTo) {
      toLine.appendChild(off('Back to where you talk now'));
    } else {
      // short on a small screen, so where it goes still shows beside it
      const start = make('button', 'send-to-new', window.innerWidth < 480 ? '＋ New' : '＋ New channel');
      start.type = 'button';
      start.setAttribute('aria-label', 'New channel');
      start.title = 'Start a channel of your own, like /music/jazz';
      start.addEventListener('click', function () { startNew = true; wherePick(true); });
      toLine.appendChild(start);
    }
  }

  // a channel you're in, or one that reached you: joining it, not starting it
  function known(name) {
    return ((hints && hints.channels) || []).concat(ctl ? ctl.channels : []).some(function (c) { return c.name === name; });
  }
  let startNew = false;

  // the picker: your channels, the ones that reached you, and a path of your own
  function wherePick(open) {
    where.hidden = !open;
    drawTo();
    if (!open) {
      return;
    }
    drawWhere();
    if (!ctl) {
      fetchCtl();
    }
  }

  function drawWhere() {
    if (where.hidden) {
      return;
    }
    where.textContent = '';
    const head = make('div', 'ctl-head');
    head.appendChild(make('span', 'label', 'Where it goes'));
    const done = make('button', 'btn s plain', 'Done');
    done.type = 'button';
    done.addEventListener('click', function () { wherePick(false); });
    head.appendChild(done);
    where.appendChild(head);
    const now = currentChannel();
    const rows = [];
    const go = function (name) {
      mode(name && name !== now ? 'path' : '', name && name !== now ? name : null);
      wherePick(false);
      field.focus({preventScroll: true});
    };
    const option = function (name, sub, on) {
      const b = make('button', 'where-row' + (on ? ' on' : ''));
      b.type = 'button';
      b.setAttribute('aria-pressed', String(on));
      b.appendChild(make('b', null, name ? chName(name) : 'A new place, picked by meaning'));
      b.appendChild(make('span', 'muted small', sub));
      b.addEventListener('click', function () { go(name); });
      rows.push(b);
    };
    const chosen = pathTo || now;
    const seen = {};
    ((hints && hints.channels) || []).forEach(function (c) {
      seen[c.name] = true;
      option(c.name, c.current ? 'where you talk now' : 'yours' + (c.seat ? ', you\'re ' + c.seat : ''), c.name === chosen);
    });
    (ctl ? ctl.channels : []).forEach(function (c) {
      if (!seen[c.name]) {
        seen[c.name] = true;
        option(c.name, c.member ? 'yours' : 'nearby, it reached you', c.name === chosen);
      }
    });
    if (pathTo && !seen[pathTo]) {
      option(pathTo, 'typed', true);
    }
    if (!now) {
      option('', 'what it\'s about finds people who love it', !chosen);
    }
    const list = make('div', 'where-list');
    rows.forEach(function (r) { list.appendChild(r); });
    // a channel of their own: a path like a folder's, /music/jazz. a new one if nobody's there yet, joined if there is
    const own = make('form', 'where-own');
    own.setAttribute('data-no-veil', '');
    own.appendChild(make('b', 'where-own-head', 'Start a channel'));
    own.appendChild(make('span', 'muted small where-own-how', 'Name it like a folder, the topic first and then narrower: music/jazz. Your next message starts it, and people who write about it find it.'));
    const row = make('div', 'where-own-row');
    row.appendChild(make('span', 'where-own-slash', '/'));
    const typed = document.createElement('input');
    typed.className = 'field';
    typed.type = 'text';
    typed.placeholder = 'music/jazz';
    typed.setAttribute('aria-label', 'The new channel, like music/jazz');
    typed.maxLength = 120;
    typed.autocomplete = 'off';
    typed.setAttribute('autocapitalize', 'none');
    typed.setAttribute('spellcheck', 'false');
    const ok = make('button', 'btn s', 'Start');
    ok.type = 'submit';
    ok.disabled = true;
    row.appendChild(typed);
    row.appendChild(ok);
    own.appendChild(row);
    const said = make('span', 'small where-own-said', '');
    own.appendChild(said);
    // inside one you know: its name as a start, to go narrower
    const tops = {};
    ((hints && hints.channels) || []).concat(ctl ? ctl.channels : []).forEach(function (c) {
      if (/^\//.test(c.name)) {
        tops[c.name] = true;
      }
    });
    const inside = Object.keys(tops).slice(0, 4);
    if (inside.length) {
      const chips = make('div', 'where-own-in');
      chips.appendChild(make('span', 'muted small', 'Inside: '));
      inside.forEach(function (name) {
        const c = make('button', 'where-own-chip', name + '/…');
        c.type = 'button';
        c.addEventListener('click', function () { typed.value = name.slice(1) + '/'; typed.focus(); shown(); });
        chips.appendChild(c);
      });
      own.appendChild(chips);
    }
    const shown = function () {
      const p = pathOf(typed.value);
      ok.disabled = !p;
      if (!p) {
        ok.textContent = 'Start';
        said.textContent = typed.value.trim() ? 'Letters, numbers and dashes, with a / between: music/jazz' : '';
        return;
      }
      const parent = p.split('/').slice(0, -1).join('/');
      if (known(p)) {
        ok.textContent = 'Go';
        said.textContent = p + ' is there already: your message joins it.';
      } else {
        ok.textContent = 'Start';
        said.textContent = 'New: ' + p + (parent ? ', inside ' + parent : ', a topic of its own') + '.';
      }
    };
    typed.addEventListener('input', shown);
    own.addEventListener('submit', function (event) {
      event.preventDefault();
      const p = pathOf(typed.value);
      if (p) {
        go(p);
      } else {
        typed.focus();
      }
    });
    where.appendChild(own);
    where.appendChild(make('b', 'where-own-head where-or', 'Or one you know'));
    where.appendChild(list);
    if (startNew) {
      startNew = false;
      typed.focus({preventScroll: true});
    }
  }

  // what's typed as a path: lowercase words, a slash between them (music jazz, /Music/Jazz, music/jazz sax...)
  function pathOf(t) {
    const parts = String(t).toLowerCase().split('/').map(function (w) {
      return w.trim().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '').replace(/^-+|-+$/g, '');
    }).filter(Boolean);
    return parts.length && parts.length <= 6 ? '/' + parts.join('/') : '';
  }

  function replying(m) {
    mode(m ? 'reply' : '', m ? {n: m.n, channel: m.channel} : null);
    if (m) {
      field.focus();
    }
  }

  // writing to one person: a contact (by username), or a seat in a channel you share
  function writeAlone(target, label) {
    mode('dm', {target: target, label: label});
    field.focus({preventScroll: true});
  }

  if (aiButton) {
    aiButton.addEventListener('click', function () {
      mode(aiOn ? '' : 'ai');
      field.focus({preventScroll: true});
    });
  }
  // above the box, and its picker above that
  (function () {
    const box = write.querySelector('.composer') || field;
    box.parentNode.insertBefore(where, box);
    box.parentNode.insertBefore(toLine, box);
  })();
  drawTo();

  write.addEventListener('submit', function (event) {
    event.preventDefault();

    if (listening) {
      listening.stop();
    }
    const text = field.value.trim();
    const files = attached.map(function (a) { return a.file; });

    if ((!text && !files.length) || !session) {
      return;
    }
    // where it goes, in front of it
    let out = text;
    if (text && aiOn) {
      out = 'Ibot ' + text;
    } else if (text && dmTo) {
      out = '@' + dmTo.target + ' ' + text;
    } else if (pathTo && !replyTo) {
      out = (/^\//.test(pathTo) ? pathTo : 'Ijoin ' + pathTo) + (text ? ' ' + text : '');
    }
    const urls = attached.map(function (a) { return a.url; });
    attached = [];
    showAttached();
    field.value = '';
    suggest();
    const row = pendingRow(out.slice(0, 4096), false);

    if (urls.length) {
      row.text.appendChild(pictures(urls));
    }
    toBottom();
    queue.push({text: out.slice(0, 4096), files: files.length ? files : null, el: row.tr, replyTo: replyTo ? replyTo.n : null});
    // a reply or a place picked: sent, it's where you talk now. the helper and one person stay until let go
    if (replyTo || pathTo) {
      mode('');
    }
    wherePick(false);
    choicesNow();
    buttons();
    flush('');
  });

  // ---------- photos: up to 3 with a message (the paperclip, pasting, or dropping them on the chat) ----------

  const attach = byId('chat-attach');
  const picker = byId('chat-files');
  const mic = byId('chat-mic');
  const send = byId('chat-send');
  const strip = byId('chat-attached');
  const MAX_PHOTOS = 3;
  let attached = []; // {file, url}

  function showAttached() {
    strip.textContent = '';
    attached.forEach(function (a, i) {
      const img = document.createElement('img');
      img.src = a.url;
      img.alt = 'Photo ' + (i + 1);
      const drop = make('button', 'chip', '✕');
      drop.type = 'button';
      drop.setAttribute('aria-label', 'Remove photo ' + (i + 1));
      drop.addEventListener('click', function () {
        URL.revokeObjectURL(a.url);
        attached.splice(attached.indexOf(a), 1);
        showAttached();
        buttons();
      });
      strip.appendChild(img);
      strip.appendChild(drop);
      strip.appendChild(document.createTextNode(' '));
    });
    strip.hidden = attached.length === 0;
    attach.hidden = attached.length >= MAX_PHOTOS;
  }

  // a photo's pixels: createImageBitmap where there is one, an image element everywhere else
  function decode(file) {
    if (window.createImageBitmap) {
      return createImageBitmap(file);
    }
    return new Promise(function (resolve, reject) {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = function () {
        URL.revokeObjectURL(url);
        resolve(img);
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new Error('photo'));
      };
      img.src = url;
    });
  }

  // smaller before it goes: at most 1600px on its longest side, a JPEG (a small one goes as it is)
  function shrink(file) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
      return Promise.resolve(null);
    }
    return decode(file).then(function (bmp) {
      const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));

      if (scale === 1 && file.size <= 1500000) {
        return file;
      }
      const c = document.createElement('canvas');
      c.width = Math.round(bmp.width * scale);
      c.height = Math.round(bmp.height * scale);
      const g = c.getContext('2d');
      g.fillStyle = '#fff';
      g.fillRect(0, 0, c.width, c.height);
      g.drawImage(bmp, 0, 0, c.width, c.height);
      return new Promise(function (resolve) {
        c.toBlob(function (b) { resolve(b); }, 'image/jpeg', 0.82);
      });
    }).catch(function () {
      return null;
    });
  }

  function addPhotos(list) {
    const files = Array.from(list || []).filter(function (f) { return /^image\//.test(f.type); });

    if (!files.length) {
      return;
    }
    const room = MAX_PHOTOS - attached.length;

    if (files.length > room) {
      roomSay('Up to 3 photos in a message.');
    }
    Promise.all(files.slice(0, Math.max(0, room)).map(shrink)).then(function (done) {
      done.forEach(function (f) {
        if (f && attached.length < MAX_PHOTOS) {
          attached.push({file: f, url: URL.createObjectURL(f)});
        } else if (!f) {
          roomSay('Only photos can be sent: JPEG, PNG or WebP.');
        }
      });
      showAttached();
      buttons();
      field.focus({preventScroll: true});
    });
  }

  attach.addEventListener('click', function () {
    picker.click();
  });

  picker.addEventListener('change', function () {
    addPhotos(picker.files);
    picker.value = '';
  });

  field.addEventListener('paste', function (event) {
    const data = event.clipboardData;
    const files = Array.from((data && data.files) || []);

    if (files.some(function (f) { return /^image\//.test(f.type); })) {
      event.preventDefault();
      addPhotos(files);
      return;
    }
  });

  view.addEventListener('dragover', function (event) {
    if (event.dataTransfer && Array.from(event.dataTransfer.types || []).indexOf('Files') !== -1) {
      event.preventDefault();
    }
  });

  view.addEventListener('drop', function (event) {
    if (event.dataTransfer && event.dataTransfer.files.length) {
      event.preventDefault();
      addPhotos(event.dataTransfer.files);
    }
  });

  // ---------- dictation: the browser turns speech into text in the field, to read over before sending ----------
  // the microphone shows while there's nothing to send, and goes as soon as there is (send takes its place)

  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  let listening = null;

  function buttons() {
    const nothing = !field.value.trim() && attached.length === 0;
    mic.hidden = !Speech || (!nothing && !listening);
    // the voice button takes send's place while there's nothing to send, so it stays put while it records
    const voiceHere = Boolean(voiceButton) && (Boolean(recording) || (canRecord && nothing && !listening && !aiOn && !dmTo && !(pathTo && !replyTo)));
    send.hidden = (Boolean(Speech) && (nothing || Boolean(listening))) || voiceHere;
    if (voiceButton) {
      voiceButton.hidden = !voiceHere;
    }
  }

  mic.addEventListener('click', function () {
    if (listening) {
      listening.stop();
      return;
    }
    const rec = new Speech();
    rec.lang = navigator.language || 'en-US';
    rec.interimResults = true;
    rec.continuous = true;
    const before = field.value.trim() ? field.value.trim() + ' ' : '';
    rec.onresult = function (event) {
      field.value = before + Array.from(event.results).map(function (r) { return r[0].transcript; }).join('').trim();
    };
    rec.onerror = function (event) {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        roomSay('The microphone is blocked here. Allow it in the browser\'s settings and try again.');
      } else if (event.error === 'no-speech') {
        roomSay('Nothing heard. Tap the microphone and speak.');
      }
    };
    rec.onend = function () {
      listening = null;
      mic.querySelector('use').setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', '#i-mic');
      mic.setAttribute('aria-label', 'Dictate');
      buttons();
      field.focus({preventScroll: true});
    };
    try {
      rec.start();
    } catch (error) {
      return;
    }
    listening = rec;
    roomSay('');
    mic.querySelector('use').setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', '#i-stop');
    mic.setAttribute('aria-label', 'Stop dictating');
    buttons();
  });

  // ---------- voice messages: hold the button to record and let go to send, or tap it to start and again to send.
  // slide away (or ✕, or Esc) to cancel. a minute at most. the browser makes the voice from space as it records
  // (voice.js): only that is ever sent ----------

  const canRecord = Boolean(window.doremiVoice && window.MediaRecorder && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  const composer = write.querySelector('.composer');
  let recording = null; // {rec, at, holding, armed, ended, timer}
  voiceButton = byId('chat-voice');
  const recBar = make('div', 'recording-bar');
  const recTime = make('span', 'rec-time', '0:00');
  const recHint = make('span', 'rec-hint', '');
  const recCancel = make('button', 'chip rec-cancel', '✕');
  recCancel.type = 'button';
  recCancel.setAttribute('aria-label', 'Cancel the voice message');
  recBar.appendChild(make('span', 'rec-dot'));
  recBar.appendChild(recTime);
  recBar.appendChild(recHint);
  recBar.appendChild(recCancel);
  recBar.hidden = true;
  recBar.setAttribute('role', 'status');
  composer.insertBefore(recBar, voiceButton);

  function voiceIcon(name, label) {
    voiceButton.querySelector('use').setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', '#i-' + name);
    voiceButton.setAttribute('aria-label', label);
    voiceButton.title = label;
  }

  function recShow(on) {
    composer.classList.toggle('recording', on);
    recBar.hidden = !on;
    voiceButton.setAttribute('aria-pressed', String(on));
    voiceIcon(on ? 'send' : 'voice', on ? 'Send the voice message' : 'Record a voice message');
    buttons();
  }

  function recTick() {
    if (!recording) {
      return;
    }
    const s = Math.min(window.doremiVoice.MAX_SECONDS, Math.floor((Date.now() - recording.at) / 1000));
    recTime.textContent = Math.floor(s / 60) + ':' + (s % 60 < 10 ? '0' : '') + (s % 60) + ' / 1:00';
    recHint.textContent = recording.armed ? 'Let go to cancel' : recording.holding ? 'Let go to send, slide away to cancel' : 'Tap send when you\'re done';
    recBar.classList.toggle('cancel', recording.armed);
    if (Date.now() - recording.at >= window.doremiVoice.MAX_SECONDS * 1000) {
      recEnd(true);
    }
  }

  function recStart(holding) {
    if (recording || !session) {
      return;
    }
    // accounts without an email can't send them: said before anything's recorded, with the email right there
    if (mailless || ticking) {
      lockNote(write, LOCK_VOICE, true);
      return;
    }
    if (listening) {
      listening.stop();
    }
    recording = {rec: null, at: Date.now(), holding: holding, armed: false, ended: false, timer: null};
    const mine = recording;
    roomSay('');
    navigator.mediaDevices.getUserMedia({audio: {echoCancellation: true, noiseSuppression: true}}).then(function (stream) {
      if (recording !== mine || mine.ended) {
        stream.getTracks().forEach(function (t) { t.stop(); });
        return;
      }
      mine.rec = window.doremiVoice.record(stream);
      mine.at = Date.now();
      mine.timer = setInterval(recTick, 250);
      recShow(true);
      recTick();
    }).catch(function () {
      if (recording === mine) {
        recording = null;
      }
      roomSay('The microphone is blocked here. Allow it in the browser\'s settings and try again.');
    });
  }

  // done: sent (go) or thrown away
  function recEnd(go) {
    const r = recording;
    if (!r || r.ended) {
      return;
    }
    r.ended = true;
    recording = null;
    clearInterval(r.timer);
    recShow(false);
    if (!r.rec) {
      return;
    }
    const long = Date.now() - r.at;
    r.rec.stop().then(function (blob) {
      if (!go) {
        return;
      }
      if (long < 700 || !blob.size) {
        roomSay('Too short to send. Hold the button while you speak.');
        return;
      }
      const row = pendingRow('', false);
      voiceMessage(row, {mine: true, voice: URL.createObjectURL(blob)});
      toBottom();
      queue.push({text: '', voice: blob, el: row.tr, replyTo: replyTo ? replyTo.n : null});
      if (replyTo) {
        mode('');
      }
      choicesNow();
      flush('');
    });
  }

  if (voiceButton) {
    voiceButton.addEventListener('contextmenu', function (event) { event.preventDefault(); });
    voiceButton.addEventListener('pointerdown', function (event) {
      if (event.button) {
        return;
      }
      event.preventDefault();
      try {
        voiceButton.setPointerCapture(event.pointerId);
      } catch (e) {}
      if (!recording) {
        recStart(true);
        if (recording) {
          recording.downX = event.clientX;
          recording.downY = event.clientY;
        }
      } else {
        recording.tapEnd = true;
      }
    });
    voiceButton.addEventListener('pointermove', function (event) {
      if (recording && recording.holding && recording.downX !== undefined) {
        const far = Math.abs(event.clientX - recording.downX) > 70 || Math.abs(event.clientY - recording.downY) > 70;
        if (far !== recording.armed) {
          recording.armed = far;
          recTick();
        }
      }
    });
    voiceButton.addEventListener('pointerup', function () {
      if (!recording) {
        return;
      }
      if (recording.tapEnd) {
        recEnd(true);
      } else if (recording.holding) {
        if (recording.armed) {
          recEnd(false);
        } else if (recording.rec && Date.now() - recording.at >= 400) {
          recEnd(true);
        } else {
          // a tap: it keeps recording until the next one
          recording.holding = false;
          recTick();
        }
      }
    });
    voiceButton.addEventListener('pointercancel', function () {
      if (recording && recording.holding) {
        recEnd(false);
      }
    });
    // the keyboard: enter or space starts it, and again sends it
    voiceButton.addEventListener('click', function (event) {
      if (event.detail !== 0) {
        return;
      }
      if (recording) {
        recEnd(true);
      } else {
        recStart(false);
      }
    });
    recCancel.addEventListener('click', function () { recEnd(false); });
    document.addEventListener('keydown', function (event) {
      if (recording && event.key === 'Escape') {
        recEnd(false);
      }
    });
  }

  field.addEventListener('input', buttons);
  buttons();

  // enter sends (or takes the suggestion picked with the arrows), shift + enter is a new line
  field.addEventListener('keydown', function (event) {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault();

      if (!takePicked()) {
        window.idealistic.submit(write);
      }
    }
  });


  // ---------- suggestions while typing: the commands, and your channels and contacts ----------
  // only while what's typed is one: a command (I glued to its word, or I alone), % or *, and what comes after a
  // command. a regular message gets none ("I love jazz" neither). the channels, contacts and requests come with the
  // backend's answers (hints)

  // the commands (and I alone): what follows each says what it does. joining is replying now: Ijoin isn't taught
  const COMMANDS = [
    ['connect', 'Ask someone to be your contact, and how close (friend, family, work…), or - to say no'],
    ['name', 'Where your rented names lead: Iname alice.needs.mom and a link'],
    ['profile', 'Your profile link, or on / off to show your interests on it'],
    ['mute', 'Who you muted or blocked, mute someone, or #a channel to stop its messages'],
    ['discover', 'Your discoveries: new, save, back or reset'],
    ['switch', 'Your accounts, or write as another one here'],
    ['bot', 'AI helper: ask it anything, only you see it'],
    ['help', 'Every command, or tour to practise them']
  ];
  // var: what's above the box (where it goes) asks before this line has run
  var hints = {channels: [], contacts: [], requests: [], discovery: false};
  let quiet = false; // escape: none until the next keystroke
  let shownList = []; // the suggestions showing now
  let picked = -1; // the one the arrows are on
  const tray = byId('chat-hints');

  // no email: under the name, the time the account has left, a second at a time (an email keeps it, on the account page)
  let ticking = null;

  function clock(ms) {
    const s = Math.max(0, Math.floor(ms / 1000));
    const two = function (n) { return (n < 10 ? '0' : '') + n; };
    return two(Math.floor(s / 3600)) + ':' + two(Math.floor(s / 60) % 60) + ':' + two(s % 60);
  }

  function countdown(until) {
    clearInterval(ticking);
    ticking = null;

    if (!until) {
      return;
    }
    const tick = function () {
      const rest = until - Date.now();

      if (rest <= 0) {
        clearInterval(ticking);
        signedOut('24 hours without an email: that account is deleted. Write your email, or start again without one.');
        return;
      }
      who.textContent = 'No email: deleted in ' + clock(rest);
    };
    tick();
    ticking = setInterval(tick, 1000);
  }

  function useHints(h) {
    if (h && typeof h === 'object') {
      countdown(h.expires || 0);
      mailUse(h);

      if (!h.expires && session && !ticking) {
        who.textContent = session.email ? 'signed in as ' + session.email : 'signed in';
      }
      hints = {
        channels: h.channels || [], contacts: h.contacts || [],
        requests: h.requests || [], discovery: Boolean(h.discovery)
      };
      suggest();
      requestsNow();
      log.querySelectorAll('.who-in').forEach(whereNow);
      drawBar();
      drawTo();
      drawWhere();
      // an invite on its way in ends the tutorial (the backend), so its card doesn't show meanwhile
      if (h.tour && cameForSomething() && !tourEnding) {
        tourEnding = true;
        post('/web/tourend', {inbox: session.inbox, token: session.token}).catch(function () {});
      }
      useTour(inviting || pendingInvite() || tourEnding ? null : h.tour);
      useDrift(h.drift);
    }
  }

  // ---------- email perks: what an email opens, shown to an account without one where each control is, locked. a tap
  // says what it does in a line and takes the email right there (its code, or the link in it, as the account page
  // does). nothing changes until the email is confirmed ----------
  var mailless = false; // no email yet (the hints carry how long the account has left)
  // one line each, for the settings' list
  const MAIL_LINES = [
    'Keep your account past today',
    'Contacts: connect with people, and see when they\'re here',
    'Voice messages',
    'New channels reach everyone into them, not only the closest 3',
    'More than 5 saved discoveries and 30 messages an hour',
    'Links to people who aren\'t your contacts, after a few days',
    'Your dot: green when you\'re here, blue in sheer.wtf, not grey',
    'Up to 7 accounts on one email, each with its own plan',
    'Names on our domains, like alice.needs.mom',
    'Sign in with it on any browser'
  ];
  const LOCK_VOICE = 'Voice messages: hold to record, let go to send.';
  const LOCK_CONTACTS = 'Contacts: connect with people, write to them alone, and see when they\'re here.';

  function mailUse(h) {
    const now = Boolean(session) && Object.prototype.hasOwnProperty.call(h, 'expires');
    if (now !== mailless) {
      mailless = now;
      mailLocks();
    }
  }

  function lockIcon() {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'i lock-i');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', '#i-lock');
    svg.appendChild(use);
    return svg;
  }

  // a button that shows what it would do, locked: a tap says so, under where it is
  function lockedButton(words, line, near) {
    const b = make('button', 'btn s soft locked', words);
    b.type = 'button';
    b.insertBefore(lockIcon(), b.firstChild);
    b.setAttribute('aria-label', words + ': needs an email');
    b.addEventListener('click', function () { lockNote(near ? near(b) : b.closest('.ctl-row') || b, line); });
    return b;
  }

  // the voice button (and whatever else shows locked) as the account is now
  function mailLocks() {
    if (voiceButton) {
      voiceButton.classList.toggle('locked', mailless);
      const badge = voiceButton.querySelector('.lock-badge');
      if (mailless && !badge) {
        const i = lockIcon();
        i.setAttribute('class', 'i lock-i lock-badge');
        voiceButton.appendChild(i);
      } else if (!mailless && badge) {
        voiceButton.removeChild(badge);
      }
      if (!recording) {
        voiceButton.title = mailless ? 'Voice messages: with an email' : 'Record a voice message';
      }
    }
    if (!mailless) {
      lockClose();
    }
    if (area) {
      drawArea();
    }
    drawPerson();
  }

  let lockBox = null;

  function lockClose() {
    if (lockBox && lockBox.parentNode) {
      lockBox.parentNode.removeChild(lockBox);
    }
    lockBox = null;
  }

  // the line, and the email: after the place it's about (before it, for the message box)
  function lockNote(anchor, line, before) {
    lockClose();
    const box = make('div', 'tour-card lock-note');
    const top = make('div', 'lock-top');
    const p = make('p', 'lock-line');
    p.appendChild(lockIcon());
    p.appendChild(document.createTextNode(' ' + line + ' An email unlocks it, and keeps your account.'));
    top.appendChild(p);
    const x = make('button', 'send-to-off', '×');
    x.type = 'button';
    x.setAttribute('aria-label', 'Close');
    x.addEventListener('click', lockClose);
    top.appendChild(x);
    box.appendChild(top);
    box.appendChild(mailForm());
    anchor.parentNode.insertBefore(box, before ? anchor : anchor.nextSibling);
    lockBox = box;
    if (box.scrollIntoView) {
      box.scrollIntoView({block: 'nearest'});
    }
  }

  // the email, then its code (or the link in it, clicked): the account page's way, here. one form, moved where it's
  // needed, so a list drawn again doesn't lose where it was
  let mailWrap = null;

  function mailForm() {
    if (mailWrap && mailWrap.getAttribute('data-for') === (session ? session.inbox : '')) {
      return mailWrap;
    }
    mailWrap = mailMake();
    mailWrap.setAttribute('data-for', session ? session.inbox : '');
    return mailWrap;
  }

  function mailMake() {
    const wrap = make('div', 'lock-mail');
    const form = make('form', 'lock-keep');
    form.setAttribute('data-no-veil', '');
    form.noValidate = true;
    const email = document.createElement('input');
    email.className = 'field';
    email.type = 'email';
    email.autocomplete = 'email';
    email.inputMode = 'email';
    email.maxLength = 254;
    email.placeholder = 'you@example.com';
    email.setAttribute('aria-label', 'Your email');
    const code = document.createElement('input');
    code.className = 'field';
    code.autocomplete = 'one-time-code';
    code.maxLength = 600;
    code.placeholder = 'The link or code from your email';
    code.setAttribute('aria-label', 'Code');
    code.hidden = true;
    const go = make('button', 'btn s', 'Add');
    go.type = 'submit';
    const said = make('p', 'muted small lock-said');
    said.setAttribute('role', 'status');
    form.appendChild(email);
    form.appendChild(code);
    form.appendChild(go);
    wrap.appendChild(form);
    wrap.appendChild(said);
    let typed = '';
    form.addEventListener('submit', function (event) {
      event.preventDefault();
      if (!session) {
        return;
      }
      if (code.hidden) {
        typed = email.value.trim();
        if (!typed) {
          email.focus();
          return;
        }
        go.disabled = true;
        post('/web/email', {inbox: session.inbox, token: session.token, email: typed}).then(function (r) {
          go.disabled = false;
          if (r.status === 401) {
            signedOut('You were signed out. Sign in again to carry on.');
          } else if (r.status !== 200) {
            said.textContent = 'That doesn\'t look like an email. Try again.';
          } else if (r.data.result === 'has') {
            mailDone('');
          } else {
            email.hidden = true;
            code.hidden = false;
            code.focus();
            go.textContent = 'Confirm';
            said.textContent = 'I emailed ' + typed + '. Paste its code or link here, or click the link in it.';
          }
        }).catch(function () {
          go.disabled = false;
          said.textContent = 'That didn\'t work. Check your connection and try again.';
        });
        return;
      }
      const c = codeOf(code.value);
      if (c.length !== 6) {
        code.focus();
        return;
      }
      go.disabled = true;
      post('/web/email', {inbox: session.inbox, token: session.token, code: c}).then(function (r) {
        go.disabled = false;
        if (r.data.result === 'done') {
          said.textContent = 'Done: ' + typed + ' keeps this account now.';
          mailDone(typed);
        } else {
          said.textContent = 'That code doesn\'t match, or it ran out. Check the latest email.';
        }
      }).catch(function () {
        go.disabled = false;
        said.textContent = 'That didn\'t work. Check your connection and try again.';
      });
    });
    return wrap;
  }

  // confirmed: everything opens (the hints say so too), the account page follows
  function mailDone(email) {
    if (session && email && session.email !== email) {
      session.email = email;
      session.expires = 0;
      keep(session);
    }
    mailless = false;
    countdown(0);
    who.textContent = session && session.email ? 'signed in as ' + session.email : 'signed in';
    drawMyDot();
    setTimeout(mailLocks, 2500);
    refreshHints();
    fetchCtl();
  }

  // the settings' list: what an email opens, one line each, and the email right under it
  function drawMailLines(into) {
    const g = group(into, 'With an email you can…', MAIL_LINES.map(function (line) {
      const row = make('div', 'ctl-row lock-row');
      const what = make('div', 'ctl-what');
      what.appendChild(lockIcon());
      what.appendChild(document.createTextNode(' ' + line));
      row.appendChild(what);
      return row;
    }));
    g.appendChild(mailForm());
  }
  // ---------- end email perks ----------

  // ---------- their discovery as a whole, above the chat: a wave of boxes, one a topic, each as tall as its %, the
  // strongest in the middle and the rest falling away on either side (the next strongest to its right, then left,
  // right...), so a discovery led by two topics leans and one led by one stands tall. its head says how it leans and
  // how peaked it is, in words, and where it's heading today. each box keeps its place and grows or shrinks as it
  // moves ----------
  const driftBox = byId('chat-drift');
  const WAVE_MAX = 7;

  // the strongest in the middle, the next to its right, the next to its left...
  function waveOrder(list) {
    const row = [];
    list.forEach(function (t, i) {
      if (i % 2) {
        row.push(t);
      } else {
        row.unshift(t);
      }
    });
    return row;
  }

  // its shape, from the topics' weights over their places in the row: skewness (which way it leans) and kurtosis
  // (how peaked, against the same row with every topic equal)
  function waveShape(row) {
    const n = row.length;
    const total = row.reduce(function (a, t) { return a + t[1]; }, 0);
    if (n < 3 || !total) {
      return null;
    }
    let mean = 0;
    row.forEach(function (t, i) { mean += i * t[1] / total; });
    let m2 = 0, m3 = 0, m4 = 0;
    row.forEach(function (t, i) {
      const d = i - mean;
      m2 += d * d * t[1] / total;
      m3 += d * d * d * t[1] / total;
      m4 += d * d * d * d * t[1] / total;
    });
    if (m2 <= 0) {
      return null;
    }
    const skew = m3 / Math.pow(m2, 1.5);
    const kurt = m4 / (m2 * m2) - 3;
    // the flattest it can be: every place the same
    const flat = -6 * (n * n + 1) / (5 * (n * n - 1));
    return {skew: skew, kurt: kurt, flat: flat, mean: mean};
  }

  function waveWords(row, shape) {
    if (!shape) {
      return '';
    }
    const words = [];
    // leaning: its weight sits to one side, the long tail on the other (negative skew leans right)
    if (Math.abs(shape.skew) >= 0.25) {
      const mid = Math.floor((row.length - 1) / 2);
      const side = shape.skew < 0 ? row.slice(mid + 1) : row.slice(0, mid);
      const top = side.slice().sort(function (x, y) { return y[1] - x[1]; })[0];
      const most = row.reduce(function (a, x) { return Math.max(a, x[1]); }, 0);
      // only a side that's really there: with few topics the tail can be a 2% one
      if (top && top[1] >= most / 2) {
        words.push('leans to ' + top[0]);
      }
    }
    // more peaked than a bell curve: one topic stands out; about as flat as every topic equal: spread out
    if (shape.kurt > 0.3) {
      words.push('peaked');
    } else if (shape.kurt < shape.flat + 0.45) {
      words.push('spread out');
    }
    return words.length ? words.join(' · ') : 'even';
  }

  function drawDrift(row, list, sinceWord) {
    const top = list.reduce(function (a, t) { return Math.max(a, t[1]); }, 0) || 1;
    const old = {};
    Array.prototype.slice.call(row.children).forEach(function (el) { old[el.getAttribute('data-topic')] = el; });
    const wave = waveOrder(list);
    // the ones gone, gone; the rest in their new places
    Object.keys(old).forEach(function (k) {
      if (!wave.some(function (t) { return t[0] === k; })) {
        old[k].remove();
      }
    });
    wave.forEach(function (t, k) {
      let col = old[t[0]];
      if (!col) {
        // its %, its box, its name under it
        col = make('div', 'wave-col');
        col.setAttribute('data-topic', t[0]);
        col.appendChild(make('span', 'wave-pct'));
        const box = make('span', 'wave-box');
        box.style.height = '0%';
        col.appendChild(box);
        col.appendChild(make('span', 'wave-name'));
      }
      row.appendChild(col);
      const pct = col.firstChild;
      const box = pct.nextSibling;
      // darker the stronger, the lightest the weakest
      const grey = Math.round(176 + (212 - 176) * (1 - t[1] / top));
      box.style.background = 'rgb(' + grey + ',' + grey + ',' + grey + ')';
      const moved = sinceWord ? t[3] : t[2];
      col.title = t[1] + '% ' + t[0] + (moved ? (moved > 0 ? ', up ' : ', down ') + Math.abs(moved) + (sinceWord ? ' ' + sinceWord : ' with your last message') : '');
      pct.textContent = '';
      pct.appendChild(make('b', null, t[1] + '%'));
      if (moved >= 1 || moved <= -1) {
        pct.appendChild(make('i', moved > 0 ? 'up' : 'down', (moved > 0 ? '\u2191' : '\u2193') + Math.abs(moved)));
      }
      col.lastChild.textContent = t[0];
      // its height eases to its % (the stylesheet's transition), from nothing the first time
      const h = Math.max(8, Math.round(100 * t[1] / top));
      void box.offsetHeight;
      box.style.height = h + '%';
      col.style.zIndex = String(10 - k);
    });
  }

  function heading(list) {
    let up = null, down = null;
    list.forEach(function (t) {
      if (t[3] >= 3 && (!up || t[3] > up[3])) { up = t; }
      if (t[3] <= -3 && (!down || t[3] < down[3])) { down = t; }
    });
    const parts = [];
    if (up) { parts.push('more ' + up[0]); }
    if (down) { parts.push('less ' + down[0]); }
    return parts.length ? ' · today: ' + parts.join(', ') : '';
  }

  function useDrift(list) {
    if (!driftBox) {
      return;
    }
    list = (list || []).slice(0, WAVE_MAX);
    // an odd count, so the strongest stands right in the middle and only the weights make it lean (the weakest goes)
    if (list.length > 2 && list.length % 2 === 0) {
      list = list.slice(0, -1);
    }
    driftBox.hidden = !list.length || !session;
    if (driftBox.hidden) {
      return;
    }
    let head = driftBox.querySelector('.drift-head');
    let row = driftBox.querySelector('.drift-row');
    if (!head) {
      head = driftBox.appendChild(make('div', 'drift-head'));
      row = driftBox.appendChild(make('div', 'drift-row wave'));
    }
    const shape = waveShape(waveOrder(list));
    const words = waveWords(waveOrder(list), shape);
    head.textContent = 'Your discovery' + (words ? ' · ' + words : '') + heading(list);
    head.title = shape ? 'Skewness ' + shape.skew.toFixed(2) + ', kurtosis ' + (shape.kurt + 3).toFixed(2) +
      ' (excess ' + shape.kurt.toFixed(2) + ', ' + shape.flat.toFixed(2) + ' if every topic were equal)' : '';
    drawDrift(row, list, '');
    if (!tucked) {
      driftBox.style.maxHeight = '';
    }
  }

  // ---------- reading back: the discovery slides away while the messages go up (older ones), and its room goes to
  // them; back down toward the newest, it comes back. what's being read stays where it is ----------
  let tucked = false;
  let swayed = 0; // how far they've scrolled one way since it last turned
  let lastTop = 0;
  let settling = 0; // the frames that keep the messages still while it moves

  // in the page's own pixels, as scrollTop counts them (a look's zoom doesn't change them)
  function driftRoom() {
    return driftBox.hidden ? 0 : driftBox.offsetHeight + (parseFloat(getComputedStyle(driftBox).marginBottom) || 0);
  }

  function tuck(on) {
    if (!driftBox || driftBox.hidden || tucked === on) {
      return;
    }
    tucked = on;
    // what it took before it moves (with less motion it moves at once)
    let was = driftRoom();
    const before = driftBox.scrollHeight;
    driftBox.style.maxHeight = (on ? before : 0) + 'px';
    void driftBox.offsetHeight;
    driftBox.classList.toggle('tucked', on);
    driftBox.style.maxHeight = on ? '0px' : before + 'px';
    driftBox.setAttribute('aria-hidden', String(on));
    // each frame, the log's scroll moves by what the discovery's room changed: the words on screen don't
    const until = Date.now() + 450;
    cancelAnimationFrame(settling);
    const frame = function () {
      const now = driftRoom();
      if (now !== was) {
        log.scrollTop += now - was;
        lastTop = log.scrollTop;
        was = now;
      }
      if (Date.now() < until) {
        settling = requestAnimationFrame(frame);
      } else {
        settling = 0;
        if (!tucked) {
          driftBox.style.maxHeight = '';
        }
      }
    };
    frame();
  }

  log.addEventListener('scroll', function () {
    const top = log.scrollTop;
    const delta = top - lastTop;
    lastTop = top;
    // its own moves (keeping things still) aren't theirs
    if (settling || !delta) {
      return;
    }
    swayed = (swayed < 0) === (delta < 0) ? swayed + delta : delta;
    const fromBottom = log.scrollHeight - log.clientHeight - top;
    if (fromBottom < 40) {
      tuck(false);
    } else if (swayed <= -48 && fromBottom > 150) {
      tuck(true);
    } else if (swayed >= 48) {
      tuck(false);
    }
  }, {passive: true});

  // ---------- the tutorial: the step they're on (the backend keeps it), as a card above the box ----------
  // each step asks for one command; once it's sent (whatever it answered), the next step comes with the hints
  const tourCard = byId('tour-card');
  const NOTES = ['do', 're', 'mi', 'fa', 'sol', 'la', 'si'];

  function useTour(t) {
    if (!tourCard) {
      return;
    }
    if (!t || !t.id) {
      tourCard.hidden = true;
      return;
    }
    const step = tourCard.querySelector('[data-step="' + t.id + '"]');

    if (!step) {
      tourCard.hidden = true;
      return;
    }
    // a new step comes in softly
    if (step.hidden) {
      appear(step);
    }
    tourCard.querySelectorAll('[data-step]').forEach(function (s) { s.hidden = s !== step; });
    const at = NOTES.indexOf(t.note);
    tourCard.querySelectorAll('[data-note]').forEach(function (n) {
      const i = NOTES.indexOf(n.getAttribute('data-note'));
      n.className = 'tour-note' + (i === at ? ' on' : i < at ? ' done' : '');
    });
    byId('tour-count').textContent = t.note + ' · ' + (t.at + 1) + ' of ' + t.of;
    // their real channel, never a made-up one; the picture of a notification shows what they last wrote there
    tourCard.querySelectorAll('[data-ch]').forEach(function (c) { c.textContent = t.channel ? chName(t.channel) : 'your channel'; });
    // (what they wrote, not a tapped control or a command)
    const mine = log.querySelectorAll('.msg.mine');
    let last = '';
    for (let i = mine.length - 1; i >= 0 && !last; i--) {
      const raw = (mine[i].getAttribute('data-said') || mine[i].textContent || '').trim();
      if (raw && !/^(i[a-z]+\b|[%*&\/]|\d+\s*%)/i.test(raw)) {
        const b = mine[i].querySelector('.bubble');
        last = (b ? b.textContent : raw).replace(/\s+/g, ' ').trim().slice(0, 80);
      }
    }
    tourCard.querySelectorAll('[data-said]').forEach(function (s) {
      s.hidden = !last;
      s.lastChild.textContent = last;
    });
    const was = tourCard.hidden;
    tourCard.hidden = false;

    if (was) {
      appear(tourCard);
      toBottom();
    }
  }

  if (tourCard) {
    // the card's buttons go where the step is: a list (Settings, Help), or the AI helper beside the box
    tourCard.addEventListener('click', function (event) {
      const go = event.target.closest('[data-open]');
      const ai = event.target.closest('[data-do="ai"]');

      if (go) {
        if (area !== go.getAttribute('data-open')) {
          openArea(go.getAttribute('data-open'));
        }
      } else if (ai) {
        if (area) {
          openArea('');
        }
        mode('ai');
        field.focus({preventScroll: true});
      }
    });
    byId('tour-off').addEventListener('click', function () {
      ctlSend('Ihelp tour off');
    });
    // notifications: the bell's (site.js), on or a test one, with the bell open to say how it went
    byId('tour-test').addEventListener('click', function (event) {
      event.stopPropagation();
      if (byId('bell-panel').hidden) {
        byId('bell').click();
      }
      if (window.idealistic.notifications) {
        window.idealistic.notifications();
      }
    });
  }

  // ---------- emoji, beside send: a tap puts one where the cursor is ----------
  const emojiButton = byId('chat-emoji');
  const emojiPanel = byId('chat-emojis');

  const emojiList = emojiPanel ? emojiPanel.querySelector('.emoji-list') : null;
  const emojiKinds = emojiPanel ? Array.prototype.slice.call(emojiPanel.querySelectorAll('.emoji-kind')) : [];
  const emojiTabs = emojiPanel ? Array.prototype.slice.call(emojiPanel.querySelectorAll('[data-jump]')) : [];

  // where each kind starts in the list, from the list's own top
  function kindTop(kind) {
    return kind.getBoundingClientRect().top - emojiList.getBoundingClientRect().top + emojiList.scrollTop;
  }

  // the kind being looked at: its tab lit
  function lightKind() {
    let at = 0;
    emojiKinds.forEach(function (kind, i) {
      if (kindTop(kind) <= emojiList.scrollTop + 8) {
        at = i;
      }
    });
    emojiTabs.forEach(function (tab, i) {
      tab.classList.toggle('on', i === at);
      tab.setAttribute('aria-pressed', String(i === at));
    });
  }

  function emojis(open) {
    emojiPanel.hidden = !open;
    emojiButton.setAttribute('aria-expanded', String(open));
    emojiButton.classList.toggle('on', open);

    if (open && emojiList && emojiKinds.length) {
      // room after the last kind, so even it can come to the top
      const last = emojiKinds[emojiKinds.length - 1];
      emojiList.style.paddingBottom = '0px';
      const rest = emojiList.scrollHeight - kindTop(last);
      emojiList.style.paddingBottom = Math.max(0, emojiList.clientHeight - rest) + 'px';
      lightKind();
    }
  }

  if (emojiButton && emojiPanel) {
    emojiButton.addEventListener('click', function () {
      emojis(emojiPanel.hidden);
    });

    if (emojiList) {
      emojiList.addEventListener('scroll', lightKind);
    }
    emojiPanel.addEventListener('click', function (event) {
      // a kind on top: its emoji come to the top of the list
      const jump = event.target.closest('[data-jump]');

      if (jump && emojiList) {
        const kind = byId(jump.getAttribute('data-jump'));
        emojiList.scrollTop = kind ? kindTop(kind) - 2 : 0;
        lightKind();
        return;
      }
      const b = event.target.closest('[data-emoji]');

      if (!b) {
        return;
      }
      const e = b.getAttribute('data-emoji');
      const from = field.selectionStart == null ? field.value.length : field.selectionStart;
      const to = field.selectionEnd == null ? from : field.selectionEnd;
      field.value = field.value.slice(0, from) + e + field.value.slice(to);
      field.selectionStart = field.selectionEnd = from + e.length;
      field.focus({preventScroll: true});
      buttons();
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && !emojiPanel.hidden) {
        emojis(false);
      }
    });
    // sent: the panel goes too
    write.addEventListener('submit', function () {
      emojis(false);
    });
  }

  // after a live message, its news (a new channel, a contact) in one quiet request, not one per message
  let hintsTimer = null;

  function refreshHints() {
    clearTimeout(hintsTimer);
    hintsTimer = setTimeout(function () {
      if (session) {
        post('/web/hints', {inbox: session.inbox, token: session.token}).then(function (r) {
          if (r.status === 200) {
            useHints(r.data.hints);
          }
          // a list open (or the card, or the bar), and nobody busy in it: it comes again too (a request, someone
          // joining), the bar at most every 20 seconds
          const showing = (area && !panel.contains(document.activeElement)) || personOpen || (!bar.hidden && Date.now() - ctlAt > 20000);
          if (showing && !ctlWait) {
            fetchCtl();
          }
        }).catch(function () {});
      }
    }, 1500);
  }

  function people(c) {
    const n = Number(c.people) || 0;
    return (c.seat ? 'you\'re ' + c.seat : 'a channel') + (n > 1 ? ' · ' + n + ' people' : n === 1 ? ' · just you' : '') +
      (c.current ? ' · here now' : '');
  }

  // a contact's username, without the @ it may come with
  const handleOf = function (c) {
    return String(c.handle).replace(/^@/, '');
  };
  // a request's seat, with its channel when it isn't the one you're in
  const requestSeat = function (q) {
    const here = hints.channels.some(function (c) { return c.current && c.name === q.channel; });
    return q.seat + (q.channel && !here ? ' ' + q.channel : '');
  };
  // Iconnect re accepts a request, like asking back
  const acceptHints = function () {
    return hints.requests.map(function (q) { return {text: 'Iconnect ' + requestSeat(q), about: 'asked to be your contact: accept', whole: true}; });
  };
  // outside a channel, * says whether strangers can ask to be your contact, and changes it
  const REQUESTS = [
    {text: '*', about: 'Who can ask you now'},
    {text: '*all', about: 'anyone'},
    {text: '*nobody', about: 'no one'}
  ];
  // how close is the plan's: % shows it, 0% pauses, any other percentage turns them back on
  const PERCENT = [
    {text: '%', about: 'How notifications are set, and your devices'},
    {text: '0%', about: 'Pause notifications'},
    {text: '100%', about: 'Turn them back on'}
  ];

  // what can follow a command: your channels, contacts or requests, each a whole line
  function argumentsOf(cmd) {
    const contacts = function (what) {
      return hints.contacts.map(function (c) { return {text: handleOf(c), about: what}; });
    };
    switch (cmd) {
      case 'connect':
        return hints.requests.map(function (q) { return {text: requestSeat(q), about: 'asked to be your contact: accept'}; })
          .concat(hints.contacts.map(function (c) { return {text: handleOf(c) + ' friend', about: 'a contact: say how close (friend, close friend, family, trusted, work)'}; }),
            hints.requests.map(function (q) { return {text: '-' + requestSeat(q), about: 'asked to be your contact: decline'}; }),
            hints.contacts.map(function (c) { return {text: '-' + handleOf(c), about: 'remove this contact'}; }));
      case 'mute':
        return hints.channels.map(function (c) { return {text: chName(c.name), about: 'stop this channel\'s messages, or bring them back'}; }).concat(contacts('mute or unmute, everywhere'), hints.contacts.map(function (c) {
          return {text: handleOf(c) + ' block', about: 'block or unblock'};
        }));
      case 'discover':
        return [{text: 'new', about: 'Start a fresh one'}, {text: 'save', about: 'Save this one as it is'},
          {text: 'back', about: 'Back to the save'}, {text: 'reset', about: 'Empty this one'}];
      case 'bot':
        return [{text: 'off', about: 'Others\' AI can\'t read your messages'}, {text: 'on', about: 'It can again'}];
      case 'profile':
        return [{text: 'on', about: 'Show your interests on it'}, {text: 'off', about: 'Hide them'}];
      case 'help':
        return [{text: 'tour', about: 'Practise every command, one at a time'}, {text: 'tour off', about: 'Skip the rest of the tutorial'}];
      default:
        return [];
    }
  }

  function commandOf(word) {
    const w = word.toLowerCase();

    for (const c of COMMANDS) {
      if (w === c[0]) {
        return c[0];
      }
    }
    return '';
  }

  function matches(list, typed, keepSame) {
    const t = typed.toLowerCase();
    return list.filter(function (h) {
      return h.text.toLowerCase().indexOf(t) === 0 && (keepSame || h.text.toLowerCase() !== t);
    });
  }

  // a whole command typed (Ijoin): what it does alone, then what it can take
  const FORMS = {
    mute: 'Who you muted or blocked',
    name: 'Your names on our domains',
    profile: 'Your profile link',
    discover: 'Your discoveries',
    switch: 'Your accounts',
    help: 'What doremi.chat is, and every command'
  };

  function formsOf(cmd) {
    const alone = FORMS[cmd] ? [{text: 'I' + cmd, about: FORMS[cmd], whole: true}] : [];
    return alone.concat(argumentsOf(cmd).map(function (a) {
      return {text: 'I' + cmd + ' ' + a.text, about: a.about, whole: true};
    }));
  }

  // I and the start of a word: every command it can be, your requests' seats first
  function commandsFor(typed) {
    const all = [{text: 'I', about: 'Your contacts, and the channel each is in', whole: true}]
      .concat(acceptHints(), COMMANDS.map(function (c) { return {text: 'I' + c[0], about: c[1]}; }));
    return typed.toLowerCase() === 'i' ? all : matches(all, typed, false);
  }


  function suggestionsFor(text) {
    // an empty box: nothing (the buttons around it do the rest). the commands only once someone starts one
    if (text === '') {
      return [];
    }
    // one word, or a command and the start of its second
    const m = /^(\S+)(?: (\S*))?$/.exec(text);

    if (!m || /\n/.test(text)) {
      return [];
    }
    const first = m[1];
    const second = m[2];
    const lead = first.charAt(0);

    if (lead === 'I' || lead === 'i') {
      const word = first.slice(1).toLowerCase();
      const whole = commandOf(word);

      if (second === undefined) {
        return whole ? formsOf(whole) : commandsFor(first);
      }
      // a command and the start of what it acts on (Ijoin ja): the whole line, with its name
      return whole ? matches(formsOf(whole).filter(function (f) { return f.text.indexOf(' ') !== -1; }), text, false) : [];
    }
    if (second !== undefined) {
      // anything else and a second word: just a message
      return [];
    }
    if (first === '%') {
      return PERCENT;
    }
    if (lead === '*') {
      return matches(REQUESTS, first, first !== '*');
    }
    return [];
  }

  // each suggestion a pill: what it writes, then what it does, in grey. the one the arrows are on is filled
  function chip(h, on) {
    const b = make('button', 'chip' + (on ? ' on' : ''));
    b.type = 'button';
    b.setAttribute('role', 'option');
    b.setAttribute('aria-selected', String(on));
    b.appendChild(make('code', '', h.text));
    b.appendChild(make('span', 'about', h.about));
    b.addEventListener('mousedown', function (event) {
      event.preventDefault(); // the field keeps its focus (and the keyboard stays up)
    });
    b.addEventListener('click', function () {
      take(h);
    });
    return b;
  }

  function drawTray() {
    tray.textContent = '';
    shownList.forEach(function (h, i) {
      tray.appendChild(chip(h, i === picked));
      tray.appendChild(document.createTextNode(' '));
    });
    tray.hidden = shownList.length === 0;
    // one row that scrolls sideways: the one the arrows are on stays in view
    const on = tray.children[picked];

    if (on) {
      on.scrollIntoView({block: 'nearest', inline: 'nearest'});
    }
  }

  function suggest() {
    shownList = quiet || !session ? [] : suggestionsFor(field.value);
    picked = -1;
    drawTray();
  }

  // a suggestion taken: a starter (Ijoin, I, % or *) goes in as it is and its list opens; anything else replaces
  // what's typed, a space after it for what comes next
  function take(h) {
    if (h.open) {
      field.value = h.text;
    } else {
      field.value = h.text + ' ';
    }
    quiet = false;
    field.focus({preventScroll: true});
    suggest();
    buttons();
  }

  field.addEventListener('input', function () {
    quiet = false;
    suggest();
  });

  function pick(index) {
    if (!shownList.length) {
      return;
    }
    picked = (index + shownList.length) % shownList.length;
    drawTray();
  }

  function takePicked() {
    if (tray.hidden || picked < 0 || !shownList[picked]) {
      return false;
    }
    take(shownList[picked]);
    return true;
  }

  field.addEventListener('keydown', function (event) {
    if (tray.hidden || event.isComposing) {
      return;
    }
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      event.preventDefault();
      pick(picked + 1);
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      event.preventDefault();
      pick(picked < 0 ? -1 : picked - 1);
    } else if (event.key === 'Tab' && !event.shiftKey) {
      event.preventDefault();

      if (!takePicked() && shownList[0]) {
        take(shownList[0]);
      }
    } else if (event.key === 'Escape') {
      quiet = true;
      suggest();
    }
  });

  // ---------- the lists: your channels, contacts, discoveries and settings, a tap away instead of typing ----------
  // each change is the command it stands for, sent as your message (marked as the controls', so a setting is one even
  // in a channel). its answer shows on the list too, and the list comes again from the backend (/web/controls)
  const tools = byId('chat-tools');
  const panel = byId('chat-panel');
  const AREAS = {channels: 'Channels', contacts: 'Contacts', settings: 'Settings', help: 'Help'};
  // what someone is to you (Iconnect): a contact unless you say more
  const TIERS = ['Contact', 'Friend', 'Close friend', 'Family', 'Trusted', 'Work'];
  // var: a sign-out or a message may come before this line has run
  var area = ''; // the list open now ('': the conversation)
  var ctl = null; // what the backend said last
  var ctlSaid = null; // the answer to the last change, shown on the list
  var ctlWait = null; // a change sent, its answer not here yet: {after, timer}
  var ctlLoading = 0;
  var ctlAt = 0; // when it came
  var addPrefill = ''; // a username a link brought, waiting in Contacts' box

  function openArea(name) {
    area = name === area ? '' : name;
    closePerson();
    tools.querySelectorAll('[data-ctl]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-ctl') === area));
      // the open one stays in view, on a row that scrolls sideways
      if (b.getAttribute('data-ctl') === area && b.scrollIntoView) {
        b.scrollIntoView({block: 'nearest', inline: 'nearest'});
      }
    });
    room.classList.toggle('ctl-open', Boolean(area));
    panel.hidden = !area;
    drawBar();
    ctlSaid = null;
    if (!area) {
      toBottom();
      return;
    }
    panel.scrollTop = 0;
    // help is the helper's own answer (help on the web: these controls first, the apps' commands folded)
    if (area === 'help') {
      drawArea();
      ctlSend('Ihelp');
      return;
    }
    drawArea();
    fetchCtl();
  }

  // the lists, from the backend: for the open list, the person card, the channel's bar and where a message goes.
  // one that doesn't come is asked for twice more, a little later each time, before the list says so (what came
  // before stays usable)
  function fetchCtl(tries) {
    if (!session) {
      return;
    }
    const n = typeof tries === 'number' ? tries : 0;
    const mine = ++ctlLoading;
    function again(trouble) {
      if (n < 2) {
        setTimeout(function () {
          if (mine === ctlLoading) {
            fetchCtl(n + 1);
          }
        }, n ? 4000 : 1500);
        return;
      }
      drawArea(trouble);
      ctlDrawn();
    }
    post('/web/controls', {inbox: session.inbox, token: session.token}).then(function (r) {
      if (mine !== ctlLoading) {
        return;
      }
      if (r.status === 401) {
        signedOut('You were signed out. Sign in again to carry on.');
        return;
      }
      if (r.status !== 200 || !r.data || !r.data.controls) {
        again('That didn\'t load. Try again in a moment.');
        return;
      }
      ctl = r.data.controls;
      ctlAt = Date.now();
      // some of it didn't come: the rest shows, and it says so
      drawArea(ctl.missing && ctl.missing.length ? 'Some of this didn\'t load. Try again in a moment.' : '');
      ctlDrawn();
    }).catch(function () {
      if (mine === ctlLoading) {
        again('That didn\'t load. Check your connection and try again.');
      }
    });
  }

  // the list open (as before), and everything else that shows what the lists know
  function loadControls() {
    fetchCtl();
  }

  function ctlDrawn() {
    drawBar();
    drawPerson();
    drawWhere();
    drawMyDot();
  }

  // your own dot, beside who you're signed in as: what others see (hidden, nothing)
  function drawMyDot() {
    const old = who.querySelector('.dot');
    if (old) {
      who.removeChild(old);
    }
    const mine = ctl && ctl.dot && !(ctl.dot.hidden && ctl.dot.mine !== 'grey') ? ctl.dot.mine : null;
    if (session && mine && DOTS[mine]) {
      who.insertBefore(dot(mine), who.firstChild);
    }
  }

  // here: while this page is open and used, it says so every 2 minutes, so your dot stays green
  let usedAt = Date.now();
  ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(function (type) {
    window.addEventListener(type, function () { usedAt = Date.now(); }, {passive: true, capture: true});
  });
  setInterval(function () {
    if (session && document.visibilityState === 'visible' && Date.now() - usedAt < 300000) {
      post('/web/here', {inbox: session.inbox, token: session.token, where: 'chat', channel: currentChannel()}).then(useRoom).catch(function () {});
    }
  }, 120000);

  // a change: its command goes as your message (said in words in the chat), the lists wait for the answer
  function ctlSend(text) {
    if (!session) {
      return;
    }
    const row = pendingRow(text, true);
    queue.push({text: text, files: null, el: row.tr, control: true});
    choicesNow();
    ctlSaid = {mine: text, html: ''};
    clearTimeout(ctlWait && ctlWait.timer);
    // no answer in a while: the list comes again anyway, and says so
    ctlWait = {after: last, timer: setTimeout(function () {
      ctlWait = null;
      if (ctlSaid && !ctlSaid.html) {
        ctlSaid.html = 'Sent. Its answer comes in the conversation.';
      }
      fetchCtl();
    }, 8000)};
    drawArea();
    drawPerson();
    flush('');
  }

  // the bot's answer to it (the first of its own after it, not a group's): on the list and the card, then the lists
  // again
  function ctlAnswer(m) {
    if (!ctlWait || m.mine || m.channel || m.n <= ctlWait.after) {
      return;
    }
    clearTimeout(ctlWait.timer);
    ctlWait = null;
    if (ctlSaid) {
      ctlSaid.html = m.html;
    }
    drawArea();
    drawPerson();
    fetchCtl();
  }

  // what a change said: in words, then its answer
  function saidBox() {
    const said = make('div', 'ctl-said');
    said.setAttribute('role', 'status');
    said.appendChild(make('b', null, describe(ctlSaid.mine)));
    said.appendChild(document.createElement('br'));
    if (ctlSaid.html) {
      safe(ctlSaid.html, said);
    } else {
      said.appendChild(document.createTextNode('Sending…'));
    }
    return said;
  }

  // some confirm first: the look's own question, or a second tap where there's no look
  function sure(button, q, run) {
    if (window.idealistic && window.idealistic.looks && window.idealistic.looks()) {
      window.idealistic.confirm({title: q.title, text: q.text, yes: q.yes, no: q.no || 'Cancel', danger: true}, run);
      return;
    }
    if (button.getAttribute('data-sure')) {
      run();
      return;
    }
    button.setAttribute('data-sure', '1');
    button.textContent = 'Sure? ' + q.yes;
  }

  function ctlButton(words, kind, run) {
    const b = make('button', 'btn s' + (kind ? ' ' + kind : ''), words);
    b.type = 'button';
    b.disabled = Boolean(ctlWait);
    b.addEventListener('click', function () { run(b); });
    return b;
  }

  // a group: its name over a list of rows, or a line saying there's none
  function group(into, label, rows, none) {
    const g = make('div', 'ctl-group');
    g.appendChild(make('span', 'label', label));
    if (rows.length) {
      const list = make('div', 'ctl-list');
      rows.forEach(function (r) { list.appendChild(r); });
      g.appendChild(list);
    } else if (none) {
      g.appendChild(make('p', 'muted small', none));
    }
    into.appendChild(g);
    return g;
  }

  // a row: what it is (and a quieter line under it), and what you can do with it
  // status dots, each said in words too, for anyone who can't tell the colours apart
  const DOTS = {
    green: 'here now', blue: 'flying in sheer.wtf', yellow: 'away, here today', red: 'away a day or more',
    orange: 'paused', grey: 'no email yet', purple: 'an AI helper'
  };
  function dot(colour) {
    const d = make('span', 'dot dot-' + colour);
    d.title = DOTS[colour];
    d.setAttribute('role', 'img');
    d.setAttribute('aria-label', DOTS[colour]);
    return d;
  }
  function dotted(main, colour) {
    const b = make('b', null, main);
    if (colour && DOTS[colour]) {
      b.insertBefore(dot(colour), b.firstChild);
    }
    return b;
  }

  function ctlRow(main, sub, actions, cls, colour) {
    const row = make('div', 'ctl-row' + (cls ? ' ' + cls : ''));
    const what = make('div', 'ctl-what');
    what.appendChild(dotted(main, colour));
    if (sub) {
      what.appendChild(make('span', 'muted small', sub));
    }
    row.appendChild(what);
    if (actions && actions.length) {
      const doing = make('div', 'ctl-do');
      actions.forEach(function (a) { doing.appendChild(a); });
      row.appendChild(doing);
    }
    return row;
  }

  // a switch, the system's own where it has one
  function ctlSwitch(words, on, run) {
    const row = make('div', 'ctl-row');
    const label = make('label', 'pick toggle');
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.setAttribute('switch', '');
    box.checked = on;
    box.disabled = Boolean(ctlWait);
    box.addEventListener('change', function () { run(box.checked); });
    label.appendChild(box);
    label.appendChild(document.createTextNode(' ' + words));
    row.appendChild(label);
    return row;
  }

  function tierPick(now, label) {
    const pick = document.createElement('select');
    pick.setAttribute('aria-label', label);
    pick.disabled = Boolean(ctlWait);
    TIERS.forEach(function (t) {
      const o = make('option', null, t);
      o.value = t;
      o.selected = t.toLowerCase() === String(now || 'contact').toLowerCase();
      pick.appendChild(o);
    });
    return pick;
  }

  // the tier in the command: none for a plain contact
  function tierWords(t) {
    return t && t !== 'Contact' ? ' ' + t.toLowerCase() : '';
  }

  function drawArea(trouble) {
    if (!area) {
      return;
    }
    const keepScroll = panel.scrollTop;
    panel.textContent = '';
    const head = make('div', 'ctl-head');
    const title = make('span', 'title', AREAS[area]);
    title.id = 'ctl-title';
    head.appendChild(title);
    const done = make('button', 'btn s plain', 'Done');
    done.type = 'button';
    done.addEventListener('click', function () { openArea(''); });
    head.appendChild(done);
    panel.appendChild(head);
    if (area === 'help') {
      drawHelp(panel);
      panel.scrollTop = keepScroll;
      return;
    }
    if (ctlSaid) {
      panel.appendChild(saidBox());
    }
    if (trouble) {
      const p = make('p', 'muted small', trouble + ' ');
      const retry = make('button', 'btn s plain', 'Try again');
      retry.type = 'button';
      retry.addEventListener('click', function () {
        drawArea();
        fetchCtl();
      });
      p.appendChild(retry);
      panel.appendChild(p);
    }
    if (!ctl) {
      if (!trouble) {
        panel.appendChild(make('p', 'muted small', 'Loading…'));
      }
      return;
    }
    ({channels: drawChannels, contacts: drawContacts, settings: drawSettings})[area](panel);
    panel.scrollTop = keepScroll;
  }

  // help: the helper's answer (the controls, then the apps' commands folded), and the tutorial again
  function drawHelp(into) {
    const box = make('div', 'help-said');
    if (ctlSaid && ctlSaid.html) {
      safe(ctlSaid.html, box);
    } else {
      box.appendChild(make('p', 'muted small', 'Loading…'));
    }
    into.appendChild(box);
    group(into, 'The tutorial', [ctlRow('Take the tour', 'Every control, one at a time', [ctlButton('Start', 'soft', function () {
      openArea('');
      ctlSend('Ihelp tour');
    })])]);
  }

  // ---------- someone, tapped (their name on a message, or up top): connect and how close, mute (with undo), block,
  // or write to them alone ----------
  var personOpen = null; // {who: {seat, channel}, box, said}

  function person(anchor, who) {
    const same = personOpen && personOpen.who.seat === who.seat && personOpen.who.channel === who.channel;
    closePerson();
    if (same) {
      return;
    }
    const box = make('div', 'person');
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', who.seat + ' in ' + chName(who.channel));
    // under the message it was on, or under the bar
    const row = anchor.closest('.msg') || anchor.closest('.chan-bar');
    row.parentNode.insertBefore(box, row.nextSibling);
    personOpen = {who: who, box: box, said: null};
    drawPerson();
    // what's known about them comes with the lists (fresh, unless it just came)
    if (!ctl || Date.now() - ctlAt > 3000) {
      fetchCtl();
    }
    if (box.scrollIntoView) {
      box.scrollIntoView({block: 'nearest'});
    }
  }

  function closePerson() {
    if (personOpen) {
      personOpen.box.remove();
      personOpen = null;
    }
  }

  function drawPerson() {
    if (!personOpen) {
      return;
    }
    const who = personOpen.who;
    const box = personOpen.box;
    const arg = who.seat + ' ' + who.channel;
    box.textContent = '';
    const head = make('div', 'person-head');
    const name = make('div', 'ctl-what');
    // their username when they show it (from the message, or the channel's list), their seat otherwise
    const shownNow = who.shown || ((ctl && ctl.channels.filter(function (c) { return c.name === who.channel; })[0] || {people: []}).people
      .filter(function (x) { return x.seat === who.seat; })[0] || {}).shown;
    name.appendChild(make('b', null, shownNow || who.seat));
    const ch = ctl ? ctl.channels.filter(function (c) { return c.name === who.channel; })[0] : null;
    const p = ch ? ch.people.filter(function (x) { return x.seat === who.seat; })[0] : null;
    const asked = ctl ? ctl.requests.filter(function (q) { return q.seat === who.seat && q.channel === who.channel; })[0] : null;
    const waiting = ctl ? ctl.asked.filter(function (q) { return q.seat === who.seat && q.channel === who.channel; })[0] : null;
    const handle = p && p.contact !== null ? p.contact : null;
    const contact = handle !== null ? (ctl.contacts.filter(function (c) { return c.handle === handle; })[0] || {handle: handle, tier: null}) : null;
    const status = !ctl ? 'Loading…' : p && p.you ? 'That\'s you' : contact ? 'your contact' + (contact.tier && contact.tier !== 'contact' ? ', ' + (contact.tier === 'close' ? 'close friend' : contact.tier) : '')
      : asked ? 'asked to be your contact' : waiting ? 'you asked to be their contact' : 'not a contact';
    name.appendChild(make('span', 'muted small', 'in ' + chName(who.channel) + ' · ' + status + (p && p.muted ? ' · muted' : '')));
    head.appendChild(name);
    const x = make('button', 'send-to-off', '×');
    x.type = 'button';
    x.setAttribute('aria-label', 'Close');
    x.addEventListener('click', closePerson);
    head.appendChild(x);
    box.appendChild(head);
    if (personOpen.said && ctlSaid) {
      const said = saidBox();
      // a mute undone with a tap: the same again
      if (personOpen.undo && ctlSaid.html) {
        const cmd = personOpen.undo;
        said.appendChild(document.createTextNode(' '));
        said.appendChild(ctlButton('Undo', 'soft', function () {
          personOpen.undo = null;
          ctlSend(cmd);
        }));
      }
      box.appendChild(said);
    }
    if (!ctl || (p && p.you)) {
      return;
    }
    const acts = make('div', 'ctl-do');
    const send = function (cmd, undo) {
      personOpen.said = true;
      personOpen.undo = undo ? cmd : null;
      ctlSend(cmd);
    };
    const tier = tierPick(contact ? contact.tier : 'contact', 'How close');
    // email perks: without an email, connecting shows locked
    const connect = mailless && !contact ? lockedButton(asked ? 'Say yes' : 'Connect', LOCK_CONTACTS, function () { return acts; }) : ctlButton(asked ? 'Say yes' : contact ? 'Change how close' : waiting ? 'Asked' : 'Connect', 'solid', function () {
      send('Iconnect ' + arg + (contact ? ' ' + tier.value.toLowerCase() : tierWords(tier.value)));
    });
    if (waiting && !contact) {
      connect.disabled = true;
    }
    acts.appendChild(tier);
    acts.appendChild(connect);
    if (asked) {
      acts.appendChild(ctlButton('Decline', 'soft', function () { send('Iconnect -' + arg); }));
    }
    if (contact) {
      acts.appendChild(ctlButton('Write to them alone', 'soft', function () {
        const target = contact.handle ? String(contact.handle).replace(/^@/, '') : who.seat + ' #' + who.channel;
        closePerson();
        writeAlone(target, who.seat);
      }));
    }
    acts.appendChild(ctlButton(p && p.muted ? 'Unmute' : 'Mute', 'plain', function () { send('Imute ' + arg, true); }));
    acts.appendChild(ctlButton('Block', 'plain', function (b) {
      sure(b, {title: 'Block ' + who.seat + '?', text: 'Everywhere: they can\'t write to you or ask again, and stop being your contact.', yes: 'Block'}, function () {
        send('Imute ' + arg + ' block');
      });
    }));
    // spam: their last message here. a few people doing it hides it, nobody needs to look
    acts.appendChild(ctlButton('Report spam', 'plain', function (b) {
      sure(b, {title: 'Report ' + who.seat + '\'s last message?', text: 'As spam. Once a few people report it, it\'s hidden for everyone.', yes: 'Report'}, function () {
        send('Ireport ' + arg);
      });
    }));
    box.appendChild(acts);
  }

  // ---------- the channel you talk in, on top: its name, who's here (a tap on one opens them), and Mute ----------
  const bar = make('div', 'chan-bar');
  bar.hidden = true;
  let barFor = '';

  function drawBar() {
    const now = session ? currentChannel() : '';
    bar.hidden = !now || Boolean(area);
    writingPlace();
    if (!now) {
      barFor = '';
      return;
    }
    // a new one: who's in it comes with the lists
    if (now !== barFor) {
      barFor = now;
      if (!ctl || !ctl.channels.some(function (c) { return c.name === now; })) {
        fetchCtl();
      }
    }
    bar.textContent = '';
    const c = ctl ? ctl.channels.filter(function (x) { return x.name === now; })[0] : null;
    const name = make('div', 'chan-name');
    name.appendChild(make('b', null, chName(now)));
    const mine = (hints.channels.filter(function (x) { return x.current; })[0] || {}).seat;
    name.appendChild(make('span', 'muted small', (mine ? 'you\'re ' + mine : '') + (c ? (mine ? ' · ' : '') + (c.count === 1 ? 'just you' : c.count + ' people' + hereNow(c)) : '')));
    bar.appendChild(name);
    const seats = make('div', 'chan-seats');
    (c ? c.people : []).forEach(function (p) {
      if (p.you) {
        return;
      }
      const b = make('button', 'who-btn' + (p.contact !== null ? ' contact' : '') + (p.muted ? ' muted' : ''), p.shown || p.seat);
      b.type = 'button';
      b.title = (p.shown ? p.shown + ', ' : '') + p.seat + (p.contact ? ', ' + p.contact : p.contact !== null ? ', your contact' : '') + (p.muted ? ', muted' : '') +
        (p.dot ? ', ' + DOTS[p.dot] : '');
      if (p.dot && DOTS[p.dot]) {
        b.insertBefore(dot(p.dot), b.firstChild);
      }
      b.addEventListener('click', function () { person(b, {seat: p.seat, channel: now, shown: p.shown || ''}); });
      seats.appendChild(b);
    });
    bar.appendChild(seats);
    // a channel that's a path: a way across to sheer.wtf, told as a spoiler only, and only in a browser that has its
    // password (it isn't out yet)
    if (/^\//.test(now) && sheerKey()) {
      const across = ctlButton('\u2726', 'plain across', function (b) {
        sure(b, {title: 'See ' + now + ' from sheer.wtf?', text: 'A spoiler of what we\'re making next. It\'s not out yet.', yes: 'Take a look'}, function () {
          crossTo('/sheer.wtf/universe/?at=' + encodeURIComponent(now));
        });
      });
      across.title = now + ', seen from sheer.wtf';
      across.setAttribute('aria-label', across.title);
      bar.appendChild(across);
    }
    bar.appendChild(ctlButton('Mute', 'plain', function (b) {
      sure(b, {title: 'Mute ' + chName(now) + '?', text: 'Its messages stop coming, nearby ones too, and you\'re out of it. Muting it again lets them come.', yes: 'Mute'}, function () {
        ctlSend('Imute #' + now);
      });
    }));
  }

  function sheerKey() {
    try {
      return Boolean(localStorage.getItem('sheer-key'));
    } catch (error) {
      return false;
    }
  }

  // ---------- who's here now in the channel on top, and who's writing (the web app only) ----------
  // here now: a green or blue dot, the last few minutes. none when your dot's hidden (others' are hidden from you too)
  function hereNow(c) {
    return c && c.here ? ' · ' + c.here + ' here now' : '';
  }

  // the page's here (every 2 minutes while it's used) brings the channel on top's dots and how many are here now
  function useRoom(r) {
    const room = r && r.status === 200 && r.data ? r.data.room : null;
    const c = room && ctl ? ctl.channels.filter(function (x) { return x.name === room.name; })[0] : null;
    if (!c) {
      return;
    }
    let changed = c.here !== room.here;
    c.here = room.here;
    c.people.forEach(function (p) {
      if (p.seat in room.dots && p.dot !== room.dots[p.seat]) {
        p.dot = room.dots[p.seat];
        changed = true;
      }
    });
    if (changed) {
      drawBar();
    }
  }

  // you writing in a channel: the others there see it for a moment. at most one every 4 seconds, not for commands,
  // not to one person or the AI, and not with your dot hidden
  let wroteAt = 0;
  field.addEventListener('input', function () {
    const t = field.value.trim();
    const ch = replyTo ? replyTo.channel : (pathTo || currentChannel());
    if (!session || !t || !ch || dmTo || aiOn || isCommand(t) || (ctl && ctl.dot && ctl.dot.hidden) || Date.now() - wroteAt < 4000) {
      return;
    }
    wroteAt = Date.now();
    post('/web/writing', {inbox: session.inbox, token: session.token, channel: ch}).catch(function () {});
  });

  // someone writing: a quiet line under the conversation, gone a few seconds after the last word (or when it comes).
  // var: the bar may draw before this line has run
  var writingLine = make('div', 'writing-now muted small');
  writingLine.hidden = true;
  log.parentNode.insertBefore(writingLine, log.nextSibling);
  var writers = {};

  // its room only while a channel's on top
  function writingPlace() {
    if (writingLine) {
      writingLine.hidden = bar.hidden;
    }
  }

  function writingNow(w) {
    // your dot hidden: nobody's writing shows either (the backend doesn't send it)
    if (!w || !w.who || !w.channel || (ctl && ctl.dot && ctl.dot.hidden)) {
      return;
    }
    // a seat you muted: not shown (the backend doesn't send it either)
    const c = ctl ? ctl.channels.filter(function (x) { return x.name === w.channel; })[0] : null;
    if (c && c.people.some(function (p) { return p.seat === w.seat && p.muted; })) {
      return;
    }
    const key = w.channel + ' ' + w.seat;
    if (writers[key]) {
      clearTimeout(writers[key].timer);
    }
    writers[key] = {who: w.who, seat: w.seat, channel: w.channel, timer: setTimeout(function () {
      delete writers[key];
      drawWriting();
    }, 6000)};
    drawWriting();
  }

  // their message came: they're done writing it
  function writingHeard(list) {
    (list || []).forEach(function (m) {
      Object.keys(writers).forEach(function (k) {
        const w = writers[k];
        const html = String(m.html || '');
        if (!m.mine && m.channel === w.channel && (html.indexOf('\n' + w.seat + ':') >= 0 || html.indexOf('\n' + w.seat + '\u2063') >= 0)) {
          clearTimeout(w.timer);
          delete writers[k];
        }
      });
    });
    drawWriting();
  }

  function drawWriting() {
    const now = currentChannel();
    const all = Object.keys(writers).map(function (k) { return writers[k]; });
    const mine = all.filter(function (w) { return w.channel === now; });
    const list = mine.length ? mine : all;
    if (!list.length) {
      writingLine.classList.remove('on');
      return;
    }
    const ch = list[0].channel;
    const names = list.filter(function (w) { return w.channel === ch; }).map(function (w) { return w.who; });
    writingLine.textContent = (names.length === 1 ? names[0] + ' is' : names.length === 2 ? names[0] + ' and ' + names[1] + ' are' : names.length + ' people are') +
      ' writing' + (ch === now ? '' : ' in ' + chName(ch)) + '…';
    writingLine.classList.add('on');
  }

  // crossing to sheer.wtf: the page goes dark and stars rush past, then it's there (a fade, if motion's turned down)
  function crossTo(url) {
    const cv = document.createElement('canvas');
    cv.setAttribute('aria-hidden', 'true');
    cv.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;z-index:950;pointer-events:none';
    document.body.appendChild(cv);
    const w = innerWidth;
    const h = innerHeight;
    const dp = window.devicePixelRatio || 1;
    cv.width = Math.round(w * dp);
    cv.height = Math.round(h * dp);
    const c = cv.getContext('2d');
    const calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // the same stars sheer.wtf picks up as it opens, so the crossing doesn't jump
    const stars = [];
    let seed = 12345;
    const rnd = function () {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    for (let i = 0; i < 240; i++) {
      stars.push({a: rnd() * 6.283, r: rnd(), s: 0.4 + rnd()});
    }
    const t0 = performance.now();
    const dur = calm ? 400 : 1200;
    (function frame() {
      const u = Math.min(1, (performance.now() - t0) / dur);
      const k = u * u;
      const R = Math.sqrt(w * w + h * h) / 2;
      c.setTransform(dp, 0, 0, dp, 0, 0);
      c.clearRect(0, 0, w, h);
      c.fillStyle = 'rgba(3,4,10,' + Math.min(1, u * 1.5) + ')';
      c.fillRect(0, 0, w, h);
      if (!calm) {
        stars.forEach(function (s) {
          const d0 = (s.r * 0.9 + k * s.s * 1.6) % 1.4 * R;
          const d1 = d0 + (8 + k * 160) * s.s;
          c.strokeStyle = 'rgba(200,220,255,' + (0.2 + 0.7 * k) * Math.min(1, u * 3) + ')';
          c.lineWidth = 1 + k;
          c.beginPath();
          c.moveTo(w / 2 + Math.cos(s.a) * d0, h / 2 + Math.sin(s.a) * d0);
          c.lineTo(w / 2 + Math.cos(s.a) * d1, h / 2 + Math.sin(s.a) * d1);
          c.stroke();
        });
      }
      if (u < 1) {
        requestAnimationFrame(frame);
      } else {
        location.href = url;
      }
    })();
  }

  // ---------- the universe behind the chat: a few faint stars behind the messages, drifting out from the middle like
  // the crossing's (the same ones), lighting up a moment where people are writing right now (the public feed, at most
  // every 45 seconds). one small canvas, drawn only while it's seen; still stars if motion's turned down ----------
  (function sky() {
    if (!window.ResizeObserver || !window.IntersectionObserver || !window.MutationObserver || !window.matchMedia) {
      return;
    }
    const cv = document.createElement('canvas');
    const c = cv.getContext('2d');

    if (!c) {
      return;
    }
    cv.className = 'chat-sky';
    cv.setAttribute('aria-hidden', 'true');
    cv.style.cssText = 'position:absolute;left:0;top:0;width:0;height:0;pointer-events:none;display:none';
    const calm = matchMedia('(prefers-reduced-motion: reduce)');
    const darkQ = matchMedia('(prefers-color-scheme: dark)');
    const MAX = 110;
    const SPEED = 0.004; // the crossing's drift is 0.9 a second; this is a slow float
    const EVERY = 45000;
    // crossTo's stars, in its order (same seed), so going across starts from this sky
    const stars = [];
    let seed = 12345;
    const rnd = function () {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    for (let i = 0; i < MAX; i++) {
      const a = rnd() * 6.283;
      const r = rnd();
      const s = 0.4 + rnd();
      stars.push({ca: Math.cos(a), sa: Math.sin(a), r: r, s: s, ph: a * 7, size: 0.8 + s * 0.5, dim: 0.45 + 0.4 * (s - 0.4)});
    }
    let w = 0;
    let h = 0;
    let dp = 1;
    let n = 0;
    let drift = 0;
    let drew = 0;
    let raf = 0;
    let seen = false;
    let usable = true;
    let col = null;
    const pulses = [];
    let still = [];

    function hash(t) {
      let x = 2166136261;
      for (let i = 0; i < t.length; i++) {
        x ^= t.charCodeAt(i);
        x = Math.imul(x, 16777619);
      }
      return x >>> 0;
    }
    function plain() {
      return document.documentElement.hasAttribute('data-html');
    }
    function live() {
      return seen && usable && w > 0 && !plain() && here() && document.visibilityState === 'visible';
    }

    // its colours from what's behind the log: light stars on a dark look, dim ink ones on a light look. a log with a
    // background of its own would hide them, so then there's nothing to draw
    function recolor() {
      let el = log;
      let rgb = [255, 255, 255];
      usable = true;
      while (el && el.nodeType === 1) {
        const m = /rgba?\(([^)]+)\)/.exec(getComputedStyle(el).backgroundColor);
        const p = m ? m[1].split(/[\s,/]+/).filter(Boolean).map(parseFloat) : [];
        const a = p.length > 3 ? p[3] : 1;
        if (p.length >= 3 && a > 0.05) {
          rgb = p;
          usable = !(el === log && a > 0.9);
          break;
        }
        el = el.parentElement;
      }
      const dark = (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255 < 0.5;
      const glowRgb = dark ? '200,220,255' : '79,70,229';
      const glow = document.createElement('canvas');
      glow.width = glow.height = 32;
      const g = glow.getContext('2d');
      const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
      grad.addColorStop(0, 'rgba(' + glowRgb + ',1)');
      grad.addColorStop(0.15, 'rgba(' + glowRgb + ',0.6)');
      grad.addColorStop(0.45, 'rgba(' + glowRgb + ',0.12)');
      grad.addColorStop(1, 'rgba(' + glowRgb + ',0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, 32, 32);
      col = {star: dark ? 'rgb(200,220,255)' : 'rgb(40,48,110)', a: dark ? 0.55 : 0.4, glow: glow, glowA: dark ? 0.85 : 0.55};
      shown();
      paint(performance.now());
    }

    function shown() {
      cv.style.display = seen && usable && !plain() ? '' : 'none';
    }

    // over the log's box exactly, under its messages (the log is positioned, so it paints after the canvas)
    function layout() {
      if (!here()) {
        return;
      }
      if (cv.parentNode !== log.parentNode) {
        log.parentNode.insertBefore(cv, log);
      }
      if (getComputedStyle(log).position === 'static') {
        log.style.position = 'relative';
      }
      const W = log.offsetWidth;
      const H = log.offsetHeight;
      cv.style.left = log.offsetLeft + 'px';
      cv.style.top = log.offsetTop + 'px';
      let D = Math.min(window.devicePixelRatio || 1, 1.5);
      // never more than about 1.5 million pixels to clear, however big the window
      if (W * H * D * D > 1.5e6) {
        D = Math.max(1, Math.sqrt(1.5e6 / Math.max(1, W * H)));
      }
      if (W === w && H === h && D === dp) {
        return;
      }
      w = W;
      h = H;
      dp = D;
      cv.width = Math.round(w * dp);
      cv.height = Math.round(h * dp);
      cv.style.width = w + 'px';
      cv.style.height = h + 'px';
      n = Math.max(36, Math.min(MAX, Math.round(w * h / 4000)));
      paint(performance.now());
      start();
    }

    // a star now: out from the middle, round again past the corners
    function dist(s, R) {
      return ((s.r * 0.9 + drift * s.s) % 1.4) * R;
    }

    // a lit place's star: one seen, not too near the middle or the edge, the same one for a place while it's there
    function pick(code, R) {
      for (let k = 0; k < n; k++) {
        const i = (code + k) % n;
        const d = dist(stars[i], R);
        if (d > 0.15 * R && d < 0.85 * R) {
          return i;
        }
      }
      return code % n;
    }

    function glowAt(i, R, k, e) {
      const s = stars[i];
      const d = dist(s, R);
      const r = 6 + 10 * k;
      c.globalAlpha = col.glowA * k * e;
      c.drawImage(col.glow, w / 2 + s.ca * d - r, h / 2 + s.sa * d - r, r * 2, r * 2);
    }

    function paint(now) {
      if (!w || !col || !usable) {
        return;
      }
      const quiet = calm.matches;
      const R = Math.sqrt(w * w + h * h) / 2;
      const born = 0.2 * R;
      c.setTransform(dp, 0, 0, dp, 0, 0);
      c.clearRect(0, 0, w, h);
      c.fillStyle = col.star;
      for (let i = 0; i < n; i++) {
        const s = stars[i];
        const d = dist(s, R);
        if (d > R) {
          continue;
        }
        // born faint in the middle, a slow twinkle
        const tw = quiet ? 1 : 0.7 + 0.3 * Math.sin(now * 0.0011 * s.s + s.ph);
        c.globalAlpha = col.a * (d < born ? d / born : 1) * tw * s.dim;
        c.fillRect(w / 2 + s.ca * d - s.size / 2, h / 2 + s.sa * d - s.size / 2, s.size, s.size);
      }
      if (quiet) {
        // no motion: where people write now just shows a little brighter, until the next look at the feed
        for (let j = 0; j < still.length; j++) {
          glowAt(pick(still[j], R), R, 0.5, 0.55);
        }
      } else {
        for (let j = pulses.length - 1; j >= 0; j--) {
          const q = pulses[j];
          const u = (now - q.t0) / q.dur;
          if (u >= 1) {
            pulses.splice(j, 1);
            continue;
          }
          if (u < 0) {
            continue;
          }
          if (q.i === undefined) {
            q.i = pick(q.code, R);
          }
          const e = Math.sin(Math.PI * u);
          glowAt(q.i, R, q.k, e * e);
        }
      }
      c.globalAlpha = 1;
    }

    // about 20 frames a second while only drifting (a timer between them, so the page isn't woken every frame), every
    // frame while something lights up
    let idle = 0;
    function tick(now) {
      raf = 0;
      if (!live()) {
        return;
      }
      let busy = false;
      let next = 36;
      for (let j = 0; j < pulses.length; j++) {
        busy = busy || pulses[j].t0 <= now;
        next = Math.min(next, Math.max(0, pulses[j].t0 - now));
      }
      if (busy || now - drew >= 30) {
        drift += Math.min(now - drew, 100) / 1000 * SPEED;
        drew = now;
        paint(now);
      }
      if (busy) {
        raf = requestAnimationFrame(tick);
      } else {
        idle = setTimeout(function () {
          idle = 0;
          start();
        }, next);
      }
    }

    function start() {
      if (calm.matches) {
        cancelAnimationFrame(raf);
        clearTimeout(idle);
        raf = idle = 0;
        return;
      }
      if (!raf && !idle && live()) {
        if (!drew) {
          drew = performance.now();
        }
        raf = requestAnimationFrame(tick);
      }
    }

    function light(code, k, wait, dur) {
      if (pulses.length < 40) {
        pulses.push({code: code, k: k, t0: performance.now() + wait, dur: dur});
      }
    }

    // the feed: a place whose newest message came since the last look, or whose count grew, lights up (up to three
    // times), each at its own moment until the next look. where people moved to lights up once
    let fed = null;
    let asked = 0;
    let asking = false;
    let timer = 0;
    function took(d) {
      const since = fed ? fed.at : d.at - 120000;
      const totals = d.totals || {};
      const lit = [];
      let budget = 24;
      const spread = fed ? EVERY - 5000 : 20000;
      (d.dirs || []).forEach(function (x) {
        const more = fed ? (totals[x.path] || 0) - (fed.totals[x.path] || 0) : 0;
        const times = Math.min(3, Math.max(x.at > since ? 1 : 0, more));
        const k = Math.min(1, 0.45 + Math.log(1 + (x.people || 0)) / 6);
        for (let i = 0; i < times && budget > 0; i++, budget--) {
          light(hash(x.path), k, Math.random() * spread, 1800 + Math.random() * 1200);
        }
        if (times) {
          lit.push(hash(x.path));
        }
      });
      (d.moves || []).forEach(function (m) {
        if (m.at > since && m.to && m.to[0] && budget > 0) {
          budget--;
          light(hash(m.to[0]), 0.5, Math.random() * spread, 2200);
        }
      });
      fed = {at: d.at, totals: totals};
      still = lit.slice(0, 12);
      if (calm.matches) {
        paint(performance.now());
      }
    }
    function ask() {
      clearTimeout(timer);
      timer = 0;
      if (asking || !seen || !here() || document.visibilityState !== 'visible') {
        return;
      }
      if (Date.now() - asked < EVERY) {
        timer = setTimeout(ask, EVERY - (Date.now() - asked));
        return;
      }
      asking = true;
      asked = Date.now();
      fetch(api + '/sheer').then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
        if (d && d.dirs) {
          took(d);
        }
      }).catch(function () {}).then(function () {
        asking = false;
        timer = setTimeout(ask, EVERY);
      });
    }

    // your own channel: a message in it, or yours as you send it, lights its star at once; a helper writing, softly
    const rows = new WeakSet();
    let typedAt = 0;
    new MutationObserver(function (records) {
      const added = [];
      records.forEach(function (rec) {
        Array.prototype.forEach.call(rec.addedNodes, function (el) {
          if (el.nodeType === 1 && el.classList.contains('msg') && !rows.has(el)) {
            rows.add(el);
            added.push(el);
          }
        });
      });
      // a pile at once is the conversation coming back, not someone writing
      if (!added.length || added.length > 3 || !live()) {
        return;
      }
      const code = hash(currentChannel() || 'you');
      added.forEach(function (el) {
        if (el.classList.contains('typing')) {
          if (Date.now() - typedAt > 8000) {
            typedAt = Date.now();
            light(code, 0.35, 0, 2000);
          }
        } else if (el.classList.contains('theirs') ? el.hasAttribute('data-n') : el.hasAttribute('data-pending')) {
          light(code, 1, 0, 2400);
        }
      });
      start();
    }).observe(log, {childList: true});

    new ResizeObserver(layout).observe(log);
    window.addEventListener('resize', layout);
    new IntersectionObserver(function (entries) {
      seen = entries[entries.length - 1].isIntersecting;
      if (seen) {
        layout();
        recolor();
      }
      shown();
      start();
      ask();
    }).observe(log);
    document.addEventListener('visibilitychange', function () {
      start();
      ask();
    });
    // another look, light or dark, or plain html: its colours again
    let again = 0;
    const later = function () {
      clearTimeout(again);
      again = setTimeout(function () {
        recolor();
        layout();
        start();
      }, 60);
    };
    new MutationObserver(later).observe(document.documentElement, {attributes: true, attributeFilter: ['data-os', 'data-retro', 'data-era', 'data-html', 'data-looks']});
    if (darkQ.addEventListener) {
      darkQ.addEventListener('change', later);
    }
    if (calm.addEventListener) {
      calm.addEventListener('change', function () {
        paint(performance.now());
        start();
      });
    }
  })();

  // channels: yours (who sits where in each), and the ones that reached you, to join
  const opened = {}; // the channels whose people show
  function drawChannels(into) {
    const mine = ctl.channels.filter(function (c) { return c.member; });
    const near = ctl.channels.filter(function (c) { return !c.member; });
    const rows = [];
    mine.forEach(function (c) {
      const showing = opened[c.name] !== undefined ? opened[c.name] : c.current;
      const who = ctlButton(showing ? 'Hide who\'s here' : 'Who\'s here', 'plain', function () {
        opened[c.name] = !showing;
        drawArea();
      });
      who.setAttribute('aria-expanded', String(showing));
      const acts = [who];
      if (!c.current) {
        acts.push(ctlButton('Open', 'soft', function () { ctlSend('Ijoin ' + c.name); }));
      }
      // done with a channel? move on, or mute it: its messages stop coming (Imute #name again brings them back)
      acts.push(ctlButton('Mute', 'plain', function (b) {
        sure(b, {title: 'Mute ' + chName(c.name) + '?', text: 'Its messages stop coming. Muting it again brings them back.', yes: 'Mute'}, function () { ctlSend('Imute #' + c.name); });
      }));
      rows.push(ctlRow(chName(c.name), people(Object.assign({}, c, {people: c.count})), acts));
      if (!showing) {
        return;
      }
      c.people.forEach(function (p) {
        const said = p.you ? 'you' : p.contact !== null ? 'your contact' + (p.contact ? ' ' + p.contact : '') : 'not a contact';
        const acts2 = [];
        if (!p.you) {
          const seat = p.seat + ' ' + c.name;
          if (p.contact === null) {
            acts2.push(ctlButton('Connect', 'soft', function () { ctlSend('Iconnect ' + seat); }));
          }
          acts2.push(ctlButton(p.muted ? 'Unmute' : 'Mute', 'plain', function () { ctlSend('Imute ' + seat); }));
        }
        rows.push(ctlRow(p.shown || p.seat, (p.shown ? p.seat + ' · ' : '') + said + (p.muted ? ' · muted' : '') + (p.dot ? ' · ' + DOTS[p.dot] : ''), acts2, 'inner', p.dot));
      });
    });
    group(into, 'Yours', rows, 'None yet. Write about what you love: a channel opens for it.');
    if (near.length) {
      group(into, 'They reached you', near.map(function (c) {
        return ctlRow(chName(c.name), c.count + (c.count === 1 ? ' person' : ' people'), [ctlButton('Join', 'soft', function () { ctlSend('Ijoin ' + c.name); })]);
      }));
    }
  }

  // contacts: who's asking, who you know (and what they are to you), and someone new by their username
  // ---------- our 🤖 helpers: what each is talking about, where (your cluster first: the solar system's, or the one
  // you last flew to in sheer.wtf), and what it's been into lately. the universe's own list says the same ----------
  const HELPER_NAMES = {plus: ['Plus', 'the collector'], vip: ['Vip', 'the guest'], red: ['Red', 'the explorer'], navy: ['Navy', 'the priority'],
    pro: ['Pro', 'the thinker'], pink: ['Pink', 'the open heart'], blue: ['Blue', 'the keeper']};
  let helperFeed = null;
  let helperAsked = 0;
  function drawHelpers(into) {
    if (!helperFeed || Date.now() - helperAsked > 60000) {
      if (Date.now() - helperAsked > 15000) {
        helperAsked = Date.now();
        fetch(api + '/sheer').then(function (r) { return r.json(); }).then(function (d) {
          helperFeed = d;
          if (area === 'contacts') {
            drawArea();
          }
        }).catch(function () {});
      }
      if (!helperFeed) {
        return;
      }
    }
    let mine = null;
    try {
      mine = JSON.parse(localStorage.getItem('sheer-cluster') || 'null');
    } catch (error) {
      mine = null;
    }
    const inMine = function (path) {
      return Boolean(mine && mine.fams && path && mine.fams.indexOf(path.split('/')[1]) >= 0);
    };
    const rows = Object.keys(HELPER_NAMES).map(function (key) {
      const at = helperFeed.helpersAt && helperFeed.helpersAt[key];
      const talks = (helperFeed.helpers || []).filter(function (p) { return p.helpers.indexOf(key) >= 0; })
        .sort(function (a, b) { return b.at - a.at; });
      // talking only about what's where it is now
      const talk = at ? talks.filter(function (p) { return p.path === at.path; })[0] || null : talks[0] || null;
      const path = at ? at.path : talk ? talk.path : '';
      const lately = [];
      talks.forEach(function (p) {
        const r = p.path.split('/')[1];
        if (r && lately.indexOf(r) < 0 && lately.length < 3) {
          lately.push(r);
        }
      });
      return {key: key, path: path, talk: talk, lately: lately, here: inMine(path)};
    }).sort(function (a, b) { return (b.here ? 1 : 0) - (a.here ? 1 : 0); });
    group(into, 'Our helpers' + (mine ? ', ' + (mine.name || 'your cluster') + ' first' : ''), rows.map(function (r) {
      const n = HELPER_NAMES[r.key];
      const sub = (r.talk ? 'talking about ' + (r.talk.title || r.talk.path) : r.path ? 'quiet for now' : 'between places') +
        (r.path ? ' · ' + chName(r.path) + (r.here ? ' · your cluster' : '') : '') +
        (r.lately.length ? ' · lately: ' + r.lately.join(', ') : '');
      const acts = [];
      if (r.path) {
        // its place written in the box: what you write next goes there (the backend's rules for joining apply)
        acts.push(ctlButton('Write there', 'soft', function () {
          openArea('');
          field.value = r.path + ' ';
          field.dispatchEvent(new Event('input', {bubbles: true}));
          field.focus();
        }));
        if (sheerKey()) {
          acts.push(ctlButton('Fly there', 'plain', function () { crossTo('/sheer.wtf/universe/?at=' + encodeURIComponent(r.path)); }));
        }
      }
      return ctlRow('🤖 ' + n[0] + ' · ' + n[1], sub, acts, '', 'purple');
    }), 'Helpers show here once they\'re talking somewhere.');
  }

  function drawContacts(into) {
    const seatOf = function (q) { return q.seat ? q.seat + (q.channel ? ' ' + q.channel : '') : String(q.handle || '').replace(/^@/, ''); };
    const named = function (q) { return q.seat ? q.seat + (q.channel ? ' in ' + chName(q.channel) : '') : q.handle || 'someone'; };
    if (ctl.requests.length) {
      group(into, 'Asking you', ctl.requests.map(function (q) {
        const tier = tierPick('contact', 'What they are to you');
        return ctlRow(named(q), 'asked to be your contact', [tier,
          mailless ? lockedButton('Accept', LOCK_CONTACTS) : ctlButton('Accept', '', function () { ctlSend('Iconnect ' + seatOf(q) + tierWords(tier.value)); }),
          ctlButton('Decline', 'plain', function () { ctlSend('Iconnect -' + seatOf(q)); })]);
      }));
    }
    group(into, 'Your contacts', ctl.contacts.map(function (c) {
      const who = c.handle ? c.handle.replace(/^@/, '') : c.number;
      const tier = tierPick(c.tier, 'What ' + (c.handle || c.number) + ' is to you');
      tier.addEventListener('change', function () { ctlSend('Iconnect ' + who + ' ' + tier.value.toLowerCase()); });
      return ctlRow(c.handle || '@' + c.number, (c.dot ? DOTS[c.dot] + ' · ' : '') + (c.channel ? 'in ' + chName(c.channel) : 'not in a channel') +
        (c.muted ? ' · muted' : ''), [tier,
        ctlButton('Write', 'soft', function () {
          openArea('');
          writeAlone(who, c.handle || '@' + c.number);
        }),
        ctlButton(c.muted ? 'Unmute' : 'Mute', 'plain', function () { ctlSend('Imute ' + who); }),
        ctlButton('Remove', 'plain', function (b) {
          sure(b, {title: 'Remove ' + (c.handle || c.number) + '?', text: 'They\'re not your contact any more.', yes: 'Remove'}, function () {
            ctlSend('Iconnect -' + who);
          });
        })], '', c.dot);
    }), 'None yet. In a channel, tap someone\'s name, then Connect.');
    if (ctl.asked.length) {
      group(into, 'Waiting for them', ctl.asked.map(function (q) { return ctlRow(named(q), 'you asked to be their contact'); }));
    }
    drawHelpers(into);
    // someone by their username or number
    const add = make('form', 'ctl-row');
    add.setAttribute('data-no-veil', '');
    const field = document.createElement('input');
    field.className = 'field';
    field.type = 'text';
    field.placeholder = 'A username or number…';
    field.setAttribute('aria-label', 'A username or number');
    field.maxLength = 40;
    field.autocomplete = 'off';
    // a link brought them (?add=): that name, waiting to be sent
    if (addPrefill) {
      field.value = addPrefill;
      addPrefill = '';
    }
    const tier = tierPick('contact', 'What they are to you');
    // email perks: without an email, shown locked
    const go = mailless ? lockedButton('Connect', LOCK_CONTACTS) : ctlButton('Connect', '', function () {});
    go.type = mailless ? 'button' : 'submit';
    const doing = make('div', 'ctl-do');
    doing.appendChild(tier);
    doing.appendChild(go);
    add.appendChild(field);
    add.appendChild(doing);
    add.addEventListener('submit', function (event) {
      event.preventDefault();
      const who = field.value.trim().replace(/^@/, '');
      if (mailless) {
        lockNote(add, LOCK_CONTACTS);
        return;
      }
      if (/^\S+$/.test(who) && !ctlWait) {
        ctlSend('Iconnect ' + who + tierWords(tier.value));
      }
    });
    group(into, 'Connect with someone', [add]);
  }

  // discoveries: each, the one in use, and what you can do with it
  function drawDiscoveries(into) {
    const now = ctl.discoveries.filter(function (d) { return d.active; })[0];
    group(into, 'Your discoveries', ctl.discoveries.map(function (d) {
      const what = d.messages + (d.messages === 1 ? ' message' : ' messages') + (d.saved ? ' · saved' : '') + (d.active ? ' · in use' : '') +
        (d.place ? ' · waypoint /' + d.place : '');
      const acts = d.active ? [] : [ctlButton('Use', 'soft', function () { ctlSend('Idiscover ' + d.id); })];
      // a waypoint: back to this save, and flown to where you were in sheer.wtf when you saved it
      if (d.saved && d.place && sheerKey()) {
        const fly = ctlButton('\u2726 Fly back', 'plain across', function () {
          crossTo('/sheer.wtf/universe/?at=' + encodeURIComponent('/' + d.place) + '&wp=' + d.id);
        });
        fly.title = 'Back to this save, at /' + d.place + ' in sheer.wtf';
        acts.push(fly);
      }
      return ctlRow(d.name || 'Discovery ' + d.id, what, acts);
    }), 'None yet. Write a message and your first discovery starts.');
    const rows = [];
    if (now) {
      const save = ctlButton('Save', 'soft', function () { ctlSend('Idiscover save'); });
      save.disabled = save.disabled || !now.messages;
      rows.push(ctlRow('Save', 'Save this one as it is', [save]));
      const back = ctlButton('Back', 'soft', function () { ctlSend('Idiscover back'); });
      back.disabled = back.disabled || !now.back;
      rows.push(ctlRow('Back', 'Back to the save', [back]));
      rows.push(ctlRow('Reset', 'Empty this one', [ctlButton('Reset', 'plain', function (b) {
        sure(b, {title: 'Empty this discovery?', text: 'Its save stays: Back comes back to it.', yes: 'Reset'}, function () { ctlSend('Idiscover reset'); });
      })]));
    }
    rows.push(ctlRow('New', 'Start a fresh one', [ctlButton('New', 'soft', function () { ctlSend('Idiscover new'); })]));
    group(into, now ? (now.name || 'Discovery ' + now.id) + ', in use' : 'In use', rows);
  }

  // settings: notifications, who can reach you, others' AI, who's muted or blocked, and every browser out
  function drawSettings(into) {
    if (mailless) {
      drawMailLines(into);
    }
    const n = ctl.notifications;
    const rows = [ctlSwitch('Notifications', !n.paused, function (on) { ctlSend(on ? (n.share || 100) + '%' : '0%'); })];
    if (!n.paused) {
      const how = make('div', 'ctl-row');
      const what = make('label', 'ctl-what');
      const words = make('b', null, n.share + '% of the messages your plan matches');
      what.appendChild(words);
      what.appendChild(make('span', 'muted small', '100% is all of them, the closest first'));
      const range = document.createElement('input');
      range.type = 'range';
      range.className = 'ctl-range';
      range.min = '10';
      range.max = '100';
      range.step = '10';
      range.value = String(n.share);
      range.disabled = Boolean(ctlWait);
      range.addEventListener('input', function () { words.textContent = range.value + '% of the messages your plan matches'; });
      range.addEventListener('change', function () {
        if (Number(range.value) !== n.share) {
          ctlSend(range.value + '%');
        }
      });
      what.appendChild(range);
      how.appendChild(what);
      rows.push(how);
    }
    rows.push(ctlRow('Your devices', n.devices.length ? n.devices.join(', ') : 'None yet: the bell turns them on here'));
    if (VOICE_READY) {
      rows.push(voiceSwitch());
    }
    group(into, 'Notifications', rows);
    group(into, 'Who can reach you', [
      ctlSwitch('Strangers can ask to be your contact', ctl.requestsFrom === 'all', function (on) { ctlSend(on ? '*all' : '*nobody'); }),
      ctlSwitch('Others\' AI can read your messages', ctl.bot, function (on) { ctlSend(on ? 'Ibot on' : 'Ibot off'); })
    ].concat(ctl.name && ctl.dot ? [
      // your username in channels (the default), or only your seat
      ctlSwitch('Show your username' + (ctl.name.handle ? ' (' + ctl.name.handle + ')' : '') + ' in channels, not only your seat',
        ctl.name.shown, function (on) {
          post('/web/name', {inbox: session.inbox, token: session.token, hide: !on}).then(fetchCtl);
        }),
      // where you fly in sheer.wtf changing your discovery (the default), or only listed
      ctlSwitch('Travelling in sheer.wtf changes your discovery', ctl.travel !== false, function (on) {
        post('/web/travelshape', {inbox: session.inbox, token: session.token, off: !on}).then(fetchCtl);
      }),
      // your dot: hidden, others' are hidden from you too (grey, no email yet, shows anyway)
      ctlSwitch('Show when you\'re here, and see when others are', !ctl.dot.hidden, function (on) {
        post('/web/dot', {inbox: session.inbox, token: session.token, hide: !on}).then(fetchCtl);
      }),
      ctlRow('Your dot', ctl.dot.hidden ? 'hidden' + (ctl.dot.mine === 'grey' ? ', but grey shows: ' + DOTS.grey : '') : DOTS[ctl.dot.mine] || '', null, '',
        ctl.dot.hidden && ctl.dot.mine !== 'grey' ? null : ctl.dot.mine),
      ctlRow('The dots', 'green here now, blue flying in sheer.wtf, yellow here today, red away longer, orange paused, ' +
        'grey no email yet, purple an AI helper')
    ] : []));
    // discoveries: here with the rest
    drawDiscoveries(into);
    const muted = ctl.muted.map(function (m) {
      return ctlRow(m.label, 'muted everywhere', [ctlButton('Unmute', 'plain', function () { ctlSend('Imute ' + m.who); })]);
    }).concat(ctl.seats.map(function (s) {
      return ctlRow(s.seat + ' in ' + chName(s.channel), 'muted in that channel', [ctlButton('Unmute', 'plain', function () { ctlSend('Imute ' + s.seat + ' ' + s.channel); })]);
    }), ctl.groups.map(function (g) {
      return ctlRow(chName(g), 'a group, muted', [ctlButton('Unmute', 'plain', function () { ctlSend('Imute #' + g); })]);
    }));
    group(into, 'Muted', muted, 'Nobody. They never know.');
    group(into, 'Blocked', ctl.blocked.map(function (b) {
      return ctlRow(b.label, 'number ' + b.number, [ctlButton('Unblock', 'plain', function () { ctlSend('Imute ' + b.number + ' block'); })]);
    }), 'Nobody.');
    group(into, 'Browsers', [ctlRow('Sign every browser out', 'This one too', [ctlButton('Sign out', 'plain', function (b) {
      sure(b, {title: 'Sign every browser out?', text: 'This one too. Your apps stay as they are.', yes: 'Sign out'}, function () { ctlSend('Iweb off'); });
    })])]);
  }

  room.insertBefore(bar, byId('chat-log'));

  tools.addEventListener('click', function (event) {
    const b = event.target.closest ? event.target.closest('[data-ctl]') : null;
    if (b) {
      openArea(b.getAttribute('data-ctl'));
    }
  });
  // escape closes it, unless it's for the message box (its suggestions) or an alert
  document.addEventListener('keydown', function (event) {
    if (area && event.key === 'Escape' && document.activeElement !== field && !document.querySelector('.sys-alert-veil')) {
      openArea('');
    }
  });
  // a message written: the conversation again, to see it go
  write.addEventListener('submit', function () {
    if (area) {
      openArea('');
    }
  });

  // ---------- live: a socket to this account's object, its token sent first (not in the address) ----------

  function connect() {
    if (!session || socket) {
      return;
    }
    const url = api.replace(/^http/, 'ws') + '/web/socket?inbox=' + encodeURIComponent(session.inbox);
    const ws = new WebSocket(url);
    socket = ws;
    ws.onopen = function () {
      retry = 0;
      ws.send(JSON.stringify({token: session.token, after: last, visible: document.visibilityState === 'visible'}));
      clearInterval(pinger);
      pinger = setInterval(function () {
        if (ws.readyState === 1) {
          ws.send('ping');
        }
      }, 30000);
    };
    ws.onmessage = function (event) {
      if (event.data === 'pong') {
        return;
      }
      try {
        const frame = JSON.parse(event.data);
        if (frame.typing) {
          typer(frame.typing);
          return;
        }
        if (frame.writing) {
          writingNow(frame.writing);
          return;
        }
        show(frame.said);
        writingHeard(frame.said);
        if (frame.drift) {
          useDrift(frame.drift);
        }
        (frame.opens || []).forEach(function (o) {
          shareable(log.querySelector('[data-n="' + o.n + '"]'), {n: o.n, mine: true, opened: o.ch});
        });
        refreshHints();
      } catch (error) {
        // not ours
      }
    };
    ws.onclose = function (event) {
      clearInterval(pinger);
      if (socket === ws) {
        socket = null;
      }
      if (event.code === 4001) {
        signedOut('You were signed out. Sign in again to carry on.');
        return;
      }
      if (!session) {
        return;
      }
      // back in a moment, then less and less often (catching up on what came meanwhile when it's back)
      retry = Math.min(retry + 1, 6);
      setTimeout(connect, Math.min(30000, 1000 * Math.pow(2, retry - 1)));
    };
  }

  document.addEventListener('visibilitychange', function () {
    if (socket && socket.readyState === 1) {
      socket.send(JSON.stringify({visible: document.visibilityState === 'visible'}));
    }
    if (document.visibilityState === 'visible' && session && !socket) {
      connect();
    }
  });

  // ---------- in and out ----------

  // signed in: the page is the conversation
  function enter() {
    signedView(true);
    who.textContent = session.email ? 'signed in as ' + session.email : 'signed in, no email yet';
    connect();
    // from sheer.wtf: the place you docked at, yours on the account (once, if the universe hadn't told it yet), then
    // into its channel
    if (arriveTo) {
      const go = arriveTo;
      arriveTo = '';
      post('/web/travel', {inbox: session.inbox, token: session.token, places: [{path: go.slice(1), kind: 'dock', at: Date.now()}]})
        .catch(function () {})
        .then(function () { ctlSend(go); });
    }
    // the conversation so far, in one request (the socket brings the rest). one that fails is asked for twice more,
    // a little later each time; either way the page carries on with what it has
    const mine = session;
    function history(n) {
      post('/web/history', {inbox: mine.inbox, token: mine.token, after: last}).then(function (r) {
        if (session !== mine) {
          return;
        }
        if (r.status === 401) {
          signedOut('You were signed out. Sign in again to carry on.');
          return;
        }
        if (r.status !== 200 && n < 2) {
          setTimeout(function () { history(n + 1); }, n ? 4000 : 1500);
          return;
        }
        if (r.status === 200) {
          show(r.data.said || []);
          if (r.data.hints) {
            useHints(r.data.hints);
          }
        }

        toBottom();
        useInvite();
        useAdd();
        useShared();
      }).catch(function () {
        // the socket catches up when it connects
      });
    }
    history(0);
  }

  // signed out (here, or the session ran out): the message box signs in again, saying why. elsewhere: it was another
  // page or tab, which has already changed what's kept
  function signedOut(text, elsewhere) {
    // email perks: nothing locked for nobody
    mailless = false;
    lockClose();
    if (driftBox) {
      driftBox.hidden = true;
      tucked = false;
      driftBox.classList.remove('tucked');
      driftBox.style.maxHeight = '';
    }
    if (area) {
      openArea('');
    }
    closePerson();
    mode('');
    wherePick(false);
    bar.hidden = true;
    ctl = null;
    if (elsewhere) {
      session = null;
    } else {
      keep(null);
    }

    if (socket) {
      socket.onclose = null;
      socket.close();
      socket = null;
    }
    clearInterval(pinger);
    queue.length = 0;
    shown.clear();
    last = 0;
    log.innerHTML = EMPTY;
    roomSay('');
    attached.forEach(function (a) { URL.revokeObjectURL(a.url); });
    attached = [];
    showAttached();

    if (listening) {
      listening.stop();
    }
    signedView(false);
    countdown(0);
    who.textContent = welcomeLine;
    shownList = [];
    drawTray();
    showForm(text);
  }

  // the email's link: #email=...&code=... signs this browser in, then leaves the address
  function fromLink() {
    const link = new URLSearchParams(location.hash.slice(1));
    const email = (link.get('email') || '').toLowerCase();
    const code = link.get('code') || '';

    if (!email || !/^\d{6}$/.test(code)) {
      return false;
    }
    history.replaceState(null, '', location.pathname + location.search);
    select('chat', false);

    if (session && session.email === email) {
      return true;
    }
    if (session) {
      signedOut('');
    }
    emailInput.value = email;
    guestShows();
    emailRow.hidden = true;
    codeRow.hidden = false;
    codeInput.value = code;
    useCode(email, code, '');
    return true;
  }

  // pasted into a page that's already open (the installed app)
  window.addEventListener('hashchange', function () {
    if (!here()) {
      return;
    }
    if (!fromLink() && /^#(chat|sign-in|install|guide)$/.test(location.hash)) {
      openPart(location.hash);
    }
  });

  // signed in or out somewhere else (the account page, another tab), or this page came back from the back button as
  // it was: it follows, so every page is the same account
  function follow() {
    const now = load();

    // the same sign-in, writing as the same account (the account page can switch it)
    if (now && session && now.inbox === session.inbox && now.token === session.token && now.as === session.as) {
      if (now.email !== session.email) {
        session.email = now.email;
        who.textContent = session.email ? 'signed in as ' + session.email : 'signed in, no email yet';
      }
      return;
    }
    if (!now && !session) {
      return;
    }
    if (session) {
      signedOut('', true);
    }
    if (now) {
      session = now;
      enter();
    }
  }

  window.addEventListener('storage', function (event) {
    if (event.key === STORE || event.key === null) {
      follow();
    }
  });
  window.addEventListener('pageshow', function (event) {
    if (event.persisted) {
      follow();
    }
  });

  // back from google and the rest: a one-time code becomes this browser's sign-in
  const PROVIDER_SAYS = {
    soon: 'Signing in that way isn\'t ready yet. Use your email for now.',
    email: 'That account has no confirmed email. Sign in with your email instead.',
    cancelled: 'Signing in was cancelled.',
    closed: 'That account can\'t sign in.',
    again: 'That didn\'t work. Try again, or sign in with your email.'
  };

  function fromProvider(tell, done) {
    const q = /[?&]signin(_error)?=([^&#]+)/.exec(location.search);

    if (!q) {
      return false;
    }
    history.replaceState(null, '', location.pathname + location.search.replace(/[?&]signin(_error)?=[^&#]+/, '').replace(/^&/, '?') + location.hash);
    if (q[1]) {
      tell(PROVIDER_SAYS[q[2]] || PROVIDER_SAYS.again, q[2]);
      return true;
    }
    post('/web/oauth', {code: q[2], device: device()}).then(function (r) {
      if (r.status === 200) {
        keep({inbox: r.data.inbox, token: r.data.token, email: r.data.email});
        enter();
        if (done) {
          done();
        }
      } else {
        tell(PROVIDER_SAYS.again, 'again');
      }
    }).catch(function () {
      tell(PROVIDER_SAYS.again, 'again');
    });
    return true;
  }

  // ---------- what's on now (the live strip, today's starters, busy channels nearby) ----------
  // a slim line above the chat, what's on right now, turning slowly: who's talking where, where a 🤖 helper is, what
  // just opened. a tap writes that directory in the box. under it, when the box is empty and you're not mid-talk, a
  // few things from today's wikipedia to start with (a tap fills the box, never sends). and when your channel's been
  // quiet a while, the last lines of the busiest channels near your discovery, read-only, a tap to go there. one
  // feed for all of it (the helpers' list shares it), asked at most every 45 seconds, and nothing while the tab's hidden
  const LIVE_EVERY = 45000;
  const LIVE_TURN = 6000;
  const LIVE_TALKING = 30 * 60000; // a directory's newest message this recent: they're talking
  const LIVE_OPENED = 15 * 60000;
  const STARTERS_AFTER = 10 * 60000; // your last message this long ago: not mid-talk
  const BUSY_AFTER = 15 * 60000; // this quiet: busy channels nearby
  const BUSY_EVERY = 3 * 60000;
  const liveCalm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const liveStrip = make('div', 'live-strip');
  liveStrip.hidden = true;
  liveStrip.setAttribute('role', 'region');
  liveStrip.setAttribute('aria-label', 'On now');
  room.insertBefore(liveStrip, byId('chat-log'));
  const starters = make('div', 'hints starters');
  starters.hidden = true;
  starters.setAttribute('role', 'group');
  starters.setAttribute('aria-label', 'Things to start with');
  tray.parentNode.insertBefore(starters, tray);
  let liveItems = [];
  let liveFrom = 0;
  let liveTurner = null;
  let liveTicker = null;
  let lastTalk = 0;
  let busyCard = null;
  let busyAsked = 0;
  let busyOff = 0;
  // red: busy channels nearby reach further, and show in the strip too (the backend says so with them: wide)
  let nearWide = null;
  let nearList = [];

  // the directory (and a few words) in the box, the cursor after it: what you write next goes there
  function liveFill(words) {
    if (area) {
      openArea('');
    }
    field.value = words;
    field.dispatchEvent(new Event('input', {bubbles: true}));
    field.focus();
    try {
      field.setSelectionRange(words.length, words.length);
    } catch (error) {
      // a box that can't place it: the end anyway
    }
  }

  function liveOn() {
    return Boolean(session) && here() && document.visibilityState === 'visible';
  }

  function liveFeed(then) {
    if (helperFeed && Date.now() - helperAsked < LIVE_EVERY - 5000) {
      then(helperFeed);
      return;
    }
    helperAsked = Date.now();
    fetch(api + '/sheer').then(function (r) { return r.json(); }).then(function (d) {
      helperFeed = d;
      then(d);
    }).catch(function () {});
  }

  // the feed in a few short items, mixed: talking, helpers, just opened
  function liveList(d) {
    const now = Date.now();
    const dirs = (d.dirs || []).slice();
    const talking = dirs.filter(function (x) { return x.people >= 2; })
      .sort(function (a, b) { return b.people - a.people || b.at - a.at; }).slice(0, 4)
      .map(function (x) { return {path: x.path, words: x.people + (now - x.at < LIVE_TALKING ? ' talking in ' : ' in ') + x.path}; });
    const helpers = Object.keys(d.helpersAt || {}).map(function (k) { return [k, d.helpersAt[k]]; })
      .filter(function (h) { return HELPER_NAMES[h[0]] && h[1] && h[1].path; })
      .sort(function (a, b) { return b[1].at - a[1].at; }).slice(0, 3)
      .map(function (h) { return {path: h[1].path, words: '🤖 ' + HELPER_NAMES[h[0]][0] + ' in ' + h[1].path}; });
    const totals = d.totals || {};
    const opened = dirs.filter(function (x) { return now - x.at < LIVE_OPENED && (totals[x.path] || 0) <= 3; })
      .sort(function (a, b) { return b.at - a.at; }).slice(0, 2)
      .map(function (x) { return {path: x.path, words: x.path + ' just opened'}; });
    // red's: busy near your discovery, first
    const near = nearList.slice(0, 6).map(function (c) { return {path: c.path, words: c.people + ' talking in ' + c.path + ', near you'}; });
    const out = [];
    // not the one you're in, and each place once
    const seen = {};
    const mine = currentChannel();
    for (let i = 0; i < 6; i++) {
      [near[i], talking[i], helpers[i], opened[i]].forEach(function (it) {
        if (it && !seen[it.words] && !seen[it.path] && it.path !== mine) {
          seen[it.words] = true;
          if (it === near[i]) {
            seen[it.path] = true;
          }
          out.push(it);
        }
      });
    }
    return out;
  }

  // as many as fit on one line, from where it's turned to (a phone shows one)
  function liveDraw() {
    liveStrip.textContent = '';
    const show = liveItems.length > 0 && Boolean(session);
    liveStrip.hidden = !show;
    if (!show) {
      return;
    }
    liveStrip.appendChild(make('span', 'live-dot'));
    const width = liveStrip.clientWidth;
    for (let i = 0; i < liveItems.length; i++) {
      const it = liveItems[(liveFrom + i) % liveItems.length];
      const sep = i ? liveStrip.appendChild(make('span', 'live-sep', '·')) : null;
      const b = make('button', 'live-item', it.words);
      b.type = 'button';
      b.title = 'Write in ' + it.path;
      b.addEventListener('click', function () { liveFill(it.path + ' '); });
      liveStrip.appendChild(b);
      if (i && b.offsetLeft + b.offsetWidth > width - 4) {
        liveStrip.removeChild(b);
        liveStrip.removeChild(sep);
        break;
      }
    }
  }

  // one step on, faded (no fade with less motion); still while you point at it or it's not on screen
  function liveTurn() {
    if (!liveOn() || liveItems.length < 2 || liveStrip.hidden || liveStrip.matches(':hover') || liveStrip.contains(document.activeElement)) {
      return;
    }
    liveFrom = (liveFrom + 1) % liveItems.length;
    if (liveCalm) {
      liveDraw();
      return;
    }
    liveStrip.classList.add('turning');
    setTimeout(function () {
      liveDraw();
      liveStrip.classList.remove('turning');
    }, 250);
  }

  // ---------- today's starters ----------
  function startersDraw() {
    starters.textContent = '';
    const news = helperFeed && helperFeed.news && helperFeed.news.items;
    const tour = byId('tour-card');
    const show = Boolean(session) && Boolean(news) && !field.value && tray.hidden && (!tour || tour.hidden) &&
      Date.now() - lastTalk > STARTERS_AFTER;
    const picks = show ? starterPicks(news) : [];
    starters.hidden = !picks.length;
    picks.forEach(function (p) {
      const b = make('button', 'chip', p.t.length > 34 ? p.t.slice(0, 32) + '…' : p.t);
      b.type = 'button';
      b.title = p.d || p.t;
      b.appendChild(make('span', 'about', p.path));
      b.addEventListener('click', function () { liveFill(p.path + ' ' + p.t + ' '); });
      starters.appendChild(b);
    });
    if (picks.length) {
      starters.insertBefore(make('span', 'starters-say', 'Today'), starters.firstChild);
    }
  }

  // three from different directories: ones near your channels first, the rest in a daily order of their own
  function starterPicks(items) {
    const mine = {};
    (hints.channels || []).forEach(function (c) {
      const root = String(c.name).split('/')[1];
      if (root) {
        mine[root] = true;
      }
    });
    const day = Math.floor(Date.now() / 86400000);
    const turn = function (s) {
      let h = day;
      for (let i = 0; i < s.length; i++) {
        h = (h * 31 + s.charCodeAt(i)) % 100003;
      }
      return h;
    };
    return Object.keys(items).filter(function (p) { return items[p] && items[p][0]; })
      .sort(function (a, b) { return (mine[b.split('/')[1]] ? 1 : 0) - (mine[a.split('/')[1]] ? 1 : 0) || turn(a) - turn(b); })
      .slice(0, 3).map(function (p) { return {path: p, t: items[p][0].t, d: items[p][0].d}; });
  }

  // ---------- busy channels nearby, while yours is quiet ----------
  function busyGone() {
    if (busyCard && busyCard.parentNode) {
      busyCard.parentNode.removeChild(busyCard);
    }
    busyCard = null;
  }

  // the card while yours is quiet; red's strip any time (asked once to find out who's red)
  function busyCheck() {
    const card = Date.now() - lastTalk > BUSY_AFTER && !area && Date.now() >= busyOff;
    if ((!card && nearWide === false) || !liveOn() || Date.now() - busyAsked < BUSY_EVERY) {
      return;
    }
    busyAsked = Date.now();
    post('/web/nearby', {inbox: session.inbox, token: session.token}).then(function (r) {
      const list = r.status === 200 && r.data.busy ? r.data.busy : [];
      nearWide = r.status === 200 && r.data.wide === true;
      nearList = nearWide ? list : [];
      if (nearWide && helperFeed) {
        liveItems = liveList(helperFeed);
        liveFrom = liveItems.length ? liveFrom % liveItems.length : 0;
        liveDraw();
      }
      if (!list.length || Date.now() - lastTalk <= BUSY_AFTER || area || Date.now() < busyOff) {
        busyGone();
        return;
      }
      busyDraw(list);
    }).catch(function () {});
  }

  function busyDraw(list) {
    const stick = nearBottom();
    busyGone();
    busyCard = make('div', 'busy-near');
    busyCard.setAttribute('role', 'region');
    busyCard.setAttribute('aria-label', 'Busy nearby');
    const head = make('div', 'busy-head');
    head.appendChild(make('span', 'label', 'Busy nearby'));
    const off = make('button', 'send-to-off', '×');
    off.type = 'button';
    off.setAttribute('aria-label', 'Not now');
    off.addEventListener('click', function () {
      busyOff = Date.now() + 30 * 60000;
      busyGone();
    });
    head.appendChild(off);
    busyCard.appendChild(head);
    list.forEach(function (c) {
      const box = make('div', 'busy-room');
      const top = make('div', 'busy-top');
      const name = make('span', 'busy-name');
      name.appendChild(make('b', null, chName(c.path)));
      name.appendChild(make('span', 'muted small', ' · ' + c.people + ' here'));
      top.appendChild(name);
      const go = make('button', 'btn s soft', 'Write there');
      go.type = 'button';
      go.addEventListener('click', function () { liveFill(c.path + ' '); });
      top.appendChild(go);
      box.appendChild(top);
      c.lines.forEach(function (l) {
        const row = make('div', 'busy-line');
        row.appendChild(make('b', null, l.who + ' '));
        row.appendChild(document.createTextNode(l.text));
        box.appendChild(row);
      });
      busyCard.appendChild(box);
    });
    log.appendChild(busyCard);
    appear(busyCard);
    if (stick) {
      toBottom();
    }
  }

  // when someone last said something here (a message's own time; yours, waiting, now). a new one: the card goes
  new MutationObserver(function (changes) {
    let fresh = false;
    changes.forEach(function (c) {
      Array.prototype.forEach.call(c.addedNodes, function (n) {
        if (n.nodeType !== 1 || n === busyCard) {
          return;
        }
        const at = n.hasAttribute('data-pending') ? Date.now() : Number(n.getAttribute('data-at')) || 0;
        if (at) {
          lastTalk = Math.max(lastTalk, Math.min(at, Date.now()));
          fresh = fresh || Date.now() - at < BUSY_AFTER;
        }
      });
    });
    if (fresh) {
      busyGone();
      startersDraw();
    }
  }).observe(log, {childList: true});
  // the suggestions' row or the tutorial showing: the starters step aside
  new MutationObserver(startersDraw).observe(tray, {attributes: true, attributeFilter: ['hidden']});
  field.addEventListener('input', startersDraw);

  function liveTick() {
    if (!liveOn()) {
      return;
    }
    liveFeed(function (d) {
      liveItems = liveList(d);
      liveFrom = liveItems.length ? liveFrom % liveItems.length : 0;
      liveDraw();
      startersDraw();
    });
    busyCheck();
  }

  function liveStart() {
    clearInterval(liveTicker);
    clearInterval(liveTurner);
    liveTicker = null;
    liveTurner = null;
    if (!liveOn()) {
      return;
    }
    liveTick();
    liveTicker = setInterval(liveTick, LIVE_EVERY);
    liveTurner = setInterval(liveTurn, liveCalm ? LIVE_TURN * 2 : LIVE_TURN);
  }

  document.addEventListener('visibilitychange', liveStart);
  window.addEventListener('idealistic-account', function () {
    if (!session) {
      liveItems = [];
      liveDraw();
      startersDraw();
      busyGone();
    }
    // another account may have another plan
    nearWide = null;
    nearList = [];
    busyAsked = 0;
    liveStart();
  });
  window.addEventListener('idealistic-page', liveStart);
  write.addEventListener('submit', function () { setTimeout(startersDraw, 0); });
  setTimeout(liveStart, 1500);
  // ---------- end of what's on now ----------

  // back on the page after others came in its place: the page's footer as signed in or out, the room's height in it,
  // the newest message (or the part after #). left: said, for when it's back
  let away = false;

  window.addEventListener('idealistic-page', function () {
    if (!here()) {
      away = true;
      return;
    }
    if (!away) {
      return;
    }
    away = false;
    signedView(Boolean(session));
    if (!(location.hash.length > 1 && openPart(location.hash))) {
      select('chat', Boolean(session));
    }
  });

  // ---------- where it starts ----------

  if (session) {
    enter();
  } else {
    signedView(false);
    inviteNote();
  }
  // a link from Iweb or Iapp, sent in an app: its key signs this browser in, once (Iapp's then opens the box that adds
  // the app to the home screen)
  function fromKey() {
    const m = /^#key=([\w-]{40,64})$/.exec(location.hash);
    const app = /[?&]app=1\b/.test(location.search);

    if (!m) {
      return false;
    }
    history.replaceState(null, '', location.pathname);
    post('/web/key', {key: m[1], label: label(), device: device()}).then(function (r) {
      if (r.status === 200) {
        keep({inbox: r.data.inbox, token: r.data.token, email: r.data.email});
        enter();
        select('chat', true);
        if (app) {
          openPart('#install');
        }
        return;
      }
      select('chat', Boolean(session));
      say(false, r.status === 429 ? 'Too many wrong links from here. Try again tomorrow.'
        : 'That link has expired or was used already. Send Iweb in your app for a new one.');
    }).catch(function () {
      say(false, 'That didn\'t work. Send Iweb in your app for a new link.');
    });
    return true;
  }
  fromKey();
  fromProvider(function (text) {
    select('chat', false);
    say(false, text);
  }, function () {
    select('chat', true);
  });
  if (!fromLink()) {
    if (/[?&]u=/.test(location.search)) {
      // an install link from %: its box, open
      openPart('#install');
    } else if (!(location.hash.length > 1 && openPart(location.hash))) {
      select('chat', Boolean(session));
    }
  }
})();
