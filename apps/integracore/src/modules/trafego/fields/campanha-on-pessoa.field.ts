import {
  defineField,
  FieldType,
  OnDeleteAction,
  RelationType,
  STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS,
} from 'integra-sdk/define';

import { OBJECTS } from 'src/modules/shared/constants/objects';
import { CRM_FUNIS_IDS } from 'src/modules/trafego/constants/crm-funis-ids';

const R = CRM_FUNIS_IDS.relacoes;
const PESSOA = STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.person.universalIdentifier;

// Relação pessoa.campanhaOrigem ↔ campanha.pessoas — campanha do primeiro contato (aquisição).
export default defineField({
  universalIdentifier: R.campanhaOnPessoa,
  objectUniversalIdentifier: PESSOA,
  type: FieldType.RELATION,
  name: 'campanhaOrigem',
  label: 'Campanha de origem',
  description: 'Campanha do primeiro contato, pelo utm_campaign',
  icon: 'IconSpeakerphone',
  isNullable: true,
  relationTargetObjectMetadataUniversalIdentifier: OBJECTS.campanha.universalIdentifier,
  relationTargetFieldMetadataUniversalIdentifier: R.pessoasOnCampanha,
  universalSettings: {
    relationType: RelationType.MANY_TO_ONE,
    onDelete: OnDeleteAction.SET_NULL,
    joinColumnName: 'campanhaOrigemId',
  },
});
