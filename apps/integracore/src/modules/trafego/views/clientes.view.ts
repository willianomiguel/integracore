import {
  defineView,
  STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS,
  ViewFilterOperand,
  ViewSortDirection,
  ViewType,
} from 'integra-sdk/define';

import { CRM_FUNIS_IDS } from 'src/modules/trafego/constants/crm-funis-ids';

const PESSOA = STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.person;
const P = CRM_FUNIS_IDS.pessoa;
const R = CRM_FUNIS_IDS.relacoes;

const CAMPOS: Array<[string, string, number]> = [
  ['20451705-14c9-401b-9242-b7edb8d6315a', PESSOA.fields.name.universalIdentifier, 200],
  ['9ba1fcd7-7560-4dbf-beea-63e112a171ff', P.etapaFunil, 150],
  ['a8538f5b-a807-4606-bb3a-090e24ae1f6e', PESSOA.fields.emails.universalIdentifier, 220],
  ['679f5a0b-52ba-4a47-a838-944760411656', PESSOA.fields.phones.universalIdentifier, 160],
  ['2e755758-f83f-4c57-910b-05a8cab89608', R.campanhaOnPessoa, 200],
  ['db93dbc1-5d8d-4143-87fb-19e4a14d769d', P.primeiraUtmSource, 140],
  ['f13e70ad-52ed-47f8-8650-1318f833cc2d', P.primeiraUtmCampaign, 200],
  ['98b1622c-2cca-40ff-94b1-ecd69bae5207', P.ultimaUtmCampaign, 200],
  ['e40e92c6-251d-4084-9216-fe8bc7ae118b', P.dataLead, 150],
  ['a97d5c11-8ba4-44e2-8e47-41ae743fbcb5', P.dataCheckout, 150],
  ['7f0f423b-901a-4cda-95cc-e0eb52e6782b', P.dataCliente, 150],
];

// Pessoas com pagamento aprovado, das mais recentes para as mais antigas.
export default defineView({
  universalIdentifier: CRM_FUNIS_IDS.views.clientes,
  name: 'Clientes',
  objectUniversalIdentifier: PESSOA.universalIdentifier,
  type: ViewType.TABLE,
  icon: 'IconUserCheck',
  position: 22,
  fields: CAMPOS.map(([universalIdentifier, fieldMetadataUniversalIdentifier, size], position) => ({
    universalIdentifier,
    fieldMetadataUniversalIdentifier,
    position,
    isVisible: true,
    size,
  })),
  filters: [
    {
      universalIdentifier: '6467e2b6-5f18-41b3-8e31-aad331019125',
      fieldMetadataUniversalIdentifier: P.etapaFunil,
      operand: ViewFilterOperand.IS,
      value: ['CLIENTE'],
    },
  ],
  sorts: [
    { universalIdentifier: '29904645-8504-4dce-97d6-50c9f7457352', fieldMetadataUniversalIdentifier: P.dataCliente, direction: ViewSortDirection.DESC },
  ],
});
