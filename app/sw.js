/* Faz o app abrir sem internet. Responde do aparelho e atualiza em segundo plano. */
const CACHE = 'rotalucro-v5';
const LEAFLET = ['https://unpkg.com/leaflet@1.9.4/dist/leaflet.css', 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'];
const ARQUIVOS = ['./', 'index.html', 'estilo.css', 'calc.js', 'dados.js', 'mapa.js', 'telas.js', 'reposicao.js', 'mei.js', 'acoes.js', 'indicacoes.js', 'manifest.webmanifest', 'icone-192.png', 'icone-512.png', 'icone-apple.png'];

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  await c.addAll(ARQUIVOS);
  await Promise.allSettled(LEAFLET.map(u => c.add(new Request(u, { mode: 'cors' }))));
  self.skipWaiting();
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('rotalucro-') && k !== CACHE) await caches.delete(k);
  await clients.claim();
})()));

self.addEventListener('fetch', e => {
  const { request } = e, url = new URL(request.url);
  if (request.method !== 'GET' || (url.origin !== location.origin && !LEAFLET.includes(request.url))) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE), salvo = await c.match(request, { ignoreSearch: true });
    const rede = fetch(request).then(r => { if (r.ok) c.put(request, r.clone()); return r; });
    if (salvo) { e.waitUntil(rede.catch(() => {})); return salvo; }
    return rede;
  })());
});
