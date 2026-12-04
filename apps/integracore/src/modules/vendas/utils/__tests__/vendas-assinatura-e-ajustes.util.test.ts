import { afterEach, describe, expect, it, vi } from 'vitest';

import { resumirDivisaoRepasses } from 'src/modules/vendas/utils/resumir-divisao-repasses.util';
import { enriquecerVendaStripeComTaxa } from 'src/modules/vendas/utils/enriquecer-venda-stripe-com-taxa.util';
import { montarDadosVenda } from 'src/modules/vendas/utils/montar-dados-venda.util';
import { normalizarEventoHubla } from 'src/modules/vendas/utils/normalizar-evento-hubla.util';
import { normalizarEventoStripe } from 'src/modules/vendas/utils/normalizar-evento-stripe.util';
import { normalizarTipoCobranca } from 'src/modules/vendas/utils/normalizar-tipo-cobranca.util';
import {
  orcamentoEsgotado,
  planejarBackfillRepassesHubla,
  removerCamposJaGravados,
} from 'src/modules/vendas/utils/planejar-backfill-repasses-hubla.util';
import {
  buscarInvoiceStripe,
  extrairDadosDeInvoice,
} from 'src/modules/vendas/vendas-client/buscar-invoice-stripe';

const hubla = (fatura: Record<string, unknown>) =>
  normalizarEventoHubla({
    type: 'invoice.payment_succeeded',
    event: { invoice: { id: 'inv-1', status: 'paid', amount: { totalCents: 10000 }, ...fatura } },
  });

describe('idAssinatura - Hubla', () => {
  it('lê event.invoice.subscriptionId', () => {
    const r = hubla({ subscriptionId: 'sub-1', type: 'sell' });

    expect(r.tipo === 'VENDA' && r.venda.idAssinatura).toBe('sub-1');
  });

  it('compra nova e renovação da mesma assinatura têm o mesmo idAssinatura', () => {
    const nova = hubla({ id: 'a', subscriptionId: 'sub-1', type: 'sell' });
    const renovacao = hubla({ id: 'b', subscriptionId: 'sub-1', type: 'renewal' });

    expect(nova.tipo === 'VENDA' && nova.venda.idAssinatura).toBe(renovacao.tipo === 'VENDA' && renovacao.venda.idAssinatura);
  });

  it('sem subscriptionId fica null e não entra na gravação (não apaga o valor gravado)', () => {
    const r = hubla({});

    expect(r.tipo === 'VENDA' && r.venda.idAssinatura).toBeNull();
    expect(r.tipo === 'VENDA' && 'idAssinatura' in montarDadosVenda(r.venda)).toBe(false);
    expect(montarDadosVenda({ gateway: 'HUBLA', idExterno: 'x', status: 'APROVADA', idAssinatura: 's' }).idAssinatura).toBe('s');
  });
});

describe('Hubla somarRepasses', () => {
  const valorRepasses = (receivers: unknown[]) => {
    const r = hubla({ receivers });

    return r.tipo === 'VENDA' ? r.venda.valorRepasses : 'x';
  };

  it('terceiro com valor desconhecido torna a soma desconhecida (null), não 0', () => {
    expect(valorRepasses([{ role: 'seller', totalCents: 6000 }, { role: 'partner', totalCents: null }])).toBeNull();
    expect(valorRepasses([{ role: 'partner', totalCents: -5 }])).toBeNull();
  });

  it('soma normal e seller/platform com valor nulo não afetam', () => {
    expect(valorRepasses([{ role: 'seller' }, { role: 'partner', totalCents: 3000 }])).toBe(30);
    expect(valorRepasses([{ role: 'seller', totalCents: 7000 }])).toBe(0);
  });
});

describe('normalizarTipoCobranca - aliases', () => {
  it.each([
    ['Compra nova', 'NOVA_COMPRA'],
    ['COMPRA_NOVA', 'NOVA_COMPRA'],
    ['compra-nova', 'NOVA_COMPRA'],
    ['Renovação de assinatura', 'RENOVACAO'],
    ['renovacao_assinatura', 'RENOVACAO'],
    ['  Renovação  ', 'RENOVACAO'],
    ['Upgrade', 'UPGRADE'],
  ])('%s -> %s', (entrada, esperado) => expect(normalizarTipoCobranca(entrada)).toBe(esperado));

  it('desconhecido ou vazio vira null', () => {
    expect(normalizarTipoCobranca('outra coisa')).toBeNull();
    expect(normalizarTipoCobranca('')).toBeNull();
    expect(normalizarTipoCobranca(undefined)).toBeNull();
  });
});

