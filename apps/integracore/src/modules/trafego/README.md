# Módulo Tráfego

Mostra o tráfego pago e orgânico (Meta Ads, Google Ads, TikTok, site, e-mail…) e o retorno de cada
campanha **cruzado com as vendas reais** do módulo `vendas`.

## O que tem

| Item | Onde |
|---|---|
| Objeto **Campanha** (`campanha`) — nome, plataforma, status, objetivo, orçamento (BRL), datas, `utmCampaign`, ID na plataforma, link | `objects/campanha.object.ts` |
| Objeto **Métrica de tráfego** (`metricaTrafego`) — uma linha por dia por campanha ou por página: impressões, cliques, visitas, leads, conversões, gasto (BRL), origem, página, `chave` | `objects/metrica-trafego.object.ts` |
| Relações `metricaTrafego.campanha ↔ campanha.metricas` e `venda.campanha ↔ campanha.vendas` (dono: tráfego) | `fields/` |
| Views: Todas as campanhas, **Campanhas ativas**, **Por plataforma** (Kanban), **Métricas diárias** | `views/` |
| **Painel de Tráfego** (menu, posição 50): aba *Resumo* (front component com gasto, cliques, leads, vendas, receita, CPA, ROAS por campanha / por dia / por plataforma, filtro 7–90 dias) e aba *Gráficos* (widgets nativos) | `page-layouts/painel-trafego.page-layout.ts`, `front-components/painel-trafego.front-component.tsx` |
| Menu: Painel de Tráfego (50), Campanhas (51), Métricas de tráfego (52) | `navigation-menu-items/` |

### Indicadores

| Indicador | Fórmula |
|---|---|
| CTR | cliques ÷ impressões × 100 |
| CPC | gasto ÷ cliques |
| CPM | gasto ÷ impressões × 1000 |
| CPL | gasto ÷ leads |
| CPA | gasto ÷ vendas aprovadas da campanha (se não houver vendas ligadas, usa as conversões informadas pela plataforma) |
| ROAS | receita das vendas **APROVADAS** ligadas à campanha ÷ gasto |

No painel, a receita considera as vendas aprovadas com data do pagamento (`dataEvento`) dentro do período escolhido. As linhas por campanha nascem de campanhas + métricas + as vendas do período (não há mais consulta separada por `createdAt`).

## Endpoints públicos

Os endpoints são *server routes* do app. A URL é a que `getServerRouteUrl(<id da função>)`
(de `integra-sdk/utils`) devolve dentro de uma função do app:

```
<URL do IntegraCore>/webhooks/server/<applicationRegistrationId>/<universalIdentifier da função>
```

| Endpoint | Função (universalIdentifier) | Métodos |
|---|---|---|
| Ingestão de métricas | `6dd6f4a5-3913-4108-8630-ebfa208be0ad` (`trafego-ingest`) | POST |
| Pixel do site | `aed8df69-c08e-4d62-acca-4a6660b19502` (`trafego-pixel`) | GET, POST |

O `applicationRegistrationId` aparece nos logs do servidor do IntegraCore (aviso de rota depreciada) ou
em Configurações → Apps. Na instância local de desenvolvimento (verificado):

```
URL_INGEST=http://localhost:3000/webhooks/server/cded0d11-4c1b-4a6e-a5ab-58c37de23340/6dd6f4a5-3913-4108-8630-ebfa208be0ad
URL_PIXEL=http://localhost:3000/webhooks/server/cded0d11-4c1b-4a6e-a5ab-58c37de23340/aed8df69-c08e-4d62-acca-4a6660b19502
```

Para o pixel funcionar a partir do site público, o IntegraCore precisa estar acessível pela internet
(SERVER_URL público).

### 1. Ingestão (`POST`) — qualquer fonte (Google Ads, TikTok, planilha, Zapier…)

