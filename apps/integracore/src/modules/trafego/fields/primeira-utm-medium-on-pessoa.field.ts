import {
  defineField,
  FieldType,
  STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS,
} from 'integra-sdk/define';

import { CRM_FUNIS_IDS } from 'src/modules/trafego/constants/crm-funis-ids';

export default defineField({
  universalIdentifier: CRM_FUNIS_IDS.pessoa.primeiraUtmMedium,
  objectUniversalIdentifier: STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.person.universalIdentifier,
  type: FieldType.TEXT,
  name: 'primeiraUtmMedium',
  label: 'Primeira origem: tipo de tráfego',
  description: 'utm_medium do primeiro contato',
  icon: 'IconSpeakerphone',
  isNullable: true,
});
