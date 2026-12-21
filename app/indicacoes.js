/* Indicação de novos clientes: farmácias, produtos naturais e mercados no caminho da rota ou perto do GPS.
   Fonte: OpenStreetMap (Overpass). A busca é feita por quadrantes de ~5 km guardados no aparelho:
   cada região é baixada uma vez, serve para outras rotas e o serviço nunca recebe a posição exata. */
const SERVIDORES_LUGARES = ['https://overpass-api.de/api/interpreter', 'https://lz4.overpass-api.de/api/interpreter', 'https://z.overpass-api.de/api/interpreter'];
const CHAVE_LUGARES = 'rotalucro-lugares';
const QUAD = 0.05, VALIDADE_DIAS = 60, LIMITE_CACHE = 1500000, QUADS_POR_PEDIDO = 12;

/* ---------- Classificação ---------- */
const semAcento = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const REDES = /\b(drogasil|droga ?raia|raia|pague menos|drogarias? sao paulo|drogarias? pacheco|panvel|nissei|ultrafarma|extrafarma|drogarias? venancio|drogarias? araujo|carrefour|atacadao|assai|pao de acucar|minuto pao|extra|walmart|sam'?s club|oxxo|mundo verde|tenda atacado|sonda|big|makro)\b|^(supermercado )?dia( %)?$/;
const ehRede = l => REDES.test(semAcento(l.nome));

function tipoDoLugar(t) {
  const nome = semAcento(t.name);
  if (t.amenity === 'pharmacy' || t.shop === 'chemist') return 'farmacia';
  if (['health_food', 'nutrition_supplements', 'herbalist'].includes(t.shop)) return 'natural';
  if (/produtos naturais|emporio natural|suplement|a granel/.test(nome)) return 'natural';
  if (t.shop === 'supermarket') return 'mercado';
  if (t.shop === 'convenience' && /mercad|mercear|quitanda|emporio|armazem/.test(nome)) return 'mercado'; // deixa de fora bancas e lojas de posto
  return null;
}
function lerLugar(e) {
  const t = e.tags || {}, tipo = tipoDoLugar(t), lat = e.lat ?? e.center?.lat, lng = e.lon ?? e.center?.lon;
  if (!tipo || !t.name || lat == null || t.disused || t['disused:shop']) return null;
  return { id: e.type[0] + e.id, nome: t.name, tipo, lat: +lat.toFixed(5), lng: +lng.toFixed(5), rua: [t['addr:street'], t['addr:housenumber']].filter(Boolean).join(', '), cidade: t['addr:city'] || '', fone: t.phone || t['contact:phone'] || t['contact:mobile'] || t['contact:whatsapp'] || '' };
}

/* ---------- Quadrantes e armazenamento ---------- */
const quadDe = (lat, lng) => `${Math.floor(lat / QUAD)},${Math.floor(lng / QUAD)}`;
function quadrantes(geom, raioKm) { // todos os quadrantes tocados por uma faixa ao redor do caminho
  const q = new Set(), m = raioKm / 111;
  const marcar = (lat, lng) => {
    const ml = m / Math.cos(lat * Math.PI / 180);
    for (const a of [lat - m, lat, lat + m]) for (const b of [lng - ml, lng, lng + ml]) q.add(quadDe(a, b));
  };
  geom.forEach((p, i) => {
    const ant = geom[i - 1] || p, n = Math.max(1, Math.ceil(Calc.haversine({ lat: ant[0], lng: ant[1] }, { lat: p[0], lng: p[1] })));
    for (let k = 1; k <= n; k++) marcar(ant[0] + (p[0] - ant[0]) * k / n, ant[1] + (p[1] - ant[1]) * k / n);
  });
  return [...q];
}
const Lugares = {
  quads: null, // { "lat,lng": { d: 'AAAA-MM-DD', l: [lugares] } }
  abrir() { if (!this.quads) try { this.quads = JSON.parse(localStorage.getItem(CHAVE_LUGARES)) || {}; } catch (e) { this.quads = {}; } return this.quads; },
  tem(k) { const q = this.abrir()[k]; return q && Calc.difDias(q.d, hoje()) < VALIDADE_DIAS; },
  guardar(chaves, lugares) {
    const q = this.abrir();
    chaves.forEach(k => { q[k] = { d: hoje(), l: [] }; });
    lugares.forEach(l => q[quadDe(l.lat, l.lng)]?.l.push(l));
    let txt = JSON.stringify(q);
    const novas = new Set(chaves), velhas = Object.keys(q).filter(k => !novas.has(k)).sort((a, b) => q[a].d.localeCompare(q[b].d));
    while (txt.length > LIMITE_CACHE && velhas.length) { velhas.splice(0, 10).forEach(k => delete q[k]); txt = JSON.stringify(q); }
    try { localStorage.setItem(CHAVE_LUGARES, txt); } catch (e) { /* sem espaço: vale só nesta sessão; os dados do vendedor têm prioridade */ }
  },
  ler(chaves) { const q = this.abrir(); return chaves.flatMap(k => q[k]?.l || []); }
};

/* ---------- Consulta ---------- */
function montarConsulta(chaves) {
  const n = v => (v * QUAD).toFixed(2);
  const caixas = chaves.map(k => { const [a, b] = k.split(',').map(Number); return `(${n(a)},${n(b)},${n(a + 1)},${n(b + 1)})`; });
  return `[out:json][timeout:40];(${caixas.map(c => `nwr[amenity=pharmacy]${c};nwr[shop~"^(chemist|health_food|nutrition_supplements|herbalist|supermarket|convenience)$"]${c};`).join('')});out center tags;`;
}
async function consultarLugares(chaves, cancelado) {
  const corpoReq = new URLSearchParams({ data: montarConsulta(chaves) });
  for (let volta = 0; volta < 4; volta++) for (const url of SERVIDORES_LUGARES) {
    if (cancelado()) throw new Error('cancelado');
    const c = new AbortController(), t = setTimeout(() => c.abort(), 75000);
    try {
      const r = await fetch(url, { method: 'POST', body: corpoReq, signal: c.signal });
      if (r.ok) { const j = await r.json(); if (!j.remark) return j.elements.map(lerLugar).filter(Boolean); } // "remark" = resposta incompleta
    } catch (e) { /* tenta o próximo servidor */ } finally { clearTimeout(t); }
    await new Promise(ok => setTimeout(ok, 1500 * (volta + 1)));
  }
  throw new Error('indisponivel');
}
/* Baixa o que falta, em blocos. aoAvancar(feitos, total) é chamado a cada bloco. */
async function baixarLugares(chaves, aoAvancar, cancelado) {
  const falta = chaves.filter(k => !Lugares.tem(k)), total = falta.length;
  for (let i = 0; i < total; i += QUADS_POR_PEDIDO) {
    const bloco = falta.slice(i, i + QUADS_POR_PEDIDO);
    Lugares.guardar(bloco, await consultarLugares(bloco, cancelado));
    aoAvancar(Math.min(total, i + QUADS_POR_PEDIDO), total);
  }
}

/* ---------- Seleção ---------- */
function jaECliente(l) { // mesmo ponto no mapa ou nome igual ali perto
  const n = semAcento(l.nome);
  return db.clientes.some(c => {
    if (c.lugarId === l.id) return true;
    if (c.lat == null) return false;
    const d = Calc.haversine(c, l) * 1000;
    return (d < 40 && c.tipo === l.tipo) || (d < 400 && semAcento(c.nome) === n);
  });
}
function selecionar(lugares, geom, raioKm) {
  const fora = new Set(db.descartados), unicos = [], porNome = new Map();
  for (const l of lugares) { // a mesma loja às vezes está no mapa duas vezes (ponto e prédio)
    const n = semAcento(l.nome), iguais = porNome.get(n) || porNome.set(n, []).get(n);
    if (iguais.some(x => x.id === l.id || Calc.haversine(x, l) < 0.15)) continue;
    iguais.push(l); unicos.push(l);
  }
  // rede: nome conhecido ou 3+ lojas com o mesmo nome na região
  return unicos.filter(l => !fora.has(l.id) && !jaECliente(l))
    .map(l => ({ ...l, ...Calc.posicaoNaRota(l, geom), rede: ehRede(l) || porNome.get(semAcento(l.nome)).length >= 3 }))
    .filter(l => l.dist <= raioKm);
}

/* ---------- Tela ---------- */
const IND = { ctx: null, tipos: new Set(['farmacia', 'natural', 'mercado']), raio: 1, redes: false, perto: '', qtd: 30, marcados: new Set(), vez: 0 };

/* origem: { rotaId } usa o caminho da rota; { pos } usa a posição do GPS */
function abrirIndicacoes(origem) {
  const r = origem.rotaId && rota(origem.rotaId), trilha = r && r.status !== 'planejada' && r.trilha?.length > 1;
  const geom = r ? (trilha ? r.trilha : r.geom) : [[origem.pos.lat, origem.pos.lng]];
  Object.assign(IND, { ctx: { rotaId: r?.id, geom, gps: !r, trilha }, raio: r ? 1 : 3, perto: '', qtd: 30, marcados: new Set() });
  abrir(r ? 'Novos clientes no caminho' : 'Novos clientes perto de você', `
    <p class="leve">${trilha ? 'Estabelecimentos no caminho que o GPS registrou.' : r ? `Estabelecimentos no caminho de ${h(r.nome)} que ainda não são seus clientes.` : 'Estabelecimentos perto da sua posição que ainda não são seus clientes.'}</p>
    <form data-form="filtroInd" novalidate><fieldset><legend class="rotulo">Tipo</legend><div class="opcoes tres">${['farmacia', 'natural', 'mercado'].map(t => `<label><input type="checkbox" name="tipo" value="${t}" ${IND.tipos.has(t) ? 'checked' : ''}>${{ farmacia: 'Farmácias', natural: 'Naturais', mercado: 'Mercados' }[t]}</label>`).join('')}</div></fieldset>
    <div class="duplo">${sel('raio', r ? 'Distância do caminho' : 'Distância de você', r ? { 0.3: 'até 300 m', 1: 'até 1 km', 2: 'até 2 km' } : { 1: 'até 1 km', 3: 'até 3 km', 5: 'até 5 km' }, String(IND.raio))}
    ${r ? sel('perto', 'Onde procurar', { '': 'Todo o caminho', ...Object.fromEntries(r.paradas.map(p => cliente(p.clienteId)).filter(c => c?.lat != null).map(c => [c.id, `Perto de ${c.nome}`])) }, '') : '<span></span>'}</div>
    ${marcar('redes', 'Incluir redes', IND.redes)}</form>
    <div id="ind-estado" role="status"></div><div class="mapa" id="ind-mapa"></div><div id="ind-lista"></div>
    <section class="bloco"><h3>Conferir no Google Maps</h3><p class="leve">O mapa gratuito não tem todas as lojas, principalmente em cidades pequenas. Vale olhar aqui também.</p><div class="grupo" id="ind-google"></div></section>`);
  const m = IND.mapa = criarMapa($('#ind-mapa'));
  if (m) {
    if (geom.length > 1) L.polyline(geom, { color: '#2a5a9b', weight: 5, opacity: 0.8 }).addTo(m); else L.marker(geom[0], { icon: pino('●', 'base'), alt: 'Você está aqui' }).addTo(m);
    r?.paradas.forEach((p, i) => { const c = cliente(p.clienteId); if (c?.lat != null) L.marker([c.lat, c.lng], { icon: pino(i + 1), alt: c.nome }).addTo(m); });
    IND.camada = L.layerGroup().addTo(m);
    if (geom.length > 1) m.fitBounds(geom, { padding: [20, 20] }); else m.setView(geom[0], 14);
  }
  buscarIndicacoes();
}
const indAberta = vez => vez === IND.vez && folha.open && !!$('#ind-lista');

async function buscarIndicacoes() {
  const vez = ++IND.vez, chaves = quadrantes(IND.ctx.geom, IND.raio), est = t => { if (indAberta(vez)) $('#ind-estado').innerHTML = t; };
  const mostrar = () => { if (indAberta(vez)) listarIndicacoes(chaves); };
  IND.buscando = !chaves.every(k => Lugares.tem(k));
  mostrar();
  if (!IND.buscando) return est('');
  est('<p class="veredito">Procurando nesta região pela primeira vez. Se o serviço estiver cheio, leva alguns minutos. Deixe esta tela aberta.</p>');
  try {
    await baixarLugares(chaves, (n, t) => { mostrar(); if (n < t) est(`<p class="veredito">Procurando… ${Math.round(n / t * 100)}% do caminho.</p>`); }, () => !indAberta(vez));
    if (vez === IND.vez) IND.buscando = false;
    est(''); mostrar();
  } catch (e) {
    if (vez !== IND.vez) return;
    IND.buscando = false; mostrar();
    est('<div class="veredito atencao linha"><span>O serviço gratuito de mapas está ocupado ou sem conexão. A lista pode estar incompleta.</span><button class="bt mini" data-acao="indTentar">Tentar de novo</button></div>');
  }
}
function visiveisInd() {
  const c = cliente(IND.perto), l = IND.achados.filter(x => IND.tipos.has(x.tipo) && (IND.redes || !x.rede) && (!c || Calc.haversine(c, x) <= 2));
  return c ? l.sort((a, b) => Calc.haversine(c, a) - Calc.haversine(c, b)) : l.sort((a, b) => (Math.round(a.dist * 10) - Math.round(b.dist * 10)) || a.em - b.em);
}
function custoDesvio(l) { const d = l.dist * 2 * Calc.FATOR_ESTRADA; return { km: d, custo: d * Calc.custoPorKm(db.cfg).total }; }
function listarIndicacoes(chaves) {
  if (chaves) IND.achados = selecionar(Lugares.ler(chaves), IND.ctx.geom, IND.raio);
  const l = visiveisInd(), r = rota(IND.ctx.rotaId), aberta = r && r.status !== 'concluida', gps = IND.ctx.gps;
  IND.marcados = new Set([...IND.marcados].filter(id => l.some(x => x.id === id)));
  const paradas = (r?.paradas || []).map(p => cliente(p.clienteId)).filter(c => c?.lat != null);
  const vizinha = x => { const v = paradas.map(c => ({ c, d: Calc.haversine(c, x) })).sort((a, b) => a.d - b.d)[0]; return v && v.d < 8 ? ` · a ${v.d < 1 ? N(v.d * 1000) + ' m' : km(v.d)} de ${h(v.c.nome)}` : ''; };
  const item = x => {
    const c = custoDesvio(x), longe = gps ? `a ${x.dist < 1 ? N(x.dist * 1000) + ' m' : km(x.dist)} de você` : x.dist < 0.1 ? 'no caminho' : `desvio de ${km(c.km)}, custa ${R(c.custo)}`;
    return `<li><label class="marcar"><input type="checkbox" name="ind" value="${h(x.id)}" ${IND.marcados.has(x.id) ? 'checked' : ''}><span>${h(x.nome)}${x.rede ? ' <span class="etq atencao">Rede</span>' : ''}<br><small>${TIPOS[x.tipo]} · ${longe}${x.rua ? ' · ' + h(x.rua) : ''}${vizinha(x)}</small></span></label>
      <div class="grupo"><a class="bt mini" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${x.nome} ${x.lat},${x.lng}`)}">Ver no Google</a>${fone(x.fone) ? `<a class="bt mini" href="tel:+${fone(x.fone)}">Ligar</a>` : ''}<button class="bt mini" data-acao="indDescartar" data-id="${h(x.id)}">Não interessa</button></div></li>`;
  };
  $('#ind-lista').innerHTML = `${l.length ? `<h3>${pl(l.length, 'lugar encontrado', 'lugares encontrados')}</h3><ul class="lista">${l.slice(0, IND.qtd).map(item).join('')}</ul>${l.length > IND.qtd ? '<button class="bt cheio" data-acao="indMais">Mostrar mais</button>' : ''}
    <div class="barra-ind"><p class="leve" id="ind-soma"></p><div class="grupo">${aberta ? '<button class="bt forte" data-acao="indSalvar" data-id="rota">Pôr na rota</button>' : ''}<button class="bt ${aberta ? '' : 'forte'}" data-acao="indSalvar">Só cadastrar</button></div></div>`
    : IND.buscando ? '' : '<p class="leve">Nenhum lugar novo com estes filtros.</p>'}${db.descartados.length ? `<button class="bt mini" data-acao="indRestaurar" style="margin-top:12px">Mostrar ${pl(db.descartados.length, 'descartado', 'descartados')}</button>` : ''}`;
  somarInd();
  if (IND.camada) {
    IND.camada.clearLayers();
    l.slice(0, IND.qtd).forEach(x => L.marker([x.lat, x.lng], { icon: pino({ farmacia: 'F', natural: 'N', mercado: 'M' }[x.tipo], 'novo'), alt: x.nome }).bindPopup(`${h(x.nome)}<br>${TIPOS[x.tipo]}`).addTo(IND.camada));
  }
  const c = cliente(IND.perto), g = IND.ctx.geom, p = c || { lat: g[g.length >> 1][0], lng: g[g.length >> 1][1] };
  $('#ind-google').innerHTML = ['farmácias e drogarias', 'produtos naturais', 'mercados'].map(q => `<a class="bt mini" target="_blank" rel="noopener" href="https://www.google.com/maps/search/${encodeURIComponent(q)}/@${p.lat},${p.lng},14z">${q[0].toUpperCase() + q.slice(1)}</a>`).join('');
}
function somarInd() {
  const el = $('#ind-soma'); if (!el) return;
  const m = IND.achados.filter(x => IND.marcados.has(x.id)), custo = Calc.soma(m, x => custoDesvio(x).custo), min = Calc.vendaMinima(custo, db.cfg.comissaoPct);
  el.innerHTML = !m.length ? 'Marque os que quer visitar.' : `<b>${pl(m.length, 'marcado', 'marcados')}.</b> ${IND.ctx.gps ? '' : custo < 1 ? 'Ficam praticamente no caminho.' : `Os desvios custam cerca de ${R(custo)}${min ? `: pagam-se com ${R0(Math.ceil(min))} em vendas` : ''}.`}`;
}

