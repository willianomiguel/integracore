import { STATUS_VENDA_APROVADA } from 'src/modules/trafego/constants/trafego-constantes';
import { listarTodos } from 'src/modules/trafego/services/listar-todos.service';
import { type TotaisMetricas } from 'src/modules/trafego/types/totais-metricas';
import { ehAquisicao } from 'src/modules/trafego/utils/classificar-tipo-cobranca.util';
import { mapearNoMetrica } from 'src/modules/trafego/utils/mapear-no-metrica.util';
import { microsParaReais } from 'src/modules/trafego/utils/micros-para-reais.util';
import { somarMetricas } from 'src/modules/trafego/utils/somar-metricas.util';

export type FunilRegistro = {
  id: string;
  nome: string;
  descricao: string | null;
  dataInicio: string | null;
  dataFim: string | null;
  campanhas: Array<{ id: string; nome: string | null }>;
};

export type DadosFunil = {
  totais: TotaisMetricas;
  // Visitas: pixel do site quando houver (não soma com o landing page view do Meta para não contar duas vezes).
  visitas: number;
  datasLead: Array<string | null>;
  datasCheckout: Array<string | null>;
  vendasAprovadas: Array<{ dataEvento: string | null; valor: number; valorLiquido: number | null }>;
  // Motivo quando as vendas não puderam ser lidas (ex.: campo novo ainda não existe no workspace): a tela mostra aviso, não erro.
  avisoVendas: string | null;
};

export const carregarFunil = async (id: string): Promise<FunilRegistro | null> => {
  const [funil] = await listarTodos({
    plural: 'funis',
    tipoFiltro: 'FunilFilterInput',
    campos: 'id nome descricao dataInicio dataFim campanhas { edges { node { id nome } } }',
    filtro: { id: { eq: id } },
    limite: 1,
  });

  if (!funil) {
    return null;
  }

  return {
    id: funil.id,
    nome: funil.nome ?? 'Funil sem nome',
    descricao: funil.descricao ?? null,
    dataInicio: funil.dataInicio ?? null,
    dataFim: funil.dataFim ?? null,
    campanhas: (funil.campanhas?.edges ?? []).map((edge: { node: { id: string; nome: string | null } }) => ({
      id: edge.node.id,
      nome: edge.node.nome ?? null,
    })),
  };
};

// As vendas usam campos novos (tipoCobranca): se a consulta falhar, o funil segue sem receita e avisa, em vez de quebrar.
const lerVendas = async (
  parametros: Parameters<typeof listarTodos>[0],
): Promise<{ vendas: Array<Record<string, any>>; aviso: string | null }> => {
  try {
    return { vendas: await listarTodos(parametros), aviso: null };
  } catch (erro) {
    return {
      vendas: [],
      aviso: `Não foi possível ler as vendas (${erro instanceof Error ? erro.message : String(erro)}). Receita, ROAS e custo por venda ficam indisponíveis.`,
    };
  }
};

// Lê métricas, pessoas e vendas das campanhas do funil. As datas de lead/checkout vêm sem filtro de período
// (filtradas na tela pelo horário de Brasília); métricas e vendas já vêm a partir de `inicio`.
export const carregarDadosFunil = async ({
  campanhaIds,
  inicio,
  fim,
}: {
  campanhaIds: string[];
  inicio: string;
  fim: string;
}): Promise<DadosFunil> => {
  if (campanhaIds.length === 0) {
    return {
      totais: somarMetricas([]),
      visitas: 0,
      datasLead: [],
      datasCheckout: [],
      vendasAprovadas: [],
      avisoVendas: null,
    };
  }

  const [metricas, pessoas, resultadoVendas] = await Promise.all([
    listarTodos({
      plural: 'metricasTrafego',
      tipoFiltro: 'MetricaTrafegoFilterInput',
      campos: 'data campanhaId origem impressoes cliques visitas leads conversoes gasto { amountMicros }',
      // O motor aceita um operador por campo: o intervalo vai em `and`.
      filtro: { campanhaId: { in: campanhaIds }, and: [{ data: { gte: inicio } }, { data: { lte: fim } }] },
    }),
    listarTodos({
      plural: 'people',
      tipoFiltro: 'PersonFilterInput',
      campos: 'dataLead dataCheckout',
      filtro: { campanhaOrigemId: { in: campanhaIds } },
    }),
    lerVendas({
      plural: 'vendas',
      tipoFiltro: 'VendaFilterInput',
      campos: 'dataEvento tipoCobranca valor { amountMicros } valorLiquido { amountMicros }',
      filtro: {
        campanhaId: { in: campanhaIds },
        status: { in: [STATUS_VENDA_APROVADA] },
        and: [
          { dataEvento: { gte: `${inicio}T00:00:00.000-03:00` } },
          { dataEvento: { lte: `${fim}T23:59:59.999-03:00` } },
        ],
      },
    }),
  ]);
  const vendas = resultadoVendas.vendas;

  const linhas = metricas.map(mapearNoMetrica);
  const visitasSite = somarMetricas(linhas.filter((linha) => linha.origem === 'SITE')).visitas;

  return {
    totais: somarMetricas(linhas),
    visitas: visitasSite > 0 ? visitasSite : somarMetricas(linhas).visitas,
    datasLead: pessoas.map((pessoa) => pessoa.dataLead ?? null),
    datasCheckout: pessoas.map((pessoa) => pessoa.dataCheckout ?? null),
    // Renovação e upgrade são receita recorrente de quem já era cliente: não entram no retorno do funil.
    avisoVendas: resultadoVendas.aviso,
    vendasAprovadas: vendas.filter((venda) => ehAquisicao({ tipoCobranca: venda.tipoCobranca as string | null | undefined })).map((venda) => ({
      dataEvento: venda.dataEvento ?? null,
      valor: microsParaReais(venda.valor?.amountMicros),
      valorLiquido:
        venda.valorLiquido?.amountMicros === null || venda.valorLiquido?.amountMicros === undefined
          ? null
          : microsParaReais(venda.valorLiquido.amountMicros),
    })),
  };
};
