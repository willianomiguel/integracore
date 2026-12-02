import { CRM_FUNIS_IDS } from 'src/modules/trafego/constants/crm-funis-ids';

const O = CRM_FUNIS_IDS.opcoesEtapa;

// Etapas do funil da pessoa. A ordem é a do funil: lead → checkout → cliente → reembolsado.
export const ETAPA_FUNIL_OPCOES = [
  { id: O.LEAD, value: 'LEAD', label: 'Lead', position: 0, color: 'sky' },
  { id: O.CHECKOUT, value: 'CHECKOUT', label: 'Iniciou checkout', position: 1, color: 'yellow' },
  { id: O.CLIENTE, value: 'CLIENTE', label: 'Cliente', position: 2, color: 'green' },
  { id: O.REEMBOLSADO, value: 'REEMBOLSADO', label: 'Reembolsado', position: 3, color: 'red' },
] as const;
