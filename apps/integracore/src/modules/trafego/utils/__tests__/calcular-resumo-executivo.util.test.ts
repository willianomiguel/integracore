import { describe, expect, it } from 'vitest';

import { calcularResumoExecutivo } from 'src/modules/trafego/utils/calcular-resumo-executivo.util';

const venda = (status: string, valor: number, extra: Record<string, unknown> = {}) => ({
  status,
  dataEvento: '2026-11-15T15:00:00.000Z',
  valor,
  valorLiquido: null,
  taxaGateway: null,
  ...extra,
});

describe('calcularResumoExecutivo', () => {
  it('computes revenue, refunds, MER and CAC in cents', () => {
    const resumo = calcularResumoExecutivo({
        vendas: [
          venda('APROVADA', 97, { valorLiquido: 90.1 }),
          venda('APROVADA', 197, { taxaGateway: 9.85 }),
          venda('REEMBOLSADA', 97),
          venda('RECUSADA', 497),
          { ...venda('APROVADA', 1000), dataEvento: '2026-10-01T12:00:00.000Z' },
        ],
        gasto: 100.1,
        datasCliente: ['2026-11-10T12:00:00.000Z', '2026-11-20T12:00:00.000Z', '2026-09-01T12:00:00.000Z'],
        inicio: '2026-11-01',
        fim: '2026-11-30',
      });

    // Sem UTM nem campanha, nada é de anúncio: o MER fica em zero, não em 294 ÷ gasto.
    expect(resumo.mer).toBe(0);
    expect({ ...resumo, mer: null }).toEqual({
      faturamento: 391,
      receitaLiquida: 277.25,
      faturamentoAnuncio: 0,
      faturamentoOrganico: 391,
      receitaLiquidaAnuncio: 0,
      receitaLiquidaOrganica: 277.25,
      compraNovaAnuncio: { quantidade: 0, faturamento: 0, receitaLiquida: 0 },
      compraNovaOrganica: { quantidade: 3, faturamento: 391, receitaLiquida: 277.25 },
      renovacoes: { quantidade: 0, faturamento: 0, receitaLiquida: 0 },
      compraNovaAnuncioAprovada: { quantidade: 0, faturamento: 0, receitaLiquida: 0 },
      compraNovaAnuncioDevolvidas: 0,
      semTipoQuantidade: 3,
      semLiquidoQuantidade: 0,
      semLiquidoValor: 0,
      faturamentoAprovado: 294,
      taxas: 9.85,
      repassesTerceiros: 0,
      repassesPorRecebedor: [],
      descontosNaoDetalhados: 6.9,
      descontosNaoDetalhadosQuantidade: 1,
      diferencaNaoExplicada: 0,
      devolvido: 97,
      quantidadeDevolvidas: 1,
      gasto: 100.1,
      mer: null,
      novosClientes: 2,
      cac: 50.05,
    });
  });

  it('returns null MER and CAC without spend or new customers', () => {
    const resumo = calcularResumoExecutivo({ vendas: [], gasto: 0, datasCliente: [], inicio: '2026-11-01', fim: '2026-11-30' });

    expect(resumo.mer).toBeNull();
    expect(resumo.cac).toBeNull();
  });
});

