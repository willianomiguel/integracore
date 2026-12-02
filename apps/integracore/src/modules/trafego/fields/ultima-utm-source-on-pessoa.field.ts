import {
  defineField,
  FieldType,
  STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS,
} from 'integra-sdk/define';

import { CRM_FUNIS_IDS } from 'src/modules/trafego/constants/crm-funis-ids';

export default defineField({
  universalIdentifier: CRM_FUNIS_IDS.pessoa.ultimaUtmSource,
  objectUniversalIdentifier: STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.person.universalIdentifier,
  type: FieldType.TEXT,
  name: 'ultimaUtmSource',
  label: 'Última origem: site ou rede',
  description: 'utm_source do contato mais recente',
  icon: 'IconWorld',
  isNullable: true,
});