Idempotente: cada linha tem uma `chave`; reenviar o mesmo dia **substitui** os números (não soma).
Se `chave` não vier, ela é montada como `<origem>:<idExterno|utmCampaign|campanhaId|pagina>:<data>`
(ex.: `google:123456:2026-11-14`). Campanhas desconhecidas com `idExterno` ou `nome` são criadas
automaticamente.

```json
{
  "origem": "GOOGLE_ADS",
  "metricas": [
    {
      "data": "2026-11-14",
      "campanha": { "idExterno": "123456", "nome": "Pesquisa de marca", "utmCampaign": "google-marca" },
      "impressoes": 2500,
      "cliques": 120,
      "visitas": 100,
      "leads": 9,
      "conversoes": 2,
      "gasto": 75.4
    }
  ]
}
```

- `origem`: `META_ADS`, `GOOGLE_ADS`, `TIKTOK_ADS`, `SITE` ou `MANUAL` (padrão `MANUAL`; pode vir por linha).
- `data`: `AAAA-MM-DD` (ou `DD/MM/AAAA`). Obrigatória.
- Campanha: objeto `campanha` (`id` do IntegraCore, `idExterno`, `utmCampaign`, `nome`) ou campos soltos
  `campanhaId`, `idExterno`, `utmCampaign`, `campanhaNome`.
- Números aceitam apelidos em inglês: `impressions`, `clicks`, `visits`, `conversions`, `spend`/`cost`.
  `gasto` em reais (aceita `"75,40"`).
- Também aceita um array solto de linhas. Máx. 2000 linhas por envio.
- Resposta: `{ ok, recebidas, criadas, atualizadas, campanhasCriadas, erros }` (400 se nenhuma linha válida).

Proteção obrigatória: preencha a variável `TRAFEGO_INGEST_TOKEN` e envie o cabeçalho
`x-trafego-token: <token>` (ou `?token=<token>`). Sem a variável o endpoint fica desativado (503).

```bash
curl -X POST "$URL_INGEST" \
  -H 'Content-Type: application/json' \
  -H 'x-trafego-token: SEU_TOKEN' \
  -d '{"origem":"GOOGLE_ADS","metricas":[{"data":"2026-11-14","campanha":{"idExterno":"123456","nome":"Pesquisa de marca"},"impressoes":2500,"cliques":120,"leads":9,"gasto":75.4}]}'
```

#### Google Ads → ingestão (Script do Google Ads)

A API do Google Ads exige developer token aprovado + OAuth, pesado demais para este app. O caminho
simples é um **Script do Google Ads** (Ferramentas → Ações em massa → Scripts) agendado para rodar
todo dia:

```js
var URL_INGEST = 'COLE_AQUI_A_URL_DO_ENDPOINT';
var TOKEN = 'SEU_TOKEN'; // o mesmo de TRAFEGO_INGEST_TOKEN

function main() {
  var query =
    'SELECT campaign.id, campaign.name, segments.date, metrics.impressions, metrics.clicks, ' +
    'metrics.conversions, metrics.cost_micros FROM campaign WHERE segments.date DURING LAST_7_DAYS';
  var rows = AdsApp.search(query);
  var metricas = [];
  while (rows.hasNext()) {
    var r = rows.next();
    metricas.push({
      data: r.segments.date,
      campanha: { idExterno: String(r.campaign.id), nome: r.campaign.name },
      impressoes: Number(r.metrics.impressions),
      cliques: Number(r.metrics.clicks),
      conversoes: Math.round(Number(r.metrics.conversions)),
      gasto: Number(r.metrics.costMicros) / 1e6,
    });
  }
  UrlFetchApp.fetch(URL_INGEST, {
    method: 'post',
    contentType: 'application/json',
    headers: { 'x-trafego-token': TOKEN },
    payload: JSON.stringify({ origem: 'GOOGLE_ADS', metricas: metricas }),
  });
}
```

Reenviar os últimos 7 dias todo dia é seguro (upsert pela chave) e corrige conversões atrasadas.

### 2. Pixel do site (`GET`/`POST`)

