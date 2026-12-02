import { describe, expect, it } from 'vitest';

import { type PessoaCrm } from 'src/modules/trafego/types/pessoa-crm';
import { type ToquePessoa } from 'src/modules/trafego/types/toque-pessoa';
import { planejarAtualizacaoPessoa } from 'src/modules/trafego/utils/planejar-atualizacao-pessoa.util';

const vazia: PessoaCrm = {
  id: 'p1',
  etapaFunil: null,
  dataLead: null,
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
};

const semUtm = { source: null, medium: null, campaign: null, content: null };
const toque = (tipo: ToquePessoa['tipo'], data: string, campaign: string | null = null): ToquePessoa => ({
  tipo,
  data,
  utm: campaign ? { source: 'meta', medium: 'paid_social', campaign, content: 'anuncio-1' } : semUtm,
});

const campanhas = [
  { id: 'c1', nome: 'BF', plataforma: 'META_ADS', status: 'ATIVA', utmCampaign: null, idExterno: '111' },
];

describe('planejarAtualizacaoPessoa', () => {
  it('fills a new lead from a signup with origin and campaign', () => {
    expect(
      planejarAtualizacaoPessoa({
        atual: vazia,
        toques: [toque('LEAD', '2026-11-01T10:00:00.000Z', 'bf__111')],
        vendas: [],
        campanhas,
      }),
    ).toEqual({
      dataLead: '2026-11-01T10:00:00.000Z',
      primeiraUtmSource: 'meta',
      primeiraUtmMedium: 'paid_social',
      primeiraUtmCampaign: 'bf__111',
      primeiraUtmContent: 'anuncio-1',
      ultimaUtmSource: 'meta',
      ultimaUtmMedium: 'paid_social',
      ultimaUtmCampaign: 'bf__111',
      ultimaUtmContent: 'anuncio-1',
      campanhaOrigemId: 'c1',
      etapaFunil: 'LEAD',
    });
  });

  it('keeps the first origin and moves the last origin to the newest contact', () => {
    const atual: PessoaCrm = {
      ...vazia,
      etapaFunil: 'LEAD',
      dataLead: '2026-11-01T10:00:00.000Z',
      primeiraUtmSource: 'meta',
      primeiraUtmCampaign: 'bf__111',
      ultimaUtmSource: 'meta',
      ultimaUtmCampaign: 'bf__111',
      campanhaOrigemId: 'c1',
    };
    const plano = planejarAtualizacaoPessoa({
      atual,
      toques: [toque('VENDA', '2026-11-05T10:00:00.000Z', 'remarketing')],
      vendas: [{ status: 'APROVADA', dataEvento: '2026-11-05T10:00:00.000Z' }],
      campanhas,
    });

    expect(plano).toMatchObject({
      dataCheckout: '2026-11-05T10:00:00.000Z',
      dataCliente: '2026-11-05T10:00:00.000Z',
      ultimaUtmCampaign: 'remarketing',
      etapaFunil: 'CLIENTE',
    });
    expect(plano).not.toHaveProperty('primeiraUtmCampaign');
    expect(plano).not.toHaveProperty('dataLead');
  });

  it('never moves a date forward', () => {
    const atual: PessoaCrm = { ...vazia, etapaFunil: 'LEAD', dataLead: '2026-10-01T00:00:00.000Z' };

    expect(
      planejarAtualizacaoPessoa({ atual, toques: [toque('LEAD', '2026-11-01T00:00:00.000Z')], vendas: [], campanhas }),
    ).toEqual({});
  });

  it('marks checkout from an opened checkout and returns nothing when already up to date', () => {
    const plano = planejarAtualizacaoPessoa({
      atual: vazia,
      toques: [toque('CHECKOUT', '2026-11-02T00:00:00.000Z')],
      vendas: [],
      campanhas,
    });

    expect(plano).toEqual({
      dataLead: '2026-11-02T00:00:00.000Z',
      dataCheckout: '2026-11-02T00:00:00.000Z',
      etapaFunil: 'CHECKOUT',
    });
    expect(
      planejarAtualizacaoPessoa({
        atual: { ...vazia, ...plano } as PessoaCrm,
        toques: [toque('CHECKOUT', '2026-11-02T00:00:00.000Z')],
        vendas: [],
        campanhas,
      }),
    ).toEqual({});
  });
});
