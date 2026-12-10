(function () {
  'use strict';

  // doremi.chat's notifications box: turns on its notifications in this device and browser, for people writing in their
  // messaging apps. the link from % carries who you are (u) and a code (t), and each device and browser does it once

  const here = document.getElementById('in-here');

  if (!here) {
    return;
  }
  // the doremi.chat backend (api.doremi.chat): it takes the install
  const api = here.getAttribute('data-api') || 'https://api.doremi.chat';
  const pair = document.getElementById('in-pair');
  const what = document.getElementById('in-what');
  const go = document.getElementById('in-go');
  const status = document.getElementById('in-status');
  const params = new URLSearchParams(location.search);
  const user = params.get('u');
  const code = params.get('t');
  const ua = navigator.userAgent;

  // which device and browser this is ("Safari on iPhone")
  const ipad = /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const device = ipad ? 'iPad' : /iPhone|iPod/.test(ua) ? 'iPhone' : /Android/.test(ua) ? 'Android'
    : /CrOS/.test(ua) ? 'ChromeOS' : /Macintosh/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows'
      : /Linux/.test(ua) ? 'Linux' : 'this device';
  const browser = /Edg(e|A|iOS)?\//.test(ua) ? 'Edge' : /SamsungBrowser/.test(ua) ? 'Samsung Internet'
    : /OPR\/|Opera/.test(ua) ? 'Opera' : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /Chrome|CriOS/.test(ua) ? 'Chrome'
      : /Safari/.test(ua) ? 'Safari' : 'Browser';
  const label = browser + ' on ' + device;
  const apple = device === 'iPhone' || device === 'iPad';
  const homeScreen = window.idealisticApp ? window.idealisticApp() : window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
  const canPush = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

  pair.textContent = label;

  // its own steps are marked in the list of every device
  const mine = apple ? 'iphone' : device === 'Android' ? 'android' : device === 'Mac' ? 'mac' : 'windows';
  const card = document.querySelector('.title[data-device="' + mine + '"]');

  if (card) {
    const mark = document.createElement('span');
    mark.className = 'badge on bg-brand';
    mark.textContent = 'This device';
    card.appendChild(document.createTextNode(' '));
    card.appendChild(mark);
  }

  function say(text) {
    status.textContent = text;
  }

  // a random id for this device and browser, kept in it, so installing again replaces the old one
  function deviceId() {
    let id = null;

    try {
      id = localStorage.getItem('idealistic-device');
    } catch (error) {
      id = null;
    }
    if (!id) {
      const bytes = crypto.getRandomValues(new Uint8Array(12));
      id = Array.from(bytes, function (b) { return b.toString(16).padStart(2, '0'); }).join('');
      try {
        localStorage.setItem('idealistic-device', id);
      } catch (error) {
        // not kept: a new install of this browser just adds another one
      }
    }
    return id;
  }

  function key(text) {
    const s = atob(text.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((text.length + 3) % 4));
    return Uint8Array.from(s, function (c) { return c.charCodeAt(0); });
  }

  // the worker that shows notifications, running. it's registered for /doremi.chat/, so a page outside that (the chat
  // at /) never gets navigator.serviceWorker.ready: wait for the registration's own worker instead
  async function working(reg) {
    const w = reg.installing || reg.waiting;

    if (!reg.active && w) {
      await new Promise(function (done) {
        w.addEventListener('statechange', function () {
          if (w.state === 'activated') {
            done();
          }
        });
      });
    }
    return reg;
  }

  // from a notifications link: its box, in view
  if (user && code) {
    const box = document.getElementById('install');

    if (box) {
      box.hidden = false;
      box.scrollIntoView({block: 'center'});
    }
  }

  if (!user || !code) {
    what.textContent = 'Send % to doremi.chat in your app for your link, then open it here.';
    return;
  }
  if (apple && !homeScreen) {
    // iphone and ipad only show notifications from the home screen
    what.textContent = 'Tap Share, then Add to Home Screen. Open iDEALISTIC® from your Home Screen and turn them on there.';
    return;
  }
  if (!canPush) {
    what.textContent = 'This browser can\'t show notifications. Open your link in another one.';
    return;
  }
  what.textContent = 'Turn them on to get doremi.chat\'s messages here as notifications. You write back in your app.';
  go.hidden = false;

  go.addEventListener('click', async function () {
    go.disabled = true;
    say('');

    try {
      const reg = await working(await navigator.serviceWorker.register('/doremi.chat/sw.js', {scope: '/doremi.chat/'}));

      if (await Notification.requestPermission() !== 'granted') {
        say('Notifications are blocked here. Allow them in the browser\'s settings and try again.');
        go.disabled = false;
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
      const saved = await fetch(api + '/push/subscribe', {
        method: 'POST',
        headers: {'content-type': 'application/json'},
        body: JSON.stringify({u: user, t: code, sub: sub.toJSON(), device: deviceId(), label: label})
      });

      if (saved.status === 403) {
        say('This link has run out. Send % in your app for a new one.');
        go.disabled = false;
        return;
      }
      if (!saved.ok) {
        throw new Error('save');
      }
      go.hidden = true;
      say('Done. Messages come here as notifications now, and you can close this page.');
    } catch (error) {
      say('That didn\'t work. Try again in a moment.');
      go.disabled = false;
    }
  });
})();
