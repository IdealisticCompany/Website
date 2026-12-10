// the status page: asks the backend how everything is (it checks at most once a minute) and fills in each row.
// our website is up if you're reading this. when the backend doesn't answer, it's down and the rest can't be known
// written the old way (var, no arrow functions) so it runs in internet explorer 11 too, like the stylesheet
(function () {
  'use strict';

  var SAYS = {up: 'Working', down: 'Down', off: 'Not set up yet', unknown: 'Can\'t check right now'};
  var api = 'https://api.doremi.chat';
  var at = document.getElementById('status-at');

  // each row names one check or more (a product's, split by spaces): it shows the worst of them. not set up only
  // counts when all of them are
  var states = {};
  var WORST = ['down', 'unknown', 'up', 'off'];

  function set(key, state) {
    states[key] = state;
  }

  function all(state) {
    states = {};
    states['*'] = state;
  }

  function show() {
    var rows = document.querySelectorAll('[data-check]');
    var i, j, keys, state, s, out;

    for (i = 0; i < rows.length; i++) {
      keys = rows[i].getAttribute('data-check').split(' ');
      state = null;
      for (j = 0; j < keys.length; j++) {
        s = states[keys[j]] || states['*'] || 'unknown';
        if (state === null || WORST.indexOf(s) < WORST.indexOf(state)) state = s;
      }
      out = rows[i].getElementsByTagName('span')[1];
      out.className = 'status-state ' + state;
      out.textContent = SAYS[state] || SAYS.unknown;
    }
  }

  function time(ms) {
    var d = new Date(ms);
    var m = d.getMinutes();
    return d.getHours() + ':' + (m < 10 ? '0' : '') + m;
  }

  var xhr = new XMLHttpRequest();
  xhr.open('GET', api + '/status');
  xhr.timeout = 15000;
  xhr.onload = function () {
    var body = null;
    var i;

    try {
      body = JSON.parse(xhr.responseText);
    } catch (error) {
      body = null;
    }
    if (xhr.status !== 200 || !body || !body.checks) {
      xhr.onerror();
      return;
    }
    all('unknown');
    for (i = 0; i < body.checks.length; i++) {
      set(body.checks[i].key, body.checks[i].state);
    }
    set('api', 'up');
    set('site', 'up');
    show();
    at.textContent = 'Checked at ' + time(body.at || new Date().getTime()) + '. Open this page again to check again.';
  };
  xhr.onerror = xhr.ontimeout = function () {
    all('unknown');
    set('api', 'down');
    set('site', 'up');
    show();
    at.textContent = 'The backend didn\'t answer, so the rest can\'t be checked from here right now.';
  };
  xhr.send();
})();
