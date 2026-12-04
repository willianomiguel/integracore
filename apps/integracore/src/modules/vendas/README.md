# Módulo Vendas (Contabilidade)

Substitui a planilha/página manual de contabilidade: toda venda, falha de pagamento, recusa de cartão,
reembolso e chargeback chega sozinha pelos webhooks dos gateways e aparece no **Painel de Vendas**.

## O que o módulo cria

| Item | Descrição |
|---|---|
| Objeto **Venda** (`venda`) | Uma linha por cobrança: descrição/produto, tipo de cobrança (compra nova, renovação ou upgrade; vazio = gateway não informou), ID da assinatura, valor bruto, valor líquido, taxa do gateway (BRL), status, gateway, ID no gateway, método, parcelas, cliente, e-mail, data, motivo da recusa e UTMs. |
| Objeto **Evento de pagamento** (`eventoPagamento`) | Registro bruto de **cada** webhook recebido (tipo, gateway, ID, payload JSON, recebido em, processado, erro) ligado à venda (`eventoPagamento.venda` ↔ `venda.eventos`). |
| Visões de Vendas | *Todas as vendas* (tabela), *Por status* (Kanban com soma do valor), *Chargebacks*, *Recusas e falhas*, *Reembolsos*. |
| Visões de Eventos | *Todos os eventos*, *Não processados* (eventos ignorados ou com erro). |
| **Painel de Vendas** (menu, posição 30) | Aba *Resumo*: KPIs com período selecionável (hoje / 7 dias / 30 dias / este mês) e comparação com o período anterior, faturamento por dia, quebras por status/método/gateway e últimos problemas (clicáveis). Aba *Gráficos*: gráficos nativos do IntegraCore (totais, pizza por status, barras por gateway, método e campanha). |
| Menu | Painel de Vendas (30), Vendas (31), Eventos de pagamento (32). |

### Como as métricas são calculadas (`utils/calcular-metricas-vendas.util.ts`)

- **Venda paga** = status Aprovada, Reembolsada ou Chargeback (o dinheiro foi capturado em algum momento).
- **Faturamento bruto** = soma do valor das vendas pagas.
- **Faturamento líquido** = soma, só das *Aprovadas*, do valor líquido (ou valor − taxa − repasses a terceiros, quando conhecidos, se o gateway não informa o líquido; o painel carrega `valorRepasses`). Reembolsos e chargebacks não entram.
  Aprovada sem líquido **e** sem taxa não entra (o bruto não é tratado como líquido); o painel mostra o indicador
  "Sem líquido informado" com quantidade e valor dessas vendas.
- **Taxa de aprovação** = pagas ÷ (pagas + recusadas + falhas). Pendentes e canceladas ficam de fora.
- **Taxa de recusa** = (recusadas + falhas) ÷ o mesmo denominador.
- **% chargeback** e **% reembolso** = quantidade ÷ vendas pagas.
- **Compras novas x renovações x upgrades** (`tipoCobranca`): entre as vendas pagas, o painel mostra "Compras novas", "Renovações" e "Upgrades" (quantidade e valor bruto). Mesma regra do módulo de tráfego: **Compras novas = `NOVA_COMPRA` + vendas sem tipo** (o gateway não informou; o detalhe mostra "N sem tipo informado"). Assim Compras novas + Renovações + Upgrades = Faturamento bruto.
- **Assinatura** (`idAssinatura`, "ID da assinatura"): a compra nova e as renovações da mesma assinatura têm o mesmo valor (Hubla: `event.invoice.subscriptionId`; Stripe: id da subscription da invoice). Vazio = o gateway não informou; evento sem o dado nunca apaga o já gravado.
- **Ticket médio** = faturamento bruto ÷ vendas pagas.
- Os períodos usam o fuso do navegador; "Hoje" começa à meia‑noite, "7/30 dias" incluem hoje, "Este mês" começa no dia 1.

### Regras de atualização (idempotência)

- A venda é identificada por **gateway + ID no gateway** (`idExterno`). Reenvios do mesmo webhook atualizam a mesma venda.
- Webhooks podem chegar fora de ordem: um status de etapa anterior nunca sobrescreve um de etapa posterior
  (Pendente → Recusada/Falha → Aprovada/Cancelada → Reembolsada → Chargeback). Exceções explícitas: disputa ganha na
  Stripe (volta para Aprovada) e `PAYMENT_RESTORED` no Asaas.
