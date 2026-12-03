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
      { rotulo: 'Sem origem registrada', quantidade: 1, faturamento: 0.1, devolvido: 0, receitaLiquida: 0.1, semInformacao: true },
    ]);
  });

  it('always adds up to the overview cards, whatever the grouping', () => {
    const resumo = calcularResumoExecutivo({ vendas, gasto: 0, datasCliente: [], ...periodo });

    for (const agrupamento of ['origem', 'campanha', 'produto', 'gateway'] as AgrupamentoFaturamento[]) {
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
