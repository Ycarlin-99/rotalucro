/* MEI: guia mensal (DAS), limite anual de faturamento e declaração. Cálculos em calc.js */
const DAS_2026 = { servicos: 86.05, comercio: 82.05, ambos: 87.05 }; // INSS de 5% do salário mínimo + ISS e/ou ICMS
const mesTxt = comp => diaTxt(comp + '-01', { month: 'long', year: 'numeric' });
const anoHoje = () => +hoje().slice(0, 4);

function alertasMei() {
  const m = db.cfg.mei, H = hoje(), ano = anoHoje(), l = [];
  if (!m.ativo) return l;
  Calc.guiasPendentes(db, H).slice(0, 3).forEach(g => l.push({ txt: `Guia do MEI de ${mesTxt(g.comp)} ${g.venc < H ? `venceu em ${diaTxt(g.venc, { day: 'numeric', month: 'short' })}` : `vence dia ${+g.venc.slice(8)}`}.`, acao: 'pagarDas', id: g.comp, bt: 'Já paguei' }));
  if (!(ano in m.valores)) l.push({ txt: `A guia do MEI muda com o salário mínimo. Confira o valor de ${ano}.`, acao: 'mei', bt: 'Conferir' });
  if (H.slice(5) >= '04-01' && H.slice(5) <= '05-31' && !m.declarado[ano - 1] && m.desdeApp.slice(0, 4) < String(ano)) l.push({ txt: `Declaração anual do MEI de ${ano - 1}: prazo até 31 de maio.`, acao: 'meiDeclarei', bt: 'Já fiz' });
  const f = Calc.faturamentoMei(db, ano, H);
  if (f.pct >= 0.8) l.push({ txt: f.pct > 1 ? `Faturamento acima do limite do MEI de ${ano}.` : `Você já usou ${N(f.pct * 100)}% do limite do MEI de ${ano}.`, acao: 'mei', bt: 'Ver' });
  return l;
}

function blocoLimite(ano) {
  const f = Calc.faturamentoMei(db, ano, hoje()), passou = f.total > f.limite, vaiPassar = !passou && f.previsto > f.limite;
  return `<div><div class="linha"><span>Faturado em ${ano}</span><b class="num">${R(f.total)}</b></div><div class="progresso" style="margin:6px 0"><i class="${passou ? 'vencida' : f.pct >= 0.8 ? 'perto' : ''}" style="width:${Math.min(100, f.pct * 100)}%"></i></div>
  <small>${passou ? `Passou ${R0(f.total - f.limite)} do limite de ${R0(f.limite)}.` : `Restam ${R0(f.limite - f.total)} do limite de ${R0(f.limite)}.`}</small></div>
  ${passou ? '<p class="veredito ruim"><b>Limite ultrapassado.</b> Fale com um contador antes de emitir novas notas: pode haver imposto a pagar e mudança de enquadramento.</p>' : vaiPassar ? `<p class="veredito atencao">Com as comissões previstas até dezembro, você chega a ${R0(f.previsto)} e passa do limite. Vale falar com um contador agora.</p>` : ''}`;
}
const cartaoMei = ano => (db.cfg.mei.ativo ? `<section class="cartao"><h2>Limite do MEI</h2>${blocoLimite(ano)}<button class="bt" data-acao="mei">Abrir MEI</button></section>` : '');

