import { describe, expect, it } from 'vitest';

import { agruparRecebedores } from 'src/modules/trafego/utils/agrupar-recebedores.util';

describe('agruparRecebedores', () => {
  it('keeps up to three as they are', () => {
    expect(agruparRecebedores([{ rotulo: 'a', valor: 1 }])).toEqual([{ rotulo: 'a', valor: 1 }]);
  });

  it('sums the rest and warns when some value is missing', () => {
    const lista = agruparRecebedores([
      { rotulo: 'a', valor: 5 },
      { rotulo: 'b', valor: 4 },
      { rotulo: 'c', valor: 3 },
      { rotulo: 'd', valor: 0.1 },
      { rotulo: 'e', valor: 0.2 },
      { rotulo: 'f', valor: null },
    ]);

    expect(lista[3]).toEqual({ rotulo: '+3 recebedores', valor: 0.3, semValor: 1 });
  });

  it('keeps the rest as "not informed" when none has a value', () => {
    const lista = agruparRecebedores([
      { rotulo: 'a', valor: 1 },
      { rotulo: 'b', valor: 1 },
      { rotulo: 'c', valor: 1 },
      { rotulo: 'd', valor: null },
    ]);

    expect(lista[3].valor).toBeNull();
  });
});
