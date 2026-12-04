import { type VendaExecutivo } from 'src/modules/trafego/types/venda-executivo';

export type TipoOrigemVenda = 'ANUNCIO' | 'ORGANICA';

export const PLATAFORMAS_DE_ANUNCIO = new Set(['META_ADS', 'GOOGLE_ADS', 'TIKTOK_ADS']);

// utm_medium (minúsculo, sem espaço) que o padrão do app usa para tráfego pago.
export const MEDIUMS_DE_ANUNCIO = new Set(['paid_social', 'paidsocial', 'cpc', 'ppc', 'paid', 'cpm', 'display']);

const normalizarMedium = (valor: string | null | undefined): string => (valor ?? '').toLowerCase().replace(/\s+/g, '').replace(/[-.]/g, '_');

// "De anúncio" ou "Orgânica / sem origem", só com o que a venda registrou (nada é deduzido):
// 1. ligada a uma campanha de plataforma conhecida: é anúncio só se a plataforma é Meta, Google ou TikTok Ads;
// 2. sem campanha (ou com campanha de plataforma desconhecida): vale o utm_medium da venda;
// 3. o resto, inclusive venda sem UTM (ex.: uma live), é orgânica / sem origem.
export const classificarOrigemVenda = (
  venda: Pick<VendaExecutivo, 'campanhaId' | 'utmMedium'>,
  plataformaPorCampanha: Record<string, string | null> = {},
): TipoOrigemVenda => {
  const plataforma = venda.campanhaId ? plataformaPorCampanha[venda.campanhaId] : null;

  if (plataforma) return PLATAFORMAS_DE_ANUNCIO.has(plataforma) ? 'ANUNCIO' : 'ORGANICA';

  return MEDIUMS_DE_ANUNCIO.has(normalizarMedium(venda.utmMedium)) ? 'ANUNCIO' : 'ORGANICA';
};
