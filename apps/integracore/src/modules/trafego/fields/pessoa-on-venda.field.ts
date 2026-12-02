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

// Relação venda.pessoa ↔ pessoa.vendas — dono: módulo trafego (CRM).
export default defineField({
  universalIdentifier: R.pessoaOnVenda,
  objectUniversalIdentifier: OBJECTS.venda.universalIdentifier,
  type: FieldType.RELATION,
  name: 'pessoa',
  label: 'Pessoa',
  description: 'Cliente no CRM (ligado pelo e-mail da venda)',
  icon: 'IconUser',
  isNullable: true,
  relationTargetObjectMetadataUniversalIdentifier: PESSOA,
  relationTargetFieldMetadataUniversalIdentifier: R.vendasOnPessoa,
  universalSettings: {
    relationType: RelationType.MANY_TO_ONE,
    onDelete: OnDeleteAction.SET_NULL,
    joinColumnName: 'pessoaId',
  },
});
