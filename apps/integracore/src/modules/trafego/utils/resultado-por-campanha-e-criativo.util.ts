import { type LinhaAnuncio } from 'src/modules/trafego/types/linha-anuncio';
import { type LinhaCriativoPainel } from 'src/modules/trafego/types/linha-criativo-painel';
import { type ResultadoAquisicao } from 'src/modules/trafego/types/resultado-aquisicao';
import { type VendaExecutivo } from 'src/modules/trafego/types/venda-executivo';
import { agregarPorAnuncio } from 'src/modules/trafego/utils/agregar-por-anuncio.util';
import { calcularResultadoAquisicao } from 'src/modules/trafego/utils/calcular-resultado-aquisicao.util';
import { extrairIdDaUtm } from 'src/modules/trafego/utils/extrair-id-da-utm.util';
import { centavos } from 'src/modules/trafego/utils/regras-faturamento.util';

export type CriterioOrdem = 'gasto' | 'lucro';

// Resultado de aquisição por campanha. A venda liga à campanha por `campanhaId`; o gasto vem das métricas (reais).
// Devolve uma entrada para cada campanha com gasto ou com venda.
export const resultadoPorCampanha = ({
  gastoPorCampanha,
  vendas,
}: {
  gastoPorCampanha: Record<string, number>;
  vendas: VendaExecutivo[];
}): Record<string, ResultadoAquisicao> => {
  const vendasPorCampanha = new Map<string, VendaExecutivo[]>();

  for (const venda of vendas) {
    if (!venda.campanhaId) continue;

    vendasPorCampanha.set(venda.campanhaId, [...(vendasPorCampanha.get(venda.campanhaId) ?? []), venda]);
  }

  const ids = new Set([...Object.keys(gastoPorCampanha), ...vendasPorCampanha.keys()]);

  return Object.fromEntries(
    [...ids].map((id) => [
      id,
      calcularResultadoAquisicao({
        gastoCentavos: centavos(gastoPorCampanha[id] ?? 0),
        vendas: vendasPorCampanha.get(id) ?? [],
      }),
    ]),
  );
};

// Resultado de aquisição por criativo (anúncio do Meta). A venda liga ao criativo pelo ID depois do último "__"
// do utm_content; venda de um ID sem métrica de gasto não aparece (não há anúncio para ela).
export const resultadoPorCriativo = ({
  anuncios,
  vendas,
  ordenarPor = 'gasto',
}: {
  anuncios: LinhaAnuncio[];
  vendas: VendaExecutivo[];
  ordenarPor?: CriterioOrdem;
}): LinhaCriativoPainel[] => {
  const vendasPorAnuncio = new Map<string, VendaExecutivo[]>();

  for (const venda of vendas) {
    const id = extrairIdDaUtm(venda.utmContent);

    if (id) vendasPorAnuncio.set(id, [...(vendasPorAnuncio.get(id) ?? []), venda]);
  }

  const linhas = agregarPorAnuncio(anuncios, []).map(
    ({ idAnuncio, anuncio, conjunto, campanhaId, impressoes, cliques, leads, gasto }): LinhaCriativoPainel => ({
      idAnuncio,
      anuncio,
      conjunto,
      campanhaId,
      impressoes,
      cliques,
      leads,
      resultado: calcularResultadoAquisicao({
        gastoCentavos: centavos(gasto),
        vendas: vendasPorAnuncio.get(idAnuncio) ?? [],
      }),
    }),
  );

  return ordenarPorCriterio(linhas, (linha) => linha.resultado, ordenarPor);
};

// "gasto": quem mais gastou primeiro. "lucro": quem mais deu lucro primeiro (e quem mais deu prejuízo por último).
// Empate decide pelo outro critério, para a ordem não mudar de uma carga para outra.
export const ordenarPorCriterio = <T>(
  lista: T[],
  resultadoDe: (item: T) => ResultadoAquisicao,
  criterio: CriterioOrdem,
): T[] =>
  [...lista].sort((a, b) => {
    const ra = resultadoDe(a);
    const rb = resultadoDe(b);

    return criterio === 'lucro'
      ? rb.lucro - ra.lucro || rb.gasto - ra.gasto
      : rb.gasto - ra.gasto || rb.lucro - ra.lucro;
  });
