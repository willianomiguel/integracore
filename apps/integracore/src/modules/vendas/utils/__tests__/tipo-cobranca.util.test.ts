import { describe, expect, it } from 'vitest';

import { type VendaParaMetricas } from 'src/modules/vendas/types/venda-para-metricas';
import { calcularMetricasVendas } from 'src/modules/vendas/utils/calcular-metricas-vendas.util';
import { mapearRegistroVenda } from 'src/modules/vendas/utils/mapear-registro-venda.util';
import { montarDadosVenda } from 'src/modules/vendas/utils/montar-dados-venda.util';
import { normalizarEventoHubla } from 'src/modules/vendas/utils/normalizar-evento-hubla.util';
import { normalizarEventoStripe } from 'src/modules/vendas/utils/normalizar-evento-stripe.util';
import { normalizarTipoCobranca } from 'src/modules/vendas/utils/normalizar-tipo-cobranca.util';
import { normalizarWebhookGenerico } from 'src/modules/vendas/utils/normalizar-webhook-generico.util';

const hubla = (type: string | undefined) =>
  normalizarEventoHubla({
    type: 'invoice.payment_succeeded',
    event: {
      product: { name: 'Plano Pro' },
      invoice: { id: 'inv-1', type, status: 'paid', amount: { totalCents: 15700 } },
    },
  });

const tipoHubla = (type: string | undefined) => {
  const resultado = hubla(type);

  return resultado.tipo === 'VENDA' ? resultado.venda.tipoCobranca : 'nao-e-venda';
};

const stripe = (objeto: Record<string, unknown>) => {
  const resultado = normalizarEventoStripe({
    type: 'payment_intent.succeeded',
    data: { object: { id: 'pi_1', amount: 1000, currency: 'brl', ...objeto } },
  });

  return resultado.tipo === 'VENDA' ? resultado.venda.tipoCobranca : 'nao-e-venda';
};

describe('tipoCobranca - Hubla', () => {
  it('maps invoice.type sell to NOVA_COMPRA', () => expect(tipoHubla('sell')).toBe('NOVA_COMPRA'));
  it('maps renewal to RENOVACAO', () => expect(tipoHubla('renewal')).toBe('RENOVACAO'));
  it('maps upgrade to UPGRADE', () => expect(tipoHubla('upgrade')).toBe('UPGRADE'));
  it('leaves standalone, unknown and missing types as null', () => {
    expect(tipoHubla('standalone')).toBeNull();
    expect(tipoHubla('algo-novo')).toBeNull();
    expect(tipoHubla(undefined)).toBeNull();
  });
  it('keeps the description suffix for renewals', () => {
    const resultado = hubla('renewal');

    expect(resultado.tipo === 'VENDA' && resultado.venda.descricao).toBe('Plano Pro · renovação');
  });
});

describe('tipoCobranca - Stripe', () => {
  it('reads billing_reason on the object or on an expanded invoice', () => {
    expect(stripe({ billing_reason: 'subscription_create' })).toBe('NOVA_COMPRA');
    expect(stripe({ invoice: { billing_reason: 'subscription_cycle' } })).toBe('RENOVACAO');
    expect(stripe({ billing_reason: 'subscription_update' })).toBe('UPGRADE');
  });
  it('stays null without evidence (plain PaymentIntent, invoice id only, other reasons)', () => {
    expect(stripe({})).toBeNull();
    expect(stripe({ invoice: 'in_123' })).toBeNull();
    expect(stripe({ billing_reason: 'manual' })).toBeNull();
  });
});

describe('tipoCobranca - genérico e gravação', () => {
  const generico = (extra: Record<string, unknown>) => {
    const resultado = normalizarWebhookGenerico({ idExterno: 'x', status: 'APROVADA', ...extra });

    return resultado.tipo === 'VENDA' ? resultado.venda.tipoCobranca : 'nao-e-venda';
  };

  it('accepts the optional field and ignores invalid values', () => {
    expect(generico({ tipoCobranca: 'RENOVACAO' })).toBe('RENOVACAO');
    expect(generico({ tipoCobranca: 'renovação' })).toBe('RENOVACAO');
    expect(generico({ tipoCobranca: 'invalido' })).toBeNull();
    expect(generico({})).toBeNull();
  });

  it('normalizarTipoCobranca handles case, accents and spaces', () => {
    expect(normalizarTipoCobranca('Nova compra')).toBe('NOVA_COMPRA');
    expect(normalizarTipoCobranca(null)).toBeNull();
  });

  it('only writes the field when the event carries it (never blanks a stored value)', () => {
    const base = { gateway: 'HUBLA' as const, idExterno: 'i', status: 'APROVADA' as const };

    expect(montarDadosVenda({ ...base, tipoCobranca: 'RENOVACAO' }).tipoCobranca).toBe('RENOVACAO');
    expect('tipoCobranca' in montarDadosVenda({ ...base, tipoCobranca: null })).toBe(false);
    expect('tipoCobranca' in montarDadosVenda(base)).toBe(false);
  });

  it('maps the record value and drops unknown ones', () => {
    expect(mapearRegistroVenda({ id: '1', tipoCobranca: 'UPGRADE' }).tipoCobranca).toBe('UPGRADE');
    expect(mapearRegistroVenda({ id: '1', tipoCobranca: 'X' }).tipoCobranca).toBeNull();
  });
});

describe('tipoCobranca - métricas', () => {
  const venda = (parcial: Partial<VendaParaMetricas>): VendaParaMetricas => ({
    status: 'APROVADA',
    gateway: 'HUBLA',
    metodoPagamento: 'PIX',
    valor: 100,
    valorLiquido: null,
    taxaGateway: null,
    dataEvento: '2026-11-10T12:00:00.000Z',
    ...parcial,
  });

  it('counts new purchases (including untyped), renewals and upgrades so they add up to the gross revenue', () => {
    const metricas = calcularMetricasVendas([
      venda({ tipoCobranca: 'NOVA_COMPRA', valor: 157 }),
      venda({ tipoCobranca: 'NOVA_COMPRA', valor: 100.1, status: 'REEMBOLSADA' }),
      venda({ tipoCobranca: 'RENOVACAO', valor: 50.2 }),
      venda({ tipoCobranca: 'UPGRADE', valor: 30 }),
      venda({ tipoCobranca: null, valor: 999 }),
      venda({ tipoCobranca: 'RENOVACAO', valor: 70, status: 'PENDENTE' }),
      venda({ tipoCobranca: 'NOVA_COMPRA', valor: 80, status: 'RECUSADA' }),
    ]);

    expect(metricas).toMatchObject({
      quantidadeComprasNovas: 3,
      valorComprasNovas: 1256.1,
      quantidadeSemTipo: 1,
      valorSemTipo: 999,
      quantidadeRenovacoes: 1,
      valorRenovacoes: 50.2,
      quantidadeUpgrades: 1,
      valorUpgrades: 30,
    });
    expect(metricas.valorComprasNovas + metricas.valorRenovacoes + metricas.valorUpgrades).toBeCloseTo(
      metricas.faturamentoBruto,
      2,
    );
  });
});
