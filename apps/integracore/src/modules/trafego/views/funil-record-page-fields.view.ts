import { defineView, ViewType } from 'integra-sdk/define';

import { OBJECTS } from 'src/modules/shared/constants/objects';
import { CRM_FUNIS_IDS } from 'src/modules/trafego/constants/crm-funis-ids';

const F = CRM_FUNIS_IDS.funil;

const CAMPOS: Array<[string, string]> = [
  ['d806c60d-d7c2-437f-9b4a-e39500e0f07f', F.nome],
  ['083323c8-5e60-4984-9596-4e86a76c357a', F.status],
  ['6f57687a-b62d-45a9-b031-6f7ec19ea911', F.descricao],
  ['e9c789e5-6cb6-4b08-a11f-38dee6cf804e', F.dataInicio],
  ['f573e925-85cf-4838-9716-17e9fa7e58a8', F.dataFim],
  ['cf2ccd34-be63-4c98-ae34-139bd9d19dcb', CRM_FUNIS_IDS.relacoes.campanhasOnFunil],
];

export default defineView({
  universalIdentifier: CRM_FUNIS_IDS.views.funilRecordFields,
  name: 'Campos do funil',
  objectUniversalIdentifier: OBJECTS.funil.universalIdentifier,
  type: ViewType.FIELDS_WIDGET,
  icon: 'IconListDetails',
  position: 0,
  fields: CAMPOS.map(([universalIdentifier, fieldMetadataUniversalIdentifier], position) => ({
    universalIdentifier,
    fieldMetadataUniversalIdentifier,
    position,
    isVisible: true,
    size: 200,
  })),
});
