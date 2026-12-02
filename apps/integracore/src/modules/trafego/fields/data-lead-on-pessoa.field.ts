import {
  defineField,
  FieldType,
  STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS,
} from 'integra-sdk/define';

import { CRM_FUNIS_IDS } from 'src/modules/trafego/constants/crm-funis-ids';

export default defineField({
  universalIdentifier: CRM_FUNIS_IDS.pessoa.dataLead,
  objectUniversalIdentifier: STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.person.universalIdentifier,
  type: FieldType.DATE_TIME,
  name: 'dataLead',
  label: 'Virou lead em',
  description: 'Primeira vez que a pessoa deixou contato (cadastro, formulário, WhatsApp ou compra)',
  icon: 'IconUserPlus',
  isNullable: true,
});
