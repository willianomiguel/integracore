import { describe, expect, it } from 'vitest';

import { type VendaExecutivo } from 'src/modules/trafego/types/venda-executivo';
import { atribuirRenovacoes, origemPorAssinatura } from 'src/modules/trafego/utils/atribuir-renovacoes.util';

const venda = (extra: Partial<VendaExecutivo>): VendaExecutivo => ({
  status: 'APROVADA',
  dataEvento: '2026-11-15T15:00:00.000Z',
  valor: 100,
  valorLiquido: 90,
  taxaGateway: null,
  ...extra,
});

describe('atribuirRenovacoes', () => {
  const compra = venda({
    idAssinatura: 'sub1',
    tipoCobranca: 'NOVA_COMPRA',
    campanhaId: 'c1',
    utmContent: 'v1__111',
    utmMedium: 'paid_social',
    dataEvento: '2026-09-01T12:00:00.000Z',
  });
  const origens = origemPorAssinatura([compra]);

  it('gives a renewal without UTM the campaign and creative of the new purchase of the same subscription', () => {
    const { vendas, semOrigem } = atribuirRenovacoes(
      [venda({ idAssinatura: 'sub1', tipoCobranca: 'RENOVACAO' })],
      origens,
    );

    expect(semOrigem).toEqual([]);
    expect(vendas[0]).toMatchObject({ campanhaId: 'c1', utmContent: 'v1__111', utmMedium: 'paid_social' });
  });

  it('does not link a subscription id from another gateway', () => {
    const outras = origemPorAssinatura([{ ...compra, gateway: 'OUTRO' }]);
    const { semOrigem } = atribuirRenovacoes(
      [venda({ idAssinatura: 'sub1', tipoCobranca: 'RENOVACAO', gateway: 'STRIPE' })],
      outras,
    );

    expect(semOrigem).toHaveLength(1);
  });

  it('prefers the purchase over the own (different) data of the renewal', () => {
    const { vendas } = atribuirRenovacoes(
      [venda({ idAssinatura: 'sub1', tipoCobranca: 'UPGRADE', campanhaId: 'c9' })],
      origens,
    );

    expect(vendas[0].campanhaId).toBe('c1');
  });

  it('falls back to the own campaign/utm_content when there is no purchase for the subscription', () => {
    const { vendas, semOrigem } = atribuirRenovacoes(
      [venda({ idAssinatura: 'x', tipoCobranca: 'RENOVACAO', campanhaId: 'c2' })],
      origens,
    );

    expect(semOrigem).toEqual([]);
    expect(vendas[0].campanhaId).toBe('c2');
  });

  it('reports a renewal with no purchase and no own origin as "sem origem"', () => {
    const { vendas, semOrigem } = atribuirRenovacoes(
      [venda({ idAssinatura: 'x', tipoCobranca: 'RENOVACAO' }), venda({ tipoCobranca: 'RENOVACAO' })],
      origens,
    );

    expect(vendas).toEqual([]);
    expect(semOrigem).toHaveLength(2);
  });

  it('keeps an organic purchase organic: its renewals are not "sem origem"', () => {
    const organicas = origemPorAssinatura([venda({ idAssinatura: 'o', tipoCobranca: 'NOVA_COMPRA' })]);
    const { vendas, semOrigem } = atribuirRenovacoes([venda({ idAssinatura: 'o', tipoCobranca: 'RENOVACAO' })], organicas);

    expect(semOrigem).toEqual([]);
    expect(vendas[0].campanhaId).toBeNull();
  });

  it('does not touch new purchases and ignores renewals as sources', () => {
    const mapa = origemPorAssinatura([venda({ idAssinatura: 'r', tipoCobranca: 'RENOVACAO', campanhaId: 'c1' })]);

    expect(mapa.size).toBe(0);
    expect(atribuirRenovacoes([compra], origens).vendas).toEqual([compra]);
  });
});