describe('calcularResumoExecutivo: anúncio x orgânica', () => {
  const periodo = { inicio: '2026-11-01', fim: '2026-11-30', datasCliente: [] };
  const plataformaPorCampanha = { c1: 'META_ADS', c2: 'ORGANICO' };

  it('keeps totals, splits ad vs organic and uses only ad sales in the MER', () => {
    const resumo = calcularResumoExecutivo({
      vendas: [
        venda('APROVADA', 100, { valorLiquido: 90, campanhaId: 'c1' }),
        venda('APROVADA', 50, { valorLiquido: 45, utmMedium: 'paid_social' }),
        venda('REEMBOLSADA', 30, { taxaGateway: 3, campanhaId: 'c1' }),
        venda('APROVADA', 400, { valorLiquido: 380 }), // live sem UTM
        venda('APROVADA', 70, { valorLiquido: 60, utmMedium: 'organic' }),
        venda('APROVADA', 20, { valorLiquido: 18, campanhaId: 'c2', utmMedium: 'cpc' }),
      ],
      gasto: 75,
      ...periodo,
      plataformaPorCampanha,
    });

    expect(resumo.faturamento).toBe(670);
    expect(resumo.faturamentoAnuncio).toBe(180);
    expect(resumo.faturamentoOrganico).toBe(490);
    expect(resumo.receitaLiquida).toBe(593);
    expect(resumo.receitaLiquidaAnuncio).toBe(135);
    expect(resumo.receitaLiquidaOrganica).toBe(458);
    expect(resumo.mer).toBe(150 / 75);
  });

  it('separates new ad purchase, new organic purchase and renewals/upgrades; only new ad purchases feed the MER', () => {
    const resumo = calcularResumoExecutivo({
      vendas: [
        venda('APROVADA', 100, { valorLiquido: 90, campanhaId: 'c1', tipoCobranca: 'NOVA_COMPRA' }),
        venda('APROVADA', 50, { valorLiquido: 45, campanhaId: 'c1' }), // sem tipo: conta como compra nova
        venda('APROVADA', 200, { valorLiquido: 180, campanhaId: 'c1', tipoCobranca: 'RENOVACAO' }),
        venda('APROVADA', 80, { valorLiquido: 70, utmMedium: 'paid_social', tipoCobranca: 'UPGRADE' }),
        venda('APROVADA', 40, { valorLiquido: 36, tipoCobranca: 'NOVA_COMPRA' }),
        venda('REEMBOLSADA', 30, { taxaGateway: 3, campanhaId: 'c1', tipoCobranca: 'NOVA_COMPRA' }),
      ],
      gasto: 75,
      ...periodo,
      plataformaPorCampanha,
    });

    expect(resumo.compraNovaAnuncio).toEqual({ quantidade: 3, faturamento: 180, receitaLiquida: 135 });
    expect(resumo.compraNovaOrganica).toEqual({ quantidade: 1, faturamento: 40, receitaLiquida: 36 });
    expect(resumo.renovacoes).toEqual({ quantidade: 2, faturamento: 280, receitaLiquida: 250 });
    expect(resumo.semTipoQuantidade).toBe(1);
    expect(resumo.faturamento).toBe(500);
    expect(resumo.mer).toBe(150 / 75);
  });

  it('does not turn gross into net when the gateway reported neither net value nor fee (Stripe)', () => {
    const resumo = calcularResumoExecutivo({
      vendas: [
        venda('APROVADA', 197, { campanhaId: 'c1' }),
        venda('APROVADA', 100, { valorLiquido: 90, campanhaId: 'c1' }),
        venda('APROVADA', 50, { taxaGateway: 5 }),
      ],
      gasto: 0,
      ...periodo,
      plataformaPorCampanha,
    });

    expect(resumo.faturamento).toBe(347);
    expect(resumo.receitaLiquida).toBe(135);
    expect(resumo.receitaLiquidaAnuncio).toBe(90);
    expect(resumo.semLiquidoQuantidade).toBe(1);
    expect(resumo.semLiquidoValor).toBe(197);
  });
});

