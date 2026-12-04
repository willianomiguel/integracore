import { describe, expect, it } from 'vitest';

import { type VendaExecutivo } from 'src/modules/trafego/types/venda-executivo';
import { calcularResumoExecutivo } from 'src/modules/trafego/utils/calcular-resumo-executivo.util';
import {
  detalharFaturamento,
  vendasDoFaturamento,
  type AgrupamentoFaturamento,
} from 'src/modules/trafego/utils/detalhar-faturamento.util';

const venda = (extra: Partial<VendaExecutivo>): VendaExecutivo => ({
  status: 'APROVADA',
  dataEvento: '2026-11-15T15:00:00.000Z',
  valor: 97,
  valorLiquido: null,
  taxaGateway: null,
  ...extra,
});

const vendas: VendaExecutivo[] = [
  venda({ id: 'a', valor: 97.9, valorLiquido: 90.1, utmSource: 'meta', utmCampaign: 'bf__1', campanhaId: 'c1', descricao: 'Plano Pro', gateway: 'HUBLA' }),
  venda({ id: 'b', valor: 197.33, taxaGateway: 9.85, utmSource: 'Meta', utmCampaign: 'bf__1', descricao: 'Plano Pro', gateway: 'HUBLA' }),
  venda({ id: 'c', status: 'REEMBOLSADA', valor: 97.1, utmSource: 'google', descricao: 'Plano Básico', gateway: 'STRIPE' }),
  venda({ id: 'd', valor: 0.1, utmSource: '  ', gateway: null }),
  venda({ id: 'e', status: 'RECUSADA', valor: 500, utmSource: 'meta' }),
  venda({ id: 'f', valor: 1000, dataEvento: '2026-10-01T12:00:00.000Z', utmSource: 'meta' }),
];

const periodo = { inicio: '2026-11-01', fim: '2026-11-30' };
const somar = (valores: number[]) => Math.round(valores.reduce((soma, valor) => soma + valor * 100, 0)) / 100;

describe('detalharFaturamento', () => {
  it('groups paid sales of the period by utm_source, case-insensitive, with a "no origin" row', () => {
    const linhas = detalharFaturamento({ vendas, ...periodo, agrupamento: 'origem' });

    expect(linhas.map(({ rotulo, quantidade, faturamento, devolvido, receitaLiquida, semInformacao }) => ({
      rotulo, quantidade, faturamento, devolvido, receitaLiquida, semInformacao,
    }))).toEqual([
      { rotulo: 'meta', quantidade: 2, faturamento: 295.23, devolvido: 0, receitaLiquida: 277.58, semInformacao: false },
      { rotulo: 'google', quantidade: 1, faturamento: 97.1, devolvido: 97.1, receitaLiquida: 0, semInformacao: false },
      { rotulo: 'Sem origem registrada', quantidade: 1, faturamento: 0.1, devolvido: 0, receitaLiquida: 0, semInformacao: true },
    ]);
  });

  it('always adds up to the overview cards, whatever the grouping', () => {
    const resumo = calcularResumoExecutivo({ vendas, gasto: 0, datasCliente: [], ...periodo });

    for (const agrupamento of ['tipo', 'cobranca', 'origem', 'campanha', 'produto', 'gateway'] as AgrupamentoFaturamento[]) {
      const linhas = detalharFaturamento({ vendas, ...periodo, agrupamento });

      expect(somar(linhas.map((linha) => linha.faturamento))).toBe(resumo.faturamento);
      expect(somar(linhas.map((linha) => linha.receitaLiquida))).toBe(resumo.receitaLiquida);
      expect(somar(linhas.map((linha) => linha.devolvido))).toBe(resumo.devolvido);
      expect(linhas.reduce((soma, linha) => soma + linha.parte, 0)).toBeCloseTo(1, 10);
    }
  });

  it('names campaigns by the registered campaign, falling back to utm_campaign', () => {
    const linhas = detalharFaturamento({
      vendas,
      ...periodo,
      agrupamento: 'campanha',
      nomeCampanha: { c1: 'Black Friday' },
    });

    expect(linhas.map((linha) => [linha.rotulo, linha.quantidade])).toEqual([
      ['bf__1', 1],
      ['Black Friday', 1],
      ['Sem campanha registrada', 2],
    ]);
  });

  it('labels gateways and products, keeping missing ones apart', () => {
    expect(detalharFaturamento({ vendas, ...periodo, agrupamento: 'gateway' }).map((linha) => linha.rotulo)).toEqual([
      'Hubla',
      'Stripe',
      'Não informado onde foi pago',
    ]);
    expect(detalharFaturamento({ vendas, ...periodo, agrupamento: 'produto' }).map((linha) => linha.rotulo)).toEqual([
      'Plano Pro',
      'Plano Básico',
      'Produto não informado',
    ]);
  });

  it('groups by new purchase / renewal / upgrade, keeping the sales without type apart', () => {
    const linhas = detalharFaturamento({
      vendas: [
        venda({ id: 'n', valor: 100, tipoCobranca: 'NOVA_COMPRA' }),
        venda({ id: 'r', valor: 60, tipoCobranca: 'RENOVACAO' }),
        venda({ id: 'u', valor: 40, tipoCobranca: 'UPGRADE' }),
        venda({ id: 's', valor: 10 }),
      ],
      ...periodo,
      agrupamento: 'cobranca',
    });

    expect(linhas.map(({ rotulo, quantidade, faturamento, semInformacao }) => ({ rotulo, quantidade, faturamento, semInformacao }))).toEqual([
      { rotulo: 'Compra nova', quantidade: 1, faturamento: 100, semInformacao: false },
      { rotulo: 'Renovação da assinatura', quantidade: 1, faturamento: 60, semInformacao: false },
      { rotulo: 'Upgrade de plano', quantidade: 1, faturamento: 40, semInformacao: false },
      { rotulo: 'Compra nova (tipo não informado pelo gateway)', quantidade: 1, faturamento: 10, semInformacao: true },
    ]);
  });

  it('returns nothing for a period without sales', () => {
    expect(detalharFaturamento({ vendas: [], ...periodo, agrupamento: 'origem' })).toEqual([]);
  });
});

