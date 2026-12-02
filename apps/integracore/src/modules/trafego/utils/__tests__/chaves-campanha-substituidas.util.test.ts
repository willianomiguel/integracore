import { describe, expect, it } from 'vitest';

import { type MetricaNormalizada } from 'src/modules/trafego/types/metrica-normalizada';
import { chavesCampanhaSubstituidas } from 'src/modules/trafego/utils/chaves-campanha-substituidas.util';

const base: MetricaNormalizada = {
  chave: 'meta:1:9:2026-11-14',
  data: '2026-11-14',
  origem: 'META_ADS',
  impressoes: 0,
  cliques: 0,
  visitas: 0,
  leads: 0,
  conversoes: 0,
  gasto: 0,
  pagina: null,
  campanha: { idExterno: '1' },
  idAnuncio: '9',
};

describe('chavesCampanhaSubstituidas', () => {
  it('returns one old campaign-level key per campaign and day', () => {
    expect(
      chavesCampanhaSubstituidas([
        base,
        { ...base, chave: 'meta:1:10:2026-11-14', idAnuncio: '10' },
        { ...base, chave: 'meta:1:9:2026-11-15', data: '2026-11-15' },
      ]),
    ).toEqual(['meta:1:2026-11-14', 'meta:1:2026-11-15']);
  });

  it('ignores campaign-level rows and other sources', () => {
    expect(
      chavesCampanhaSubstituidas([
        { ...base, idAnuncio: null },
        { ...base, origem: 'GOOGLE_ADS' },
      ]),
    ).toEqual([]);
  });
});
