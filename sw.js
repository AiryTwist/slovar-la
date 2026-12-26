// Без интернета: оболочка, открытые главы и прослушанная озвучка
const V = "slovar-la-3faf0f336c", D = "slovar-la-data";
const SHELL = ["./", "style.css?v=3faf0f336c", "tw.css?v=3faf0f336c", "host.js?v=3faf0f336c", "sled.js?v=3faf0f336c", "groups.js?v=3faf0f336c", "tasks.js?v=3faf0f336c", "books.js?v=3faf0f336c", "layout.js?v=3faf0f336c", "acc.js?v=3faf0f336c", "gym.js?v=3faf0f336c", "icons/green.svg", "fonts/inter-cyr.woff2", "fonts/inter-lat.woff2"];
self.addEventListener("install", e => e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
// адрес общий с «Расписанием»: удаляем только свои старые версии
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("slovar-la-") && k!==V && k!==D).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => { const r = e.request, u = new URL(r.url); if(r.method!=="GET" || u.origin!==location.origin || /check\.bin$/.test(u.pathname)) return;
  const data = /\/gym\/|\/gym-audio\//.test(u.pathname), key = u.origin + u.pathname;
  if(r.mode==="navigate") return e.respondWith(fetch(r.url, {cache:"no-cache"}).then(x => { if(x.ok){ const y = x.clone(); caches.open(V).then(c => c.put("./", y)); } return x; }).catch(() => caches.match("./")));
  if(data) return e.respondWith(caches.open(D).then(c => c.match(key).then(hit => { const net = fetch(r).then(x => { if(x.status===200) c.put(key, x.clone()); return x; }); if(hit){ e.waitUntil(net.catch(() => {})); return hit; } return net; })));
  e.respondWith(caches.open(V).then(c => c.match(r).then(hit => hit || fetch(r)))); });
