/* Início: o dia de hoje e um botão para cada utilidade do app */
const ICONES = {
  venda: '<path d="M6 8h12l1 12H5zM9 8V6a3 3 0 0 1 6 0v2M12 11v6M9 14h6"/>',
  gasto: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"/>',
  abastecer: '<path d="M5 21V5a2 2 0 0 1 2-2h5a2 2 0 0 1 2 2v16M3 21h13M8 7h3M14 11h2a2 2 0 0 1 2 2v3a1.5 1.5 0 0 0 3 0V9l-3-3"/>',
  visita: '<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11zM9 10l2 2 4-4"/>',
  rotas: ABAS.rotas[1], clientes: ABAS.clientes[1], lucro: ABAS.lucro[1], economizar: ABAS.economizar[1],
  novos: '<circle cx="11" cy="11" r="7"/><path d="M16 16l5 5M11 8v6M8 11h6"/>',
  repor: '<path d="M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8"/>',
  oferta: '<path d="M4 5h16v11H10l-5 4v-4H4zM8 9h8M8 12h5"/>',
  produtos: '<rect x="3" y="8" width="18" height="8" rx="4"/><path d="M12 8v8"/>',
  comissao: '<circle cx="12" cy="12" r="9"/><path d="M12 7v10M15 9.5C15 8 9 8 9 10.2s6 1.4 6 3.6S9 16 9 14.5"/>',
  mei: '<path d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6"/>',
  oficina: '<path d="M14 7a4 4 0 0 1 5-4l-2 3 1 1 3-2a4 4 0 0 1-5 5L8 18a2 2 0 0 1-3-3z"/>',
  pedagio: '<path d="M5 21V9h5v12M3 21h9M10 12l11-4M7.500 9V6"/>',
  flex: '<path d="M12 3s6 6.500 6 11a6 6 0 0 1-12 0c0-4.500 6-11 6-11z"/>',
  empresa: '<path d="M4 21V7l6-3v17M10 21V9h10v12M3 21h18M13 12h4M13 15h4M13 18h4M6.500 9h1M6.500 12h1M6.500 15h1"/>',
  banco: '<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v12c0 1.700 3.100 3 7 3s7-1.300 7-3V6M5 12c0 1.700 3.100 3 7 3s7-1.300 7-3"/>',
  copia: '<path d="M12 3v11M8 10l4 4 4-4M4 16v4h16v-4"/>'
};
const icone = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONES[k]}</svg>`;
const peca = (ic, nome, sit, acao, id = '', atencao) => `<button class="peca" data-acao="${acao}" data-id="${id}">${icone(ic)}<b>${nome}</b><small class="${atencao ? 'alerta' : ''}">${sit}</small></button>`;
const area = (titulo, pecas) => `<section class="area"><h2>${titulo}</h2><div class="pecas">${pecas.join('')}</div></section>`;

function cartaoDia() {
  const H = hoje(), doDia = db.rotas.filter(r => r.data === H), plano = doDia.find(r => r.status === 'planejada'), fim = doDia.filter(r => r.status === 'concluida');
  if (plano) {
    const p = previsao(plano);
    return `<section class="estrada"><div><small>Rota de hoje</small><h2>${h(plano.nome)}</h2></div><div class="faixa-linha"></div>
      <div class="vivo"><div><small>Paradas</small><b>${plano.paradas.length}</b></div><div><small>Distância</small><b>${km(plano.km)}</b></div><div><small>Custo previsto</small><b>${R(p.custo)}</b></div><div><small>Comissão prevista</small><b>${R(p.comissao)}</b></div></div>
      <button class="bt faixa cheio" data-acao="iniciar" data-id="${plano.id}">Iniciar dia com GPS</button><button class="bt cheio" data-acao="verDia" data-id="${H}">Ver rota no mapa</button></section>${fim.map(cartaoRota).join('')}`;
  }
  return `<section class="estrada"><h2>${fim.length ? 'Dia encerrado' : 'Nenhuma rota para hoje'}</h2><div class="faixa-linha"></div>
    <button class="bt faixa cheio" data-acao="verDia" data-id="${fim.length ? Calc.somaDias(H, 1) : H}">${fim.length ? 'Planejar amanhã' : 'Planejar o dia'}</button><button class="bt cheio" data-acao="iniciar">Sair sem rota e contar os km</button></section>${fim.map(cartaoRota).join('')}`;
}
function primeirosPassos() {
  const ps = [['Cadastre seu primeiro cliente', db.clientes.length, 'cliente', 'Cadastrar'], ['Monte sua primeira rota', db.rotas.length, 'verDia', 'Montar'], ['Registre sua primeira venda', db.vendas.length, 'venda', 'Registrar']], prox = ps.findIndex(p => !p[1]);
  if (prox < 0) return '';
  return `<section class="cartao"><h2>Primeiros passos</h2><ol class="paradas passos">${ps.map(([t, ok, acao, bt], i) => `<li data-n="${ok ? '✓' : i + 1}" class="${ok ? 'feito' : ''}"><span class="linha"><strong>${t}</strong>${ok ? '<small>Feito</small>' : `<button class="bt mini ${i === prox ? 'forte' : ''}" data-acao="${acao}" data-id="${acao === 'verDia' ? hoje() : ''}">${bt}</button>`}</span></li>`).join('')}</ol></section>`;
}
function telaHoje() {
  const H = hoje(), am = Calc.somaDias(H, 1), ativa = rotaAtiva(), al = alertas();
  const amanha = db.rotas.filter(r => r.data === am), nAm = Calc.soma(amanha, r => r.paradas.length);
  const repor = listaReposicao().filter(x => ['passou', 'agora'].includes(x.p.estado)).length;
  const mes = H.slice(0, 7), liq = Calc.resultadoPeriodo(db, mes + '-01', `${mes}-${Calc.diasNoMes(H)}`, H).liquido, com = Calc.resumoComissoes(db, H, H, H);
  const m = db.cfg.mei, guia = m.ativo && Calc.guiasPendentes(db, H)[0], fat = m.ativo && Calc.faturamentoMei(db, anoHoje(), H);
  const serv = db.cfg.odometro > 0 ? db.cfg.manutencoes.filter(x => x.ultimaKm > 0 && Calc.statusManutencao(x, db.cfg.odometro).estado !== 'ok').length : 0;
  const semKm = !db.cfg.odometro || !db.cfg.manutencoes.some(x => x.ultimaKm > 0);
  return `${ativa ? blocoAtivo(ativa) : cartaoDia() + cartaoAndamento(H)}${cartaoInstalar()}${primeirosPassos()}
  <section class="area"><h2>Registrar</h2><div class="rapidos">${[['venda', 'Venda'], ['visita', 'Visita'], ['gasto', 'Gasto'], ['abastecer', 'Abastecer']].map(([k, n]) => `<button data-acao="${k}">${icone(k)}${n}</button>`).join('')}</div></section>
  ${cartaoMetas()}
  ${cartaoMeses(mes)}
  ${al.length ? `<details class="cartao" data-atencao ${UI.atencao ? 'open' : ''}><summary>Precisa de atenção (${al.length})</summary><ul class="lista">${al.map(a => `<li class="linha"><span>${a.txt}</span><button class="bt mini" data-acao="${a.acao}" data-id="${h(a.id)}">${a.bt}</button></li>`).join('')}</ul></details>` : ''}
  ${area('Rotas e clientes', [
    peca('rotas', 'Planejar rotas', amanha.length ? `Amanhã: ${pl(nAm, 'parada', 'paradas')}` : 'Amanhã sem rota', 'verDia', am),
    peca('clientes', 'Meus clientes', db.clientes.length ? pl(db.clientes.length, 'cadastrado', 'cadastrados') : 'Nenhum cadastrado', 'aba', 'clientes'),
    peca('novos', 'Achar novos clientes', 'Perto de você, pelo GPS', 'indicarAqui'),
    peca('repor', 'Quem deve repor', repor ? pl(repor, 'cliente agora', 'clientes agora') : 'Ninguém por enquanto', 'reposicao', '', repor)])}
  ${area('Vender à distância', [
    peca('oferta', 'Oferta no WhatsApp', 'Mensagem pronta', 'oferta'),
    peca('produtos', 'Meus produtos', db.produtos.length ? pl(db.produtos.length, 'produto', 'produtos') : 'Nenhum cadastrado', 'produtos')])}
  ${area('Dinheiro', [
    peca('lucro', 'Lucro do mês', liq < 0 ? `Prejuízo de ${R0(-liq)}` : `Sobra de ${R0(liq)}`, 'lucroMes', '', liq < 0),
    peca('comissao', 'Comissões a receber', com.atrasada ? `${R0(com.atrasada)} em atraso` : com.aReceber ? R0(com.aReceber) : 'Nada a receber', 'receber', '', com.atrasada),
    peca('empresa', 'Minhas empresas', db.empresas.length ? (x => `${R0(x)} vendidos no mês`)(Calc.soma(Calc.porEmpresa(db, mes + '-01', `${mes}-${Calc.diasNoMes(H)}`), g => g.vendido)) : 'Cadastre as que você representa', 'empresas'),
    peca('mei', 'Guia do MEI', !m.ativo ? 'Desligado' : guia ? (guia.venc < H ? 'Guia vencida' : `Vence dia ${+guia.venc.slice(8)}`) : `${N(fat.pct * 100)}% do limite usado`, 'mei', '', guia || fat?.pct >= 0.8),
    peca('economizar', 'Como economizar', 'Dicas e simulador', 'aba', 'economizar')])}
  ${area('Carro e segurança', [
    peca('oficina', 'Manutenção', serv ? pl(serv, 'serviço perto do prazo', 'serviços perto do prazo') : semKm ? 'Informe os km' : 'Em dia', 'oficina', '', serv),
    peca('pedagio', 'Pedágios', db.pracas.length ? pl(db.pracas.length, 'cadastrado', 'cadastrados') : 'Nenhum cadastrado', 'pedagios'),
    peca('flex', 'Etanol ou gasolina', 'Veja qual compensa', 'flex'),
    peca('copia', 'Cópia de segurança', db.ultimoBackup && !db.exemplo ? `Última: ${diaTxt(db.ultimoBackup, { day: 'numeric', month: 'short' })}` : 'Nenhuma ainda', 'dados'),
    peca('banco', 'Teste ou real', `Em uso: ${NOME_BANCO[banco].toLowerCase()}`, 'bancos', '', emTeste())])}`;
}

/* ---------- Usar como aplicativo ---------- */
let pedidoInstalar = null;
const instalado = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const sistema = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ? 'ios' : /Android/.test(navigator.userAgent) ? 'android' : 'outro';
function cartaoInstalar() {
  if (instalado() || db.cfg.naoInstalar) return '';
  const so = sistema(), passos = {
    ios: 'No Safari, toque em <b>Compartilhar</b> (o quadrado com a seta para cima) e depois em <b>Adicionar à Tela de Início</b>.',
    android: 'No Chrome, toque no menu <b>⋮</b> e depois em <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>.',
    outro: 'No celular, abra este endereço no Chrome (Android) ou no Safari (iPhone) e adicione à tela inicial.'
  }[so];
  return `<section class="cartao instalar"><div class="linha"><h2>Use como aplicativo</h2><img src="icone-192.png" alt="" width="44" height="44"></div>
  <p class="leve">Com o ícone na tela inicial, o RotaLucro abre na hora, em tela cheia e sem internet, como os outros apps.</p>
  ${pedidoInstalar ? '<button class="bt forte cheio" data-acao="instalar">Instalar o app</button>' : `<p>${passos}</p>`}
  <button class="bt mini" data-acao="naoInstalar">Agora não</button></section>`;
}
addEventListener('beforeinstallprompt', e => { e.preventDefault(); pedidoInstalar = e; if (!folha.open) render(); });
addEventListener('appinstalled', () => { pedidoInstalar = null; UI.instalouAgora = true; aviso('App instalado. Agora abra pelo ícone na tela inicial.'); if (!folha.open) render(); });

/* ---------- Só celular: no computador mostra o código QR; no celular, pede para instalar ---------- */
const ENDERECO = 'https://ycarlin-99.github.io/rotalucro/app/';
const celular = () => /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) || (matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches);
const local = () => ['localhost', '127.0.0.1'].includes(location.hostname) && !sessionStorage.testePortao;
const navegadorDeApp = () => /FBAN|FBAV|Instagram|WhatsApp|Line\/|; wv\)/.test(navigator.userAgent);
function portao() {
  if (local()) return '';
  if (!celular()) return 'computador';
  if (!instalado() && !sessionStorage.semInstalar) return 'instalar';
  return '';
}
function telaPortao(tipo) {
  const temDados = !!lerBanco('real')?.configurado, bkp = emTeste() ? '<button class="bt forte" data-acao="trocarBanco" data-id="real">Ir para os dados reais</button>' : '<button class="bt forte" data-acao="backup">Fazer cópia dos dados</button>';
  if (tipo === 'computador') return `<section class="portao"><img src="icone-192.png" alt="" width="72" height="72"><h2>O RotaLucro é um aplicativo de celular</h2>
    <p>Aponte a câmera do celular para o código e toque no link que aparecer. Funciona em Android e iPhone.</p>
    <img class="qr" src="qr.svg" alt="Código QR com o endereço do aplicativo" width="220" height="220"><p class="leve">Ou digite no navegador do celular:<br><b>${ENDERECO.replace('https://', '')}</b></p>
    ${temDados ? '<p class="veredito atencao">Há dados seus salvos neste computador. Faça uma cópia e restaure no celular, em Início, "Cópia de segurança".</p>' + bkp : ''}</section>`;
  const so = sistema();
  const passos = navegadorDeApp() ? '<li>Este link abriu dentro de outro aplicativo. Toque nos <b>três pontos</b> e escolha <b>Abrir no navegador</b> (Chrome ou Safari).</li>'
    : so === 'ios' ? '<li>Toque em <b>Compartilhar</b>: o quadrado com a seta para cima, embaixo no Safari ou no alto no Chrome.</li><li>Role e toque em <b>Adicionar à Tela de Início</b>.</li><li>Toque em <b>Adicionar</b> e abra o RotaLucro pelo ícone novo.</li>'
    : '<li>Toque no menu <b>⋮</b> do Chrome, no alto à direita.</li><li>Toque em <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>.</li><li>Abra o RotaLucro pelo ícone novo.</li>';
  return `<section class="portao"><img src="icone-192.png" alt="" width="72" height="72">
    ${UI.instalouAgora ? '<h2>Pronto, está instalado</h2><p>Feche o navegador e abra o RotaLucro pelo ícone na tela inicial.</p>' : `<h2>Instale o RotaLucro no celular</h2>
    <p>Ele funciona como aplicativo: abre pelo ícone, em tela cheia e sem internet.</p>
    ${pedidoInstalar ? '<button class="bt faixa cheio" data-acao="instalar">Instalar o app</button>' : `<ol class="passos-instalar">${passos}</ol>`}
    ${so === 'ios' && temDados ? '<p class="veredito atencao">No iPhone, o app instalado não vê os dados deste navegador. Faça uma cópia antes e restaure no app.</p>' + bkp : ''}`}
    <button class="bt-link" data-acao="semInstalar">Continuar sem instalar</button></section>`;
}

/* Cada utilidade que antes ficava dentro de Ajustes */
function folhaOficina() {
  const c = db.cfg;
  const item = m => {
    const s = Calc.statusManutencao(m, c.odometro), sem = !m.ultimaKm || !c.odometro;
    return `<li><button class="item" data-acao="manut" data-id="${m.id}"><span><strong>${h(m.nome)}</strong><small>${R0(m.custo)} a cada ${km(m.intervaloKm)} · ${sem ? 'informe quando foi feita' : s.falta > 0 ? `faltam ${km(s.falta)}` : 'vencida'}</small></span><span class="leve">Abrir</span></button>${sem ? '' : `<div class="progresso"><i class="${s.estado}" style="width:${s.pct * 100}%"></i></div>`}</li>`;
  };
  abrir('Manutenção do carro', `<p class="leve">${c.odometro ? `Km do painel: ${km(c.odometro)}. Ele avança com as rotas e os abastecimentos.` : 'Informe o km do painel em Ajustes para o app avisar a hora de cada serviço.'}</p>${c.odometro ? '' : '<button class="bt" data-acao="ajustes">Abrir Ajustes</button>'}
  <ul class="lista">${c.manutencoes.map(item).join('')}</ul><button class="bt" data-acao="manut">Adicionar manutenção</button>`);
}
const folhaPedagios = () => abrir('Pedágios', `<p class="leve">Cadastre cada praça uma vez. O valor entra sozinho nas rotas que passam por ela.</p>${db.pracas.length ? `<ul class="lista">${db.pracas.map(p => `<li><button class="item" data-acao="praca" data-id="${p.id}"><span><strong>${h(p.nome)}</strong><small>${p.sentido === 'um' ? 'Cobra em um sentido' : 'Cobra na ida e na volta'}</small></span><b>${R(p.valor)}</b></button></li>`).join('')}</ul>` : ''}<button class="bt forte" data-acao="praca">Adicionar pedágio</button>`);
const folhaFlex = () => abrir('Etanol ou gasolina?', `<form data-form="flex" novalidate><div class="duplo">${inp('pe', 'Etanol (R$/litro)', '', NUM)}${inp('pg', 'Gasolina (R$/litro)', campo(db.cfg.preco), NUM)}${inp('ke', 'Km/l com etanol', campo(Math.round(db.cfg.kmL * 7) / 10), NUM)}${inp('kg', 'Km/l com gasolina', campo(db.cfg.kmL), NUM)}</div><p class="veredito" id="flex-res">Informe o preço do etanol para comparar.</p></form>`);
const folhaDados = () => abrir('Cópia de segurança', `${emTeste() ? '<p class="veredito atencao">Você está no banco de teste. Para salvar as informações de verdade, vá antes para os dados reais.</p><button class="bt" data-acao="trocarBanco" data-id="real">Ir para os dados reais</button>' : ''}<p>Seus clientes, vendas e rotas ficam só neste aparelho. Se ele quebrar ou for trocado, só a cópia recupera tudo.</p>
  <button class="bt forte" data-acao="backup">Fazer cópia agora</button><button class="bt" data-acao="importar">Restaurar uma cópia</button>
  <p class="leve">${db.ultimoBackup && !db.exemplo ? `Última cópia: ${diaTxt(db.ultimoBackup)}. ` : ''}Guarde o arquivo fora do celular, no e-mail ou no Google Drive.</p>
  <details><summary>Privacidade e apagar dados</summary><p class="leve">Para calcular rotas e buscar endereços, os locais são enviados aos serviços OpenStreetMap e OSRM. A busca de novos clientes envia só a região, sem a posição exata.</p><button class="bt perigo cheio" style="margin-top:12px" data-acao="apagarTudo">${emTeste() ? 'Recomeçar o teste' : 'Apagar todos os dados reais'}</button></details>`);

const acoesInicio = {
  oficina: folhaOficina, pedagios: folhaPedagios, flex: folhaFlex, dados: folhaDados,
  semInstalar: () => { sessionStorage.semInstalar = 1; inicioTela(); },
  instalar: async () => { const p = pedidoInstalar; if (!p) return; pedidoInstalar = null; p.prompt(); await p.userChoice.catch(() => {}); render(); },
  naoInstalar: () => { db.cfg.naoInstalar = true; gravar('Tudo bem. Se mudar de ideia, está em Ajustes.'); },
  comoInstalar: () => { db.cfg.naoInstalar = false; fechar(); irPara('hoje'); salvar(); render(true); },
  lucroMes: () => { UI.mes = hoje().slice(0, 7); irPara('lucro'); render(true); }
};
document.addEventListener('toggle', e => { if (e.target.matches?.('[data-atencao]')) UI.atencao = e.target.open; }, true);

/* Botão voltar do celular: fecha a janela aberta ou volta ao Início, em vez de sair do app */
function guardarVoltar() { if ((folha.open || UI.aba !== 'hoje') && !history.state?.app) history.pushState({ app: 1 }, ''); }
addEventListener('popstate', e => {
  if (e.state?.app) return;
  if (folha.open) fechar(); else if (UI.aba !== 'hoje') { irPara('hoje'); render(true); }
  guardarVoltar();
});
