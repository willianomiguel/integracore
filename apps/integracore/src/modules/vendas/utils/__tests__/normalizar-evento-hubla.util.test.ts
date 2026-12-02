import { describe, expect, it } from 'vitest';

import { normalizarEventoHubla } from 'src/modules/vendas/utils/normalizar-evento-hubla.util';

// Estrutura dos exemplos da documentação de webhooks v2 da Hubla.
const fatura = (sobrescrever: Record<string, unknown> = {}) => ({
  id: 'inv-1',
  type: 'sell',
  status: 'paid',
  paymentMethod: 'credit_card',
  currency: 'BRL',
  installments: 12,
  saleDate: '2026-11-20T12:00:00.000Z',
  modifiedAt: '2026-11-20T12:05:00.000Z',
  statusAt: [
    { status: 'unpaid', when: '2026-11-20T11:59:00.000Z' },
    { status: 'paid', when: '2026-11-20T12:01:00.000Z' },
  ],
  amount: { subtotalCents: 112320, discountCents: 0, installmentFeeCents: 0, totalCents: 112320, total: 1123.2 },
  receivers: [
    { role: 'platform', name: 'Hubla Tecnologia LTDA', totalCents: 25778 },
    { role: 'seller', totalCents: 86542 },
  ],
  payer: { firstName: 'Maria', lastName: 'Silva', email: 'maria@exemplo.com', phone: '+5511999999999' },
  paymentSession: {
    ip: '127.0.0.1',
    utm: { source: 'meta', medium: 'paid_social', campaign: 'black__123', content: 'video-1__456', term: 'publico__789' },
    cookies: { fbclid: 'IwAR123' },
  },
  ...sobrescrever,
});

const corpo = (type: string, invoice: Record<string, unknown> = fatura(), extra: Record<string, unknown> = {}) => ({
  type,
  version: '2.0.0',
  event: { product: { id: 'oferta-pro', name: 'Plano Pro' }, invoice, ...extra },
});

describe('normalizarEventoHubla', () => {
  it('maps a paid invoice with net value, Hubla fee, payer and origin', () => {
    expect(normalizarEventoHubla(corpo('invoice.payment_succeeded'))).toEqual({
      tipo: 'VENDA',
      tipoEvento: 'invoice.payment_succeeded',
      venda: {
        gateway: 'HUBLA',
        idExterno: 'inv-1',
        status: 'APROVADA',
        moeda: 'BRL',
        valor: 1123.2,
        valorLiquido: 865.42,
        taxaGateway: 257.78,
        descricao: 'Plano Pro',
        metodoPagamento: 'CARTAO_CREDITO',
        parcelas: 12,
        clienteNome: 'Maria Silva',
        clienteEmail: 'maria@exemplo.com',
        clienteTelefone: '+5511999999999',
        dataEvento: '2026-11-20T12:01:00.000Z',
        motivoRecusa: null,
        utmSource: 'meta',
        utmMedium: 'paid_social',
        utmCampaign: 'black__123',
        utmContent: 'video-1__456',
        utmTerm: 'publico__789',
        fbclid: 'IwAR123',
      },
    });
  });

  it('marks renewals in the description and falls back to saleDate', () => {
    const resultado = normalizarEventoHubla(
      corpo('invoice.payment_succeeded', fatura({ type: 'renewal', statusAt: undefined })),
    );

    expect(resultado.tipo === 'VENDA' && resultado.venda.descricao).toBe('Plano Pro · renovação');
    expect(resultado.tipo === 'VENDA' && resultado.venda.dataEvento).toBe('2026-11-20T12:00:00.000Z');
  });

  it('leaves net and fee empty when the invoice has no receivers', () => {
    const resultado = normalizarEventoHubla(corpo('invoice.payment_succeeded', fatura({ receivers: undefined })));

    expect(resultado.tipo === 'VENDA' && resultado.venda.valorLiquido).toBeNull();
    expect(resultado.tipo === 'VENDA' && resultado.venda.taxaGateway).toBeNull();
  });

  it.each([
    ['invoice.created', 'PENDENTE'],
    ['invoice.payment_failed', 'RECUSADA'],
    ['invoice.expired', 'CANCELADA'],
    ['invoice.refunded', 'REEMBOLSADA'],
  ])('maps %s to %s', (tipo, status) => {
    const resultado = normalizarEventoHubla(corpo(tipo));

    expect(resultado.tipo === 'VENDA' && resultado.venda.status).toBe(status);
  });

  it('only counts a refund request once it is accepted', () => {
    const pendente = normalizarEventoHubla(
      corpo('refund_request.accepted', fatura(), { refund: { id: 'r1', status: 'pending' } }),
    );
    const aceito = normalizarEventoHubla(
      corpo('refund_request.accepted', fatura(), { refund: { id: 'r1', status: 'accepted' } }),
    );

    expect(pendente.tipo).toBe('IGNORADO');
    expect(aceito.tipo === 'VENDA' && aceito.venda.status).toBe('REEMBOLSADA');
  });

  it('turns a status update to chargeback into a chargeback and ignores disputes', () => {
    const chargeback = normalizarEventoHubla(corpo('invoice.status_updated', fatura({ status: 'chargeback' })));
    const disputa = normalizarEventoHubla(corpo('invoice.status_updated', fatura({ status: 'disputed' })));

    expect(chargeback.tipo === 'VENDA' && chargeback.venda.status).toBe('CHARGEBACK');
    expect(disputa.tipo).toBe('IGNORADO');
  });

  it('ignores events without an invoice and unknown types', () => {
    expect(normalizarEventoHubla({ type: 'customer.member_removed', event: {} })).toEqual({
      tipo: 'IGNORADO',
      tipoEvento: 'customer.member_removed',
      idExterno: null,
      motivo: 'Evento Hubla "customer.member_removed" sem fatura (event.invoice.id)',
    });
    expect(normalizarEventoHubla(corpo('invoice.unknown')).tipo).toBe('IGNORADO');
  });
});
