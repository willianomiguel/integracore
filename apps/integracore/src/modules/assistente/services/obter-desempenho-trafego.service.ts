import { type DesempenhoTrafego } from 'src/modules/assistente/types/desempenho-trafego';
import { type IntervaloIso } from 'src/modules/assistente/types/intervalo-iso';
import { montarDesempenhoTrafego } from 'src/modules/assistente/utils/montar-desempenho-trafego.util';
import { STATUS_VENDA_APROVADA } from 'src/modules/trafego/constants/trafego-constantes';
import { listarCampanhas } from 'src/modules/trafego/services/listar-campanhas.service';
import { listarTodos } from 'src/modules/trafego/services/listar-todos.service';
import { mapearNoMetrica } from 'src/modules/trafego/utils/mapear-no-metrica.util';
import { microsParaReais } from 'src/modules/trafego/utils/micros-para-reais.util';
import { somarDias } from 'src/modules/trafego/utils/somar-dias.util';

const reaisOuNulo = (moeda: { amountMicros?: number | string | null } | null | undefined): number | null =>
  moeda?.amountMicros === null || moeda?.amountMicros === undefined ? null : microsParaReais(moeda.amountMicros);

// Mesma leitura do painel de Tráfego (campanhas, métricas e vendas aprovadas ligadas a campanhas),
// mas limitada ao período: vendas por `dataEvento` no horário de Brasília (-03:00), como o painel.
export const obterDesempenhoTrafego = async (
  intervalo: IntervaloIso,
  campanhaBusca: string | null,
): Promise<DesempenhoTrafego> => {
  const [campanhas, metricas, vendas] = await Promise.all([
    listarCampanhas(),
    listarTodos({
      plural: 'metricasTrafego',
      tipoFiltro: 'MetricaTrafegoFilterInput',
      campos: 'data campanhaId origem impressoes cliques visitas leads conversoes gasto { amountMicros }',
      filtro: { and: [{ data: { gte: intervalo.inicio } }, { data: { lte: intervalo.fim } }] },
    }),
    listarTodos({
      plural: 'vendas',
      tipoFiltro: 'VendaFilterInput',
      campos: 'id campanhaId utmCampaign status dataEvento tipoCobranca valor { amountMicros } valorLiquido { amountMicros } taxaGateway { amountMicros } valorRepasses { amountMicros }',
      filtro: {
        and: [
          { status: { in: [STATUS_VENDA_APROVADA] } },
          { campanhaId: { is: 'NOT_NULL' } },
          { dataEvento: { gte: `${intervalo.inicio}T00:00:00.000-03:00` } },
          { dataEvento: { lt: `${somarDias(intervalo.fim, 1)}T00:00:00.000-03:00` } },
        ],
      },
    }),
  ]);

  return montarDesempenhoTrafego({
    campanhas,
    metricas: metricas.map(mapearNoMetrica),
    vendas: vendas.map((venda) => ({
      id: venda.id ?? null,
      status: venda.status ?? null,
      dataEvento: venda.dataEvento ?? null,
      campanhaId: venda.campanhaId ?? null,
      utmCampaign: venda.utmCampaign ?? null,
      valor: microsParaReais(venda.valor?.amountMicros),
      valorLiquido: reaisOuNulo(venda.valorLiquido),
      taxaGateway: reaisOuNulo(venda.taxaGateway),
      valorRepasses: reaisOuNulo(venda.valorRepasses),
      tipoCobranca: venda.tipoCobranca ?? null,
    })),
    intervalo,
    campanhaBusca,
  });
};