Soma **+1 visita** (ou **+1 clique** com `tipo=clique`) na linha de hoje (horário de Brasília) da
página, origem `SITE`. Com `utm_campaign` igual ao `utmCampaign` de uma campanha, a linha é ligada a
ela (uma linha por página + utm por dia).

Parâmetros: `pagina` (caminho ou URL; se faltar usa o `Referer`), `tipo` (`visita` | `clique`),
`utm_campaign`, `utm_source`, `utm_medium`.

Cole antes de `</body>` na sua página:

```html
<script>
(function () {
  var PIXEL = 'COLE_AQUI_A_URL_DO_PIXEL';
  var q = new URLSearchParams(location.search);
  function enviar(tipo) {
    var p = new URLSearchParams({
      pagina: location.pathname,
      tipo: tipo,
      utm_campaign: q.get('utm_campaign') || '',
      utm_source: q.get('utm_source') || '',
      utm_medium: q.get('utm_medium') || ''
    });
    new Image().src = PIXEL + '?' + p.toString(); // GET simples: não precisa de CORS
  }
  enviar('visita');
  // Conta clique em qualquer link/botão marcado com data-trafego-clique
  document.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('[data-trafego-clique]')) enviar('clique');
  });
})();
</script>
```

Exemplo: `<a href="https://pay.exemplo.com/checkout" data-trafego-clique>Comprar</a>`.

Teste rápido:

```bash
curl "$URL_PIXEL?pagina=/oferta&tipo=visita&utm_campaign=black-friday-2026"
```

## Automação

| Função | Gatilho | O que faz |
|---|---|---|
| `trafego-meta-ads-sync` | cron diário 09:17 UTC (06:17 Brasília) | Busca na Graph API do Meta (`/act_<id>/insights`, nível anúncio, por dia) gasto, impressões, cliques no link, leads, compras e landing page views dos últimos 3 dias + hoje, e faz upsert (`meta:<campaign_id>:<data>`). Cria a campanha se o `campaign_id` ainda não existe (pelo `idExterno`). **Sem as variáveis, retorna `IGNORADO` e não faz nada.** |
| `trafego-vincular-vendas-evento` | evento de banco em `venda` (lote) | Venda criada/alterada com `utmCampaign` e sem campanha → liga à campanha de mesmo `utmCampaign` (sem diferenciar maiúsculas/acentos). |
| `trafego-vincular-vendas-cron` | cron de hora em hora (:23) | Mesma ligação para vendas antigas ou campanhas cujo UTM foi preenchido depois. |

Para o casamento funcionar, use nos links dos anúncios `?utm_campaign=<o mesmo utmCampaign da campanha>`
e garanta que o checkout grave o `utmCampaign` na venda (módulo vendas).

## Variáveis do app

Fragmento em `constants/trafego-application-variables.ts` (o integrador junta em
`applicationVariables` do `application-config.ts`):

| Variável | Secreta | Uso |
|---|---|---|
| `META_ADS_ACCESS_TOKEN` | sim | Token (usuário do sistema do Business Manager) com `ads_read`. |
| `META_ADS_ACCOUNT_ID` | não | ID da conta de anúncios, com ou sem `act_`. |
| `TRAFEGO_INGEST_TOKEN` | sim | Obrigatório para o endpoint de ingestão (`x-trafego-token`). Vazio = desativado. |
| `TRAFEGO_LEAD_TOKEN` | sim | Obrigatório para o endpoint de leads (só cabeçalho `x-trafego-token`). Vazio = desativado. |

## Dependências npm

Nenhuma (usa `fetch` e `RestApiClient` do `integra-client-sdk`).

## Observações

- O incremento do pixel lê e grava (não é atômico); para o volume de um site pequeno basta.
- As funções acessam os dados via GraphQL cru (`services/executar-graphql.service.ts`), sem depender
  do cliente gerado — assim funcionam mesmo antes do cliente conhecer objetos de outros módulos.
- Testes unitários: `src/modules/trafego/utils/__tests__/*.test.ts` (um por util; `yarn test:unit`).

