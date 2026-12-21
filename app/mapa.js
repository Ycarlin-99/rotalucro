/* Endereços, rotas pelas estradas, mapa e GPS.
   Serviços gratuitos e sem cadastro, bons para uso individual. Para muitos usuários, troque por serviço contratado. */
const URL_ROTAS = 'https://router.project-osrm.org';
const URL_ENDERECOS = 'https://nominatim.openstreetmap.org';

async function buscarJSON(url, ms = 12000) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
  try {
    const r = await fetch(url, { signal: c.signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}

const cidadeDe = a => (a && (a.city || a.town || a.village || a.municipality)) || '';
async function buscarEndereco(q) {
  const l = await buscarJSON(`${URL_ENDERECOS}/search?format=jsonv2&addressdetails=1&countrycodes=br&limit=5&accept-language=pt-BR&q=${encodeURIComponent(q)}`);
  return l.map(x => ({ nome: x.display_name, lat: +x.lat, lng: +x.lon, cidade: cidadeDe(x.address) }));
}
async function enderecoDoPonto(p) {
  const x = await buscarJSON(`${URL_ENDERECOS}/reverse?format=jsonv2&zoom=18&accept-language=pt-BR&lat=${p.lat}&lon=${p.lng}`);
  return { nome: x.display_name || '', cidade: cidadeDe(x.address) };
}

const coords = pts => pts.map(p => `${p.lng.toFixed(6)},${p.lat.toFixed(6)}`).join(';');

/* Matriz de km entre todos os pontos; sem internet, estima pela linha reta. */
async function matrizKm(pts) {
  try {
    const j = await buscarJSON(`${URL_ROTAS}/table/v1/driving/${coords(pts)}?annotations=distance`);
    if (j.code !== 'Ok' || j.distances.some(l => l.some(v => v == null))) throw new Error('sem rota');
    return { D: j.distances.map(l => l.map(v => v / 1000)), estimado: false };
  } catch (e) { return { D: Calc.matrizEstimada(pts), estimado: true }; }
}
async function trajeto(pts) {
  const j = await buscarJSON(`${URL_ROTAS}/route/v1/driving/${coords(pts)}?overview=full&geometries=geojson`);
  if (j.code !== 'Ok') throw new Error('sem rota');
  return { km: j.routes[0].distance / 1000, min: j.routes[0].duration / 60, geom: j.routes[0].geometry.coordinates.map(([x, y]) => [y, x]) };
}
const enxugar = (g, max) => {
  const p = (g.length - 1) / (max - 1), l = g.length <= max ? g : Array.from({ length: max }, (_, i) => g[Math.round(i * p)]);
  return l.map(q => [+q[0].toFixed(5), +q[1].toFixed(5)]);
};

/* Calcula km, tempo, pedágios e quanto cada parada acrescenta. Se otimizar, reordena as paradas. */
async function calcularRota(r, otimizar) {
  const base = db.cfg.base, versao = r.versao = (r.versao || 0) + 1;
  const com = r.paradas.filter(p => cliente(p.clienteId)?.lat != null), sem = r.paradas.filter(p => cliente(p.clienteId)?.lat == null);
  r.semLocal = sem.length;
  if (!base || !com.length) { Object.assign(r, { km: 0, min: 0, geom: [], pracas: [], estimado: false, kmAntes: null }); return; }
  let { D, estimado } = await matrizKm([base, ...com.map(p => cliente(p.clienteId))]);
  let ordem = com.map((_, i) => i + 1);
  const antes = Calc.kmDaOrdem(D, ordem, r.voltar);
  if (otimizar) ordem = Calc.otimizarOrdem(D, r.voltar);
  const extra = Calc.kmExtraPorParada(D, ordem, r.voltar), depois = Calc.kmDaOrdem(D, ordem, r.voltar);
  const paradas = ordem.map((o, i) => ({ ...com[o - 1], kmExtra: extra[i] }));
  const pts = [base, ...paradas.map(p => cliente(p.clienteId)), ...(r.voltar ? [base] : [])];
  let t = null;
  if (!estimado) try { t = await trajeto(pts); } catch (e) { estimado = true; }
  t ||= { km: depois, min: depois / Calc.VEL_ESTIMADA * 60, geom: pts.map(p => [p.lat, p.lng]) };
  if (r.versao !== versao) return; // a rota mudou enquanto calculava; vale o cálculo mais novo
  const pracas = Calc.pedagiosNoCaminho(t.geom, db.pracas).map(p => ({ nome: p.nome, passagens: p.passagens, total: p.total }));
  Object.assign(r, { paradas: [...paradas, ...sem], km: t.km, min: t.min, geom: enxugar(t.geom, 250), estimado, pracas, kmAntes: otimizar ? antes : null });
}

/* ---------- Mapa ---------- */
const mapas = new Map();
function criarMapa(el) {
  if (!el) return null;
  for (const [e, m] of mapas) if (!e.isConnected) { m.remove(); mapas.delete(e); }
  if (!window.L) { el.innerHTML = '<p class="sem-mapa">O mapa precisa de internet. O restante do app funciona normalmente.</p>'; return null; }
  const dedo = matchMedia('(any-pointer: coarse)').matches, m = L.map(el, { scrollWheelZoom: false, dragging: !dedo }).setView([-15.8, -47.9], 4);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(m);
  mapas.set(el, m);
  if (dedo) travaMapa(el, m);
  setTimeout(() => el.isConnected && m.invalidateSize(), 250);
  return m;
}
/* No celular o mapa começa travado: o dedo que passa por cima dele rola a tela. Um toque destrava; "Pronto" ou um toque fora trava de novo.
   Os botões + e − e o gesto com dois dedos funcionam sempre. */
function travaMapa(el, m) {
  const capa = document.createElement('button'), pronto = document.createElement('button');
  capa.type = pronto.type = 'button';
  capa.className = 'mapa-capa'; capa.innerHTML = '<span>Toque para mexer no mapa</span>';
  pronto.className = 'mapa-pronto'; pronto.textContent = 'Pronto';
  m.travar = sim => {
    m.travado = sim; capa.hidden = !sim; pronto.hidden = sim;
    el.classList.toggle('solto', !sim);
    if (sim) m.dragging.disable(); else { m.dragging.enable(); m.soltoEm = Date.now(); }
  };
  L.DomEvent.on(capa, 'click', e => { L.DomEvent.stop(e); m.travar(false); });
  L.DomEvent.disableClickPropagation(pronto);
  L.DomEvent.on(pronto, 'click', () => m.travar(true));
  el.append(capa, pronto);
  m.travar(true);
}
document.addEventListener('pointerdown', e => { for (const [el, m] of mapas) if (m.travado === false && !el.contains(e.target)) m.travar(true); });
const pino = (txt, classe = '') => L.divIcon({ className: '', html: `<span class="pino ${classe}">${h(txt)}</span>`, iconSize: [28, 28], iconAnchor: [14, 14] });

function mapaRota(el, r) {
  const m = criarMapa(el);
  if (!m) return;
  const pts = [], b = db.cfg.base;
  if (r.geom?.length > 1) L.polyline(r.geom, { color: '#2a5a9b', weight: 5, opacity: 0.9, dashArray: r.estimado ? '8 8' : null }).addTo(m);
  if (r.trilha?.length > 1) L.polyline(r.trilha, { color: '#d9541e', weight: 4 }).addTo(m);
  if (b) { pts.push([b.lat, b.lng]); L.marker([b.lat, b.lng], { icon: pino('⌂', 'base'), alt: 'Local de saída' }).addTo(m); }
  r.paradas.forEach((p, i) => {
    const c = cliente(p.clienteId);
    if (c?.lat == null) return;
    pts.push([c.lat, c.lng]);
    L.marker([c.lat, c.lng], { icon: pino(i + 1, p.feito ? 'feito' : ''), alt: c.nome }).bindPopup(h(c.nome)).addTo(m);
  });
  if (r.trilha?.length) pts.push(...r.trilha);
  if (pts.length) m.fitBounds(pts, { padding: [28, 28], maxZoom: 14 });
}

/* ---------- GPS ---------- */
const GPS = { id: null, estado: 'desligado', pos: null, trava: null };
const erroGPS = e => (e.code === 1 ? 'Localização bloqueada. Libere a permissão de localização nas configurações do navegador.' : 'Não consegui sinal de GPS. Tente em local aberto.');

function posicaoAtual() {
  return new Promise((ok, erro) => {
    if (!navigator.geolocation) return erro(new Error('Este aparelho não tem GPS disponível.'));
    navigator.geolocation.getCurrentPosition(
      p => ok({ lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy }),
      e => erro(new Error(erroGPS(e))), { enableHighAccuracy: true, timeout: 20000, maximumAge: 15000 });
  });
}
function ligarGPS() {
  if (GPS.id != null) return;
  if (!navigator.geolocation) { GPS.estado = 'indisponivel'; return; }
  GPS.estado = 'procurando';
  GPS.id = navigator.geolocation.watchPosition(pontoGPS, e => { GPS.estado = e.code === 1 ? 'bloqueado' : 'procurando'; atualizarVivo(); }, { enableHighAccuracy: true, maximumAge: 3000, timeout: 30000 });
  manterTela();
}
function desligarGPS() {
  if (GPS.id != null) navigator.geolocation.clearWatch(GPS.id);
  GPS.trava?.release().catch(() => {});
  Object.assign(GPS, { id: null, estado: 'desligado', pos: null, trava: null });
}
async function manterTela() {
  if (!db.cfg.telaAcesa || !('wakeLock' in navigator) || document.visibilityState !== 'visible') return;
  try { GPS.trava = await navigator.wakeLock.request('screen'); } catch (e) { /* bateria baixa: segue sem travar */ }
}

let ultimoSalvo = 0;
function pontoGPS(pos) {
  const r = rotaAtiva();
  if (!r) return desligarGPS();
  const p = { lat: pos.coords.latitude, lng: pos.coords.longitude, acc: pos.coords.accuracy, t: pos.timestamp };
  GPS.pos = p; GPS.estado = p.acc > 60 ? 'fraco' : 'ok';
  const de = r.ultimoPonto, a = Calc.avaliarPonto(de, p);
  if (a.tipo !== 'ignorar') {
    r.ultimoPonto = p;
    (r.trilha ||= []).push([+p.lat.toFixed(5), +p.lng.toFixed(5)]);
    if (r.trilha.length > 600) r.trilha = r.trilha.filter((_, i, l) => i % 2 === 0 || i === l.length - 1);
    if (a.km) r.kmReal = (r.kmReal || 0) + a.km;
    if (a.tipo === 'falha') { // app ficou fechado: troca a estimativa pela distância das estradas
      r.kmFalha = (r.kmFalha || 0) + a.km;
      trajeto([de, p]).then(t => {
        if (r.status !== 'andamento') return;
        r.kmReal += t.km - a.km; r.kmFalha += t.km - a.km; salvar(); atualizarVivo();
      }).catch(() => {});
    }
    if (Date.now() - ultimoSalvo > 5000 || a.tipo !== 'andou') { ultimoSalvo = Date.now(); salvar(); }
  }
  atualizarVivo();
}
document.addEventListener('visibilitychange', () => {
  if (!rotaAtiva()) return;
  if (document.visibilityState === 'visible') manterTela(); else salvar();
});