describe('divisaoResumo', () => {
  const repasses = [
    { papel: 'seller', rotulo: 'Você (produtor)', nome: 'Fulano', identificador: null, valorCentavos: 50000 },
    { papel: 'platform', rotulo: 'Hubla (taxa)', nome: 'Hubla LTDA', identificador: null, valorCentavos: 10000 },
    { papel: 'partner', rotulo: 'Co-produtor', nome: 'Beltrano', identificador: 'p1', valorCentavos: 30000 },
    { papel: 'affiliate', rotulo: 'Afiliado', nome: null, identificador: null, valorCentavos: null },
  ];

  it('monta texto simples, com nome só nos terceiros e "valor não informado" para null', () => {
    expect(resumirDivisaoRepasses(repasses)).toBe(
      'Você (produtor): R$ 500,00 · Hubla (taxa): R$ 100,00 · Co-produtor Beltrano: R$ 300,00 · Afiliado: valor não informado',
    );
    expect(resumirDivisaoRepasses([])).toBeNull();
    expect(resumirDivisaoRepasses(null)).toBeNull();
  });

  it('o evento Hubla grava divisaoResumo junto com repasses', () => {
    const r = hubla({ receivers: [{ role: 'seller', totalCents: 6000 }, { role: 'partner', name: 'Co', totalCents: 4000 }] });

    expect(r.tipo === 'VENDA' && r.venda.divisaoResumo).toBe('Você (produtor): R$ 60,00 · Co-produtor Co: R$ 40,00');
    expect(r.tipo === 'VENDA' && montarDadosVenda(r.venda).divisaoResumo).toBe('Você (produtor): R$ 60,00 · Co-produtor Co: R$ 40,00');
  });

  it('backfill preenche divisaoResumo vazio mesmo com repasses já gravados', () => {
    const plano = planejarBackfillRepassesHubla({
      venda: { idExterno: 'inv-1', tipoCobranca: 'NOVA_COMPRA', idAssinatura: 's', repasses: [{ papel: 'seller' }], valorRepasses: { amountMicros: 0 } },
      payload: {
        type: 'invoice.payment_succeeded',
        event: { invoice: { id: 'inv-1', amount: { totalCents: 10000 }, receivers: [{ role: 'seller', totalCents: 10000 }] } },
      },
    });

    expect(plano).toEqual({ acao: 'PREENCHER', dados: { divisaoResumo: 'Você (produtor): R$ 100,00' } });
  });
});

describe('backfill - idAssinatura, campos parciais e orçamento', () => {
  const payload = {
    type: 'invoice.payment_succeeded',
    event: {
      invoice: {
        id: 'inv-1',
        type: 'renewal',
        subscriptionId: 'sub-9',
        amount: { totalCents: 10000 },
        receivers: [{ role: 'seller', totalCents: 10000 }],
      },
    },
  };

  it('preenche idAssinatura vazio', () => {
    const plano = planejarBackfillRepassesHubla({
      venda: { idExterno: 'inv-1', tipoCobranca: 'RENOVACAO', repasses: [{ papel: 'seller' }], valorRepasses: { amountMicros: 0 }, divisaoResumo: 'x' },
      payload,
    });

    expect(plano).toEqual({ acao: 'PREENCHER', dados: { idAssinatura: 'sub-9' } });
  });

  it('não troca idAssinatura já gravado', () => {
    const plano = planejarBackfillRepassesHubla({
      venda: { idExterno: 'inv-1', tipoCobranca: 'RENOVACAO', repasses: [{ papel: 'seller' }], valorRepasses: { amountMicros: 0 }, idAssinatura: 'outra', divisaoResumo: 'x' },
      payload,
    });

    expect(plano).toEqual({ acao: 'PULAR', motivo: 'JA_PREENCHIDA' });
  });

  it('removerCamposJaGravados tira só o que um webhook já gravou', () => {
    const dados = { tipoCobranca: 'RENOVACAO' as const, idAssinatura: 'sub-9', repasses: [] };

    expect(removerCamposJaGravados(dados, { tipoCobranca: 'RENOVACAO' })).toEqual({ idAssinatura: 'sub-9', repasses: [] });
    expect(removerCamposJaGravados(dados, { tipoCobranca: 'UPGRADE', idAssinatura: 'x', repasses: [{ papel: 's' }] })).toBeNull();
    expect(removerCamposJaGravados(dados, null)).toEqual(dados);
    expect(removerCamposJaGravados({ idAssinatura: 'a' }, { idAssinatura: '' })).toEqual({ idAssinatura: 'a' });
  });

  it('orcamentoEsgotado para ao passar de 240 s', () => {
    expect(orcamentoEsgotado(0, 239_999)).toBe(false);
    expect(orcamentoEsgotado(0, 240_000)).toBe(true);
    expect(orcamentoEsgotado(1000, 5000, 3000)).toBe(true);
  });
});

