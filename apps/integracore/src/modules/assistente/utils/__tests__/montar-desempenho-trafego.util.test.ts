import { describe, expect, it } from 'vitest';

import { calcularRoi } from 'src/modules/assistente/utils/calcular-roi.util';
import { montarDesempenhoTrafego } from 'src/modules/assistente/utils/montar-desempenho-trafego.util';
import { type LinhaMetrica } from 'src/modules/trafego/types/linha-metrica';
import { type VendaExecutivo } from 'src/modules/trafego/types/venda-executivo';

const metrica = (dados: Partial<LinhaMetrica>): LinhaMetrica => ({
  data: '2026-11-10',
  campanhaId: 'c1',
  origem: 'META_ADS',
  impressoes: 0,
  cliques: 0,
  visitas: 0,
  leads: 0,
  conversoes: 0,
  gasto: 0,
  ...dados,
});

const venda = (dados: Partial<VendaExecutivo>): VendaExecutivo => ({
  status: 'APROVADA',
  dataEvento: '2026-11-10T15:00:00.000Z',
  valor: 100,
  valorLiquido: 90,
  taxaGateway: null,
  campanhaId: 'c1',
  tipoCobranca: 'NOVA_COMPRA',
  ...dados,
});

const campanhas = [
  { id: 'c1', nome: 'Black Friday', plataforma: 'META_ADS', status: 'ATIVA', utmCampaign: null, idExterno: null },
  { id: 'c2', nome: 'Orgânico', plataforma: 'ORGANICO', status: 'ATIVA', utmCampaign: null, idExterno: null },
];
const intervalo = { inicio: '2026-11-01', fim: '2026-11-30' };

describe('calcularRoi', () => {
  it('é (receita - gasto) / gasto e null com gasto zero', () => {
    expect(calcularRoi(300, 100)).toBe(2);
    expect(calcularRoi(50, 100)).toBe(-0.5);
    expect(calcularRoi(100, 0)).toBeNull();
    expect(calcularRoi(0, 0)).toBeNull();
  });
});

describe('montarDesempenhoTrafego', () => {
  it('período vazio dá zeros e nulos sem erro', () => {
    const resultado = montarDesempenhoTrafego({ campanhas, metricas: [], vendas: [], intervalo, campanhaBusca: null });

    expect(resultado.total).toMatchObject({ gasto: 0, receita: 0, vendas: 0, roas: null, roi: null, cpa: null, lucro: 0 });
    expect(resultado.campanhas).toEqual([]);
  });

  it('calcula ROAS, CPA, lucro e ROI por campanha e no total; ROI null sem gasto', () => {
    const resultado = montarDesempenhoTrafego({
      campanhas,
      metricas: [
        metrica({ gasto: 100 }),
        metrica({ gasto: 100, data: '2026-10-01' }),
        metrica({ campanhaId: 'c2', gasto: 0 }),
      ],
      vendas: [
        venda({ valor: 250, valorLiquido: 200 }),
        venda({ valor: 50, valorLiquido: 40 }),
        venda({ campanhaId: 'c2', valor: 40, valorLiquido: 30 }),
      ],
      intervalo,
      campanhaBusca: null,
    });
    const black = resultado.campanhas.find((linha) => linha.campanhaId === 'c1');
    const organico = resultado.campanhas.find((linha) => linha.campanhaId === 'c2');

    expect(black).toMatchObject({ gasto: 100, receita: 300, liquido: 240, lucro: 140, vendas: 2, roas: 3, roi: 1.4, cpa: 50 });
    expect(organico).toMatchObject({ gasto: 0, receita: 40, roas: null, roi: null });
    expect(resultado.total).toMatchObject({ gasto: 100, receita: 340, vendas: 3, lucro: 170, roi: 1.7 });
  });

  it('renovação e upgrade ficam fora do ROAS, do CPA e do lucro e aparecem à parte', () => {
    const resultado = montarDesempenhoTrafego({
      campanhas,
      metricas: [metrica({ gasto: 100 })],
      vendas: [
        venda({ valor: 200, valorLiquido: 180 }),
        venda({ valor: 500, valorLiquido: 450, tipoCobranca: 'RENOVACAO' }),
        venda({ valor: 300, valorLiquido: 270, tipoCobranca: 'UPGRADE' }),
      ],
      intervalo,
      campanhaBusca: null,
    });

    expect(resultado.campanhas[0]).toMatchObject({
      receita: 200,
      vendas: 1,
      roas: 2,
      cpa: 100,
      lucro: 80,
      renovacoesQuantidade: 2,
      renovacoesReceita: 800,
    });
    expect(resultado.mensagem).toContain('Renovações/upgrades à parte');
  });

  it('venda sem tipo de cobrança conta como compra nova e é sinalizada', () => {
    const resultado = montarDesempenhoTrafego({
      campanhas,
      metricas: [metrica({ gasto: 50 })],
      vendas: [venda({ tipoCobranca: null })],
      intervalo,
      campanhaBusca: null,
    });

    expect(resultado.total).toMatchObject({ vendas: 1, vendasSemTipo: 1, receita: 100 });
    expect(resultado.mensagem).toContain('sem tipo de cobrança');
  });

  it('período das vendas é por dataEvento em Brasília, não em UTC', () => {
    // 02:00 UTC de 01/12 ainda é 30/11 em Brasília (dentro de novembro); 02:00 UTC de 01/11 é 31/10 (fora).
    const resultado = montarDesempenhoTrafego({
      campanhas,
      metricas: [metrica({ gasto: 10 })],
      vendas: [
        venda({ dataEvento: '2026-12-01T02:00:00.000Z' }),
        venda({ dataEvento: '2026-11-01T02:00:00.000Z' }),
      ],
      intervalo,
      campanhaBusca: null,
    });

    expect(resultado.total.vendas).toBe(1);
  });

  it('filtra por texto no nome da campanha', () => {
    const resultado = montarDesempenhoTrafego({
      campanhas,
      metricas: [metrica({ gasto: 10 }), metrica({ campanhaId: 'c2', gasto: 5 })],
      vendas: [],
      intervalo,
      campanhaBusca: 'organico',
    });

    expect(resultado.campanhas).toHaveLength(1);
    expect(resultado.total.gasto).toBe(5);
  });
});
