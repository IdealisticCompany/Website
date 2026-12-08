// the status page: asks the backend how everything is (it checks at most once a minute) and fills in each row.
// our website is up if you're reading this. when the backend doesn't answer, it's down and the rest can't be known
// written the old way (var, no arrow functions) so it runs in internet explorer 11 too, like the stylesheet
(function () {
  'use strict';

  var SAYS = {up: 'Working', down: 'Down', off: 'Not set up yet', unknown: 'Can\'t check right now'};
  var api = 'https://api.doremi.chat';
  var at = document.getElementById('status-at');

  function set(key, state) {
    var rows = document.querySelectorAll('[data-check="' + key + '"] .status-state');
    var i;

    for (i = 0; i < rows.length; i++) {
      rows[i].className = 'status-state ' + state;
      rows[i].textContent = SAYS[state] || SAYS.unknown;
    }
  }

  function all(state) {
    var rows = document.querySelectorAll('[data-check]');
    var i;

    for (i = 0; i < rows.length; i++) {
      set(rows[i].getAttribute('data-check'), state);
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
    at.textContent = 'Checked at ' + time(body.at || new Date().getTime()) + '. Open this page again to check again.';
  };
  xhr.onerror = xhr.ontimeout = function () {
    all('unknown');
    set('api', 'down');
    set('site', 'up');
    at.textContent = 'The backend didn\'t answer, so the rest can\'t be checked from here right now.';
  };
  xhr.send();
})();
