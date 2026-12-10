// a shop domain's page (/shop/needs.mom/): the name you pick, shown the ways you get it, how to claim it free and the
// button that starts the email to rent more. any other address under the page (/shop/needs.mom/alice/) is the same
// page, with that name filled in. each name is looked up (api.doremi.chat/names): a taken one says where it leads
// instead. written the old way, like site.js
(function () {
  'use strict';

  var form = document.getElementById('rent');

  if (!form) {
    return;
  }
  var domain = form.getAttribute('data-domain');
  var api = form.getAttribute('data-api') || 'https://api.doremi.chat';
  // only for testing, on this computer: ?api= points it at a stand-in
  var test = /^(127\.0\.0\.1|localhost)$/.test(location.hostname) && /[?&]api=([^&#]+)/.exec(location.search);

  if (test) {
    api = decodeURIComponent(test[1]);
  }
  var input = document.getElementById('rent-name');
  var email = document.getElementById('rent-email');
  var go = document.getElementById('rent-go');
  var rule = document.getElementById('rent-rule');
  var free = document.getElementById('rent-free');
  var there = document.getElementById('rent-there');
  var thereSays = document.getElementById('rent-there-says');
  var thereGo = document.getElementById('rent-there-go');
  var top = document.getElementById('rent-top');
  var h1 = top;

  while (h1 && h1.nodeName !== 'H1') {
    h1 = h1.parentNode;
  }
  var accent = h1 ? h1.querySelector('.accent') : null;
  var accentText = accent ? accent.textContent : '';
  var spots = document.querySelectorAll('[data-name]');
  var example = input.getAttribute('placeholder');
  var ruleText = rule.textContent;
  var price = form.getAttribute('data-price');
  // like a dns label: letters, digits and hyphens, 1 to 63, no hyphen at either end
  var LABEL = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/;
  // names no one gets (brands, official bodies, ours, sign-in lookalikes): the build's RESERVED
  var reserved = (form.getAttribute('data-reserved') || '').split(' ');
  var parts = (form.getAttribute('data-reserved-parts') || '').split(' ');
  // where a taken name leads, by what it is
  var KINDS = {
    profile: ['is someone\'s profile.', 'See it'],
    channel: ['is a channel on doremi.chat.', 'Join it'],
    group: ['is a group, kept on its topic by idealistic.chat.', 'Join it'],
    soon: ['is held for its owner until sheer.wtf opens.', 'See it']
  };
  var asked = '';
  var timer = null;

  function taken(name) {
    for (var i = 0; i < reserved.length; i++) {
      if (reserved[i] && name === reserved[i]) {
        return true;
      }
    }
    for (var j = 0; j < parts.length; j++) {
      if (parts[j] && name.indexOf(parts[j]) !== -1) {
        return true;
      }
    }
    return false;
  }

  function clean(value) {
    return value.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 63);
  }

  function contact(name) {
    if (!name) {
      return '/idealistic.help/?subject=' + encodeURIComponent('Rent a name on ' + domain);
    }
    var body = 'I\'d like to rent ' + name + ' on ' + domain + ' (€' + price + ' a month + VAT):\n'
      + '- ' + name + '.' + domain + ' and ' + domain + '/' + name + '\n'
      + '- ' + name + '@' + domain + ', forwarded to my email: ' + (email.checked ? 'yes' : 'no') + '\n';
    return '/idealistic.help/?subject=' + encodeURIComponent('Rent ' + name + '.' + domain)
      + '&body=' + encodeURIComponent(body);
  }

  // a link from the answer, only https
  function safe(url) {
    return typeof url === 'string' && /^https:\/\/[a-z0-9.-]+(\/|$)/i.test(url) ? url : '';
  }

  // the title: the domain alone, or the name on it and what it is now
  function title(name, words) {
    var full = name ? name + '.' + domain : domain;
    var bits = full.split('.');
    var win = document.querySelector('.sys-window[data-title]');

    // it may break before a dot when there's little room
    top.textContent = bits[0];
    for (var i = 1; i < bits.length; i++) {
      top.appendChild(document.createElement('wbr'));
      top.appendChild(document.createTextNode('.' + bits[i]));
    }
    if (accent) {
      accent.textContent = words || accentText;
    }
    // the bar that says the title small, on some systems
    if (win) {
      win.setAttribute('data-title', full);
    }
  }

  // free (or not known): it's offered. taken: where it leads, nothing offered
  function offer(name, data) {
    var kind = data && KINDS[data.kind];

    there.hidden = !kind;
    free.hidden = Boolean(kind);
    if (!kind) {
      return;
    }
    // a profile and a held name have their page here, a channel and a group their own link
    var link = data.kind === 'profile' ? '/dms.exposed/' + name + '/' : data.kind === 'soon' ? '/cringe.rip/' + name + '/' : safe(data.join);

    thereSays.textContent = name + '.' + domain + ' ' + kind[0];
    thereGo.hidden = !link;
    thereGo.href = link || '/';
    thereGo.lastChild.textContent = kind[1];
    title(name, 'is taken.');
  }

  function lookUp(name) {
    asked = name;
    var xhr = new XMLHttpRequest();

    xhr.open('GET', api + '/names/' + encodeURIComponent(domain) + '/' + encodeURIComponent(name));
    xhr.timeout = 10000;
    xhr.onload = function () {
      if (name !== asked) {
        return;
      }
      var data = null;

      try {
        data = JSON.parse(xhr.responseText);
      } catch (error) {
        data = null;
      }
      if (xhr.status === 200 && data) {
        offer(name, data);
      } else if (xhr.status === 404) {
        title(name, 'is free. Make it yours.');
      } else if (xhr.status === 400) {
        update(true);
      }
      // not reachable: it stays offered, as it was
    };
    xhr.send();
  }

  function update(refused) {
    var typed = clean(input.value);

    if (typed !== input.value) {
      input.value = typed;
    }
    var shape = LABEL.test(typed);
    var ok = shape && !taken(typed) && refused !== true;

    for (var i = 0; i < spots.length; i++) {
      spots[i].textContent = typed || example;
    }
    rule.className = 'small ' + (typed && !ok ? 'error' : 'muted');
    rule.textContent = typed && !shape ? 'A name can\'t start or end with a hyphen.'
      : typed && !ok ? 'That name isn\'t for anyone: it belongs to a brand, an official body or us, or looks like a sign-in.' : ruleText;
    go.href = contact(ok ? typed : '');
    go.lastChild.textContent = ok ? 'Rent ' + typed + '.' + domain : 'Rent a name on ' + domain;
    if (refused === true) {
      return;
    }
    // what's typed is looked up once typing stops; until then it's offered
    offer(typed, null);
    title(ok ? typed : '', '');
    asked = '';
    clearTimeout(timer);
    if (ok) {
      timer = setTimeout(function () { lookUp(typed); }, 500);
    }
  }

  // a name in the address: filled in and looked up
  var path = /^\/shop\/[^\/]+\/([^\/?#]+)/.exec(location.pathname);

  if (path) {
    try {
      input.value = clean(decodeURIComponent(path[1]));
    } catch (error) {
      input.value = '';
    }
  }
  input.addEventListener('input', update);
  email.addEventListener('click', function () { go.href = contact(LABEL.test(input.value) && !taken(input.value) ? input.value : ''); });
  update();
})();