## CRM de leads e funis (dezembro/2026)

### Pessoa com etapa do funil

A Pessoa (objeto padrão do motor) ganhou campos mantidos pelo app:

| Campo | O que é |
|---|---|
| `etapaFunil` | Lead, Iniciou checkout, Cliente ou Reembolsado. Calculada dos fatos: pagamento aprovado = Cliente; só pagamentos devolvidos = Reembolsado; checkout aberto ou tentativa de pagamento = Iniciou checkout; senão Lead (`utils/calcular-etapa-funil.util.ts`). |
| `dataLead`, `dataCheckout`, `dataCliente` | A data mais antiga conhecida de cada etapa (nunca anda para a frente). |
| `primeiraUtm*` | Origem do primeiro contato. Só é preenchida uma vez. |
| `ultimaUtm*` | Origem do contato mais recente com UTM. |
| `campanhaOrigem` | Campanha do primeiro contato (pelo `utm_campaign`). É ela que conta nos funis. |
| `vendas` | Cobranças ligadas à pessoa (pelo e-mail). |

Como a pessoa é alimentada:

| Função | Gatilho | O que faz |
|---|---|---|
| `trafego-crm-vendas-evento` | evento de banco em `venda` | Venda com e-mail e sem pessoa → acha ou cria a Pessoa do mesmo e-mail, liga a venda e recalcula a pessoa. Venda já ligada com status novo (ex.: reembolso) → recalcula. |
| `trafego-crm-cron` | de hora em hora (:41) | Liga as vendas que ficaram sem pessoa (inclui o histórico na primeira execução). |
| `trafego-lead` | rota de servidor (POST) | Recebe cadastro, formulário, WhatsApp ou checkout aberto. |

Views da Pessoa: *Todas as pessoas do funil* (menu "Pessoas do funil", posição 54), *Abriu checkout e não pagou* e *Clientes* (no seletor de visões).

### Endpoint de leads

`POST <URL do IntegraCore>/webhooks/server/<applicationRegistrationId>/35bbf789-573a-4560-ad27-342230e9455f`

- Cabeçalho obrigatório `x-trafego-token: <TRAFEGO_LEAD_TOKEN>` (não aceita `?token=`). Sem a variável o endpoint responde 503.
- Chame só de servidor (backend do IntegraTube, n8n). Nunca ponha o token no código do site.
- Resposta: `{ "ok": true }` (não devolve dados da pessoa), 400 com o motivo quando o corpo é inválido.

```json
{
  "email": "maria@exemplo.com",
  "nome": "Maria Silva",
  "telefone": "+5511999999999",
  "evento": "checkout",
  "utm": { "source": "meta", "medium": "paid_social", "campaign": "black-friday__120211", "content": "video-1__120244" }
}
```

- `evento`: `lead` (padrão) ou `checkout`.
- `utm` também pode vir solto: `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`.
- `data` é opcional e só é aceita se estiver nas últimas 24 h; fora disso vale o momento do recebimento.
- Um lead nunca muda nome nem telefone de uma pessoa que já existe, e nunca a marca como Cliente (isso só sai das vendas).

### Funis

Objeto **Funil** (menu "Funis", posição 53): nome, oferta, status, início e fim. Cada campanha de tráfego escolhe o seu
funil no campo *Funil*. A página do funil mostra o resultado no período (do funil, ou 7/30/90 dias):
gasto, receita, vendas por R$ 1 gasto, custo por venda e as etapas Impressões → Cliques → Visitas → Leads →
Iniciou checkout → Vendas aprovadas, com a conversão de uma etapa para a outra e o gasto por unidade.

- Leads e checkouts: pessoas cuja *campanha de origem* é do funil, pela data em que entraram na etapa.
- Vendas: vendas aprovadas ligadas às campanhas do funil, pela data do pagamento.
- Visitas: pixel do site quando houver; senão, o "landing page view" do Meta (os dois não são somados).

