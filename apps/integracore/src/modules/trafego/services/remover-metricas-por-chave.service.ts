import { executarGraphql } from 'src/modules/trafego/services/executar-graphql.service';
import { dividirEmLotes } from 'src/modules/trafego/utils/dividir-em-lotes.util';

const REMOVER = `mutation RemoverMetricas($filter: MetricaTrafegoFilterInput!) {
  deleteMetricasTrafego(filter: $filter) { id }
}`;

// Manda para a lixeira as linhas de métrica com estas chaves. Devolve quantas saíram.
export const removerMetricasPorChave = async (chaves: string[]): Promise<number> => {
  let removidas = 0;

  for (const lote of dividirEmLotes(chaves, 100)) {
    const resposta = await executarGraphql<{ deleteMetricasTrafego?: Array<{ id: string }> }>(REMOVER, {
      filter: { chave: { in: lote } },
    });

    removidas += resposta.deleteMetricasTrafego?.length ?? 0;
  }

  return removidas;
};
