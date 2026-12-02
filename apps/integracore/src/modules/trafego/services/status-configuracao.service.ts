import { getServerRouteUrl } from 'integra-sdk/utils';

import { CRM_FUNIS_IDS } from 'src/modules/trafego/constants/crm-funis-ids';
import { executarGraphql } from 'src/modules/trafego/services/executar-graphql.service';
import { listarTodos } from 'src/modules/trafego/services/listar-todos.service';
import { type StatusConfiguracao } from 'src/modules/trafego/types/status-configuracao';
import { somarDias } from 'src/modules/trafego/utils/somar-dias.util';
import { dataNoFuso } from 'src/modules/trafego/utils/data-no-fuso.util';

const preenchida = (nome: string) => (process.env[nome] ?? '').trim() !== '';

// O registro mais recente de um objeto, ordenado por um campo de data (null se não houver).
const maisRecente = async (plural: string, tipoFiltro: string, campo: string, filtro: Record<string, unknown>) => {
  const dados = await executarGraphql<Record<string, { edges?: Array<{ node: Record<string, string | null> }> }>>(
    `query Ultimo($filter: ${tipoFiltro}) {
      ${plural}(filter: $filter, orderBy: [{ ${campo}: DescNullsLast }], first: 1) { edges { node { ${campo} } } }
    }`,
    { filter: filtro },
  );

  return dados[plural]?.edges?.[0]?.node?.[campo] ?? null;
};

// Junta o estado de cada integração. Tokens: só "salvo ou não", nunca o valor.
export const carregarStatusConfiguracao = async (): Promise<StatusConfiguracao> => {
  const urlLeads = getServerRouteUrl(CRM_FUNIS_IDS.logicFunctions.registrarLead);
  const origemPublica = new URL(urlLeads).origin;
  const desde = somarDias(dataNoFuso(new Date()), -29);

  const [ultimoEventoHubla, ultimaMetricaMeta, ultimoLead, vendas, funis, campanhasComFunil] = await Promise.all([
    maisRecente('eventosPagamento', 'EventoPagamentoFilterInput', 'recebidoEm', { gateway: { eq: 'HUBLA' } }),
    maisRecente('metricasTrafego', 'MetricaTrafegoFilterInput', 'data', { origem: { eq: 'META_ADS' } }),
    maisRecente('people', 'PersonFilterInput', 'dataLead', { etapaFunil: { eq: 'LEAD' } }),
    listarTodos({
      plural: 'vendas',
      tipoFiltro: 'VendaFilterInput',
      campos: 'utmSource utmCampaign',
      filtro: { status: { eq: 'APROVADA' }, dataEvento: { gte: `${desde}T00:00:00.000-03:00` } },
    }),
    listarTodos({ plural: 'funis', tipoFiltro: 'FunilFilterInput', campos: 'id' }),
    listarTodos({
      plural: 'campanhas',
      tipoFiltro: 'CampanhaFilterInput',
      campos: 'id',
      filtro: { funilId: { is: 'NOT_NULL' } },
    }),
  ]);

  return {
    urls: { webhookHubla: `${origemPublica}/s/vendas/webhook/hubla`, leads: urlLeads },
    hubla: { tokenSalvo: preenchida('HUBLA_WEBHOOK_TOKEN'), ultimoEvento: ultimoEventoHubla },
    meta: {
      tokenSalvo: preenchida('META_ADS_ACCESS_TOKEN'),
      contaSalva: preenchida('META_ADS_ACCOUNT_ID'),
      conta: (process.env.META_ADS_ACCOUNT_ID ?? '').trim() || null,
      ultimaMetrica: ultimaMetricaMeta,
    },
    leads: { tokenSalvo: preenchida('TRAFEGO_LEAD_TOKEN'), ultimoLead },
    origem: {
      vendas30d: vendas.length,
      comOrigem30d: vendas.filter((venda) => venda.utmSource || venda.utmCampaign).length,
    },
    funis: { funis: funis.length, campanhasComFunil: campanhasComFunil.length },
  };
};
