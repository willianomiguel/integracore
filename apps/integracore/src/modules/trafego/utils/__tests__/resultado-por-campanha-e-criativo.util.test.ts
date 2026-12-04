import { describe, expect, it } from 'vitest';

import { type LinhaAnuncio } from 'src/modules/trafego/types/linha-anuncio';
import { type VendaExecutivo } from 'src/modules/trafego/types/venda-executivo';
import {
  resultadoPorCampanha,
  resultadoPorCriativo,
} from 'src/modules/trafego/utils/resultado-por-campanha-e-criativo.util';

const venda = (extra: Partial<VendaExecutivo>): VendaExecutivo => ({
  status: 'APROVADA',
  dataEvento: '2026-11-15T15:00:00.000Z',
  valor: 100,
  valorLiquido: 90,
  taxaGateway: null,
  ...extra,
});

const anuncio = (idAnuncio: string, gasto: number, campanhaId = 'c1'): LinhaAnuncio => ({
  idAnuncio,
  anuncio: `Anúncio ${idAnuncio}`,
  conjunto: null,
  campanhaId,
  impressoes: 1000,
  cliques: 10,
  leads: 1,
  gasto,
});

describe('resultadoPorCampanha', () => {
  it('keeps a renewal with the campaign UTM out of the ROI and shows it in "renewals later"', () => {
    const resultado = resultadoPorCampanha({
      gastoPorCampanha: { c1: 50 },
      vendas: [
        venda({ campanhaId: 'c1' }),
        venda({ campanhaId: 'c1', valor: 300, valorLiquido: 270, tipoCobranca: 'RENOVACAO' }),
      ],
    });

    expect(resultado.c1.vendasNovas).toBe(1);
    expect(resultado.c1.faturamentoNovo).toBe(100);
    expect(resultado.c1.renovacoesFaturamento).toBe(300);
    expect(resultado.c1.roas).toBe(2);
  });

  it('lists campaigns that only have sales or only have spend', () => {
    const resultado = resultadoPorCampanha({
      gastoPorCampanha: { c2: 20 },
      vendas: [venda({ campanhaId: 'c3' }), venda({ campanhaId: null })],
    });

    expect(Object.keys(resultado).sort()).toEqual(['c2', 'c3']);
    expect(resultado.c2.veredito).toBe('SEM_VENDAS');
    expect(resultado.c3.veredito).toBe('SEM_GASTO');
  });
});

describe('resultadoPorCriativo', () => {
  const vendas = [
    venda({ utmContent: 'video-1__111' }),
    venda({ utmContent: 'video-1__111', valor: 80, valorLiquido: 70, tipoCobranca: 'RENOVACAO' }),
    venda({ utmContent: 'video-2__222', valor: 20, valorLiquido: 15 }),
    venda({ utmContent: 'sem-id' }),
  ];

  it('links sales to the ad by the ID at the end of utm_content and separates renewals', () => {
    const linhas = resultadoPorCriativo({ anuncios: [anuncio('111', 40), anuncio('222', 30), anuncio('333', 10)], vendas });
    const por = Object.fromEntries(linhas.map((linha) => [linha.idAnuncio, linha.resultado]));

    expect(por['111'].vendasNovas).toBe(1);
    expect(por['111'].renovacoesFaturamento).toBe(80);
    expect(por['111'].veredito).toBe('LUCRO');
    expect(por['222'].veredito).toBe('PREJUIZO');
    expect(por['333'].veredito).toBe('SEM_VENDAS');
  });

  it('sorts by spend or by profit', () => {
    const anuncios = [anuncio('111', 40), anuncio('222', 30), anuncio('333', 10)];

    expect(resultadoPorCriativo({ anuncios, vendas }).map((linha) => linha.idAnuncio)).toEqual(['111', '222', '333']);
    expect(resultadoPorCriativo({ anuncios, vendas, ordenarPor: 'lucro' }).map((linha) => linha.idAnuncio)).toEqual([
      '111',
      '333',
      '222',
    ]);
  });
});
