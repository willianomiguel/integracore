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

// Lado da pessoa da relação venda.pessoa.
export default defineField({
  universalIdentifier: R.vendasOnPessoa,
  objectUniversalIdentifier: PESSOA,
  type: FieldType.RELATION,
  name: 'vendas',
  label: 'Vendas',
  description: 'Cobranças desta pessoa',
  icon: 'IconReceipt2',
  relationTargetObjectMetadataUniversalIdentifier: OBJECTS.venda.universalIdentifier,
  relationTargetFieldMetadataUniversalIdentifier: R.pessoaOnVenda,
  universalSettings: {
    relationType: RelationType.ONE_TO_MANY,
  },
});
