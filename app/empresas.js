/* Empresas que ele representa: comissão, regra de pagamento e meta de cada uma, e quanto vendeu em cada */
const empresa = id => db.empresas.find(e => e.id === id);
const nomeEmpresa = id => empresa(id)?.nome || 'Empresa excluída';
const opsEmpresas = () => ({ ...Object.fromEntries(db.empresas.map(e => [e.id, e.nome])), '': 'Sem empresa' });
/* Empresa sugerida numa venda nova: a da última venda para o cliente, senão a última usada, senão a primeira */
function empresaPadrao(clienteId) {
  const ult = clienteId && db.vendas.filter(v => v.clienteId === clienteId && empresa(v.empresaId)).sort((a, b) => b.data.localeCompare(a.data))[0];
  return ult?.empresaId || (empresa(UI.ultimaEmpresa) ? UI.ultimaEmpresa : db.empresas[0]?.id || '');
}
const pctDaEmpresa = id => empresa(id)?.pct > 0 ? empresa(id).pct : db.cfg.comissaoPct;
const campoEmpresa = (v = {}) => db.empresas.length ? sel('empresaId', 'Empresa', opsEmpresas(), v.id ? v.empresaId || '' : empresaPadrao(v.clienteId)) : '';

function linhaEmpresa(g, uteis) {
  const m = g.meta > 0 && { chave: 'emp', nome: 'Meta do mês', atual: g.vendido, alvo: g.meta, tipo: 'r', falta: Math.max(0, g.meta - g.vendido), pct: Math.min(1, g.vendido / g.meta), porDia: Math.max(0, g.meta - g.vendido) / Math.max(1, uteis) };
  return `<li><button class="item" ${g.id ? `data-acao="empresa" data-id="${g.id}"` : 'disabled'}><span><strong>${h(g.nome)}</strong><small>${pl(g.n, 'venda', 'vendas')} · ${R0(g.vendido)} vendidos · ${R(g.comissao)} de comissão</small></span>${g.id ? '<span class="leve">Abrir</span>' : ''}</button>${m ? barraMeta(m, uteis) : ''}</li>`;
}
function cartaoEmpresas(ini, fim, atual) {
  if (!db.empresas.length) return '';
  const l = Calc.porEmpresa(db, ini, fim), uteis = atual ? Calc.metasDoMes(db, hoje()).uteis : 0;
  return `<section class="cartao"><div class="linha"><h2>Por empresa</h2><button class="bt mini" data-acao="empresas">Empresas</button></div>
  <ul class="lista empresas">${l.map(g => linhaEmpresa(atual ? g : { ...g, meta: 0 }, uteis)).join('')}</ul></section>`;
}
function folhaEmpresas() {
  const H = hoje(), mes = H.slice(0, 7), l = Calc.porEmpresa(db, mes + '-01', `${mes}-${Calc.diasNoMes(H)}`), uteis = Calc.metasDoMes(db, H).uteis;
  const tot = { n: Calc.soma(l, g => g.n), vendido: Calc.soma(l, g => g.vendido), meta: Calc.soma(l, g => g.meta) };
  abrir('Empresas que represento', db.empresas.length ? `<p class="leve">${diaTxt(H, { month: 'long' })[0].toUpperCase() + diaTxt(H, { month: 'long' }).slice(1)}: ${pl(tot.n, 'venda', 'vendas')}, ${R0(tot.vendido)} vendidos${tot.meta ? ` de ${R0(tot.meta)} previstos nas metas` : ''}.</p>
    <ul class="lista empresas">${l.map(g => linhaEmpresa(g, uteis)).join('')}</ul><button class="bt forte" data-acao="empresa">Adicionar empresa</button>`
    : `<p>Cadastre cada empresa que você representa, com a sua comissão e quanto quer vender nela por mês.</p><p class="leve">Depois, em cada venda, é só escolher a empresa. O app mostra quanto você vendeu e ganhou em cada uma.</p><button class="bt forte" data-acao="empresa">Adicionar empresa</button>`);
}
function formEmpresa(e = {}) {
  const n = e.id ? db.vendas.filter(v => v.empresaId === e.id).length : 0;
  abrir(e.id ? 'Editar empresa' : 'Nova empresa', form('empresa', e.id, `${inp('nome', 'Nome da empresa', e.nome || '', { ph: 'ex.: NutriVida Suplementos' })}
  <div class="duplo">${inp('pct', 'Sua comissão (%)', e.pct > 0 ? campo(e.pct) : '', { num: 1, ph: `${N(db.cfg.comissaoPct, 1)} (geral)` })}${inp('meta', 'Quanto vender por mês (R$)', e.meta > 0 ? campo(e.meta) : '', { num: 1, ph: 'Sem meta' })}</div>
  ${opcoes('quandoRecebe', 'Esta empresa paga a comissão', { '': 'Como a regra geral', quitacao: 'Quando o cliente paga', venda: 'Pela venda feita' }, e.quandoRecebe || '')}
  ${inp('diaComissao', 'Dia do pagamento, no mês seguinte', e.diaComissao || '', { num: 1, ph: 'ex.: 10', dica: 'Só vale se escolher uma regra acima. Vazio = no próprio dia.' })}`, 'Salvar empresa')
  + (e.id ? `<button class="bt perigo" data-acao="apagarEmpresa" data-id="${e.id}">Excluir empresa</button>${n ? `<p class="leve">${pl(n, 'venda continua', 'vendas continuam')} no app, sem empresa.</p>` : ''}` : ''));
}
/* Datas das comissões em aberto seguem a regra da empresa da venda */
function refazerDatas(filtro) {
  db.vendas.filter(filtro).forEach(v => { const r = Calc.regraDaVenda(db, v); v.parcelas.forEach(p => { if (!p.pago && !p.perdida) p.prev = Calc.dataPrevista(v.data, p.dias, r); }); });
}
const acoesEmpresas = {
  empresas: folhaEmpresas,
  empresa: d => formEmpresa(empresa(d.id)),
  apagarEmpresa: d => {
    if (!confirm('Excluir esta empresa? As vendas dela continuam no app, sem empresa.')) return;
    db.empresas = db.empresas.filter(e => e.id !== d.id);
    db.vendas.forEach(v => { if (v.empresaId === d.id) v.empresaId = null; });
    refazerDatas(v => !v.empresaId);
    salvar(); render(); folhaEmpresas(); aviso('Empresa excluída.');
  }
};
const enviosEmpresas = {
  empresa: (f, d, id) => {
    if (!exigir(f, 'nome', 'Informe o nome da empresa.')) return;
    const e = upsert(db.empresas, id, { nome: d.nome.trim(), pct: Math.max(0, num(d.pct) || 0), meta: Math.max(0, num(d.meta) || 0), quandoRecebe: d.quandoRecebe || '', diaComissao: Math.min(31, Math.max(0, Math.round(num(d.diaComissao) || 0))) });
    refazerDatas(v => v.empresaId === e.id);
    salvar(); render(); folhaEmpresas(); aviso('Empresa salva.');
  }
};
/* Na venda: trocar a empresa traz a comissão dela; trocar o cliente traz a empresa de costume */
document.addEventListener('input', e => {
  const t = e.target, f = t.closest('[data-form=venda]');
  if (!f || !f.elements.empresaId) return;
  if (t.name === 'pct') f.dataset.pctMexido = '1';
  if (t.name === 'empresaId') f.dataset.empMexida = '1';
  if (t.name === 'clienteId' && !f.dataset.id && !f.dataset.empMexida) f.elements.empresaId.value = empresaPadrao(t.value);
  if ((t.name === 'empresaId' || t.name === 'clienteId') && !f.dataset.pctMexido) { f.elements.pct.value = campo(pctDaEmpresa(f.elements.empresaId.value)); previaComissao(); }
});
