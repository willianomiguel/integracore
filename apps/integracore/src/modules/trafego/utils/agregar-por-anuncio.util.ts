import { type LinhaAnuncio } from 'src/modules/trafego/types/linha-anuncio';
import { type LinhaAnuncioPainel } from 'src/modules/trafego/types/linha-anuncio-painel';
import { extrairIdDaUtm } from 'src/modules/trafego/utils/extrair-id-da-utm.util';

const centavos = (reais: number): number => Math.round(reais * 100);

// Soma as métricas diárias por anúncio e cruza com as vendas aprovadas cujo utm_content termina em "__<id do anúncio>".
// Ordena pelo gasto, maior primeiro.
export const agregarPorAnuncio = (
  linhas: LinhaAnuncio[],
  vendas: Array<{ utmContent: string | null; valor: number }>,
): LinhaAnuncioPainel[] => {
  const porAnuncio = new Map<string, LinhaAnuncioPainel & { gastoCentavos: number; receitaCentavos: number }>();

  for (const linha of linhas) {
    const atual = porAnuncio.get(linha.idAnuncio) ?? {
      idAnuncio: linha.idAnuncio,
      anuncio: linha.anuncio,
      conjunto: linha.conjunto,
      campanhaId: linha.campanhaId,
      impressoes: 0,
      cliques: 0,
      leads: 0,
      gasto: 0,
      vendas: 0,
      receita: 0,
      gastoCentavos: 0,
      receitaCentavos: 0,
    };

    atual.anuncio ??= linha.anuncio;
    atual.conjunto ??= linha.conjunto;
    atual.impressoes += linha.impressoes;
    atual.cliques += linha.cliques;
    atual.leads += linha.leads;
    atual.gastoCentavos += centavos(linha.gasto);
    porAnuncio.set(linha.idAnuncio, atual);
  }

  for (const venda of vendas) {
    const id = extrairIdDaUtm(venda.utmContent);
    const anuncio = id ? porAnuncio.get(id) : undefined;

    if (anuncio) {
      anuncio.vendas += 1;
      anuncio.receitaCentavos += centavos(venda.valor);
    }
  }

  return [...porAnuncio.values()]
    .map(({ gastoCentavos, receitaCentavos, ...resto }) => ({
      ...resto,
      gasto: gastoCentavos / 100,
      receita: receitaCentavos / 100,
    }))
    .sort((a, b) => b.gasto - a.gasto);
};
