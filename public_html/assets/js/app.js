// idealistic.app: is the app working on this device? checks this browser, and the backend where it has to (its
// status and clock, the sign-in, the live connection), fixes what it can by itself (Fix it), and links each problem to
// its steps below. written the old way (var, no arrow functions), like status.js: old browsers are the ones that need it
(function () {
  'use strict';

  var box = document.getElementById('diag');

  if (!box) {
    return;
  }
  var api = box.getAttribute('data-api') || 'https://api.doremi.chat';
  var fixBtn = document.getElementById('diag-fix');
  var again = document.getElementById('diag-again');
  var said = document.getElementById('diag-said');
  var ua = navigator.userAgent;
  var ipad = /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  var ios = ipad || /iPhone|iPod/.test(ua);
  // open as the app now (any of its window styles), or this browser has it installed (site.js remembers, and chrome
  // and edge can tell from a tab)
  var appNow = window.idealisticApp ? window.idealisticApp() : (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  var installed = window.idealisticHasApp ? window.idealisticHasApp() : appNow;
  var STORE = 'doremi-web';
  var LATEST = 4294967295; // the newest message number there can be: asks for nothing old
  var fixes = {}; // what Fix it does: a problem's key, and how
  var round = 0; // each Check again starts a new round: answers from an older one are dropped

  // the install steps for this device get its badge
  (function () {
    var mine = ios ? 'iphone' : /Android/.test(ua) ? 'android' : /Macintosh/.test(ua) ? 'mac' : 'windows';
    var title = document.querySelector('#install .title[data-device="' + mine + '"]');
    var badge = title && title.parentNode.querySelector('[data-this-device]');

    if (badge) {
      badge.hidden = false;
    }
  })();

  // a row: its state (up, down, off, unknown, or warn: it works, but it's worth doing), its words, and the link to
  // its fix when it's a problem (or to how, when it's worth doing)
  function set(key, state, words, fix) {
    var row = box.querySelector('[data-diag="' + key + '"]');

    if (!row) {
      return;
    }
    var badge = row.querySelector('.status-state');
    var how = row.querySelector('a');
    badge.className = 'status-state ' + state;
    badge.textContent = words || {up: 'Working', down: 'Not working', off: 'Off', unknown: 'Can\'t check'}[state];
    how.hidden = state !== 'down' && state !== 'warn';
    // not installed but fine: the install steps for this device, just below
    how.textContent = key === 'home' && state === 'warn' ? 'How to install' : 'How to fix';
    how.setAttribute('href', key === 'home' && state === 'warn' ? '#install' : '#fix-' + key);

    if (fix && state === 'down') {
      fixes[key] = fix;
    } else {
      delete fixes[key];
    }
    var any = false;
    var k;

    for (k in fixes) {
      if (fixes.hasOwnProperty(k)) {
        any = true;
      }
    }
    fixBtn.hidden = !any;
  }

  function ask(method, path, body, done) {
    var xhr = new XMLHttpRequest();
    var called = false;

    function finish(code, answer) {
      if (!called) {
        called = true;
        done(code, answer);
      }
    }
    xhr.open(method, api + path);
    xhr.timeout = 10000;

    if (body) {
      xhr.setRequestHeader('content-type', 'application/json');
    }
    xhr.onload = function () {
      var answer = null;

      try {
        answer = JSON.parse(xhr.responseText);
      } catch (error) {
        answer = null;
      }
      finish(xhr.status, answer);
    };
    xhr.onerror = xhr.ontimeout = function () {
      finish(0, null);
    };
    xhr.send(body ? JSON.stringify(body) : null);
  }

  function session() {
    try {
      var s = JSON.parse(localStorage.getItem(STORE) || 'null');
      return s && s.inbox && s.token ? s : null;
    } catch (error) {
      return null;
    }
  }

  // ---------- this browser ----------

  function browser() {
    var modern = Boolean(window.fetch && window.Promise && window.WebSocket && window.DOMParser && window.Map && document.querySelector);
    var inApp = /FBAN|FBAV|Instagram|TikTok|musical_ly|Snapchat|Line\/|Telegram/.test(ua);
    set('browser', modern && !inApp ? 'up' : 'down', !modern ? 'Too old' : inApp ? 'Inside an app' : 'Up to date');

    var saved = false;

    try {
      localStorage.setItem('diag', '1');
      saved = localStorage.getItem('diag') === '1';
      localStorage.removeItem('diag');
    } catch (error) {
      saved = false;
    }
    set('storage', saved && navigator.cookieEnabled !== false ? 'up' : 'down', saved ? 'Working' : 'Blocked');
    set('online', navigator.onLine === false ? 'down' : 'up', navigator.onLine === false ? 'Offline' : 'Online');

    if (navigator.storage && navigator.storage.estimate) {
      navigator.storage.estimate().then(function (q) {
        var full = q.quota && q.usage / q.quota > 0.9;
        set('space', full ? 'down' : 'up', full ? 'Almost full' : 'Enough');
      }, function () {
        set('space', 'unknown');
      });
    } else {
      set('space', 'unknown');
    }
  }

  // ---------- doremi.chat: the backend, the clock, the sign-in and the live connection ----------

  function backend(mine) {
    ask('GET', '/status', null, function (code, body) {
      if (mine !== round) {
        return;
      }
      if (code !== 200 || !body) {
        set('backend', 'down', 'Can\'t reach it');
        set('clock', 'unknown');
        set('session', 'unknown');
        set('live', 'unknown');
        return;
      }
      set('backend', 'up');
      // the backend's answer is at most a minute old: off by more than 5 is the device
      var off = body.at ? Math.abs(new Date().getTime() - body.at) : 0;
      set('clock', off > 5 * 60000 ? 'down' : 'up', off > 5 * 60000 ? 'Off by ' + Math.round(off / 60000) + ' minutes' : 'Right');
      signedIn(mine);
    });
  }

  function signedIn(mine) {
    var s = session();

    if (!s) {
      set('session', 'off', 'Not signed in');
      set('live', 'off', 'Sign in to check');
      return;
    }
    ask('POST', '/web/history', {inbox: s.inbox, token: s.token, after: LATEST}, function (code) {
      if (mine !== round) {
        return;
      }
      if (code === 401) {
        set('session', 'down', 'Signed out', function () {
          localStorage.removeItem(STORE);
        });
        set('live', 'off', 'Sign in to check');
        return;
      }
      if (code !== 200) {
        set('session', 'unknown');
        set('live', 'unknown');
        return;
      }
      set('session', 'up', 'Yes');
      live(s, mine);
    });
  }

  // a live connection like the chat's, as if the page were hidden (it doesn't hold back notifications), for 2 seconds
  function live(s, mine) {
    var ws = null;
    var opened = false;
    var done = false;

    function end(state, words) {
      if (done) {
        return;
      }
      done = true;

      try {
        ws.close();
      } catch (error) {
        // closed already
      }
      if (mine === round) {
        set('live', state, words);
      }
    }
    try {
      ws = new WebSocket(api.replace(/^http/, 'ws') + '/web/socket?inbox=' + encodeURIComponent(s.inbox));
    } catch (error) {
      set('live', 'down', 'Blocked');
      return;
    }
    ws.onopen = function () {
      opened = true;
      ws.send(JSON.stringify({token: s.token, after: LATEST, visible: false}));
      setTimeout(function () {
        end('up');
      }, 2000);
    };
    ws.onclose = ws.onerror = function () {
      end(opened ? 'unknown' : 'down', opened ? 'Can\'t check' : 'Blocked');
    };
    setTimeout(function () {
      end('down', 'Blocked');
    }, 10000);
  }

  // the spam check (cloudflare turnstile), which signing in with an email needs: whether its script can load
  function captcha(mine) {
    if (window.turnstile) {
      set('captcha', 'up');
      return;
    }
    var tag = document.createElement('script');
    var done = false;

    function end(state, words) {
      if (!done && mine === round) {
        done = true;
        set('captcha', state, words);
      }
    }
    tag.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    tag.async = true;
    tag.onload = function () {
      end('up');
    };
    tag.onerror = function () {
      end('down', 'Blocked');
    };
    setTimeout(function () {
      end('unknown');
    }, 10000);
    document.head.appendChild(tag);
  }

  // ---------- notifications ----------

  function notifications(mine) {
    var canPush = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

    if (ios ? appNow : installed) {
      set('home', 'up', 'Yes');
    } else if (ios) {
      // apple's websites send notifications only from the home screen
      set('home', 'down', 'Not on the Home Screen');
    } else {
      set('home', 'warn', 'Not installed yet');
      // chrome and edge can tell from a tab, a moment later
      if (navigator.getInstalledRelatedApps) {
        navigator.getInstalledRelatedApps().then(function (apps) {
          if (mine === round && apps && apps.length) {
            installed = true;
            set('home', 'up', 'Yes');
          }
        }, function () {});
      }
    }
    if (!('Notification' in window)) {
      set('notify', ios && !appNow ? 'warn' : 'down', ios && !appNow ? 'From the Home Screen' : 'Not in this browser');
      set('push', 'off', '—');
      return;
    }
    var p = Notification.permission;
    set('notify', p === 'granted' ? 'up' : p === 'denied' ? 'down' : 'off', p === 'granted' ? 'Yes' : p === 'denied' ? 'Blocked' : 'Not turned on');

    if (p !== 'granted' || !canPush || !navigator.serviceWorker.getRegistration) {
      set('push', 'off', '—');
      return;
    }
    navigator.serviceWorker.getRegistration('/doremi.chat/').then(function (reg) {
      if (mine !== round) {
        return;
      }
      if (!reg) {
        set('push', 'down', 'Not connected');
        return;
      }
      reg.pushManager.getSubscription().then(function (sub) {
        if (mine !== round) {
          return;
        }
        // allowed, but nothing to send them to: what's left goes, so the bell starts again clean
        set('push', sub ? 'up' : 'down', sub ? 'Yes' : 'Not connected', sub ? null : function () {
          return reg.unregister();
        });
      }, function () {
        set('push', 'unknown');
      });
    }, function () {
      set('push', 'unknown');
    });
  }

  // ---------- the checks, Fix it, and Check again ----------

  function run() {
    round += 1;
    fixes = {};
    fixBtn.hidden = true;
    var rows = box.querySelectorAll('[data-diag]');
    var i;

    for (i = 0; i < rows.length; i++) {
      set(rows[i].getAttribute('data-diag'), '', 'Checking…');
    }
    said.textContent = '';
    browser();
    backend(round);
    captcha(round);
    notifications(round);
  }

  fixBtn.addEventListener('click', function () {
    var waits = [];
    var k;

    for (k in fixes) {
      if (fixes.hasOwnProperty(k)) {
        try {
          waits.push(fixes[k]());
        } catch (error) {
          // the next one still runs
        }
      }
    }
    // old copies the browser may hold for this website
    if (window.caches && window.caches.keys) {
      waits.push(window.caches.keys().then(function (names) {
        return Promise.all(names.map(function (n) { return window.caches.delete(n); }));
      }));
    }
    var after = function () {
      run();
      said.textContent = 'Fixed what could be fixed here. Anything still not working has its steps below.';
    };
    if (window.Promise) {
      Promise.all(waits).then(after, after);
    } else {
      after();
    }
  });

  again.addEventListener('click', run);

  // How to fix: its steps, opened
  function openFix() {
    var target = location.hash ? document.getElementById(location.hash.slice(1)) : null;

    if (target && target.tagName === 'DETAILS') {
      target.open = true;
    }
  }
  window.addEventListener('hashchange', openFix);
  openFix();

  // this device's way to install, marked
  var device = ios ? 'iphone' : /Android/.test(ua) ? 'android' : /Macintosh/.test(ua) ? 'mac' : /Windows|CrOS|Linux/.test(ua) ? 'windows' : '';
  var mine = device ? document.querySelector('[data-device="' + device + '"]') : null;

  if (mine && mine.nextElementSibling) {
    mine.nextElementSibling.hidden = false;
  }
  run();
})();
