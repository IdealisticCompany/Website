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

  function pictures(urls) {
    const box = document.createElement('span');
    box.className = 'chat-images';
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
      img.addEventListener('load', function () {
        if (nearBottom()) {
          log.scrollTop = log.scrollHeight;
        }
      });
      a.appendChild(img);
      box.appendChild(a);
    });
    return box;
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

      // photos sent with it (yours, or someone's in a channel or party): each opens in full in a new tab
      if (m.images && m.images.length) {
        li.appendChild(pictures(m.images));
      }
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
    // their photos go up first (each its own request, the bytes as they are), then the messages in one batch
    Promise.all(batch.map(prepare)).then(function () {
      // a message left with nothing (its only photos refused): it goes, and so does its waiting copy
      const empty = batch.filter(function (q) { return !q.text && !(q.ids && q.ids.length); });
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
        texts: batch.map(function (q) { return q.ids && q.ids.length ? {text: q.text, images: q.ids} : q.text; }),
        captcha: answer || undefined
      });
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
    }).catch(function (error) {
      sending = false;

      if (error && error.out) {
        signedOut('You were signed out. Sign in again to carry on.');
        return;
      }
      if (error && error.wait) {
        roomSay('That\'s a lot of photos: the rest go in ' + minutes(error.wait) + '.');
        setTimeout(function () { flush(''); }, error.wait * 1000);
        return;
      }
      roomSay('Not sent yet: trying again…');
      setTimeout(function () { flush(''); }, 3000);
    });
  }

  // a message's photos, uploaded once (a retry doesn't upload them again)
  function prepare(q) {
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
    const urls = attached.map(function (a) { return a.url; });
    attached = [];
    showAttached();
    field.value = '';
    grow();
    suggest();
    const li = bubble(true);
    li.classList.add('is-pending');
    li.textContent = text;

    if (urls.length) {
      li.appendChild(pictures(urls));
    }
    log.appendChild(li);
    log.scrollTop = log.scrollHeight;
    queue.push({text: text.slice(0, 4096), files: files.length ? files : null, el: li});
    buttons();
    flush('');
  });

  // ---------- photos: up to 3 with a message (the paperclip, pasting, or dropping them on the chat) ----------

  const attach = write.querySelector('.chat-attach');
  const picker = write.querySelector('.chat-files');
  const mic = write.querySelector('.chat-mic');
  const send = write.querySelector('.chat-send');
  const MAX_PHOTOS = 3;
  let attached = []; // {file, url}
  const strip = document.createElement('div');
  strip.className = 'chat-attached';
  strip.hidden = true;
  write.parentNode.insertBefore(strip, write);

  function showAttached() {
    strip.textContent = '';
    attached.forEach(function (a, i) {
      const item = document.createElement('span');
      item.className = 'chat-thumb';
      const img = document.createElement('img');
      img.src = a.url;
      img.alt = 'Photo ' + (i + 1);
      const drop = document.createElement('button');
      drop.type = 'button';
      drop.className = 'chat-thumb-x';
      drop.setAttribute('aria-label', 'Remove photo ' + (i + 1));
      drop.textContent = '×';
      drop.addEventListener('click', function () {
        URL.revokeObjectURL(a.url);
        attached.splice(attached.indexOf(a), 1);
        showAttached();
        buttons();
      });
      item.appendChild(img);
      item.appendChild(drop);
      strip.appendChild(item);
    });
    strip.hidden = attached.length === 0;
    attach.disabled = attached.length >= MAX_PHOTOS;
  }

  // smaller before it goes: at most 1600px on its longest side, a JPEG (a small one goes as it is)
  function shrink(file) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
      return Promise.resolve(null);
    }
    return createImageBitmap(file).then(function (bmp) {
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
    const files = Array.from((event.clipboardData && event.clipboardData.files) || []);

    if (files.some(function (f) { return /^image\//.test(f.type); })) {
      event.preventDefault();
      addPhotos(files);
    }
  });

  roomView.addEventListener('dragover', function (event) {
    if (event.dataTransfer && Array.from(event.dataTransfer.types || []).indexOf('Files') !== -1) {
      event.preventDefault();
    }
  });

  roomView.addEventListener('drop', function (event) {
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
    send.hidden = Boolean(Speech) && (nothing || Boolean(listening));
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
      grow();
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
      mic.classList.remove('is-on');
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
    mic.classList.add('is-on');
    mic.setAttribute('aria-label', 'Stop dictating');
    buttons();
  });

  field.addEventListener('input', buttons);
  buttons();

  // enter sends (or takes the suggestion picked with the arrows), shift + enter is a new line
  field.addEventListener('keydown', function (event) {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault();

      if (!takePicked()) {
        write.requestSubmit();
      }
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
  let shownList = []; // the suggestions in the row now
  let picked = -1; // the one the arrows are on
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

  const ALSO = {deny: 'd', decline: 'd', notify: 'n'};

  function commandOf(word) {
    const w = word.toLowerCase();

    for (const c of COMMANDS) {
      if (w === c[0] || w === c[1]) {
        return c[0];
      }
    }
    return ALSO[w] || '';
  }

  function matches(list, typed, keep) {
    const t = typed.toLowerCase();
    return list.filter(function (h) {
      return h.text.toLowerCase().indexOf(t) === 0 && (keep || h.text.toLowerCase() !== t);
    });
  }

  // a whole command typed (/d, /delete): what it does in each of its forms, then what it can take
  const FORMS = {
    h: [['', 'What doremi.chat is, and every command']],
    s: [['', 'Save this discovery and start a new one'], ['list', 'Your saved discoveries'], ['2', 'Back to saved discovery 2']],
    d: [['', 'Back to your discovery']],
    m: [['re', 'Mute or unmute someone here, by their seat']],
    b: [['', 'Who you blocked'], ['re', 'Block or unblock someone here, by their seat']],
    r: [['', 'Who can send you requests now']],
    n: [['', 'Notifications off, or back on'], ['70', 'Messages reach you from 70% match']],
    o: [['', 'Switch whether others\' /ai and /deep read your messages']],
    e: [['you@example.com', 'Change your email'], ['123456', 'Confirm with the code from your email']],
    x: [['', 'A copy of everything we keep about you']],
    q: [['', 'Delete your account (you confirm first)']]
  };

  function formsOf(cmd) {
    const forms = (FORMS[cmd] || []).map(function (f) {
      return {text: '/' + cmd + (f[0] ? ' ' + f[0] : ''), about: f[1], whole: true};
    });
    const taken = forms.map(function (f) { return f.text; });
    return forms.concat(argumentsOf(cmd).map(function (a) {
      return {text: '/' + cmd + ' ' + a.text, about: a.about, whole: true};
    }).filter(function (f) { return taken.indexOf(f.text) === -1; }));
  }

  // nothing typed yet: where to start
  const STARTERS = [
    {text: '/', about: 'Commands', open: true},
    {text: '#', about: 'Your channels', open: true},
    {text: '.', about: 'Your parties', open: true},
    {text: '@', about: 'Your contacts', open: true}
  ];

  function suggestionsFor(text) {
    if (text === '') {
      return STARTERS;
    }
    // one word, or a command and the start of its second
    const m = /^(\S+)(?: (\S*))?$/.exec(text);

    if (!m || /\n/.test(text)) {
      return [];
    }
    const first = m[1];
    const second = m[2];
    const lead = first.charAt(0);

    if (lead === '/') {
      const typed = first.slice(1).toLowerCase();
      const whole = commandOf(typed);

      if (second === undefined) {
        // the command itself typed out: its forms; otherwise the commands it could become
        if (whole) {
          return formsOf(whole);
        }
        return COMMANDS.filter(function (c) {
          return c[0].indexOf(typed) === 0 || c[1].indexOf(typed) === 0;
        }).map(function (c) {
          return {text: '/' + c[0], about: c[2]};
        });
      }
      return matches(argumentsOf(whole), second, true);
    }
    if (second !== undefined) {
      // a channel's name and then a message: just a message
      return [];
    }
    // the bare sign lists them all; a name typed out in full still says what it is
    if (lead === '#') {
      return matches(channelHints(), first, first !== '#');
    }
    if (lead === '.' && !/^\.{2,}/.test(first)) {
      return matches(partyHints(), first, first !== '.');
    }
    if (lead === '@') {
      return matches(contactHints(), first, first !== '@');
    }
    return [];
  }

  function suggest() {
    // all of them: the row scrolls sideways to the last one
    const list = quiet || !session ? [] : suggestionsFor(field.value);
    shownList = list;
    picked = -1;
    tray.textContent = '';
    tray.scrollLeft = 0;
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
  // a starter (/, #, . or @) goes in as it is, its list opens; a whole form replaces what's typed; anything else
  // replaces the word being typed. a space after them, for what comes next
  function take(h) {
    const m = /^(\S+) (\S*)$/.exec(field.value);

    if (h.open) {
      field.value = h.text;
    } else if (h.whole) {
      field.value = h.text + ' ';
    } else {
      field.value = (m && m[1].charAt(0) === '/' ? m[1] + ' ' : '') + h.text + ' ';
    }
    quiet = false;
    grow();
    field.focus({preventScroll: true});
    suggest();
  }

  field.addEventListener('input', function () {
    quiet = false;
    suggest();
  });

  // the arrows walk along the row (left and up back, right and down on), it scrolls to keep the picked one in view
  function pick(index) {
    const chips = tray.querySelectorAll('.chat-hint');

    if (!chips.length) {
      return;
    }
    picked = (index + chips.length) % chips.length;
    chips.forEach(function (c, i) {
      c.classList.toggle('is-picked', i === picked);
      c.setAttribute('aria-selected', String(i === picked));
    });
    chips[picked].scrollIntoView({block: 'nearest', inline: 'nearest'});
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

  // a mouse wheel scrolls the row sideways too
  tray.addEventListener('wheel', function (event) {
    if (Math.abs(event.deltaY) > Math.abs(event.deltaX) && tray.scrollWidth > tray.clientWidth) {
      event.preventDefault();
      tray.scrollLeft += event.deltaY;
    }
  }, {passive: false});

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
    attached.forEach(function (a) { URL.revokeObjectURL(a.url); });
    attached = [];
    showAttached();

    if (listening) {
      listening.stop();
    }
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
