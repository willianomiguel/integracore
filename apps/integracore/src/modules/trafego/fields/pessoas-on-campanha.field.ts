import {
  defineField,
  FieldType,
  RelationType,
  STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS,
} from 'integra-sdk/define';

import { OBJECTS } from 'src/modules/shared/constants/objects';
import { CRM_FUNIS_IDS } from 'src/modules/trafego/constants/crm-funis-ids';

const R = CRM_FUNIS_IDS.relacoes;
const PESSOA = STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.person.universalIdentifier;

// Lado da campanha da relação pessoa.campanhaOrigem.
export default defineField({
  universalIdentifier: R.pessoasOnCampanha,
  objectUniversalIdentifier: OBJECTS.campanha.universalIdentifier,
  type: FieldType.RELATION,
  name: 'pessoas',
  label: 'Leads',
  description: 'Pessoas que chegaram por esta campanha',
  icon: 'IconUsers',
  relationTargetObjectMetadataUniversalIdentifier: PESSOA,
  relationTargetFieldMetadataUniversalIdentifier: R.campanhaOnPessoa,
  universalSettings: {
    relationType: RelationType.ONE_TO_MANY,
  },
});
