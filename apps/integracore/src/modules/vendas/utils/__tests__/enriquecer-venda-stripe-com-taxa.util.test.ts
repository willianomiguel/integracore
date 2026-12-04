import { describe, expect, it, vi } from 'vitest';

import { enriquecerVendaStripeComTaxa } from 'src/modules/vendas/utils/enriquecer-venda-stripe-com-taxa.util';
import { normalizarEventoStripe } from 'src/modules/vendas/utils/normalizar-evento-stripe.util';
import {
  buscarTaxaStripe,
  extrairTaxaDeCharge,
} from 'src/modules/vendas/vendas-client/buscar-taxa-stripe';

const evento = (type = 'payment_intent.succeeded') => ({
  id: 'evt_1',
  type,
  data: {
    object: { id: 'pi_1', amount: 19700, currency: 'brl', latest_charge: 'ch_1', payment_method_types: ['card'] },
  },
});

const rodar = (buscarTaxa: Parameters<typeof enriquecerVendaStripeComTaxa>[0]['buscarTaxa'], apiKey: string | undefined, tipo?: string) => {
  const e = evento(tipo);
  const avisos: string[] = [];

  return enriquecerVendaStripeComTaxa({
    evento: e,
    resultado: normalizarEventoStripe(e),
    apiKey,
    buscarTaxa,
    registrarAviso: (m) => avisos.push(m),
  }).then((resultado) => ({ resultado, avisos }));
};

describe('enriquecerVendaStripeComTaxa', () => {
  it('preenche líquido e taxa em reais quando há chave e taxa', async () => {
    const buscar = vi.fn().mockResolvedValue({ taxaCentavos: 1034, liquidoCentavos: 18666 });
    const { resultado } = await rodar(buscar, 'rk_test_x');

    expect(buscar).toHaveBeenCalledWith({ idCharge: 'ch_1', apiKey: 'rk_test_x', moedaVenda: 'BRL' });
    expect(resultado).toMatchObject({ tipo: 'VENDA', venda: { valor: 197, valorLiquido: 186.66, taxaGateway: 10.34 } });
  });

  it('sem chave mantém null e não chama a API', async () => {
    const buscar = vi.fn();
    const { resultado } = await rodar(buscar, undefined);

    expect(buscar).not.toHaveBeenCalled();
    expect(resultado).toMatchObject({ tipo: 'VENDA', venda: { valor: 197 } });
    expect(resultado.tipo === 'VENDA' && resultado.venda.valorLiquido).toBeUndefined();
  });

  it('erro de rede mantém a venda sem taxa e não vaza a chave no aviso', async () => {
    const buscar = vi.fn().mockRejectedValue(new Error('Stripe respondeu 500 ao buscar a charge ch_1'));
    const { resultado, avisos } = await rodar(buscar, 'rk_test_x');

    expect(resultado.tipo).toBe('VENDA');
    expect(resultado.tipo === 'VENDA' && resultado.venda.taxaGateway).toBeUndefined();
    expect(avisos.join(' ')).not.toContain('rk_test_x');
  });

  it('taxa nula (moeda diferente) mantém a venda sem taxa', async () => {
    const { resultado } = await rodar(vi.fn().mockResolvedValue(null), 'rk_test_x');

    expect(resultado.tipo === 'VENDA' && resultado.venda.valorLiquido).toBeUndefined();
  });

  it('não busca taxa em eventos que não são payment_intent.succeeded', async () => {
    const buscar = vi.fn();
    await rodar(buscar, 'rk_test_x', 'payment_intent.processing');

    expect(buscar).not.toHaveBeenCalled();
  });
});

describe('extrairTaxaDeCharge', () => {
  const charge = (currency: string) => ({ balance_transaction: { currency, fee: 500, net: 4500 } });

  it('devolve fee e net quando a moeda coincide', () => {
    expect(extrairTaxaDeCharge(charge('brl'), 'BRL')).toEqual({ taxaCentavos: 500, liquidoCentavos: 4500 });
  });

  it('devolve null quando a moeda do balance_transaction difere da venda', () => {
    expect(extrairTaxaDeCharge(charge('usd'), 'BRL')).toBeNull();
  });

  it('devolve null com balance_transaction não expandido', () => {
    expect(extrairTaxaDeCharge({ balance_transaction: 'txn_1' }, 'BRL')).toBeNull();
  });
});

describe('buscarTaxaStripe (fetch simulado)', () => {
  it('chama a charge com expand e não expõe a chave no erro', async () => {
    const fetchFalso = vi.fn().mockResolvedValue({ ok: false, status: 401 });
    vi.stubGlobal('fetch', fetchFalso);

    await expect(buscarTaxaStripe({ idCharge: 'ch_1', apiKey: 'rk_segredo', moedaVenda: 'BRL' })).rejects.toThrow(
      /^(?!.*rk_segredo).*401/,
    );
    expect(fetchFalso.mock.calls[0][0]).toBe('https://api.stripe.com/v1/charges/ch_1?expand[]=balance_transaction');
    vi.unstubAllGlobals();
  });
});

describe('enriquecerVendaStripeComTaxa: API antiga', () => {
  it('usa charges.data[0].id quando não há latest_charge', async () => {
    const e = {
      id: 'evt_2',
      type: 'payment_intent.succeeded',
      data: {
        object: {
          id: 'pi_2',
          amount: 19700,
          currency: 'brl',
          charges: { data: [{ id: 'ch_antiga' }] },
          payment_method_types: ['card'],
        },
      },
    };
    const buscar = vi.fn().mockResolvedValue({ taxaCentavos: 1034, liquidoCentavos: 18666 });
    const resultado = await enriquecerVendaStripeComTaxa({
      evento: e,
      resultado: normalizarEventoStripe(e),
      apiKey: 'rk_test_x',
      buscarTaxa: buscar,
    });

    expect(buscar).toHaveBeenCalledWith({ idCharge: 'ch_antiga', apiKey: 'rk_test_x', moedaVenda: 'BRL' });
    expect(resultado).toMatchObject({ venda: { valorLiquido: 186.66, taxaGateway: 10.34 } });
  });
});
