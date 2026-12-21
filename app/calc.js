/* Cálculos puros: sem tela, sem internet, sem armazenamento. Testados em testes/index.html */
const Calc = (() => {
  const soma = (lista, f = x => x) => lista.reduce((t, x) => t + (Number(f(x)) || 0), 0);

  /* ---------- Datas (sempre texto AAAA-MM-DD, no fuso do aparelho) ---------- */
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const data = s => { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d, 12); };
  const somaDias = (s, n) => { const d = data(s); d.setDate(d.getDate() + n); return iso(d); };
  const difDias = (a, b) => Math.round((data(b) - data(a)) / 864e5);
  const segunda = s => somaDias(s, -((data(s).getDay() + 6) % 7));
  const diasNoMes = s => { const d = data(s); return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); };

  /* ---------- Distâncias ---------- */
  const FATOR_ESTRADA = 1.3;   // estrada costuma ser ~30% maior que a linha reta
  const VEL_ESTIMADA = 50;     // km/h, só quando não há internet

  function haversine(a, b) {
    const r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
    return 12742 * Math.asin(Math.sqrt(h));
  }
  const matrizEstimada = pts => pts.map(a => pts.map(b => haversine(a, b) * FATOR_ESTRADA));

  /* ---------- Otimização da ordem das visitas ----------
     D[i][j] = km de i até j; o ponto 0 é a base. Devolve a ordem dos índices 1..n. */
  function kmDaOrdem(D, ordem, voltar) {
    if (!ordem.length) return 0;
    let km = D[0][ordem[0]];
    for (let i = 1; i < ordem.length; i++) km += D[ordem[i - 1]][ordem[i]];
    return km + (voltar ? D[ordem[ordem.length - 1]][0] : 0);
  }

  function otimizarOrdem(D, voltar) {
    const n = D.length - 1;
    if (n < 1) return [];
    return n <= 11 ? ordemExata(D, voltar, n) : ordemAproximada(D, voltar, n);
  }

  function ordemExata(D, voltar, n) { // Held-Karp: menor caminho garantido
    const T = 1 << n, custo = Array.from({ length: T }, () => new Float64Array(n).fill(Infinity));
    const ant = Array.from({ length: T }, () => new Int8Array(n).fill(-1));
    for (let i = 0; i < n; i++) custo[1 << i][i] = D[0][i + 1];
    for (let m = 1; m < T; m++) for (let f = 0; f < n; f++) {
      const c = custo[m][f];
      if (c === Infinity) continue;
      for (let p = 0; p < n; p++) {
        if (m & (1 << p)) continue;
        const nm = m | (1 << p), nc = c + D[f + 1][p + 1];
        if (nc < custo[nm][p]) { custo[nm][p] = nc; ant[nm][p] = f; }
      }
    }
    let m = T - 1, f = 0, melhor = Infinity;
    for (let i = 0; i < n; i++) {
      const c = custo[m][i] + (voltar ? D[i + 1][0] : 0);
      if (c < melhor) { melhor = c; f = i; }
    }
    const ordem = [];
    while (f >= 0) { ordem.unshift(f + 1); const a = ant[m][f]; m ^= 1 << f; f = a; }
    return ordem;
  }

  function ordemAproximada(D, voltar, n) { // vizinho mais próximo + melhorias locais
    const falta = new Set(Array.from({ length: n }, (_, i) => i + 1));
    let ordem = [], atual = 0;
    while (falta.size) {
      const prox = [...falta].reduce((a, b) => (D[atual][b] < D[atual][a] ? b : a));
      ordem.push(prox); falta.delete(prox); atual = prox;
    }
    let km = kmDaOrdem(D, ordem, voltar), melhorou = true;
    const tentar = nova => {
      const k = kmDaOrdem(D, nova, voltar);
      if (k < km - 1e-9) { ordem = nova; km = k; melhorou = true; }
    };
    while (melhorou) {
      melhorou = false;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        if (i < j) tentar([...ordem.slice(0, i), ...ordem.slice(i, j + 1).reverse(), ...ordem.slice(j + 1)]);
        if (i !== j) { const c = ordem.slice(); const [x] = c.splice(i, 1); c.splice(j, 0, x); tentar(c); }
      }
    }
    return ordem;
  }

  /* Km que cada parada acrescenta ao dia (quanto se economiza sem ela). */
  function kmExtraPorParada(D, ordem, voltar) {
    const total = kmDaOrdem(D, ordem, voltar);
    return ordem.map((_, i) => Math.max(0, total - kmDaOrdem(D, ordem.filter((_, j) => j !== i), voltar)));
  }

  /* ---------- Pedágios cadastrados que ficam no caminho ---------- */
  function distSegmento(p, a, b) { // metros
    const kx = 111320 * Math.cos(p.lat * Math.PI / 180), ky = 110540;
    const ax = (a[1] - p.lng) * kx, ay = (a[0] - p.lat) * ky, bx = (b[1] - p.lng) * kx, by = (b[0] - p.lat) * ky;
    const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
    const t = l ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l)) : 0;
    return Math.hypot(ax + t * dx, ay + t * dy);
  }
  /* Distância (km) de um ponto até o caminho e em que altura dele está (0 = início, 1 = fim). */
  function posicaoNaRota(p, geom) {
    let dist = haversine(p, { lat: geom[0][0], lng: geom[0][1] }), em = 0;
    for (let i = 1; i < geom.length; i++) { const d = distSegmento(p, geom[i - 1], geom[i]) / 1000; if (d < dist) { dist = d; em = i / (geom.length - 1); } }
    return { dist, em };
  }
  function pedagiosNoCaminho(geom, pracas) { // geom: [[lat, lng], ...]
    return pracas.map(p => {
      let dentro = false, n = 0;
      for (let i = 1; i < geom.length; i++) {
        const d = distSegmento(p, geom[i - 1], geom[i]);
        if (!dentro && d < 150) { dentro = true; n++; } else if (dentro && d > 600) dentro = false;
      }
      if (p.sentido === 'um') n = Math.min(n, 1);
      return { ...p, passagens: n, total: n * p.valor };
    }).filter(p => p.passagens);
  }

  /* ---------- Custos ---------- */
  function custoPorKm(cfg) {
    const combustivel = cfg.kmL > 0 ? cfg.preco / cfg.kmL : 0;
    const manutencao = soma(cfg.manutencoes || [], m => (m.intervaloKm > 0 ? m.custo / m.intervaloKm : 0));
    return { combustivel, manutencao, total: combustivel + manutencao };
  }

  /* Consumo real: do primeiro ao último tanque cheio com odômetro informado. */
  function consumoReal(abastecimentos) {
    const l = abastecimentos.filter(a => a.odometro > 0 && a.litros > 0).sort((a, b) => a.odometro - b.odometro);
    const cheios = l.filter(a => a.cheio).slice(-6);
    if (cheios.length < 2) return null;
    const ini = cheios[0].odometro, fim = cheios[cheios.length - 1].odometro;
    const litros = soma(l.filter(a => a.odometro > ini && a.odometro <= fim), a => a.litros);
    return litros > 0 && fim > ini ? (fim - ini) / litros : null;
  }

  function statusManutencao(m, odometro) {
    const rodados = odometro - m.ultimaKm, falta = m.intervaloKm - rodados;
    return { rodados, falta, pct: Math.max(0, Math.min(1, rodados / m.intervaloKm)), estado: falta <= 0 ? 'vencida' : falta <= m.intervaloKm * 0.1 ? 'perto' : 'ok' };
  }

  /* Gastos já cobertos pelo custo por km: entram no caixa, mas não no resultado (evita contar em dobro). */
  const CAIXA = ['abastecimento', 'manutencao', 'das'];

  function resultadoRota(db, r) {
    const ck = r.custoKm || custoPorKm(db.cfg), km = r.kmReal || 0;
    const vendas = db.vendas.filter(v => v.rotaId === r.id);
    const gastos = db.gastos.filter(g => g.rotaId === r.id && !CAIXA.includes(g.cat));
    const comissao = soma(vendas, v => v.comissao), combustivel = km * ck.combustivel, manutencao = km * ck.manutencao;
    const despesas = soma(gastos, g => g.valor), custo = combustivel + manutencao + despesas;
    const horas = r.inicio && r.fim ? Math.max(0, (r.fim - r.inicio) / 36e5) : 0;
    const liquido = comissao - custo;
    return { km, vendido: soma(vendas, v => v.valor), comissao, combustivel, manutencao, despesas, custo, liquido, horas, porHora: horas > 0.5 ? liquido / horas : null, porKm: km ? liquido / km : null };
  }

  /* ---------- MEI ---------- */
  const LIMITES_MEI = { 2026: 81000, 2027: 110000 }; // 2027: LC 238/2026. Outros anos: último conhecido, até o usuário corrigir
  const doAno = (tab, ano) => { const k = Object.keys(tab || {}).map(Number).sort((a, b) => a - b); return k.length ? tab[k.filter(a => a <= ano).pop() ?? k[0]] : 0; };
  const dasDoAno = (mei, ano) => (mei?.ativo ? doAno(mei.valores, ano) : 0);
  const limiteCheio = (mei, ano) => doAno({ ...LIMITES_MEI, ...(mei?.limites || {}) }, ano);
  function limiteMei(mei, ano) { // no ano de abertura, proporcional aos meses (o mês de abertura conta inteiro)
    const t = limiteCheio(mei, ano), ab = mei?.abertura || '';
    return ab.startsWith(ano + '-') ? t / 12 * (13 - +ab.slice(5, 7)) : t;
  }
  function faturamentoMei(db, ano, hoje) {
    const ini = `${ano}-01-01`, fim = `${ano}-12-31`, l = listaParcelas(db, hoje), outras = db.cfg.mei.outras?.[ano] || 0, limite = limiteMei(db.cfg.mei, ano);
    const total = outras + soma(l.filter(x => x.sit === 'recebida' && x.p.pago >= ini && x.p.pago <= fim), x => x.p.valor);
    const aVir = soma(l.filter(x => (x.sit === 'aberta' || x.sit === 'atrasada') && x.p.prev <= fim), x => x.p.valor);
    return { total: centavos(total), previsto: centavos(total + (hoje <= fim ? aVir : 0)), limite, pct: limite ? total / limite : 0 };
  }
  /* Guias não pagas desde que o controle começou. Vencem dia 20 do mês seguinte; o aviso aparece a partir do dia 10. */
  function guiasPendentes(db, hoje, todas) {
    const pagas = new Set(db.gastos.filter(g => g.cat === 'das').map(g => g.comp)), l = [];
    for (let m = db.cfg.mei.desdeApp.slice(0, 7); m < hoje.slice(0, 7);) {
      const prox = somaDias(m + '-28', 5).slice(0, 7), venc = prox + '-20';
      if (!pagas.has(m) && (todas || hoje >= prox + '-10')) l.push({ comp: m, venc });
      m = prox;
    }
    return l;
  }

  function resultadoPeriodo(db, ini, fim, hoje) {
    const no = x => x.data >= ini && x.data <= fim;
    const vendas = db.vendas.filter(no), gastos = db.gastos.filter(no);
    const rotas = db.rotas.filter(r => no(r) && r.status !== 'planejada');
    const custos = { combustivel: 0, manutencao: 0, pedagio: 0, alimentacao: 0, hospedagem: 0, estacionamento: 0, outros: 0, fixos: 0, impostos: 0 };
    let km = 0, horas = 0;
    for (const r of rotas) {
      const x = resultadoRota(db, r);
      km += x.km; horas += x.horas; custos.combustivel += x.combustivel; custos.manutencao += x.manutencao;
    }
    let caixa = 0;
    for (const g of gastos) {
      if (CAIXA.includes(g.cat)) caixa += g.valor;
      else custos[g.cat in custos ? g.cat : 'outros'] += g.valor;
    }
    // custo fixo proporcional aos dias em que o app já estava em uso
    const de = db.inicio > ini ? db.inicio : ini, ate = fim < hoje ? fim : hoje;
    for (let d = de; d <= ate; d = somaDias(d, 1)) { custos.fixos += (db.cfg.custoFixoMes || 0) / diasNoMes(d); custos.impostos += dasDoAno(db.cfg.mei, +d.slice(0, 4)) / diasNoMes(d); }
    const remoto = soma(vendas.filter(v => v.canal !== 'presencial'), v => v.comissao);
    const comissao = soma(vendas, v => v.comissao), custo = soma(Object.values(custos));
    return { comissao, remoto, presencial: comissao - remoto, vendido: soma(vendas, v => v.valor), custos, custo, liquido: comissao - custo, km, horas, caixa, rotas };
  }

  /* ---------- Comissões a receber ----------
     Cada venda tem parcelas: { dias, prev, valor, pago, perdida }. venda.comissao = soma do que não foi perdido. */
  const centavos = v => Math.round((v + Number.EPSILON) * 100) / 100;

  /* "30/60/90" -> [30, 60, 90]; vazio ou "à vista" -> [0] */
  function lerPrazo(txt) {
    const l = (String(txt ?? '').match(/\d+/g) || []).map(Number).filter(n => n <= 720).slice(0, 24).sort((a, b) => a - b);
    return l.length ? l : [0];
  }
  /* Data em que a comissão deve cair, conforme a regra da empresa. */
  function dataPrevista(dataVenda, dias, cfg) {
    const base = cfg.quandoRecebe === 'venda' ? dataVenda : somaDias(dataVenda, dias);
    if (!cfg.diaComissao) return base;
    const d = data(base), prox = iso(new Date(d.getFullYear(), d.getMonth() + 1, 1, 12));
    return prox.slice(0, 8) + String(Math.min(cfg.diaComissao, diasNoMes(prox))).padStart(2, '0');
  }
  /* Regra de pagamento da comissão: a da empresa da venda, se ela tiver uma própria; senão a geral */
  function regraDaVenda(db, v) {
    const e = v.empresaId && (db.empresas || []).find(x => x.id === v.empresaId);
    return e && e.quandoRecebe ? { quandoRecebe: e.quandoRecebe, diaComissao: e.diaComissao || 0 } : db.cfg;
  }
  /* Vendas, valor vendido e comissão de cada empresa no período. "Sem empresa" só aparece se houver venda sem empresa. */
  function porEmpresa(db, ini, fim) {
    const l = (db.empresas || []).map(e => ({ id: e.id, nome: e.nome, meta: e.meta || 0, n: 0, vendido: 0, comissao: 0 })), sem = { id: '', nome: 'Sem empresa', meta: 0, n: 0, vendido: 0, comissao: 0 };
    for (const v of db.vendas) if (v.data >= ini && v.data <= fim) { const g = l.find(x => x.id === v.empresaId) || sem; g.n++; g.vendido += v.valor || 0; g.comissao += v.comissao || 0; }
    return sem.n ? [...l, sem] : l;
  }
  function montarParcelas(venda, cfg) {
    const dias = lerPrazo(venda.prazo), total = centavos(venda.valor * venda.pct / 100), cada = Math.floor(total / dias.length * 100 + 1e-6) / 100;
    return dias.map((n, i) => ({ dias: n, prev: dataPrevista(venda.data, n, cfg), valor: i < dias.length - 1 ? cada : centavos(total - cada * (dias.length - 1)), pago: null, perdida: false }));
  }
  const comissaoDe = v => centavos(soma(v.parcelas.filter(p => !p.perdida), p => p.valor));
  const situacao = (p, hoje) => (p.perdida ? 'perdida' : p.pago ? 'recebida' : p.prev < hoje ? 'atrasada' : 'aberta');

  function listaParcelas(db, hoje) {
    return db.vendas.flatMap(v => (v.parcelas || []).map((p, i) => ({ v, p, i, n: v.parcelas.length, sit: situacao(p, hoje) })));
  }
  function resumoComissoes(db, ini, fim, hoje) {
    const l = listaParcelas(db, hoje), t = f => centavos(soma(l.filter(f), x => x.p.valor));
    return {
      aReceber: t(x => x.sit === 'aberta' || x.sit === 'atrasada'), atrasada: t(x => x.sit === 'atrasada'),
      previstaNoPeriodo: t(x => x.sit === 'aberta' && x.p.prev >= ini && x.p.prev <= fim),
      recebida: t(x => x.sit === 'recebida' && x.p.pago >= ini && x.p.pago <= fim)
    };
  }

  const vendaMinima = (custo, pct) => (pct > 0 ? custo / (pct / 100) : null);

  /* ---------- Clientes ---------- */
  const visitasDe = (db, id) => db.rotas.flatMap(r => r.paradas.filter(p => p.clienteId === id && p.feito).map(() => r.data));

  function ultimaVisita(db, c) {
    return [c.ultimaVisita, ...visitasDe(db, c.id), ...db.vendas.filter(v => v.clienteId === c.id && v.canal === 'presencial').map(v => v.data)].filter(Boolean).sort().pop() || null;
  }
  function ultimoContato(db, c) {
    return [ultimaVisita(db, c), c.ultimoContato, ...db.vendas.filter(v => v.clienteId === c.id).map(v => v.data)].filter(Boolean).sort().pop() || null;
  }
  /* Dias de atraso (positivo = atrasado). Quem nunca foi visitado conta como atrasado. */
  function atraso(db, c, hoje) {
    const u = c.atendimento === 'remoto' ? ultimoContato(db, c) : ultimaVisita(db, c);
    return u ? difDias(u, hoje) - (c.frequencia || 30) : 999;
  }
  /* Comissão esperada por visita: histórico se houver 3+ visitas; senão, a estimativa do cadastro. */
  function comissaoEsperada(db, c) {
    const n = visitasDe(db, c.id).length;
    if (n >= 3) return soma(db.vendas.filter(v => v.clienteId === c.id && v.canal === 'presencial' && v.rotaId), v => v.comissao) / n;
    return (c.pedidoMedio || 0) * (db.cfg.comissaoPct || 0) / 100;
  }

  /* ---------- Previsão de reposição ----------
     Usa a mediana (e não a média) para que um pedido fora do comum não estrague a previsão. */
  const mediana = l => { const o = [...l].sort((a, b) => a - b), m = o.length >> 1; return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2; };
  function previsaoCompra(vendas, frequencia, hoje, adiadoEm, adiadoAte) {
    const compras = [];
    vendas.filter(v => v.data <= hoje && v.comissao > 0).sort((a, b) => a.data.localeCompare(b.data)).forEach(v => {
      const u = compras[compras.length - 1];
      if (u && difDias(u.fim, v.data) <= 2) { u.fim = v.data; u.valor += v.valor; u.comissao += v.comissao; } // complemento do mesmo pedido
      else compras.push({ ini: v.data, fim: v.data, valor: v.valor, comissao: v.comissao });
    });
    if (!compras.length) return null;
    const n = compras.length, ultima = compras[n - 1].fim, difs = compras.slice(1).map((c, i) => difDias(compras[i].ini, c.ini)).slice(-6), aprendido = difs.length >= 2;
    const intervalo = aprendido ? Math.max(1, Math.round(mediana(difs))) : frequencia || 30;
    const margem = aprendido ? Math.round(mediana(difs.map(d => Math.abs(d - intervalo)))) : 0;
    const prox = somaDias(ultima, intervalo), dias = difDias(hoje, prox), ult = compras.slice(-5);
    const adiado = adiadoAte > hoje && adiadoEm >= ultima;
    const estado = adiado ? 'adiado' : -dias > Math.max(intervalo, 14) ? 'sumiu' : dias < 0 ? 'passou' : dias <= 3 ? 'agora' : dias <= 7 ? 'semana' : 'futuro';
    return { n, ultima, aprendido, intervalo, margem, prox, dias, estado, valor: mediana(ult.map(c => c.valor)), comissao: mediana(ult.map(c => c.comissao)) };
  }

  /* Divide clientes em dias juntando os que ficam na mesma direção a partir da base. */
  function agruparPorDia(clientes, base, dias, max) {
    if (!clientes.length || dias < 1) return [];
    const r = Math.cos(base.lat * Math.PI / 180);
    const l = clientes.map(c => ({ c, a: Math.atan2(c.lat - base.lat, (c.lng - base.lng) * r) })).sort((x, y) => x.a - y.a);
    // começa depois do maior vazio entre direções, para não cortar uma região ao meio
    let corte = 0, maior = -1;
    l.forEach((x, i) => {
      const ant = l[(i - 1 + l.length) % l.length].a, vazio = i ? x.a - ant : x.a - ant + 2 * Math.PI;
      if (vazio > maior) { maior = vazio; corte = i; }
    });
    const ord = [...l.slice(corte), ...l.slice(0, corte)].map(x => x.c).slice(0, dias * max);
    const n = Math.min(dias, Math.ceil(ord.length / max)), grupos = [];
    for (let i = 0, p = 0; i < n; i++) { const t = Math.ceil((ord.length - p) / (n - i)); grupos.push(ord.slice(p, p + t)); p += t; }
    return grupos;
  }

  /* Usa o menor número de dias em que cada dia cabe em 9 h (direção + 30 min por visita). Se não couber, usa todos os dias. */
  function dividirSemana(clientes, base, dias, max) {
    const horas = g => { const D = matrizEstimada([base, ...g]); return kmDaOrdem(D, otimizarOrdem(D, true), true) / VEL_ESTIMADA + g.length * 0.5; };
    let grupos = [];
    for (let m = max; m >= 1 && m * dias >= Math.min(clientes.length, dias * max); m--) {
      grupos = agruparPorDia(clientes, base, dias, m);
      if (grupos.every(g => horas(g) <= 9)) break;
    }
    return grupos;
  }

  /* ---------- Metas do mês: contagem de vendas e quanto falta, dividido pelos dias úteis que restam (seg. a sex., contando hoje) ---------- */
  function metasDoMes(db, hoje) {
    const c = db.cfg, mes = hoje.slice(0, 7), ini = mes + '-01', fim = `${mes}-${diasNoMes(hoje)}`, seg = segunda(hoje), dom = somaDias(seg, 6);
    const entre = (a, b) => db.vendas.filter(v => v.data >= a && v.data <= b), vMes = entre(ini, fim), vHoje = entre(hoje, hoje);
    let uteis = 0;
    for (let d = hoje; d <= fim; d = somaDias(d, 1)) if (data(d).getDay() % 6) uteis++;
    const conta = { hoje: vHoje.length, semana: entre(seg, dom).length, mes: vMes.length, vendidoHoje: soma(vHoje, v => v.valor), vendidoMes: soma(vMes, v => v.valor) };
    const meta = (chave, nome, atual, alvo, tipo) => { const falta = Math.max(0, alvo - atual); return { chave, nome, atual, alvo, tipo, falta, pct: Math.max(0, Math.min(1, atual / alvo)), porDia: falta / Math.max(1, uteis) }; };
    const lista = [];
    if (c.metaVendas > 0) lista.push(meta('vendas', 'Vendas no mês', conta.mes, c.metaVendas, 'n'));
    if (c.metaVendido > 0) lista.push(meta('vendido', 'Vendido no mês', conta.vendidoMes, c.metaVendido, 'r'));
    if (c.metaMes > 0) lista.push(meta('sobra', 'Sobra no mês', resultadoPeriodo(db, ini, fim, hoje).liquido, c.metaMes, 'r'));
    return { conta, lista, uteis, dia: c.metaVendasDia > 0 && (data(hoje).getDay() % 6 || conta.hoje) ? meta('dia', 'Vendas hoje', conta.hoje, c.metaVendasDia, 'n') : null };
  }

  /* ---------- Andamento do dia: cidades e locais das rotas daquela data, na ordem das paradas ----------
     Local visitado = visita registrada. Cidade já passada = pelo menos um local dela visitado. */
  const chaveCidade = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/\s*[-\/,]\s*[a-z]{2}$/, ''); // "Valinhos - SP" = "valinhos"
  function andamentoDia(db, dia) {
    const feitos = new Map(), porId = new Map(db.clientes.map(c => [c.id, c])), cidades = new Map();
    for (const r of db.rotas) if (r.data === dia) for (const p of r.paradas) feitos.set(p.clienteId, !!p.feito || feitos.get(p.clienteId) || false);
    for (const c of db.clientes) if (c.ultimaVisita === dia) feitos.set(c.id, true); // visita registrada sem iniciar a rota
    for (const [id, feito] of feitos) {
      const nome = (porId.get(id)?.cidade || '').trim(), k = chaveCidade(nome);
      if (!cidades.has(k)) cidades.set(k, { nome: k ? nome : '', total: 0, feitos: 0 });
      const g = cidades.get(k); g.total++; if (feito) g.feitos++;
    }
    const lista = [...cidades.values()], comNome = lista.filter(g => g.nome), locais = soma(lista, g => g.feitos), passou = comNome.filter(g => g.feitos).length;
    return { lista, locais: { feitos: locais, total: feitos.size, faltam: feitos.size - locais }, cidades: { feitos: passou, total: comNome.length, faltam: comNome.length - passou } };
  }

  /* ---------- Mês a mês: lucro, km e metas batidas. db.meses[mes] guarda o que foi digitado e as metas que valiam no mês ---------- */
  const metasEmUso = db => ({ vendas: db.cfg.metaVendas || 0, vendido: db.cfg.metaVendido || 0, sobra: db.cfg.metaMes || 0, empresas: Object.fromEntries((db.empresas || []).filter(e => e.meta > 0).map(e => [e.id, e.meta])) });
  function resumoMes(db, mes, hoje, soCalculo) {
    const ini = mes + '-01', fim = `${mes}-${diasNoMes(ini)}`, g = db.meses?.[mes] || {}, d = soCalculo ? {} : g, alvo = g.metas || metasEmUso(db);
    const no = x => x.data >= ini && x.data <= fim, vendas = db.vendas.filter(no);
    const tem = !!(vendas.length || db.gastos.some(no) || db.rotas.some(r => no(r) && r.status !== 'planejada')), x = resultadoPeriodo(db, ini, fim, hoje);
    const lucro = d.lucro ?? (tem ? x.liquido : null), km = d.km ?? (tem ? x.km : null), lista = [];
    const meta = (nome, atual, v, tipo) => { if (v > 0 && atual != null) lista.push({ nome, atual, alvo: v, tipo, ok: atual >= v }); };
    if (tem) {
      meta('Vendas no mês', vendas.length, alvo.vendas, 'n');
      meta('Vendido no mês', x.vendido, alvo.vendido, 'r');
    }
    meta('Sobra no mês', lucro, alvo.sobra, 'r');
    if (tem) for (const e of porEmpresa(db, ini, fim)) meta(e.nome, e.vendido, alvo.empresas?.[e.id], 'r');
    const digitou = d.batidas != null;
    return { mes, tem, lucro, km, lista, batidas: digitou ? d.batidas : lista.length ? lista.filter(m => m.ok).length : null, total: digitou ? d.total ?? null : lista.length, digitado: { lucro: d.lucro != null, km: d.km != null, metas: digitou } };
  }

  /* ---------- GPS: decide se um ponto novo conta como deslocamento ---------- */
  function avaliarPonto(ultimo, p) {
    if (p.acc > 60) return { tipo: 'ignorar' };
    if (!ultimo) return { tipo: 'primeiro' };
    const km = haversine(ultimo, p), seg = (p.t - ultimo.t) / 1000;
    if (km * 1000 < Math.max(20, p.acc)) return { tipo: 'ignorar' };        // parado: só oscilação do sinal
    if (seg <= 0 || km / (seg / 3600) > 200) return { tipo: 'ignorar' };     // salto impossível
    if (seg > 90 && km > 0.5) return { tipo: 'falha', km: km * FATOR_ESTRADA }; // app ficou fechado no trecho
    return { tipo: 'andou', km };
  }

  return { soma, iso, data, somaDias, difDias, segunda, diasNoMes, haversine, matrizEstimada, FATOR_ESTRADA, VEL_ESTIMADA, kmDaOrdem, otimizarOrdem, kmExtraPorParada, posicaoNaRota, pedagiosNoCaminho, custoPorKm, consumoReal, statusManutencao, CAIXA, dasDoAno, limiteCheio, limiteMei, faturamentoMei, guiasPendentes, resultadoRota, resultadoPeriodo, centavos, lerPrazo, dataPrevista, montarParcelas, comissaoDe, situacao, listaParcelas, resumoComissoes, vendaMinima, ultimaVisita, ultimoContato, atraso, comissaoEsperada, previsaoCompra, agruparPorDia, dividirSemana, avaliarPonto, andamentoDia, metasDoMes, metasEmUso, resumoMes, regraDaVenda, porEmpresa };
})();