### Meta Ads por anúncio

A sincronização diária agora pede o relatório **por anúncio** (`level=ad`): cada linha de métrica ganha conjunto,
anúncio e os IDs deles, com chave `meta:<campanha>:<anúncio>:<data>`. As linhas antigas por campanha
(`meta:<campanha>:<data>`) dos mesmos dias vão para a lixeira na mesma execução, para o gasto não contar duas vezes.
O painel ganhou a tabela **Por criativo**.

### Visão geral no Painel de Tráfego

Faixa no topo com **todas** as vendas do período (não só as ligadas a campanhas). Cada venda é classificada em
**De anúncio** ou **Orgânica / sem origem** só com o que ela registrou (`utils/classificar-origem-venda.util.ts`):

- ligada a uma campanha: é de anúncio se a plataforma da campanha é Meta Ads, Google Ads ou TikTok Ads; campanha
  Orgânico, E-mail, Influenciador ou Outro = orgânica;
- sem campanha ligada: é de anúncio se o `utm_medium` (minúsculo, sem espaço; hífen e ponto viram `_`, então
  `Paid-Social` = `paid_social`) é `paid_social`, `paidsocial`, `cpc`,
  `ppc`, `paid`, `cpm` ou `display`;
- todo o resto, inclusive venda sem UTM (ex.: uma live), é orgânica / sem origem.

| Número | Conta |
|---|---|
| Faturamento | soma das vendas pagas (aprovadas e depois reembolsadas ou contestadas), de qualquer tipo |
| Receita líquida | só aprovadas: valor líquido do gateway ou valor − taxa − repasses; exclui taxas, repasses e devoluções, e vendas sem líquido informado ficam fora |
| Compra nova de anúncio / Compra nova orgânica / Renovações e upgrades | o faturamento (pagas) em três partes, com quantidade e receita líquida de cada uma; as três somam o cartão Faturamento |
| Vendas por R$ 1 gasto | faturamento das aprovadas de **compra nova de anúncio** ÷ todo o gasto em anúncios (o "MER"); renovação e upgrade nunca entram |
| Custo por cliente novo | gasto ÷ todas as pessoas que viraram Cliente no período (o "CAC"; não separa anúncio de orgânico) |
| Reembolsos e chargebacks | soma e quantidade no período |

"Compra nova de anúncio" tem duas bases: o cartão soma as vendas **pagas** (e diz "inclui N devolvidas; aprovadas: R$ X"); o retorno (vendas por R$ 1 gasto, tabelas por campanha e criativo) usa só as **aprovadas**. "Clientes novos" (CAC) = pessoas que viraram Cliente no período, limitadas aos compradores distintos de compra nova aprovada: renovação e upgrade nunca criam cliente novo.

O agrupamento **Anúncio / orgânico** de "De onde veio" tem três grupos, iguais aos três cartões: compra nova de anúncio, compra nova orgânica / sem origem e renovações e upgrades.

O bloco **Para onde foi o faturamento aprovado** divide só as aprovadas: receita líquida + taxas do gateway
(`taxaGateway`) + repasses a terceiros (`valorRepasses`, aberto por recebedor com os itens de `repasses` que não são
`seller`/`platform`, ex. "Co-produtor · Fulano") + as sem líquido informado + os descontos não detalhados. A lista de
vendas ganhou a coluna Repasses.

- Recebedores são agrupados por papel + `identificador` (sem ele, papel + nome); o rótulo continua "Co-produtor · Nome".
  Recebedor sem valor válido aparece como "valor não informado", nunca como R$ 0,00.
- O campo `repasses` (RAW_JSON) pode vir como texto, nulo ou malformado: `utils/normalizar-repasses.util.ts` descarta
  itens inválidos (valor só se inteiro ≥ 0), então uma edição manual do JSON não derruba o painel.
- Venda aprovada com líquido conhecido em que a taxa **ou** o repasse não foi informado (Hubla antiga, Mercado Pago sem
  `fee_details`, webhook genérico): o restante (valor − líquido − partes conhecidas) vai para **Descontos não detalhados
  pelo gateway**, não para a diferença.
