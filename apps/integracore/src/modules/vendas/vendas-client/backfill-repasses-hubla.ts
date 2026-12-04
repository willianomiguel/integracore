import { CoreApiClient } from 'twenty-client-sdk/core';

import {
  orcamentoEsgotado,
  planejarBackfillRepassesHubla,
  removerCamposJaGravados,
  TIPO_EVENTO_BACKFILL_HUBLA,
} from 'src/modules/vendas/utils/planejar-backfill-repasses-hubla.util';

const TAMANHO_PAGINA = 100;
const MAXIMO_VENDAS_POR_EXECUCAO = 500;

export type ResultadoBackfillRepasses = {
  simulado: boolean;
  examinadas: number;
  preenchidas: number;
  jaPreenchidas: number;
  semEvento: number;
  semRecebedores: number;
  eventoInvalido: number;
  erros: number;
  // true quando parou no limite por execução: rode de novo passando `proximoCursor` em ?apos=.
  possuiMais: boolean;
  proximoCursor: string | null;
};

// Preenche repasses/valorRepasses das vendas HUBLA antigas a partir do evento invoice.payment_succeeded mais recente.
export const backfillRepassesHubla = async ({
  simular,
  apos,
}: {
  simular: boolean;
  apos?: string;
}): Promise<ResultadoBackfillRepasses> => {
  const client = new CoreApiClient();
  const inicio = Date.now();
  const resultado: ResultadoBackfillRepasses = {
    simulado: simular,
    examinadas: 0,
    preenchidas: 0,
    jaPreenchidas: 0,
    semEvento: 0,
    semRecebedores: 0,
    eventoInvalido: 0,
    erros: 0,
    possuiMais: false,
    proximoCursor: null,
  };
  // Continua de onde a execução anterior parou, para não reexaminar sempre as mesmas vendas.
  let cursor: string | undefined = apos || undefined;

  while (true) {
    // Cursor do item anterior ao atual (ou o de início da página): recomeçar com ele não pula nenhuma venda.
    // null = o item anterior veio sem cursor; aí só para no fim da página.
    let cursorAnterior: string | undefined | null = cursor;

    const { vendas } = await client.query({
      vendas: {
        __args: {
          filter: { gateway: { eq: 'HUBLA' } },
          orderBy: [{ createdAt: 'AscNullsLast' }],
          first: TAMANHO_PAGINA,
          ...(cursor ? { after: cursor } : {}),
        },
        edges: {
          cursor: true,
          node: {
            id: true,
            idExterno: true,
            repasses: true,
            valorRepasses: { amountMicros: true, currencyCode: true },
            tipoCobranca: true,
            idAssinatura: true,
            divisaoResumo: true,
          },
        },
        pageInfo: { hasNextPage: true, endCursor: true },
      },
    });

    for (const edge of vendas?.edges ?? []) {
      if (cursorAnterior !== null && orcamentoEsgotado(inicio, Date.now())) {
        // Nenhuma venda é pulada: o próximo ?apos= começa logo depois do último item já processado.
        resultado.possuiMais = true;
        resultado.proximoCursor = cursorAnterior ?? null;

        return resultado;
      }

      cursorAnterior = edge.cursor ?? null;

      const venda = edge.node;

      resultado.examinadas += 1;

      try {
        const { eventosPagamento } = await client.query({
          eventosPagamento: {
            __args: {
              filter: { vendaId: { eq: venda.id }, tipo: { eq: TIPO_EVENTO_BACKFILL_HUBLA } },
              orderBy: [{ recebidoEm: 'DescNullsLast' }],
              first: 1,
            },
            edges: { node: { payload: true } },
          },
        });
        const plano = planejarBackfillRepassesHubla({
          venda: {
            idExterno: venda.idExterno ?? '',
            repasses: venda.repasses,
            valorRepasses: venda.valorRepasses,
            tipoCobranca: venda.tipoCobranca,
            idAssinatura: venda.idAssinatura,
            divisaoResumo: venda.divisaoResumo,
          },
          payload: eventosPagamento?.edges?.[0]?.node?.payload,
        });

        if (plano.acao === 'PULAR') {
          if (plano.motivo === 'JA_PREENCHIDA') resultado.jaPreenchidas += 1;
          else if (plano.motivo === 'SEM_EVENTO') resultado.semEvento += 1;
          else if (plano.motivo === 'SEM_RECEBEDORES') resultado.semRecebedores += 1;
          else resultado.eventoInvalido += 1;
          continue;
        }

        if (!simular) {
          // Relê a venda: um webhook pode ter preenchido os campos depois da leitura da página.
          const { vendas: relidas } = await client.query({
            vendas: {
              __args: { filter: { id: { eq: venda.id } }, first: 1 },
              edges: {
                node: { repasses: true, valorRepasses: { amountMicros: true }, tipoCobranca: true, idAssinatura: true, divisaoResumo: true },
              },
            },
          });
          const atual = relidas?.edges?.[0]?.node;

          // Só tira o que um webhook já gravou; o resto do plano continua.
          const restante = removerCamposJaGravados(plano.dados, atual);

          if (restante === null) {
            resultado.jaPreenchidas += 1;
            continue;
          }

          await client.mutation({
            updateVenda: { __args: { id: venda.id, data: restante }, id: true },
          });
        }

        resultado.preenchidas += 1;
      } catch {
        resultado.erros += 1;
      }
    }


    if (!vendas?.pageInfo?.hasNextPage || !vendas.pageInfo.endCursor) {
      return resultado;
    }

    cursor = vendas.pageInfo.endCursor;

    // Para só no fim de uma página, para devolver um cursor exato.
    if (resultado.examinadas >= MAXIMO_VENDAS_POR_EXECUCAO) {
      resultado.possuiMais = true;
      resultado.proximoCursor = cursor ?? null;

      return resultado;
    }
  }
};
