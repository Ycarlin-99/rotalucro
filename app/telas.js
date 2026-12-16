/* Telas: só montam o que aparece. As ações ficam em acoes.js */
const $ = (s, e = document) => e.querySelector(s);
const folha = $('#folha'), corpo = $('#folha-corpo');
const UI = { aba: 'hoje', dia: hoje(), semana: Calc.segunda(hoje()), mes: hoje().slice(0, 7), busca: '', filtro: 'todos', calculando: new Set(), sim: null };
const ABAS = {
  hoje: ['Hoje', '<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>'],
  rotas: ['Rotas', '<circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h7a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h7"/>'],
  clientes: ['Clientes', '<path d="M4 10v10h16V10M3 10l2-6h14l2 6zM10 20v-6h4v6"/>'],
  lucro: ['Lucro', '<path d="M4 4v16h16M8 16l4-5 3 3 5-7"/>'],
  economizar: ['Economizar', '<path d="M9 18h6M10 21h4M8.5 15a6 6 0 1 1 7 0v1h-7z"/>']
};

/* ---------- Estrutura ---------- */
function aviso(t) {
  const a = $('#aviso');
  (folha.open ? folha : document.body).append(a);
  a.textContent = t; a.classList.add('visivel');
  clearTimeout(aviso.t); aviso.t = setTimeout(() => a.classList.remove('visivel'), 4000);
}
function abrir(titulo, html) {
  corpo.innerHTML = `<div class="folha-topo"><h2 id="folha-titulo">${h(titulo)}</h2><button class="bt mini" data-acao="fechar">Fechar</button></div>${html}`;
  if (!folha.open) folha.showModal();
  folha.scrollTop = 0;
}
const fechar = () => { if (folha.open) folha.close(); };
folha.addEventListener('close', () => { if (folha.open) return; document.body.append($('#aviso')); corpo.innerHTML = ''; });
folha.addEventListener('click', e => { if (e.target === folha) fechar(); });

function render(topo) {
  const on = db.configurado;
  $('#abas').hidden = $('#bt-ajustes').hidden = !on;
  $('#abas').innerHTML = Object.entries(ABAS).map(([k, [n, i]]) => `<button data-acao="aba" data-id="${k}" ${UI.aba === k ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${i}</svg>${n}</button>`).join('');
  $('#titulo').textContent = !on ? 'RotaLucro' : UI.aba === 'hoje' ? diaTxt(hoje(), { weekday: 'long', day: 'numeric', month: 'long' }) : ABAS[UI.aba][0];
  const ex = db.exemplo ? '<div class="veredito atencao linha"><span>Você está vendo dados fictícios.</span><button class="bt mini" data-acao="sairExemplo">Usar os meus</button></div>' : '';
  $('#tela').innerHTML = ex + (on ? { hoje: telaHoje, rotas: telaRotas, clientes: telaClientes, lucro: telaLucro, economizar: telaEconomizar }[UI.aba]() : telaInicio());
  document.querySelectorAll('[data-mapa-rota]').forEach(el => { const r = rota(el.dataset.mapaRota); if (r) mapaRota(el, r); });
  if (topo) { scrollTo(0, 0); $('#tela').focus({ preventScroll: true }); }
}
const gravar = msg => { const ok = salvar(); fechar(); render(); if (msg && ok) aviso(msg); };

/* Peças de formulário */
const inp = (nome, rot, val, o = {}) => `<label><span>${rot}</span>${o.dica ? `<small>${o.dica}</small>` : ''}<input name="${nome}" value="${h(val)}" type="${o.tipo || 'text'}" ${o.num ? 'inputmode="decimal" autocomplete="off"' : ''} ${o.ph ? `placeholder="${h(o.ph)}"` : ''}></label>`;
const NUM = { num: 1 };
const sel = (nome, rot, ops, val) => `<label>${rot}<select name="${nome}">${Object.entries(ops).map(([k, v]) => `<option value="${h(k)}" ${k === val ? 'selected' : ''}>${h(v)}</option>`).join('')}</select></label>`;
const opcoes = (nome, rot, ops, val) => `<fieldset><legend class="rotulo">${rot}</legend><div class="opcoes">${Object.entries(ops).map(([k, v]) => `<label><input type="radio" name="${nome}" value="${k}" ${k === val ? 'checked' : ''}>${v}</label>`).join('')}</div></fieldset>`;
const marcar = (nome, rot, on, valor = '1') => `<label class="marcar"><input type="checkbox" name="${nome}" value="${h(valor)}" ${on ? 'checked' : ''}><span>${rot}</span></label>`;
const form = (nome, id, html, bt = 'Salvar') => `<form data-form="${nome}" data-id="${h(id)}" novalidate>${html}<button class="bt forte cheio">${bt}</button></form>`;
const kpi = (rot, v) => `<div><span>${rot}</span><b>${v}</b></div>`;
const opsClientes = extra => ({ ...extra, ...Object.fromEntries([...db.clientes].sort((a, b) => a.nome.localeCompare(b.nome)).map(c => [c.id, c.nome])) });
const sinalR = v => `<span class="${v < 0 ? 'menos' : 'mais'}">${R(v)}</span>`;
const pl = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

/* ---------- Início ---------- */
const telaInicio = () => `
  <section class="estrada"><h2 style="font-size:1.7rem">Saiba quanto sobra de cada dia na estrada</h2><div class="faixa-linha"></div>
  <p>Planeje as visitas, registre vendas e gastos e compare a comissão com o custo real de cada rota.</p></section>
  <button class="bt cheio" data-acao="exemplo">Ver antes com dados de exemplo</button>
  <section class="cartao"><h2>Vamos configurar</h2><p class="leve">Leva um minuto. Tudo pode ser mudado depois em Ajustes.</p>
  ${form('inicio', '', `${camposLocal(null, 'De onde você sai todos os dias?')}
    <div class="duplo">${inp('kmL', 'Km por litro', '', { num: 1, ph: 'ex.: 11' })}${inp('preco', 'Preço do litro (R$)', '', { num: 1, ph: 'ex.: 5,99' })}</div>
    <div class="duplo">${inp('comissaoPct', 'Sua comissão (%)', '', { num: 1, ph: 'ex.: 5' })}${inp('metaMes', 'Meta do mês (R$)', '', { num: 1, ph: 'ex.: 5000' })}</div>
    ${inp('odometro', 'Km atual do painel', '', { num: 1, dica: 'Para avisar sobre troca de óleo, pneus e freios.' })}`, 'Começar')}</section>
  <div class="linha"><span class="leve">Já usava em outro aparelho?</span><button class="bt mini" data-acao="importar">Restaurar backup</button></div>`;

/* Campo de local: busca, posição atual ou toque no mapa */
function camposLocal(p, rot) {
  return `<div class="local"><label>${rot}<input name="endereco" value="${h(p?.endereco ?? p?.nome ?? '')}" placeholder="Rua, número, cidade" autocomplete="off"></label>
    <div class="grupo"><button type="button" class="bt mini" data-acao="buscarLocal">Buscar endereço</button><button type="button" class="bt mini" data-acao="usarGPS">Estou aqui agora</button></div>
    <div data-resultados></div><input type="hidden" name="lat" value="${h(p?.lat)}"><input type="hidden" name="lng" value="${h(p?.lng)}">
    <div class="mapa baixo" data-mapa-local></div><small data-situacao>${p?.lat != null ? 'Local marcado. Toque no mapa para ajustar.' : 'Sem local marcado. Busque, use o GPS ou toque no mapa.'}</small></div>`;
}
function iniciarMapaLocal(raiz) {
  const el = $('[data-mapa-local]', raiz);
  if (!el) return;
  const m = criarMapa(el), f = el.closest('form'), { lat, lng } = f.elements;
  let marca;
  el.marcarPonto = (p, txt) => {
    lat.value = p.lat; lng.value = p.lng;
    $('[data-situacao]', f).textContent = txt || 'Local marcado. Toque no mapa para ajustar.';
    if (!m) return;
    if (marca) marca.setLatLng(p); else marca = L.marker(p, { icon: pino('•') }).addTo(m);
    m.setView(p, 16);
  };
  if (!m) return;
  m.on('click', e => el.marcarPonto({ lat: e.latlng.lat, lng: e.latlng.lng }));
  if (lat.value) el.marcarPonto({ lat: +lat.value, lng: +lng.value });
  else if (db.cfg.base) m.setView(db.cfg.base, 11);
}