- **Diferença sem explicação** só aparece quando todas as partes são conhecidas e não fecham, ou quando as partes passam
  do valor da venda (aí com sinal). As partes sempre fecham com o faturamento aprovado.

Venda aprovada sem valor líquido **e** sem taxa (ex.: Pagar.me, ou Stripe sem `STRIPE_API_KEY`) **não** vira receita
líquida igual ao bruto: fica fora da soma do líquido e o bloco mostra o item "Sem líquido informado" (valor e
quantidade). Com `STRIPE_API_KEY` a Stripe passa a ter líquido e taxa. Com só a taxa, vale valor − taxa − repasses
(quando conhecidos). O cartão "Orgânico / sem anúncio" reúne live, indicação, e-mail e vendas sem rastreio. "De onde veio o faturamento" ganhou o agrupamento **Anúncio / orgânico** (anúncio x orgânica), e a soma das linhas
continua batendo com os cartões.

As somas são feitas em centavos inteiros (`utils/calcular-resumo-executivo.util.ts`).

### Compra nova x renovação (assinatura)

A plataforma vende assinatura, então a mesma pessoa paga de novo todo mês. Cada venda traz `tipoCobranca` (módulo vendas):
`NOVA_COMPRA`, `RENOVACAO`, `UPGRADE` ou vazio (o gateway não informou).

- **Venda de aquisição** = aprovada com `NOVA_COMPRA` **ou vazio**. Vazio conta como compra nova; o painel mostra quantas vieram
  sem tipo ("Compras sem tipo informado" na visão geral e "(N sem tipo)" nas tabelas).
- `RENOVACAO` e `UPGRADE` **nunca** entram em ROI, ROAS, MER, custo por venda nem lucro de campanha, criativo ou funil
  (`utils/classificar-tipo-cobranca.util.ts`). É receita recorrente de cliente que já existia.
- A visão geral separa o faturamento em **Compra nova de anúncio**, **Compra nova orgânica / sem anúncio** e **Renovações e
  upgrades** (quantidade, valor e líquido). Em "De onde veio o faturamento" há o agrupamento **Compra nova / renovação**, e a
  lista de vendas ganhou a coluna Tipo.

### Resultado por campanha e por criativo

As tabelas **Por campanha** e **Por criativo (anúncio)** do Painel de Tráfego respondem "o que dá lucro, o que não dá".
A venda liga à campanha por `campanhaId` e ao criativo pelo ID no fim do `utm_content`. Só vendas **aprovadas** do período
(pela data do pagamento) entram.

| Coluna | Conta |
|---|---|
| Gasto | soma das métricas do período (em centavos inteiros) |
| Vendas novas | aprovadas de aquisição (com "(N sem tipo)" quando o gateway não informou o tipo) |
| Faturamento novo | valor cheio das vendas novas |
| Receita líquida | líquido das vendas novas (mesma regra de `liquidoEmCentavos`: venda sem líquido informado conta R$ 0,00 e a tabela mostra "(N sem líquido)") |
| Vendas por R$ 1 gasto (ROAS) | faturamento novo ÷ gasto; "—" sem gasto |
| Lucro | receita líquida das vendas novas − gasto |
| Custo por venda (CPA) | gasto ÷ vendas novas; "—" sem venda ou sem gasto |
| Renovações depois | faturamento (e quantidade) de renovações e upgrades **atribuídos pela assinatura** (ver abaixo). É LTV, mostrado à parte, **fora** do lucro e do ROAS |
| Situação | **Dando lucro** (lucro > 0), **No prejuízo** (lucro < 0), **Empatou** (lucro = 0), **Sem vendas ainda** (gasto > 0 e 0 vendas novas), **Sem gasto** |

