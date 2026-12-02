import { describe, expect, it } from 'vitest';

import { agregarPorAnuncio } from 'src/modules/trafego/utils/agregar-por-anuncio.util';

const linha = (idAnuncio: string, gasto: number, extra: Record<string, unknown> = {}) => ({
  idAnuncio,
  anuncio: `Anúncio ${idAnuncio}`,
  conjunto: 'Público quente',
  campanhaId: 'c1',
  impressoes: 1000,
  cliques: 20,
  leads: 2,
  gasto,
  ...extra,
});

describe('agregarPorAnuncio', () => {
  it('sums days per ad, matches sales by utm_content id and sorts by spend', () => {
    expect(
      agregarPorAnuncio(
        [linha('1', 10.1), linha('1', 0.2), linha('2', 50)],
        [
          { utmContent: 'video__1', valor: 97 },
          { utmContent: 'video__1', valor: 0.1 },
          { utmContent: 'sem-padrao', valor: 500 },
        ],
      ),
    ).toEqual([
      { ...linha('2', 50), vendas: 0, receita: 0 },
      { ...linha('1', 10.3), impressoes: 2000, cliques: 40, leads: 4, vendas: 2, receita: 97.1 },
    ]);
  });
});
