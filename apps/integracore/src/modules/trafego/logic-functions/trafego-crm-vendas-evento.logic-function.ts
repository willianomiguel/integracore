import { defineLogicFunction } from 'integra-sdk/define';

import { OBJECTS } from 'src/modules/shared/constants/objects';
import { CRM_FUNIS_IDS } from 'src/modules/trafego/constants/crm-funis-ids';
import { sincronizarCrmVendas } from 'src/modules/trafego/services/sincronizar-crm-vendas.service';
import { extrairIdsVendasCrm } from 'src/modules/trafego/utils/extrair-ids-vendas-crm.util';

// Venda nova ou com status novo → liga à pessoa do mesmo e-mail e atualiza a etapa do funil dela.
export const crmVendasEventoHandler = async (payload: unknown) =>
  sincronizarCrmVendas(extrairIdsVendasCrm(payload));

export default defineLogicFunction({
  universalIdentifier: CRM_FUNIS_IDS.logicFunctions.crmVendasEvento,
  name: 'trafego-crm-vendas-evento',
  description:
    'Liga cada venda à Pessoa do mesmo e-mail (cria se não existir) e recalcula a etapa do funil e a origem da pessoa.',
  timeoutSeconds: 120,
  handler: crmVendasEventoHandler,
  eventTriggerSettings: {
    on: 'recordEvent',
    objectUniversalIdentifier: OBJECTS.venda.universalIdentifier,
    action: '*',
    batchMode: true,
  },
});
