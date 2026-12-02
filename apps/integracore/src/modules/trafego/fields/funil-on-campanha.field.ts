import {
  defineField,
  FieldType,
  OnDeleteAction,
  RelationType,
} from 'integra-sdk/define';

import { OBJECTS } from 'src/modules/shared/constants/objects';
import { CRM_FUNIS_IDS } from 'src/modules/trafego/constants/crm-funis-ids';

const R = CRM_FUNIS_IDS.relacoes;

// Relação campanha.funil ↔ funil.campanhas — dono: módulo trafego.
export default defineField({
  universalIdentifier: R.funilOnCampanha,
  objectUniversalIdentifier: OBJECTS.campanha.universalIdentifier,
  type: FieldType.RELATION,
  name: 'funil',
  label: 'Funil',
  description: 'Funil do qual esta campanha faz parte',
  icon: 'IconFilter',
  isNullable: true,
  relationTargetObjectMetadataUniversalIdentifier: OBJECTS.funil.universalIdentifier,
  relationTargetFieldMetadataUniversalIdentifier: R.campanhasOnFunil,
  universalSettings: {
    relationType: RelationType.MANY_TO_ONE,
    onDelete: OnDeleteAction.SET_NULL,
    joinColumnName: 'funilId',
  },
});
