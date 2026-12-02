import {
  defineField,
  FieldType,
  STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS,
} from 'integra-sdk/define';

import { CRM_FUNIS_IDS } from 'src/modules/trafego/constants/crm-funis-ids';

export default defineField({
  universalIdentifier: CRM_FUNIS_IDS.pessoa.primeiraUtmSource,
  objectUniversalIdentifier: STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.person.universalIdentifier,
  type: FieldType.TEXT,
  name: 'primeiraUtmSource',
  label: 'Primeira origem: site ou rede',
  description: 'utm_source do primeiro contato',
  icon: 'IconWorld',
  isNullable: true,
});
