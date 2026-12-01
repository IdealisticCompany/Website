(function () {
  'use strict';

  // the Email page: what's started here (a subject, a message) goes into each mail provider's link, so one tap
  // opens it there written and addressed to send@idealistic.email. work's apply buttons start it with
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

  // the address, copied
  const copy = document.getElementById('copy-address');
  const said = document.getElementById('copy-status');
  copy.addEventListener('click', function () {
    const done = function () { said.textContent = 'Copied.'; };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(to).then(done, function () { said.textContent = to; });
    } else {
      said.textContent = to;
    }
  });
})();
