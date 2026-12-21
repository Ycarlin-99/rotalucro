# RotaLucro

Aplicativo de celular para vendedor externo: planeja rotas, mede os km pelo GPS, registra vendas e gastos e mostra quanto sobra de cada dia.

## Testar no computador

Na pasta do projeto, rode:

```powershell
python -m http.server 8123 --bind 127.0.0.1
```

Abra `http://localhost:8123/app/`. O botão "Experimentar no banco de teste" mostra o app preenchido.

## Colocar no celular

O app está publicado em **https://ycarlin-99.github.io/rotalucro/app/**

1. Abra esse endereço no celular.
2. Android (Chrome): menu ⋮, "Adicionar à tela inicial". iPhone (Safari): Compartilhar, "Adicionar à Tela de Início".
3. Ao iniciar o primeiro dia, permita o uso da localização.

O RotaLucro é só para celular (Android e iPhone). No computador, o endereço mostra apenas um código QR para abrir no celular. No celular, ele pede para ser instalado na tela inicial antes do uso; "Continuar sem instalar" libera o uso no navegador até fechar a aba. No iPhone, o app instalado não vê os dados salvos no Safari: faça uma cópia de segurança antes e restaure no app. Para testar no computador, use o servidor local (localhost), que não tem essa trava. Depois de instalado, um toque longo no ícone abre atalhos para Nova venda, Registrar visita, Novo gasto e Abastecer.

Quem tiver o endereço abre o app, mas não vê seus dados: eles ficam no seu aparelho.

A publicação é feita pelo GitHub Pages: cada envio ao ramo `main` atualiza o endereço em alguns minutos. No celular, o app compara a sua versão com a publicada e, enquanto estiver atrás, mostra "Nova versão disponível" preso no alto da tela, com o botão **Atualizar**. Ao mudar o app, aumente o número em `app/sw.js` e em `app/versao.js`. Quem não tocar recebe a versão nova na próxima vez que fechar e abrir o app. Se o repositório voltar a ser privado no plano gratuito, o endereço sai do ar. Se o endereço mudar, faça um backup antes e restaure no novo.

## Uso no dia a dia

**Cidades e locais do dia** (no Início e em Rotas): quantos locais e cidades já foram visitados, quantos faltam, e a situação de cada cidade. Conta a visita registrada no app, não só passar pela cidade.

**Mês a mês** (no Início e no Lucro): lucro, metas batidas e km do mês ao lado do mês anterior. O app calcula sozinho; em "Colocar meus números" dá para digitar os valores de um mês que não foi lançado no app. As metas de cada mês ficam guardadas: mudar a meta não altera os meses passados.

**Teste ou real** (no Início e em Ajustes): o app tem dois bancos separados no aparelho. "Dados reais" guarda as informações de verdade; "Banco de teste" vem com dados fictícios para experimentar. No teste, o cabeçalho fica amarelo. A cópia de segurança salva o banco em uso, e uma cópia de teste não entra nos dados reais.

**Empresas que represento** (Início, "Minhas empresas", ou Ajustes): cada empresa tem a sua comissão, quanto vender por mês e, se quiser, a própria regra de pagamento da comissão. Em cada venda escolhe-se a empresa; o app sugere a de costume do cliente e já põe a comissão dela. O Lucro mostra vendas, valor vendido, comissão e meta de cada empresa.

**Vendas e metas** (no Início e no Lucro): quantas vendas foram feitas hoje, na semana e no mês, e o progresso de até quatro metas: vendas por dia, vendas no mês, total vendido no mês e sobra no mês. Cada meta mostra quanto falta e quanto fazer por dia útil. Ao salvar uma venda, o aviso diz quantas já foram no dia.

O **Início** tem o dia de hoje e um botão para cada função, com a situação atual embaixo do nome. O botão voltar do celular fecha a janela aberta ou volta ao Início.

| Quando | O que fazer |
|---|---|
| Uma vez | Em Ajustes: local de saída, consumo do carro, comissão, custos fixos, manutenções e pedágios |
| Na loja | Clientes, "Cadastrar cliente", "Estou aqui agora" |
| Domingo ou na véspera | Rotas, "Sugerir a semana", ou montar o dia e tocar em "Melhor ordem" |
| De manhã | Início, "Iniciar dia com GPS" |
| Em cada parada | "Registrar visita" |
| No fim do dia | "Encerrar dia" e conferir km, pedágio e alimentação |
| Quando cair comissão | Lucro, "Comissões a receber": marcar o que entrou |
| Toda semana | Abas Lucro e Economizar; Início, "Cópia de segurança" |

## Como a conta é feita

- **Sobra = comissão − combustível − desgaste − pedágio − alimentação − outros.** No mês, saem também os custos fixos, proporcionais aos dias.
- **Combustível** = km rodados ÷ km por litro × preço do litro.
- **Desgaste** = custo de cada manutenção ÷ intervalo em km. É uma reserva para óleo, pneus e freios.
- Abastecimentos e oficina aparecem à parte como dinheiro pago. Eles não entram de novo no resultado, para não contar em dobro.
- **Custo de ir até um cliente** = km que ele acrescenta à rota × custo por km.

