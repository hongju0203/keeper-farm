// 인터넷이 될 때는 항상 서버에 최신인지 물어보고 받고, 안 될 때만 저장해 둔 파일로 연다.
// (브라우저가 10분 동안 예전 파일을 그대로 쓰는 것을 막기 위해 cache: 'no-cache' 로 받는다.)
const CACHE = 'jua-farm-shell-v2';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(
  caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim())
));

self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.pathname.includes('/rest/')) return;
  const sameOrigin = url.origin === self.location.origin;
  e.respondWith(
    (sameOrigin ? fetch(req.url, { cache: 'no-cache' }) : fetch(req)).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }))
  );
});