function folhaMei() {
  const m = db.cfg.mei, ano = anoHoje(), das = Calc.dasDoAno(m, ano), pend = m.ativo ? Calc.guiasPendentes(db, hoje(), true) : [];
  const pagas = db.gastos.filter(g => g.cat === 'das').sort((a, b) => b.comp.localeCompare(a.comp)).slice(0, 12), ant = Calc.faturamentoMei(db, ano - 1, hoje());
  abrir('MEI', `${m.ativo ? `${blocoLimite(ano)}<p class="leve">Conta as comissões recebidas no ano, mais o que você informar abaixo. O valor da mercadoria vendida não entra, só a sua comissão.</p>
  <h3>Guias mensais (DAS)</h3>${pend.length ? `<ul class="lista">${pend.map(g => `<li class="linha"><span><strong>${mesTxt(g.comp)}</strong><br><small>${g.venc < hoje() ? 'Venceu' : 'Vence'} em ${diaTxt(g.venc, { day: 'numeric', month: 'short' })}</small></span><button class="bt mini" data-acao="pagarDas" data-id="${g.comp}">Já paguei</button></li>`).join('')}</ul>` : '<p class="leve">Nenhuma guia em aberto.</p>'}
  ${pagas.length ? `<details><summary>Pagas (${pagas.length})</summary>${listaGastos(pagas)}</details>` : ''}
  ${ant.total ? `<p class="leve">Para a declaração anual: em ${ano - 1} você faturou ${R(ant.total)}.</p>` : ''}` : '<p class="leve">O desconto do MEI está desligado.</p>'}
  <h3>Configuração</h3>${form('mei', ano, `${marcar('ativo', 'Sou MEI: descontar a guia da sobra', m.ativo)}
  ${sel('tipo', 'Atividade no MEI', { servicos: 'Serviços (promoção de vendas)', comercio: 'Comércio (compra e revende)', ambos: 'Comércio e serviços' }, m.tipo)}
  <div class="duplo">${inp('das', `Guia em ${ano} (R$)`, campo(das), NUM)}${inp('limite', `Limite em ${ano} (R$)`, campo(Calc.limiteCheio(m, ano)), NUM)}</div>
  ${inp('outras', `Outro faturamento em ${ano} (R$)`, campo(m.outras[ano]), { num: 1, dica: 'Recebido antes de usar o app ou por fora dele.' })}
  ${inp('abertura', 'Abertura do MEI', m.abertura, { tipo: 'date', dica: `Só importa se abriu em ${ano}: o limite fica proporcional aos meses.` })}`, 'Salvar MEI')}
  <p class="veredito atencao"><b>Confira sua atividade.</b> “Representante comercial” não está na lista oficial de ocupações do MEI. “Promotor(a) de vendas independente” está. Veja com um contador se o seu cadastro combina com o que você faz.</p>
  <p class="leve">Valores de 2026 e limite de 2027 consultados em dezembro de 2026. Esta tela não calcula imposto de renda da pessoa física.</p>`);
}

const acoesMei = {
  mei: folhaMei,
  pagarDas: d => abrir('Guia do MEI', form('pagarDas', d.id, `<p>Guia de <b>${mesTxt(d.id)}</b></p>${inp('valor', 'Valor pago (R$)', campo(Calc.dasDoAno(db.cfg.mei, +d.id.slice(0, 4))), NUM)}${inp('data', 'Pago em', hoje(), { tipo: 'date' })}`, 'Registrar pagamento')),
  meiDeclarei: () => { if (confirm('Marcar a declaração anual como entregue?')) { db.cfg.mei.declarado[anoHoje() - 1] = true; gravar('Declaração marcada como entregue.'); } }
};
const enviosMei = {
  mei: (f, d, ano) => {
    const m = db.cfg.mei;
    if (d.ativo && (!exigir(f, 'das', 'Informe o valor da guia.') || !exigir(f, 'limite', 'Informe o limite do ano.'))) return;
    Object.assign(m, { ativo: !!d.ativo, tipo: d.tipo, abertura: d.abertura || '' });
    if (num(d.das) > 0) m.valores[ano] = num(d.das);
    if (num(d.limite) > 0) m.limites[ano] = num(d.limite);
    m.outras[ano] = num(d.outras);
    UI.sim = null; gravar('MEI atualizado.');
  },
  pagarDas: (f, d, comp) => {
    if (!exigir(f, 'valor', 'Informe o valor pago.')) return;
    db.gastos.push({ id: novoId(), cat: 'das', comp, valor: num(d.valor), data: d.data || hoje(), obs: mesTxt(comp), rotaId: null });
    gravar('Guia registrada como paga.');
  }
};
document.addEventListener('input', e => { // trocar a atividade sugere o valor tabelado de 2026
  const f = e.target.closest('[data-form=mei]');
  if (f && e.target.name === 'tipo' && f.dataset.id === '2026') f.elements.das.value = campo(DAS_2026[e.target.value]);
});
