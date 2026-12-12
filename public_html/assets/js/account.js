(function () {
  'use strict';

  // your account, its own page (the person at the top): signed out, it signs you in, with your email or
  // without one (that account is deleted after 24 hours, and the page counts down). signed in, it's everything
  // about the account: your email, your username, your data, signing out and deleting it. the chat is for chatting

  const view = document.getElementById('you-page');

  if (!view) {
    return;
  }
  const api = view.getAttribute('data-api') || 'https://api.doremi.chat';
  const STORE = 'doremi-web'; // the same sign-in as the chat's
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

  function $(id) {
    return document.getElementById(id);
  }

  function minutes(seconds) {
    return seconds >= 120 ? Math.ceil(seconds / 60) + ' minutes' : seconds + ' seconds';
  }

  // this browser's name in the account's list of sign-ins (Safari on iPhone)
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

  // a captcha, only when the backend asks for one (too many tries from here)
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
        window.onYouTurnstile = function () {
          resolve(true);
        };
        const script = document.createElement('script');
        script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=onYouTurnstile';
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

  // 23:59:59, what's left of a day
  function clock(ms) {
    const s = Math.max(0, Math.floor(ms / 1000));
    const two = function (n) { return (n < 10 ? '0' : '') + n; };
    return two(Math.floor(s / 3600)) + ':' + two(Math.floor(s / 60) % 60) + ':' + two(s % 60);
  }

  // ---------- signed in or out: what shows ----------

  function showSigned(on) {
    view.querySelectorAll('[data-in]').forEach(function (el) { el.hidden = !on; });
    view.querySelectorAll('[data-out]').forEach(function (el) { el.hidden = on; });
  }

  // ---------- signing in: an email and its code, or no email at all ----------

  const sign = $('you-sign');
  const emailInput = $('you-email-in');
  const codeInput = $('you-code-in');
  const signStatus = $('you-sign-status');
  const again = $('you-again');
  let checking = false;

  function askCode(answer) {
    const email = emailInput.value.trim();

    if (!email) {
      emailInput.focus();
      return;
    }
    post('/web/code', {email: email, captcha: answer || undefined, device: device()}).then(function (r) {
      if (r.status === 200) {
        emailInput.hidden = true;
        codeInput.hidden = false;
        again.hidden = false;
        codeInput.value = '';
        codeInput.focus();
        signStatus.textContent = 'I emailed ' + email + '. Click the link in it, or paste the link or its code here.';
      } else if (r.status === 429 && r.data.captcha) {
        signStatus.textContent = 'One quick check first.';
        captcha(r.data.captcha).then(function (a) {
          if (a) {
            askCode(a);
          }
        });
      } else if (r.status === 429 && r.data.wait) {
        signStatus.textContent = 'Too many tries from here. Try again in ' + minutes(r.data.wait) + '.';
      } else if (r.status === 429) {
        signStatus.textContent = 'I\'ve sent a few emails already. Try again in an hour.';
      } else if (r.data.error === 'email') {
        signStatus.textContent = 'That doesn\'t look like an email. Try again.';
      } else if (r.data.error === 'closed') {
        signStatus.textContent = 'That email can\'t be used on doremi.chat: an account with it was closed for breaking the rules.';
      } else if (r.data.error === 'throwaway') {
        signStatus.textContent = 'Use your own email here, not a throwaway one.';
      } else {
        signStatus.textContent = 'I couldn\'t send the email just now. Try again in a minute.';
      }
    }).catch(function () {
      signStatus.textContent = 'That didn\'t work. Check your connection and try again.';
    });
  }

  function useCode(email, code, answer) {
    if (checking) {
      return;
    }
    checking = true;
    codeInput.value = '';
    post('/web/session', {email: email, code: code, label: label(), captcha: answer || undefined, device: device()}).then(function (r) {
      checking = false;

      if (r.status === 200) {
        keep({inbox: r.data.inbox, token: r.data.token, email: email});
        signStatus.textContent = '';
        enter();
      } else if (r.status === 429 && r.data.captcha) {
        signStatus.textContent = 'One quick check first.';
        captcha(r.data.captcha).then(function (a) {
          if (a) {
            useCode(email, code, a);
          }
        });
      } else if (r.status === 429) {
        signStatus.textContent = 'Too many wrong codes from here. Try again in ' + minutes(r.data.wait || 600) + '.';
      } else {
        signStatus.textContent = 'That code doesn\'t match, or it ran out. Check the latest email, or send a new code.';
        codeInput.focus();
      }
    }).catch(function () {
      checking = false;
      signStatus.textContent = 'That didn\'t work. Check your connection and try again.';
    });
  }

  // the code: its 6 digits, or the email's link pasted whole (…#email=…&code=123456)
  function codeOf(typed) {
    const link = /[#&?]code=(\d{6})(?!\d)/.exec(typed);
    return link ? link[1] : typed.replace(/\D/g, '').slice(0, 6);
  }

  sign.addEventListener('submit', function (event) {
    event.preventDefault();

    if (codeInput.hidden) {
      askCode('');
      return;
    }
    const code = codeOf(codeInput.value);

    if (code.length === 6) {
      useCode(emailInput.value.trim().toLowerCase(), code, '');
    } else {
      codeInput.focus();
    }
  });

  codeInput.addEventListener('input', function () {
    const code = codeOf(codeInput.value);
    codeInput.value = code;

    if (code.length === 6) {
      useCode(emailInput.value.trim().toLowerCase(), code, '');
    }
  });

  again.addEventListener('click', function () {
    codeInput.hidden = true;
    again.hidden = true;
    emailInput.hidden = false;
    emailInput.value = '';
    signStatus.textContent = 'Which email, then?';
    emailInput.focus();
  });

  // no email: an account right away, deleted after 24 hours unless an email comes
  function startGuest(answer) {
    post('/web/guest', {label: label(), captcha: answer || undefined, device: device()}).then(function (r) {
      if (r.status === 200) {
        keep({inbox: r.data.inbox, token: r.data.token, email: ''});
        signStatus.textContent = '';
        enter();
      } else if (r.status === 429 && r.data.captcha) {
        signStatus.textContent = 'One quick check first.';
        captcha(r.data.captcha).then(function (a) {
          if (a) {
            startGuest(a);
          }
        });
      } else if (r.status === 429) {
        signStatus.textContent = 'Too many new accounts from here. Try again in ' + minutes(r.data.wait || 600) + '.';
      } else {
        signStatus.textContent = 'That didn\'t work. Try again in a moment.';
      }
    }).catch(function () {
      signStatus.textContent = 'That didn\'t work. Check your connection and try again.';
    });
  }

  $('you-guest').addEventListener('click', function () {
    startGuest('');
  });

  // ---------- signed in: the account ----------

  const emailLine = $('you-email');
  const left = $('you-left');
  const leftClock = $('you-clock');
  const keepForm = $('you-keep');
  const keepEmail = $('you-keep-email');
  const keepCode = $('you-keep-code');
  const keepStatus = $('you-keep-status');
  let ticking = null;

  // no email: the clock runs to the account's end, a second at a time
  function countdown(until) {
    clearInterval(ticking);
    left.hidden = !until;

    if (!until) {
      return;
    }
    const tick = function () {
      const rest = until - Date.now();
      leftClock.textContent = clock(rest);

      if (rest <= 0) {
        clearInterval(ticking);
        signedOut('24 hours without an email: that account is deleted. Sign in with your email, or start again without one.');
      }
    };
    tick();
    ticking = setInterval(tick, 1000);
  }

  function enter() {
    showSigned(true);
    emailLine.textContent = session.email || 'none yet';
    open();
  }

  function signedOut(text) {
    clearInterval(ticking);
    keep(null);
    showSigned(false);
    codeInput.hidden = true;
    again.hidden = true;
    emailInput.hidden = false;
    signStatus.textContent = text || '';
  }

  // what the account is now: its email, the clock, the username, what there is to download
  function open(said) {
    quitConfirm.hidden = true;
    outConfirm.hidden = true;
    dataStatus.textContent = 'Looking…';
    post('/web/data', {inbox: session.inbox, token: session.token}).then(function (r) {
      if (r.status === 401) {
        signedOut('You were signed out. Sign in again to see your account.');
        return;
      }
      if (r.data.email !== undefined) {
        emailLine.textContent = r.data.email || 'none yet';

        if (r.data.email !== session.email) {
          session.email = r.data.email;
          keep(session);
        }
      }
      // which of their accounts this sign-in is (switched, or back to the first when one was deleted): the chat follows
      if (r.data.username && session.as !== r.data.username) {
        session.as = r.data.username;
        keep(session);
      }
      countdown(r.data.email ? 0 : r.data.expires);
      // when it's deleted without an email: said when signing out, and how long this browser can come back to it
      if (session.expires !== (r.data.email ? 0 : r.data.expires || 0)) {
        session.expires = r.data.email ? 0 : r.data.expires || 0;
        keep(session);
      }
      mailNow = Boolean(r.data.email);
      fillLists(r.data);
      showName(r.data);
      showStanding(r.data.standing);
      showMail(r.data);
      showProfile(r.data);
      showNames(r.data.rentals || []);
      showSaved(r.data.saved || []);
      showAccounts(said);
    }).catch(function () {
      dataStatus.textContent = 'That didn\'t work. Check your connection and try again.';
    });
  }

  // keeping it: an email, then its code (or the link in it, clicked)
  keepForm.addEventListener('submit', function (event) {
    event.preventDefault();

    if (keepCode.hidden) {
      const email = keepEmail.value.trim();

      if (!email) {
        keepEmail.focus();
        return;
      }
      post('/web/email', {inbox: session.inbox, token: session.token, email: email}).then(function (r) {
        if (r.status === 401) {
          signedOut('You were signed out.');
        } else if (r.status !== 200) {
          keepStatus.textContent = 'That doesn\'t look like an email. Try again.';
        } else if (r.data.result === 'has') {
          open();
        } else {
          keepEmail.hidden = true;
          keepCode.hidden = false;
          keepCode.focus();
          keepStatus.textContent = 'I emailed ' + email + '. Paste its code or link here, or click the link in it.';
        }
      }).catch(function () {
        keepStatus.textContent = 'That didn\'t work. Check your connection and try again.';
      });
      return;
    }
    const code = codeOf(keepCode.value);

    if (code.length !== 6) {
      keepCode.focus();
      return;
    }
    post('/web/email', {inbox: session.inbox, token: session.token, code: code}).then(function (r) {
      if (r.data.result === 'done') {
        keepStatus.textContent = '';
        keepCode.value = '';
        keepCode.hidden = true;
        keepEmail.hidden = false;
        // kept, or (that email had an account) this one is gone and this browser signs in with the email
        open();
      } else {
        keepStatus.textContent = 'That code doesn\'t match, or it ran out. Check the latest email.';
      }
    }).catch(function () {
      keepStatus.textContent = 'That didn\'t work. Check your connection and try again.';
    });
  });

  // signing out asks first
  const outConfirm = $('you-out-confirm');

  $('you-out').addEventListener('click', function () {
    // without an email: when it's deleted, and that this browser keeps it till then
    $('you-out-note').textContent = session && !session.email && session.expires > Date.now()
      ? 'Without an email, this account is deleted on ' + when(session.expires) + '. Until then, this browser remembers it, so you can continue where you left off.'
      : 'Your chat stays as it is.';
    outConfirm.hidden = !outConfirm.hidden;
  });
  $('you-out-no').addEventListener('click', function () {
    outConfirm.hidden = true;
  });
  $('you-out-yes').addEventListener('click', function () {
    if (session) {
      // this browser's notifications stop with it (site.js keeps which browser it is)
      let device = '';

      try {
        device = localStorage.getItem('idealistic-device') || '';
      } catch (error) {
        // none
      }
      const kept = !session.email && session.expires > Date.now();

      post('/web/out', {inbox: session.inbox, token: session.token, device: device, keep: kept || undefined}).catch(function () {});

      if (kept) {
        window.idealisticResume.keep(session);
        signedOut('Signed out. This browser remembers the account until ' + when(session.expires) + '.');
        showResume();
        return;
      }
    }
    signedOut('Signed out.');
  });

  // ---------- continuing an account without an email, signed out on this browser ----------

  function showResume() {
    const r = window.idealisticResume.get();

    $('you-resume').hidden = !r || Boolean(session);
    if (r) {
      $('you-resume-when').textContent = 'Deleted on ' + when(r.until) + ', unless you add your email.';
    }
  }

  $('you-resume-go').addEventListener('click', function () {
    const r = window.idealisticResume.take();

    if (r) {
      keep({inbox: r.inbox, token: r.token, email: '', expires: r.until});
      signStatus.textContent = '';
      $('you-resume').hidden = true;
      enter();
    }
  });
  $('you-resume-forget').addEventListener('click', function () {
    const r = window.idealisticResume.take();

    // forgotten here: signed out for good too
    if (r) {
      post('/web/out', {inbox: r.inbox, token: r.token}).catch(function () {});
    }
    showResume();
  });
  showResume();

  // ---------- your username ----------

  const nameNow = $('name-now');
  const nameForm = $('name-form');
  const nameNew = $('name-new');
  const nameStatus = $('name-status');

  function showName(index) {
    nameNow.textContent = index.username || 'none yet';
    nameNew.disabled = !index.canName;
    nameForm.querySelector('button').disabled = !index.canName;
    $('name-plan').hidden = Boolean(index.canName);
    nameStatus.textContent = '';
  }

  nameForm.addEventListener('submit', function (event) {
    event.preventDefault();
    const name = nameNew.value.trim().replace(/^@/, '');

    if (!name) {
      nameNew.focus();
      return;
    }
    post('/web/username', {inbox: session.inbox, token: session.token, name: name}).then(function (r) {
      const said = {
        done: 'Done: you\'re @' + name.toLowerCase() + ' now.',
        taken: 'Someone has that one already.',
        plan: 'Choosing your own comes with any plan.',
        invalid: 'Letters, numbers and _, 2 to 30, starting with a letter.',
        refused: 'That name isn\'t allowed here.'
      };
      nameStatus.textContent = said[r.data.result] || 'That didn\'t work. Try again in a moment.';

      if (r.data.result === 'done') {
        nameNow.textContent = '@' + name.toLowerCase();
        nameNew.value = '';
      }
    }).catch(function () {
      nameStatus.textContent = 'That didn\'t work. Check your connection and try again.';
    });
  });

  // ---------- emails about messages nothing else could bring (whatsapp's 24 hours, no notifications) ----------

  const mailOn = $('you-mail-on');

  function showMail(index) {
    // email perks: without an email it shows too, locked
    $('you-mail').hidden = false;
    mailOn.disabled = !index.email;
    $('you-mail').classList.toggle('locked', !index.email);
    lockMark($('you-mail').querySelector('label'), !index.email);
    mailOn.checked = Boolean(index.emailNotes);
  }

  // ---------- email perks: what an email opens, shown locked to an account without one. a tap says what it does in
  // a line, by the email's field above, and goes there ----------
  let mailNow = true;

  function lockMark(el, on) {
    const had = el.querySelector('.lock-i');
    if (on && !had) {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('class', 'i lock-i');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('aria-hidden', 'true');
      const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
      use.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', '#i-lock');
      svg.appendChild(use);
      el.insertBefore(svg, el.firstChild);
    } else if (!on && had) {
      had.parentNode.removeChild(had);
    }
  }

  function lockSay(line) {
    keepStatus.textContent = line + ' An email unlocks it: add yours here.';
    if (keepEmail.scrollIntoView) {
      keepEmail.scrollIntoView({block: 'center'});
    }
    if (!keepEmail.hidden) {
      keepEmail.focus({preventScroll: true});
    }
  }

  $('you-mail').addEventListener('click', function (event) {
    if (!mailNow) {
      event.preventDefault();
      lockSay('An email now and then about messages nothing else could bring you.');
    }
  });
  // ---------- end email perks ----------

  mailOn.addEventListener('change', function () {
    post('/web/email-notes', {inbox: session.inbox, token: session.token, on: mailOn.checked}).then(function (r) {
      if (r.status === 200) {
        mailOn.checked = Boolean(r.data.on);
      }
    }).catch(function () {
      mailOn.checked = !mailOn.checked;
    });
  });

  // ---------- your profile: its link to copy or share, and whether your interests show on it ----------

  const profileLink = $('you-profile');
  const profileDo = $('you-profile-do');
  const profileOpen = $('you-profile-open');
  const profileStatus = $('you-profile-status');

  function showProfile(index) {
    const link = index.profile || '';

    profileLink.textContent = link.replace(/^https?:\/\//, '');
    profileLink.href = link || '#';
    profileLink.hidden = !link;
    $('you-profile-none').hidden = Boolean(link);
    profileDo.hidden = !link;
    // the share button (site.js) sends whatever it says
    $('you-profile-share').setAttribute('data-share-part', link);
    profileOpen.checked = Boolean(index.profileOpen);
    profileOpen.disabled = !link;
    profileStatus.textContent = '';
  }

  $('you-profile-copy').addEventListener('click', function () {
    const link = profileLink.href;
    const done = function () { profileStatus.textContent = 'Copied.'; };

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(link).then(done, function () { profileStatus.textContent = link; });
    } else {
      profileStatus.textContent = link;
    }
  });

  profileOpen.addEventListener('change', function () {
    post('/web/profile', {inbox: session.inbox, token: session.token, open: profileOpen.checked}).then(function (r) {
      if (r.status === 401) {
        signedOut('You were signed out.');
      } else if (r.status === 200) {
        profileOpen.checked = Boolean(r.data.open);
      } else {
        profileOpen.checked = !profileOpen.checked;
      }
    }).catch(function () {
      profileOpen.checked = !profileOpen.checked;
    });
  });

  // ---------- the names you rent in the shop: their addresses, where each leads, and asking us to change or end one ----------

  function ask(subject, body) {
    return '/idealistic.help/?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
  }

  // (not button: that one, further down, is the accounts' and would take its place)
  function askLink(text, href) {
    const a = document.createElement('a');
    a.className = 'btn s soft';
    a.href = href;
    a.textContent = text;
    return a;
  }

  // the site a link is on, to say where a name leads: instagram.com
  function hostOf(link) {
    const m = /^[a-z][a-z0-9+.-]*:\/\/(?:[^\/?#@]*@)?([^\/?#:]+)/i.exec(link || '');
    return m ? m[1].toLowerCase().replace(/^www\./, '') : '';
  }

  function leadsTo(r) {
    return r.to ? 'Leads to ' + hostOf(r.to) + '.' : 'Not leading anywhere yet.';
  }

  // where a name leads: a link pasted and saved (the backend checks it, and says why when it won't), or cleared
  function leadForm(r, line) {
    const form = document.createElement('form');
    const id = 'lead-' + r.name + '-' + r.domain.replace(/\./g, '-');
    const tag = document.createElement('label');
    const field = document.createElement('input');
    const save = document.createElement('button');
    const clear = document.createElement('button');
    const status = document.createElement('span');

    form.className = 'row lead-form';
    tag.htmlFor = id;
    tag.hidden = true;
    tag.textContent = 'Where ' + r.name + '.' + r.domain + ' leads';
    field.className = 'field';
    field.id = id;
    // text, not url: a link pasted without its https:// is fine too (it's added)
    field.type = 'text';
    field.inputMode = 'url';
    field.autocomplete = 'off';
    field.autocapitalize = 'none';
    field.spellcheck = false;
    field.placeholder = 'https://instagram.com/' + r.name;
    field.value = r.to || '';
    save.type = 'submit';
    save.className = 'btn s';
    save.textContent = 'Save';
    clear.type = 'button';
    clear.className = 'btn s plain';
    clear.textContent = 'Clear';
    clear.hidden = !r.to;
    status.className = 'muted small';
    status.setAttribute('role', 'status');

    function send(to) {
      post('/web/rental', {inbox: session.inbox, token: session.token, name: r.name, domain: r.domain, to: to}).then(function (res) {
        if (res.status === 401) {
          signedOut('You were signed out. Sign in again to see your account.');
          return;
        }
        if (res.status === 200 && res.data.ok) {
          r.to = res.data.to || null;
          field.value = r.to || '';
          line.textContent = leadsTo(r);
          clear.hidden = !r.to;
          status.textContent = r.to ? 'Saved.' : 'Cleared: it doesn\'t lead anywhere for now.';
          return;
        }
        status.textContent = res.status === 400 && res.data.why ? res.data.why
          : res.status === 403 ? 'That name isn\'t yours.' : 'That didn\'t work. Try again in a moment.';
      }).catch(function () {
        status.textContent = 'That didn\'t work. Check your connection and try again.';
      });
    }

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      let to = field.value.trim();

      if (!to) {
        field.focus();
        return;
      }
      // pasted without its https://
      if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(to)) {
        to = 'https://' + to;
      }
      send(to);
    });
    clear.addEventListener('click', function () {
      send('');
    });
    form.appendChild(tag);
    form.appendChild(field);
    form.appendChild(save);
    form.appendChild(document.createTextNode(' '));
    form.appendChild(clear);
    form.appendChild(document.createTextNode(' '));
    form.appendChild(status);
    return form;
  }

  // ---------- their discoveries: each one's topics as a whole, and how far it moved since it was saved ----------

  // what your messages moved since the page opened: asked for again, this box alone, no reload
  const savedRefresh = $('saved-refresh');

  if (savedRefresh) {
    savedRefresh.onclick = function () {
      if (!session || savedRefresh.disabled) {
        return;
      }
      savedRefresh.disabled = true;
      $('saved-status').textContent = 'Looking…';
      post('/web/data', {inbox: session.inbox, token: session.token}).then(function (r) {
        savedRefresh.disabled = false;
        if (r.status === 401) {
          signedOut('You were signed out. Sign in again to see your account.');
          return;
        }
        $('saved-status').textContent = '';
        showSaved(r.data.saved || []);
      }).catch(function () {
        savedRefresh.disabled = false;
        $('saved-status').textContent = 'That didn\'t work. Check your connection and try again.';
      });
    };
  }

  function showSaved(list) {
    const box = $('saved-list');
    const none = $('saved-none');

    if (!box) {
      return;
    }
    Array.prototype.slice.call(box.querySelectorAll('.saved-row')).forEach(function (row) {
      box.removeChild(row);
    });
    list = list.filter(function (d) { return d.drift && d.drift.length; });
    none.hidden = list.length > 0;
    list.forEach(function (d) {
      const row = document.createElement('div');
      row.className = 'saved-row';
      const title = document.createElement('p');
      title.className = 'small';
      const name = document.createElement('b');
      name.textContent = d.name || ('Discovery ' + d.id);
      title.appendChild(name);
      title.appendChild(document.createTextNode([d.active ? ' \u00b7 the one you\'re in' : '', d.saved ? ' \u00b7 saved' : ''].join('')));
      row.appendChild(title);
      const squares = document.createElement('div');
      squares.className = 'drift-row';
      const top = d.drift[0][1] || 1;
      // each square its % and its topic on a line each, so never smaller than both need; one row, as many as fit
      const room = Math.max(160, box.clientWidth || 300);
      const sides = [];
      let used = 0;
      d.drift.slice(0, 6).some(function (t) {
        const side = Math.max(56, Math.round(40 + 36 * Math.sqrt(t[1] / top)));
        if ((sides.length ? used + 8 + side : side) > room) {
          return true;
        }
        used = sides.length ? used + 8 + side : side;
        sides.push(side);
        return false;
      });
      d.drift.slice(0, sides.length).forEach(function (t, k) {
        const sq = document.createElement('span');
        sq.className = 'square';
        const side = sides[k];
        const grey = Math.round(194 + (212 - 194) * (d.drift.length > 1 ? k / (Math.min(6, d.drift.length) - 1 || 1) : 0));
        sq.style.width = sq.style.height = side + 'px';
        sq.style.background = 'rgb(' + grey + ',' + grey + ',' + grey + ')';
        sq.title = t[1] + '% ' + t[0] + (t[3] ? (t[3] > 0 ? ', up ' : ', down ') + Math.abs(t[3]) + ' since you saved it' : '');
        const pct = document.createElement('b');
        pct.textContent = t[1] + '%';
        pct.style.fontSize = Math.max(12, Math.round(side * 0.22)) + 'px';
        sq.appendChild(pct);
        const word = document.createElement('span');
        word.textContent = t[0];
        sq.appendChild(word);
        if (t[3] >= 1 || t[3] <= -1) {
          const moved = document.createElement('i');
          moved.className = t[3] > 0 ? 'up' : 'down';
          moved.textContent = (t[3] > 0 ? '\u2191' : '\u2193') + Math.abs(t[3]);
          sq.appendChild(moved);
        }
        squares.appendChild(sq);
      });
      row.appendChild(squares);
      box.appendChild(row);
    });
  }

  function showNames(list) {
    const box = $('names-list');
    const none = $('names-none');

    Array.prototype.slice.call(box.querySelectorAll('.name-row')).forEach(function (row) {
      box.removeChild(row);
    });
    none.hidden = list.length > 0;
    // email perks: names sit on an email
    if (!none.hasAttribute('data-was')) {
      none.setAttribute('data-was', none.textContent);
    }
    none.textContent = mailNow ? none.getAttribute('data-was') : 'Names you rent sit on your email: add yours above, and they show here.';
    lockMark(none, !mailNow);
    list.forEach(function (r) {
      const site = r.name + '.' + r.domain;
      const row = document.createElement('div');
      row.className = 'name-row';
      const title = document.createElement('a');
      title.className = 'title';
      title.href = 'https://' + site;
      title.rel = 'noopener';
      title.textContent = site;
      const more = document.createElement('p');
      more.className = 'muted small';
      more.textContent = r.domain + '/' + r.name + ' · ' + r.name + '@' + r.domain
        + (r.forward ? ', forwarded to your email' : ', not forwarded') + ' · since '
        + new Date(r.since).toLocaleDateString(undefined, {day: 'numeric', month: 'long', year: 'numeric'});
      const leads = document.createElement('p');
      leads.className = 'name-leads';
      leads.textContent = leadsTo(r);
      const end = document.createElement('div');
      end.className = 'name-end';
      end.appendChild(askLink(r.forward ? 'Stop forwarding' : 'Forward its emails',
        ask((r.forward ? 'Stop forwarding ' : 'Forward ') + r.name + '@' + r.domain,
          'Please ' + (r.forward ? 'stop forwarding' : 'forward') + ' ' + r.name + '@' + r.domain + (r.forward ? '.' : ' to my email.'))));
      end.appendChild(document.createTextNode(' '));
      end.appendChild(askLink('Stop renting', ask('Stop renting ' + site,
        'Please stop renting ' + site + ' at the end of this month.')));
      row.appendChild(title);
      row.appendChild(more);
      row.appendChild(leads);
      row.appendChild(leadForm(r, leads));
      row.appendChild(end);
      box.appendChild(row);
    });
  }

  // ---------- how the account stands: why the dot on the person isn't green ----------

  function when(ms) {
    return new Date(ms).toLocaleString(undefined, {day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit'});
  }

  function showStanding(s) {
    const box = $('you-standing');

    if (!s || s.level === 'ok') {
      box.hidden = true;
      return;
    }
    const why = {
      paused: 'You can\'t write until ' + (s.writeAfter ? when(s.writeAfter) : 'tomorrow') + ': three of your messages in 30 days broke the rules. Commands still work.',
      strikes: s.strikes + ' of your messages broke the rules in the last year. At 3 you can\'t write for a day, at 4 for a week, at 5 for a month, at 6 the account is closed.',
      noemail: 'Without an email, this account is deleted on ' + when(s.deleteAt) + '. Keep it with your email below.',
      unpaid: 'This extra account has no plan of its own, so it\'s paused, and deleted on ' + when(s.deleteAt) + '. Get it a plan on the club with its number.',
      inactive: 'Nobody has used this account for almost two years, so it\'s deleted on ' + when(s.deleteAt) + '. Write anything, anywhere, to keep it.'
    };
    let words = why[s.why] || '';

    if (s.why !== 'strikes' && s.why !== 'paused' && s.strikes) {
      words += ' And ' + s.strikes + ' of your messages broke the rules in the last year.';
    }
    $('standing-why').textContent = words;
    $('standing-title').textContent = s.level === 'bad' ? 'This account needs a look, now' : 'This account needs a look';
    box.querySelector('.card').className = 'card raised standing' + (s.level === 'bad' ? ' bad' : '');
    box.hidden = false;
  }

  // ---------- your accounts: up to 7 under one email, each with its own plan ----------
  // (adding, switching and deleting wait under the site's gray fade, like everything else: no "adding…" words)

  const accList = $('acc-list');
  const accNew = $('acc-new');
  const accStatus = $('acc-status');

  function day(ms) {
    return new Date(ms).toLocaleDateString(undefined, {day: 'numeric', month: 'long', year: 'numeric'});
  }

  function button(words, kind, onClick) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn s' + (kind ? ' ' + kind : '');
    b.textContent = words;
    b.addEventListener('click', onClick);
    return b;
  }

  function accountRow(a) {
    const row = document.createElement('div');
    const line = document.createElement('p');
    const name = document.createElement('b');

    name.textContent = a.n + ' · ' + (a.handle || '…');
    line.appendChild(name);
    line.appendChild(document.createTextNode(' · ' + (a.plans.length ? a.plans.join(', ') : 'no plan') + ' · number ' + a.number
      + (a.current ? ' · you\'re here' : '')));
    row.appendChild(line);
    if (a.paused) {
      const note = document.createElement('p');
      const club = document.createElement('a');

      note.className = 'muted small';
      club.href = '/idealistic.club/';
      club.textContent = 'the club';
      note.appendChild(document.createTextNode('Paused: it needs a plan of its own. Get one on '));
      note.appendChild(club);
      note.appendChild(document.createTextNode(' with its number, ' + a.number + '; without one, it\'s deleted on ' + day(a.deleteAt) + '.'));
      row.appendChild(note);
    }
    const buttons = document.createElement('div');

    buttons.className = 'row';
    if (!a.current) {
      buttons.appendChild(button('Write as this one here', 'soft', function () {
        post('/web/accounts/switch', {inbox: session.inbox, token: session.token, n: a.n}).then(function (r) {
          open(r.status === 200 ? 'Here you\'re ' + (r.data.handle || 'that account') + ' now.' : 'That didn\'t work. Try again in a moment.');
        }).catch(function () {
          accStatus.textContent = 'That didn\'t work. Check your connection and try again.';
        });
      }));
    }
    if (a.n > 1) {
      // a second tap deletes: everything in it goes, and its apps come back to your first account
      const del = button('Delete', 'plain', function () {
        // with a look, the system asks instead of the second tap
        if (!del.getAttribute('data-sure') && window.idealistic && window.idealistic.looks()) {
          window.idealistic.confirm({title: 'Delete account ' + a.number + '?', text: 'Everything in it goes, and its apps come back to your first account.',
            yes: 'Delete', no: 'Keep it', danger: true}, function () {
            del.setAttribute('data-sure', '1');
            del.click();
          });
          return;
        }
        if (!del.getAttribute('data-sure')) {
          del.setAttribute('data-sure', '1');
          del.textContent = 'Sure? Everything in it goes';
          return;
        }
        post('/web/accounts/delete', {inbox: session.inbox, token: session.token, n: a.n}).then(function (r) {
          open(r.status === 200 ? 'Deleted.' : 'That didn\'t work. Try again in a moment.');
        }).catch(function () {
          accStatus.textContent = 'That didn\'t work. Check your connection and try again.';
        });
      });
      buttons.appendChild(del);
    }
    if (buttons.childNodes.length) {
      row.appendChild(buttons);
    }
    return row;
  }

  // keep: what was just done, said instead of how many more are possible
  function showAccounts(keep) {
    post('/web/accounts', {inbox: session.inbox, token: session.token}).then(function (r) {
      if (r.status !== 200) {
        return;
      }
      const v = r.data;

      accList.textContent = '';
      v.accounts.forEach(function (a) {
        accList.appendChild(accountRow(a));
      });
      // email perks: without an email it's there, locked
      accNew.disabled = v.email && (v.left <= 0 || Boolean(v.next));
      accNew.classList.toggle('locked', !v.email);
      lockMark(accNew, !v.email);
      accStatus.textContent = keep || (!v.email ? 'Extra accounts sign in with your email: keep this one with an email first.'
        : v.left <= 0 ? 'That\'s all 7 (deleted ones count for 30 days).'
          : v.next ? 'The next one from ' + day(v.next) + '.' : v.left + ' more possible.');
    }).catch(function () {
      // the rest of the page still works
    });
  }

  accNew.addEventListener('click', function () {
    if (!mailNow) {
      lockSay('Extra accounts: up to 7 on one email, each with its own plan.');
      return;
    }
    post('/web/accounts/new', {inbox: session.inbox, token: session.token}).then(function (r) {
      const said = {
        done: 'Added: ' + (r.data.handle || 'a new account') + '. Get it a plan on the club with its number, then switch to it.',
        wait: 'One new account a day: the next from ' + (r.data.at ? day(r.data.at) : 'tomorrow') + '.',
        full: 'That\'s all 7 (deleted ones count for 30 days).',
        email: 'Extra accounts sign in with your email: keep this one with an email first.'
      };
      showAccounts(said[r.data.result] || 'That didn\'t work. Try again in a moment.');
    }).catch(function () {
      accStatus.textContent = 'That didn\'t work. Check your connection and try again.';
    });
  });

  // ---------- your data: download what you pick ----------

  const dataPick = $('data-pick');
  const lists = $('data-lists');
  const dataStatus = $('data-status');

  // a box to tick, with its words
  function tick(name, value, words) {
    const label = document.createElement('label');
    label.className = 'pick';
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.name = name;
    box.value = value;
    box.checked = true;
    label.appendChild(box);
    label.appendChild(document.createTextNode(' '));
    const code = document.createElement('code');
    code.textContent = words;
    label.appendChild(code);
    return label;
  }

  // contacts and channels, one box each, from what the account has now
  function fillLists(index) {
    lists.textContent = '';
    [['contacts', 'Contacts', (index.contacts || []).map(function (h) { return [h, h]; })],
      ['channels', 'Channels', (index.channels || []).map(function (c) { return [c.name, '#' + c.name + (c.kind === 'left' ? ' (left)' : '')]; })]
    ].forEach(function (group) {
      if (!group[2].length) {
        return;
      }
      const set = document.createElement('fieldset');
      set.className = 'picks';
      const legend = document.createElement('legend');
      legend.className = 'label';
      legend.textContent = group[1];
      set.appendChild(legend);
      group[2].forEach(function (item) {
        set.appendChild(tick(group[0], item[0], item[1]));
        set.appendChild(document.createTextNode(' '));
      });
      lists.appendChild(set);
    });
    dataStatus.textContent = index.wait ? 'Your next download is ready in ' + index.wait + (index.wait === 1 ? ' minute.' : ' minutes.') : '';
  }

  dataPick.addEventListener('submit', function (event) {
    event.preventDefault();
    const ticked = function (name) {
      return Array.from(dataPick.querySelectorAll('input[name="' + name + '"]:checked')).map(function (b) { return b.value; });
    };
    const body = {
      inbox: session.inbox, token: session.token,
      pick: {sections: ticked('sections'), contacts: ticked('contacts'), channels: ticked('channels')}
    };
    fetch(api + '/web/export', {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify(body)})
      .then(function (res) {
        return res.text().then(function (text) {
          if (res.status === 429) {
            const wait = (JSON.parse(text).wait) || 60;
            dataStatus.textContent = 'One download an hour: your next one is ready in ' + wait + (wait === 1 ? ' minute.' : ' minutes.');
            return;
          }
          if (!res.ok) {
            dataStatus.textContent = 'That didn\'t work. Try again in a moment.';
            return;
          }
          const url = URL.createObjectURL(new Blob([text], {type: 'application/json'}));
          const a = document.createElement('a');
          a.href = url;
          a.download = 'doremi-chat-data.json';
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
          dataStatus.textContent = 'Downloaded: doremi-chat-data.json.';
        });
      }).catch(function () {
        dataStatus.textContent = 'That didn\'t work. Check your connection and try again.';
      });
  });

  // everything at once, on or off
  $('data-all').addEventListener('change', function (event) {
    dataPick.querySelectorAll('input[type=checkbox]').forEach(function (b) { b.checked = event.target.checked; });
  });

  // ---------- deleting: asks first, then it's gone, signed out everywhere ----------

  const quitConfirm = $('quit-confirm');

  $('quit-ask').addEventListener('click', function () {
    // with a look, the system's own confirmation asks
    if (window.idealistic && window.idealistic.looks()) {
      window.idealistic.confirm({title: 'Delete your account?', text: 'Sure? This can\'t be undone.', yes: 'Yes, delete it', no: 'Keep it', danger: true},
        function () { $('quit-yes').click(); });
      return;
    }
    quitConfirm.hidden = false;
  });
  $('quit-no').addEventListener('click', function () {
    quitConfirm.hidden = true;
  });
  $('quit-yes').addEventListener('click', function () {
    post('/web/quit', {inbox: session.inbox, token: session.token, confirm: 'delete'}).then(function (r) {
      if (r.status !== 200) {
        dataStatus.textContent = 'That didn\'t work. Try again in a moment.';
        return;
      }
      signedOut('Your account is deleted. Sign in whenever you want to begin again.');
    }).catch(function () {
      dataStatus.textContent = 'That didn\'t work. Check your connection and try again.';
    });
  });

  // ---------- where it starts ----------

  // signed in or out somewhere else (the chat, another tab), or this page came back from the back button as it was:
  // it follows, so every page is the same account
  function follow() {
    const now = load();

    // the same sign-in, as the same account, with the same email (kept in the chat meanwhile): nothing to redo
    if ((now && session && now.inbox === session.inbox && now.token === session.token && now.as === session.as
      && now.email === session.email) || (!now && !session)) {
      return;
    }
    if (now) {
      session = now;
      enter();
    } else {
      signedOut('');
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

  if (session) {
    enter();
  } else {
    showSigned(false);
  }
  // signed in, it was keeping the account: its own words. "has" (an email came meanwhile) needs none: the page shows it
  const KEEP_SAYS = {
    email: 'That account has no confirmed email. Keep it with your email instead.',
    again: 'That didn\'t work. Try again, or keep it with your email.'
  };

  fromProvider(function (text, code) {
    if (!session) {
      signStatus.textContent = text;
    } else if (code !== 'has') {
      keepStatus.textContent = KEEP_SAYS[code] || text;
    }
  });

  // keeping it with google and the rest: this sign-in goes with it in a form (never in an address), and the email
  // they confirm there becomes this account's
  Array.prototype.slice.call(document.querySelectorAll('[data-keep-with]')).forEach(function (button) {
    button.onclick = function () {
      if (!session) {
        return;
      }
      const form = document.createElement('form');
      form.method = 'POST';
      form.action = api + '/auth/' + button.getAttribute('data-keep-with') + '/start';
      form.hidden = true;
      [['inbox', session.inbox], ['token', session.token], ['back', location.protocol + '//' + location.host + location.pathname]].forEach(function (f) {
        const input = document.createElement('input');
        input.type = 'hidden';
        input.name = f[0];
        input.value = f[1];
        form.appendChild(input);
      });
      document.body.appendChild(form);
      form.submit();
    };
  });
})();
