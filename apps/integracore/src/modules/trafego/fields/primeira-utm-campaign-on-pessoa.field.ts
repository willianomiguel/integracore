import {
  defineField,
  FieldType,
  STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS,
} from 'integra-sdk/define';

import { CRM_FUNIS_IDS } from 'src/modules/trafego/constants/crm-funis-ids';

export default defineField({
  universalIdentifier: CRM_FUNIS_IDS.pessoa.primeiraUtmCampaign,
  objectUniversalIdentifier: STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.person.universalIdentifier,
  type: FieldType.TEXT,
  name: 'primeiraUtmCampaign',
  label: 'Primeira origem: campanha',
  description: 'utm_campaign do primeiro contato',
  icon: 'IconTargetArrow',
  isNullable: true,
});
