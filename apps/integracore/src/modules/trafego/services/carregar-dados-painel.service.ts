import { STATUS_VENDA_APROVADA } from 'src/modules/trafego/constants/trafego-constantes';
import { listarCampanhas } from 'src/modules/trafego/services/listar-campanhas.service';
import { listarTodos } from 'src/modules/trafego/services/listar-todos.service';
import { type DadosPainel } from 'src/modules/trafego/types/dados-painel';
import { type VendaResumo } from 'src/modules/trafego/types/venda-resumo';
import { mapearNoMetrica } from 'src/modules/trafego/utils/mapear-no-metrica.util';
import { mapearNoVenda } from 'src/modules/trafego/utils/mapear-no-venda.util';
import { microsParaReais } from 'src/modules/trafego/utils/micros-para-reais.util';

const STATUS_PAGOS = ['APROVADA', 'REEMBOLSADA', 'CHARGEBACK'];

const reaisOuNulo = (moeda: { amountMicros?: number | string | null } | null | undefined): number | null =>
  moeda?.amountMicros === null || moeda?.amountMicros === undefined ? null : microsParaReais(moeda.amountMicros);

// Todas as vendas pagas desde `inicio` (qualquer origem) e quem virou cliente: base da visão geral.
const carregarVisaoGeral = async (inicio: string) => {
  const [vendas, pessoas] = await Promise.all([
    listarTodos({
      plural: 'vendas',
      tipoFiltro: 'VendaFilterInput',
      campos:
        'id status dataEvento descricao gateway clienteNome clienteEmail { primaryEmail } utmSource utmCampaign utmContent campanhaId valor { amountMicros } valorLiquido { amountMicros } taxaGateway { amountMicros }',
      filtro: { status: { in: STATUS_PAGOS }, dataEvento: { gte: `${inicio}T00:00:00.000-03:00` } },
    }),
    listarTodos({
      plural: 'people',
      tipoFiltro: 'PersonFilterInput',
      campos: 'dataCliente',
      filtro: { dataCliente: { gte: `${inicio}T00:00:00.000-03:00` } },
    }),
  ]);

  return {
    vendasPeriodo: vendas.map((venda) => ({
      status: venda.status ?? null,
      dataEvento: venda.dataEvento ?? null,
      valor: microsParaReais(venda.valor?.amountMicros),
      valorLiquido: reaisOuNulo(venda.valorLiquido),
      taxaGateway: reaisOuNulo(venda.taxaGateway),
      id: venda.id ?? null,
      descricao: venda.descricao ?? null,
      gateway: venda.gateway ?? null,
      clienteNome: venda.clienteNome ?? null,
      clienteEmail: venda.clienteEmail?.primaryEmail ?? null,
      utmSource: venda.utmSource ?? null,
      utmCampaign: venda.utmCampaign ?? null,
      campanhaId: venda.campanhaId ?? null,
    })),
    datasCliente: pessoas.map((pessoa) => pessoa.dataCliente ?? null),
    vendasPorConteudo: vendas
      .filter((venda) => venda.status === STATUS_VENDA_APROVADA && venda.utmContent)
      .map((venda) => ({ utmContent: venda.utmContent as string, valor: microsParaReais(venda.valor?.amountMicros) })),
  };
};

// Lê campanhas, métricas a partir de `inicio` e vendas aprovadas (criadas no período) ligadas a campanhas.
export const carregarDadosPainel = async (inicio: string): Promise<DadosPainel> => {
  const [campanhas, metricas] = await Promise.all([
    listarCampanhas(),
    listarTodos({
      plural: 'metricasTrafego',
      tipoFiltro: 'MetricaTrafegoFilterInput',
      campos:
        'data campanhaId origem impressoes cliques visitas leads conversoes gasto { amountMicros } idAnuncio anuncio conjunto',
      filtro: { data: { gte: inicio } },
    }),
  ]);

  let vendas: VendaResumo[] = [];
  let avisoVendas: string | null = null;

  try {
    vendas = (
      await listarTodos({
        plural: 'vendas',
        tipoFiltro: 'VendaFilterInput',
        campos: 'id campanhaId utmCampaign status valor { amountMicros }',
        filtro: {
          status: { in: [STATUS_VENDA_APROVADA] },
          campanhaId: { is: 'NOT_NULL' },
          createdAt: { gte: `${inicio}T00:00:00.000Z` },
        },
      })
    ).map(mapearNoVenda);
  } catch (erro) {
    avisoVendas = `Não foi possível ler as vendas (${erro instanceof Error ? erro.message : String(erro)}). ROAS e CPA usam só os dados das plataformas.`;
  }

  const visaoGeral = await carregarVisaoGeral(inicio)
    .then((dados) => ({ ...dados, avisoVisaoGeral: null }))
    .catch((erro: unknown) => ({
      vendasPeriodo: [],
      datasCliente: [],
      vendasPorConteudo: [],
      avisoVisaoGeral: `Não foi possível ler as vendas e os clientes do período (${erro instanceof Error ? erro.message : String(erro)}).`,
    }));

  return {
    campanhas,
    metricas: metricas.map(mapearNoMetrica),
    vendas,
    avisoVendas,
    anuncios: metricas
      .filter((no) => typeof no.idAnuncio === 'string' && no.idAnuncio !== '')
      .map((no) => {
        const linha = mapearNoMetrica(no);

        return {
          idAnuncio: no.idAnuncio as string,
          anuncio: (no.anuncio as string | null) ?? null,
          conjunto: (no.conjunto as string | null) ?? null,
          campanhaId: linha.campanhaId,
          impressoes: linha.impressoes,
          cliques: linha.cliques,
          leads: linha.leads,
          gasto: linha.gasto,
        };
      }),
    ...visaoGeral,
  };
};
