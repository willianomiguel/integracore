import { describe, expect, it } from 'vitest';

import { type VendaExecutivo } from 'src/modules/trafego/types/venda-executivo';
import { montarLinhasResultadoCampanha } from 'src/modules/trafego/utils/montar-linhas-resultado-campanha.util';
import { montarLinhasPainel } from 'src/modules/trafego/utils/montar-linhas-painel.util';
import { resultadoPorCampanha } from 'src/modules/trafego/utils/resultado-por-campanha-e-criativo.util';

const venda = (extra: Partial<VendaExecutivo>): VendaExecutivo => ({
  status: 'APROVADA',
  dataEvento: '2026-11-15T15:00:00.000Z',
  valor: 100,
  valorLiquido: 90,
  taxaGateway: null,
  ...extra,
});

const campanhas = [
  { id: 'c1', nome: 'Black Friday', plataforma: 'META_ADS', status: 'ATIVA', utmCampaign: null, idExterno: null },
  { id: 'c2', nome: 'Remarketing', plataforma: 'META_ADS', status: 'ATIVA', utmCampaign: null, idExterno: null },
  { id: 'c3', nome: 'Só venda', plataforma: 'GOOGLE_ADS', status: 'ATIVA', utmCampaign: null, idExterno: null },
];
const metrica = (campanhaId: string, gasto: number) => ({
  data: '2026-11-15',
  campanhaId,
  origem: 'META_ADS',
  impressoes: 100,
  cliques: 10,
  visitas: 0,
  leads: 1,
  conversoes: 0,
  gasto,
});

describe('montarLinhasResultadoCampanha', () => {
  const metricas = [metrica('c1', 100), metrica('c2', 50)];
  const vendas = [
    venda({ campanhaId: 'c1', valor: 300, valorLiquido: 270 }),
    venda({ campanhaId: 'c1', valor: 99, valorLiquido: 90, tipoCobranca: 'RENOVACAO' }),
    venda({ campanhaId: 'c3' }),
  ];
  const linhas = montarLinhasPainel({ campanhas, metricas, vendas: [] });
  const resultados = resultadoPorCampanha({ gastoPorCampanha: { c1: 100, c2: 50 }, vendas });

  it('sorts by spend and includes the campaign that only has sales', () => {
    const resultado = montarLinhasResultadoCampanha({ linhas, resultados, campanhas });

    expect(resultado.map((linha) => linha.campanhaId)).toEqual(['c1', 'c2', 'c3']);
    expect(resultado[0].resultado.veredito).toBe('LUCRO');
    expect(resultado[0].resultado.renovacoesFaturamento).toBe(99);
    expect(resultado[1].resultado.veredito).toBe('SEM_VENDAS');
    expect(resultado[2].resultado.veredito).toBe('SEM_GASTO');
  });

  it('sorts by profit, worst last', () => {
    const resultado = montarLinhasResultadoCampanha({ linhas, resultados, campanhas, ordenarPor: 'lucro' });

    expect(resultado.map((linha) => linha.campanhaId)).toEqual(['c1', 'c3', 'c2']);
  });
});
