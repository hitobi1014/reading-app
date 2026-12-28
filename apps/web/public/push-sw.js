// 만들어지는 서비스 워커(sw.js)가 함께 불러온다

// 2026년 12월까지의 화면은 새 버전을 바꿔 달라고 부탁할 줄 몰라, 기다리면 앱을 모두 닫을 때까지 바뀌지 않는다.
// 그때만 있던 registerSW.js가 기기에 남아 있으면 기다리지 않는다
self.addEventListener('install', (event) => {
  event.waitUntil(caches.match('/registerSW.js', { ignoreSearch: true }).then((old) => old && self.skipWaiting()));
});

// 앱이 닫혀 있어도 알림을 보여 준다
self.addEventListener('push', (event) => {
  const { title, body, url } = event.data.json();
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: '/icon-192.png',
      data: url,
      // 어제의 남은 할 일을 지우지 않았으면 새 알림이 그 자리를 대신한다. 열 화면이 따로 있는 의견은 하나씩 쌓는다
      ...(!url && { tag: 'left' }),
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = event.notification.data;
  event.waitUntil(
    self.clients.matchAll({ type: 'window' }).then(async ([client]) => {
      if (!client) return self.clients.openWindow(url ?? '/');
      // 화면을 옮기기 전에 앞으로 가져와야 한다. 누른 직후에만 할 수 있다
      await client.focus();
      if (url) await client.navigate(url);
    }),
  );
});
