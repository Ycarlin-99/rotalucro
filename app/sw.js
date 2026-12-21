/* Faz o app abrir sem internet. Cada versão é baixada inteira e só então substitui a anterior, para nunca misturar arquivos.
   Ao mudar qualquer arquivo do app, aumente o número em CACHE e em versao.js: é isso que leva a versão nova ao celular. */
const CACHE = 'rotalucro-v16';
const LEAFLET = ['https://unpkg.com/leaflet@1.9.4/dist/leaflet.css', 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'];
const ARQUIVOS = ['./', 'index.html', 'estilo.css', 'calc.js', 'dados.js', 'bancos.js', 'mapa.js', 'telas.js', 'reposicao.js', 'mei.js', 'metas.js', 'meses.js', 'empresas.js', 'inicio.js', 'acoes.js', 'indicacoes.js', 'versao.js', 'manifest.webmanifest', 'icone-192.png', 'icone-512.png', 'icone-apple.png'];

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  await c.addAll(ARQUIVOS.map(u => new Request(u, { cache: 'reload' })));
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
    if (salvo) return salvo;
    const r = await fetch(request);
    if (r.ok && LEAFLET.includes(request.url)) c.put(request, r.clone());
    return r;
  })());
});
