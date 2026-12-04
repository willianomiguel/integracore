import { describe, expect, it } from 'vitest';

import { normalizarRepasses } from 'src/modules/trafego/utils/normalizar-repasses.util';

const item = { papel: 'partner', rotulo: 'Co-produtor', nome: 'Fulano', identificador: 'abc', valorCentavos: 1500 };

describe('normalizarRepasses', () => {
  it('accepts an array and a JSON string', () => {
    expect(normalizarRepasses([item])).toEqual([item]);
    expect(normalizarRepasses(JSON.stringify([item]))).toEqual([item]);
  });

  it.each([null, undefined, 42, {}, 'não é json', '{"a":1}'])('returns null for %j', (valor) => {
    expect(normalizarRepasses(valor)).toBeNull();
  });

  it('drops invalid items and keeps the valid ones', () => {
    expect(normalizarRepasses([null, 'x', 7, [], { papel: 3 }, {}, item])).toEqual([item]);
  });

  it('uses the role as label when the label is missing and nulls non-string fields', () => {
    expect(normalizarRepasses([{ papel: 'affiliate', nome: 5, identificador: {}, valorCentavos: 100 }])).toEqual([
      { papel: 'affiliate', rotulo: 'affiliate', nome: null, identificador: null, valorCentavos: 100 },
    ]);
  });

  it.each([-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, '100', null])('nulls invalid valorCentavos %j', (valorCentavos) => {
    expect(normalizarRepasses([{ ...item, valorCentavos }])?.[0].valorCentavos).toBeNull();
  });

  it('keeps zero as a valid value', () => {
    expect(normalizarRepasses([{ ...item, valorCentavos: 0 }])?.[0].valorCentavos).toBe(0);
  });
});
