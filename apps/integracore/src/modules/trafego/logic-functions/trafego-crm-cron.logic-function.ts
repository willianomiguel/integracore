import { defineLogicFunction } from 'integra-sdk/define';

import { CRM_FUNIS_IDS } from 'src/modules/trafego/constants/crm-funis-ids';
import { sincronizarCrmVendas } from 'src/modules/trafego/services/sincronizar-crm-vendas.service';

// Rede de segurança: de hora em hora liga às pessoas as vendas que ficaram sem pessoa (inclui o histórico).
export const crmCronHandler = async () => sincronizarCrmVendas();

export default defineLogicFunction({
  universalIdentifier: CRM_FUNIS_IDS.logicFunctions.crmCron,
  name: 'trafego-crm-cron',
  description: 'De hora em hora, liga às pessoas do CRM as vendas que ainda estão sem pessoa.',
  timeoutSeconds: 300,
  handler: crmCronHandler,
  cronTriggerSettings: { pattern: '41 * * * *' },
});
