// idealistic.app: shows doremi.chat's notifications, and tapping one opens doremi.chat in the app you last wrote from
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
  event.waitUntil(self.clients.openWindow(event.notification.data.url));
});