**Atribuição das renovações (`idAssinatura`, módulo vendas).** A compra nova e as renovações da mesma assinatura têm o mesmo
`idAssinatura`. A renovação/upgrade vai para a campanha e o criativo da **compra nova** da assinatura (carregada sem limite de
data, só os campos `idAssinatura tipoCobranca dataEvento campanhaId utmContent utmMedium`, em lotes de 100 ids). Sem compra com
esse `idAssinatura`, vale o `campanhaId`/`utm_content` da própria renovação; sem nenhum dos dois, entra em "renovações sem
origem identificada" (quantidade e valor aparecem no painel). Compra orgânica gera renovação orgânica. Se a leitura das compras
falhar, a tela avisa e usa só os dados da própria renovação. Código: `utils/atribuir-renovacoes.util.ts`.

**Critério único de "de anúncio"** (`utils/classificar-origem-venda.util.ts`, o mesmo da visão geral): a tabela por campanha lista
todas as campanhas com a plataforma; o **Total de anúncio** soma só campanhas Meta/Google/TikTok Ads mais a linha final
**Anúncio sem campanha identificada** (vendas com `utm_medium` pago sem campanha de plataforma conhecida). Por isso o total de
anúncio da tabela é igual a "Compra nova de anúncio" aprovada da visão geral, e o retorno (vendas dos anúncios ÷ todo o gasto)
é igual ao MER. O gasto do cartão, do MER e da tabela é somado em centavos (nunca difere em R$ 0,01). Um segundo total mostra todas as linhas.
Lógica em `utils/montar-resultado-trafego.util.ts`.

**Criativos.** A tabela mostra 20 linhas e o botão "Ver todos os N criativos". Em "Mais lucro primeiro" o resumo mostra os 10 que
mais deram lucro **e os 10 que mais perdem** (nunca esconde o prejuízo). Cada campanha com venda sem código de anúncio no
`utm_content` (ou com código sem métrica) ganha a linha **Sem criativo identificado**, com essas vendas e o gasto que os anúncios não
explicam, para a soma dos criativos bater com a linha da campanha. Venda com código de anúncio mas sem campanha ligada aparece só
no criativo (nota abaixo da tabela).

**Telas estreitas.** Tabelas largas deixam o nome (fixo à esquerda), a Situação e o Lucro logo no início e avisam "Role para o
lado para ver mais colunas". Gráficos diários cabem na largura do widget; com um único dia mostram uma mensagem.

**Deploy sem os campos novos.** Se `tipoCobranca`, `valorRepasses`, `repasses` ou `idAssinatura` ainda não existirem, a visão
geral mostra o aviso "Visão geral indisponível" e o funil mostra "Vendas indisponíveis" (receita, ROAS e custo por venda em "—"),
sem quebrar a tela. A receita do funil é somada em centavos.

Dá para ordenar por **mais gasto** ou **mais lucro** primeiro. Tudo está em `utils/calcular-resultado-aquisicao.util.ts` e
`utils/resultado-por-campanha-e-criativo.util.ts` (funções puras, com testes). Se as vendas não puderem ser lidas, as colunas
de resultado mostram "—" em vez de zeros.

### Padrão de UTM

Tudo minúsculo, sem acento. O ID da campanha e do anúncio vão no fim, depois de `__`:

```
utm_source   = meta | google | tiktok | whatsapp | email | instagram
utm_medium   = paid_social | cpc | organic | transactional | bot
utm_campaign = {{campaign.name}}__{{campaign.id}}
utm_content  = {{ad.name}}__{{ad.id}}
utm_term     = {{adset.name}}__{{adset.id}}
```

No Meta, cole em *Parâmetros de URL* do anúncio:
`utm_source=meta&utm_medium=paid_social&utm_campaign={{campaign.name}}__{{campaign.id}}&utm_content={{ad.name}}__{{ad.id}}&utm_term={{adset.name}}__{{adset.id}}`

Com isso a venda casa sozinha com a campanha (pelo ID na plataforma, sem preencher `utmCampaign` na campanha) e com o
anúncio (pelo ID no fim do `utm_content`).
