/* O que cada botão e formulário faz */
const novaRota = (data, nome, ids = []) => ({ id: novoId(), data, nome, status: 'planejada', voltar: true, paradas: ids.map(clienteId => ({ clienteId })), km: 0, min: 0, geom: [], pracas: [], pedagio: null, alimentacao: null, outros: 0 });
const lerLocal = d => (d.lat !== '' && d.lng !== '' ? { lat: +d.lat, lng: +d.lng } : { lat: null, lng: null });
const irPara = (aba, dia) => { UI.aba = aba; if (dia) { UI.dia = dia; UI.semana = Calc.segunda(dia); } };

async function recalcular(r, otimizar) {
  UI.calculando.add(r.id); render();
  try { await calcularRota(r, otimizar); } finally { UI.calculando.delete(r.id); salvar(); render(); }
}
async function refazerPlanejadas(qual) {
  for (const r of db.rotas.filter(r => r.status === 'planejada' && r.data >= hoje() && r.paradas.length && qual(r))) await recalcular(r);
}
function inicioTela() { render(true); if (!db.configurado && !portao()) iniciarMapaLocal($('#tela')); }
function recomecar() { desligarGPS(); db = bancoVazio(); salvar(); fechar(); UI.aba = 'hoje'; UI.sim = null; inicioTela(); }