describe('vendasDoFaturamento', () => {
  it('lists only paid sales of the period, newest first', () => {
    const lista = vendasDoFaturamento(
      [...vendas, venda({ id: 'g', dataEvento: '2026-11-20T10:00:00.000Z' })],
      periodo.inicio,
      periodo.fim,
    );

    expect(lista.map((item) => item.id)).toEqual(['g', 'a', 'b', 'c', 'd']);
  });
});

describe('detalharFaturamento por tipo', () => {
  const plataformaPorCampanha = { c1: 'META_ADS' };
  const mistas: VendaExecutivo[] = [
    venda({ id: 'a', valor: 97.9, valorLiquido: 90.1, campanhaId: 'c1' }),
    venda({ id: 'b', valor: 50.05, taxaGateway: 2.05, utmMedium: 'CPC' }),
    venda({ id: 'c', valor: 400.1 }), // live sem UTM
    venda({ id: 'd', valor: 70, utmMedium: 'organic', valorLiquido: 60 }),
    venda({ id: 'e', status: 'REEMBOLSADA', valor: 30.3, campanhaId: 'c1', taxaGateway: 1 }),
  ];

  it('splits into ad and organic, with the unknown-net sale left out of the net', () => {
    const linhas = detalharFaturamento({ vendas: mistas, ...periodo, agrupamento: 'tipo', plataformaPorCampanha });

    expect(linhas.map(({ rotulo, quantidade, faturamento, devolvido, receitaLiquida }) => ({
      rotulo, quantidade, faturamento, devolvido, receitaLiquida,
    }))).toEqual([
      { rotulo: 'Compra nova orgânica / sem origem', quantidade: 2, faturamento: 470.1, devolvido: 0, receitaLiquida: 60 },
      { rotulo: 'Compra nova de anúncio', quantidade: 3, faturamento: 178.25, devolvido: 30.3, receitaLiquida: 138.1 },
    ]);
  });

  it('adds up to the overview cards', () => {
    const resumo = calcularResumoExecutivo({ vendas: mistas, gasto: 10, datasCliente: [], ...periodo, plataformaPorCampanha });
    const linhas = detalharFaturamento({ vendas: mistas, ...periodo, agrupamento: 'tipo', plataformaPorCampanha });
    const anuncio = linhas.find((linha) => linha.chave === 'anuncio');
    const organica = linhas.find((linha) => linha.chave === 'organica');

    expect(somar(linhas.map((linha) => linha.faturamento))).toBe(resumo.faturamento);
    expect(somar(linhas.map((linha) => linha.receitaLiquida))).toBe(resumo.receitaLiquida);
    expect(anuncio?.faturamento).toBe(resumo.faturamentoAnuncio);
    expect(organica?.faturamento).toBe(resumo.faturamentoOrganico);
    expect(anuncio?.receitaLiquida).toBe(resumo.receitaLiquidaAnuncio);
  });
});

describe('detalharFaturamento por tipo com renovações', () => {
  const plataformaPorCampanha = { c1: 'META_ADS' };
  const vendasTres: VendaExecutivo[] = [
    venda({ id: 'a', valor: 100, campanhaId: 'c1', tipoCobranca: 'NOVA_COMPRA' }),
    venda({ id: 'b', valor: 50, tipoCobranca: 'NOVA_COMPRA' }),
    venda({ id: 'c', valor: 30, campanhaId: 'c1', tipoCobranca: 'RENOVACAO' }),
    venda({ id: 'd', valor: 20, tipoCobranca: 'UPGRADE' }),
  ];

  it('separates renewals and upgrades as a third group that matches the three cards', () => {
    const resumo = calcularResumoExecutivo({ vendas: vendasTres, gasto: 10, datasCliente: [], ...periodo, plataformaPorCampanha });
    const linhas = detalharFaturamento({ vendas: vendasTres, ...periodo, agrupamento: 'tipo', plataformaPorCampanha });
    const por = Object.fromEntries(linhas.map((linha) => [linha.chave, linha]));

    expect(linhas).toHaveLength(3);
    expect(por.anuncio.faturamento).toBe(resumo.compraNovaAnuncio.faturamento);
    expect(por.organica.faturamento).toBe(resumo.compraNovaOrganica.faturamento);
    expect(por.renovacao.faturamento).toBe(resumo.renovacoes.faturamento);
    expect(por.renovacao.rotulo).toBe('Renovações e upgrades');
  });
});
