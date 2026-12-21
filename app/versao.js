/* Versão do app. Mantenha igual ao número de CACHE em sw.js: os testes conferem.
   O app compara este número com o publicado. Enquanto estiver atrás, o aviso fica preso no alto, junto do cabeçalho.
   Só troca quando a pessoa toca em Atualizar, para não perder o que está digitando. */
const VERSAO = 16;
const Versao = {
  nova: 0, reg: null, ultima: 0, baixando: false,
  mostrar() {
    const n = $('#nova-versao');
    n.innerHTML = `<p><b>Nova versão disponível</b><br>${this.baixando ? 'Baixando. Não feche o app.' : 'Seus dados continuam salvos.'}</p><button class="bt faixa" data-acao="atualizarApp" ${this.baixando ? 'disabled' : ''}>${this.baixando ? 'Aguarde' : 'Atualizar'}</button>`;
    n.hidden = false;
  },
  async procurar() { // sem internet ou com erro, tenta de novo na próxima vez
    if (Date.now() - this.ultima < 6e4 || document.visibilityState !== 'visible') return;
    this.ultima = Date.now();
    try {
      const r = await fetch(`sw.js?t=${this.ultima}`, { cache: 'no-store' }), n = r.ok ? +(/rotalucro-v(\d+)/.exec(await r.text())?.[1] || 0) : 0;
      if (n <= VERSAO) return;
      this.nova = n;
      if (!this.baixando) this.mostrar();
      this.reg?.update().catch(() => {}); // já vai baixando, para o botão responder na hora
    } catch (e) { this.ultima = 0; }
  },
  async pronta() { // a versão nova já foi baixada inteira e é a que abre no próximo carregamento
    const r = this.reg;
    return !!r && !r.installing && !r.waiting && r.active?.state === 'activated' && caches.has(`rotalucro-v${this.nova}`);
  },
  async atualizar() {
    if (this.baixando || !salvar()) return;
    if (!await this.pronta()) {
      this.baixando = true; this.mostrar();
      this.reg?.update().catch(() => {});
      const fim = Date.now() + 40000;
      while (Date.now() < fim && !await this.pronta()) await new Promise(r => setTimeout(r, 500));
      this.baixando = false; this.mostrar();
      if (!await this.pronta()) return aviso('Ainda não deu para baixar. Confira a internet e toque em Atualizar de novo.');
    }
    if (salvar()) recarregar();
  }
};
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.search.includes('sw=1'))) {
  navigator.serviceWorker.register('sw.js').then(reg => { Versao.reg = reg; }).catch(() => {}).finally(() => Versao.procurar());
  document.addEventListener('visibilitychange', () => Versao.procurar());
  addEventListener('online', () => Versao.procurar());
  setInterval(() => Versao.procurar(), 18e5); // app aberto por horas
}
