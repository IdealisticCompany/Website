(function () {
  'use strict';

  // contact, on the help page: what's started here (a subject, a message) is sent from here when you're signed in with an
  // email (we answer that email), or goes into each mail provider's link, so one tap opens it there written and
  // addressed to send@idealistic.email, our address copied too. work's apply buttons start it with
  // ?subject=...&body=...

  const subject = document.getElementById('email-subject');
  const body = document.getElementById('email-body');

  if (!subject || !body) {
    return;
  }
  const to = 'send@idealistic.email';
  const asked = new URLSearchParams(location.search);
  subject.value = (asked.get('subject') || '').slice(0, 200);
  body.value = (asked.get('body') || asked.get('text') || '').slice(0, 1800);
  // started somewhere else (a subject, a message): straight to it, past the questions
  if (asked.get('subject') || asked.get('body') || asked.get('text')) {
    const contact = document.getElementById('contact');

    if (contact) {
      contact.scrollIntoView();
    }
  }

  function links() {
    document.querySelectorAll('[data-mailer]').forEach(function (a) {
      a.href = a.getAttribute('data-mailer')
        .replace('{to}', encodeURIComponent(to).replace('%40', '@'))
        .replace('{subject}', encodeURIComponent(subject.value))
        .replace('{body}', encodeURIComponent(body.value));
    });
  }

  subject.addEventListener('input', links);
  body.addEventListener('input', links);
  links();

  // the address, copied: by its button, and by opening any email
  const copy = document.getElementById('copy-address');
  const said = document.getElementById('copy-status');

  function copied() {
    const done = function () { said.textContent = 'Copied.'; };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(to).then(done, function () { said.textContent = to; });
    } else {
      said.textContent = to;
    }
  }
  copy.addEventListener('click', copied);
  document.querySelectorAll('[data-mailer]').forEach(function (a) {
    a.addEventListener('click', copied);
  });

  // signed in (the chat's sign-in, on this browser): send it from here, we answer the account's email
  const api = document.getElementById('email-start').getAttribute('data-api') || 'https://api.doremi.chat';
  const status = document.getElementById('send-status');
  const send = document.getElementById('send-it');
  let session = null;

  try {
    const s = JSON.parse(localStorage.getItem('doremi-web') || 'null');
    session = s && s.inbox && s.token ? s : null;
  } catch (error) {
    session = null;
  }

  function show(which) {
    ['send-in', 'send-out', 'send-none'].forEach(function (id) {
      document.getElementById(id).hidden = id !== which;
    });
  }

  if (session && session.email) {
    document.getElementById('send-email').textContent = session.email;
    show('send-in');
  } else if (session) {
    show('send-none');
  }

  send.addEventListener('click', function () {
    if (!body.value.trim()) {
      status.textContent = 'Write your message first.';
      body.focus();
      return;
    }
    send.disabled = true;
    status.textContent = 'Sending…';
    fetch(api + '/web/contact', {
      method: 'POST',
      headers: {'content-type': 'application/json'},
      body: JSON.stringify({inbox: session.inbox, token: session.token, subject: subject.value, message: body.value})
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        send.disabled = false;
        if (res.status === 200) {
          status.textContent = 'Sent. We answer ' + session.email + '.';
          subject.value = '';
          body.value = '';
          links();
        } else if (res.status === 401) {
          status.textContent = '';
          show('send-out');
        } else if (res.status === 409) {
          show('send-none');
        } else if (res.status === 429) {
          status.textContent = 'You wrote to us a moment ago. Try again in ' + (data.wait || 10) + ' minutes, or use your own email.';
        } else {
          status.textContent = 'That didn\'t send. Try again in a moment, or use your own email.';
        }
      });
    }).catch(function () {
      send.disabled = false;
      status.textContent = 'That didn\'t send. Check your connection, or use your own email.';
    });
  });
})();