describe('calcularResumoExecutivo: para onde foi o faturamento', () => {
  const periodo = { inicio: '2026-11-01', fim: '2026-11-30', datasCliente: [], gasto: 0 };

  it('closes a Hubla sale with partner and affiliate', () => {
    const resumo = calcularResumoExecutivo({
      vendas: [
        {
          ...venda('APROVADA', 100, { valorLiquido: 70, taxaGateway: 10, valorRepasses: 20 }),
          repasses: [
            { papel: 'seller', rotulo: 'Produtor', nome: null, identificador: null, valorCentavos: 7000 },
            { papel: 'partner', rotulo: 'Co-produtor', nome: 'Fulano', identificador: null, valorCentavos: 1500 },
            { papel: 'affiliate', rotulo: 'Afiliado', nome: null, identificador: null, valorCentavos: 500 },
          ],
        },
      ],
      ...periodo,
    });

    expect(resumo.taxas).toBe(10);
    expect(resumo.repassesTerceiros).toBe(20);
    expect(resumo.repassesPorRecebedor).toEqual([
      { rotulo: 'Co-produtor · Fulano', valor: 15 },
      { rotulo: 'Afiliado', valor: 5 },
    ]);
    expect(resumo.diferencaNaoExplicada).toBe(0);
  });

  it('closes a sale without repasses and shows the gap when the parts do not add up', () => {
    const fecha = calcularResumoExecutivo({ vendas: [venda('APROVADA', 100, { valorLiquido: 90, taxaGateway: 10 })], ...periodo });
    const gap = calcularResumoExecutivo({ vendas: [venda('APROVADA', 100, { valorLiquido: 80, taxaGateway: 10, valorRepasses: 0 })], ...periodo });

    expect(fecha.repassesTerceiros).toBe(0);
    expect(fecha.repassesPorRecebedor).toEqual([]);
    expect(fecha.diferencaNaoExplicada).toBe(0);
    expect(gap.diferencaNaoExplicada).toBe(10);
  });

  it('sends an old Hubla sale (net and fee known, repasses unknown) to undisclosed discounts, not to the gap', () => {
    const resumo = calcularResumoExecutivo({
      vendas: [venda('APROVADA', 100, { valorLiquido: 70, taxaGateway: 10, valorRepasses: null, repasses: null })],
      ...periodo,
    });

    expect(resumo.descontosNaoDetalhados).toBe(20);
    expect(resumo.descontosNaoDetalhadosQuantidade).toBe(1);
    expect(resumo.diferencaNaoExplicada).toBe(0);
  });

  it('sends a sale with net but no fee to undisclosed discounts', () => {
    const resumo = calcularResumoExecutivo({
      vendas: [venda('APROVADA', 100, { valorLiquido: 85, valorRepasses: 0 })],
      ...periodo,
    });

    expect(resumo.descontosNaoDetalhados).toBe(15);
    expect(resumo.diferencaNaoExplicada).toBe(0);
  });

  it('puts a negative remainder in the gap with sign, even when a part is unknown', () => {
    const resumo = calcularResumoExecutivo({
      vendas: [venda('APROVADA', 100, { valorLiquido: 95, taxaGateway: 10, valorRepasses: null })],
      ...periodo,
    });

    expect(resumo.descontosNaoDetalhados).toBe(0);
    expect(resumo.diferencaNaoExplicada).toBe(-5);
  });

  it('keeps parts closing the approved revenue', () => {
    const resumo = calcularResumoExecutivo({
      vendas: [
        venda('APROVADA', 100, { valorLiquido: 70, taxaGateway: 10, valorRepasses: null }),
        venda('APROVADA', 50, { valorLiquido: 45 }),
        venda('APROVADA', 197),
        venda('APROVADA', 100, { valorLiquido: 80, taxaGateway: 10, valorRepasses: 0 }),
      ],
      ...periodo,
    });
    const partes =
      resumo.receitaLiquida + resumo.taxas + resumo.repassesTerceiros + resumo.semLiquidoValor + resumo.descontosNaoDetalhados + resumo.diferencaNaoExplicada;

    expect(Math.round(partes * 100)).toBe(Math.round(resumo.faturamentoAprovado * 100));
  });

  it('discounts known repasses from net derived as value minus fee (no inflated net)', () => {
    const resumo = calcularResumoExecutivo({
      vendas: [venda('APROVADA', 100, { taxaGateway: 10, valorRepasses: 20 })],
      ...periodo,
    });

    expect(resumo.receitaLiquida).toBe(70);
    expect(resumo.diferencaNaoExplicada).toBe(0);
    expect(resumo.descontosNaoDetalhados).toBe(0);
  });

  it('groups receivers by role and identifier, and keeps unknown values as null', () => {
    const resumo = calcularResumoExecutivo({
      vendas: [
        {
          ...venda('APROVADA', 100, { valorLiquido: 60, taxaGateway: 10, valorRepasses: 30 }),
          repasses: [
            { papel: 'partner', rotulo: 'Co-produtor', nome: 'Fulano', identificador: 'a1', valorCentavos: 1000 },
            { papel: 'partner', rotulo: 'Co-produtor', nome: 'Fulano S.A.', identificador: 'a1', valorCentavos: 500 },
            { papel: 'partner', rotulo: 'Co-produtor', nome: 'Fulano', identificador: 'b2', valorCentavos: 1500 },
            { papel: 'affiliate', rotulo: 'Afiliado', nome: null, identificador: null, valorCentavos: null },
          ],
        },
      ],
      ...periodo,
    });

    expect(resumo.repassesPorRecebedor).toEqual([
      { rotulo: 'Co-produtor · Fulano', valor: 15 },
      { rotulo: 'Co-produtor · Fulano', valor: 15 },
      { rotulo: 'Afiliado', valor: null },
    ]);
  });

  it('puts a Stripe sale without split in "sem divisão", not in the gap', () => {
    const resumo = calcularResumoExecutivo({ vendas: [venda('APROVADA', 197)], ...periodo });

    expect(resumo.semLiquidoValor).toBe(197);
    expect(resumo.receitaLiquida).toBe(0);
    expect(resumo.taxas).toBe(0);
    expect(resumo.diferencaNaoExplicada).toBe(0);
  });
});

describe('calcularResumoExecutivo clientes novos', () => {
  it('never counts a renewal-only person as a new customer', () => {
    const resumo = calcularResumoExecutivo({
      vendas: [
        venda('APROVADA', 100, { tipoCobranca: 'NOVA_COMPRA', clienteEmail: 'a@x.com' }),
        venda('APROVADA', 100, { tipoCobranca: 'NOVA_COMPRA', clienteEmail: 'b@x.com' }),
        venda('APROVADA', 100, { tipoCobranca: 'NOVA_COMPRA', clienteEmail: 'c@x.com' }),
        venda('APROVADA', 100, { tipoCobranca: 'NOVA_COMPRA', clienteEmail: 'D@x.com' }),
        venda('APROVADA', 100, { tipoCobranca: 'RENOVACAO', clienteEmail: 'e@x.com' }),
      ],
      gasto: 80,
      datasCliente: Array(5).fill('2026-11-15T15:00:00.000Z'),
      inicio: '2026-11-01',
      fim: '2026-11-30',
    });

    expect(resumo.novosClientes).toBe(4);
    expect(resumo.cac).toBe(20);
  });
});