## Indicação de novos clientes

- **Rotas**, "Buscar novos clientes no caminho": farmácias, drogarias, lojas de produtos naturais e mercados perto do trajeto, com o custo do desvio.
- **Início**, "Achar novos clientes", ou **Clientes**, "Novos perto de mim": pela posição do GPS.
- **Rota já feita:** "Novos clientes neste caminho" usa o trajeto que o GPS gravou.
- Quem já é cliente não aparece. Redes (nomes conhecidos ou três ou mais lojas iguais na região) ficam ocultas, porque a compra costuma ser centralizada.
- Os dados vêm do OpenStreetMap, mantido por voluntários: faltam lojas e algumas podem ter fechado. Os botões do Google Maps ajudam a completar.
- O serviço é gratuito e às vezes fica ocupado. Cada região baixada fica no aparelho por 60 dias, então busque em casa, ao planejar.

## Previsão de reposição

- O app calcula o intervalo típico entre as compras de cada cliente e prevê a próxima, com o valor do pedido de costume. Vale venda por qualquer canal, desde que tenha o nome do cliente.
- A partir da terceira compra, usa o ritmo real. Antes disso, usa o prazo "Visitar a cada" do cadastro.
- **Início**, "Quem deve repor": quem deve comprar agora e quem parou de comprar. O botão mostra quantos são.
- "Adiar 7 dias" serve para quem respondeu que ainda tem estoque.
- "Sugerir a semana" e "Adicionar clientes" dão prioridade a quem deve repor.
- É uma estimativa pelo histórico: o app não conhece o estoque da loja. Se você só vende quando visita, o ritmo aprendido será o das suas visitas.

## MEI

- A guia mensal (DAS) sai da Sobra, proporcional aos dias. O padrão é a de serviços em 2026: R$ 86,05 (comércio: R$ 82,05; os dois: R$ 87,05).
- **O valor muda todo ano** com o salário mínimo. Em janeiro, o app pede para conferir.
- Limite anual: R$ 81.000 em 2026 e R$ 110.000 em 2027, proporcional no ano de abertura. Dá para corrigir na tela.
- O faturamento conta as comissões recebidas no ano. Se você emite a nota em outro ano, ajuste em "Outro faturamento".
- Avisos: guia a vencer (dia 20), 80% do limite e declaração anual (até 31 de maio).
- "Representante comercial" não está na lista oficial de ocupações do MEI; "Promotor(a) de vendas independente" está. Confirme o seu caso com um contador.
- O app não calcula imposto de renda da pessoa física.

## Comissões a receber

- Em Ajustes, "Quando recebo a comissão" define a regra: quando o cliente paga ou pela venda, e o dia em que a empresa paga. O padrão é "quando o cliente paga, no vencimento".
- Cada venda tem um prazo (`28`, `30/60/90` ou vazio para à vista). A comissão é dividida em partes iguais entre as parcelas.
- O prazo pode ficar no cadastro do cliente e entra sozinho na venda.
- "Não vou receber" (devolução ou calote) tira o valor do lucro da rota e do mês da venda.
- **Sobra** conta a comissão no dia da venda. **Dinheiro que entrou** conta só o que foi recebido, menos os gastos pagos no mês.

## Limites

- **GPS em segundo plano:** com a tela apagada ou outro app aberto (Waze, Maps), o celular pausa o GPS de apps web. Ao voltar, o app calcula pelo mapa a distância do trecho perdido. Para o valor exato, informe o km do painel ao encerrar.
- **Pedágio:** você cadastra cada praça com a tarifa. O app só reconhece as praças cadastradas.
- **Dados só no aparelho:** limpar os dados do navegador apaga tudo. Faça backup.
- **Mapas no celular** começam travados, para o dedo rolar a tela por cima deles. Um toque destrava e "Pronto" (ou um toque fora do mapa) trava de novo. Dois dedos e os botões + e − funcionam sempre.
- **Rotas e endereços** usam serviços públicos gratuitos (OSRM e OpenStreetMap), sem garantia de disponibilidade e indicados para uso individual. Sem eles, o app estima a distância. Eles recebem os locais pesquisados, mas não nomes de clientes, vendas ou gastos.
- **Valores iniciais** de manutenção e alimentação são estimativas. Troque pelos seus.

## Arquivos

- `app/calc.js`: cálculos. `app/dados.js`: armazenamento. `app/mapa.js`: mapa, rotas e GPS. `app/telas.js`: telas. `app/acoes.js`: botões e formulários. `app/indicacoes.js`: busca de novos clientes. `app/reposicao.js`: previsão de reposição. `app/mei.js`: guia e limite do MEI. `app/inicio.js`: tela Início. `app/metas.js`: vendas e metas. `app/meses.js`: comparação com o mês anterior. `app/bancos.js`: troca entre os dados reais e o banco de teste. `app/empresas.js`: empresas representadas.
- `testes/index.html`: testes dos cálculos. Abra em `http://localhost:8123/testes/`.
- Ao mudar arquivos do app, aumente o número em `CACHE` no `app/sw.js`.
