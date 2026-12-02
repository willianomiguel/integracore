import { describe, expect, it } from 'vitest';

import { mapearNoPessoaCrm } from 'src/modules/trafego/utils/mapear-no-pessoa-crm.util';

describe('mapearNoPessoaCrm', () => {
  it('maps GraphQL nodes and turns empty strings into null', () => {
    expect(
      mapearNoPessoaCrm({ id: 'p1', etapaFunil: 'CLIENTE', dataLead: '2026-11-01T00:00:00.000Z', primeiraUtmSource: '' }),
    ).toEqual({
      id: 'p1',
      etapaFunil: 'CLIENTE',
      dataLead: '2026-11-01T00:00:00.000Z',
      dataCheckout: null,
      dataCliente: null,
      primeiraUtmSource: null,
      primeiraUtmMedium: null,
      primeiraUtmCampaign: null,
      primeiraUtmContent: null,
      ultimaUtmSource: null,
      ultimaUtmMedium: null,
      ultimaUtmCampaign: null,
      ultimaUtmContent: null,
      campanhaOrigemId: null,
    });
  });
});
