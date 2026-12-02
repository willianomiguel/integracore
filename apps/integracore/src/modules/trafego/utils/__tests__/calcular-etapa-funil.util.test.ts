import { describe, expect, it } from 'vitest';

import { calcularEtapaFunil } from 'src/modules/trafego/utils/calcular-etapa-funil.util';

const venda = (status: string) => ({ status, dataEvento: null });

describe('calcularEtapaFunil', () => {
  it('is a lead with no sale and no checkout', () => {
    expect(calcularEtapaFunil({ vendas: [], iniciouCheckout: false })).toBe('LEAD');
  });

  it('is in checkout when the checkout was opened or a payment was attempted', () => {
    expect(calcularEtapaFunil({ vendas: [], iniciouCheckout: true })).toBe('CHECKOUT');
    expect(calcularEtapaFunil({ vendas: [venda('RECUSADA')], iniciouCheckout: false })).toBe('CHECKOUT');
  });

  it('is a customer when any payment is approved, even after a refund', () => {
    expect(calcularEtapaFunil({ vendas: [venda('REEMBOLSADA'), venda('APROVADA')], iniciouCheckout: false })).toBe('CLIENTE');
  });

  it('is refunded when every paid sale was refunded or charged back', () => {
    expect(calcularEtapaFunil({ vendas: [venda('REEMBOLSADA'), venda('CHARGEBACK')], iniciouCheckout: true })).toBe('REEMBOLSADO');
  });
});
