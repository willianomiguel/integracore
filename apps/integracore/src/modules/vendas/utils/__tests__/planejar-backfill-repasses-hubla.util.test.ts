import { describe, expect, it } from 'vitest';

import { planejarBackfillRepassesHubla } from 'src/modules/vendas/utils/planejar-backfill-repasses-hubla.util';

const payload = (tipo = 'invoice.payment_succeeded', id = 'inv-1') => ({
  type: tipo,
  event: {
    invoice: {
      id,
      currency: 'BRL',
      amount: { totalCents: 10000 },
      receivers: [
        { role: 'platform', name: 'Hubla', totalCents: 1000 },
        { role: 'seller', totalCents: 6000 },
        { role: 'partner', id: 'p1', name: 'Co', totalCents: 3000, email: 'co@exemplo.com' },
      ],
    },
  },
});

describe('planejarBackfillRepassesHubla', () => {
  it('preenche o tipo de cobrança vazio a partir de invoice.type, mesmo sem recebedores', () => {
    const base = payload();
    const semRecebedores = {
      ...base,
      event: { invoice: { ...base.event.invoice, type: 'renewal', receivers: [] } },
    };
    const plano = planejarBackfillRepassesHubla({
      venda: { idExterno: 'inv-1', repasses: [{ papel: 'seller' }], valorRepasses: { amountMicros: 0 } },
      payload: semRecebedores,
    });

    expect(plano).toEqual({ acao: 'PREENCHER', dados: { tipoCobranca: 'RENOVACAO' } });
  });

  it('não troca tipo de cobrança já gravado', () => {
    const base = payload();
    const plano = planejarBackfillRepassesHubla({
      venda: { idExterno: 'inv-1', repasses: [{ papel: 'seller' }], valorRepasses: { amountMicros: 0 }, tipoCobranca: 'NOVA_COMPRA', divisaoResumo: 'x' },
      payload: { ...base, event: { invoice: { ...base.event.invoice, type: 'renewal' } } },
    });

    expect(plano).toEqual({ acao: 'PULAR', motivo: 'JA_PREENCHIDA' });
  });

  it('preenche repasses e valorRepasses de venda sem eles, sem guardar e-mail', () => {
    const plano = planejarBackfillRepassesHubla({ venda: { idExterno: 'inv-1' }, payload: payload() });

    expect(plano).toMatchObject({
      acao: 'PREENCHER',
      dados: { valorRepasses: { amountMicros: 30_000_000, currencyCode: 'BRL' } },
    });
    expect(JSON.stringify(plano)).not.toContain('co@exemplo.com');
    expect(plano.acao === 'PREENCHER' && plano.dados.repasses).toHaveLength(3);
  });

  it('só preenche o campo vazio', () => {
    const plano = planejarBackfillRepassesHubla({
      venda: { idExterno: 'inv-1', repasses: [{ papel: 'seller' }], valorRepasses: null },
      payload: payload(),
    });

    expect(plano.acao === 'PREENCHER' && Object.keys(plano.dados)).toEqual(['valorRepasses', 'divisaoResumo']);
  });

  it('valorRepasses 0 já gravado conta como preenchido', () => {
    expect(
      planejarBackfillRepassesHubla({
        venda: { idExterno: 'inv-1', repasses: [{ papel: 'seller' }], valorRepasses: { amountMicros: 0 }, divisaoResumo: 'x' },
        payload: payload(),
      }),
    ).toEqual({ acao: 'PULAR', motivo: 'JA_PREENCHIDA' });
  });

  it('pula sem evento, evento de outro tipo ou de outra fatura, e sem recebedores', () => {
    expect(planejarBackfillRepassesHubla({ venda: { idExterno: 'inv-1' }, payload: null })).toEqual({ acao: 'PULAR', motivo: 'SEM_EVENTO' });
    expect(planejarBackfillRepassesHubla({ venda: { idExterno: 'inv-1' }, payload: payload('invoice.created') })).toEqual({ acao: 'PULAR', motivo: 'EVENTO_INVALIDO' });
    expect(planejarBackfillRepassesHubla({ venda: { idExterno: 'inv-1' }, payload: payload(undefined, 'outra') })).toEqual({ acao: 'PULAR', motivo: 'EVENTO_INVALIDO' });
    expect(
      planejarBackfillRepassesHubla({
        venda: { idExterno: 'inv-1' },
        payload: { type: 'invoice.payment_succeeded', event: { invoice: { id: 'inv-1' } } },
      }),
    ).toEqual({ acao: 'PULAR', motivo: 'SEM_RECEBEDORES' });
  });
});
