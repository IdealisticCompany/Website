// every page: the ⓘ explanations, one faq answer at a time, and the keys that change the page
// written the old way (var, no arrow functions) so it runs in internet explorer 11 too, like the stylesheet
(function () {
  'use strict';

  var root = document.documentElement;

  // reduced motion asked for: nothing moves
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    root.className += ' calm';
  }

  // arriving from one of our links (in the last few seconds): the page stays in the gray the last one faded to until
  // it's all there (loaded, and what its scripts asked for while starting answered), then comes in slowly, so
  // nothing pops in after. 3 seconds at the most. this runs in the head, before anything is drawn
  var ARRIVE = 'idealistic-arrive';
  var arriving = false;
  var arrivingWaits = 0;
  var loaded = false;

  function arrived() {
    if (!arriving || !loaded || arrivingWaits) {
      return;
    }
    arriving = false;
    setTimeout(function () {
      root.className += ' arrived';
      setTimeout(function () {
        root.className = root.className.replace(/\s*\b(arriving|arrived)\b/g, '');
      }, 1300);
    }, 60);
  }

  // a first visit (from an address or another site) waits in the gray too, when the page has something to load first:
  // your account (signed in) or the prices in your currency (until your country is known)
  function loadsFirst() {
    var loads = ' ' + (root.getAttribute('data-loads') || '') + ' ';

    try {
      return (loads.indexOf(' account ') !== -1 && signedIn())
        || (loads.indexOf(' prices ') !== -1 && !window.sessionStorage.getItem('idealistic-country'));
    } catch (error) {
      return false;
    }
  }

  // the link you clicked to come here, kept in colour from the first moment, like it was as you left: every link to
  // the same place stays above the gray
  function keepLink(href) {
    var style;

    if (!href || !document.head) {
      return;
    }
    style = document.createElement('style');
    style.id = 'arrive-keep';
    style.appendChild(document.createTextNode('.arriving a[href="' + href.replace(/["\\]/g, '\\$&') +
      '"] { position: relative; z-index: 901 !important; }'));
    document.head.appendChild(style);
  }

  try {
    if (Date.now() - Number(window.sessionStorage.getItem(ARRIVE) || 0) < 10000) {
      keepLink(window.sessionStorage.getItem(ARRIVE + '-link'));
    }
    window.sessionStorage.removeItem(ARRIVE + '-link');
    if (Date.now() - Number(window.sessionStorage.getItem(ARRIVE) || 0) < 10000 || loadsFirst()) {
      arriving = true;
      root.className += ' arriving';
      window.addEventListener('load', function () {
        loaded = true;
        arrived();
      });
      setTimeout(function () {
        loaded = true;
        arrivingWaits = 0;
        arrived();
      }, 3000);
    }
    window.sessionStorage.removeItem(ARRIVE);
  } catch (error) {
    // no storage: no fade in
  }

  // a request made while arriving: the page comes in once it's answered
  function arrivingRequest() {
    if (!arriving) {
      return null;
    }
    arrivingWaits++;
    return function () {
      arrivingWaits = Math.max(0, arrivingWaits - 1);
      arrived();
    };
  }

  // the keys, unless you're typing somewhere: left and right (or a and d) go to the place before or after this one at
  // the top, round and round, w and s scroll up and down
  document.addEventListener('keydown', function (event) {
    var el = event.target;
    var key = event.key;
    var code = event.keyCode;
    var links;
    var at = -1;
    var step = 0;
    var i;

    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) {
      return;
    }
    if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) {
      return;
    }
    if (key === 'ArrowLeft' || key === 'Left' || key === 'a' || key === 'A' || code === 37 || code === 65) {
      step = -1;
    } else if (key === 'ArrowRight' || key === 'Right' || key === 'd' || key === 'D' || code === 39 || code === 68) {
      step = 1;
    } else if (key === 'w' || key === 'W' || code === 87) {
      window.scrollBy(0, -80);
      return;
    } else if (key === 's' || key === 'S' || code === 83) {
      window.scrollBy(0, 80);
      return;
    } else {
      return;
    }
    links = document.querySelectorAll('nav.nav a');
    if (!links.length) {
      return;
    }
    for (i = 0; i < links.length; i++) {
      if (links[i].getAttribute('aria-current')) {
        at = i;
      }
    }
    // on a page that isn't one of them, right is the first and left the last
    i = at < 0 ? (step > 0 ? 0 : links.length - 1) : (at + step + links.length) % links.length;
    event.preventDefault();
    window.location.href = links[i].href;
  });

  // the nearest of an element and its parents that matches (closest, where it's missing)
  function up(el, test) {
    while (el && el.nodeType === 1) {
      if (test(el)) {
        return el;
      }
      el = el.parentNode;
    }
    return null;
  }

  document.addEventListener('click', function (event) {
    var button = up(event.target, function (el) { return el.hasAttribute('data-reveal'); });

    if (!button) {
      return;
    }
    // an ⓘ: its explanation shows underneath, or goes
    var more = document.getElementById(button.getAttribute('data-reveal'));

    if (more.hasAttribute('hidden')) {
      more.removeAttribute('hidden');
    } else {
      more.setAttribute('hidden', '');
    }
    button.setAttribute('aria-expanded', String(!more.hasAttribute('hidden')));
  });

  // the release list (data-release): an email that wants to hear when doremi.chat is out in its apps. the backend
  // emails it a link to confirm, so the answer is the same either way
  document.addEventListener('submit', function (event) {
    var form = event.target;

    if (!form || !form.getAttribute || form.getAttribute('data-release') === null) {
      return;
    }
    event.preventDefault();
    var input = form.getElementsByTagName('input')[0];
    var said = form.querySelector('[role="status"]');
    var email = input.value.replace(/^\s+|\s+$/g, '');

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      said.textContent = 'That doesn\'t look like an email.';
      input.focus();
      return;
    }
    var xhr = new XMLHttpRequest();
    xhr.open('POST', (form.getAttribute('data-api') || 'https://api.doremi.chat') + '/web/release');
    xhr.setRequestHeader('content-type', 'application/json');
    xhr.onload = function () {
      said.textContent = xhr.status === 200 ? 'Almost: we emailed ' + email + ' a link. Click it to join the list.'
        : xhr.status === 429 ? 'Too many from here for now. Try again later.' : 'That didn\'t work. Try again in a moment.';
    };
    xhr.onerror = function () {
      said.textContent = 'That didn\'t work. Check your connection and try again.';
    };
    said.textContent = 'Sending…';
    xhr.send(JSON.stringify({email: email}));
  });

  // questions in a group (data-group): one open at a time
  document.addEventListener('toggle', function (event) {
    var opened = event.target;
    var group = opened.getAttribute && opened.getAttribute('data-group');

    if (!group || !opened.open) {
      return;
    }
    var all = document.querySelectorAll('details[data-group="' + group + '"]');

    for (var i = 0; i < all.length; i++) {
      if (all[i] !== opened && all[i].open) {
        all[i].open = false;
      }
    }
  }, true);

  // sends a form the way its own button would, in every browser
  function submit(form) {
    if (form.requestSubmit) {
      form.requestSubmit();
    } else {
      var event = document.createEvent('Event');
      event.initEvent('submit', true, true);
      form.dispatchEvent(event);
    }
  }

  // ---------- a message the way the device shows one: an alert drawn in its look (system.css), with the text to copy
  // picked out when there is one. no look (old browsers): the browser's own ----------
  // the system's own prompts, where the browser shows them as the system does: every browser on the iphone and ipad
  // (they're all safari underneath), android's, and safari on the mac. elsewhere (chrome and edge on a computer
  // draw their own), and when another look is picked, it's drawn in the look instead
  function systemPrompts() {
    var os = root.getAttribute('data-os');
    var ua = navigator.userAgent;
    var own = root.getAttribute('data-looks') || '';

    // only in the device's own family of looks: its system draws them, not another's
    if (!os || !window.idealisticFamily || window.idealisticFamily(own) !== os || /^(tvos|googletv|tizen|lgtv|playstation|xbox|switch)$/.test(own)) {
      return false;
    }
    return os === 'ios' || os === 'android' || (os === 'mac' && /Safari\//.test(ua) && !/Chrome|Chromium|Edg|OPR|Firefox/.test(ua));
  }

  function sysAlert(o) {
    var buttons = o.buttons || [{label: 'OK', primary: true}];
    if (!o.buttons && systemPrompts()) {
      if (o.value !== undefined) {
        prompt(o.title, o.value);
      } else {
        alert(o.title + (o.text ? '\n\n' + o.text : ''));
      }
      return;
    }
    if (!root.getAttribute('data-os') || !document.body) {
      if (o.value !== undefined) {
        prompt(o.title, o.value);
      } else {
        alert(o.title + (o.text ? '\n\n' + o.text : ''));
      }
      return;
    }
    var back = document.activeElement;
    var veil = document.createElement('div');
    var box = document.createElement('div');
    var row = document.createElement('div');
    var h = document.createElement('h2');
    var field = null;
    veil.className = 'sys-alert-veil';
    box.className = 'sys-alert';
    box.setAttribute('role', 'alertdialog');
    box.setAttribute('aria-modal', 'true');
    h.id = 'sys-alert-title';
    h.appendChild(document.createTextNode(o.title));
    box.setAttribute('aria-labelledby', h.id);
    box.appendChild(h);
    if (o.text) {
      var p = document.createElement('p');
      p.appendChild(document.createTextNode(o.text));
      box.appendChild(p);
    }
    if (o.value !== undefined) {
      field = document.createElement('input');
      field.className = 'field';
      field.readOnly = true;
      field.value = o.value;
      box.appendChild(field);
    }
    row.className = 'sys-alert-buttons' + (buttons.length > 2 ? ' stacked' : '');
    function close() {
      document.removeEventListener('keydown', keys, true);
      veil.parentNode && veil.parentNode.removeChild(veil);
      back && back.focus && back.focus();
    }
    function keys(event) {
      if (event.key === 'Escape' || event.keyCode === 27) {
        event.preventDefault();
        close();
      }
    }
    var first = null;
    for (var i = 0; i < buttons.length; i++) {
      (function (b) {
        var el = document.createElement('button');
        el.type = 'button';
        el.className = b.primary ? 'primary' : b.danger ? 'danger' : '';
        el.appendChild(document.createTextNode(b.label));
        el.onclick = function () {
          close();
          b.run && b.run();
        };
        row.appendChild(el);
        if (b.primary || !first) {
          first = el;
        }
      })(buttons[i]);
    }
    box.appendChild(row);
    veil.appendChild(box);
    document.body.appendChild(veil);
    document.addEventListener('keydown', keys, true);
    if (field) {
      field.focus();
      field.select();
    } else {
      first.focus();
    }
  }

  // ---------- the look: beside the bell, and in your account. kept on this device; none picked is always the
  // device's own, said by name. both lists say the same, whichever was used ----------
  // a look's name, as the list says it
  function lookName(key) {
    var pick = document.querySelector('input[data-look][value="' + key + '"]');
    var name = pick && pick.parentNode.querySelector('.look-name');

    return name ? (name.firstChild.textContent || name.textContent) : '';
  }

  function lookNow() {
    try {
      return window.localStorage.getItem('idealistic-look') || '';
    } catch (error) {
      return '';
    }
  }

  function looksShow() {
    var picks = document.querySelectorAll('input[data-look]');
    var now = lookNow();
    var own = lookName(root.getAttribute('data-looks'));
    var i;
    var says;
    var off;
    var why;

    // the looks this device can't carry can't be picked: ones made for another shape of screen (a computer can't be
    // a phone, nor a phone a computer), and the newer ones in a browser that can't draw them. one picked before (on the open foldable, say) shows as automatic until it fits again
    if (now && window.idealisticFits && window.idealisticFits(now)) {
      now = '';
    }
    for (i = 0; i < picks.length; i++) {
      off = window.idealisticFits ? window.idealisticFits(picks[i].value) : '';
      picks[i].disabled = !!off;
      picks[i].parentNode.className = off ? 'look-row look-off' : 'look-row';
      why = picks[i].parentNode.querySelector('.look-why');
      if (off && !why) {
        why = document.createElement('span');
        why.className = 'muted small look-says look-why';
        picks[i].parentNode.querySelector('.look-name').appendChild(why);
      }
      if (why) {
        why.textContent = off === 'browser' ? 'Needs a newer browser.' : off ? 'Made for another shape of screen.' : '';
      }
      picks[i].checked = picks[i].value === now;
      // the group with the look in use (or the device's own) open, the rest folded
      if (picks[i].parentNode.parentNode.tagName === 'DETAILS' && (picks[i].checked || (!now && picks[i].value === root.getAttribute('data-looks')))) {
        picks[i].parentNode.parentNode.open = true;
      }
      says = picks[i].value ? null : picks[i].parentNode.querySelector('.look-says');
      if (says && own) {
        says.textContent = 'This device\'s own: ' + own + '.';
      }
    }
  }

  function looks() {
    var picks = document.querySelectorAll('input[data-look]');
    var button = document.getElementById('looks');
    var panel = document.getElementById('looks-panel');
    var i;

    if (!picks.length || !window.idealisticLook) {
      return;
    }
    looksShow();
    // folding or unfolding changes what fits
    window.addEventListener('resize', looksShow);
    for (i = 0; i < picks.length; i++) {
      picks[i].onchange = function () {
        if (this.checked) {
          window.idealisticLook(this.value);
          looksShow();
          // what measures itself (the chat) measures again in the new look
          try {
            window.dispatchEvent(new Event('resize'));
          } catch (error) {
            var resize = document.createEvent('UIEvents');
            resize.initUIEvent('resize', true, false, window, 0);
            window.dispatchEvent(resize);
          }
        }
      };
    }
    if (!button || !panel) {
      return;
    }
    function open(on) {
      panel.hidden = !on;
      button.setAttribute('aria-expanded', String(on));
    }
    button.onclick = function (event) {
      var bellPanel = document.getElementById('bell-panel');

      event.stopPropagation();
      if (bellPanel && !bellPanel.hidden && panel.hidden) {
        document.getElementById('bell').click();
      }
      looksShow();
      open(panel.hidden);
    };
    // a tap anywhere else, or escape: it closes (picking one leaves it open, to try the next)
    document.addEventListener('click', function (event) {
      if (!panel.hidden && !panel.contains(event.target) && !button.contains(event.target)) {
        open(false);
      }
    });
    document.addEventListener('keydown', function (event) {
      if ((event.key === 'Escape' || event.keyCode === 27) && !panel.hidden) {
        open(false);
        button.focus();
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', looks);
  } else {
    looks();
  }

  // the large title, once scrolled away, said small in the bar (as ios and android do): the bar has it ready
  function titles() {
    var win = document.querySelector('.sys-window');
    var title = document.querySelector('.hero .h-title');

    function check() {
      var r = title.parentNode.getBoundingClientRect();

      root.className = root.className.replace(/(^| )titled( |$)/g, ' ').replace(/^ +| +$/g, '') + (r.bottom < 64 ? ' titled' : '');
    }

    if (!win || !title) {
      return;
    }
    win.setAttribute('data-title', title.textContent.replace(/\s+/g, ' ').replace(/^ | $/g, ''));
    window.addEventListener('scroll', check, false);
    check();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', titles);
  } else {
    titles();
  }

  // ---------- back and close, as apps have them ----------
  // each page keeps its short name for this visit, so the next one can say where back goes
  var NAMES = 'doremi-names';
  var here = location.pathname;
  var names = {};

  // its title when that's short, else its place's name (club, news), as a back button can hold
  function shortName() {
    function text(el) {
      return el ? el.textContent.replace(/\s+/g, ' ').replace(/^ | $/g, '') : '';
    }
    var title = text(document.querySelector('.hero .h-title'));

    return title && title.length <= 14 ? title : text(document.querySelector('.sys-window .win-title')) || title;
  }

  // back: to the page they came from on this website, named after it ("back" when the name's too long, as ios
  // does), its place kept. opened here directly, nothing to go back to: up to the page it belongs to (its link)
  function backs() {
    var back = document.querySelector('.sys-home');
    var from = document.referrer || '';
    var path = from.indexOf(location.origin + '/') === 0 ? from.slice(location.origin.length).replace(/[?#].*$/, '') : '';
    var label = back ? back.querySelector('span') : null;
    var name;

    if (!back || !path || path === here || window.history.length < 2) {
      return;
    }
    name = names[path] || '';
    name = !name || name.length > 14 ? 'Back' : name;
    // the chat's own, hidden until there's somewhere to go back to
    if (back.hidden) {
      back.hidden = false;
      back.setAttribute('href', path);
      document.body.className += ' has-up';
    }
    if (label) {
      label.textContent = name;
    }
    back.setAttribute('aria-label', name === 'Back' ? 'Back' : 'Back to ' + name);
    back.setAttribute('title', back.getAttribute('aria-label'));
    back.addEventListener('click', function (event) {
      event.preventDefault();
      window.history.back();
    });
  }

  // ---------- tabs that keep their place, as ios' and android's tab bars do ----------
  // each tab has its own way in: back goes through that tab's own pages, another tab and back again is where you
  // left it (its place on the page too), its own tab again is its first page. computers' sidebars and the phones
  // with a back key of their own keep one way back for the whole window, as above
  var STACKS = 'doremi-stacks';
  var stacks = {};

  function tabbed() {
    var bar = document.querySelector('.sys-tabs');
    var doc = document.documentElement;
    var os = doc.getAttribute('data-os');
    var retro = doc.getAttribute('data-retro');

    return !!bar && window.getComputedStyle(bar).display !== 'none' &&
      (os === 'ios' || os === 'android' || retro === 'ios7' || retro === 'ios6') && doc.getAttribute('data-form') !== 'tv';
  }

  function tabOf(link) {
    return link ? link.getAttribute('href') : '';
  }

  function saveStacks() {
    try {
      sessionStorage.setItem(STACKS, JSON.stringify(stacks));
    } catch (error) {
      // nothing kept: each tab starts at its first page
    }
  }

  function tabs() {
    var bar = document.querySelector('.sys-tabs');
    var on = bar ? bar.querySelector('a[aria-current]') : null;
    var tab;
    var stack;
    var i;
    var entry = window.performance && performance.getEntriesByType ? performance.getEntriesByType('navigation')[0] : null;
    var traversed = entry && entry.type === 'back_forward';
    var back = document.querySelector('.sys-home');
    var label = back ? back.querySelector('span') : null;
    var to;
    var name;

    try {
      stacks = JSON.parse(sessionStorage.getItem(STACKS) || '{}') || {};
    } catch (error) {
      stacks = {};
    }
    // the tab this page is in: its own, or the one it was opened from
    tab = on ? tabOf(on) : stacks.current || '';
    if (!tab) {
      return false;
    }
    stacks.current = tab;
    stack = stacks[tab] && stacks[tab].length ? stacks[tab] : [{ p: tab, y: 0 }];
    if (here === tab) {
      stack = [{ p: tab, y: stack[0].p === tab ? stack[0].y : 0 }];
    } else {
      for (i = 0; i < stack.length && stack[i].p !== here; i++) {
        // looking for this page further back in the tab
      }
      if (i < stack.length) {
        stack = stack.slice(0, i + 1);
      } else {
        stack.push({ p: here, y: 0 });
      }
    }
    stacks[tab] = stack;
    saveStacks();

    // its place on the page, when it wasn't the browser's own back or forward (that keeps it already)
    if (!traversed && stack[stack.length - 1].y && !location.hash) {
      window.scrollTo(0, stack[stack.length - 1].y);
    }
    window.addEventListener('pagehide', function () {
      var top = stacks[tab][stacks[tab].length - 1];

      if (top && top.p === here) {
        top.y = window.pageYOffset || 0;
        saveStacks();
      }
    });

    // another tab: back where it was left. this one again: its first page
    if (bar) {
      bar.addEventListener('click', function (event) {
        var a = event.target && event.target.closest ? event.target.closest('a[href]') : null;
        var other = a ? stacks[tabOf(a)] : null;

        if (!a) {
          return;
        }
        if (tabOf(a) === tab) {
          stacks[tab] = [{ p: tab, y: 0 }];
          saveStacks();
          if (here === tab) {
            event.preventDefault();
            window.scrollTo(0, 0);
          }
          return;
        }
        if (other && other.length > 1) {
          event.preventDefault();
          location.href = other[other.length - 1].p;
        }
      });
    }

    // back: the page before this one in this tab
    if (back && stack.length > 1) {
      to = stack[stack.length - 2].p;
      name = names[to] || (back.getAttribute('href') === to && label ? label.textContent : '');
      name = !name || name.length > 14 ? 'Back' : name;
      back.setAttribute('href', to);
      if (label) {
        label.textContent = name;
      }
      back.setAttribute('aria-label', name === 'Back' ? 'Back' : 'Back to ' + name);
      back.setAttribute('title', back.getAttribute('aria-label'));
      back.addEventListener('click', function (event) {
        var from = document.referrer || '';

        event.preventDefault();
        // the browser's own back when that's where it goes, so the page comes back as it was
        if (from === location.origin + to && window.history.length > 1) {
          window.history.back();
        } else {
          location.href = to;
        }
      });
    }
    return true;
  }

  function keepName() {
    try {
      names = JSON.parse(sessionStorage.getItem(NAMES) || '{}') || {};
      names[here] = shortName();
      sessionStorage.setItem(NAMES, JSON.stringify(names));
    } catch (error) {
      // no names kept: back says where it goes up to
    }
    if (!tabbed() || !tabs()) {
      backs();
    }
  }

  // help beside the bell only where help isn't already on the screen (the sidebar's, the tab bar's, the nav's)
  function oneHelp() {
    var button = document.getElementById('help');

    if (!button) {
      return;
    }
    var links = document.querySelectorAll('.sys-side a[href="/idealistic.help/"], .sys-tabs a[href="/idealistic.help/"], .top .nav a[href="/idealistic.help/"]');
    var shown = false;

    for (var i = 0; i < links.length && !shown; i++) {
      var box = links[i].getBoundingClientRect();
      var style = window.getComputedStyle(links[i]);

      shown = box.width > 0 && box.height > 0 && box.right > 0 && box.left < window.innerWidth && style.visibility !== 'hidden';
    }
    button.style.display = shown ? 'none' : '';
  }

  function ready() {
    keepName();
    oneHelp();
    window.addEventListener('resize', oneHelp);
  }

  // once the page is there (this file runs before it)
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', ready);
  } else {
    ready();
  }

  // close: this place closes, and the chat is what's left (its link). on the chat, the window itself, where the
  // browser lets it
  document.addEventListener('click', function (event) {
    var close = event.target && event.target.closest ? event.target.closest('[data-close]') : null;

    if (close && (here === '/' || here === '/doremi.chat/')) {
      event.preventDefault();
      window.close();
    }
  });

  // the window's third button: the whole screen, and back
  document.addEventListener('click', function (event) {
    var max = event.target && event.target.closest ? event.target.closest('.win-max') : null;
    var doc = document.documentElement;

    if (!max) {
      return;
    }
    if (document.fullscreenElement || document.webkitFullscreenElement) {
      (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    } else if (doc.requestFullscreen || doc.webkitRequestFullscreen) {
      (doc.requestFullscreen || doc.webkitRequestFullscreen).call(doc);
    }
  });

  // asking first (deleting, and the like): the system's own confirmation where it has one, else drawn in the look,
  // with what it does on its button. yes runs only when they said yes
  function sysConfirm(o, yes) {
    if (systemPrompts() || !root.getAttribute('data-os')) {
      if (window.confirm(o.title + (o.text ? '\n\n' + o.text : ''))) {
        yes();
      }
      return;
    }
    sysAlert({title: o.title, text: o.text, buttons: [
      {label: o.no || 'Cancel'},
      {label: o.yes, danger: Boolean(o.danger), primary: !o.danger, run: yes}
    ]});
  }

  window.idealistic = {
    submit: submit,
    alert: sysAlert,
    confirm: sysConfirm,
    // the look draws its own: what asks first can ask this way instead of its own (the plain look keeps its own)
    looks: function () { return Boolean(root.getAttribute('data-os')); }
  };

  // ---------- prices: euros in europe, dollars everywhere else, the way Stripe charges ----------
  // cloudflare, in front of the site, says which country the visitor is in (/cdn-cgi/trace). no answer: euros

  var EUROPE = ('AD AL AT AX BA BE BG BY CH CY CZ DE DK EE ES FI FO FR GB GG GI GL GR HR HU IE IM IS IT JE LI LT LU LV MC ' +
    'MD ME MK MT NL NO PL PT RO RS SE SI SJ SK SM UA VA XK').split(' ');
  var COUNTRY = 'idealistic-country';

  function inDollars(country) {
    var prices = document.querySelectorAll('.money');
    var taxes = document.querySelectorAll('.tax');
    var i;

    // "--": the lookup didn't answer, and the prices stay in euros
    if (!country || country === '--' || EUROPE.indexOf(country) !== -1) {
      return;
    }
    for (i = 0; i < prices.length; i++) {
      prices[i].textContent = '$' + prices[i].getAttribute('data-amount');
    }
    for (i = 0; i < taxes.length; i++) {
      taxes[i].textContent = 'tax';
    }
  }

  function currency() {
    var kept = null;

    if (!document.querySelector('.money')) {
      return;
    }
    try {
      kept = sessionStorage.getItem(COUNTRY);
    } catch (error) {
      // no storage: ask
    }
    if (kept) {
      inDollars(kept);
      return;
    }
    var ask = new XMLHttpRequest();
    ask.open('GET', '/cdn-cgi/trace');
    ask.onload = function () {
      var found = /(?:^|\n)loc=([A-Z]{2})/.exec(ask.responseText || '');
      var country = ask.status === 200 && found ? found[1] : '--';

      // known (or not to be known) for the rest of the visit: no page waits for it again
      try {
        sessionStorage.setItem(COUNTRY, country);
      } catch (error) {
        // not kept: asked again on the next page
      }
      inDollars(country);
    };
    ask.onerror = function () {
      try {
        sessionStorage.setItem(COUNTRY, '--');
      } catch (error) {
        // asked again on the next page
      }
    };
    ask.send();
  }

  document.addEventListener('DOMContentLoaded', currency);

  // ---------- signing in with google and the rest: back to the page you're on (its address, nothing after it) ----------
  document.addEventListener('DOMContentLoaded', function () {
    Array.prototype.slice.call(document.querySelectorAll('a[data-signin]')).forEach(function (a) {
      a.href = a.href.split('?')[0] + '?back=' + encodeURIComponent(location.protocol + '//' + location.host + location.pathname);
    });
  });

  // ---------- something's down (the status page's checks): a line at the top of every page says so ----------
  // asked once every 5 minutes at most (kept for the visit), quietly, and never on the status page (it says it all)
  // what each one down means for you, and what still works. apps and ways to sign in, a line for all of them
  var STATUS_SAYS = {
    api: 'doremi.chat can\'t be reached right now: the chat, signing in and your account wait on it.',
    matching: 'Matching people isn\'t working right now, so new messages can\'t reach anyone yet. Try again in a little while.',
    ai: 'Ibot and AI answers aren\'t working right now. Try them again in a little while.',
    plans: 'We can\'t check plans right now: yours stays as it was, and buying one may take a while to show.',
    captcha: 'The spam check isn\'t loading right now, so signing in may not work while it\'s busy.',
    email: 'Emails aren\'t going out right now, so sign-in codes may not arrive. Try again in a little while.'
  };
  var STATUS_APPS = {whatsapp: 'WhatsApp', telegram: 'Telegram', messenger: 'Messenger', instagram: 'Instagram', discord: 'Discord'};
  var STATUS_SIGNIN = {
    'signin-google': 'Google', 'signin-microsoft': 'Microsoft', 'signin-apple': 'Apple', 'signin-discord': 'Discord',
    'signin-telegram': 'Telegram'
  };

  function and(names) {
    return names.length === 1 ? names[0] : names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];
  }

  // the lines for what's down (keys from the checks)
  function statusLines(down) {
    var lines = [];
    var apps = [];
    var signin = [];
    var has = {};
    var i;

    for (i = 0; i < down.length; i++) {
      has[down[i]] = true;
    }
    for (i = 0; i < down.length; i++) {
      if (STATUS_SAYS[down[i]]) {
        lines.push(STATUS_SAYS[down[i]]);
      } else if (STATUS_APPS[down[i]]) {
        apps.push(STATUS_APPS[down[i]]);
      } else if (STATUS_SIGNIN[down[i]]) {
        signin.push(STATUS_SIGNIN[down[i]]);
      }
    }
    if (apps.length) {
      // the web only helps when matching and the backend work
      lines.push('Replies in ' + and(apps) + ' aren\'t getting through right now.'
        + (has.matching || has.api ? '' : ' You can write to doremi.chat here on the web meanwhile.'));
    }
    if (signin.length) {
      // and email only helps when it's going out and the spam check loads
      lines.push('Signing in with ' + and(signin) + ' isn\'t working right now.'
        + (has.email || has.captcha || has.api ? '' : ' Use your email instead.'));
    }
    return lines;
  }

  // one warning at most on a page, whatever asks for it: a new one takes the old one's place (a product's maintenance
  // notice, from the page itself, stays)
  function statusWarn(down) {
    var main = document.getElementById('main');
    var lines = statusLines(down || []);
    var old = document.querySelectorAll('.status-warn:not([data-maintenance])');
    var box;
    var line;
    var link;
    var i;

    for (i = 0; i < old.length; i++) {
      old[i].parentNode.removeChild(old[i]);
    }
    if (!main || !lines.length) {
      return;
    }
    box = document.createElement('div');
    box.className = 'status-warn';
    box.setAttribute('role', 'status');
    for (i = 0; i < lines.length; i++) {
      line = document.createElement('p');
      line.appendChild(document.createTextNode(lines[i] + (i === lines.length - 1 ? ' ' : '')));
      if (i === lines.length - 1) {
        link = document.createElement('a');
        link.href = '/status/';
        link.textContent = 'Status';
        line.appendChild(link);
      }
      box.appendChild(line);
    }
    main.insertBefore(box, main.firstChild);
  }

  function statusCheck() {
    var KEY = 'idealistic-status-2';
    var kept = null;

    if (location.pathname === '/status/' || !plainFetch || navigator.onLine === false) {
      return;
    }
    try {
      kept = JSON.parse(sessionStorage.getItem(KEY) || 'null');
    } catch (error) {
      kept = null;
    }
    if (kept && new Date().getTime() - kept.at < 5 * 60 * 1000) {
      statusWarn(kept.down);
      return;
    }
    plainFetch.apply(window, limited(['https://api.doremi.chat/status'])).then(function (res) {
      // a server error is our backend down; anything else that isn't the checks (not there yet) says nothing
      if (res.status >= 500) {
        return {checks: [{key: 'api', state: 'down'}]};
      }
      return res.json().catch(function () { return {}; });
    }).then(function (body) {
      var down = [];
      var i;

      for (i = 0; i < (body.checks || []).length; i++) {
        if (body.checks[i].state === 'down' && body.checks[i].key !== 'site') {
          down.push(body.checks[i].key);
        }
      }
      return down;
    }, function () {
      // no answer we may read: ask once more without reading it. if it answers at all it's there (an older backend
      // without these checks); if not, everything in doremi.chat waits on it
      return plainFetch.apply(window, limited(['https://api.doremi.chat/status', {mode: 'no-cors'}])).then(function () {
        return [];
      }, function () {
        return navigator.onLine === false ? [] : ['api'];
      });
    }).then(function (down) {
      try {
        sessionStorage.setItem(KEY, JSON.stringify({at: new Date().getTime(), down: down}));
      } catch (error) {
        // asked again on the next page
      }
      statusWarn(down);
    });
  }

  document.addEventListener('DOMContentLoaded', statusCheck);

  // ---------- click's icon: the page you're on goes with you to the water ----------
  // each heading starts a part, the words under it follow; a long part is cut at a sentence, so every part can be
  // read at once. click.js shows them one after another, and its back button brings you here again
  var PART = 300;

  // an element's words as you read them: a space where a line breaks or a box ends, and none of the little things
  // that aren't words (the ⓘ buttons, a plan's note, ticks, icons)
  var SKIP = /\b(more|plan-note|tick|click-spot|tile|sprite|bell-count)\b/;

  function wordsOf(el, out) {
    for (var n = el.firstChild; n; n = n.nextSibling) {
      if (n.nodeType === 3) {
        out.push(n.nodeValue);
      } else if (n.nodeType === 1) {
        if (/^(SVG|svg|BUTTON|SCRIPT|STYLE|INPUT|SELECT|TEXTAREA)$/.test(n.tagName)
          || (typeof n.className === 'string' && SKIP.test(n.className))) {
          continue;
        }
        if (n.tagName === 'BR') {
          out.push(' ');
          continue;
        }
        wordsOf(n, out);
        out.push(/^(A|B|I|EM|STRONG|CODE|TT|KBD|SPAN|TIME|WBR)$/.test(n.tagName) ? '' : ' ');
      }
    }
    return out;
  }

  function words(el) {
    return wordsOf(el, []).join('').replace(/\s+/g, ' ').replace(/\s+([.,:;!?])/g, '$1').replace(/^\s+|\s+$/g, '');
  }

  function insideOne(el, main, picked) {
    for (var x = el.parentNode; x && x !== main; x = x.parentNode) {
      if (picked.indexOf(x) >= 0 || /^(NAV|FORM|SCRIPT|STYLE|BUTTON|SELECT|TEXTAREA)$/.test(x.tagName)
        || (x.className && typeof x.className === 'string' && /\b(click-spot|sprite|tabs)\b/.test(x.className))) {
        return true;
      }
    }
    return false;
  }

  // the page's own name (every tab just says iDEALISTIC®): its share title, before " | "
  function pageName() {
    var og = document.querySelector('meta[property="og:title"]');
    return ((og && og.getAttribute('content')) || document.title).split(' | ')[0];
  }

  function pageParts() {
    var main = document.getElementById('main') || document.body;
    var WHAT = 'h1, h2, h3, .title, .plan-name, summary, .lead, p, li, dt, dd, .more-text';
    // the page, and the latest news under it (it's on every page, above the footer)
    var latest = document.getElementById('latest');
    var picked = [];
    var parts = [];
    var part = null;
    var seen = {};
    var i;
    var from = [main];

    if (latest && !main.contains(latest)) {
      from.push(latest);
    }
    for (var r = 0; r < from.length; r++) {
      var found = from[r].querySelectorAll(WHAT);

      for (i = 0; i < found.length; i++) {
        picked.push(found[i]);
      }
    }
    for (i = 0; i < picked.length; i++) {
      var el = picked[i];
      var text = words(el);

      // said once is enough: the same words again (a hint every plan has) aren't shown again
      if (!text || text.length < 2 || insideOne(el, latest && latest.contains(el) ? latest : main, picked) || seen['_' + text]) {
        continue;
      }
      seen['_' + text] = true;
      if (/^(H1|H2|H3|SUMMARY)$/.test(el.tagName) || /\b(title|plan-name)\b/.test(el.className)) {
        part = {h: text, t: []};
        parts.push(part);
      } else {
        if (!part) {
          part = {h: pageName(), t: []};
          parts.push(part);
        }
        // a list's items read as sentences
        part.t.push(/[.!?:]$/.test(text) ? text : text + '.');
      }
    }
    // each part at most PART long: cut at the end of a sentence, the heading again on each piece
    var out = [];

    for (i = 0; i < parts.length; i++) {
      var sentences = parts[i].t.join(' ').match(/[^.!?]+[.!?]*\s*/g) || [''];
      var piece = '';

      for (var j = 0; j < sentences.length; j++) {
        if (piece && (piece + sentences[j]).length > PART) {
          out.push({h: parts[i].h, t: piece.replace(/\s+$/, '')});
          piece = '';
        }
        piece += sentences[j];
      }
      out.push({h: parts[i].h, t: piece.replace(/\s+$/, '').slice(0, PART * 2)});
    }
    // a step with little to read shares its turn with the ones after it, up to a part's length (the same heading
    // once, its words together)
    var steps = [];
    var sizeOf = function (step) {
      var n = 0;

      for (var k = 0; k < step.items.length; k++) {
        n += step.items[k].h.length + step.items[k].t.length;
      }
      return n;
    };

    for (i = 0; i < out.length; i++) {
      var last = steps[steps.length - 1];

      if (last && sizeOf(last) < PART * 0.6 && sizeOf(last) + out[i].h.length + out[i].t.length <= PART) {
        var tail = last.items[last.items.length - 1];

        if (tail.h === out[i].h) {
          tail.t += ' ' + out[i].t;
        } else {
          last.items.push({h: out[i].h, t: out[i].t});
        }
      } else {
        steps.push({items: [{h: out[i].h, t: out[i].t}]});
      }
    }
    return steps.slice(0, 80);
  }

  document.addEventListener('click', function (event) {
    var a = up(event.target, function (el) { return el.tagName === 'A' && /\bclick-spot\b/.test(el.className); });

    if (!a) {
      return;
    }
    // the water starts at the step of the part it was clicked in: its heading's, the first when it has none (the top)
    var parts = pageParts();
    var start = 0;
    var heading = up(a, function (el) { return /^H[1-3]$/.test(el.tagName); });

    if (heading) {
      var said = words(heading);

      for (var k = 0; k < parts.length && !start; k++) {
        for (var m = 0; m < parts[k].items.length; m++) {
          if (parts[k].items[m].h === said) {
            start = k;
            break;
          }
        }
      }
    }
    try {
      sessionStorage.setItem('idealistic-click', JSON.stringify({url: location.href, title: pageName(),
        parts: parts, start: start}));
    } catch (e) {
      // no storage (a private window, full): the water, without the page
    }
  }, true);

  // ---------- leaving for another of our pages ----------
  // pointing at (or touching) a link of ours fetches its page ahead; clicking it, everything slowly fades to gray but
  // what you clicked, until the next page is there
  var fetched = {};

  function ours(a) {
    if (!a || !a.href || a.target || a.hasAttribute('download')) {
      return false;
    }
    if (a.protocol !== window.location.protocol || a.host !== window.location.host) {
      return false;
    }
    // somewhere else on this same page (nothing loads); the same page again does load, and fades like any other
    return !(a.pathname === window.location.pathname && a.search === window.location.search && a.hash);
  }

  function linkOf(target) {
    return up(target, function (el) { return el.tagName === 'A'; });
  }

  function ahead(event) {
    var a = linkOf(event.target);
    var hint;

    if (!ours(a) || fetched[a.href] || /\b(leaving|waiting)\b/.test(root.className)) {
      return;
    }
    fetched[a.href] = true;
    hint = document.createElement('link');
    hint.rel = 'prefetch';
    hint.href = a.href;
    document.head.appendChild(hint);
    // and its scripts and stylesheets, so the next page has them all when it comes in
    if (window.fetch && plainFetch) {
      plainFetch.apply(window, limited([a.href, {credentials: 'same-origin'}])).then(function (res) {
        return res.ok ? res.text() : '';
      }).then(function (html) {
        var found = /<script[^>]+src="([^"]+)"|<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/g;
        var m, url, more;

        while ((m = found.exec(html))) {
          url = m[1] || m[2];
          if (url && !fetched[url] && url.charAt(0) === '/') {
            fetched[url] = true;
            more = document.createElement('link');
            more.rel = 'prefetch';
            more.href = url;
            document.head.appendChild(more);
          }
        }
      }).catch(function () {
        // only the page itself ahead, then
      });
    }
  }

  document.addEventListener('mouseover', ahead);
  document.addEventListener('focusin', ahead);
  document.addEventListener('touchstart', ahead);

  // the gray, made once (drawn clear first, so it comes slowly)
  function veil() {
    var v = document.getElementById('veil');

    if (!v) {
      v = document.createElement('div');
      v.id = 'veil';
      v.setAttribute('aria-hidden', 'true');
      document.body.appendChild(v);
      v.getBoundingClientRect();
    }
    return v;
  }

  // what you clicked stays in colour: it, and whatever holds it in a layer of its own, above the gray
  function raise(chosen) {
    var el;

    for (el = chosen; el && el !== document.body && el.nodeType === 1; el = el.parentNode) {
      if (el === chosen || window.getComputedStyle(el).zIndex !== 'auto') {
        if (window.getComputedStyle(el).position === 'static') {
          el.style.position = 'relative';
        }
        el.className += ' chosen-up';
      }
    }
  }

  // the place you're going to, picked in the navigation before it opens: the colour moves there from the place you're
  // on (none, going somewhere that isn't one of them)
  function pick(a) {
    var nav = document.querySelector('nav.nav');
    var links = nav ? nav.querySelectorAll('a') : [];
    var i;

    if (!nav) {
      return;
    }
    for (i = 0; i < links.length; i++) {
      if (links[i].pathname === a.pathname) {
        links[i].className += ' picked';
      }
    }
    nav.className += ' picking';
  }

  function unpick() {
    var nav = document.querySelector('nav.nav');
    var picked = document.querySelectorAll('nav.nav .picked');
    var i;

    if (nav) {
      nav.className = nav.className.replace(/\s*\bpicking\b/g, '');
    }
    for (i = 0; i < picked.length; i++) {
      picked[i].className = picked[i].className.replace(/\s*\bpicked\b/g, '');
    }
  }

  // in colour again, all of it
  function lower() {
    var up2 = document.querySelectorAll('.chosen-up');
    var i;

    for (i = 0; i < up2.length; i++) {
      up2[i].className = up2[i].className.replace(/\s*\bchosen-up\b/g, '');
    }
  }

  document.addEventListener('click', function (event) {
    var a = linkOf(event.target);

    if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !ours(a)) {
      return;
    }
    veil();
    raise(a);
    pick(a);
    root.className += ' leaving';
    try {
      window.sessionStorage.setItem(ARRIVE, String(Date.now()));
      window.sessionStorage.setItem(ARRIVE + '-link', a.getAttribute('href'));
    } catch (error) {
      // the next page just appears
    }
  });

  // back here from the next page (the browser kept this one): in colour again
  window.addEventListener('pageshow', function (event) {
    if (!event.persisted) {
      return;
    }
    root.className = root.className.replace(/\s*\b(leaving|waiting)\b/g, '');
    lower();
    release();
    // and the place you're on is the one in colour again
    unpick();
  });

  // ---------- waiting for our server, after you did something ----------
  // the same gray while the answer comes: everything but what you pressed fades (only once it takes more than a
  // moment, so a quick answer never flashes), and fades back in with what changed: signed in, an account made or
  // deleted, a file ready. a few requests one after another are one wait. the chat's message box never waits on it:
  // writing to people stays as it is (data-no-veil)
  var acted = null; // what you pressed or sent, and when
  var pending = 0;
  var starting = null;
  var ending = null;
  // meanwhile the rest of the page waits: what it asks for on its own goes once the gray lifts (never, when leaving),
  // so what you're waiting for has the connection to itself
  var held = [];

  function busy() {
    return Boolean(starting) || /\b(leaving|waiting)\b/.test(root.className);
  }

  function release() {
    var go = held;
    var i;

    held = [];
    for (i = 0; i < go.length; i++) {
      go[i]();
    }
  }

  function noted(event) {
    var el = event.type === 'submit'
      ? event.submitter || (event.target.contains(document.activeElement) ? document.activeElement : event.target)
      : up(event.target, function (x) { return /^(BUTTON|A|INPUT|SELECT|SUMMARY|FORM)$/.test(x.tagName); });

    acted = el && !up(el, function (x) { return x.hasAttribute('data-no-veil'); }) ? {el: el, at: Date.now()} : null;
  }

  document.addEventListener('click', noted, true);
  document.addEventListener('submit', noted, true);

  function begin() {
    var chosen;

    if (!acted || Date.now() - acted.at > 1000) {
      return false;
    }
    pending++;
    clearTimeout(ending);
    ending = null;
    if (pending === 1 && !starting && !/\bwaiting\b/.test(root.className)) {
      chosen = acted.el;
      starting = setTimeout(function () {
        starting = null;
        veil();
        raise(chosen);
        root.className += ' waiting';
      }, 150);
    }
    return true;
  }

  function end() {
    pending = Math.max(0, pending - 1);
    if (pending) {
      return;
    }
    // the next request of the same thing, if there is one, is the same wait
    if (acted) {
      acted.at = Date.now();
    }
    ending = setTimeout(function () {
      ending = null;
      clearTimeout(starting);
      starting = null;
      root.className = root.className.replace(/\s*\bwaiting\b/g, '');
      if (!busy()) {
        release();
      }
      setTimeout(function () {
        if (!/\b(leaving|waiting)\b/.test(root.className)) {
          lower();
        }
      }, 1700);
    }, 250);
  }

  // no page waits long on a server (ours, or anyone's): past this a call fails like a lost connection, and the page
  // says so. sending messages and photos, and a download of your data, get longer
  var WAIT = 20000;
  var WAIT_LONG = 60000;

  function waitFor(url) {
    return /\/web\/(say|image|export)\b/.test(String(url)) ? WAIT_LONG : WAIT;
  }

  function limited(args) {
    var init = args[1] || {};
    var copy = {};
    var stop;
    var k;

    if (!window.AbortController || init.signal) {
      return args;
    }
    stop = new AbortController();
    setTimeout(function () {
      stop.abort();
    }, waitFor(args[0] && args[0].url ? args[0].url : args[0]));
    for (k in init) {
      if (Object.prototype.hasOwnProperty.call(init, k)) {
        copy[k] = init[k];
      }
    }
    copy.signal = stop.signal;
    return [args[0], copy];
  }

  var plainFetch = window.fetch || null;

  if (window.fetch) {
    window.fetch = function () {
      var args = limited(arguments);
      var counted = begin();
      var settled = arrivingRequest();
      var answer;

      if (!counted && busy()) {
        return new Promise(function (resolve, reject) {
          held.push(function () {
            plainFetch.apply(window, args).then(resolve, reject);
          });
        });
      }
      answer = plainFetch.apply(window, args);
      if (settled) {
        answer.then(settled, settled);
      }

      if (counted) {
        answer.then(end, end);
      }
      return answer;
    };
  }
  var plainSend = XMLHttpRequest.prototype.send;

  XMLHttpRequest.prototype.send = function () {
    var request = this;
    var args = arguments;
    var settled = arrivingRequest();

    // the same wait for these, and running out of it is the same as no connection
    try {
      if (!this.timeout) {
        this.timeout = WAIT;
      }
    } catch (error) {
      // a request that waits in place can't have one
    }
    if (!this.ontimeout && this.onerror) {
      this.ontimeout = this.onerror;
    }

    if (settled) {
      this.addEventListener('loadend', settled);
    }
    if (begin()) {
      this.addEventListener('loadend', end);
    } else if (busy()) {
      held.push(function () {
        plainSend.apply(request, args);
      });
      return undefined;
    }
    return plainSend.apply(this, args);
  };

  // an answer that takes you to another page: it fades in from this gray
  window.addEventListener('beforeunload', function () {
    if (/\b(leaving|waiting)\b/.test(root.className)) {
      try {
        window.sessionStorage.setItem(ARRIVE, String(Date.now()));
      } catch (error) {
        // it just appears
      }
    }
  });

  // signed in to doremi.chat on this browser
  function signedIn() {
    try {
      var s = JSON.parse(window.localStorage.getItem('doremi-web') || 'null');
      return Boolean(s && s.inbox && s.token);
    } catch (error) {
      return false;
    }
  }

  // the person's dot: green, or yellow (a strike, or a day it's deleted) or red (can't write, or deleted soon)
  function standing(level) {
    var you = document.getElementById('you');

    if (!you || !/\bin\b/.test(you.className)) {
      return;
    }
    you.className = you.className.replace(/\s*\b(warn|bad)\b/g, '') + (level === 'warn' || level === 'bad' ? ' ' + level : '');
    you.setAttribute('title', level === 'ok' ? 'Your account (signed in)' : 'Your account: it needs a look');
  }

  // signed in: a dot on the person (once the page is there, and again whenever the sign-in changes)
  function youDot() {
    var you = document.getElementById('you');

    if (!you) {
      return;
    }
    you.className = you.className.replace(/\s*\b(in|warn|bad)\b/g, '') + (signedIn() ? ' in' : '');
    you.setAttribute('title', signedIn() ? 'Your account (signed in)' : 'Your account');
  }

  document.addEventListener('DOMContentLoaded', youDot);

  // signed in or out on this page (the chat, the account page), in another tab, or this page came back from the
  // back button as it was: the person, the bell and the account's standing follow
  function accountChanged() {
    youDot();
    if (window.idealistic.accountChanged) {
      window.idealistic.accountChanged();
    }
  }

  window.addEventListener('idealistic-account', accountChanged);
  window.addEventListener('storage', function (event) {
    if (event.key === 'doremi-web' || event.key === null) {
      accountChanged();
    }
  });
  window.addEventListener('pageshow', function (event) {
    if (event.persisted) {
      accountChanged();
    }
  });

  // ---------- the bell, beside your account ----------
  // a tap opens its notes. "getting to know us": a note for each of our places, each with its version (a whole number
  // from 0, raised when something's new there). a note shows until you've seen that place at its version (been there,
  // or said got it), and how many are left is on the bell. what you've seen is kept in a cookie and, signed in, with
  // your account too, so it follows you. signed in, your notifications come first: turned on right here, on any page,
  // for everything doremi.chat sends you, whichever app you use
  var SEEN = 'idealistic-seen';
  var PUSHED = 'idealistic-push';

  function readSeen() {
    var out = {};
    var m = /(?:^|;\s*)idealistic-seen=([^;]*)/.exec(document.cookie);
    var parts = m ? decodeURIComponent(m[1]).split('|') : [];
    var i, kv;

    for (i = 0; i < parts.length && i < 64; i++) {
      kv = /^([a-z0-9.-]{1,32}):(\d{1,10})$/.exec(parts[i]);
      if (kv && Number(kv[2]) <= 4294967295) {
        out[kv[1]] = Number(kv[2]) >>> 0;
      }
    }
    return out;
  }

  function writeSeen(seen) {
    var parts = [];
    var key;

    for (key in seen) {
      if (Object.prototype.hasOwnProperty.call(seen, key)) {
        parts.push(key + ':' + (seen[key] >>> 0));
      }
    }
    document.cookie = SEEN + '=' + encodeURIComponent(parts.join('|')) + '; max-age=31536000; path=/; samesite=lax' +
      (window.location.protocol === 'https:' ? '; secure' : '');
  }

  function account() {
    try {
      var s = JSON.parse(window.localStorage.getItem('doremi-web') || 'null');
      return s && s.inbox && s.token ? s : null;
    } catch (error) {
      return null;
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    var bell = document.getElementById('bell');
    var panel = document.getElementById('bell-panel');
    var api = bell ? bell.getAttribute('data-api') || '' : '';
    var seen = readSeen();
    var notes, i, here;

    if (!bell || !panel) {
      return;
    }
    notes = panel.querySelectorAll('[data-note]');

    function post(path, body) {
      return plainFetch.apply(window, limited([api + path, {
        method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify(body)
      }])).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (data) { return {status: r.status, data: data}; });
      });
    }

    function count() {
      var left = 0;
      var badge = document.getElementById('bell-count');
      var at;

      for (i = 0; i < notes.length; i++) {
        at = seen[notes[i].getAttribute('data-product')];
        notes[i].hidden = at !== undefined && at >= Number(notes[i].getAttribute('data-version'));
        left += notes[i].hidden ? 0 : 1;
      }
      document.getElementById('bell-none').hidden = left > 0;
      document.getElementById('bell-know').hidden = left === 0;
      badge.hidden = left === 0;
      badge.textContent = String(left);
      // installed: the app's icon carries the count too, like any app's
      if (root.hasAttribute('data-installed') && navigator.setAppBadge) {
        (left ? navigator.setAppBadge(left) : navigator.clearAppBadge()).catch(function () {});
      }
      // news: the bell rings now and then
      bell.className = bell.className.replace(/\s*\bnews\b/g, '') + (left ? ' news' : '');
    }

    // seen, at its version: kept here, and with the account when signed in
    function remember(note) {
      var key = note.getAttribute('data-product');
      var version = Number(note.getAttribute('data-version')) >>> 0;
      var add = {};
      var s = account();

      if (seen[key] !== undefined && seen[key] >= version) {
        return;
      }
      seen[key] = version;
      writeSeen(seen);
      count();
      add[key] = version;
      if (s && window.fetch) {
        post('/web/seen', {inbox: s.inbox, token: s.token, seen: add}).catch(function () {});
      }
    }

    // this page: seen (doremi.chat is / and /doremi.chat/)
    here = window.location.pathname === '/doremi.chat/' ? '/' : window.location.pathname;
    for (i = 0; i < notes.length; i++) {
      if (notes[i].getAttribute('data-note') === here) {
        remember(notes[i]);
      }
    }
    count();
    // signed in: what the account has seen, with what this browser has (the higher of each), from now on in both
    function syncAccount() {
      if (!account() || !window.fetch) {
        return;
      }
      post('/web/seen', {inbox: account().inbox, token: account().token, seen: seen}).then(function (r) {
        var key;

        if (r.status === 200 && r.data && r.data.seen) {
          for (key in r.data.seen) {
            if (Object.prototype.hasOwnProperty.call(r.data.seen, key) && /^[a-z0-9.-]{1,32}$/.test(key)) {
              seen[key] = Math.max(seen[key] || 0, r.data.seen[key] >>> 0);
            }
          }
          writeSeen(seen);
          count();
        }
        // how the account stands: the person's dot turns yellow or red, and the account page says why
        if (r.status === 200 && r.data && r.data.standing) {
          standing(r.data.standing.level);
        }
      }).catch(function () {});
    }

    syncAccount();

    function open(on) {
      panel.hidden = !on;
      bell.setAttribute('aria-expanded', String(on));
    }

    bell.addEventListener('click', function (event) {
      // the bell's own: the tap that opens it never reaches what closes it
      event.stopPropagation();
      document.getElementById('bell-me').hidden = !account();
      // one panel at a time: the look's closes
      if (document.getElementById('looks-panel')) {
        document.getElementById('looks-panel').hidden = true;
      }
      checkState();
      count();
      open(panel.hidden);
    });
    panel.addEventListener('click', function (event) {
      var x = up(event.target, function (el) { return el.hasAttribute('data-note-x'); });

      if (x) {
        remember(x.parentNode);
      }
    });
    // a tap anywhere else, or escape: it closes
    document.addEventListener('click', function (event) {
      if (!panel.hidden && !panel.contains(event.target) && !bell.contains(event.target)) {
        open(false);
      }
    });
    document.addEventListener('keydown', function (event) {
      if ((event.key === 'Escape' || event.keyCode === 27) && !panel.hidden) {
        open(false);
        bell.focus();
      }
    });

    // ---------- notifications on this browser, from the bell ----------
    var ua = navigator.userAgent;
    var apple = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    var homeScreen = window.navigator.standalone === true ||
      Boolean(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
    var canPush = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && Boolean(window.fetch);
    var button = document.getElementById('bell-push');

    function pushOn() {
      try {
        return canPush && Notification.permission === 'granted' && pushedFor() === (account() ? account().inbox : '');
      } catch (error) {
        return false;
      }
    }

    function pushState() {
      var on = pushOn();
      var why = on ? null : (account() ? cannot() : null);

      bell.className = bell.className.replace(/\s*\bon\b/g, '') + (on ? ' on' : '');
      button.textContent = on ? 'Send a test notification' : 'Turn on notifications';
      // the dot: green on, red off, yellow when this browser can't (signed out: none, no notifications without an account)
      state(!account() ? '' : on ? 'on' : why ? 'warn' : 'off');
      document.getElementById('bell-on').hidden = !on;
      // can't here: said right away, with how to fix it, instead of a button that won't work
      button.hidden = Boolean(why) && why[1] !== 'blocked';
      if (why) {
        say(why[0], why[1]);
      }
    }

    // what happened, and when it can't simply be turned on, the page that says how (its own page for the harder cases)
    var HOW = '/doremi.chat/notifications/';
    var HOW_PAGES = {
      blocked: HOW + 'blocked/', iphone: HOW + 'iphone/', browser: HOW + 'browser/', missing: HOW + 'not-showing/'
    };

    function say(text, how) {
      var link = document.getElementById('bell-how');

      document.getElementById('bell-status').textContent = text;
      link.hidden = !how;
      if (how) {
        link.href = HOW_PAGES[how] || HOW;
        link.textContent = how === 'missing' ? 'Didn\'t get it?' : 'How to fix it';
      }
    }

    // why this browser can't, before even trying: an app's own browser, an iPhone outside the Home Screen or too old,
    // a browser without notifications
    var inApp = /FBAN|FBAV|Instagram|TikTok|musical_ly|Snapchat|Line\/|LinkedInApp|Twitter|Pinterest|Telegram|WhatsApp/.test(ua);
    var iosVersion = /OS (\d+)_(\d+)/.exec(ua);

    function cannot() {
      if (inApp) {
        return ['This app\'s own browser can\'t show notifications: open doremi.chat in Safari or Chrome instead.', 'browser'];
      }
      if (apple && iosVersion && (Number(iosVersion[1]) < 16 || (Number(iosVersion[1]) === 16 && Number(iosVersion[2]) < 4))) {
        return ['Notifications need iOS 16.4 or later: update your iPhone or iPad first.', 'iphone'];
      }
      if (apple && !homeScreen) {
        return ['On iPhone and iPad, notifications come from the Home Screen: add doremi.chat to it, open it from there, then come back to the bell.', 'iphone'];
      }
      if (!canPush) {
        return ['This device or browser can\'t receive web notifications (or not in a private window): see which can, and what to use instead.', 'browser'];
      }
      if (Notification.permission === 'denied') {
        return ['Notifications are blocked for this website in this browser.', 'blocked'];
      }
      return null;
    }

    // what this browser really has: allowed, and subscribed. the bell says so, so nobody turns them on twice
    // which account this browser's notifications were turned on for (its inbox): on only for that one. ("1", from
    // before, was whoever was signed in)
    function pushedFor() {
      var v = null;

      try {
        v = window.localStorage.getItem(PUSHED);
        if (v === '1' && account()) {
          v = account().inbox;
          window.localStorage.setItem(PUSHED, v);
        }
      } catch (error) {
        // as it is
      }
      return v;
    }

    function checkState() {
      if (!canPush || Notification.permission !== 'granted' || !navigator.serviceWorker.getRegistration) {
        setOn(false);
        return;
      }
      navigator.serviceWorker.getRegistration('/doremi.chat/').then(function (reg) {
        return reg ? reg.pushManager.getSubscription() : null;
      }).then(function (sub) {
        // a subscription for another account isn't this one's
        setOn(Boolean(sub) && Boolean(account()) && pushedFor() === account().inbox);
      }).catch(function () {
        setOn(false);
      });
    }

    function setOn(on) {
      try {
        if (on) {
          window.localStorage.setItem(PUSHED, account().inbox);
        } else if (!account() || pushedFor() === account().inbox) {
          window.localStorage.removeItem(PUSHED);
        }
      } catch (error) {
        // as it is
      }
      pushState();
    }

    function deviceId() {
      var id = null;
      var bytes, k;

      try {
        id = window.localStorage.getItem('idealistic-device');
      } catch (error) {
        id = null;
      }
      if (!id) {
        bytes = window.crypto.getRandomValues(new Uint8Array(12));
        id = '';
        for (k = 0; k < bytes.length; k++) {
          id += (bytes[k] < 16 ? '0' : '') + bytes[k].toString(16);
        }
        try {
          window.localStorage.setItem('idealistic-device', id);
        } catch (error) {
          // a new id next time: it only adds another browser to %'s list
        }
      }
      return id;
    }

    // which device and browser this is ("Safari on iPhone"), for %'s list
    function deviceLabel() {
      var ipad = /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
      var device = ipad ? 'iPad' : /iPhone|iPod/.test(ua) ? 'iPhone' : /Android/.test(ua) ? 'Android'
        : /CrOS/.test(ua) ? 'ChromeOS' : /Macintosh/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows'
          : /Linux/.test(ua) ? 'Linux' : 'this device';
      var browser = /Edg(e|A|iOS)?\//.test(ua) ? 'Edge' : /SamsungBrowser/.test(ua) ? 'Samsung Internet'
        : /OPR\/|Opera/.test(ua) ? 'Opera' : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /Chrome|CriOS/.test(ua) ? 'Chrome'
          : /Safari/.test(ua) ? 'Safari' : 'Browser';

      return browser + ' on ' + device;
    }

    function keyBytes(text) {
      var raw = window.atob(text.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((text.length + 3) % 4));
      var out = new Uint8Array(raw.length);
      var k;

      for (k = 0; k < raw.length; k++) {
        out[k] = raw.charCodeAt(k);
      }
      return out;
    }

    // the worker that shows notifications, running (registered for /doremi.chat/: a page outside it never gets
    // navigator.serviceWorker.ready, so wait for the registration's own worker)
    function working(reg) {
      var w = reg.installing || reg.waiting;

      if (reg.active || !w) {
        return reg;
      }
      return new Promise(function (done) {
        w.addEventListener('statechange', function () {
          if (w.state === 'activated') {
            done(reg);
          }
        });
      });
    }

    function state(kind) {
      var dot = document.getElementById('bell-state');
      var words = {on: 'Notifications: on', off: 'Notifications: off', warn: 'Notifications: a problem, tap to see'};

      dot.hidden = !kind;
      dot.className = 'bell-state' + (kind ? ' ' + kind : '');
      bell.setAttribute('aria-label', kind ? words[kind] : 'Notifications');
    }

    // every way it can go wrong, said plainly, with the fix
    function failed(error) {
      var name = error && error.name;

      state('warn');

      if (error && error.text) {
        say(error.text, error.how || null);
      } else if (name === 'NotAllowedError') {
        say('Notifications are blocked for this website in this browser.', 'blocked');
      } else if (name === 'AbortError') {
        say('The browser\'s push service said no. In Brave, turn on "Use Google services for push messaging" in its settings; anywhere else, try again in a moment.', 'browser');
      } else if (name === 'NotSupportedError' || name === 'SecurityError' || name === 'InvalidAccessError') {
        say('This browser won\'t keep notifications for this website: it may block site data, or be in a private window.', 'browser');
      } else if (name === 'TypeError' && !navigator.onLine) {
        say('You seem to be offline. Try again once you\'re connected.');
      } else {
        say('That didn\'t work: our server may be busy. Try again in a moment.');
      }
    }

    // a test one from our server to this browser: what your channels' messages look like when they come
    function testNote() {
      var s = account();

      say('Sending a test notification…');
      post('/web/push-test', {inbox: s.inbox, token: s.token, device: deviceId()}).then(function (r) {
        if (r.status === 200) {
          say('Sent: it shows up the way your channels\' messages will, in a few seconds.', 'missing');
        } else if (r.status === 401) {
          say('You were signed out. Sign in again on doremi.chat.');
        } else {
          // turned off in the browser's settings since: on again from here
          try {
            window.localStorage.removeItem(PUSHED);
          } catch (error) {
            // asked again next time
          }
          pushState();
          say('Notifications aren\'t on in this browser any more. Turn on notifications brings them back.');
        }
      }).catch(failed);
    }

    function turnOn() {
      var s = account();
      var reg;

      var why;

      if (!s) {
        return;
      }
      if (pushOn()) {
        testNote();
        return;
      }
      why = cannot();
      if (why) {
        say(why[0], why[1]);
        return;
      }
      say('Turning notifications on…');
      navigator.serviceWorker.register('/doremi.chat/sw.js', {scope: '/doremi.chat/'}).then(working).then(function (r) {
        reg = r;
        return Notification.requestPermission();
      }).then(function (permission) {
        if (permission === 'denied') {
          throw {text: 'Notifications were blocked when the browser asked.', how: 'blocked'};
        }
        if (permission !== 'granted') {
          throw {text: 'The browser\'s question was closed without an answer: tap Turn on notifications again and choose Allow.'};
        }
        return plainFetch.call(window, api + '/push/key');
      }).then(function (res) {
        if (res.status === 503) {
          throw {text: 'Notifications aren\'t switched on at our end yet. We\'re on it: try again later.'};
        }
        if (!res.ok) {
          throw new Error('key');
        }
        return res.text();
      }).then(function (key) {
        return reg.pushManager.getSubscription().then(function (old) {
          return old ? old.unsubscribe() : null;
        }).then(function () {
          return reg.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: keyBytes(key)});
        });
      }).then(function (sub) {
        return post('/web/push', {inbox: s.inbox, token: s.token, sub: sub.toJSON(), device: deviceId(), label: deviceLabel()});
      }).then(function (r) {
        if (r.status === 401) {
          throw {text: 'You were signed out. Sign in again on doremi.chat.'};
        }
        if (r.status !== 200) {
          throw new Error('push');
        }
        try {
          window.localStorage.setItem(PUSHED, account().inbox);
        } catch (error) {
          // asked again next time
        }
        pushState();
        say('Notifications are on. The first one is on its way: the bell has a test one any time.');
      }).catch(failed);
    }

    button.addEventListener('click', turnOn);
    pushState();
    checkState();
    // the chat's tutorial asks for them too
    window.idealistic.notifications = turnOn;
    window.idealistic.notificationsOn = pushOn;
    // another account, or none: the bell's own part and its dot follow
    window.idealistic.accountChanged = function () {
      document.getElementById('bell-me').hidden = !account();
      syncAccount();
      pushState();
      count();
    };
  });
})();

