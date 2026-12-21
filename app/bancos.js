/* Dois bancos separados no aparelho: o real, com as informações de verdade, e o de teste, para experimentar à vontade.
   A troca recarrega o app: assim nada que esteja em andamento em um banco (GPS, cálculo de rota) termina gravando no outro. */
const NOME_BANCO = { real: 'Dados reais', teste: 'Banco de teste' };
const emTeste = () => banco === 'teste';
function lerBanco(qual) {
  if (qual === banco) return db;
  try { return JSON.parse(localStorage.getItem(BANCOS[qual])); } catch (e) { return null; }
}
const recarregar = () => { history.scrollRestoration = 'manual'; location.reload(); }; // reabre no topo, com a faixa do banco à vista
function trocarBanco(qual) {
  if (qual === banco || !BANCOS[qual]) return fechar();
  if (rotaAtiva() && !confirm('Há um dia em andamento. O GPS para de contar enquanto você estiver no outro banco. Trocar mesmo assim?')) return;
  if (!salvar()) return;
  localStorage.setItem(CHAVE_BANCO, qual);
  recarregar();
}
const faixaTeste = () => emTeste() ? '<div class="veredito atencao linha faixa-teste"><span><b>Banco de teste.</b> Nada daqui entra nos dados reais.</span><button class="bt mini" data-acao="trocarBanco" data-id="real">Ir para os reais</button></div>' : '';
function folhaBancos() {
  const linha = (qual, dica) => {
    const d = lerBanco(qual), uso = qual === banco;
    const conta = d?.configurado ? `${pl(d.clientes.length, 'cliente', 'clientes')} · ${pl(d.vendas.length, 'venda', 'vendas')} · ${pl(d.rotas.length, 'rota', 'rotas')}` : qual === 'real' ? 'Ainda não configurado' : 'Será criado com dados fictícios';
    return `<section class="cartao banco ${uso ? 'em-uso' : ''}"><div class="linha"><h3>${NOME_BANCO[qual]}</h3>${uso ? '<span class="etq bom">Em uso</span>' : ''}</div><p class="leve">${dica}</p><p>${conta}</p>
    ${uso ? '' : `<button class="bt ${qual === 'real' ? 'forte' : ''} cheio" data-acao="trocarBanco" data-id="${qual}">${qual === 'real' ? 'Usar os dados reais' : 'Abrir o banco de teste'}</button>`}</section>`;
  };
  abrir('Teste ou real', `<p>São dois bancos separados. O que você faz em um não aparece no outro.</p>
  ${linha('real', 'Clientes, vendas e gastos de verdade. Ficam salvos neste aparelho.')}
  ${linha('teste', 'Dados fictícios para aprender e experimentar sem medo de errar.')}
  ${emTeste() ? '<button class="bt" data-acao="recriarTeste">Recomeçar o teste com dados novos</button>' : ''}
  <p class="leve">A cópia de segurança salva o banco que estiver em uso.</p>`);
}
const acoesBancos = {
  bancos: folhaBancos,
  trocarBanco: d => trocarBanco(d.id),
  recriarTeste: () => {
    if (!emTeste() || !confirm('Apagar o que você fez no teste e recomeçar com dados fictícios novos? Os dados reais não mudam.')) return;
    desligarGPS(); db = bancoExemplo(); salvar(); recarregar();
  }
};