async function baixar(nome, texto, tipo) {
  const arq = new File([texto], nome, { type: tipo });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [arq] })) {
    try { await navigator.share({ files: [arq], title: nome }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(arq); a.download = nome; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  return true;
}

/* ---------- Botões (data-acao) ---------- */
const acoes = {
  ...acoesReposicao,
  ...acoesMei,
  ...acoesInicio,
  ...acoesMetas,
  ...acoesMeses,
  atualizarApp: () => { if (salvar()) recarregar(); },
  ...acoesEmpresas,
  ...acoesBancos,
  fechar, ajustes: folhaAjustes, produtos: folhaProdutos,
  aba: d => { fechar(); irPara(d.id); UI.sim = null; render(true); },
  apagarTudo: () => { if (emTeste()) return acoes.recriarTeste(); if (confirm('Apagar todos os clientes, rotas, vendas e gastos dos dados reais? Não dá para desfazer. Faça uma cópia de segurança antes.')) recomecar(); },
  verDia: d => { irPara('rotas', d.id); render(true); },
  dia: d => { UI.dia = d.id; render(); },
  semana: d => { UI.semana = Calc.somaDias(UI.semana, +d.id); UI.dia = UI.semana === Calc.segunda(hoje()) ? hoje() : UI.semana; render(); },
  mes: d => { const x = Calc.data(UI.mes + '-01'); x.setMonth(x.getMonth() + +d.id); UI.mes = Calc.iso(x).slice(0, 7); render(); },
  verAtrasados: () => { irPara('clientes'); UI.filtro = 'atrasados'; UI.busca = ''; render(true); },

  /* Rotas */
  novaRota: () => {
    const r = novaRota(UI.dia, 'Rota de ' + diaTxt(UI.dia, { weekday: 'long' }));
    db.rotas.push(r); salvar(); render();
    if (db.clientes.length) acoes.addParadas({ id: r.id }); else aviso('Cadastre seus clientes para montar a rota.');
  },
  addParadas: d => {
    const r = rota(d.id), ja = new Set(r.paradas.map(p => p.clienteId));
    const l = db.clientes.filter(c => !ja.has(c.id) && c.atendimento !== 'remoto').map(c => ({ c, a: Calc.atraso(db, c, r.data), rep: deveComprarAte(c, r.data) })).sort((x, y) => y.rep - x.rep || y.a - x.a || (x.c.cidade || '').localeCompare(y.c.cidade || ''));
    const item = ({ c, a, rep }) => marcar('c', `${h(c.nome)}${rep ? ' <span class="etq atencao">Deve repor</span>' : ''}<br><small>${h(c.cidade || TIPOS[c.tipo])}${a === 999 ? ' · sem visita' : a > 0 ? ` · ${pl(a, 'dia', 'dias')} de atraso` : ''}${c.lat == null ? ' · sem local no mapa' : ''}</small>`, false, c.id);
    abrir('Adicionar clientes', l.length ? form('addParadas', r.id, `<p class="leve">Primeiro quem deve repor até este dia, depois quem está há mais tempo sem visita.</p><div>${l.map(item).join('')}</div>`, 'Adicionar à rota') : `<p class="leve">${db.clientes.length ? 'Todos os clientes com visita já estão nesta rota.' : 'Cadastre um cliente primeiro.'}</p><button class="bt forte" data-acao="cliente">Cadastrar cliente</button>`);
  },
  otimizar: d => recalcular(rota(d.id), true),
  recalcular: d => recalcular(rota(d.id)),
  mover: d => { const r = rota(d.id), i = +d.i, j = i + +d.d; [r.paradas[i], r.paradas[j]] = [r.paradas[j], r.paradas[i]]; recalcular(r); },
  tirar: d => { const r = rota(d.id); r.paradas.splice(+d.i, 1); recalcular(r); },
  editarRota: d => {
    const r = rota(d.id), auto = Calc.soma(r.pracas || [], x => x.total);
    abrir('Editar rota', form('rota', r.id, `${inp('nome', 'Nome', r.nome)}${inp('data', 'Dia', r.data, { tipo: 'date' })}${marcar('voltar', 'Voltar ao local de saída no fim', r.voltar)}
    <div class="duplo">${inp('pedagio', 'Pedágio (R$)', r.pedagio == null ? '' : campo(r.pedagio) || '0', { num: 1, ph: `automático: ${N(auto, 2)}` })}${inp('alimentacao', 'Alimentação (R$)', r.alimentacao == null ? '' : campo(r.alimentacao) || '0', { num: 1, ph: `padrão: ${N(db.cfg.alimentacaoDia, 2)}` })}</div>${inp('outros', 'Outros gastos previstos (R$)', campo(r.outros), { num: 1, dica: 'Hospedagem, estacionamento…' })}`)
    + `${r.pracas?.length ? `<p class="leve">Pedágios no caminho: ${r.pracas.map(x => `${h(x.nome)} (${x.passagens}×)`).join(', ')}.</p>` : ''}<div class="grupo"><button class="bt" data-acao="repetir" data-id="${r.id}">Repetir em outro dia</button><button class="bt perigo" data-acao="apagarRota" data-id="${r.id}">Excluir rota</button></div>`);
  },
  repetir: d => { const r = rota(d.id); abrir('Repetir rota', form('repetir', r.id, inp('data', 'Novo dia', Calc.somaDias(r.data > hoje() ? r.data : hoje(), 7), { tipo: 'date' }), 'Criar cópia')); },
  apagarRota: d => {
    const r = rota(d.id);
    if (!confirm(`Excluir a rota ${r.nome}? As vendas e os gastos lançados nela continuam no mês, mas os km rodados saem da conta.`)) return;
    if (r.status === 'andamento') desligarGPS();
    db.rotas = db.rotas.filter(x => x !== r);
    [...db.vendas, ...db.gastos].forEach(x => { if (x.rotaId === r.id) x.rotaId = null; });
    gravar('Rota excluída.');
  },
  sugerir: async (d, bt) => {
    if (!db.cfg.base) return aviso('Marque primeiro o local de saída em Ajustes.');
    const dias = Array.from({ length: 5 }, (_, i) => Calc.somaDias(UI.semana, i)).filter(x => x >= hoje() && !db.rotas.some(r => r.data === x));
    if (!dias.length) return aviso('Não há dia útil livre nesta semana.');
    const fim = dias[dias.length - 1], max = Math.max(1, db.cfg.maxVisitas), ocupados = new Set(db.rotas.filter(r => r.status === 'planejada').flatMap(r => r.paradas.map(p => p.clienteId)));
    const cs = db.clientes.filter(c => c.atendimento !== 'remoto' && c.lat != null && !ocupados.has(c.id)).map(c => ({ c, a: Calc.atraso(db, c, fim), rep: deveComprarAte(c, fim) })).filter(x => x.a >= 0 || x.rep).sort((x, y) => y.rep - x.rep || y.a - x.a).slice(0, dias.length * max).map(x => x.c);
    if (!cs.length) return aviso('Nenhum cliente com local no mapa precisa de visita nesta semana.');
    bt.disabled = true;
    const novas = Calc.dividirSemana(cs, db.cfg.base, dias.length, max).map((g, i) => {
      const cid = [...new Set(g.map(c => c.cidade).filter(Boolean))];
      return novaRota(dias[i], cid.length ? cid[0] + (cid.length > 1 ? ' e região' : '') : 'Rota sugerida', g.map(c => c.id));
    });
    db.rotas.push(...novas); UI.dia = novas[0].data;
    for (const r of novas) await recalcular(r, true);
    aviso(`${pl(novas.length, 'rota criada', 'rotas criadas')} com ${pl(cs.length, 'cliente', 'clientes')}. Confira cada dia.`);
  },

  /* Dia na estrada */
  iniciar: d => {
    if (rotaAtiva()) return aviso('Já existe um dia em andamento.');
    let r = d.id && rota(d.id);
    if (!r) db.rotas.push(r = novaRota(hoje(), 'Dia livre'));
    Object.assign(r, { status: 'andamento', inicio: Date.now(), kmReal: 0, kmFalha: 0, trilha: [], ultimoPonto: null, odoInicio: db.cfg.odometro });
    salvar(); ligarGPS(); irPara('hoje'); render(true);
  },
  encerrar: d => formEncerrar(rota(d.id)),
  verRota: d => verRota(rota(d.id)),
  visita: d => { if (db.clientes.length) formVisita(cliente(d.id)); else { formCliente(); aviso('Cadastre o cliente primeiro.'); } },

  /* Lançamentos */
  venda: d => formVenda(d.id ? db.vendas.find(v => v.id === d.id) : { clienteId: d.cliente }),
  gasto: d => formGasto(db.gastos.find(g => g.id === d.id)),
  abastecer: d => formAbastecer(db.gastos.find(g => g.id === d.id)),
  apagar: d => { if (confirm('Excluir este item?')) { db[d.lista] = db[d.lista].filter(x => x.id !== d.id); gravar('Excluído.'); } },

  /* Comissões */
  receber: folhaReceber,
  regra: formRegra,
  parcela: d => formParcela(db.vendas.find(v => v.id === d.id), +d.i),

  /* Clientes e ofertas */
  cliente: d => formCliente(cliente(d.id)),
  verCliente: d => verCliente(cliente(d.id)),
  apagarCliente: d => {
    if (!confirm('Excluir este cliente? As vendas dele continuam no histórico.')) return;
    const tinha = new Set(db.rotas.filter(r => r.status === 'planejada' && r.paradas.some(p => p.clienteId === d.id)));
    db.clientes = db.clientes.filter(c => c.id !== d.id);
    tinha.forEach(r => { r.paradas = r.paradas.filter(p => p.clienteId !== d.id); });
    gravar('Cliente excluído.'); refazerPlanejadas(r => tinha.has(r));
  },
  contato: d => { cliente(d.id).ultimoContato = hoje(); gravar('Contato registrado.'); },
  contatoOferta: () => {
    const c = cliente($('form[data-form=oferta]', corpo).elements.clienteId.value);
    if (!c) return aviso('Escolha o cliente na lista.');
    c.ultimoContato = hoje(); gravar('Contato registrado.');
  },
  virarRemoto: d => { const c = cliente(d.id); c.atendimento = 'remoto'; gravar(`${c.nome} agora é atendido à distância.`); },
  oferta: d => formOferta(d.id),
  produto: d => {
    const p = db.produtos.find(x => x.id === d.id) || {};
    abrir(p.id ? 'Editar produto' : 'Novo produto', form('produto', p.id, `${inp('nome', 'Nome', p.nome)}${opcoes('tipo', 'Tipo', { suplemento: 'Suplemento', medicamento: 'Medicamento' }, p.tipo || 'suplemento')}<div class="duplo">${inp('preco', 'Preço (R$)', campo(p.preco), NUM)}${inp('pct', 'Comissão (%)', campo(p.pct ?? db.cfg.comissaoPct), NUM)}</div>`) + btApagar('produtos', p.id, 'Excluir produto'));
  },

  /* Veículo */
  usarConsumo: d => { db.cfg.kmL = Math.round(+d.id * 10) / 10; UI.sim = null; gravar('Consumo atualizado.'); },
  manut: d => {
    const m = db.cfg.manutencoes.find(x => x.id === d.id) || {};
    abrir(m.id ? m.nome : 'Nova manutenção', form('manut', m.id, `${inp('nome', 'Nome', m.nome)}<div class="duplo">${inp('custo', 'Custo (R$)', campo(m.custo), NUM)}${inp('intervaloKm', 'A cada (km)', campo(m.intervaloKm), NUM)}</div>${inp('ultimaKm', 'Km do painel na última vez', campo(m.ultimaKm), NUM)}`)
    + (m.id ? `<div class="grupo"><button class="bt" data-acao="manutFeita" data-id="${m.id}">Fiz agora</button><button class="bt perigo" data-acao="manutApagar" data-id="${m.id}">Excluir</button></div>` : ''));
  },
  manutFeita: d => { const m = db.cfg.manutencoes.find(x => x.id === d.id); abrir(m.nome, form('manutFeita', m.id, `${inp('odometro', 'Km do painel', campo(Math.round(db.cfg.odometro)), NUM)}${inp('valor', 'Quanto pagou (R$)', campo(m.custo), NUM)}`, 'Registrar serviço')); },
  manutApagar: d => { if (confirm('Excluir esta manutenção da lista?')) { db.cfg.manutencoes = db.cfg.manutencoes.filter(m => m.id !== d.id); salvar(); render(); folhaOficina(); } },
  praca: d => {
    const p = db.pracas.find(x => x.id === d.id) || {};
    abrir(p.id ? 'Editar pedágio' : 'Novo pedágio', form('praca', p.id, `<div class="duplo">${inp('nome', 'Nome', p.nome)}${inp('valor', 'Tarifa (R$)', campo(p.valor), NUM)}</div>${opcoes('sentido', 'Cobrança', { ambos: 'Ida e volta', um: 'Só um sentido' }, p.sentido || 'ambos')}${camposLocal(p.id ? { ...p, nome: '' } : null, 'Onde fica')}`) + btApagar('pracas', p.id, 'Excluir pedágio'));
    iniciarMapaLocal(corpo);
  },

  /* Dados */
  backup: async () => {
    if (!await baixar(`rotalucro-${emTeste() ? 'teste' : 'backup'}-${hoje()}.json`, JSON.stringify(db), 'application/json')) return;
    db.ultimoBackup = hoje(); salvar(); if (!folha.open) render();
    aviso('Backup criado. Guarde o arquivo fora do celular.');
  },
  importar: () => {
    const i = document.createElement('input');
    i.type = 'file'; i.accept = '.json,application/json';
    i.onchange = async () => {
      try {
        const d = JSON.parse(await i.files[0].text());
        if (!d?.cfg || !Array.isArray(d.clientes) || !Array.isArray(d.rotas)) throw new Error('formato');
        if (d.exemplo && !emTeste()) return aviso('Esta cópia é do banco de teste. Não dá para colocar nos dados reais.');
        if (db.configurado && !confirm(emTeste() ? 'Substituir os dados de teste pelos desta cópia? Os dados reais não mudam.' : 'Substituir os dados reais pelos desta cópia?')) return;
        desligarGPS(); db = completar(d); db.exemplo = emTeste(); UI.sim = null; gravar('Backup restaurado.');
        if (rotaAtiva()) ligarGPS();
      } catch (e) { aviso('Este arquivo não é um backup do RotaLucro.'); }
    };
    i.click();
  },
  csv: () => baixar(`rotalucro-${UI.mes}.csv`, '﻿' + planilha(UI.mes), 'text/csv'),

  /* Campo de local */
  buscarLocal: async (d, bt) => {
    const f = bt.closest('form'), q = f.elements.endereco.value.trim(), el = $('[data-resultados]', f);
    if (q.length < 4) return aviso('Digite rua e cidade.');
    bt.disabled = true; el.innerHTML = '<p class="leve">Buscando…</p>';
    try {
      const l = el.achados = await buscarEndereco(q + (f.elements.cidade?.value ? ', ' + f.elements.cidade.value : ''));
      el.innerHTML = l.length ? `<ul class="lista">${l.map((x, i) => `<li><button type="button" class="item" data-acao="escolherLocal" data-i="${i}"><span>${h(x.nome)}</span></button></li>`).join('')}</ul>` : '<p class="leve">Não encontrei. Tente só rua e cidade, ou toque no mapa.</p>';
    } catch (e) { el.innerHTML = '<p class="leve">Sem conexão com a busca de endereços. Use o GPS ou tente depois.</p>'; } finally { bt.disabled = false; }
  },
  escolherLocal: (d, bt) => {
    const f = bt.closest('form'), el = $('[data-resultados]', f), x = el.achados[+d.i], cid = f.elements.cidade;
    $('[data-mapa-local]', f).marcarPonto({ lat: x.lat, lng: x.lng });
    if (cid && !cid.value) cid.value = x.cidade;
    el.innerHTML = '';
  },
  usarGPS: async (d, bt) => {
    const f = bt.closest('form'), { endereco, cidade } = f.elements, sit = $('[data-situacao]', f);
    bt.disabled = true; sit.textContent = 'Procurando sua posição…';
    try {
      const p = await posicaoAtual();
      $('[data-mapa-local]', f).marcarPonto({ lat: p.lat, lng: p.lng }, `Posição marcada, com precisão de ${N(p.acc)} m.`);
      if (!endereco.value) try { const x = await enderecoDoPonto(p); endereco.value = x.nome; if (cidade && !cidade.value) cidade.value = x.cidade; } catch (e) { /* sem internet: o ponto já basta */ }
    } catch (e) { sit.textContent = e.message; } finally { bt.disabled = false; }
  }
};

function planilha(mes) {
  const txt = v => { v = String(v ?? ''); if (/^[=+\-@\t]/.test(v)) v = "'" + v; return `"${v.replace(/"/g, '""')}"`; }, n2 = v => (v || 0).toFixed(2).replace('.', ',');
  const no = x => x.data.startsWith(mes), l = [['Data', 'Tipo', 'Descrição', 'Rota', 'Canal', 'Km', 'Valor vendido', 'Comissão', 'Custo', 'Pago à parte (posto, oficina, guia)', 'Comissão recebida'].map(txt).join(';')];
  const ad = (d, t, desc, r, c, ...v) => l.push([d.split('-').reverse().join('/'), txt(t), txt(desc), txt(r), txt(c), ...[...v, 0].slice(0, 6).map(n2)].join(';'));
  db.vendas.filter(no).forEach(v => ad(v.data, 'Venda', [v.clienteId && nomeCliente(v.clienteId), v.empresaId && nomeEmpresa(v.empresaId)].filter(Boolean).join(' · '), rota(v.rotaId)?.nome, CANAIS[v.canal], 0, v.valor, v.comissao, 0, 0));
  db.gastos.filter(no).forEach(g => { const cx = Calc.CAIXA.includes(g.cat); ad(g.data, g.cat === 'abastecimento' ? 'Abastecimento' : CATS[g.cat], g.obs, rota(g.rotaId)?.nome, '', 0, 0, 0, cx ? 0 : g.valor, cx ? g.valor : 0); });
  db.rotas.filter(r => no(r) && r.status !== 'planejada').forEach(r => { const x = Calc.resultadoRota(db, r); ad(r.data, 'Combustível e desgaste', 'Calculado pelos km', r.nome, '', x.km, 0, 0, x.combustivel + x.manutencao, 0); });
  Calc.listaParcelas(db, hoje()).filter(x => x.sit === 'recebida' && x.p.pago.startsWith(mes)).forEach(x => ad(x.p.pago, 'Comissão recebida', `${x.v.clienteId ? nomeCliente(x.v.clienteId) : 'Sem cliente'}, venda de ${x.v.data.split('-').reverse().join('/')}`, '', CANAIS[x.v.canal], 0, 0, 0, 0, 0, x.p.valor));
  const { fixos, impostos } = Calc.resultadoPeriodo(db, mes + '-01', `${mes}-${Calc.diasNoMes(mes + '-01')}`, hoje()).custos;
  if (impostos) ad(mes + '-01', 'Guia do MEI', 'Proporcional aos dias', '', '', 0, 0, 0, impostos, 0);
  if (fixos) ad(mes + '-01', 'Fixos do veículo', 'Proporcional aos dias', '', '', 0, 0, 0, fixos, 0);
  return l.join('\r\n');
}

/* ---------- Formulários (data-form) ---------- */
function exigir(f, nome, msg) {
  const e = f.elements[nome];
  if (nome === 'nome' ? e.value.trim() : num(e.value) > 0) return true;
  aviso(msg); e.focus(); return false;
}
function upsert(lista, id, dados) {
  const x = lista.find(y => y.id === id);
  if (x) return Object.assign(x, dados);
  const n = { id: novoId(), ...dados };
  lista.push(n); return n;
}
/* Cria ou refaz as parcelas da comissão. Se valor, % e prazo não mudaram, mantém baixas e correções. */
function aplicarComissao(v, antes) {
  const novas = Calc.montarParcelas(v, Calc.regraDaVenda(db, v)), velhas = antes?.parcelas || [];
  const igual = antes && antes.valor === v.valor && antes.pct === v.pct && Calc.lerPrazo(antes.prazo).join() === Calc.lerPrazo(v.prazo).join();
  if (igual) v.parcelas = antes.data === v.data ? velhas : velhas.map((p, i) => (p.pago || p.perdida ? p : { ...p, prev: novas[i].prev }));
  else v.parcelas = novas.map((p, i) => (velhas.length === novas.length ? { ...p, pago: velhas[i].pago, perdida: velhas[i].perdida } : p));
  v.comissao = Calc.comissaoDe(v);
  return !igual && velhas.length !== novas.length && velhas.some(p => p.pago || p.perdida); // baixas que precisam ser refeitas
}
const acharParcela = chave => { const k = chave.lastIndexOf(':'), v = db.vendas.find(x => x.id === chave.slice(0, k)); return { v, p: v.parcelas[+chave.slice(k + 1)] }; };
const rotaDoDia = d => (db.rotas.find(r => r.data === d && r.status === 'andamento') || db.rotas.find(r => r.data === d && r.status === 'concluida'))?.id || null;

const envios = {
  ...enviosMetas, ...enviosMeses, ...enviosEmpresas, ...enviosMei,
  inicio: (f, d) => {
    if (!exigir(f, 'kmL', 'Informe quantos km o carro faz por litro.') || !exigir(f, 'preco', 'Informe o preço do litro.') || !exigir(f, 'comissaoPct', 'Informe a sua comissão.')) return;
    const p = lerLocal(d);
    Object.assign(db.cfg, { base: p.lat != null ? { nome: d.endereco, ...p } : null, kmL: num(d.kmL), preco: num(d.preco, true), comissaoPct: num(d.comissaoPct), metaMes: num(d.metaMes), odometro: num(d.odometro) });
    db.configurado = true; db.inicio = hoje(); salvar(); navigator.storage?.persist?.();
    irPara('hoje'); render(true); aviso('Pronto. Agora siga os primeiros passos.');
  },
  ajustes: (f, d) => {
    if (!exigir(f, 'kmL', 'Informe quantos km o carro faz por litro.') || !exigir(f, 'preco', 'Informe o preço do litro.')) return;
    const p = lerLocal(d), ant = db.cfg.base;
    Object.assign(db.cfg, { base: p.lat != null ? { nome: d.endereco, ...p } : null, veiculo: d.veiculo, kmL: num(d.kmL), preco: num(d.preco, true), odometro: num(d.odometro), custoFixoMes: num(d.custoFixoMes), comissaoPct: num(d.comissaoPct), alimentacaoDia: num(d.alimentacaoDia), maxVisitas: Math.max(1, Math.round(num(d.maxVisitas))), telaAcesa: !!d.telaAcesa });
    UI.sim = null; gravar('Ajustes salvos.');
    if (ant?.lat !== db.cfg.base?.lat || ant?.lng !== db.cfg.base?.lng) refazerPlanejadas(() => true);
  },
  cliente: (f, d, id) => {
    if (!exigir(f, 'nome', 'Informe o nome do cliente.')) return;
    const ant = { ...cliente(id) };
    const c = upsert(db.clientes, id, { nome: d.nome.trim(), tipo: d.tipo, endereco: d.endereco.trim(), cidade: d.cidade.trim(), telefone: d.telefone, pedidoMedio: num(d.pedidoMedio), frequencia: Math.max(1, Math.round(num(d.frequencia)) || 30), prazo: d.prazo.trim(), atendimento: d.atendimento, obs: d.obs, ...lerLocal(d) });
    gravar('Cliente salvo.');
    if (id && (ant.lat !== c.lat || ant.lng !== c.lng)) refazerPlanejadas(r => r.paradas.some(p => p.clienteId === c.id));
  },
  venda: (f, d, id) => {
    if (!exigir(f, 'valor', 'Informe o valor vendido.')) return;
    const data = d.data || hoje(), atual = db.vendas.find(v => v.id === id), antes = atual && { ...atual };
    if (d.empresaId) UI.ultimaEmpresa = d.empresaId;
    const v = upsert(db.vendas, id, { clienteId: d.clienteId || null, empresaId: d.empresaId ?? atual?.empresaId ?? null, valor: num(d.valor), pct: num(d.pct), prazo: d.prazo.trim(), canal: d.canal, data, rotaId: d.canal === 'presencial' ? rotaDoDia(data) : null });
    const refazer = aplicarComissao(v, antes);
    gravar(refazer ? 'Venda salva. O número de parcelas mudou: marque de novo as comissões já recebidas.' : id ? 'Venda salva.' : avisoVenda(v));
  },
  gasto: (f, d, id) => {
    if (!exigir(f, 'valor', 'Informe o valor.')) return;
    const data = d.data || hoje();
    upsert(db.gastos, id, { cat: d.cat, valor: num(d.valor), obs: d.obs, data, rotaId: rotaDoDia(data) });
    gravar('Gasto salvo.');
  },
  abastecer: (f, d, id) => {
    if (!exigir(f, 'valor', 'Informe o total pago.') || !exigir(f, 'litros', 'Informe os litros.')) return;
    const data = d.data || hoje(), g = upsert(db.gastos, id, { cat: 'abastecimento', valor: num(d.valor), litros: num(d.litros, true), odometro: num(d.odometro), cheio: !!d.cheio, data, rotaId: rotaDoDia(data) });
    if (!db.gastos.some(x => x.cat === 'abastecimento' && x.data > data)) db.cfg.preco = Math.round(g.valor / g.litros * 1000) / 1000;
    if (g.odometro > db.cfg.odometro) db.cfg.odometro = g.odometro;
    UI.sim = null; gravar(`Abastecimento salvo: ${R(g.valor / g.litros)} por litro.`);
  },
  visita: (f, d, id) => {
    const cid = id || d.clienteId, r = rotaAtiva();
    if (!cid) return aviso('Escolha o cliente.');
    if (d.pedido === 'sim' && !exigir(f, 'valor', 'Informe o valor vendido ou marque que não fez pedido.')) return;
    if (r) {
      let p = r.paradas.find(x => x.clienteId === cid);
      if (!p) r.paradas.push(p = { clienteId: cid });
      p.feito = Date.now();
    } else cliente(cid).ultimaVisita = hoje();
    if (d.pedido === 'sim') {
      aplicarComissao(upsert(db.vendas, null, { clienteId: cid, valor: num(d.valor), pct: num(d.pct), prazo: d.prazo.trim(), canal: 'presencial', data: r?.data || hoje(), rotaId: r?.id || null }));
    }
    gravar('Visita registrada.');
  },
  encerrar: (f, d, id) => {
    const r = rota(id), kmNovo = num(d.km), marcadas = new Set(new FormData(f).getAll('feitas').map(Number)), era = r.status;
    if (db.cfg.odometro > 0) {
      // se abasteceu no meio do dia, o painel já foi atualizado: não somar os mesmos km de novo
      if (era === 'andamento' && r.odoInicio > 0) db.cfg.odometro = Math.max(db.cfg.odometro, r.odoInicio + kmNovo);
      else db.cfg.odometro += kmNovo - (r.kmLancado || 0);
    }
    r.paradas.forEach((p, i) => { p.feito = marcadas.has(i) ? p.feito || 1 : null; });
    if (era === 'planejada') [...db.vendas, ...db.gastos].forEach(x => { // lançamentos soltos do dia passam a contar nesta rota
      if (x.data === r.data && !x.rotaId && (!x.canal || x.canal === 'presencial')) x.rotaId = r.id;
    });
    for (const cat of ['pedagio', 'alimentacao']) {
      const atuais = db.gastos.filter(g => g.rotaId === r.id && g.cat === cat), v = num(d[cat]);
      if (Math.abs(Calc.soma(atuais, g => g.valor) - v) < 0.005) continue;
      db.gastos = db.gastos.filter(g => !atuais.includes(g));
      if (v) db.gastos.push({ id: novoId(), cat, valor: v, data: r.data, rotaId: r.id, obs: '' });
    }
    if (era === 'andamento') { r.fim = Date.now(); desligarGPS(); }
    if (era !== 'concluida') r.custoKm = Calc.custoPorKm(db.cfg); // congela o preço do dia
    Object.assign(r, { kmReal: kmNovo, kmLancado: kmNovo, status: 'concluida', ultimoPonto: null });
    UI.sim = null; salvar(); render(); verRota(r);
  },
  receber: (f, d) => {
    const l = new FormData(f).getAll('p').map(acharParcela);
    if (!l.length) return aviso('Marque as comissões que você recebeu.');
    l.forEach(x => { x.p.pago = d.data || hoje(); });
    salvar(); render(); folhaReceber(); aviso(`${R(Calc.soma(l, x => x.p.valor))} marcados como recebidos.`);
  },
  parcela: (f, d, id) => {
    const { v, p } = acharParcela(id);
    if (d.sit !== 'perdida' && !exigir(f, 'valor', 'Informe o valor da comissão.')) return;
    Object.assign(p, { valor: Calc.centavos(num(d.valor)), prev: d.prev || p.prev, pago: d.sit === 'recebida' ? d.pago || hoje() : null, perdida: d.sit === 'perdida' });
    v.comissao = Calc.comissaoDe(v); UI.sim = null;
    salvar(); render(); folhaReceber(); aviso('Comissão atualizada.');
  },
  regra: (f, d) => {
    Object.assign(db.cfg, { quandoRecebe: d.quandoRecebe, diaComissao: Math.min(31, Math.max(0, Math.round(num(d.diaComissao)))), prazoPadrao: d.prazoPadrao.trim() });
    refazerDatas(() => true);
    salvar(); render(); folhaReceber(); aviso('Regra salva.');
  },
  addParadas: (f, d, id) => {
    const l = new FormData(f).getAll('c'), r = rota(id);
    if (!l.length) return aviso('Marque pelo menos um cliente.');
    r.paradas.push(...l.map(clienteId => ({ clienteId }))); fechar(); recalcular(r);
  },
  rota: (f, d, id) => {
    const r = rota(id), antes = r.voltar, opc = v => (v.trim() === '' ? null : num(v));
    Object.assign(r, { nome: d.nome.trim() || 'Rota', data: d.data || r.data, voltar: !!d.voltar, pedagio: opc(d.pedagio), alimentacao: opc(d.alimentacao), outros: num(d.outros) });
    irPara('rotas', r.data); gravar('Rota salva.'); if (antes !== r.voltar) recalcular(r);
  },
  repetir: (f, d, id) => {
    const o = rota(id), n = novaRota(d.data || hoje(), o.nome, o.paradas.map(p => p.clienteId).filter(cliente));
    n.voltar = o.voltar; n.alimentacao = o.alimentacao ?? null;
    db.rotas.push(n); irPara('rotas', n.data); fechar(); recalcular(n);
  },
  produto: (f, d, id) => {
    if (!exigir(f, 'nome', 'Informe o nome.') || !exigir(f, 'preco', 'Informe o preço.')) return;
    upsert(db.produtos, id, { nome: d.nome.trim(), tipo: d.tipo, preco: num(d.preco), pct: num(d.pct) }); salvar(); folhaProdutos();
  },
  manut: (f, d, id) => {
    if (!exigir(f, 'nome', 'Informe o nome.') || !exigir(f, 'intervaloKm', 'Informe de quantos em quantos km.')) return;
    upsert(db.cfg.manutencoes, id, { nome: d.nome.trim(), custo: num(d.custo), intervaloKm: num(d.intervaloKm), ultimaKm: num(d.ultimaKm) }); salvar(); render(); folhaOficina();
  },
  manutFeita: (f, d, id) => {
    if (!exigir(f, 'odometro', 'Informe o km do painel.')) return;
    const m = db.cfg.manutencoes.find(x => x.id === id), o = num(d.odometro), v = num(d.valor);
    m.ultimaKm = o;
    if (v) { m.custo = v; db.gastos.push({ id: novoId(), cat: 'manutencao', valor: v, data: hoje(), obs: m.nome, rotaId: null }); }
    if (o > db.cfg.odometro) db.cfg.odometro = o;
    gravar('Serviço registrado.');
  },
  praca: (f, d, id) => {
    if (!exigir(f, 'nome', 'Informe o nome.') || !exigir(f, 'valor', 'Informe a tarifa.')) return;
    const p = lerLocal(d);
    if (p.lat == null) return aviso('Marque no mapa onde fica o pedágio.');
    upsert(db.pracas, id, { nome: d.nome.trim(), valor: num(d.valor), sentido: d.sentido, ...p });
    gravar('Pedágio salvo.'); refazerPlanejadas(() => true);
  }
};

/* ---------- Eventos ---------- */
document.addEventListener('click', e => { const b = e.target.closest('[data-acao]'); if (b && !b.disabled) acoes[b.dataset.acao]?.(b.dataset, b); });
document.addEventListener('submit', e => {
  const f = e.target.closest('[data-form]');
  if (!f) return;
  e.preventDefault(); envios[f.dataset.form]?.(f, Object.fromEntries(new FormData(f)), f.dataset.id);
});
document.addEventListener('pointermove', lerGrafico);
document.addEventListener('pointerdown', lerGrafico);
document.addEventListener('input', e => {
  const t = e.target, f = t.closest('form'), k = t.dataset.sim;
  if (t.id === 'busca' || t.id === 'filtro') { UI[t.id] = t.value; $('#lista-clientes').innerHTML = listaClientes(); }
  if (k) { UI.sim.v[k] = +t.value; $('#sim-' + k).textContent = FMT_SIM[k](+t.value); $('#sim-res').innerHTML = simResultado(); }
  if (!f) return;
  if (t.name === 'prazo') f.dataset.prazoMexido = '1';
  if (t.name === 'clienteId' && f.elements.prazo && !f.dataset.id && !f.dataset.prazoMexido) f.elements.prazo.value = prazoDe(t.value);
  if (['valor', 'pct', 'prazo', 'clienteId', 'data'].includes(t.name)) previaComissao();
  if (f.dataset.form === 'receber') { const l = new FormData(f).getAll('p').map(acharParcela); $('#soma-receber').innerHTML = l.length ? `${pl(l.length, 'marcada', 'marcadas')}: <b>${R(Calc.soma(l, x => x.p.valor))}</b>` : 'Nada marcado ainda.'; }
  if (t.name === 'pedido') $('[data-se-pedido]', f).hidden = t.value !== 'sim';
  if (f.dataset.form === 'oferta') atualizarOferta(t.name !== 'texto');
  if (f.dataset.form === 'flex') {
    const v = n => num(f.elements[n].value, true), ce = v('pe') / v('ke'), cg = v('pg') / v('kg'), el = $('#flex-res');
    if (!['pe', 'pg', 'ke', 'kg'].every(n => v(n) > 0)) el.textContent = 'Preencha os quatro campos para comparar.';
    else el.innerHTML = Math.abs(ce - cg) < 0.001 ? 'Os dois custam o mesmo por km.' : `<b>${ce < cg ? 'Etanol' : 'Gasolina'} compensa.</b> Economia de ${R(Math.abs(ce - cg) * 100)} a cada 100 km.`;
  }
});

inicioTela();
if (rotaAtiva() && !portao()) ligarGPS();
{ // atalhos do ícone: index.html?atalho=venda
  const at = new URLSearchParams(location.search).get('atalho');
  if (at) history.replaceState(history.state, '', location.pathname);
  if (db.configurado && !portao() && ['venda', 'visita', 'gasto', 'abastecer'].includes(at)) acoes[at]({});
}
/* Versão nova: o celular baixa tudo sozinho e, quando está pronta, o aviso aparece no alto. Só troca quando a pessoa toca, para não perder o que está digitando. */
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.search.includes('sw=1'))) {
  const sw = navigator.serviceWorker;
  let tinha = !!sw.controller, ultima = Date.now(); // sem versão anterior é a primeira instalação: não há o que avisar
  sw.addEventListener('controllerchange', () => {
    if (!tinha) { tinha = true; return; }
    const n = $('#nova-versao');
    n.innerHTML = '<p><b>Nova versão disponível</b><br>Seus dados continuam salvos.</p><button class="bt forte" data-acao="atualizarApp">Atualizar</button>';
    n.hidden = false;
  });
  sw.register('sw.js').then(reg => document.addEventListener('visibilitychange', () => { // app que fica aberto por dias também procura versão nova
    if (document.visibilityState !== 'visible' || Date.now() - ultima < 36e5) return;
    ultima = Date.now(); reg.update().catch(() => {});
  })).catch(() => {});
}
