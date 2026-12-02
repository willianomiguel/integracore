import { defineView, ViewType } from 'integra-sdk/define';

import { OBJECTS } from 'src/modules/shared/constants/objects';
import { CRM_FUNIS_IDS } from 'src/modules/trafego/constants/crm-funis-ids';

const F = CRM_FUNIS_IDS.funil;

const CAMPOS: Array<[string, string, number]> = [
  ['1019f76d-69d5-4a34-ba7a-6dd98d9543ac', F.nome, 240],
  ['966ad3e6-63c3-4c47-b909-2dbfae20d5c3', F.status, 120],
  ['87b7c505-093b-441e-b23c-c753ff57cbcc', F.descricao, 220],
  ['c2d4636e-7dfb-447e-a64b-396b99ba5988', CRM_FUNIS_IDS.relacoes.campanhasOnFunil, 240],
  ['6add38f0-b42b-4d94-8669-4a25b6cca816', F.dataInicio, 130],
  ['b1e9e091-6671-462a-94c9-f155c4ff81ad', F.dataFim, 130],
];

export default defineView({
  universalIdentifier: CRM_FUNIS_IDS.views.funisTodos,
  name: 'Todos os funis',
  objectUniversalIdentifier: OBJECTS.funil.universalIdentifier,
  type: ViewType.TABLE,
  icon: 'IconFilter',
  position: 0,
  fields: CAMPOS.map(([universalIdentifier, fieldMetadataUniversalIdentifier, size], position) => ({
    universalIdentifier,
    fieldMetadataUniversalIdentifier,
    position,
    isVisible: true,
    size,
  })),
});
