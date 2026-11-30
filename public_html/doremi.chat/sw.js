// doremi.chat, installed: shows its notifications, and tapping one opens doremi.chat where you last wrote: its
// Chat tab (brought to the front if it's open) or your messaging app
self.addEventListener('push', function (event) {
  let note = {};

  try {
    note = event.data ? event.data.json() : {};
  } catch (error) {
    note = {body: event.data ? event.data.text() : ''};
  }
  event.waitUntil(self.registration.showNotification(note.title || 'iDEALISTIC®', {
    body: note.body || '',
    icon: '/assets/img/icon-180.png',
    data: {url: note.url || 'https://t.me/IdealisticBot'},
    silent: Boolean(note.silent),
    // a photo sent with the message, where the browser shows one
    image: note.image || undefined
  }));
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  const url = event.notification.data.url;

  event.waitUntil(self.clients.matchAll({type: 'window', includeUncontrolled: true}).then(function (windows) {
    // the chat (doremi.chat) already open on this site: that window, not a new one
    let target = null;

    try {
      target = new URL(url);
    } catch (error) {
      target = null;
    }
    if (target && target.origin === self.location.origin) {
      for (const w of windows) {
        const open = new URL(w.url);

        if (open.origin === target.origin && 'focus' in w
          && (open.pathname === target.pathname || open.searchParams.get('page') === target.pathname)) {
          return w.focus();
        }
      }
    }
    return self.clients.openWindow(url);
  }));
});
