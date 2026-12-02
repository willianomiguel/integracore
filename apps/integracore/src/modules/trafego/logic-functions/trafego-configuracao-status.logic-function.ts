import { defineLogicFunction } from 'integra-sdk/define';
import { Response } from 'integra-sdk/logic-function';

import { CONFIGURACAO_IDS, ROTA_CONFIGURACAO_STATUS } from 'src/modules/trafego/constants/configuracao-ids';
import { carregarStatusConfiguracao } from 'src/modules/trafego/services/status-configuracao.service';

// GET /s/trafego/configuracao/status — estado de cada passo da tela "Configurar tráfego" (só com login).
export const configuracaoStatusHandler = async () => {
  try {
    return new Response({ ok: true, status: await carregarStatusConfiguracao() });
  } catch (erro) {
    console.error('trafego-configuracao-status:', erro instanceof Error ? erro.message : String(erro));

    return new Response({ ok: false, erro: 'Não foi possível conferir as conexões.' }, { status: 500 });
  }
};

export default defineLogicFunction({
  universalIdentifier: CONFIGURACAO_IDS.statusLogicFunction,
  name: 'trafego-configuracao-status',
  description: 'Diz se cada integração do tráfego (Hubla, Meta Ads, leads, UTMs, funis) está configurada e recebendo dados.',
  timeoutSeconds: 30,
  handler: configuracaoStatusHandler,
  httpRouteTriggerSettings: {
    path: ROTA_CONFIGURACAO_STATUS,
    httpMethod: 'GET',
    isAuthRequired: true,
  },
});
