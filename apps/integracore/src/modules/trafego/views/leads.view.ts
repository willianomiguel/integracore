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
  ['08654af9-b17f-4a47-bde9-0fc56f98f57c', PESSOA.fields.name.universalIdentifier, 200],
  ['8ccfcd1a-b75e-484f-b21b-ac887590b4d3', P.etapaFunil, 150],
  ['3c92d9aa-a139-4e3b-994b-e570628f47b7', PESSOA.fields.emails.universalIdentifier, 220],
  ['d151fd69-9b50-4b04-ac10-6c3c2608af3d', PESSOA.fields.phones.universalIdentifier, 160],
  ['2eda78e3-c8a3-4eb5-bf88-85a88a47ae04', R.campanhaOnPessoa, 200],
  ['27a820ff-9c0f-4052-a31d-ad3791eb7e2f', P.primeiraUtmSource, 140],
  ['a3af517b-a0bb-4e75-9da9-0f9da65affab', P.primeiraUtmCampaign, 200],
  ['bf9c8aa7-332a-4f9a-9687-f713f6716301', P.ultimaUtmCampaign, 200],
  ['e574565d-9c2d-420e-8927-ef225a34bf97', P.dataLead, 150],
  ['8b13fdc1-eccd-40ae-a324-0d8ab1c6a985', P.dataCheckout, 150],
  ['8a1e09c7-a5f4-4285-bd55-58b271b38c4b', P.dataCliente, 150],
];

// Todas as pessoas que entraram no funil (têm etapa), as mais recentes primeiro.
export default defineView({
  universalIdentifier: CRM_FUNIS_IDS.views.leads,
  name: 'Pessoas do funil',
  objectUniversalIdentifier: PESSOA.universalIdentifier,
  type: ViewType.TABLE,
  icon: 'IconUsers',
  position: 20,
  fields: CAMPOS.map(([universalIdentifier, fieldMetadataUniversalIdentifier, size], position) => ({
    universalIdentifier,
    fieldMetadataUniversalIdentifier,
    position,
    isVisible: true,
    size,
  })),
  filters: [
    {
      universalIdentifier: 'f9417ae7-961e-46fa-9833-5a4830c36065',
      fieldMetadataUniversalIdentifier: P.etapaFunil,
      operand: ViewFilterOperand.IS_NOT_EMPTY,
      value: '',
    },
  ],
  sorts: [
    { universalIdentifier: 'e60ef0ca-8b79-4521-b02b-d15abe545f2a', fieldMetadataUniversalIdentifier: P.dataLead, direction: ViewSortDirection.DESC },
  ],
});