/* ---------- Previsão de uma rota planejada ---------- */
function previsao(r) {
  const ck = Calc.custoPorKm(db.cfg), d = r.km || 0;
  const pedagio = r.pedagio ?? Calc.soma(r.pracas || [], p => p.total), alimentacao = r.alimentacao ?? db.cfg.alimentacaoDia, outros = r.outros || 0;
  const combustivel = d * ck.combustivel, manutencao = d * ck.manutencao, custo = combustivel + manutencao + pedagio + alimentacao + outros;
  const comissao = Calc.soma(r.paradas, p => { const c = cliente(p.clienteId); return c ? Calc.comissaoEsperada(db, c) : 0; });
  return { pedagio, alimentacao, outros, combustivel, manutencao, custo, comissao, liquido: comissao - custo, minima: Calc.vendaMinima(custo, db.cfg.comissaoPct) };
}
function veredito(p) {
  const min = p.minima ? `Para empatar, venda pelo menos ${R0(p.minima)} no dia.` : '';
  if (!p.comissao) return `<p class="veredito">${min} Informe o pedido médio dos clientes para ver a previsão de lucro.</p>`;
  const cls = p.liquido < 0 ? 'ruim' : p.liquido < p.comissao * 0.3 ? 'atencao' : 'bom';
  return `<p class="veredito ${cls}"><b>${{ ruim: `Previsão de prejuízo de ${R(-p.liquido)}.`, atencao: `Sobra apertada: ${R(p.liquido)} previstos.`, bom: `Deve sobrar ${R(p.liquido)}.` }[cls]}</b> ${min}</p>`;
}

/* ---------- Hoje ---------- */
function telaHoje() {
  const H = hoje(), am = Calc.somaDias(H, 1), ativa = rotaAtiva(), doDia = db.rotas.filter(r => r.data === H), amanha = db.rotas.filter(r => r.data === am), al = alertas();
  const plano = doDia.find(r => r.status === 'planejada'), fim = doDia.filter(r => r.status === 'concluida');
  let html = '';
  if (ativa) html += blocoAtivo(ativa);
  else {
    if (plano) {
      const p = previsao(plano);
      html += `<section class="estrada"><div><small>Rota de hoje</small><h2>${h(plano.nome)}</h2></div><div class="faixa-linha"></div>
        <div class="vivo"><div><small>Paradas</small><b>${plano.paradas.length}</b></div><div><small>Distância</small><b>${km(plano.km)}</b></div><div><small>Custo previsto</small><b>${R(p.custo)}</b></div><div><small>Comissão prevista</small><b>${R(p.comissao)}</b></div></div>
        <button class="bt faixa cheio" data-acao="iniciar" data-id="${plano.id}">Iniciar dia com GPS</button><button class="bt cheio" data-acao="verDia" data-id="${H}">Ver rota no mapa</button></section>`;
    } else html += `<section class="estrada"><h2>${fim.length ? 'Dia encerrado' : 'Nenhuma rota para hoje'}</h2><div class="faixa-linha"></div>
        <button class="bt faixa cheio" data-acao="verDia" data-id="${fim.length ? am : H}">${fim.length ? 'Planejar amanhã' : 'Planejar o dia'}</button><button class="bt cheio" data-acao="iniciar">Sair sem rota e contar os km</button></section>`;
    html += fim.map(cartaoRota).join('');
  }
  html += `<div class="grupo"><button class="bt" data-acao="venda">Nova venda</button><button class="bt" data-acao="gasto">Novo gasto</button><button class="bt" data-acao="abastecer">Abastecer</button></div>
  ${cartaoReposicao()}
  <section class="cartao"><div class="linha"><h2>Amanhã</h2><button class="bt mini" data-acao="verDia" data-id="${am}">${amanha.length ? 'Abrir' : 'Planejar'}</button></div>${amanha.length ? amanha.map(r => `<p><b>${h(r.nome)}</b><br><small>${pl(r.paradas.length, 'parada', 'paradas')} · ${km(r.km)} · sobra prevista de ${R(previsao(r).liquido)}</small></p>`).join('') : '<p class="leve">Ainda sem rota.</p>'}</section>`;
  if (al.length) html += `<section class="cartao"><h2>Precisa de atenção</h2><ul class="lista">${al.map(a => `<li class="linha"><span>${a.txt}</span><button class="bt mini" data-acao="${a.acao}" data-id="${h(a.id)}">${a.bt}</button></li>`).join('')}</ul></section>`;
  return html;
}
function alertas() {
  const l = [], H = hoje();
  db.rotas.filter(r => r.status === 'planejada' && r.data < H).slice(-3).forEach(r => l.push({ txt: `A rota ${h(r.nome)} de ${diaTxt(r.data)} não foi lançada.`, acao: 'encerrar', id: r.id, bt: 'Lançar' }));
  if (db.cfg.odometro > 0) db.cfg.manutencoes.forEach(m => {
    const s = Calc.statusManutencao(m, db.cfg.odometro);
    if (s.estado !== 'ok' && m.ultimaKm > 0) l.push({ txt: `${h(m.nome)}: ${s.falta <= 0 ? `passou ${km(-s.falta)} do prazo` : `faltam ${km(s.falta)}`}`, acao: 'manutFeita', id: m.id, bt: 'Já fiz' });
  });
  const com = Calc.resumoComissoes(db, H, H, H);
  if (com.atrasada > 0) l.push({ txt: `${R(com.atrasada)} em comissões passaram da data prevista.`, acao: 'receber', bt: 'Conferir' });
  l.push(...alertasMei());
  const atr = db.clientes.filter(c => Calc.atraso(db, c, H) > 0).length;
  if (atr) l.push({ txt: `${pl(atr, 'cliente está', 'clientes estão')} sem visita ou contato no prazo.`, acao: 'verAtrasados', bt: 'Ver' });
  if (!db.exemplo && db.vendas.length + db.clientes.length > 5 && (!db.ultimoBackup || Calc.difDias(db.ultimoBackup, H) >= 7)) l.push({ txt: 'Os dados ficam só neste aparelho. Faça um backup.', acao: 'backup', bt: 'Salvar cópia' });
  return l;
}
function perto(r) { // parada pendente a menos de 150 m
  if (!GPS.pos) return null;
  return r.paradas.filter(p => !p.feito && cliente(p.clienteId)?.lat != null).map(p => ({ p, d: Calc.haversine(GPS.pos, cliente(p.clienteId)) })).filter(x => x.d < 0.15).sort((a, b) => a.d - b.d)[0]?.p || null;
}
function painelVivo(r) {
  const x = Calc.resultadoRota(db, r), feitas = r.paradas.filter(p => p.feito).length;
  const est = { ok: 'GPS contando', fraco: 'Sinal fraco', procurando: 'Procurando sinal', bloqueado: 'GPS bloqueado nas permissões', indisponivel: 'Sem GPS neste aparelho', desligado: 'GPS desligado' }[GPS.estado];
  return `<div class="grande"><span class="sinal ${GPS.estado}">${est}</span><b>${km(x.km)}</b>${r.kmFalha > 0.5 ? `<small>${km(r.kmFalha)} calculados pelo mapa, com o app em segundo plano</small>` : ''}</div>
    <div><small>Comissão até agora</small><b>${R(x.comissao)}</b></div><div><small>Gasto até agora</small><b>${R(x.custo)}</b></div>
    <div><small>Sobra do dia</small><b>${R(x.liquido)}</b></div><div><small>Visitas</small><b>${feitas} de ${r.paradas.length}</b></div>`;
}
function blocoAtivo(r) {
  const ch = perto(r), px = ch || r.paradas.find(p => !p.feito), c = px && cliente(px.clienteId);
  UI.perto = ch?.clienteId;
  return `<section class="estrada"><div><small>Em andamento desde ${horaTxt(r.inicio)}</small><h2>${h(r.nome)}</h2></div><div class="faixa-linha"></div><div class="vivo" id="vivo">${painelVivo(r)}</div></section>
  ${c ? `<section class="cartao"><div><small>${ch ? 'Você chegou' : 'Próxima parada'}</small><h2>${h(c.nome)}</h2><small>${h(c.endereco || c.cidade || 'Sem endereço')}</small></div>
    <button class="bt forte cheio" data-acao="visita" data-id="${c.id}">Registrar visita</button>${linksNavegar(c)}</section>` : r.paradas.length ? '<p class="veredito bom">Todas as paradas foram visitadas.</p>' : ''}
  <button class="bt cheio" data-acao="indicarAqui">Novos clientes perto de mim</button>
  <div class="grupo"><button class="bt" data-acao="visita">Visita fora da rota</button><button class="bt" data-acao="encerrar" data-id="${r.id}">Encerrar dia</button></div>
  ${r.paradas.length ? `<section class="cartao"><h2>Paradas</h2>${listaParadas(r)}</section>` : ''}`;
}
function linksNavegar(c) {
  const tel = fone(c.telefone), q = c.lat != null ? `${c.lat},${c.lng}` : encodeURIComponent([c.endereco, c.cidade].filter(Boolean).join(', '));
  const l = (href, t) => `<a class="bt mini" target="_blank" rel="noopener" href="${h(href)}">${t}</a>`;
  if (!q && !tel) return '';
  return `<div class="grupo">${q ? l(`https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=${q}`, 'Google Maps') : ''}${c.lat != null ? l(`https://waze.com/ul?ll=${q}&navigate=yes`, 'Waze') : ''}${tel ? l('tel:+' + tel, 'Ligar') : ''}</div>`;
}
const listaParadas = r => `<ol class="paradas">${r.paradas.map((p, i) => `<li data-n="${p.feito ? '✓' : i + 1}" class="${p.feito ? 'feito' : ''}"><strong>${h(nomeCliente(p.clienteId))}</strong><small>${p.feito ? 'Visitado' + (p.feito > 1 ? ' às ' + horaTxt(p.feito) : '') : h(cliente(p.clienteId)?.cidade)}</small></li>`).join('')}</ol>`;
function atualizarVivo() {
  const r = rotaAtiva(), v = $('#vivo');
  if (!r || !v) return;
  const novo = perto(r)?.clienteId;
  if (novo !== UI.perto && !folha.open) { render(); if (novo) aviso(`Você chegou: ${nomeCliente(novo)}`); return; }
  v.innerHTML = painelVivo(r);
}