- Só os campos presentes no evento são gravados (inclusive `tipoCobranca`: evento sem o dado não apaga o já gravado); um evento de reembolso não apaga cliente, UTMs etc.
- Todo webhook vira um *Evento de pagamento*, inclusive os ignorados (com o motivo em **Erro**), para auditoria.

## Endpoints

Base: `https://<seu-dominio>/s` (local: `http://localhost:3000/s`). Todos aceitam `POST` com JSON.

| Gateway | URL | Autenticação |
|---|---|---|
| Genérico / sistema próprio | `/s/vendas/webhook/generico` | Chave de API do IntegraCore: `Authorization: Bearer <API_KEY>` |
| Stripe | `/s/vendas/webhook/stripe` | Assinatura `Stripe-Signature` validada com `STRIPE_WEBHOOK_SECRET` |
| Mercado Pago | `/s/vendas/webhook/mercado-pago` | Os dados são buscados na API do MP com `MERCADO_PAGO_ACCESS_TOKEN`; `x-signature` validada se `MERCADO_PAGO_WEBHOOK_SECRET` estiver preenchida |
| Asaas | `/s/vendas/webhook/asaas` | Cabeçalho `asaas-access-token` = `ASAAS_WEBHOOK_TOKEN` |
| Pagar.me (API v5) | `/s/vendas/webhook/pagarme?token=<PAGARME_WEBHOOK_TOKEN>` | Token na URL (o IntegraCore não repassa o cabeçalho `Authorization` às rotas) |
| Hubla (webhooks v2) | `/s/vendas/webhook/hubla` | Cabeçalho `x-hubla-token` = `HUBLA_WEBHOOK_TOKEN` |

Respostas: `200` processado ou ignorado (o motivo vem em `mensagem` e fica no evento), `401` autenticação inválida,
`503` variável do gateway não configurada (o webhook é recusado — nunca aceito sem verificação), `500` erro ao gravar
(o gateway tenta de novo; o evento fica registrado com o erro).

### Como configurar cada gateway

