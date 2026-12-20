/* Metas: quantas vendas, quanto vendido e quanto sobra, com o progresso de hoje, da semana e do mês */
const fMeta = (tipo, v) => tipo === 'n' ? `${N(v)} ${Math.round(v) === 1 ? 'venda' : 'vendas'}` : R0(v);
function barraMeta(m, uteis) {
  const porDia = m.tipo === 'n' ? Math.ceil(m.porDia) : m.porDia;
  return `<div class="meta"><div class="linha"><b>${m.nome}</b><span>${m.tipo === 'n' ? `${N(m.atual)} de ${N(m.alvo)}` : `${R0(m.atual)} de ${R0(m.alvo)}`}</span></div>
  <div class="progresso" role="img" aria-label="${Math.round(m.pct * 100)}% da meta"><i class="${m.pct >= 1 ? 'feita' : ''}" style="width:${m.pct * 100}%"></i></div>
  <small>${m.falta <= 0 ? '<b class="mais">Meta alcançada!</b>' : `Faltam ${fMeta(m.tipo, m.falta)}${uteis > 1 && m.chave !== 'dia' ? `: ${fMeta(m.tipo, porDia)} por dia útil` : ''}.`}</small></div>`;
}
const contagemVendas = c => `<div class="kpis tres">${kpi('Hoje', N(c.hoje))}${kpi('Na semana', N(c.semana))}${kpi('No mês', N(c.mes))}</div>`;
function cartaoMetas() {
  const H = hoje(), m = Calc.metasDoMes(db, H), barras = [m.dia, ...m.lista].filter(Boolean);
  if (!barras.length && !db.vendas.length) return '';
  return `<section class="cartao metas"><div class="linha"><h2>Vendas e metas</h2><button class="bt mini" data-acao="metas">${barras.length ? 'Ver metas' : 'Definir metas'}</button></div>
  ${contagemVendas(m.conta)}${barras.slice(0, 2).map(b => barraMeta(b, m.uteis)).join('')}</section>`;
}
function folhaMetas() {
  const H = hoje(), c = db.cfg, m = Calc.metasDoMes(db, H), barras = [m.dia, ...m.lista].filter(Boolean);
  const campoMeta = (k, rot, dica) => inp(k, rot, c[k] > 0 ? campo(c[k]) : '', { num: 1, ph: 'Sem meta', dica });
  abrir('Vendas e metas', `<h3>Quantas vendas você fez</h3>${contagemVendas(m.conta)}
  <p class="leve">Vendido hoje: <b>${R0(m.conta.vendidoHoje)}</b> · no mês: <b>${R0(m.conta.vendidoMes)}</b>${m.conta.mes ? ` · venda média: <b>${R0(m.conta.vendidoMes / m.conta.mes)}</b>` : ''}</p>
  ${barras.length ? `<h3>Como estão as metas</h3>${barras.map(b => barraMeta(b, m.uteis)).join('')}<p class="leve">${pl(m.uteis, 'dia útil restante', 'dias úteis restantes')} no mês${Calc.data(H).getDay() % 6 ? ', contando hoje' : ''}.</p>` : ''}
  <h3>Suas metas</h3>${form('metas', '', `<p class="leve">Preencha só as que quiser acompanhar. Deixe em branco para não usar.</p>
  <div class="duplo">${campoMeta('metaVendasDia', 'Vendas por dia')}${campoMeta('metaVendas', 'Vendas no mês')}</div>
  <div class="duplo">${campoMeta('metaVendido', 'Total vendido no mês (R$)')}${campoMeta('metaMes', 'Sobra no mês (R$)', 'O que fica depois de todos os gastos.')}</div>
  ${c.comissaoPct > 0 ? `<p class="veredito" data-dica-meta>Com comissão de ${N(c.comissaoPct, 1)}%, cada ${R0(1000)} vendidos rendem ${R0(10 * c.comissaoPct)} de comissão.</p>` : ''}`, 'Salvar metas')}`);
}
function avisoVenda(v) {
  const H = hoje();
  if (v.data !== H) return 'Venda salva.';
  const m = Calc.metasDoMes(db, H), n = m.conta.hoje;
  if (!m.dia) return `Venda salva. ${n === 1 ? 'Primeira venda' : `${n}ª venda`} de hoje.`;
  return n === m.dia.alvo ? `Meta do dia batida: ${pl(n, 'venda', 'vendas')} hoje!` : n > m.dia.alvo ? `Venda salva: ${n} hoje, acima da meta de ${m.dia.alvo}.` : `Venda salva: ${n} de ${m.dia.alvo} hoje.`;
}
const acoesMetas = { metas: folhaMetas };
const enviosMetas = {
  metas: (f, d) => {
    const v = k => Math.max(0, num(d[k]) || 0);
    Object.assign(db.cfg, { metaVendasDia: Math.round(v('metaVendasDia')), metaVendas: Math.round(v('metaVendas')), metaVendido: v('metaVendido'), metaMes: v('metaMes') });
    gravar('Metas salvas.');
  }
};
