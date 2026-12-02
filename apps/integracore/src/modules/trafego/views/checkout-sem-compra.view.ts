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
  ['0f7b899f-5f68-48cd-84bc-20bbb9de10cb', PESSOA.fields.name.universalIdentifier, 200],
  ['eb2764e5-6451-4ea2-af2e-7dd68c2d2e19', P.etapaFunil, 150],
  ['2d22d3c0-a509-4c1f-99b9-0a54a3c612b4', PESSOA.fields.emails.universalIdentifier, 220],
  ['f6a173b3-be99-4c2a-998c-fe1c40100600', PESSOA.fields.phones.universalIdentifier, 160],
  ['2e90c8a5-aac5-4bf0-9dd0-e69b01ac4f27', R.campanhaOnPessoa, 200],
  ['293ec11e-1fb1-4580-a72e-2307dadb6e42', P.primeiraUtmSource, 140],
  ['5ff941d1-11bb-466b-a00f-06f756fafc36', P.primeiraUtmCampaign, 200],
  ['63de0a39-19b8-46fd-92e0-dce090a0ae6e', P.ultimaUtmCampaign, 200],
  ['90a3b10b-8ffc-4571-ac65-5695d29dcd7b', P.dataLead, 150],
  ['0d58bbea-4bfd-43de-8a8d-ee8cc2006cae', P.dataCheckout, 150],
  ['7f7891c8-6c66-4526-852d-a8090d217a9b', P.dataCliente, 150],
];

// Quem abriu o checkout ou tentou pagar e ainda não tem pagamento aprovado: lista para recuperar.
export default defineView({
  universalIdentifier: CRM_FUNIS_IDS.views.checkoutSemCompra,
  name: 'Abriu checkout e não pagou',
  objectUniversalIdentifier: PESSOA.universalIdentifier,
  type: ViewType.TABLE,
  icon: 'IconShoppingCartX',
  position: 21,
  fields: CAMPOS.map(([universalIdentifier, fieldMetadataUniversalIdentifier, size], position) => ({
    universalIdentifier,
    fieldMetadataUniversalIdentifier,
    position,
    isVisible: true,
    size,
  })),
  filters: [
    {
      universalIdentifier: '5b629892-fbdb-4f5b-a075-a2a4320b69db',
      fieldMetadataUniversalIdentifier: P.etapaFunil,
      operand: ViewFilterOperand.IS,
      value: ['CHECKOUT'],
    },
  ],
  sorts: [
    { universalIdentifier: 'aee3d9d0-dadc-4244-a63b-43e2f8366738', fieldMetadataUniversalIdentifier: P.dataCheckout, direction: ViewSortDirection.DESC },
  ],
});
