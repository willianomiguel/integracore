import { describe, expect, it } from 'vitest';

import { contarNoPeriodo } from 'src/modules/trafego/utils/contar-no-periodo.util';

describe('contarNoPeriodo', () => {
  it('counts instants inside the period using Brasília time', () => {
    expect(
      contarNoPeriodo(
        [
          '2026-11-01T02:00:00.000Z', // 31/10 23h em Brasília: fora
          '2026-11-01T12:00:00.000Z',
          '2026-11-30T23:00:00.000Z', // 30/11 20h em Brasília: dentro
          '2026-12-01T03:30:00.000Z', // 01/12 00h30 em Brasília: fora
          null,
          'invalida',
        ],
        '2026-11-01',
        '2026-11-30',
      ),
    ).toBe(2);
  });
});
