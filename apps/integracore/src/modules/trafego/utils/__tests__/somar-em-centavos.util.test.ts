import { describe, expect, it } from 'vitest';

import { somarEmCentavos } from 'src/modules/trafego/utils/somar-em-centavos.util';

describe('somarEmCentavos', () => {
  it('does not drift like float', () => {
    expect(0.1 + 0.2).not.toBe(0.3);
    expect(somarEmCentavos([0.1, 0.2])).toBe(0.3);
  });

  it('ignores null values', () => {
    expect(somarEmCentavos([1.1, null, undefined])).toBe(1.1);
  });
});