/* ---------- Rotas ---------- */
function telaRotas() {
  const dias = Array.from({ length: 7 }, (_, i) => Calc.somaDias(UI.semana, i)), rs = db.rotas.filter(r => r.data === UI.dia), curta = { day: 'numeric', month: 'short' };
  const plan = db.rotas.filter(r => dias.includes(r.data) && r.status === 'planejada'), tot = plan.map(previsao);
  return `<div class="linha"><button class="bt mini" data-acao="semana" data-id="-7" aria-label="Semana anterior">‹</button><b>${diaTxt(dias[0], curta)} a ${diaTxt(dias[6], curta)}</b><button class="bt mini" data-acao="semana" data-id="7" aria-label="Próxima semana">›</button></div>
  <div class="semana">${dias.map(d => `<button data-acao="dia" data-id="${d}" aria-pressed="${d === UI.dia}" class="${d === hoje() ? 'hoje' : ''}" aria-label="${diaTxt(d, { weekday: 'long', day: 'numeric', month: 'long' })}">${diaTxt(d, { weekday: 'short' })}<b>${+d.slice(8)}</b><i class="${db.rotas.some(r => r.data === d) ? 'tem' : ''}"></i></button>`).join('')}</div>
  ${plan.length ? `<p class="leve">Falta rodar na semana: ${km(Calc.soma(plan, r => r.km))}, custo de ${R0(Calc.soma(tot, t => t.custo))} e sobra prevista de ${R0(Calc.soma(tot, t => t.liquido))}.</p>` : ''}
  ${rs.map(cartaoRota).join('')}
  <div class="grupo"><button class="bt ${rs.length ? '' : 'forte'}" data-acao="novaRota">Nova rota: ${diaTxt(UI.dia)}</button>${dias[4] >= hoje() ? '<button class="bt" data-acao="sugerir">Sugerir a semana</button>' : ''}</div>
  ${rs.length ? '' : '<p class="leve">“Sugerir a semana” separa por dia os clientes que precisam de visita, juntando os que ficam na mesma direção.</p>'}`;
}
function cartaoRota(r) {
  if (r.status !== 'planejada') {
    const x = Calc.resultadoRota(db, r);
    return `<section class="cartao"><button class="item" data-acao="verRota" data-id="${r.id}"><span><strong>${h(r.nome)}</strong><small>${r.status === 'andamento' ? 'Em andamento' : 'Concluída'} · ${km(x.km)} · comissão ${R(x.comissao)}</small></span><b>${sinalR(x.liquido)}</b></button></section>`;
  }
  const p = previsao(r), calc = UI.calculando.has(r.id), eco = r.kmAntes != null ? r.kmAntes - r.km : 0, n = r.paradas.length, um = r.semLocal === 1;
  const parada = (s, i) => `<li data-n="${i + 1}"><strong>${h(nomeCliente(s.clienteId))}</strong><small>${[h(cliente(s.clienteId)?.cidade), s.kmExtra != null ? `acrescenta ${km(s.kmExtra)}` : ''].filter(Boolean).join(' · ')}</small><div class="ctl">
    <button class="bt" data-acao="mover" data-id="${r.id}" data-i="${i}" data-d="-1" ${i ? '' : 'disabled'} aria-label="Subir parada">↑</button><button class="bt" data-acao="mover" data-id="${r.id}" data-i="${i}" data-d="1" ${i < n - 1 ? '' : 'disabled'} aria-label="Descer parada">↓</button><button class="bt" data-acao="tirar" data-id="${r.id}" data-i="${i}">Tirar</button></div></li>`;
  return `<section class="cartao"><div class="linha"><h2>${h(r.nome)}</h2><button class="bt mini" data-acao="editarRota" data-id="${r.id}">Editar</button></div>
  ${n ? `<div class="mapa" data-mapa-rota="${r.id}"></div>` : '<p class="leve">Adicione os clientes que pretende visitar.</p>'}
  ${!db.cfg.base ? '<p class="veredito atencao">Marque em Ajustes o local de saída para calcular a rota.</p>' : ''}
  ${calc ? '<p class="veredito">Calculando pelas estradas…</p>' : ''}
  ${r.estimado && !calc ? `<div class="veredito atencao linha"><span>Distância estimada, sem conexão com o serviço de rotas.</span><button class="bt mini" data-acao="recalcular" data-id="${r.id}">Recalcular</button></div>` : ''}
  ${r.semLocal ? `<p class="veredito atencao">${pl(r.semLocal, 'parada está', 'paradas estão')} sem local no mapa e não ${um ? 'entra' : 'entram'} na conta dos km.</p>` : ''}
  ${r.min + n * 30 > 540 && !calc ? `<p class="veredito atencao">Dia longo: ${tempo(r.min)} dirigindo mais ${pl(n, 'visita', 'visitas')} de 30 min dão ${tempo(r.min + n * 30)}. Considere dividir em dois dias.</p>` : ''}
  ${eco > 0.5 && !calc ? `<p class="veredito bom">A nova ordem economiza ${km(eco)}, cerca de ${R(eco * Calc.custoPorKm(db.cfg).total)}.</p>` : ''}
  ${n ? `<ol class="paradas">${r.paradas.map(parada).join('')}</ol>` : ''}
  ${avisoReporRota(r)}
  <div class="grupo"><button class="bt ${n ? '' : 'forte'}" data-acao="addParadas" data-id="${r.id}">Adicionar clientes</button>${n > 1 ? `<button class="bt forte" data-acao="otimizar" data-id="${r.id}" ${calc ? 'disabled' : ''}>Melhor ordem</button>` : ''}</div>
  ${n ? `<button class="bt cheio" data-acao="indicar" data-id="${r.id}" ${calc ? 'disabled' : ''}>Buscar novos clientes no caminho</button>
  <div class="kpis">${kpi('Distância e tempo', `${km(r.km)} · ${tempo(r.min)}`)}${kpi('Combustível', R(p.combustivel))}${kpi('Pedágio', R(p.pedagio))}${kpi('Desgaste do carro', R(p.manutencao))}${kpi('Alimentação e outros', R(p.alimentacao + p.outros))}${kpi('Comissão prevista', R(p.comissao))}</div>${veredito(p)}
  ${r.data <= hoje() ? `<div class="grupo">${r.data === hoje() && !rotaAtiva() ? `<button class="bt faixa" data-acao="iniciar" data-id="${r.id}">Iniciar dia com GPS</button>` : ''}<button class="bt" data-acao="encerrar" data-id="${r.id}">Lançar sem GPS</button></div>` : ''}` : ''}</section>`;
}

