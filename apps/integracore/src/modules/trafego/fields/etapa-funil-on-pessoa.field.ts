import {
  defineField,
  FieldType,
  STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS,
} from 'integra-sdk/define';

import { CRM_FUNIS_IDS } from 'src/modules/trafego/constants/crm-funis-ids';
import { ETAPA_FUNIL_OPCOES } from 'src/modules/trafego/constants/etapa-funil-opcoes';

// Calculada pelo app a partir das vendas e dos contatos da pessoa (não editar à mão).
export default defineField({
  universalIdentifier: CRM_FUNIS_IDS.pessoa.etapaFunil,
  objectUniversalIdentifier: STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.person.universalIdentifier,
  type: FieldType.SELECT,
  name: 'etapaFunil',
  label: 'Etapa do funil',
  description: 'Lead, Iniciou checkout, Cliente ou Reembolsado. Atualizada sozinha quando chega uma venda ou um cadastro novo.',
  icon: 'IconFilter',
  isNullable: true,
  options: [...ETAPA_FUNIL_OPCOES],
});
