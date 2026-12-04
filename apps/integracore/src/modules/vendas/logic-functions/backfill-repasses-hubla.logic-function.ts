import { defineLogicFunction, type RoutePayload } from 'integra-sdk/define';

import { VENDAS_IDS } from 'src/modules/vendas/constants/vendas-universal-identifiers';
import { mensagemDeErro } from 'src/modules/vendas/utils/mensagem-de-erro.util';
import { respostaJson } from 'src/modules/vendas/utils/resposta-json.util';
import { backfillRepassesHubla } from 'src/modules/vendas/vendas-client/backfill-repasses-hubla';

// POST /s/vendas/backfill/repasses-hubla?simular=true|false&apos=<cursor> (só com login). O padrão é SIMULAR:
// só grava com ?simular=false explícito. Com possuiMais=true, rode de novo com ?apos=<proximoCursor>.
export const backfillRepassesHublaHandler = async (event: RoutePayload) => {
  if (!event.userWorkspaceId) {
    return respostaJson(401, { ok: false, erro: 'Entre no sistema para rodar o backfill.' });
  }

  const simular = event.queryStringParameters?.simular !== 'false';
  const apos = event.queryStringParameters?.apos;

  try {
    return respostaJson(200, { ok: true, ...(await backfillRepassesHubla({ simular, apos })) });
  } catch (erro) {
    console.error(`[vendas-backfill-repasses] ${mensagemDeErro(erro)}`);

    return respostaJson(500, { ok: false, erro: 'Falha ao rodar o backfill; veja o log do servidor.' });
  }
};

export default defineLogicFunction({
  universalIdentifier: VENDAS_IDS.logicFunctions.backfillRepassesHubla,
  name: 'vendas-backfill-repasses-hubla',
  description:
    'Preenche repasses e valorRepasses das vendas Hubla antigas a partir do evento aprovado gravado. Só campo vazio; modo simular por padrão.',
  timeoutSeconds: 300,
  handler: backfillRepassesHublaHandler,
  httpRouteTriggerSettings: {
    path: '/vendas/backfill/repasses-hubla',
    httpMethod: 'POST',
    isAuthRequired: true,
  },
});
