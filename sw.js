// Без интернета: оболочка, открытые главы и прослушанная озвучка
const V = "slovar-la-f23adda31b", D = "slovar-la-data";
const SHELL = ["./", "style.css?v=f23adda31b", "tw.css?v=f23adda31b", "host.js?v=f23adda31b", "sled.js?v=f23adda31b", "groups.js?v=f23adda31b", "tasks.js?v=f23adda31b", "books.js?v=f23adda31b", "layout.js?v=f23adda31b", "acc.js?v=f23adda31b", "gym.js?v=f23adda31b", "icons/green.svg", "fonts/inter-cyr.woff2", "fonts/inter-lat.woff2"];
self.addEventListener("install", e => e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
// адрес общий с «Расписанием»: удаляем только свои старые версии
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("slovar-la-") && k!==V && k!==D).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => { const r = e.request, u = new URL(r.url); if(r.method!=="GET" || u.origin!==location.origin || /check\.bin$/.test(u.pathname)) return;
  const data = /\/gym\/|\/gym-audio\//.test(u.pathname), key = u.origin + u.pathname;
  if(r.mode==="navigate") return e.respondWith(fetch(r.url, {cache:"no-cache"}).then(x => { if(x.ok){ const y = x.clone(); caches.open(V).then(c => c.put("./", y)); } return x; }).catch(() => caches.match("./")));
  if(data) return e.respondWith(caches.open(D).then(c => c.match(key).then(hit => { const net = fetch(r).then(x => { if(x.status===200) c.put(key, x.clone()); return x; }); if(hit){ e.waitUntil(net.catch(() => {})); return hit; } return net; })));
  e.respondWith(caches.open(V).then(c => c.match(r).then(hit => hit || fetch(r)))); });
