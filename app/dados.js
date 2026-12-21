/* Armazenamento no próprio aparelho + formatação */
const BANCOS = { real: 'rotalucro', teste: 'rotalucro-teste' }, CHAVE_BANCO = 'rotalucro-banco';
/* Até a versão 10 o exemplo ocupava o lugar dos dados reais: passa para o banco de teste. */
try {
  const txt = localStorage.getItem(BANCOS.real);
  if (txt && JSON.parse(txt)?.exemplo) {
    if (!localStorage.getItem(BANCOS.teste)) localStorage.setItem(BANCOS.teste, txt);
    localStorage.removeItem(BANCOS.real); localStorage.setItem(CHAVE_BANCO, 'teste');
  }
} catch (e) { /* dados ilegíveis são tratados na leitura, abaixo */ }
const banco = localStorage.getItem(CHAVE_BANCO) === 'teste' ? 'teste' : 'real', CHAVE = BANCOS[banco];
const TIPOS = { farmacia: 'Farmácia', natural: 'Produtos naturais', mercado: 'Mercado', outro: 'Outro' };
const CANAIS = { presencial: 'Presencial', whatsapp: 'WhatsApp', telefone: 'Telefone', online: 'Online' };
const CATS = { combustivel: 'Combustível', manutencao: 'Manutenção', pedagio: 'Pedágio', alimentacao: 'Alimentação', hospedagem: 'Hospedagem', estacionamento: 'Estacionamento', outros: 'Outros', fixos: 'Fixos do veículo', impostos: 'Guia do MEI', das: 'Guia do MEI' };
const CATS_GASTO = { alimentacao: 'Alimentação', pedagio: 'Pedágio', estacionamento: 'Estacionamento', hospedagem: 'Hospedagem', outros: 'Outros (conserto, multa…)' };

const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const hoje = () => Calc.iso(new Date());

const bancoVazio = () => ({
  versao: 1, inicio: hoje(), configurado: false, exemplo: false, ultimoBackup: null,
  cfg: {
    base: null, veiculo: '', kmL: 10, preco: 6, odometro: 0, comissaoPct: 5, alimentacaoDia: 35, custoFixoMes: 0, metaMes: 5000, metaVendas: 0, metaVendasDia: 0, metaVendido: 0, maxVisitas: 8, telaAcesa: true, quandoRecebe: 'quitacao', diaComissao: 0, prazoPadrao: '',
    mei: { ativo: true, tipo: 'servicos', valores: { 2026: 86.05 }, limites: {}, outras: {}, declarado: {}, abertura: '', desdeApp: hoje() },
    manutencoes: [
      { id: 'm1', nome: 'Troca de óleo e filtros', custo: 300, intervaloKm: 10000, ultimaKm: 0 },
      { id: 'm2', nome: 'Pneus (jogo)', custo: 2000, intervaloKm: 45000, ultimaKm: 0 },
      { id: 'm3', nome: 'Freios', custo: 500, intervaloKm: 30000, ultimaKm: 0 },
      { id: 'm4', nome: 'Alinhamento e balanceamento', custo: 150, intervaloKm: 10000, ultimaKm: 0 }
    ]
  },
  clientes: [], rotas: [], vendas: [], gastos: [], pracas: [], produtos: [], descartados: [], empresas: [], meses: {}
});

function completar(d) { // aceita backups antigos ou incompletos
  const v = bancoVazio(), r = { ...v, ...d, cfg: { ...v.cfg, ...(d.cfg || {}) } };
  for (const k of ['clientes', 'rotas', 'vendas', 'gastos', 'pracas', 'produtos', 'descartados', 'empresas']) if (!Array.isArray(r[k])) r[k] = [];
  if (!r.meses || typeof r.meses !== 'object' || Array.isArray(r.meses)) r.meses = {};
  r.cfg.mei = { ...v.cfg.mei, ...(d.cfg?.mei || {}) };
  if (!Array.isArray(r.cfg.manutencoes)) r.cfg.manutencoes = v.cfg.manutencoes;
  r.rotas.forEach(x => { x.paradas = Array.isArray(x.paradas) ? x.paradas : []; });
  r.vendas.forEach(x => { if (!Array.isArray(x.parcelas)) { x.parcelas = Calc.montarParcelas(x, Calc.regraDaVenda(r, x)); x.comissao = Calc.comissaoDe(x); } }); // vendas de antes do controle de comissões
  return r;
}

