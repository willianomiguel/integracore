import {
  defineField,
  FieldType,
  RelationType,
} from 'integra-sdk/define';

import { OBJECTS } from 'src/modules/shared/constants/objects';
import { CRM_FUNIS_IDS } from 'src/modules/trafego/constants/crm-funis-ids';

const R = CRM_FUNIS_IDS.relacoes;

// Lado do funil da relação campanha.funil.
export default defineField({
  universalIdentifier: R.campanhasOnFunil,
  objectUniversalIdentifier: OBJECTS.funil.universalIdentifier,
  type: FieldType.RELATION,
  name: 'campanhas',
  label: 'Campanhas',
  description: 'Campanhas que alimentam este funil',
  icon: 'IconSpeakerphone',
  relationTargetObjectMetadataUniversalIdentifier: OBJECTS.campanha.universalIdentifier,
  relationTargetFieldMetadataUniversalIdentifier: R.funilOnCampanha,
  universalSettings: {
    relationType: RelationType.ONE_TO_MANY,
  },
});
