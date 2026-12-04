import { SEM_CAMPANHA } from 'src/modules/trafego/constants/trafego-constantes';
import { type CampanhaResumo } from 'src/modules/trafego/types/campanha-resumo';
import { type LinhaPainelCampanha } from 'src/modules/trafego/types/linha-painel-campanha';
import { type LinhaResultadoCampanha } from 'src/modules/trafego/types/linha-resultado-campanha';
import { type ResultadoAquisicao } from 'src/modules/trafego/types/resultado-aquisicao';
import { calcularIndicadores } from 'src/modules/trafego/utils/calcular-indicadores.util';
import { calcularResultadoAquisicao } from 'src/modules/trafego/utils/calcular-resultado-aquisicao.util';
import { ordenarPorCriterio, type CriterioOrdem } from 'src/modules/trafego/utils/resultado-por-campanha-e-criativo.util';
import { totaisVazios } from 'src/modules/trafego/utils/totais-vazios.util';

// Junta as linhas de métricas por campanha com o resultado de aquisição de cada uma.
// Campanha que só tem venda (sem métrica no período) também ganha linha.
export const montarLinhasResultadoCampanha = ({
  linhas,
  resultados,
  campanhas,
  ordenarPor = 'gasto',
}: {
  linhas: LinhaPainelCampanha[];
  resultados: Record<string, ResultadoAquisicao>;
  campanhas: CampanhaResumo[];
  ordenarPor?: CriterioOrdem;
}): LinhaResultadoCampanha[] => {
  const vazio = calcularResultadoAquisicao({ gastoCentavos: 0, vendas: [] });
  const jaTem = new Set(linhas.map((linha) => linha.campanhaId ?? SEM_CAMPANHA));

  const comMetrica = linhas.map(({ receita: _receita, vendas: _vendas, ...linha }): LinhaResultadoCampanha => ({
    ...linha,
    resultado: resultados[linha.campanhaId ?? SEM_CAMPANHA] ?? vazio,
  }));

  const soVenda = Object.keys(resultados)
    .filter((id) => !jaTem.has(id))
    .map((id): LinhaResultadoCampanha => {
      const campanha = campanhas.find((item) => item.id === id);
      const totais = totaisVazios();

      return {
        campanhaId: id,
        nome: campanha?.nome ?? 'Campanha sem nome',
        plataforma: campanha?.plataforma ?? null,
        status: campanha?.status ?? null,
        totais,
        indicadores: calcularIndicadores({ totais, receita: 0, vendas: 0 }),
        resultado: resultados[id],
      };
    });

  return ordenarPorCriterio([...comMetrica, ...soVenda], (linha) => linha.resultado, ordenarPor);
};
