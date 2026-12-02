import { describe, expect, it } from 'vitest';

import { extrairIdDaUtm } from 'src/modules/trafego/utils/extrair-id-da-utm.util';

describe('extrairIdDaUtm', () => {
  it('returns the id after the last double underscore', () => {
    expect(extrairIdDaUtm('black_friday__120211234567')).toBe('120211234567');
    expect(extrairIdDaUtm('a__b__999')).toBe('999');
  });

  it('returns null when the utm has no id', () => {
    expect(extrairIdDaUtm('black-friday')).toBeNull();
    expect(extrairIdDaUtm('nome__')).toBeNull();
    expect(extrairIdDaUtm(null)).toBeNull();
  });
});
