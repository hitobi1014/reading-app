// 만들어지는 서비스 워커(sw.js)가 함께 불러온다. 앱이 닫혀 있어도 알림을 보여 준다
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
