/* Previsão de reposição: quem deve comprar, quando e quanto. O cálculo está em Calc.previsaoCompra. */
const GRUPOS_REPOR = {
  passou: ['Passou da hora', 'Já deveriam ter pedido de novo.'],
  agora: ['Nos próximos 3 dias', ''],
  semana: ['Ainda nesta semana', ''],
  sumiu: ['Pararam de comprar', 'Estão há mais que o dobro do tempo normal sem pedir. Vale perguntar o que houve.'],
  futuro: ['Mais adiante', '']
};
const rotaMarcada = id => db.rotas.filter(r => r.status !== 'concluida' && r.data >= hoje() && r.paradas.some(p => p.clienteId === id && !p.feito)).sort((a, b) => a.data.localeCompare(b.data))[0];

function previsaoDe(c) {
  return Calc.previsaoCompra(db.vendas.filter(v => v.clienteId === c.id), c.frequencia, hoje(), c.adiadoEm, c.adiadoAte);
}
function listaReposicao() {
  return db.clientes.map(c => ({ c, p: previsaoDe(c) })).filter(x => x.p && x.p.estado !== 'adiado').sort((a, b) => b.p.comissao - a.p.comissao);
}
const quandoTxt = p => (p.dias < 0 ? `esperada há ${pl(-p.dias, 'dia', 'dias')}` : p.dias === 0 ? 'esperada para hoje' : p.dias === 1 ? 'esperada para amanhã' : `esperada para ${diaTxt(p.prox)}`);
const ritmoTxt = p => (p.aprendido ? `Compra a cada ${pl(p.intervalo, 'dia', 'dias')}${p.margem > 1 ? `, podendo variar ${p.margem}` : ''}` : `Ainda com ${pl(p.n, 'compra', 'compras')}: usa o prazo de ${p.intervalo} dias do cadastro`);

function cartaoReposicao() {
  const l = listaReposicao().filter(x => x.p.estado === 'passou' || x.p.estado === 'agora');
  if (!l.length) return '';
  return `<section class="cartao"><div><h2>Hora de repor</h2><p class="leve">${pl(l.length, 'cliente deve', 'clientes devem')} comprar agora. Se todos pedirem como de costume, são cerca de ${R0(Calc.soma(l, x => x.p.comissao))} de comissão.</p></div>
  <ul class="lista">${l.slice(0, 3).map(({ c, p }) => `<li class="linha"><span><strong>${h(c.nome)}</strong><br><small>Compra ${quandoTxt(p)}</small></span><button class="bt mini" data-acao="oferta" data-id="${h(c.id)}">Oferecer</button></li>`).join('')}</ul>
  <button class="bt" data-acao="reposicao">Ver todos</button></section>`;
}

function folhaReposicao() {
  const l = listaReposicao(), adiados = db.clientes.filter(c => previsaoDe(c)?.estado === 'adiado'), H = hoje();
  const item = ({ c, p }) => {
    const r = rotaMarcada(c.id), tel = fone(c.telefone), ct = c.ultimoContato && c.ultimoContato > p.ultima && Calc.difDias(c.ultimoContato, H) <= 7;
    return `<li><button class="item" data-acao="verCliente" data-id="${h(c.id)}"><span><strong>${h(c.nome)}</strong><small>Compra ${quandoTxt(p)}. ${ritmoTxt(p)}.</small></span><span><b>${R0(p.comissao)}</b><br><small>comissão</small></span></button>
    ${r ? `<p class="leve">Já está na rota de ${diaTxt(r.data)}.</p>` : ''}${ct ? `<p class="leve">Último contato: ${diaTxt(c.ultimoContato)}.</p>` : ''}
    <div class="grupo" style="margin-top:8px"><button class="bt mini" data-acao="oferta" data-id="${h(c.id)}">WhatsApp</button>${tel ? `<a class="bt mini" href="tel:+${tel}">Ligar</a>` : ''}<button class="bt mini" data-acao="venda" data-cliente="${h(c.id)}">Vendi</button><button class="bt mini" data-acao="adiarRepor" data-id="${h(c.id)}">Adiar 7 dias</button></div></li>`;
  };
  const grupos = Object.entries(GRUPOS_REPOR).map(([k, [t, d]]) => {
    const g = l.filter(x => x.p.estado === k);
    if (!g.length) return '';
    const corpoG = `${d ? `<p class="leve">${d}</p>` : ''}<ul class="lista">${g.map(item).join('')}</ul>`;
    return k === 'futuro' ? `<details><summary>${t} (${g.length})</summary>${corpoG}</details>` : `<section class="bloco"><div class="linha"><h3>${t}</h3><b class="num">${R0(Calc.soma(g, x => x.p.comissao))}</b></div>${corpoG}</section>`;
  }).join('');
  const sem = db.clientes.filter(c => !db.vendas.some(v => v.clienteId === c.id)).length;
  abrir('Previsão de reposição', `<p class="leve">Baseada no intervalo entre as compras de cada cliente. Fica mais certeira a partir da terceira compra.</p>
  ${grupos || '<p>Registre vendas com o nome do cliente para ver aqui quem deve comprar de novo.</p>'}
  ${sem && grupos ? `<p class="leve">${pl(sem, 'cliente ainda não tem', 'clientes ainda não têm')} venda registrada e não ${sem === 1 ? 'entra' : 'entram'} na previsão.</p>` : ''}
  ${adiados.length ? `<details><summary>Adiados (${adiados.length})</summary><ul class="lista">${adiados.map(c => `<li class="linha"><span><strong>${h(c.nome)}</strong><br><small>Volta em ${diaTxt(c.adiadoAte)}</small></span><button class="bt mini" data-acao="voltarRepor" data-id="${h(c.id)}">Voltar agora</button></li>`).join('')}</ul></details>` : ''}`);
}

function linhaReposicao(c) { // ficha do cliente
  const p = previsaoDe(c);
  return p ? `<p class="veredito ${p.estado === 'passou' || p.estado === 'sumiu' ? 'atencao' : ''}"><b>Próxima compra ${p.estado === 'adiado' ? 'adiada' : quandoTxt(p)}.</b> ${ritmoTxt(p)}. Pedido típico de ${R0(p.valor)}.</p>` : '';
}
/* Clientes com ritmo já aprendido que devem comprar até a data */
const deveComprarAte = (c, data) => { const p = previsaoDe(c); return !!p?.aprendido && p.estado !== 'adiado' && p.prox <= data; };

function avisoReporRota(r) { // clientes com visita que devem comprar até o dia da rota e ainda não estão em nenhuma
  const l = db.clientes.filter(c => c.atendimento !== 'remoto' && !rotaMarcada(c.id) && deveComprarAte(c, r.data));
  return l.length && r.data >= hoje() ? `<p class="veredito">Devem comprar até este dia e estão fora das rotas: ${l.slice(0, 3).map(c => h(c.nome)).join(', ')}${l.length > 3 ? ` e mais ${l.length - 3}` : ''}.</p>` : '';
}

const acoesReposicao = {
  reposicao: () => folhaReposicao(),
  adiarRepor: d => { const c = cliente(d.id); c.adiadoEm = hoje(); c.adiadoAte = Calc.somaDias(hoje(), 7); salvar(); render(); folhaReposicao(); aviso(`${c.nome}: volta à lista em 7 dias.`); },
  voltarRepor: d => { const c = cliente(d.id); c.adiadoEm = c.adiadoAte = null; salvar(); render(); folhaReposicao(); }
};
