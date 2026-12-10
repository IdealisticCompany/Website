// a name's own page (/dms.exposed/alice/, /cringe.rip/alice/, the same page for every name): the name from the
// address, looked up on api.doremi.chat/names/<domain>/<name>. a profile shows their doremi.chat name, their
// discoveries and a button to add them, a held one says it's held for sheer.wtf. written the old way, like site.js
(function () {
  'use strict';

  var box = document.getElementById('who');

  if (!box) {
    return;
  }
  var domain = box.getAttribute('data-domain');
  var api = box.getAttribute('data-api') || 'https://api.doremi.chat';
  // only for testing, on this computer: ?api= points it at a stand-in
  var test = /^(127\.0\.0\.1|localhost)$/.test(location.hostname) && /[?&]api=([^&#]+)/.exec(location.search);

  if (test) {
    api = decodeURIComponent(test[1]);
  }
  // like a dns label: letters, digits and hyphens, 1 to 63, no hyphen at either end
  var LABEL = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/;
  var BUTTONS = ['who-add', 'who-join', 'who-open', 'who-shop', 'who-sheer', 'who-again'];
  var name = '';
  var path = /^\/[^\/]+\/([^\/?#]+)/.exec(location.pathname);

  if (path) {
    try {
      name = decodeURIComponent(path[1]).toLowerCase();
    } catch (error) {
      name = '';
    }
  }

  function $(id) {
    return document.getElementById(id);
  }

  // what it is (after the name, in the title), a line on it, and the buttons it gets
  function set(top, words, buttons, claim) {
    $('who-head').textContent = top;
    $('who-says').textContent = words;
    $('who-claim').hidden = !claim;
    for (var i = 0; i < BUTTONS.length; i++) {
      var button = $(BUTTONS[i]);

      if (button) {
        button.hidden = buttons.indexOf(BUTTONS[i]) === -1;
      }
    }
  }

  // a link from the answer, only https
  function safe(url) {
    return typeof url === 'string' && /^https:\/\/[a-z0-9.-]+(\/|$)/i.test(url) ? url : '';
  }

  function make(tag, cls, text) {
    var el = document.createElement(tag);

    if (cls) {
      el.className = cls;
    }
    if (text) {
      el.textContent = text;
    }
    return el;
  }

  // each discovery a card: its name, then its topics in squares, each smaller as its % is (like your account page)
  function discoveries(list) {
    var more = $('who-more');
    var holder = $('who-list');

    list = (list || []).filter(function (d) { return d && d.topics && d.topics.length; });
    more.hidden = !list.length;
    holder.textContent = '';
    if (!list.length) {
      return;
    }
    var grid = make('div', 'grid ' + (list.length === 1 ? 'g1' : 'g3'));
    var rows = [];

    holder.appendChild(grid);
    for (var i = 0; i < list.length; i++) {
      var cell = make('div', 'cell');
      var card = make('div', 'card');
      var title = make('p', 'small');

      title.appendChild(make('b', null, list[i].name || 'A discovery'));
      card.appendChild(title);
      var row = make('div', 'drift-row');

      card.appendChild(row);
      cell.appendChild(card);
      grid.appendChild(cell);
      rows.push(row);
    }
    // squares once the cards are in, so each knows its room: one row, as many as fit
    for (var k = 0; k < list.length; k++) {
      squares(rows[k], list[k].topics.slice(0, 6));
    }
  }

  function squares(row, topics) {
    var top = topics[0][1] || 1;
    var room = Math.max(160, row.clientWidth || 300);
    var used = 0;

    for (var i = 0; i < topics.length; i++) {
      var side = Math.max(56, Math.round(40 + 36 * Math.sqrt(topics[i][1] / top)));

      if ((i ? used + 8 + side : side) > room) {
        break;
      }
      used = i ? used + 8 + side : side;
      // the biggest the darkest grey, the smallest the lightest
      var grey = Math.round(194 + (212 - 194) * (topics.length > 1 ? i / (topics.length - 1) : 0));
      var sq = make('span', 'square');

      sq.style.width = sq.style.height = side + 'px';
      sq.style.background = 'rgb(' + grey + ',' + grey + ',' + grey + ')';
      sq.title = topics[i][1] + '% ' + topics[i][0];
      var pct = make('b', null, topics[i][1] + '%');

      pct.style.fontSize = Math.max(12, Math.round(side * 0.22)) + 'px';
      sq.appendChild(pct);
      sq.appendChild(make('span', null, String(topics[i][0])));
      row.appendChild(sq);
    }
  }

  function show(status, data) {
    if (status === 200 && data) {
      if (data.kind === 'profile') {
        var add = safe(data.add);

        if (add) {
          $('who-add').href = add;
        }
        set(data.handle || 'On doremi.chat', 'Their doremi.chat name and their discoveries. Add them: once you\'re contacts, you can write to each other from anywhere.', ['who-add']);
        discoveries(data.discoveries);
      } else if (data.kind === 'channel' || data.kind === 'group') {
        var join = safe(data.join);

        if (join) {
          $('who-join').href = join;
        }
        set(data.kind === 'channel' ? 'is a channel on doremi.chat.' : 'is a group.',
          data.kind === 'channel' ? 'A topic people join.' : 'A Telegram group or Discord server, kept on its topic by idealistic.chat.',
          join ? ['who-join'] : []);
      } else if (data.kind === 'soon') {
        set('is held for sheer.wtf.', 'Held for its owner until sheer.wtf opens. Coming soon.', ['who-sheer']);
      } else {
        unreachable();
      }
    } else if (status === 404) {
      set('is free.', 'Nobody has it yet, and one name is free for everyone signed in.', ['who-open', 'who-shop'], true);
    } else if (status === 400) {
      set('isn\'t for anyone.', 'Names of brands, official bodies and ours aren\'t for anyone, nor ones made to look like a sign-in.', ['who-shop']);
    } else {
      unreachable();
    }
  }

  function unreachable() {
    set('can\'t be looked up right now.', 'Try again in a moment.', ['who-again']);
  }

  function look() {
    set('is being looked up…', '', []);
    var xhr = new XMLHttpRequest();

    xhr.open('GET', api + '/names/' + encodeURIComponent(domain) + '/' + encodeURIComponent(name));
    xhr.timeout = 10000;
    xhr.onload = function () {
      var data = null;

      try {
        data = JSON.parse(xhr.responseText);
      } catch (error) {
        data = null;
      }
      show(xhr.status, data);
    };
    xhr.onerror = xhr.ontimeout = unreachable;
    xhr.send();
  }

  if (!LABEL.test(name)) {
    $('who-name').textContent = domain;
    set('isn\'t a name.', 'A name is letters, digits and hyphens, up to 63, not starting or ending with a hyphen.', ['who-shop']);
    return;
  }
  var full = name + '.' + domain;
  var spots = document.querySelectorAll('#who [data-name]');

  var bits = full.split('.');
  var win = document.querySelector('.sys-window[data-title]');

  // it may break before a dot when there's little room
  $('who-name').textContent = bits[0];
  for (var b = 1; b < bits.length; b++) {
    $('who-name').appendChild(document.createElement('wbr'));
    $('who-name').appendChild(document.createTextNode('.' + bits[b]));
  }
  // the bar that says the title small, on some systems
  if (win) {
    win.setAttribute('data-title', full);
  }
  for (var i = 0; i < spots.length; i++) {
    spots[i].textContent = name;
  }
  $('who-shop').href = '/shop/' + domain + '/' + name + '/';
  var report = document.querySelector('#who [data-report]');

  if (report) {
    report.href = '/idealistic.help/?subject=' + encodeURIComponent('Report ' + full);
  }
  $('who-again').onclick = look;
  look();
})();