**Hubla** — Integrações → Webhooks → novo webhook com a URL `/s/vendas/webhook/hubla`, eventos de **fatura**
(`invoice.created`, `invoice.payment_succeeded`, `invoice.payment_failed`, `invoice.expired`, `invoice.refunded`,
`invoice.status_updated`) e `refund_request.accepted`. Copie o *Token de Autenticação* (aba Autenticação) para
`HUBLA_WEBHOOK_TOKEN`. A venda usa o ID da fatura (`event.invoice.id`). Valor = `amount.totalCents`; líquido = o que vai
para o recebedor `seller`; taxa = o recebedor `platform` (Hubla); **repasses** = os demais recebedores (`partner` =
co-produtor, `affiliate` = afiliado). A venda guarda `valorRepasses` (soma dos repasses) e `divisaoResumo` ("Divisão do valor", texto simples como "Você (produtor): R$ 500,00 · Hubla (taxa): R$ 100,00 · Co-produtor Fulano: R$ 300,00"; valor desconhecido = "valor não informado"; é o que a página da venda mostra) e `repasses` ("Divisão do valor (dados)", JSON; o backfill também preenche `divisaoResumo` vazio. Era "Divisão do
valor": lista com papel, nome, identificador e valor de **todos** os recebedores, como a Hubla informou; o e-mail do recebedor **não** é guardado, por LGPD). Recebedor com valor inválido (negativo, fracionado ou maior que a fatura) não entra em nenhuma soma (líquido, taxa, repasses). As UTMs e o fbclid vêm de `invoice.paymentSession`
(a Hubla grava as UTMs do link que abriu o checkout). Status: criada = pendente, paga = aprovada, `payment_failed` =
recusada, `expired` (pix/boleto vencido) = cancelada, reembolsada ou reembolso aceito = reembolsada, `status_updated`
com `chargeback` = chargeback. **ID da assinatura** = `event.invoice.subscriptionId` (confirmado na API da Hubla, `get_sale`: `subscriptionId` na fatura; o mesmo em todas as faturas da assinatura). Recebedor terceiro (co-produtor/afiliado) com valor desconhecido faz `valorRepasses` ficar vazio (desconhecido), nunca 0. **Tipo de cobrança** = `event.invoice.type`: `sell` (compra inicial, único valor visto na conta real) = Compra nova; `renewal` = Renovação de assinatura; `upgrade` = Upgrade; `standalone` (cobrança avulsa sem checkout) ou qualquer outro valor = vazio. O sufixo "· renovação"/"· upgrade" na descrição continua. O teste da regra (`x-hubla-sandbox: true`) fica registrado como evento e não vira venda.

**Stripe** — Developers → Webhooks → *Add endpoint* → URL `/s/vendas/webhook/stripe`. Eventos:
`payment_intent.succeeded`, `payment_intent.payment_failed`, `payment_intent.processing`, `payment_intent.canceled`,
`charge.refunded`, `charge.dispute.created`, `charge.dispute.closed`. Copie o *Signing secret* (`whsec_...`) para
`STRIPE_WEBHOOK_SECRET`. A venda usa o ID do PaymentIntent (`pi_...`); reembolsos e disputas apontam para ele.
UTMs/cliente podem ir no `metadata` do PaymentIntent (`utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term`, `fbclid`, `cliente_nome`, `produto`).
**Tipo de cobrança** só é gravado se o payload trouxer `billing_reason` (no objeto ou na `invoice` expandida): `subscription_create` = Compra nova, `subscription_cycle` = Renovação, `subscription_update` = Upgrade. O PaymentIntent comum não traz isso (só o id da invoice); por isso, com `STRIPE_API_KEY`, no `payment_intent.succeeded` o app busca a invoice do pagamento (`utils/enriquecer-venda-stripe-com-taxa.util.ts`, `vendas-client/buscar-invoice-stripe.ts`): primeiro `GET /v1/invoice_payments?payment[type]=payment_intent&payment[payment_intent]=pi_...&expand[]=data.invoice` (API 2025-03-31 em diante), e, se falhar ou não achar, `charge.invoice` + `GET /v1/invoices/{id}` (API anterior). Lê `billing_reason` e a subscription (`subscription` ou `parent.subscription_details.subscription`), que viram o tipo e o `idAssinatura`. Falha em qualquer parte (sem chave, rede, HTTP, pagamento sem invoice): a venda é gravada sem tipo, e a busca da taxa segue independente. A chave restrita também precisa de leitura de Invoices. Reembolso parcial é registrado como evento ignorado (status mantido). A taxa da Stripe não vem no webhook: com
`STRIPE_API_KEY` configurada, no `payment_intent.succeeded` o app busca a charge (`latest_charge`) com
`balance_transaction` e grava líquido (`net`) e taxa (`fee`). Endpoints em versão da API anterior a 2022-11-15 mandam `charges.data[0]` em vez de `latest_charge`; o app usa o primeiro como alternativa. Sem a chave, falha de rede ou moeda do saldo diferente
da venda, líquido e taxa ficam vazios e a venda é gravada do mesmo jeito.

**Mercado Pago** — Suas integrações → aplicação → *Webhooks* → URL `/s/vendas/webhook/mercado-pago`, evento
**Pagamentos**. Coloque o *Access token* de produção em `MERCADO_PAGO_ACCESS_TOKEN` e, se quiser validar a assinatura,
a *assinatura secreta* em `MERCADO_PAGO_WEBHOOK_SECRET`. A notificação só traz o ID; o módulo busca o pagamento em
`GET https://api.mercadopago.com/v1/payments/{id}` (taxas = soma dos `fee_details` pagos pelo vendedor — itens com `fee_payer: "payer"`, como o `financing_fee` do parcelamento com juros, são do comprador e ficam de fora; líquido = `net_received_amount`).
Também aceita IPN antigo (`?topic=payment&id=...`). Status `in_mediation` é tratado como chargeback.

**Asaas** — Integrações → Webhooks → *Webhook para cobranças* → URL `/s/vendas/webhook/asaas`, defina um *Token de
autenticação* e copie o mesmo valor para `ASAAS_WEBHOOK_TOKEN`. Eventos tratados: `PAYMENT_CREATED`,
`PAYMENT_CONFIRMED`, `PAYMENT_RECEIVED`, `PAYMENT_RECEIVED_IN_CASH`, `PAYMENT_OVERDUE` (falha), `PAYMENT_REFUNDED`,
`PAYMENT_CHARGEBACK_REQUESTED`, `PAYMENT_CHARGEBACK_DISPUTE`, `PAYMENT_AWAITING_CHARGEBACK_REVERSAL`,
`PAYMENT_CREDIT_CARD_CAPTURE_REFUSED`, `PAYMENT_REPROVED_BY_RISK_ANALYSIS`, `PAYMENT_DELETED`, `PAYMENT_RESTORED` e
os de análise de risco/autorização (pendente). Taxa = `value − netValue`.

**Pagar.me (v5)** — Configurações → Webhooks → URL `/s/vendas/webhook/pagarme?token=<um segredo longo>` e o mesmo
segredo em `PAGARME_WEBHOOK_TOKEN`. Eventos: `charge.paid`, `charge.payment_failed` (transação `not_authorized`/`refused`
= recusa; demais = falha, motivo em `acquirer_message`), `charge.refunded`, `charge.chargedback`, `charge.pending`,
`charge.processing`, `charge.canceled`. Eventos `order.*` são ignorados (use os de cobrança).

## Formato JSON genérico

Para o sistema atual da IntegraCore (ou n8n/Zapier) enviar vendas diretamente. Crie uma chave em
*Configurações → APIs & Webhooks* do IntegraCore.

```bash
curl -X POST "https://<seu-dominio>/s/vendas/webhook/generico" \
  -H "Authorization: Bearer $INTEGRA_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "idExterno": "pedido-1234",
    "status": "APROVADA",
    "gateway": "OUTRO",
    "valor": 497.00,
    "valorLiquido": 472.20,
    "taxaGateway": 24.80,
    "moeda": "BRL",
    "descricao": "Mentoria em grupo",
    "metodoPagamento": "CARTAO_CREDITO",
    "parcelas": 3,
    "clienteNome": "Ana Souza",
    "clienteEmail": "ana@exemplo.com",
    "dataEvento": "2026-11-15T10:30:00-03:00",
    "motivoRecusa": null,
    "utmSource": "instagram",
    "utmMedium": "stories",
    "utmCampaign": "black-friday",
    "utmContent": "video-1__120244",
    "utmTerm": "publico-quente__120233",
    "fbclid": "IwAR...",
    "clienteTelefone": "+5511999999999",
    "tipo": "venda.aprovada"
  }'
```

| Campo | Obrigatório | Observação |
|---|---|---|
| `idExterno` | sim | ID único da cobrança no seu sistema/gateway (alias: `id`). Reenviar o mesmo ID atualiza a venda. |
| `status` | sim | `APROVADA`, `PENDENTE`, `RECUSADA`, `FALHA`, `REEMBOLSADA`, `CHARGEBACK`, `CANCELADA` (também aceita `paid`, `approved`, `refused`, `refunded`, `canceled`…). |
| `gateway` | não | `STRIPE`, `MERCADO_PAGO`, `ASAAS`, `PAGARME`, `MANUAL`, `OUTRO` (padrão `OUTRO`). Faz parte da chave da venda. |
| `valor`, `valorLiquido`, `taxaGateway` | não | Em **reais** (número ou texto `"497,00"`), não em centavos. |
| `moeda` | não | Padrão `BRL`. |
| `descricao` (ou `produto`) | não | Nome exibido da venda. |
| `metodoPagamento` | não | `PIX`, `CARTAO_CREDITO`, `BOLETO`, `OUTRO` (aceita `pix`, `credit_card`, `boleto`…). |
| `parcelas` | não | Inteiro. |
| `clienteNome`, `clienteEmail` | não | |
| `dataEvento` | não | ISO 8601 ou timestamp Unix. Padrão: momento do recebimento. |
| `motivoRecusa` | não | Motivo de recusa/falha/reembolso/chargeback. |
| `utmSource`, `utmMedium`, `utmCampaign`, `utmContent`, `utmTerm` | não | Ou `"utm": { "source", "medium", "campaign", "content", "term" }`. |
| `fbclid`, `clienteTelefone` | não | Clique do anúncio do Meta e telefone do cliente. |
| `idAssinatura` | não | ID da assinatura no gateway; compra nova e renovações da mesma assinatura usam o mesmo. |
| `tipoCobranca` | não | `NOVA_COMPRA`, `RENOVACAO` ou `UPGRADE` (aceita também "Compra nova", "Renovação de assinatura", `renovacao_assinatura`... sem diferenciar caixa, acento ou espaço). Outro valor ou ausente = não informado; nunca apaga o valor já gravado. |
| `tipo` | não | Rótulo do evento no log (padrão `venda.<status>`). |
| `forcarStatus` | não | `true` permite voltar o status (ex.: chargeback revertido). |

**Lote / importação de histórico:** envie um array, `{ "vendas": [...] }` ou `{ "eventos": [...] }` (até 100 por
requisição). Com `?formato=stripe|asaas|pagarme|mercado_pago|hubla` o mesmo endpoint autenticado aceita eventos no formato
do próprio gateway (para `mercado_pago`, o objeto de pagamento da API `v1/payments`), útil para reprocessar eventos
antigos sem assinatura.

### Backfill dos repasses da Hubla (vendas antigas)

O webhook antigo descartava co-produtor/afiliado, então vendas Hubla antigas estão sem `repasses`/`valorRepasses`.
A rota autenticada `POST /s/vendas/backfill/repasses-hubla` refaz isso a partir do payload do evento
`invoice.payment_succeeded` mais recente de cada venda (`eventoPagamento.payload`). Só preenche campo **vazio**; não muda
status, valor, líquido nem taxa; rodar de novo é seguro. O **padrão é simular** (só conta). Para gravar: `?simular=false`.
Também preenche o **tipo de cobrança** (`tipoCobranca`) e o **ID da assinatura** (`idAssinatura`) vazios, a partir de `invoice.type` e `invoice.subscriptionId`. Cada execução olha cerca de
500 vendas e para antes de ~240 s (o timeout da função é 300 s); se vier `possuiMais: true`, rode de novo passando `?apos=<proximoCursor>` (sem o cursor, recomeça do início). Ao estourar o tempo, o cursor é o do último item processado, então nenhuma venda é pulada.
Antes de gravar, a venda é relida: só os campos que um webhook gravou nesse meio-tempo são retirados; os demais continuam sendo gravados.
Resposta: `examinadas`, `preenchidas`, `jaPreenchidas`, `semEvento`, `semRecebedores`, `eventoInvalido`, `erros`.

```bash
curl -X POST "https://<seu-dominio>/s/vendas/backfill/repasses-hubla" -H "Authorization: Bearer $INTEGRA_API_KEY"            # simula
curl -X POST "https://<seu-dominio>/s/vendas/backfill/repasses-hubla?simular=false" -H "Authorization: Bearer $INTEGRA_API_KEY"  # grava
```

Núcleo puro (plano, remoção de campos já gravados, orçamento de tempo): `utils/planejar-backfill-repasses-hubla.util.ts`; varredura e gravação: `vendas-client/backfill-repasses-hubla.ts`.

## Variáveis do app

Declaradas em `constants/vendas-application-variables.ts` (o integrador junta em `applicationVariables`):

| Variável | Uso |
|---|---|
| `STRIPE_WEBHOOK_SECRET` | Segredo de assinatura do endpoint Stripe (`whsec_...`). |
| `STRIPE_API_KEY` | Opcional. Chave restrita só-leitura (Charges/PaymentIntents, Balance transactions e Invoices) para gravar a taxa e o líquido das vendas Stripe. |
| `MERCADO_PAGO_ACCESS_TOKEN` | Access token de produção do Mercado Pago (obrigatório para o endpoint MP). |
| `MERCADO_PAGO_WEBHOOK_SECRET` | Assinatura secreta das notificações (opcional, recomendado). |
| `ASAAS_WEBHOOK_TOKEN` | Token de autenticação do webhook Asaas. |
| `PAGARME_WEBHOOK_TOKEN` | Segredo usado em `?token=` na URL do webhook Pagar.me. |
| `HUBLA_WEBHOOK_TOKEN` | Token de autenticação do webhook na Hubla (cabeçalho `x-hubla-token`). |

Todas são secretas. Sem a variável de um gateway, o endpoint dele responde `503` e não grava nada.

## Dependências

Nenhuma dependência npm nova.

## Estrutura

- `objects/`, `fields/` — Venda, Evento de pagamento e a relação entre eles.
- `logic-functions/webhook-*.logic-function.ts` — uma rota por gateway (só autenticação + orquestração).
- `utils/` — adaptadores puros por gateway (`normalizar-evento-stripe`, `normalizar-pagamento-mercado-pago`,
  `normalizar-evento-asaas`, `normalizar-evento-pagarme`, `normalizar-webhook-generico`), verificação de assinatura,
  regras de status/gravação e métricas. Cada um tem teste em `utils/__tests__/`.
- `vendas-client/` — gravação no IntegraCore (upsert da venda, log do evento), busca no Mercado Pago, leitura do painel.
- `front-components/painel-vendas.front-component.tsx`, `page-layouts/painel-vendas.page-layout.ts` — Painel de Vendas.
