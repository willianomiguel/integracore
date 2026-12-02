import { describe, expect, it } from 'vitest';

import { montarEtapasFunil } from 'src/modules/trafego/utils/montar-etapas-funil.util';

describe('montarEtapasFunil', () => {
  it('computes step conversion and cost per unit', () => {
    const etapas = montarEtapasFunil({
      gasto: 1000,
      impressoes: 100000,
      cliques: 2000,
      visitas: 1000,
      leads: 100,
      checkouts: 40,
      vendas: 10,
    });

    expect(etapas.map((etapa) => etapa.nome)).toEqual([
      'Impressões',
      'Cliques',
      'Visitas na página',
      'Leads',
      'Iniciou checkout',
      'Vendas aprovadas',
    ]);
    expect(etapas[0]).toEqual({ nome: 'Impressões', unidade: 'impressão', quantidade: 100000, conversao: null, custoPorUnidade: 0.01 });
    expect(etapas[1].conversao).toBe(2);
    expect(etapas[3]).toEqual({ nome: 'Leads', unidade: 'lead', quantidade: 100, conversao: 10, custoPorUnidade: 10 });
    expect(etapas[5]).toEqual({ nome: 'Vendas aprovadas', unidade: 'venda', quantidade: 10, conversao: 25, custoPorUnidade: 100 });
  });

  it('skips page visits when there is no data and avoids dividing by zero', () => {
    const etapas = montarEtapasFunil({
      gasto: 0,
      impressoes: 0,
      cliques: 0,
      visitas: 0,
      leads: 3,
      checkouts: 0,
      vendas: 0,
    });

    expect(etapas.map((etapa) => etapa.nome)).not.toContain('Visitas na página');
    expect(etapas[2]).toEqual({ nome: 'Leads', unidade: 'lead', quantidade: 3, conversao: null, custoPorUnidade: null });
    expect(etapas[3].conversao).toBe(0);
  });
});
