import { describe, expect, it } from 'vitest';

import { classificarOrigemVenda } from 'src/modules/trafego/utils/classificar-origem-venda.util';

const plataformas = { meta: 'META_ADS', google: 'GOOGLE_ADS', tiktok: 'TIKTOK_ADS', org: 'ORGANICO', mail: 'EMAIL' };

describe('classificarOrigemVenda', () => {
  it('treats a live sale without UTM or campaign as organic', () => {
    expect(classificarOrigemVenda({ campanhaId: null, utmMedium: null }, plataformas)).toBe('ORGANICA');
  });

  it.each(['meta', 'google', 'tiktok'])('treats a sale linked to an ads campaign (%s) as ad', (campanhaId) => {
    expect(classificarOrigemVenda({ campanhaId, utmMedium: null }, plataformas)).toBe('ANUNCIO');
  });

  it.each(['org', 'mail'])('treats a sale linked to a non-ads campaign (%s) as organic, even with a paid medium', (campanhaId) => {
    expect(classificarOrigemVenda({ campanhaId, utmMedium: 'cpc' }, plataformas)).toBe('ORGANICA');
  });

  it('treats utm_medium organic as organic', () => {
    expect(classificarOrigemVenda({ campanhaId: null, utmMedium: 'organic' }, plataformas)).toBe('ORGANICA');
  });

  it.each(['paid_social', ' CPC ', 'PPC', 'paid', 'cpm', 'display', 'Paid Social', 'paidsocial', 'Paid-Social', 'paid.social'])(
    'treats utm_medium %j without a campaign as ad',
    (utmMedium) => {
      expect(classificarOrigemVenda({ campanhaId: null, utmMedium }, plataformas)).toBe('ANUNCIO');
    },
  );

  it('falls back to utm_medium when the campaign is unknown', () => {
    expect(classificarOrigemVenda({ campanhaId: 'sumiu', utmMedium: 'cpc' }, plataformas)).toBe('ANUNCIO');
    expect(classificarOrigemVenda({ campanhaId: 'sumiu', utmMedium: null }, plataformas)).toBe('ORGANICA');
  });
});
