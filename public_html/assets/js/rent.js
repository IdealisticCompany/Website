// a shop domain's page (/shop/needs.mom/): the name you pick, shown the three ways you get it, and the button that
// starts the email to rent it. any other address under the page (/shop/needs.mom/alice/) is the same page, with
// that name filled in. written the old way, like site.js
(function () {
  'use strict';

  var form = document.getElementById('rent');

  if (!form) {
    return;
  }
  var domain = form.getAttribute('data-domain');
  var input = document.getElementById('rent-name');
  var email = document.getElementById('rent-email');
  var go = document.getElementById('rent-go');
  var rule = document.getElementById('rent-rule');
  var spots = document.querySelectorAll('[data-name]');
  var example = input.getAttribute('placeholder');
  var ruleText = rule.textContent;
  var price = form.getAttribute('data-price');
  // like a dns label: letters, digits and hyphens, 1 to 63, no hyphen at either end
  var LABEL = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/;
  // names no one rents (brands, official bodies, ours, sign-in lookalikes): the build's RESERVED
  var reserved = (form.getAttribute('data-reserved') || '').split(' ');
  var parts = (form.getAttribute('data-reserved-parts') || '').split(' ');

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
      + '- ' + name + '.' + domain + ' and ' + domain + '/' + name + ', taking people to (a channel of mine, or my link to add me): \n'
      + '- ' + name + '@' + domain + ', forwarded to my email: ' + (email.checked ? 'yes' : 'no') + '\n';
    return '/idealistic.help/?subject=' + encodeURIComponent('Rent ' + name + '.' + domain)
      + '&body=' + encodeURIComponent(body);
  }

  function update() {
    var typed = clean(input.value);

    if (typed !== input.value) {
      input.value = typed;
    }
    var shape = LABEL.test(typed);
    var ok = shape && !taken(typed);

    for (var i = 0; i < spots.length; i++) {
      spots[i].textContent = typed || example;
    }
    rule.className = 'small ' + (typed && !ok ? 'error' : 'muted');
    rule.textContent = typed && !shape ? 'A name can\'t start or end with a hyphen.'
      : typed && !ok ? 'That name isn\'t for rent: it belongs to a brand, an official body or us, or looks like a sign-in.' : ruleText;
    go.href = contact(ok ? typed : '');
    go.lastChild.textContent = ok ? 'Rent ' + typed + '.' + domain : 'Rent a name on ' + domain;
  }

  // a name in the address: it's free (taken names lead to their owner), so it's offered
  var path = /^\/shop\/[^\/]+\/([^\/?#]+)/.exec(location.pathname);

  if (path) {
    var name = '';

    try {
      name = clean(decodeURIComponent(path[1]));
    } catch (error) {
      name = '';
    }
    if (LABEL.test(name) && !taken(name)) {
      input.value = name;
      document.getElementById('rent-top').textContent = domain + '/' + name;
      var accent = document.querySelector('#rent-top ~ .accent');

      if (accent) {
        accent.textContent = 'is free. Make it yours.';
      }
    }
  }
  input.addEventListener('input', update);
  email.addEventListener('click', update);
  update();
})();
