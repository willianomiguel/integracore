// IDs universais do CRM de leads e dos funis (módulo tráfego). NUNCA altere um ID depois do primeiro sync.

export const CRM_FUNIS_IDS = {
  pessoa: {
    etapaFunil: '186f2304-c735-4f99-9618-8daf1ebcf3f8',
    dataLead: '62fd2ce2-4eb5-40ac-9293-bdd031f86a73',
    dataCheckout: 'b55fd7a4-680c-45eb-b300-16f7d54a5941',
    dataCliente: 'b0e2462f-bd86-42d5-88be-7ed7db48c553',
    primeiraUtmSource: '7975cf17-65ab-4fba-ad9b-76257d39f4b8',
    primeiraUtmMedium: 'c0434fa0-a1f9-44e4-8886-fc0ac34289bf',
    primeiraUtmCampaign: 'a39a8e96-741b-4bf9-93a6-8b4e551f1798',
    primeiraUtmContent: 'bf194e70-1c68-4f2b-bed3-55a181b972b7',
    ultimaUtmSource: 'cde6fe9a-c12c-42f1-a6f4-6e4eb596fd84',
    ultimaUtmMedium: '163d2da0-b346-4937-827d-f1a33e1db80b',
    ultimaUtmCampaign: '9b4198bd-f2ff-4b03-ab43-b4288220d753',
    ultimaUtmContent: 'e2d0cd73-a437-4d7c-af8b-3e0b216ddcbe',
  },
  relacoes: {
    pessoaOnVenda: '6e4718d1-3537-44a7-b719-08f863edd426',
    vendasOnPessoa: 'a5981324-1408-45fa-aabc-1f54617a6cb7',
    campanhaOnPessoa: 'c06f6d99-b18d-484b-ab10-ddd96e304aeb',
    pessoasOnCampanha: '20c1ce11-be94-4ab8-a3b7-2991f9e4f868',
    funilOnCampanha: '690c5115-3343-47cf-8ca3-429f181a221b',
    campanhasOnFunil: 'e1bf739f-7cf5-4da0-a0e3-d2ba98557aee',
  },
  funil: {
    nome: 'c7116023-7c7f-4138-9587-2bdcbf1f4f3e',
    descricao: 'a4cb9d75-2c80-4776-9688-5383f4c58d58',
    status: 'c1a26730-c89f-4d2c-a0dd-26bf6603fdb3',
    dataInicio: '92df6a9c-eaf1-45fd-a3be-d8960949c049',
    dataFim: 'e61b9f1d-6d04-4d28-b9b8-77e80f61292f',
  },
  metrica: {
    conjunto: 'c30016ca-f82a-4e26-9735-98a9f4f4d9e4',
    idConjunto: '540cc40e-89b8-4f43-8457-0cb6a6b588a9',
    anuncio: 'f6cd692a-849e-42d3-af41-a10de9960180',
    idAnuncio: 'a99944fc-9979-472b-910a-ff99df477c25',
  },
  opcoesEtapa: {
    LEAD: '632e5278-a7f1-4c62-bc36-a6ae4043dd80',
    CHECKOUT: 'b2c858ba-5591-42a5-bb39-4bdc405da0d2',
    CLIENTE: 'abc3bf74-50c0-4136-9d99-851cef51724c',
    REEMBOLSADO: '3658e26e-8d32-4aff-81b7-db0599a3bfd3',
  },
  opcoesStatusFunil: {
    PLANEJADO: 'dd24f371-ca46-45c6-ad8b-e912ec256892',
    ATIVO: 'bf6c5765-4d4c-4f89-962f-519aed518773',
    ENCERRADO: 'a33e98af-2312-46d1-8688-3670b60cd8df',
  },
  views: {
    leads: '20a4951a-3c60-4b7d-bba4-b1071f3b1c0e',
    checkoutSemCompra: '4e592dbe-62c1-42fc-8787-ab4a786e4070',
    clientes: '30719efa-f05b-47d5-8c82-5bb02956bc02',
    funisTodos: '9c991e9e-b6b9-4094-99b9-fc413e7eea75',
    funilRecordFields: '39e7c02f-2c06-4a5e-bfc8-aecdc1df6108',
  },
  navegacao: {
    funis: '6bbe7e6f-5a3f-42db-8c24-41c1cc994c38',
    leads: 'a1c61dc5-67d7-48fb-89ba-e74efc5f2c91',
  },
  paginas: {
    funilRecord: '8ab76484-e2ea-4245-96c7-5afe56ba6a61',
  },
  frontComponents: {
    funilResultado: '714edfbe-3049-4921-9f40-758ceabd88b4',
    resumoExecutivo: 'cb0af855-628e-4e9c-9054-d8bd7ecfb611',
  },
  logicFunctions: {
    registrarLead: '35bbf789-573a-4560-ad27-342230e9455f',
    crmVendasEvento: '535541ca-f503-4109-90a9-17ea2fcf948c',
    crmCron: '6c5b3e6b-b938-4032-9abb-4ee988d2d1dd',
  },
} as const;
