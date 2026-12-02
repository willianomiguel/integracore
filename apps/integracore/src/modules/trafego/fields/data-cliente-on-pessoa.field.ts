import {
  defineField,
  FieldType,
  STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS,
} from 'integra-sdk/define';

import { CRM_FUNIS_IDS } from 'src/modules/trafego/constants/crm-funis-ids';

export default defineField({
  universalIdentifier: CRM_FUNIS_IDS.pessoa.dataCliente,
  objectUniversalIdentifier: STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.person.universalIdentifier,
  type: FieldType.DATE_TIME,
  name: 'dataCliente',
  label: 'Virou cliente em',
  description: 'Data do primeiro pagamento aprovado',
  icon: 'IconUserCheck',
  isNullable: true,
});