async function preencherCidades(novos) { // uma consulta por segundo, como pede o serviço de endereços
  for (const c of novos.filter(c => !c.cidade || !c.endereco).slice(0, 15)) {
    try { const x = await enderecoDoPonto(c); c.cidade ||= x.cidade; c.endereco ||= x.nome.replace(c.nome + ', ', ''); salvar(); } catch (e) { return; }
    await new Promise(ok => setTimeout(ok, 1100));
  }
  if (!folha.open) render();
}

/* ---------- Ações ---------- */
Object.assign(acoes, {
  indicar: d => {
    const r = rota(d.id);
    if (!(r.geom?.length > 1) && !(r.trilha?.length > 1)) return aviso('Calcule primeiro a rota, com o local de saída e pelo menos um cliente no mapa.');
    abrirIndicacoes({ rotaId: r.id });
  },
  indicarAqui: async (d, bt) => {
    bt.disabled = true; aviso('Procurando sua posição…');
    try { const p = GPS.pos && Date.now() - GPS.pos.t < 60000 ? GPS.pos : await posicaoAtual(); abrirIndicacoes({ pos: p }); } catch (e) { aviso(e.message); } finally { bt.disabled = false; }
  },
  indTentar: buscarIndicacoes,
  indMais: () => { IND.qtd += 30; listarIndicacoes(); },
  indDescartar: d => { db.descartados.push(d.id); IND.achados = IND.achados.filter(x => x.id !== d.id); salvar(); listarIndicacoes(); },
  indRestaurar: () => { db.descartados = []; salvar(); buscarIndicacoes(); },
  indSalvar: d => {
    const m = IND.achados.filter(x => IND.marcados.has(x.id));
    if (!m.length) return aviso('Marque pelo menos um lugar.');
    const ativa = rotaAtiva(), r = d.id === 'rota' ? rota(IND.ctx.rotaId) : null;
    const novos = m.map(x => ({ id: novoId(), lugarId: x.id, nome: x.nome, tipo: x.tipo, endereco: x.rua, cidade: x.cidade, telefone: x.fone, lat: x.lat, lng: x.lng, pedidoMedio: 0, prazo: '', frequencia: 30, atendimento: 'presencial', obs: 'Indicação do app. Confirme os dados na primeira visita.' }));
    db.clientes.push(...novos);
    r?.paradas.push(...novos.map(c => ({ clienteId: c.id })));
    fechar();
    if (r && r.status === 'planejada') { irPara('rotas', r.data); gravar(); recalcular(r, true); } else gravar();
    preencherCidades(novos);
    aviso(`${pl(novos.length, 'cliente cadastrado', 'clientes cadastrados')}${r ? ' e na rota' : ''}.${r && r === ativa ? ' Veja em Paradas.' : ''}`);
  }
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.name === 'ind') { IND.marcados[t.checked ? 'add' : 'delete'](t.value); somarInd(); }
  if (!t.closest('[data-form=filtroInd]')) return;
  if (t.name === 'tipo') IND.tipos[t.checked ? 'add' : 'delete'](t.value);
  if (t.name === 'redes') IND.redes = t.checked;
  if (t.name === 'perto') IND.perto = t.value;
  IND.qtd = 30;
  if (t.name === 'raio') { IND.raio = +t.value; buscarIndicacoes(); } else listarIndicacoes();
});
