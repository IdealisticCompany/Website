// idealistic.app: shows doremi.chat's notifications, and tapping one opens doremi.chat where you last wrote: the
// web app (this page, brought to the front if it's open) or your messaging app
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
    silent: Boolean(note.silent)
  }));
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  const url = event.notification.data.url;

  event.waitUntil(self.clients.matchAll({type: 'window', includeUncontrolled: true}).then(function (windows) {
    // the web app already open: that window, not a new one
    if (url.indexOf(self.registration.scope) === 0) {
      for (const w of windows) {
        if (w.url.indexOf(self.registration.scope) === 0 && 'focus' in w) {
          return w.focus();
        }
      }
    }
    return self.clients.openWindow(url);
  }));
});
