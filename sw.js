// Service Worker：讓 App 可安裝到主畫面、快取殼層以便離線開啟，並接收手機推播
const CACHE = 'family-goals-v1';
self.addEventListener('install', (e) => { self.skipWaiting(); });
self.addEventListener('activate', (e) => { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    fetch(req).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(req, copy));
      return res;
    }).catch(() => caches.match(req).then((r) => r || caches.match('./')))
  );
});

// 推播：伺服器送來 { title, body, link, tag, badge }
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data && e.data.text() }; }
  const url = new URL('./#/' + (d.link || 'notifications'), self.registration.scope).href;
  const jobs = [
    self.registration.showNotification(d.title || '家聚目標', {
      body: d.body || '有新的家人動態',
      icon: 'icon-192.png',
      tag: d.tag,
      data: { url },
    }),
    // 開著的 App 馬上更新通知
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => cs.forEach((c) => c.postMessage({ type: 'push' }))),
  ];
  if (typeof d.badge === 'number' && self.navigator.setAppBadge) {
    jobs.push((d.badge > 0 ? self.navigator.setAppBadge(d.badge) : self.navigator.clearAppBadge()).catch(() => {}));
  }
  e.waitUntil(Promise.all(jobs));
});

// 點通知：App 開著就切過去那一頁，沒開就打開
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || self.registration.scope;
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
      const c = cs.find((x) => x.url.startsWith(self.registration.scope));
      if (c) {
        c.postMessage({ type: 'open', url });
        return c.focus();
      }
      return self.clients.openWindow(url);
    })
  );
});
