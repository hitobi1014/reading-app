// 만들어지는 서비스 워커(sw.js)가 함께 불러온다. 앱이 닫혀 있어도 알림을 보여 준다
self.addEventListener('push', (event) => {
  const { title, body } = event.data.json();
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: '/icon-192.png',
      // 어제 알림을 지우지 않았으면 새 알림이 그 자리를 대신한다
      tag: 'left',
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window' }).then(([client]) => (client ? client.focus() : self.clients.openWindow('/'))),
  );
});
