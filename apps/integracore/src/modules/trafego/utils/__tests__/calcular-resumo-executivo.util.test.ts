import { describe, expect, it } from 'vitest';

import { calcularResumoExecutivo } from 'src/modules/trafego/utils/calcular-resumo-executivo.util';

const venda = (status: string, valor: number, extra: Record<string, number | null> = {}) => ({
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

    expect(resumo.mer).toBeCloseTo(294 / 100.1, 10);
    expect({ ...resumo, mer: null }).toEqual({
      faturamento: 391,
      receitaLiquida: 277.25,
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
