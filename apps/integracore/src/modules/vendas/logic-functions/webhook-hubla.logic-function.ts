import { defineLogicFunction } from 'integra-sdk/define';
import { type RoutePayload } from 'integra-sdk/logic-function';

import { VENDAS_IDS } from 'src/modules/vendas/constants/vendas-universal-identifiers';
import { compararSegredo } from 'src/modules/vendas/utils/comparar-segredo.util';
import { normalizarEventoHubla } from 'src/modules/vendas/utils/normalizar-evento-hubla.util';
import { respostaJson } from 'src/modules/vendas/utils/resposta-json.util';
import { processarEventoPagamento } from 'src/modules/vendas/vendas-client/processar-evento-pagamento';

const handler = async (event: RoutePayload) => {
  const token = process.env.HUBLA_WEBHOOK_TOKEN;

  if (!token) {
    return respostaJson(503, { erro: 'Configure a variável HUBLA_WEBHOOK_TOKEN no app.' });
  }

  if (!compararSegredo(event.headers['x-hubla-token'], token)) {
    return respostaJson(401, { erro: 'Token do webhook Hubla inválido.' });
  }

  // O teste da regra na Hubla manda x-hubla-sandbox: true. Fica registrado, mas não vira venda.
  const sandbox = event.headers['x-hubla-sandbox'] === 'true';
  const resultado = await processarEventoPagamento({
    gateway: 'HUBLA',
    payload: event.body,
    normalizar: () => {
      const normalizado = normalizarEventoHubla(event.body);

      return sandbox
        ? {
            tipo: 'IGNORADO',
            tipoEvento: normalizado.tipoEvento,
            idExterno: normalizado.tipo === 'VENDA' ? normalizado.venda.idExterno : normalizado.idExterno,
            motivo: 'Teste da Hubla (x-hubla-sandbox): recebido, não grava venda',
          }
        : normalizado;
    },
  });

  // A Hubla só reenvia em 5xx, então erro ao gravar responde 500.
  return respostaJson(resultado.ok ? 200 : 500, resultado);
};

export default defineLogicFunction({
  universalIdentifier: VENDAS_IDS.logicFunctions.webhookHubla,
  name: 'vendas-webhook-hubla',
  description: 'Recebe os webhooks de fatura da Hubla (v2) e registra a venda correspondente com a origem (UTMs).',
  timeoutSeconds: 30,
  handler,
  httpRouteTriggerSettings: {
    path: '/vendas/webhook/hubla',
    httpMethod: 'POST',
    isAuthRequired: false,
    forwardedRequestHeaders: ['x-hubla-token', 'x-hubla-sandbox'],
  },
});