// the browser's own ui over ours: we tell it apart and step aside (system.css). the keyboard on a touch screen,
// zooming in, the installed app's window bar, and chrome's install flag (our own install steps instead)
(function () {
  'use strict';
  var root = document.documentElement;
  var touch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  function flag(name, on) {
    if (on) root.setAttribute(name, '');
    else root.removeAttribute(name);
  }
  function typing(el) {
    return !!el && (el.tagName === 'TEXTAREA' || el.isContentEditable || (el.tagName === 'INPUT' && !/^(button|submit|checkbox|radio|range|color|file|reset|image)$/i.test(el.type)));
  }
  if (touch) {
    document.addEventListener('focusin', function (e) { flag('data-keyboard', typing(e.target)); });
    document.addEventListener('focusout', function () {
      setTimeout(function () { flag('data-keyboard', typing(document.activeElement)); }, 50);
    });
  }
  var vv = window.visualViewport;
  if (vv) {
    var zoom = function () { flag('data-zoomed', vv.scale > 1.05); };
    vv.addEventListener('resize', zoom);
    zoom();
  }
  var wco = navigator.windowControlsOverlay;
  if (wco) {
    var bar = function () { flag('data-wco', wco.visible); };
    wco.addEventListener('geometrychange', bar);
    bar();
  }
  // kept for our own install button (window.installPrompt.prompt()), never shown by itself
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    window.installPrompt = e;
  });
})();
