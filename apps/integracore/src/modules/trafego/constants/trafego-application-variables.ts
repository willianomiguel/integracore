import {
  META_ADS_ACCESS_TOKEN_VARIABLE_ID,
  META_ADS_ACCOUNT_ID_VARIABLE_ID,
  TRAFEGO_INGEST_TOKEN_VARIABLE_ID,
} from 'src/modules/trafego/constants/trafego-universal-identifiers';

// Fragmento de `applicationVariables` do defineApplication — o integrador junta no application-config.ts.
export default {
  META_ADS_ACCESS_TOKEN: {
    universalIdentifier: META_ADS_ACCESS_TOKEN_VARIABLE_ID,
    label: 'Meta Ads — token de acesso',
    description:
      'Token de acesso (usuário do sistema do Business Manager) com permissão ads_read. Sem ele, a sincronização diária do Meta Ads é ignorada.',
    isSecret: true,
  },
  META_ADS_ACCOUNT_ID: {
    universalIdentifier: META_ADS_ACCOUNT_ID_VARIABLE_ID,
    label: 'Meta Ads — ID da conta de anúncios',
    description: 'ID da conta de anúncios (com ou sem o prefixo act_), ex.: act_1234567890.',
    value: '',
  },
  TRAFEGO_INGEST_TOKEN: {
    universalIdentifier: TRAFEGO_INGEST_TOKEN_VARIABLE_ID,
    label: 'Tráfego — token do endpoint de ingestão',
    description:
      'Obrigatório para usar o endpoint de ingestão de métricas: envie no cabeçalho x-trafego-token (ou ?token=). Vazio = endpoint desativado.',
    isSecret: true,
  },
  TRAFEGO_LEAD_TOKEN: {
    universalIdentifier: '2635731c-4ad1-4327-b436-86932e6f3730',
    label: 'Tráfego — token do endpoint de leads',
    description:
      'Obrigatório para o endpoint de leads (cabeçalho x-trafego-token). Use só em chamadas de servidor (backend do IntegraTube, n8n), nunca no código do site. Vazio = endpoint desativado.',
    isSecret: true,
  },
};
