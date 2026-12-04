import { describe, expect, it } from 'vitest';

import { type VendaExecutivo } from 'src/modules/trafego/types/venda-executivo';
import {
  calcularResultadoAquisicao,
  somarResultados,
  vereditoDoRoi,
} from 'src/modules/trafego/utils/calcular-resultado-aquisicao.util';

const venda = (extra: Partial<VendaExecutivo>): VendaExecutivo => ({
  status: 'APROVADA',
  dataEvento: '2026-11-15T15:00:00.000Z',
  valor: 100,
  valorLiquido: 90,
  taxaGateway: null,
  ...extra,
});

describe('calcularResultadoAquisicao', () => {
  it('counts only new purchases in the ROI and shows renewals apart', () => {
    const resultado = calcularResultadoAquisicao({
      gastoCentavos: 5000,
      vendas: [
        venda({ tipoCobranca: 'NOVA_COMPRA' }),
        venda({ valor: 200, valorLiquido: 180, tipoCobranca: 'RENOVACAO' }),
        venda({ valor: 50, valorLiquido: 45, tipoCobranca: 'UPGRADE' }),
      ],
    });

    expect(resultado.vendasNovas).toBe(1);
    expect(resultado.faturamentoNovo).toBe(100);
    expect(resultado.liquidoNovo).toBe(90);
    expect(resultado.roas).toBe(2);
    expect(resultado.lucro).toBe(40);
    expect(resultado.cpa).toBe(50);
    expect(resultado.renovacoesQuantidade).toBe(2);
    expect(resultado.renovacoesFaturamento).toBe(250);
    expect(resultado.veredito).toBe('LUCRO');
  });

  it('counts a sale without type as acquisition and reports how many came without it', () => {
    const resultado = calcularResultadoAquisicao({
      gastoCentavos: 1000,
      vendas: [venda({}), venda({ tipoCobranca: 'NOVA_COMPRA' })],
    });

    expect(resultado.vendasNovas).toBe(2);
    expect(resultado.vendasSemTipo).toBe(1);
  });

  it('ignores sales that are not approved', () => {
    const resultado = calcularResultadoAquisicao({
      gastoCentavos: 1000,
      vendas: [venda({ status: 'REEMBOLSADA' }), venda({ status: 'CHARGEBACK', tipoCobranca: 'RENOVACAO' })],
    });

    expect(resultado.vendasNovas).toBe(0);
    expect(resultado.renovacoesQuantidade).toBe(0);
    expect(resultado.veredito).toBe('SEM_VENDAS');
  });

  it('says "no sales yet" for a creative with spend and zero sales', () => {
    const resultado = calcularResultadoAquisicao({ gastoCentavos: 12345, vendas: [] });

    expect(resultado.veredito).toBe('SEM_VENDAS');
    expect(resultado.lucro).toBe(-123.45);
    expect(resultado.roas).toBe(0);
    expect(resultado.cpa).toBeNull();
  });

  it('says "loss" when net revenue is below the spend', () => {
    const resultado = calcularResultadoAquisicao({
      gastoCentavos: 10000,
      vendas: [venda({ valor: 100, valorLiquido: 90.5 })],
    });

    expect(resultado.lucro).toBe(-9.5);
    expect(resultado.veredito).toBe('PREJUIZO');
  });

  it('counts a sale without net value as 0 net and reports it', () => {
    const resultado = calcularResultadoAquisicao({
      gastoCentavos: 1000,
      vendas: [venda({ valorLiquido: null, taxaGateway: null })],
    });

    expect(resultado.faturamentoNovo).toBe(100);
    expect(resultado.liquidoNovo).toBe(0);
    expect(resultado.vendasSemLiquido).toBe(1);
    expect(resultado.lucro).toBe(-10);
  });

  it('returns null ROAS and CPA when there is no spend (no division by zero)', () => {
    const resultado = calcularResultadoAquisicao({ gastoCentavos: 0, vendas: [venda({})] });

    expect(resultado.roas).toBeNull();
    expect(resultado.cpa).toBeNull();
    expect(resultado.veredito).toBe('SEM_GASTO');
  });

  it('sums in integer cents without float drift', () => {
    const resultado = calcularResultadoAquisicao({
      gastoCentavos: 10,
      vendas: [venda({ valor: 0.1, valorLiquido: 0.1 }), venda({ valor: 0.2, valorLiquido: 0.2 })],
    });

    expect(resultado.faturamentoNovo).toBe(0.3);
    expect(resultado.lucro).toBe(0.2);
  });
});

describe('vereditoDoRoi', () => {
  it('calls break-even "EMPATE"', () => {
    expect(vereditoDoRoi({ gastoCentavos: 100, vendasNovas: 1, lucroCentavos: 0 })).toBe('EMPATE');
  });
});

describe('somarResultados', () => {
  it('recomputes the totals from the sums', () => {
    const a = calcularResultadoAquisicao({ gastoCentavos: 5000, vendas: [venda({})] });
    const b = calcularResultadoAquisicao({ gastoCentavos: 5000, vendas: [venda({ tipoCobranca: 'RENOVACAO' })] });
    const total = somarResultados([a, b]);

    expect(total.gasto).toBe(100);
    expect(total.vendasNovas).toBe(1);
    expect(total.lucro).toBe(-10);
    expect(total.roas).toBe(1);
    expect(total.cpa).toBe(100);
    expect(total.renovacoesFaturamento).toBe(100);
    expect(total.veredito).toBe('PREJUIZO');
  });
});
