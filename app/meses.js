/* Mês a mês: lucro, metas batidas e km do mês ao lado do mês anterior.
   O app calcula tudo; o que for digitado em "Colocar meus números" vale no lugar do cálculo. */
const mesAnterior = mes => Calc.somaDias(mes + '-01', -1).slice(0, 7);
const nomeMes = (mes, ano) => { const t = diaTxt(mes + '-01', ano ? { month: 'long', year: 'numeric' } : { month: 'long' }); return t[0].toUpperCase() + t.slice(1); };
const vazioOu = v => v == null ? '' : v ? campo(v) : '0';

function cartaoMeses(mes) {
  const H = hoje(), corrente = mes === H.slice(0, 7), a = Calc.resumoMes(db, mesAnterior(mes), H), b = Calc.resumoMes(db, mes, H), nA = nomeMes(a.mes), nB = nomeMes(mes);
  if (!a.tem && !b.tem && !corrente) return '';
  const marca = (x, k) => x.digitado[k] ? '<small>digitado</small>' : '';
  const cel = (x, k, txt) => `<td>${x[k] == null ? '<span class="leve">Sem dados</span>' : txt(x[k])}${marca(x, k)}</td>`;
  const metas = x => `<td>${x.batidas == null ? `<span class="leve">${x.tem ? 'Sem metas' : 'Sem dados'}</span>` : x.total ? `${x.batidas} de ${x.total}` : x.batidas}${marca(x, 'metas')}</td>`;
  const dinheiro = v => `<b class="${v < 0 ? 'menos' : ''}">${R0(v)}</b>`;
  let frase = '';
  if (a.lucro == null) frase = `Coloque os números de ${nA.toLowerCase()} para comparar os dois meses.`;
  else if (b.lucro != null) {
    const d = b.lucro - a.lucro;
    frase = Math.abs(d) < 0.5 ? `Lucro igual ao de ${nA.toLowerCase()}.` : d > 0 ? `<b class="mais">${R0(d)} a mais</b> de lucro que em ${nA.toLowerCase()}.` : corrente ? `Faltam <b>${R0(-d)}</b> para igualar o lucro de ${nA.toLowerCase()}.` : `<b class="menos">${R0(-d)} a menos</b> de lucro que em ${nA.toLowerCase()}.`;
  }
  const lista = x => x.lista.length && !x.digitado.metas ? `<h3>${nomeMes(x.mes)}</h3><ul class="lista">${x.lista.map(m => `<li class="linha"><span>${h(m.nome)}<br><small>${m.tipo === 'n' ? `${N(m.atual)} de ${N(m.alvo)}` : `${R0(m.atual)} de ${R0(m.alvo)}`}</small></span><span class="etq ${m.ok ? 'bom' : ''}">${m.ok ? 'Batida' : x.mes === H.slice(0, 7) ? 'Em andamento' : 'Não bateu'}</span></li>`).join('')}</ul>` : '';
  const det = lista(b) + lista(a);
  return `<section class="cartao meses"><h2>Mês a mês</h2>
  <table><thead><tr><td></td><th scope="col">${nA}</th><th scope="col">${nB}${corrente ? '<small>até hoje</small>' : ''}</th></tr></thead><tbody>
  <tr><th scope="row">Lucro</th>${cel(a, 'lucro', dinheiro)}${cel(b, 'lucro', dinheiro)}</tr>
  <tr><th scope="row">Metas batidas</th>${metas(a)}${metas(b)}</tr>
  <tr><th scope="row">Km percorridos</th>${cel(a, 'km', km)}${cel(b, 'km', km)}</tr></tbody></table>
  ${frase ? `<p>${frase}</p>` : ''}
  <button class="bt" data-acao="meses" data-id="${mes}">Colocar meus números</button>
  ${det ? `<details><summary>Ver cada meta</summary>${det}</details>` : ''}</section>`;
}

function folhaMeses(mes) {
  const H = hoje(), parte = (m, p) => {
    const x = Calc.resumoMes(db, m, H, true), d = db.meses[m] || {}, corrente = m === H.slice(0, 7); // x: só o cálculo do app
    return `<h3>${nomeMes(m, true)}${corrente ? ' (até hoje)' : ''}</h3>
    <p class="leve">${x.tem ? `O app calculou: ${x.lucro < 0 ? 'prejuízo' : 'lucro'} de ${R0(Math.abs(x.lucro))}, ${km(x.km)}${x.batidas == null ? '' : ` e ${x.batidas} de ${pl(x.total, 'meta', 'metas')}`}.` : 'O app não tem lançamentos neste mês.'}</p>
    ${opcoes(p + 'sinal', 'O mês deu', { lucro: 'Lucro', prejuizo: 'Prejuízo' }, d.lucro < 0 ? 'prejuizo' : 'lucro')}
    <div class="duplo">${inp(p + 'lucro', 'Valor (R$)', d.lucro == null ? '' : vazioOu(Math.abs(d.lucro)), { num: 1, ph: x.tem ? 'Automático' : 'ex.: 2.500' })}${inp(p + 'km', 'Km percorridos', vazioOu(d.km), { num: 1, ph: x.tem ? 'Automático' : 'ex.: 1.800' })}</div>
    <div class="duplo">${inp(p + 'batidas', 'Metas batidas', vazioOu(d.batidas), { num: 1, ph: x.tem ? 'Automático' : 'ex.: 2' })}${inp(p + 'total', 'De quantas metas', vazioOu(d.total), { num: 1, ph: x.tem ? 'Automático' : 'ex.: 3' })}</div>`;
  };
  abrir('Meus números', form('meses', mes, `<p class="leve">Deixe em branco o que o app já calcula. O que você digitar vale no lugar do cálculo e não muda mais sozinho, até você apagar.</p>
  ${parte(mesAnterior(mes), 'a_')}${parte(mes, 'b_')}`, 'Salvar números'));
}
const acoesMeses = { meses: d => folhaMeses(d.id || hoje().slice(0, 7)) };
const enviosMeses = {
  meses: (f, d, mes) => {
    const novos = {};
    for (const [p, m] of [['a_', mesAnterior(mes)], ['b_', mes]]) {
      const v = k => /\d/.test(d[p + k] || '') ? Math.abs(num(d[p + k])) : null, x = {};
      const lucro = v('lucro'), kms = v('km'), bat = v('batidas'), tot = v('total');
      if (bat == null && tot != null) { f.elements[p + 'batidas'].focus(); return aviso('Informe também quantas metas foram batidas.'); }
      if (tot != null && Math.round(bat) > Math.round(tot)) { f.elements[p + 'batidas'].focus(); return aviso('As metas batidas não podem passar do total de metas.'); }
      if (lucro != null) x.lucro = d[p + 'sinal'] === 'prejuizo' ? -lucro : lucro;
      if (kms != null) x.km = kms;
      if (bat != null) x.batidas = Math.round(bat);
      if (tot != null) x.total = Math.round(tot);
      novos[m] = x;
    }
    for (const [m, x] of Object.entries(novos)) {
      const metas = db.meses[m]?.metas; // metas que valiam no mês, guardadas pelo app
      db.meses[m] = metas ? { ...x, metas } : x;
      if (!Object.keys(db.meses[m]).length) delete db.meses[m];
    }
    gravar('Números salvos.');
  }
};