/* ---------- Clientes ---------- */
function telaClientes() {
  return `<div class="grupo"><button class="bt forte" data-acao="cliente">Cadastrar cliente</button><button class="bt" data-acao="indicarAqui">Novos perto de mim</button></div>
  <input type="search" id="busca" placeholder="Buscar por nome ou cidade" aria-label="Buscar cliente" value="${h(UI.busca)}">
  <label>Mostrar<select id="filtro">${Object.entries({ todos: 'Todos', atrasados: 'Fora do prazo', remoto: 'Atendidos à distância', ...TIPOS }).map(([k, v]) => `<option value="${k}" ${UI.filtro === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
  <section class="cartao" id="lista-clientes">${listaClientes()}</section>`;
}
function listaClientes() {
  const H = hoje(), q = UI.busca.toLocaleLowerCase('pt-BR'), f = UI.filtro;
  const l = db.clientes.map(c => ({ c, a: Calc.atraso(db, c, H) }))
    .filter(({ c, a }) => (!q || `${c.nome} ${c.cidade}`.toLocaleLowerCase('pt-BR').includes(q)) && (f === 'todos' || (f === 'atrasados' ? a > 0 : f === 'remoto' ? c.atendimento === 'remoto' : c.tipo === f)))
    .sort((x, y) => x.c.nome.localeCompare(y.c.nome));
  if (!l.length) return `<p class="leve">${db.clientes.length ? 'Nenhum cliente encontrado.' : 'Nenhum cliente ainda. Quando estiver na loja, cadastre usando “Estou aqui agora”.'}</p>`;
  return `<ul class="lista">${l.map(({ c, a }) => `<li><button class="item" data-acao="verCliente" data-id="${c.id}"><span><strong>${h(c.nome)}</strong><small>${TIPOS[c.tipo]}${c.cidade ? ' · ' + h(c.cidade) : ''}</small></span><span>${a === 999 ? '<span class="etq">Sem visita</span>' : a > 0 ? `<span class="etq atencao">${pl(a, 'dia', 'dias')} de atraso</span>` : ''}</span></button></li>`).join('')}</ul>`;
}
const fone = t => { const d = String(t || '').replace(/\D/g, ''); return d.length === 10 || d.length === 11 ? '55' + d : d.length >= 12 ? d : ''; };
function verCliente(c) {
  const vs = db.vendas.filter(v => v.clienteId === c.id).sort((a, b) => b.data.localeCompare(a.data)), u = Calc.ultimaVisita(db, c), cv = custoVisita(c);
  abrir(c.nome, `<p class="leve">${TIPOS[c.tipo]}${c.endereco ? ' · ' + h(c.endereco) : ''}</p>${c.obs ? `<p>${h(c.obs)}</p>` : ''}
  <div class="kpis">${kpi('Última visita', u ? diaTxt(u, { day: 'numeric', month: 'short' }) : 'Nenhuma')}${kpi('Comissão total', R(Calc.soma(vs, v => v.comissao)))}${kpi('Comissão por visita', R(Calc.comissaoEsperada(db, c)))}${kpi('Custo de ir até lá', cv == null ? 'Sem rota ainda' : R(cv))}</div>
  ${linhaReposicao(c)}${avisoAtraso(c.id)}${linksNavegar(c)}<div class="grupo"><button class="bt" data-acao="venda" data-cliente="${c.id}">Nova venda</button><button class="bt" data-acao="oferta" data-id="${c.id}">Oferta no WhatsApp</button><button class="bt" data-acao="contato" data-id="${c.id}">Registrar contato de hoje</button></div>
  ${vs.length ? `<h3>Últimas vendas</h3>${listaVendas(vs.slice(0, 8))}` : ''}
  <div class="grupo"><button class="bt" data-acao="cliente" data-id="${c.id}">Editar cadastro</button><button class="bt perigo" data-acao="apagarCliente" data-id="${c.id}">Excluir</button></div>`);
}
const listaVendas = vs => `<ul class="lista">${vs.map(v => `<li><button class="item" data-acao="venda" data-id="${v.id}"><span><strong>${v.clienteId ? h(nomeCliente(v.clienteId)) : 'Sem cliente'}</strong><small>${diaTxt(v.data)} · ${CANAIS[v.canal]} · vendido ${R(v.valor)}</small></span><b>${R(v.comissao)}</b></button></li>`).join('')}</ul>`;
const listaGastos = gs => `<ul class="lista">${gs.map(g => `<li><button class="item" data-acao="${g.cat === 'abastecimento' ? 'abastecer' : 'gasto'}" data-id="${g.id}"><span><strong>${g.cat === 'abastecimento' ? 'Abastecimento' : CATS[g.cat]}</strong><small>${diaTxt(g.data)}${g.litros ? ` · ${N(g.litros, 2)} litros` : ''}${g.obs ? ' · ' + h(g.obs) : ''}</small></span><b>${R(g.valor)}</b></button></li>`).join('')}</ul>`;
function formCliente(c = {}) {
  abrir(c.id ? 'Editar cliente' : 'Novo cliente', form('cliente', c.id, `${inp('nome', 'Nome', c.nome)}${opcoes('tipo', 'Tipo', TIPOS, c.tipo || 'farmacia')}
  ${camposLocal(c, 'Endereço')}${inp('cidade', 'Cidade', c.cidade)}${inp('telefone', 'Telefone ou WhatsApp com DDD', c.telefone, { tipo: 'tel', ph: '(19) 99999-0000' })}
  <div class="duplo">${inp('pedidoMedio', 'Pedido médio (R$)', campo(c.pedidoMedio), NUM)}${inp('frequencia', 'Visitar a cada (dias)', c.frequencia || 30, NUM)}</div>
  ${inp('prazo', 'Prazo de pagamento dele (dias)', c.prazo, { ph: 'ex.: 28 ou 30/60/90', dica: 'Deixe vazio se paga à vista.' })}
  ${opcoes('atendimento', 'Atendimento', { presencial: 'Com visita', remoto: 'À distância' }, c.atendimento || 'presencial')}<label>Observações<textarea name="obs" placeholder="Nome do comprador, melhor horário…">${h(c.obs)}</textarea></label>`));
  iniciarMapaLocal(corpo);
}

/* ---------- Vendas e gastos ---------- */
const btApagar = (lista, id, rot) => (id ? `<button class="bt perigo" data-acao="apagar" data-lista="${lista}" data-id="${id}">${rot}</button>` : '');
function formVenda(v = {}) {
  abrir(v.id ? 'Editar venda' : 'Nova venda', form('venda', v.id, `${sel('clienteId', 'Cliente', opsClientes({ '': 'Sem cliente' }), v.clienteId || '')}
  <div class="duplo">${inp('valor', 'Valor vendido (R$)', campo(v.valor), NUM)}${inp('pct', 'Comissão (%)', campo(v.pct ?? db.cfg.comissaoPct), NUM)}</div>${campoPrazo(v.id ? v.prazo : prazoDe(v.clienteId))}<p class="veredito" data-previa></p>
  ${opcoes('canal', 'Como vendeu', CANAIS, v.canal || 'presencial')}${inp('data', 'Data', v.data || hoje(), { tipo: 'date' })}`) + btApagar('vendas', v.id, 'Excluir venda'));
  previaComissao();
}
function previaComissao() {
  const f = $('form', corpo), p = f && $('[data-previa]', f);
  if (!p) return;
  const e = f.elements, ps = Calc.montarParcelas({ valor: num(e.valor.value), pct: num(e.pct.value), prazo: e.prazo.value, data: e.data?.value || hoje() }, db.cfg);
  const datas = [...new Set(ps.map(x => diaTxt(x.prev, { day: 'numeric', month: 'short' })))];
  p.innerHTML = `Comissão: <b>${R(Calc.soma(ps, x => x.valor))}</b><br><small>Previsão de receber: ${datas.join(', ')}</small>`;
}
const prazoDe = id => cliente(id)?.prazo || db.cfg.prazoPadrao || '';
const campoPrazo = v => inp('prazo', 'O cliente paga em (dias)', v, { ph: 'ex.: 28 ou 30/60/90', dica: 'Vazio = à vista.' });
function avisoAtraso(id) {
  const v = Calc.soma(Calc.listaParcelas(db, hoje()).filter(x => x.v.clienteId === id && x.sit === 'atrasada'), x => x.p.valor);
  return v ? `<p class="veredito atencao">Há ${R(v)} em comissões atrasadas das vendas deste cliente. Confira se ele está em dia.</p>` : '';
}
function formGasto(g = {}) {
  const ops = g.cat === 'manutencao' ? { manutencao: 'Manutenção periódica' } : g.cat === 'das' ? { das: 'Guia do MEI' } : CATS_GASTO;
  abrir(g.id ? 'Editar gasto' : 'Novo gasto', form('gasto', g.id, `${opcoes('cat', 'Tipo', ops, g.cat || 'alimentacao')}${inp('valor', 'Valor (R$)', campo(g.valor), NUM)}${inp('obs', 'Observação', g.obs)}${inp('data', 'Data', g.data || hoje(), { tipo: 'date' })}`) + (g.id ? btApagar('gastos', g.id, 'Excluir gasto') : '<p class="leve">Combustível vai em “Abastecer”. Óleo, pneus e revisões vão em Ajustes, na lista de manutenção.</p>'));
}
function formAbastecer(g = {}) {
  abrir('Abastecimento', form('abastecer', g.id, `<div class="duplo">${inp('valor', 'Total pago (R$)', campo(g.valor), NUM)}${inp('litros', 'Litros', campo(g.litros), NUM)}</div>${inp('odometro', 'Km do painel', campo(g.odometro), { num: 1, ph: db.cfg.odometro ? 'último: ' + N(db.cfg.odometro) : '' })}${marcar('cheio', 'Enchi o tanque', g.cheio ?? true)}${inp('data', 'Data', g.data || hoje(), { tipo: 'date' })}`) + btApagar('gastos', g.id, 'Excluir abastecimento') + '<p class="leve">Com dois tanques cheios e o km do painel, o app descobre o consumo real do carro. O custo do dia é calculado pelos km rodados, então este valor não é somado duas vezes.</p>');
}
function formVisita(c) {
  abrir('Registrar visita', form('visita', c?.id, `${c ? `<p><b>${h(c.nome)}</b></p>${avisoAtraso(c.id)}` : sel('clienteId', 'Cliente', opsClientes({ '': 'Escolha' }), '')}
  ${opcoes('pedido', 'Fez pedido?', { sim: 'Sim', nao: 'Não' }, 'sim')}<div data-se-pedido class="bloco"><div class="duplo">${inp('valor', 'Valor vendido (R$)', '', NUM)}${inp('pct', 'Comissão (%)', campo(db.cfg.comissaoPct), NUM)}</div>${campoPrazo(prazoDe(c?.id))}<p class="veredito" data-previa></p></div>`));
  previaComissao();
}
function formEncerrar(r) {
  const p = previsao(r), feito = r.status === 'concluida', medido = r.kmReal >= 1;
  const val = c => campo(Calc.soma(db.gastos.filter(g => g.rotaId === r.id && g.cat === c), g => g.valor) || (feito ? 0 : p[c]));
  abrir(feito ? 'Corrigir o dia' : 'Encerrar o dia', form('encerrar', r.id, `${feito ? '' : '<p class="leve">Confira os valores. O que você ainda não tinha lançado veio da previsão.</p>'}
  ${inp('km', 'Km rodados', campo(Math.round((medido ? r.kmReal : r.km) * 10) / 10), { num: 1, dica: medido && !feito ? 'Medido pelo GPS. O painel do carro é mais exato, se tiver anotado.' : 'Use o painel do carro, se tiver anotado.' })}
  <div class="duplo">${inp('pedagio', 'Pedágio (R$)', val('pedagio'), NUM)}${inp('alimentacao', 'Alimentação (R$)', val('alimentacao'), NUM)}</div>
  ${r.paradas.length ? `<fieldset><legend class="rotulo">Clientes visitados</legend>${r.paradas.map((x, i) => marcar('feitas', h(nomeCliente(x.clienteId)), x.feito || r.status === 'planejada', i)).join('')}</fieldset>` : ''}`, 'Salvar o dia'));
}
function verRota(r) {
  const x = Calc.resultadoRota(db, r), vs = db.vendas.filter(v => v.rotaId === r.id), gs = db.gastos.filter(g => g.rotaId === r.id);
  abrir(r.nome, `<p class="leve">${diaTxt(r.data, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
  <div class="heroi"><span class="leve">${x.liquido < 0 ? 'Prejuízo do dia' : 'Sobra do dia'}</span><b class="${x.liquido < 0 ? 'menos' : ''}">${R(x.liquido)}</b></div>
  <div class="kpis">${kpi('Comissão', R(x.comissao))}${kpi('Custo total', R(x.custo))}${kpi('Km rodados', km(x.km))}${kpi('Combustível', R(x.combustivel))}${kpi('Desgaste do carro', R(x.manutencao))}${kpi('Sobra por hora', x.porHora == null ? 'Sem horário' : R(x.porHora))}</div>
  ${r.geom?.length || r.trilha?.length ? `<div class="mapa" data-mapa-folha></div>${r.trilha?.length ? '<small>Verde: planejado. Laranja: caminho feito pelo GPS.</small>' : ''}` : ''}
  ${r.paradas.length ? listaParadas(r) : ''}${vs.length ? `<h3>Vendas</h3>${listaVendas(vs)}` : ''}${gs.length ? `<h3>Gastos</h3>${listaGastos(gs)}` : ''}
  ${r.geom?.length > 1 || r.trilha?.length > 1 ? `<button class="bt cheio" data-acao="indicar" data-id="${r.id}">Novos clientes neste caminho</button>` : ''}
  <div class="grupo"><button class="bt" data-acao="encerrar" data-id="${r.id}">${r.status === 'andamento' ? 'Encerrar dia' : 'Corrigir valores'}</button><button class="bt" data-acao="repetir" data-id="${r.id}">Repetir em outro dia</button><button class="bt perigo" data-acao="apagarRota" data-id="${r.id}">Excluir</button></div>`);
  const el = $('[data-mapa-folha]', corpo);
  if (el) mapaRota(el, r);
}

/* ---------- Lucro ---------- */
function telaLucro() {
  const ini = UI.mes + '-01', H = hoje(), n = Calc.diasNoMes(ini), fim = `${UI.mes}-${n}`, x = Calc.resultadoPeriodo(db, ini, fim, H), meta = db.cfg.metaMes, atual = UI.mes === H.slice(0, 7);
  const dias = UI.dias = Array.from({ length: n }, (_, i) => {
    const d = Calc.somaDias(ini, i), y = Calc.resultadoPeriodo(db, d, d, H), f = y.custos.fixos + y.custos.impostos;
    return { d, com: y.comissao, custo: y.custo - f, liq: y.liquido + f, tem: y.comissao || y.custo - f > 0.001 };
  });
  let uteis = 0;
  if (atual) for (let d = H; d <= fim; d = Calc.somaDias(d, 1)) if (Calc.data(d).getDay() % 6) uteis++;
  const falta = meta - x.liquido, cs = Object.entries(x.custos).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]), gr = {};
  x.rotas.filter(r => r.status === 'concluida').forEach(r => { const y = Calc.resultadoRota(db, r), g = gr[r.nome] ||= { nome: r.nome, n: 0, liq: 0, km: 0 }; g.n++; g.liq += y.liquido; g.km += y.km; });
  const rk = Object.values(gr).sort((a, b) => b.liq / b.n - a.liq / a.n), doMes = l => l.filter(v => v.data >= ini && v.data <= fim).sort((a, b) => b.data.localeCompare(a.data)), vs = doMes(db.vendas), gs = doMes(db.gastos);
  return `<div class="linha"><button class="bt mini" data-acao="mes" data-id="-1" aria-label="Mês anterior">‹</button><b>${diaTxt(ini, { month: 'long', year: 'numeric' })}</b><button class="bt mini" data-acao="mes" data-id="1" aria-label="Próximo mês">›</button></div>
  <section class="cartao"><div class="heroi"><span class="leve">${x.liquido < 0 ? 'Prejuízo' : 'Sobrou'}${atual ? ' até hoje' : ' no mês'}</span><b class="${x.liquido < 0 ? 'menos' : ''}">${R(x.liquido)}</b></div>
  ${meta > 0 ? `<div><div class="progresso"><i style="width:${Math.max(0, Math.min(100, x.liquido / meta * 100))}%"></i></div><small>${falta <= 0 ? `Meta de ${R0(meta)} alcançada.` : `Faltam ${R0(falta)} para a meta de ${R0(meta)}${uteis ? `: ${R0(falta / uteis)} por dia útil` : ''}.`}</small></div>` : ''}
  <div class="kpis">${kpi('Comissões', R(x.comissao))}${kpi('Custos', R(x.custo))}${kpi('Total vendido', R0(x.vendido))}${kpi('Km rodados', km(x.km))}${kpi('Custo a cada R$ 1 ganho', x.comissao ? R(x.custo / x.comissao) : 'Sem vendas')}${kpi('Sobra por km', x.km ? R(x.liquido / x.km) : 'Sem rotas')}</div></section>
  ${cartaoComissoes(ini, fim, gs)}
  <section class="cartao"><h2>Resultado de cada dia</h2>${dias.some(d => d.tem) ? `${graficoDias(dias)}<p class="leitura leve" id="leitura">Toque em um dia para ver os valores. Azul é sobra, vermelho é prejuízo, antes dos custos fixos do veículo e da guia do MEI.</p>
  <details><summary>Ver em tabela</summary><div class="tabela"><table><thead><tr><th>Dia</th><th>Comissão</th><th>Custo</th><th>Sobra</th></tr></thead><tbody>${dias.filter(d => d.tem).map(d => `<tr><td>${diaTxt(d.d, { day: '2-digit', month: '2-digit' })}</td><td>${R(d.com)}</td><td>${R(d.custo)}</td><td>${R(d.liq)}</td></tr>`).join('')}</tbody></table></div></details>` : '<p class="leve">Sem lançamentos neste mês.</p>'}</section>
  ${cs.length ? `<section class="cartao"><h2>Para onde vai o dinheiro</h2>${barras(cs.map(([k, v]) => [CATS[k], v]))}<p class="leve">Combustível e manutenção são calculados pelos km rodados.${x.caixa ? ` Pago no mês em postos, oficinas e guias: ${R(x.caixa)}.` : ''}</p></section>` : ''}
  ${x.comissao ? `<section class="cartao"><h2>De onde vem a comissão</h2>${barras([['Visita presencial', x.presencial], ['À distância', x.remoto]])}</section>` : ''}
  ${rk.length ? `<section class="cartao"><h2>Rotas que mais compensam</h2><ul class="lista">${rk.map(g => `<li class="linha"><span><strong>${h(g.nome)}</strong><br><small>${pl(g.n, 'dia', 'dias')} · ${km(g.km / g.n)} por dia</small></span><span style="text-align:right"><b>${sinalR(g.liq / g.n)}</b><br><small>por dia</small></span></li>`).join('')}</ul></section>` : ''}
  ${cartaoMei(+UI.mes.slice(0, 4))}
  <section class="cartao"><h2>Lançamentos</h2><details><summary>Vendas (${vs.length})</summary>${vs.length ? listaVendas(vs) : '<p class="leve">Nenhuma.</p>'}</details><details><summary>Gastos (${gs.length})</summary>${gs.length ? listaGastos(gs) : '<p class="leve">Nenhum.</p>'}</details><button class="bt" data-acao="csv">Baixar planilha do mês</button></section>`;
}
const barras = l => { const m = Math.max(...l.map(x => x[1]), 1); return `<div class="barras">${l.map(([n, v]) => `<div><span>${n}<b class="num">${R(v)}</b></span><i style="width:${Math.max(0, v / m * 100)}%"></i></div>`).join('')}</div>`; };
const GRAF = { W: 340, A: 170, esq: 40, topo: 10, base: 20 };
function graficoDias(dias) {
  const { W, A, esq, topo, base } = GRAF, n = dias.length, alto = Math.max(0, ...dias.map(d => d.liq)), baixo = Math.min(0, ...dias.map(d => d.liq));
  const bruto = (alto - baixo || 1) / 3, pot = 10 ** Math.floor(Math.log10(bruto)), passo = [1, 2, 5, 10].map(k => k * pot).find(k => k >= bruto);
  const mx = Math.ceil(alto / passo) * passo, mn = Math.floor(baixo / passo) * passo, y = v => topo + (mx - v) / (mx - mn) * (A - topo - base), lg = (W - esq) / n, bw = Math.min(lg - 2, 9), ticks = [];
  for (let v = mn; v <= mx + passo / 2; v += passo) ticks.push(v);
  const coluna = (d, i) => {
    if (!d.tem) return '';
    const x = esq + i * lg + (lg - bw) / 2, y0 = y(0), y1 = y(d.liq), r = Math.min(4, bw / 2, Math.abs(y0 - y1)), s = d.liq < 0 ? -1 : 1;
    return `<path fill="var(--${d.liq < 0 ? 'neg' : 'pos'})" d="M${x} ${y0}V${y1 + r * s}Q${x} ${y1} ${x + r} ${y1}H${x + bw - r}Q${x + bw} ${y1} ${x + bw} ${y1 + r * s}V${y0}Z"/>`;
  };
  return `<svg class="grafico" id="grafico" viewBox="0 0 ${W} ${A}" role="img" aria-label="Sobra ou prejuízo de cada dia do mês. Os valores estão na tabela abaixo.">
    ${ticks.map(v => `<line class="grade" x1="${esq}" x2="${W}" y1="${y(v)}" y2="${y(v)}"/><text x="${esq - 5}" y="${y(v) + 4}" text-anchor="end">${N(v)}</text>`).join('')}
    <rect class="sel" id="sel" x="-99" y="${topo}" width="${lg}" height="${A - topo - base}"/>${dias.map(coluna).join('')}
    ${dias.map((_, i) => (i % 5 === 4 || !i ? `<text x="${esq + (i + 0.5) * lg}" y="${A - 5}" text-anchor="middle">${i + 1}</text>` : '')).join('')}</svg>`;
}
function lerGrafico(ev) {
  const g = ev.target.closest?.('#grafico');
  if (!g) return;
  const b = g.getBoundingClientRect(), lg = (GRAF.W - GRAF.esq) / UI.dias.length, i = Math.floor(((ev.clientX - b.left) / b.width * GRAF.W - GRAF.esq) / lg), d = UI.dias[i];
  if (!d) return;
  $('#sel').setAttribute('x', GRAF.esq + i * lg);
  $('#leitura').innerHTML = `<b>${diaTxt(d.d)}</b>: ${d.tem ? `${d.liq < 0 ? 'prejuízo' : 'sobra'} de ${R(Math.abs(d.liq))}<br>Comissão ${R(d.com)}, custo ${R(d.custo)}` : 'sem lançamentos'}`;
}

/* ---------- Comissões a receber ---------- */
function cartaoComissoes(ini, fim, gastos) {
  const x = Calc.resumoComissoes(db, ini, fim, hoje()), pago = Calc.soma(gastos, g => g.valor);
  return `<section class="cartao"><h2>Dinheiro que entrou</h2><div class="kpis">${kpi('Comissões recebidas', R(x.recebida))}${kpi('Gastos pagos', R(pago))}${kpi('Ficou no bolso', R(x.recebida - pago))}${kpi('Ainda por cair no mês', R(x.previstaNoPeriodo))}</div>
  <p class="leve">A sobra lá em cima conta a comissão no dia da venda. Aqui entra só o que já foi pago, sem os custos fixos do veículo.</p>
  ${x.atrasada ? `<p class="veredito atencao"><b>${R(x.atrasada)}</b> passaram da data prevista.</p>` : ''}
  <button class="bt forte" data-acao="receber">Comissões a receber: ${R(x.aReceber)}</button></section>`;
}
const regraTxt = c => `${c.quandoRecebe === 'venda' ? 'Você recebe pela venda' : 'Você recebe quando o cliente paga'}${c.diaComissao ? `, no dia ${c.diaComissao} do mês seguinte` : c.quandoRecebe === 'venda' ? ', no mesmo dia' : ', no vencimento'}.`;
const parcelaTxt = x => `${h(x.v.clienteId ? nomeCliente(x.v.clienteId) : 'Sem cliente')}<br><small>Venda de ${diaTxt(x.v.data, { day: 'numeric', month: 'short' })}${x.n > 1 ? ` · parcela ${x.i + 1} de ${x.n}` : ''} · `;
function folhaReceber() {
  const H = hoje(), mes = H.slice(0, 7), l = Calc.listaParcelas(db, H), curta = { day: 'numeric', month: 'short', year: '2-digit' };
  const ab = l.filter(x => x.sit === 'aberta' || x.sit === 'atrasada').sort((a, b) => a.p.prev.localeCompare(b.p.prev)), grupos = new Map();
  ab.forEach(x => { const k = x.sit === 'atrasada' ? 'Atrasadas' : x.p.prev.slice(0, 7) === mes ? 'Ainda neste mês' : diaTxt(x.p.prev, { month: 'long', year: 'numeric' }); grupos.set(k, [...(grupos.get(k) || []), x]); });
  const linha = x => `<li class="linha"><label class="marcar"><input type="checkbox" name="p" value="${h(x.v.id)}:${x.i}"><span>${parcelaTxt(x)}prevista para ${diaTxt(x.p.prev, curta)}</small></span></label><button type="button" class="bt mini num" data-acao="parcela" data-id="${h(x.v.id)}" data-i="${x.i}" aria-label="Abrir comissão de ${R(x.p.valor)}">${R(x.p.valor)}</button></li>`;
  const fim = l.filter(x => x.sit === 'recebida' || x.sit === 'perdida').sort((a, b) => (b.p.pago || b.p.prev).localeCompare(a.p.pago || a.p.prev)).slice(0, 30);
  abrir('Comissões a receber', `<div class="linha"><p class="leve">${regraTxt(db.cfg)}</p><button class="bt mini" data-acao="regra">Mudar</button></div>
  ${ab.length ? form('receber', '', `<p>Marque o que já caiu na conta. Toque no valor para corrigir.</p>${[...grupos].map(([k, v]) => `<section class="bloco"><div class="linha"><h3>${k}</h3><b class="num">${R(Calc.soma(v, x => x.p.valor))}</b></div><ul class="lista">${v.map(linha).join('')}</ul></section>`).join('')}${inp('data', 'Recebidas em', H, { tipo: 'date' })}<p class="veredito" id="soma-receber" aria-live="polite">Nada marcado ainda.</p>`, 'Marcar como recebidas') : '<p class="leve">Nenhuma comissão em aberto. Elas aparecem aqui quando você registra uma venda.</p>'}
  ${fim.length ? `<details><summary>Já resolvidas</summary><ul class="lista">${fim.map(x => `<li><button class="item" data-acao="parcela" data-id="${h(x.v.id)}" data-i="${x.i}"><span>${parcelaTxt(x)}${x.sit === 'perdida' ? 'não recebida' : 'recebida em ' + diaTxt(x.p.pago, curta)}</small></span><b>${R(x.p.valor)}</b></button></li>`).join('')}</ul></details>` : ''}`);
}
function formParcela(v, i) {
  const p = v.parcelas[i], s = Calc.situacao(p, hoje());
  abrir('Comissão', form('parcela', `${v.id}:${i}`, `<p><b>${h(v.clienteId ? nomeCliente(v.clienteId) : 'Sem cliente')}</b><br><small>Venda de ${R(v.valor)} em ${diaTxt(v.data)}${v.parcelas.length > 1 ? `, parcela ${i + 1} de ${v.parcelas.length}` : ''}</small></p>
  ${opcoes('sit', 'Situação', { aberta: 'A receber', recebida: 'Recebida', perdida: 'Não vou receber' }, s === 'atrasada' ? 'aberta' : s)}
  ${inp('valor', 'Valor da comissão (R$)', campo(p.valor), { num: 1, dica: 'Corrija se a empresa pagou diferente.' })}<div class="duplo">${inp('prev', 'Prevista para', p.prev, { tipo: 'date' })}${inp('pago', 'Recebida em', p.pago || hoje(), { tipo: 'date' })}</div>
  <p class="leve">Use “Não vou receber” para devolução ou calote. O valor sai do seu lucro.</p>`) + '<button class="bt" data-acao="receber">Voltar às comissões</button>');
}
const formRegra = () => abrir('Quando recebo a comissão', form('regra', '', `${opcoes('quandoRecebe', 'A empresa paga', { quitacao: 'Quando o cliente paga', venda: 'Pela venda feita' }, db.cfg.quandoRecebe)}
  ${inp('diaComissao', 'Dia do pagamento, no mês seguinte', db.cfg.diaComissao || '', { num: 1, ph: 'ex.: 10', dica: 'Deixe vazio se a comissão cai no próprio dia.' })}
  ${inp('prazoPadrao', 'Prazo mais comum dos clientes (dias)', db.cfg.prazoPadrao, { ph: 'ex.: 28 ou 30/60/90', dica: 'Entra sozinho nas vendas novas. Vazio = à vista.' })}
  <p class="leve">As datas das comissões em aberto serão recalculadas.</p>`));

/* ---------- Economizar ---------- */
function custoVisita(c) { // média do que o desvio até o cliente custou nas últimas rotas
  const k = db.rotas.flatMap(r => r.paradas.filter(p => p.clienteId === c.id && p.kmExtra != null).map(p => p.kmExtra)).slice(-5);
  return k.length ? Calc.soma(k) / k.length * Calc.custoPorKm(db.cfg).total : null;
}
function dicas() {
  const l = [], de = Calc.somaDias(hoje(), -60), rs = db.rotas.filter(r => r.status === 'concluida' && r.data >= de);
  // 1. visitas que custam mais do que rendem
  db.clientes.filter(c => c.atendimento !== 'remoto').map(c => ({ c, cv: custoVisita(c), com: Calc.comissaoEsperada(db, c) }))
    .filter(x => x.cv != null && (x.com > 0 || Calc.ultimaVisita(db, x.c)) && x.cv > x.com).sort((a, b) => (b.cv - b.com) - (a.cv - a.com)).slice(0, 4)
    .forEach(({ c, cv, com }) => l.push({ t: `Atenda ${h(c.nome)} à distância`, d: `Ir até lá custa ${R(cv)} e rende ${R(com)} de comissão por visita. Trocando por WhatsApp ou telefone, você economiza até ${R0(cv * 30 / (c.frequencia || 30))} por mês.`, acao: 'virarRemoto', id: c.id, bt: 'Passar para à distância' }));
  // 2. rota que mais deu prejuízo
  const g = {};
  rs.forEach(r => { const v = Calc.resultadoRota(db, r).liquido; if (v < 0) { const a = g[r.nome] ||= { n: 0, v: 0 }; a.n++; a.v += v; } });
  const pior = Object.entries(g).sort((x, y) => x[1].v - y[1].v)[0];
  if (pior) l.push({ t: `Reveja a rota ${h(pior[0])}`, d: `Deu prejuízo em ${pl(pior[1].n, 'dia', 'dias')} nos últimos 60 dias, somando ${R(-pior[1].v)}. Inclua mais clientes no caminho ou vá com menos frequência.` });
  // 3. alimentação
  const al = rs.map(r => Calc.soma(db.gastos.filter(x => x.rotaId === r.id && x.cat === 'alimentacao'), x => x.valor)).filter(Boolean), m = Calc.soma(al) / (al.length || 1), dif = m - db.cfg.alimentacaoDia;
  if (al.length >= 5 && dif > 2) l.push({ t: 'Alimentação acima do previsto', d: `A média é ${R(m)} por dia, contra ${R(db.cfg.alimentacaoDia)} previstos. A diferença soma ${R0(dif * 22)} em 22 dias de trabalho.` });
  // 4. mesma cidade em dias diferentes da semana
  const sem = {}, rep = {};
  rs.forEach(r => r.paradas.filter(p => p.feito).forEach(p => { const cd = cliente(p.clienteId)?.cidade; if (cd) (sem[Calc.segunda(r.data) + '|' + cd] ||= new Set()).add(r.data); }));
  Object.entries(sem).forEach(([k, s]) => { if (s.size > 1) { const cd = k.split('|')[1]; rep[cd] = (rep[cd] || 0) + 1; } });
  const top = Object.entries(rep).sort((a, b) => b[1] - a[1])[0];
  if (top?.[1] >= 2) l.push({ t: `Junte as visitas em ${h(top[0])}`, d: `Em ${top[1]} semanas, você foi à cidade em mais de um dia. Concentrar tudo em um dia evita repetir o trajeto.`, acao: 'aba', id: 'rotas', bt: 'Planejar a semana' });
  // 5. consumo real
  const cr = Calc.consumoReal(db.gastos.filter(x => x.cat === 'abastecimento'));
  if (cr && Math.abs(cr / db.cfg.kmL - 1) > 0.07) l.push({ t: `O carro está fazendo ${N(cr, 1)} km por litro`, d: `A conta usa ${N(db.cfg.kmL, 1)}. ${cr < db.cfg.kmL ? 'Vale conferir a calibragem dos pneus, o filtro de ar e o peso no porta-malas.' : 'Melhor que o previsto.'}`, acao: 'usarConsumo', id: cr, bt: 'Usar o consumo real' });
  return l;
}
const FMT_SIM = { dias: v => N(v), kmDia: v => N(v) + ' km', comDia: R0, remotos: v => N(v), comRem: R0, preco: R };
function telaEconomizar() {
  const ds = dicas(), H = hoje(), rem = db.clientes.filter(c => c.atendimento === 'remoto' && Calc.atraso(db, c, H) >= 0), s = UI.sim ||= simPadrao();
  const ran = (k, rot, min, max, passo) => `<label class="faixa-sim">${rot}<span class="linha"><input type="range" data-sim="${k}" min="${min}" max="${Math.max(max, Math.ceil(s.base[k] * 1.5))}" step="${passo}" value="${s.v[k]}"><output class="num" id="sim-${k}">${FMT_SIM[k](s.v[k])}</output></span></label>`;
  return `<section class="cartao"><h2>O que dá para melhorar</h2>${ds.length ? `<ul class="lista">${ds.map(d => `<li><h3>${d.t}</h3><p class="leve" style="margin:4px 0 ${d.bt ? 10 : 0}px">${d.d}</p>${d.bt ? `<button class="bt mini" data-acao="${d.acao}" data-id="${h(d.id)}">${d.bt}</button>` : ''}</li>`).join('')}</ul>` : '<p class="leve">As sugestões aparecem depois de alguns dias de rotas, vendas e gastos lançados.</p>'}</section>
  <section class="cartao"><h2>Vender sem sair de casa</h2>${rem.length ? `<p class="leve">Contatos para fazer hoje:</p><ul class="lista">${rem.slice(0, 10).map(c => `<li class="linha"><span><strong>${h(c.nome)}</strong><br><small>${h(c.cidade)}</small></span><button class="bt mini" data-acao="oferta" data-id="${c.id}">Enviar oferta</button></li>`).join('')}</ul>` : '<p class="leve">Marque clientes como “À distância” para receber aqui a lista de quem contatar.</p>'}
  <div class="grupo"><button class="bt forte" data-acao="reposicao">Quem deve repor</button><button class="bt" data-acao="oferta">Montar oferta</button><button class="bt" data-acao="produtos">Meus produtos</button></div></section>
  <section class="cartao"><h2>E se eu mudar a rotina?</h2><p class="leve">${s.real ? 'Ponto de partida: seus últimos 30 dias.' : 'Ponto de partida: uma estimativa. Com mais dias lançados, usa a sua média.'}</p>
  ${ran('dias', 'Dias de estrada por mês', 0, 26, 1)}${ran('kmDia', 'Km por dia', 0, 400, 1)}${ran('comDia', 'Comissão por dia de estrada', 0, 600, 1)}${ran('remotos', 'Pedidos à distância por mês', 0, 80, 1)}${ran('comRem', 'Comissão por pedido à distância', 0, 300, 1)}${ran('preco', 'Preço do litro', 3, 10, 0.01)}
  <div id="sim-res">${simResultado()}</div></section>
  <section class="cartao"><h2>Etanol ou gasolina?</h2><form data-form="flex" novalidate><div class="duplo">${inp('pe', 'Etanol (R$/litro)', '', NUM)}${inp('pg', 'Gasolina (R$/litro)', campo(db.cfg.preco), NUM)}${inp('ke', 'Km/l com etanol', campo(Math.round(db.cfg.kmL * 7) / 10), NUM)}${inp('kg', 'Km/l com gasolina', campo(db.cfg.kmL), NUM)}</div><p class="veredito" id="flex-res">Informe o preço do etanol para comparar.</p></form></section>`;
}
function simPadrao() {
  const H = hoje(), de = Calc.somaDias(H, -29), x = Calc.resultadoPeriodo(db, de, H, H), n = new Set(x.rotas.map(r => r.data)).size, c = x.custos, real = n >= 5;
  const rem = db.vendas.filter(v => v.data >= de && v.data <= H && v.canal !== 'presencial').length;
  const base = real ? { dias: n, kmDia: Math.round(x.km / n), comDia: Math.round(x.presencial / n), remotos: rem, comRem: Math.round(rem ? x.remoto / rem : x.presencial / n / 3), outros: (c.pedagio + c.alimentacao + c.hospedagem + c.estacionamento + c.outros) / n }
    : { dias: 20, kmDia: 120, comDia: 200, remotos: 0, comRem: 60, outros: db.cfg.alimentacaoDia };
  base.preco = Math.round(db.cfg.preco * 100) / 100;
  return { real, base, v: { ...base } };
}
const simLiquido = s => s.dias * (s.comDia - s.outros - s.kmDia * (s.preco / (db.cfg.kmL || 1) + Calc.custoPorKm(db.cfg).manutencao)) + s.remotos * s.comRem - db.cfg.custoFixoMes - Calc.dasDoAno(db.cfg.mei, anoHoje());
function simResultado() {
  const a = simLiquido(UI.sim.v), d = a - simLiquido(UI.sim.base);
  return `<p class="veredito ${d > 1 ? 'bom' : d < -1 ? 'ruim' : ''}">Sobra no mês: <b>${R0(a)}</b>${Math.abs(d) > 1 ? `, ${R0(Math.abs(d))} a ${d > 0 ? 'mais' : 'menos'} que hoje` : ''}.</p>`;
}

/* ---------- Ofertas e produtos ---------- */
const produtosMarcados = f => [...f.querySelectorAll('[name=prod]:checked')].map(i => db.produtos.find(p => p.id === i.value)).filter(Boolean);
function textoOferta(f) {
  const c = cliente(f.elements.clienteId.value), ps = produtosMarcados(f), pv = c && previsaoDe(c);
  const motivo = pv && ['passou', 'agora', 'sumiu'].includes(pv.estado) ? `O último pedido de vocês foi em ${diaTxt(pv.ultima, { day: 'numeric', month: 'long' })}, então já pode estar na hora de repor.` : 'Estou passando para ver a reposição do estoque.';
  return `Olá${c ? ', ' + c.nome : ''}! Tudo bem?\n\n${motivo}\n\n${ps.length ? `Separei estas condições para vocês:\n${ps.map(p => `• ${p.nome}: ${R(p.preco)}`).join('\n')}\n\n` : ''}Posso anotar o pedido por aqui mesmo. O que está precisando repor?`;
}
function formOferta(id) {
  abrir('Oferta no WhatsApp', `<form data-form="oferta" novalidate>${sel('clienteId', 'Cliente', opsClientes({ '': 'Escolher no WhatsApp' }), id || '')}
  ${db.produtos.length ? `<fieldset><legend class="rotulo">Produtos</legend>${db.produtos.map(p => marcar('prod', `${h(p.nome)} <small>${R(p.preco)}${p.tipo === 'medicamento' ? ' · medicamento' : ''}</small>`, false, p.id)).join('')}</fieldset>` : '<p class="leve">Cadastre produtos para incluí-los na mensagem.</p>'}
  <p class="veredito atencao" data-med hidden>Ofereça medicamentos só a estabelecimentos autorizados, como farmácias e drogarias. Confira com a sua representada antes de enviar.</p>
  <p class="veredito atencao" data-semfone hidden>Este cliente não tem telefone com DDD no cadastro. Você vai escolher o contato no WhatsApp.</p>
  <label>Mensagem<textarea name="texto" rows="9"></textarea></label><a class="bt forte cheio" data-zap target="_blank" rel="noopener">Abrir no WhatsApp</a></form>
  <div class="grupo"><button class="bt" data-acao="contatoOferta">Já enviei, registrar contato</button><button class="bt" data-acao="produtos">Meus produtos</button></div>`);
  atualizarOferta(true);
}
function atualizarOferta(refazer) {
  const f = $('form[data-form=oferta]', corpo);
  if (!f) return;
  if (refazer) f.elements.texto.value = textoOferta(f);
  const c = cliente(f.elements.clienteId.value);
  $('[data-med]', f).hidden = !(produtosMarcados(f).some(p => p.tipo === 'medicamento') && c?.tipo !== 'farmacia');
  $('[data-semfone]', f).hidden = !c || !!fone(c.telefone);
  $('[data-zap]', f).href = `https://wa.me/${fone(c?.telefone)}?text=${encodeURIComponent(f.elements.texto.value)}`;
}
const folhaProdutos = () => abrir('Meus produtos', `${db.produtos.length ? `<ul class="lista">${db.produtos.map(p => `<li><button class="item" data-acao="produto" data-id="${p.id}"><span><strong>${h(p.nome)}</strong><small>${p.tipo === 'medicamento' ? 'Medicamento' : 'Suplemento'} · comissão de ${N(p.pct, 2)}%, ${R(p.preco * p.pct / 100)} por unidade</small></span><b>${R(p.preco)}</b></button></li>`).join('')}</ul>` : '<p class="leve">Cadastre os produtos que mais vende. Eles entram nas ofertas do WhatsApp e mostram qual paga mais comissão.</p>'}<button class="bt forte" data-acao="produto">Cadastrar produto</button>`);

/* ---------- Ajustes ---------- */
function folhaAjustes() {
  const c = db.cfg, ck = Calc.custoPorKm(c);
  const manut = m => {
    const s = Calc.statusManutencao(m, c.odometro), sem = !m.ultimaKm || !c.odometro;
    return `<li><button class="item" data-acao="manut" data-id="${m.id}"><span><strong>${h(m.nome)}</strong><small>${R0(m.custo)} a cada ${km(m.intervaloKm)} · ${sem ? 'informe quando foi feita' : s.falta > 0 ? `faltam ${km(s.falta)}` : 'vencida'}</small></span><span class="leve">Editar</span></button>${sem ? '' : `<div class="progresso"><i class="${s.estado}" style="width:${s.pct * 100}%"></i></div>`}</li>`;
  };
  abrir('Ajustes', `<p class="veredito">Cada km custa <b>${R(ck.total)}</b>: ${R(ck.combustivel)} de combustível e ${R(ck.manutencao)} de desgaste.</p>
  ${form('ajustes', '', `${camposLocal(c.base, 'Local de saída')}<h3>Veículo</h3>${inp('veiculo', 'Modelo', c.veiculo)}<div class="duplo">${inp('kmL', 'Km por litro', campo(c.kmL), NUM)}${inp('preco', 'Preço do litro (R$)', campo(c.preco), NUM)}${inp('odometro', 'Km do painel', campo(c.odometro), NUM)}${inp('custoFixoMes', 'Fixos por mês (R$)', campo(c.custoFixoMes), NUM)}</div><p class="leve">Fixos: some seguro, IPVA, licenciamento e desvalorização do ano e divida por 12.</p>
  <h3>Vendas</h3><div class="duplo">${inp('comissaoPct', 'Comissão (%)', campo(c.comissaoPct), NUM)}${inp('metaMes', 'Meta do mês (R$)', campo(c.metaMes), NUM)}${inp('alimentacaoDia', 'Alimentação por dia (R$)', campo(c.alimentacaoDia), NUM)}${inp('maxVisitas', 'Máximo de visitas por dia', c.maxVisitas, NUM)}</div>${marcar('telaAcesa', 'Manter a tela acesa durante a rota', c.telaAcesa)}`, 'Salvar ajustes')}
  <h3>Comissões</h3><p class="leve">${regraTxt(c)}</p><button class="bt" data-acao="regra">Quando recebo a comissão</button>
  <h3>MEI</h3><p class="leve">${c.mei.ativo ? `Guia de ${R(Calc.dasDoAno(c.mei, anoHoje()))} por mês, descontada da sobra.` : 'Desconto desligado.'}</p><button class="bt" data-acao="mei">Guia e limite do MEI</button>
  <h3>Manutenção periódica</h3><ul class="lista">${c.manutencoes.map(manut).join('')}</ul><button class="bt" data-acao="manut">Adicionar manutenção</button>
  <h3>Pedágios</h3><p class="leve">Cadastre cada praça uma vez. O valor entra sozinho nas rotas que passam por ela.</p>${db.pracas.length ? `<ul class="lista">${db.pracas.map(p => `<li><button class="item" data-acao="praca" data-id="${p.id}"><span><strong>${h(p.nome)}</strong><small>${p.sentido === 'um' ? 'Cobra em um sentido' : 'Cobra na ida e na volta'}</small></span><b>${R(p.valor)}</b></button></li>`).join('')}</ul>` : ''}<button class="bt" data-acao="praca">Adicionar pedágio</button>
  <h3>Seus dados</h3><p class="leve">Ficam guardados neste aparelho. Para calcular rotas e buscar endereços, os locais são enviados aos serviços OpenStreetMap e OSRM. A busca de novos clientes envia só a região, sem a posição exata.${db.ultimoBackup && !db.exemplo ? ` Último backup: ${diaTxt(db.ultimoBackup)}.` : ''}</p><div class="grupo"><button class="bt" data-acao="backup">Fazer backup</button><button class="bt" data-acao="importar">Restaurar backup</button><button class="bt perigo" data-acao="apagarTudo">Apagar tudo</button></div>`);
  iniciarMapaLocal(corpo);
}