let db;
try { db = completar(JSON.parse(localStorage.getItem(CHAVE)) || {}); }
catch (e) { // dados ilegíveis: guarda uma cópia antes de começar do zero
  localStorage.setItem(CHAVE + '-recuperar-' + Date.now(), localStorage.getItem(CHAVE) || '');
  db = bancoVazio();
}

function salvar() {
  if (db.configurado) { const m = hoje().slice(0, 7); (db.meses[m] ||= {}).metas = Calc.metasEmUso(db); } // mudar a meta depois não reescreve os meses passados
  try { localStorage.setItem(CHAVE, JSON.stringify(db)); return true; }
  catch (e) { aviso('Sem espaço para salvar no aparelho. Faça um backup em Ajustes.'); return false; }
}

/* ---------- Formatação ---------- */
const fR = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const fR0 = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const R = v => fR.format(Math.abs(v || 0) < 0.005 ? 0 : v);
const R0 = v => fR0.format(Math.round(v || 0) || 0);
const N = (v, c = 0) => (v || 0).toLocaleString('pt-BR', { maximumFractionDigits: c });
const km = v => N(v, v < 100 ? 1 : 0) + ' km';
const tempo = min => { const m = Math.round(min || 0); return m < 60 ? `${m} min` : `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}`; };
const diaTxt = (s, o = { weekday: 'short', day: 'numeric', month: 'short' }) => Calc.data(s).toLocaleDateString('pt-BR', o).replace(/\./g, '');
const horaTxt = t => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const h = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* Lê números como o brasileiro digita. "1.500" = mil e quinhentos; em preço de litro, "5.899" = cinco e oitenta e nove. */
function num(s, pontoDecimal) {
  s = String(s ?? '').replace(/[^\d.,-]/g, '');
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (!pontoDecimal && /^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const v = parseFloat(s);
  return Number.isFinite(v) ? v : 0;
}
const campo = v => (v ? String(Math.round(v * 1000) / 1000).replace('.', ',') : '');

const cliente = id => db.clientes.find(c => c.id === id);
const nomeCliente = id => cliente(id)?.nome || 'Cliente removido';
const rota = id => db.rotas.find(r => r.id === id);
const rotaAtiva = () => db.rotas.find(r => r.status === 'andamento');

/* ---------- Dados fictícios para conhecer o app ---------- */
function bancoExemplo() {
  const d = bancoVazio(), H = hoje(), id = (p, i) => `ex-${p}${i}`;
  let s = 42;
  const al = () => (s = s * 16807 % 2147483647) / 2147483647;
  Object.assign(d, { configurado: true, exemplo: true, inicio: Calc.somaDias(H, -60), ultimoBackup: H });
  Object.assign(d.cfg, { base: { nome: 'Centro, Campinas', lat: -22.9056, lng: -47.0608 }, veiculo: 'Carro 1.0 flex', kmL: 12, preco: 5.99, odometro: 68400, custoFixoMes: 450, comissaoPct: 10, metaMes: 4500, metaVendas: 45, metaVendasDia: 4, metaVendido: 60000 });
  d.empresas = [{ id: 'ex-e0', nome: 'NutriVida Suplementos', pct: 10, meta: 30000, quandoRecebe: '', diaComissao: 0 }, { id: 'ex-e1', nome: 'Farma Sul Distribuidora', pct: 8, meta: 28000, quandoRecebe: 'venda', diaComissao: 10 }];
  d.cfg.mei.desdeApp = Calc.somaDias(H.slice(0, 7) + '-01', -1);
  d.cfg.manutencoes.forEach((m, i) => { m.ultimaKm = [58900, 41000, 52000, 61500][i]; });
  const L = [
    ['Farmácia Exemplo Centro', 'farmacia', 'Campinas', -22.9, -47.055, 1900], ['Empório Natural Cambuí', 'natural', 'Campinas', -22.893, -47.047, 1400],
    ['Mercado Modelo', 'mercado', 'Valinhos', -22.9706, -46.9958, 1600], ['Farmácia da Praça', 'farmacia', 'Vinhedo', -23.0297, -46.9753, 2100],
    ['Casa dos Grãos', 'natural', 'Jundiaí', -23.1857, -46.8978, 1800], ['Drogaria Serra', 'farmacia', 'Jundiaí', -23.195, -46.884, 2600],
    ['Farmácia Sol', 'farmacia', 'Americana', -22.7392, -47.3314, 2200], ['Mercado Bom Dia', 'mercado', 'Sumaré', -22.8219, -47.2669, 1500],
    ['Vida Verde Naturais', 'natural', 'Piracicaba', -22.7253, -47.6492, 1700], ['Farmácia Ribeirinha', 'farmacia', 'Piracicaba', -22.734, -47.64, 2300],
    ['Drogaria Estação', 'farmacia', 'Mogi Mirim', -22.4319, -46.9578, 700], ['Grão & Saúde', 'natural', 'Amparo', -22.7011, -46.7644, 350]
  ];
  d.clientes = L.map((c, i) => ({ id: id('c', i), nome: c[0], tipo: c[1], cidade: c[2], endereco: c[2] + ' - SP', lat: c[3], lng: c[4], pedidoMedio: c[5], telefone: '', prazo: ['', '28', '30/60'][i % 3], frequencia: 7, atendimento: 'presencial', obs: '' }));
  d.produtos = [['Vitamina C 1 g, 30 comp.', 'suplemento', 14.9, 10], ['Ômega 3, 60 cáps.', 'suplemento', 32.5, 10], ['Colágeno em pó 300 g', 'suplemento', 41, 12], ['Analgésico genérico, cx. 20', 'medicamento', 6.4, 4]]
    .map((p, i) => ({ id: id('pr', i), nome: p[0], tipo: p[1], preco: p[2], pct: p[3] }));
  const grupos = [[0, 1, 2, 3], [4, 5, 3], [6, 7], [8, 9], [10, 11]], kms = [58, 112, 88, 152, 198], ped = [0, 25, 12.5, 37.8, 41.2];
  const ck = Calc.custoPorKm(d.cfg);
  for (let k = 56; k >= 1; k--) {
    const dia = Calc.somaDias(H, -k), sem = Calc.data(dia).getDay();
    if (sem === 0 || sem === 6 || al() < 0.12) continue;
    const g = sem - 1, ini = Calc.data(dia).setHours(8, 0), rid = id('r', k), pct = d.cfg.comissaoPct;
    d.rotas.push({
      id: rid, data: dia, nome: ['Campinas e região', 'Jundiaí e região', 'Americana e região', 'Piracicaba', 'Mogi Mirim e Amparo'][g], status: 'concluida', voltar: true, km: kms[g], min: kms[g] * 1.1,
      kmReal: Math.round(kms[g] * (0.97 + al() * 0.12)), custoKm: ck, inicio: ini, fim: ini + (7 + al() * 2) * 36e5,
      paradas: grupos[g].map((c, i) => ({ clienteId: id('c', c), feito: ini + (i + 1) * 5e6, kmExtra: g === 4 ? [84, 72][i] : kms[g] / grupos[g].length * 0.6 }))
    });
    const vender = (c, canal, rotaId, f) => {
      const e = d.empresas[L[c][1] === 'farmacia' ? 1 : 0], x = { id: novoId(), data: dia, clienteId: id('c', c), empresaId: e.id, rotaId, canal, valor: Math.round(L[c][5] * f), pct: e.pct, prazo: ['', '28', '30/60'][c % 3] };
      x.parcelas = Calc.montarParcelas(x, Calc.regraDaVenda(d, x));
      x.parcelas.forEach(p => { if (p.prev < H && al() < 0.92) p.pago = p.prev; });
      x.comissao = Calc.comissaoDe(x); d.vendas.push(x);
    };
    for (const c of grupos[g]) if (al() < 0.75) vender(c, 'presencial', rid, 0.6 + al() * 0.8);
    if (al() < 0.3) vender(Math.floor(al() * 10), 'whatsapp', null, 0.7);
    d.gastos.push({ id: novoId(), data: dia, rotaId: rid, cat: 'alimentacao', valor: Math.round(30 + al() * 20) });
    if (g === 4) d.gastos.push({ id: novoId(), data: dia, rotaId: rid, cat: 'abastecimento', valor: 303.5, litros: 50.67, odometro: 0, cheio: false, obs: '' });
    if (ped[g]) d.gastos.push({ id: novoId(), data: dia, rotaId: rid, cat: 'pedagio', valor: ped[g] });
  }
  return d;
}

if (banco === 'teste' && !db.configurado) { db = bancoExemplo(); salvar(); } // primeira vez no teste: já abre preenchido