describe('Stripe - invoice', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('extrairDadosDeInvoice lê billing_reason e a assinatura nos dois formatos de API', () => {
    expect(extrairDadosDeInvoice({ billing_reason: 'subscription_cycle', subscription: 'sub_1' })).toEqual({
      tipoCobranca: 'RENOVACAO',
      idAssinatura: 'sub_1',
    });
    expect(
      extrairDadosDeInvoice({
        billing_reason: 'subscription_create',
        parent: { subscription_details: { subscription: 'sub_2' } },
      }),
    ).toEqual({ tipoCobranca: 'NOVA_COMPRA', idAssinatura: 'sub_2' });
    expect(extrairDadosDeInvoice({ billing_reason: 'subscription_update', subscription: { id: 'sub_3' } })).toEqual({
      tipoCobranca: 'UPGRADE',
      idAssinatura: 'sub_3',
    });
    expect(extrairDadosDeInvoice({ billing_reason: 'manual' })).toBeNull();
    expect(extrairDadosDeInvoice(null)).toBeNull();
  });

  const evento = {
    type: 'payment_intent.succeeded',
    data: { object: { id: 'pi_1', amount: 19700, currency: 'brl', latest_charge: 'ch_1' } },
  };
  const rodar = (buscarInvoice: Parameters<typeof enriquecerVendaStripeComTaxa>[0]['buscarInvoice'], buscarTaxa = vi.fn().mockResolvedValue({ taxaCentavos: 1000, liquidoCentavos: 18700 })) =>
    enriquecerVendaStripeComTaxa({
      evento,
      resultado: normalizarEventoStripe(evento),
      apiKey: 'rk_test_x',
      buscarTaxa,
      buscarInvoice,
    });

  it('grava tipo e idAssinatura da invoice junto com a taxa', async () => {
    const buscar = vi.fn().mockResolvedValue({ tipoCobranca: 'RENOVACAO', idAssinatura: 'sub_1' });
    const r = await rodar(buscar);

    expect(buscar).toHaveBeenCalledWith({ idPaymentIntent: 'pi_1', idCharge: 'ch_1', apiKey: 'rk_test_x' });
    expect(r).toMatchObject({ venda: { tipoCobranca: 'RENOVACAO', idAssinatura: 'sub_1', taxaGateway: 10, valorLiquido: 187 } });
  });

  it('falha na invoice segue sem tipo e mantém a taxa; falha na taxa mantém o tipo', async () => {
    const semInvoice = await rodar(vi.fn().mockRejectedValue(new Error('Stripe respondeu 500')));

    expect(semInvoice).toMatchObject({ venda: { taxaGateway: 10 } });
    expect(semInvoice.tipo === 'VENDA' && semInvoice.venda.tipoCobranca).toBeNull();

    const semTaxa = await rodar(
      vi.fn().mockResolvedValue({ tipoCobranca: 'NOVA_COMPRA', idAssinatura: null }),
      vi.fn().mockRejectedValue(new Error('x')),
    );

    expect(semTaxa).toMatchObject({ venda: { tipoCobranca: 'NOVA_COMPRA' } });
    expect(semTaxa.tipo === 'VENDA' && semTaxa.venda.idAssinatura).toBeNull();
  });

  it('sem buscarInvoice o comportamento anterior é mantido', async () => {
    expect(await rodar(undefined)).toMatchObject({ venda: { taxaGateway: 10 } });
  });

  const resposta = (corpo: unknown, ok = true) => ({ ok, status: ok ? 200 : 404, json: async () => corpo });

  it('buscarInvoiceStripe usa invoice_payments (API nova)', async () => {
    const fetchFake = vi.fn().mockResolvedValue(
      resposta({ data: [{ invoice: { billing_reason: 'subscription_cycle', parent: { subscription_details: { subscription: 'sub_1' } } } }] }),
    );

    vi.stubGlobal('fetch', fetchFake);

    expect(await buscarInvoiceStripe({ idPaymentIntent: 'pi_1', idCharge: 'ch_1', apiKey: 'k' })).toEqual({
      tipoCobranca: 'RENOVACAO',
      idAssinatura: 'sub_1',
    });
    expect(String(fetchFake.mock.calls[0][0])).toContain('/invoice_payments?payment[type]=payment_intent&payment[payment_intent]=pi_1');
  });

  it('buscarInvoiceStripe cai para charge.invoice quando invoice_payments falha (API antiga)', async () => {
    const fetchFake = vi
      .fn()
      .mockResolvedValueOnce(resposta({}, false))
      .mockResolvedValueOnce(resposta({ invoice: 'in_1' }))
      .mockResolvedValueOnce(resposta({ billing_reason: 'subscription_create', subscription: 'sub_7' }));

    vi.stubGlobal('fetch', fetchFake);

    expect(await buscarInvoiceStripe({ idPaymentIntent: 'pi_1', idCharge: 'ch_1', apiKey: 'k' })).toEqual({
      tipoCobranca: 'NOVA_COMPRA',
      idAssinatura: 'sub_7',
    });
  });

  it('buscarInvoiceStripe: pagamento sem invoice devolve null; tudo falhando lança sem vazar a chave', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(resposta({ data: [] })).mockResolvedValueOnce(resposta({ invoice: null })));
    expect(await buscarInvoiceStripe({ idPaymentIntent: 'pi_1', idCharge: 'ch_1', apiKey: 'segredo' })).toBeNull();

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(resposta({}, false)));
    await expect(buscarInvoiceStripe({ idPaymentIntent: 'pi_1', idCharge: 'ch_1', apiKey: 'segredo' })).rejects.toThrow(
      /^(?!.*segredo)/,
    );
  });
});
