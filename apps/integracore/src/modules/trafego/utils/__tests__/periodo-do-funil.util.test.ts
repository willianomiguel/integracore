import { describe, expect, it } from 'vitest';

import { periodoDoFunil } from 'src/modules/trafego/utils/periodo-do-funil.util';

describe('periodoDoFunil', () => {
  const hoje = '2026-12-02';

  it('uses the last N days when a period is chosen', () => {
    expect(periodoDoFunil({ dataInicio: '2026-01-01', dataFim: null, hoje, dias: 7 })).toEqual({
      inicio: '2026-11-26',
      fim: '2026-12-02',
    });
  });

  it('uses the funnel dates and never goes past today', () => {
    expect(periodoDoFunil({ dataInicio: '2026-11-20', dataFim: '2026-11-30', hoje, dias: null })).toEqual({
      inicio: '2026-11-20',
      fim: '2026-11-30',
    });
    expect(periodoDoFunil({ dataInicio: '2026-11-20', dataFim: '2027-01-30', hoje, dias: null })).toEqual({
      inicio: '2026-11-20',
      fim: '2026-12-02',
    });
  });

  it('falls back to the last 30 days without a start date', () => {
    expect(periodoDoFunil({ dataInicio: null, dataFim: null, hoje, dias: null })).toEqual({
      inicio: '2026-11-03',
      fim: '2026-12-02',
    });
  });

  it('keeps the start before the end for a funnel planned in the future', () => {
    expect(periodoDoFunil({ dataInicio: '2027-01-10', dataFim: null, hoje, dias: null })).toEqual({
      inicio: '2026-12-02',
      fim: '2026-12-02',
    });
  });
});
