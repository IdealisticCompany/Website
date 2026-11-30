(function () {
  'use strict';

  // doremi.chat on the web, ours, next to the messaging apps (same account, same commands)
  // the page has two tabs: Guide (what it is, the commands) and Chat. signed out, the Chat tab signs you in: your
  // email gets a code (a one-time password), or a link with it after # (no server ever sees that part), and it's
  // where people writing in their messaging apps turn on notifications (install.js). signed in, it's the chat:
  // messages travel in batches (what you type while one request is out goes together in the next, and each answer
  // brings everything new since your last message), replies and channels arrive live over a socket

  const view = document.querySelector('.dm-chat-view');
  const tabs = document.querySelector('.dm-tabs');
  const guide = document.querySelector('.dm-guide');

  if (!view || !tabs || !guide) {
    return;
  }
  const root = document.documentElement;
  const roomView = view.querySelector('.dm-room-view');
  const signView = view.querySelector('.dm-sign-view');
  const api = (view.querySelector('[data-api]') || view).getAttribute('data-api') || 'https://api.doremi.chat';
  const STORE = 'doremi-web';
  const TAB = 'doremi-tab';
  const BATCH = 20; // the most messages in one request (WEB_BATCH_MAX in the backend)
  let session = load();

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

  // which device and browser this is ("Safari on iPhone"), for /n's list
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

  // ---------- the captcha: only when the backend asks (too many codes, too fast) ----------

  let turnstileLoading = null;

  function captcha(siteKey) {
    if (!siteKey) {
      return Promise.resolve('');
    }
    // the one in what's showing: the sign-in or the chat
    const where = (session ? roomView : signView).querySelector('.chat-captcha');
    const holder = where.querySelector('.chat-turnstile');

    if (!turnstileLoading) {
      turnstileLoading = new Promise(function (resolve) {
        window.onChatTurnstile = resolve;
        const script = document.createElement('script');
        script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=onChatTurnstile';
        script.async = true;
        document.head.appendChild(script);
      });
    }
    return turnstileLoading.then(function () {
      return new Promise(function (resolve) {
        where.hidden = false;
        holder.textContent = '';
        window.turnstile.render(holder, {
          sitekey: siteKey,
          theme: root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light',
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

  // ---------- the tabs: Guide (first, and where you start signed out) and Chat ----------

  let tab = 'guide';

  function select(next, focus) {
    tab = next === 'chat' ? 'chat' : 'guide';
    const chat = tab === 'chat';
    // the conversation takes the whole page; signing in scrolls like any page
    root.classList.toggle('dm-chatting', chat && Boolean(session));
    view.hidden = !chat;
    guide.hidden = chat;
    tabs.querySelectorAll('.dm-tab').forEach(function (b) {
      b.setAttribute('aria-selected', String(b.getAttribute('data-tab') === tab));
    });
    try {
      sessionStorage.setItem(TAB, tab);
    } catch (error) {
      // where it starts next time is the default then
    }
    window.scrollTo(0, 0);

    if (chat && session) {
      log.scrollTop = log.scrollHeight;

      // the keyboard only opens by itself where there's a real one
      if (focus && window.matchMedia('(pointer: fine)').matches) {
        field.focus({preventScroll: true});
      }
    }
    window.dispatchEvent(new Event('resize'));
  }

  tabs.addEventListener('click', function (event) {
    const b = event.target.closest('.dm-tab');

    if (b) {
      select(b.getAttribute('data-tab'), true);
    }
  });

  // the guide's ways in ("Chat on the web", the Web app, "Turn on notifications") open the Chat tab, at their part
  function openPart(hash) {
    select('chat', hash === '#chat');

    if (hash === '#install' && !session) {
      const install = document.getElementById('install');

      if (install) {
        install.scrollIntoView();
      }
    }
  }

  document.addEventListener('click', function (event) {
    const link = event.target.closest ? event.target.closest('a[href]') : null;
    const href = link ? link.getAttribute('href') || '' : '';

    if (/^(\/doremi\.chat\/)?#(chat|sign-in|install)$/.test(href)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      openPart(href.slice(href.indexOf('#')));
    }
  }, true);

  // ---------- signing in (the Chat tab, signed out) ----------

  const sign = signView.querySelector('.chat-sign');
  const emailRow = sign.querySelector('.chat-email-row');
  const codeRow = sign.querySelector('.chat-code-row');
  const emailInput = sign.querySelector('input[name="email"]');
  const codeInput = sign.querySelector('input[name="code"]');
  const again = sign.querySelector('.chat-again');
  const signStatus = sign.querySelector('.chat-status');

  function signSay(text) {
    signStatus.textContent = text;
  }

  function askCode(answer) {
    const email = emailInput.value.trim();

    if (!email) {
      emailInput.focus();
      return;
    }
    signSay('Sending…');
    post('/web/code', {email: email, captcha: answer || undefined}).then(function (r) {
      if (r.status === 200) {
        emailRow.hidden = true;
        codeRow.hidden = false;
        again.hidden = false;
        codeInput.value = '';
        codeInput.focus();
        signSay('We sent a code to ' + email + '. Type it here, or open the link in the email on this browser.');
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
        signSay('We\'ve sent a few emails already. Try again in an hour.');
      } else if (r.data.error === 'email') {
        signSay('That doesn\'t look like an email.');
      } else {
        signSay('We couldn\'t send the email just now. Try again in a minute.');
      }
    }).catch(function () {
      signSay('That didn\'t work. Check your connection and try again.');
    });
  }

  function useCode(email, code, answer) {
    signSay('Signing in…');
    post('/web/session', {email: email, code: code, label: label(), captcha: answer || undefined}).then(function (r) {
      if (r.status === 200) {
        keep({inbox: r.data.inbox, token: r.data.token, email: email});
        signSay('');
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
        codeInput.select();
      }
    }).catch(function () {
      signSay('That didn\'t work. Check your connection and try again.');
    });
  }

  sign.addEventListener('submit', function (event) {
    event.preventDefault();

    if (codeRow.hidden) {
      askCode('');
    } else {
      const code = codeInput.value.replace(/\D/g, '');

      if (code.length === 6) {
        useCode(emailInput.value.trim().toLowerCase(), code, '');
      } else {
        codeInput.focus();
      }
    }
  });

  // the code is 6 digits: signing in starts by itself once they're there (pasted or typed)
  codeInput.addEventListener('input', function () {
    const code = codeInput.value.replace(/\D/g, '').slice(0, 6);
    codeInput.value = code;

    if (code.length === 6) {
      useCode(emailInput.value.trim().toLowerCase(), code, '');
    }
  });

  function showForm(text) {
    codeRow.hidden = true;
    again.hidden = true;
    emailRow.hidden = false;
    signSay(text || '');
  }

  again.addEventListener('click', function () {
    showForm('');
    emailInput.focus();
  });

  // ---------- the conversation (the Chat tab, signed in) ----------

  const room = roomView.querySelector('.chat-room');
  const who = room.querySelector('.chat-who');
  const log = room.querySelector('.chat-log');
  const write = room.querySelector('.chat-write');
  const field = write.querySelector('textarea');
  const roomStatus = room.querySelector('.chat-status');
  const bell = room.querySelector('.chat-bell');
  const out = room.querySelector('.chat-out');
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

    (function copy(from, to) {
      from.childNodes.forEach(function (node) {
        if (node.nodeType === 3) {
          to.appendChild(document.createTextNode(node.textContent));
          return;
        }
        if (node.nodeType !== 1) {
          return;
        }
        const tag = node.tagName.toLowerCase();
        let el = null;

        if (tag === 'b' || tag === 'strong' || tag === 'i' || tag === 'em') {
          el = document.createElement(tag);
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

  function nearBottom() {
    return log.scrollHeight - log.scrollTop - log.clientHeight < 80;
  }

  function bubble(mine) {
    const empty = log.querySelector('.chat-empty');

    if (empty) {
      empty.remove();
    }
    const li = document.createElement('li');
    li.className = 'chat-msg' + (mine ? ' is-mine' : '');
    return li;
  }

  // messages from the backend, in order; each is shown once (an answer and the socket can both bring it)
  function show(list) {
    if (!list || !list.length) {
      return;
    }
    const stick = nearBottom();

    list.forEach(function (m) {
      if (shown.has(m.n)) {
        return;
      }
      shown.add(m.n);
      last = Math.max(last, m.n);
      const li = bubble(m.mine);
      li.title = new Date(m.at).toLocaleString();
      safe(m.html, li);

      if (m.file) {
        const save = document.createElement('button');
        save.type = 'button';
        save.className = 'chat-file';
        save.textContent = 'Save ' + m.file.name;
        save.addEventListener('click', function () {
          const url = URL.createObjectURL(new Blob([m.file.content], {type: 'application/json'}));
          const a = document.createElement('a');
          a.href = url;
          a.download = m.file.name;
          a.click();
          setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
        });
        li.appendChild(document.createElement('br'));
        li.appendChild(save);
      }
      // your own message arrived: its waiting copy goes (one written in another browser has none here)
      const waiting = m.mine ? log.querySelector('.chat-msg.is-pending') : null;

      if (waiting && waiting.textContent === li.textContent) {
        waiting.remove();
      }
      // in order of their numbers, whichever way they came (the socket can bring yours before the answer does)
      li.setAttribute('data-n', m.n);
      let before = null;

      for (const el of log.querySelectorAll('.chat-msg[data-n]')) {
        if (Number(el.getAttribute('data-n')) > m.n) {
          before = el;
          break;
        }
      }
      log.insertBefore(li, before || log.querySelector('.chat-msg.is-pending'));
    });
    if (stick) {
      log.scrollTop = log.scrollHeight;
    }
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
    const batch = queue.slice(0, BATCH);
    post('/web/say', {
      inbox: session.inbox, token: session.token, after: last,
      texts: batch.map(function (q) { return q.text; }), captcha: answer || undefined
    }).then(function (r) {
      sending = false;

      if (r.status === 401) {
        signedOut('You were signed out. Sign in again to carry on.');
        return;
      }
      const sent = r.data.sent || 0;
      queue.splice(0, sent);
      show(r.data.said);
      useHints(r.data.hints);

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
    }).catch(function () {
      sending = false;
      roomSay('Not sent yet: trying again…');
      setTimeout(function () { flush(''); }, 3000);
    });
  }

  write.addEventListener('submit', function (event) {
    event.preventDefault();
    const text = field.value.trim();

    if (!text || !session) {
      return;
    }
    field.value = '';
    grow();
    suggest();
    const li = bubble(true);
    li.classList.add('is-pending');
    li.textContent = text;
    log.appendChild(li);
    log.scrollTop = log.scrollHeight;
    queue.push({text: text.slice(0, 4096)});
    flush('');
  });

  // enter sends, shift + enter is a new line
  field.addEventListener('keydown', function (event) {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      write.requestSubmit();
    }
  });

  function grow() {
    field.style.height = 'auto';
    field.style.height = Math.min(field.scrollHeight, 160) + 'px';
  }

  field.addEventListener('input', grow);

  // ---------- suggestions while typing: commands, and your channels, parties and contacts ----------
  // only while what's typed is one: a command (/), a channel (#), a party (.) or a contact (@), and the word after a
  // command. a regular message (to your discovery, or after a channel's name) gets none. the channels, parties and
  // contacts come with the backend's answers (hints), so they cost no request of their own

  const COMMANDS = [
    ['h', 'help', 'What doremi.chat is, and every command'],
    ['s', 'save', 'Save this discovery and start a new one'],
    ['d', 'delete', 'Back to your discovery, or leave, remove, decline'],
    ['m', 'mute', 'Mute or unmute someone'],
    ['b', 'block', 'Block or unblock someone, or see who you blocked'],
    ['r', 'requests', 'Who can send you requests'],
    ['n', 'notifications', 'Notifications: off or on, and how close'],
    ['o', 'opt', 'Whether others\' /ai and /deep read your messages'],
    ['e', 'email', 'Your email'],
    ['x', 'export', 'A copy of everything we keep about you'],
    ['q', 'quit', 'Delete your account']
  ];
  let hints = {channels: [], parties: [], contacts: [], requests: [], discovery: false};
  let quiet = false; // escape: none until the next keystroke
  const tray = document.createElement('div');
  tray.className = 'chat-hints';
  tray.hidden = true;
  tray.setAttribute('role', 'listbox');
  tray.setAttribute('aria-label', 'Suggestions');
  write.parentNode.insertBefore(tray, write);

  function useHints(h) {
    if (h && typeof h === 'object') {
      hints = {
        channels: h.channels || [], parties: h.parties || [], contacts: h.contacts || [],
        requests: h.requests || [], discovery: Boolean(h.discovery)
      };
      suggest();
    }
  }

  // after a live message, its news (a new channel, a party, a contact) in one quiet request, not one per message
  let hintsTimer = null;

  function refreshHints() {
    clearTimeout(hintsTimer);
    hintsTimer = setTimeout(function () {
      if (session) {
        post('/web/hints', {inbox: session.inbox, token: session.token}).then(function (r) {
          if (r.status === 200) {
            useHints(r.data.hints);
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

  const channelHints = function (prefix) {
    return hints.channels.map(function (c) { return {text: '#' + c.name, about: people(c)}; })
      .concat([{text: '#', about: 'Your channels'}]);
  };
  const partyHints = function () {
    return hints.parties.map(function (p) { return {text: '.' + p.name, about: p.owner ? 'your party' : 'a party you\'re in'}; })
      .concat([{text: '.', about: 'Your parties'}]);
  };
  const contactHints = function () {
    return hints.contacts.map(function (c) { return {text: '@' + c.handle, about: 'a contact'}; })
      .concat([{text: '@', about: 'Your contacts'}]);
  };
  const requestHints = function () {
    return hints.requests.map(function (q) { return {text: q.seat, about: 'asked to be your contact' + (q.channel ? ' in #' + q.channel : '')}; });
  };

  // what can follow a command
  function argumentsOf(cmd) {
    switch (cmd) {
      case 'd':
        return channelHints().filter(function (h) { return h.text !== '#'; })
          .concat(partyHints().filter(function (h) { return h.text !== '.'; }), requestHints());
      case 'm':
      case 'b':
        return contactHints().filter(function (h) { return h.text !== '@'; });
      case 'r':
        return [{text: 'all', about: 'anyone'}, {text: 'contacts', about: 'only your contacts'}, {text: 'nobody', about: 'no one'}];
      case 's':
        return [{text: 'list', about: 'your saved discoveries'}];
      case 'n':
        return [{text: '70', about: 'reach you from 70% match'}];
      case 'x':
        return contactHints().concat(partyHints(), channelHints()).filter(function (h) { return h.text.length > 1; });
      default:
        return [];
    }
  }

  function commandOf(word) {
    const w = word.toLowerCase();

    for (const c of COMMANDS) {
      if (w === c[0] || w === c[1]) {
        return c[0];
      }
    }
    return '';
  }

  function matches(list, typed, keep) {
    const t = typed.toLowerCase();
    return list.filter(function (h) {
      return h.text.toLowerCase().indexOf(t) === 0 && (keep || h.text.toLowerCase() !== t);
    });
  }

  function suggestionsFor(text) {
    // one word, or a command and the start of its second
    const m = /^(\S+)(?: (\S*))?$/.exec(text);

    if (!m || /\n/.test(text)) {
      return [];
    }
    const first = m[1];
    const second = m[2];
    const lead = first.charAt(0);

    if (lead === '/') {
      if (second === undefined) {
        const typed = first.slice(1).toLowerCase();
        return COMMANDS.filter(function (c) {
          return c[0].indexOf(typed) === 0 || c[1].indexOf(typed) === 0;
        }).filter(function (c) {
          return typed !== c[0] && typed !== c[1];
        }).map(function (c) {
          return {text: '/' + c[0], about: c[2], more: argumentsOf(c[0]).length > 0};
        });
      }
      return matches(argumentsOf(commandOf(first.slice(1))), second, false);
    }
    if (second !== undefined) {
      // a channel's name and then a message: just a message
      return [];
    }
    if (lead === '#') {
      return matches(channelHints(), first, false);
    }
    if (lead === '.' && !/^\.{2,}/.test(first)) {
      return matches(partyHints(), first, false);
    }
    if (lead === '@') {
      return matches(contactHints(), first, false);
    }
    return [];
  }

  function suggest() {
    const list = quiet || !session ? [] : suggestionsFor(field.value).slice(0, 8);
    tray.textContent = '';
    list.forEach(function (h) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chat-hint';
      b.setAttribute('role', 'option');
      const code = document.createElement('code');
      code.textContent = h.text;
      const about = document.createElement('span');
      about.textContent = h.about;
      b.appendChild(code);
      b.appendChild(about);
      b.addEventListener('mousedown', function (event) {
        event.preventDefault(); // the field keeps its focus (and the keyboard stays up)
      });
      b.addEventListener('click', function () {
        take(h);
      });
      tray.appendChild(b);
    });
    tray.hidden = list.length === 0;
  }

  // a suggestion taken: it replaces the word being typed, with a space after it (a command's options show next)
  function take(h) {
    const m = /^(\S+) (\S*)$/.exec(field.value);
    field.value = (m && m[1].charAt(0) === '/' ? m[1] + ' ' : '') + h.text + ' ';
    quiet = false;
    grow();
    field.focus({preventScroll: true});
    suggest();
  }

  field.addEventListener('input', function () {
    quiet = false;
    suggest();
  });

  field.addEventListener('keydown', function (event) {
    if (tray.hidden) {
      return;
    }
    if (event.key === 'Tab' && !event.shiftKey) {
      event.preventDefault();
      const first = suggestionsFor(field.value)[0];

      if (first) {
        take(first);
      }
    } else if (event.key === 'Escape') {
      quiet = true;
      suggest();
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
        show(JSON.parse(event.data).said);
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

  // ---------- notifications on this browser, signed in: the bell, no link needed ----------

  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent)
    || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const homeScreen = window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
  const canPush = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

  function deviceId() {
    let id = null;

    try {
      id = localStorage.getItem('idealistic-device');
    } catch (error) {
      id = null;
    }
    if (!id) {
      id = Array.from(crypto.getRandomValues(new Uint8Array(12)), function (b) {
        return b.toString(16).padStart(2, '0');
      }).join('');
      try {
        localStorage.setItem('idealistic-device', id);
      } catch (error) {
        // a new id next time: it only adds another browser to /n's list
      }
    }
    return id;
  }

  function key(text) {
    const s = atob(text.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((text.length + 3) % 4));
    return Uint8Array.from(s, function (c) { return c.charCodeAt(0); });
  }

  // in the panel, notifications and signing out sit with its back and ✕ buttons, looking like them (preview.js
  // draws them, and a click comes back here)
  const inPanel = root.classList.contains('embedded');

  function lendButtons() {
    if (!inPanel) {
      return;
    }
    room.querySelector('.chat-head').classList.add('is-lent');
    window.parent.postMessage({type: 'preview-actions', actions: session ? [
      {id: 'bell', label: bell.getAttribute('aria-label'), svg: bell.innerHTML, on: bell.classList.contains('is-on')},
      {id: 'out', label: 'Sign out' + (session.email ? ' (' + session.email + ')' : ''), svg: out.innerHTML}
    ] : []}, location.origin);
  }

  if (inPanel) {
    window.addEventListener('message', function (event) {
      if (event.source !== window.parent || event.origin !== location.origin || !event.data
        || event.data.type !== 'preview-action') {
        return;
      }
      if (event.data.id === 'bell') {
        bell.click();
      } else if (event.data.id === 'out') {
        out.click();
      }
    });
    // leaving (another page): they go too
    window.addEventListener('pagehide', function () {
      window.parent.postMessage({type: 'preview-actions', actions: []}, location.origin);
    });
  }

  function bellState() {
    bell.classList.toggle('is-on', canPush && Notification.permission === 'granted' && Boolean(session && session.push));
    lendButtons();
  }

  bell.addEventListener('click', async function () {
    if (!session) {
      return;
    }
    select('chat', false);

    if (apple && !homeScreen) {
      roomSay('On iPhone and iPad, notifications come from the Home Screen: tap Share, then Add to Home Screen, and open doremi.chat from there.');
      return;
    }
    if (!canPush) {
      roomSay('This browser can\'t show notifications.');
      return;
    }
    roomSay('Turning notifications on…');
    try {
      const reg = await navigator.serviceWorker.register('/doremi.chat/sw.js', {scope: '/doremi.chat/'});
      await navigator.serviceWorker.ready;

      if (await Notification.requestPermission() !== 'granted') {
        roomSay('Notifications are blocked here. Allow them in the browser\'s settings and try again.');
        return;
      }
      const res = await fetch(api + '/push/key');

      if (!res.ok) {
        throw new Error('key');
      }
      const old = await reg.pushManager.getSubscription();

      if (old) {
        await old.unsubscribe();
      }
      const sub = await reg.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: key(await res.text())});
      const r = await post('/web/push', {inbox: session.inbox, token: session.token, sub: sub.toJSON(), device: deviceId(), label: label()});

      if (r.status === 401) {
        signedOut('You were signed out. Sign in again to carry on.');
        return;
      }
      if (r.status !== 200) {
        throw new Error('push');
      }
      keep(Object.assign({}, session, {push: true}));
      bellState();
      roomSay('');
    } catch (error) {
      roomSay('That didn\'t work. Try again in a moment.');
    }
  });

  // ---------- in and out ----------

  // signed in: the Chat tab is the conversation
  function enter() {
    signView.hidden = true;
    roomView.hidden = false;
    who.textContent = session.email || '';
    root.classList.toggle('dm-chatting', tab === 'chat');
    bellState();
    connect();
    // the conversation so far, in one request (the socket brings the rest)
    post('/web/history', {inbox: session.inbox, token: session.token, after: last}).then(function (r) {
      if (r.status === 401) {
        signedOut('You were signed out. Sign in again to carry on.');
        return;
      }
      show(r.data.said);
      useHints(r.data.hints);
      log.scrollTop = log.scrollHeight;
    }).catch(function () {
      // the socket catches up when it connects
    });
  }

  // signed out (here, or the session ran out): the Chat tab signs in again, saying why
  function signedOut(text) {
    keep(null);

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
    roomView.hidden = true;
    signView.hidden = false;
    root.classList.remove('dm-chatting');
    lendButtons();
    showForm(text);
  }

  out.addEventListener('click', function () {
    if (session) {
      post('/web/out', {inbox: session.inbox, token: session.token}).catch(function () {});
    }
    signedOut('Signed out.');
    select('chat', false);
  });

  // the email's link: #email=...&code=... signs this browser in, then leaves the address
  function fromLink() {
    const link = new URLSearchParams(location.hash.slice(1));
    const email = (link.get('email') || '').toLowerCase();
    const code = link.get('code') || '';

    if (!email || !/^\d{6}$/.test(code)) {
      return false;
    }
    history.replaceState(null, '', location.pathname + location.search);
    window.dispatchEvent(new Event('urlchange'));
    select('chat', false);

    if (session && session.email === email) {
      return true;
    }
    if (session) {
      signedOut('');
    }
    emailInput.value = email;
    emailRow.hidden = true;
    codeRow.hidden = false;
    codeInput.value = code;
    useCode(email, code, '');
    return true;
  }

  // pasted into a page that's already open (the installed app)
  window.addEventListener('hashchange', function () {
    if (!fromLink() && /^#(chat|sign-in|install)$/.test(location.hash)) {
      openPart(location.hash);
    }
  });

  // ---------- where it starts ----------

  if (session) {
    enter();
  } else {
    signView.hidden = false;
    roomView.hidden = true;
  }
  if (!fromLink()) {
    let first = session ? 'chat' : 'guide';

    try {
      first = sessionStorage.getItem(TAB) || first;
    } catch (error) {
      // the default
    }
    const hash = location.hash;
    const part = hash.length > 1 ? document.getElementById(decodeURIComponent(hash.slice(1))) : null;

    if (/^#(chat|sign-in|install)$/.test(hash) || /[?&]u=/.test(location.search)) {
      // a way in asked for (an install link from /n, Sign in, Turn on notifications)
      openPart(/[?&]u=/.test(location.search) ? '#install' : hash);
    } else if (part && guide.contains(part)) {
      // a part of the guide (doremi.chat#commands)
      select('guide', false);
      part.scrollIntoView();
    } else {
      select(first, true);
    }
  }
})();
