import { describe, expect, it } from 'vitest';

import { type VendaExecutivo } from 'src/modules/trafego/types/venda-executivo';
import { origemPorAssinatura } from 'src/modules/trafego/utils/atribuir-renovacoes.util';
import { calcularResumoExecutivo } from 'src/modules/trafego/utils/calcular-resumo-executivo.util';
import { montarResultadoTrafego } from 'src/modules/trafego/utils/montar-resultado-trafego.util';

const venda = (extra: Partial<VendaExecutivo>): VendaExecutivo => ({
  status: 'APROVADA',
  dataEvento: '2026-11-15T15:00:00.000Z',
  valor: 100,
  valorLiquido: 90,
  taxaGateway: null,
  ...extra,
});

const campanha = (id: string, plataforma: string | null) => ({
  id,
  nome: `Camp ${id}`,
  plataforma,
  status: 'ATIVA',
  utmCampaign: null,
  idExterno: null,
});
const campanhas = [campanha('c1', 'META_ADS'), campanha('c2', 'GOOGLE_ADS'), campanha('c3', 'EMAIL')];
const metrica = (campanhaId: string | null, gasto: number) => ({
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
const anuncio = (idAnuncio: string, gasto: number, campanhaId = 'c1') => ({
  idAnuncio,
  anuncio: `Anúncio ${idAnuncio}`,
  conjunto: null,
  campanhaId,
  impressoes: 100,
  cliques: 10,
  leads: 1,
  gasto,
});

const vendas: VendaExecutivo[] = [
  venda({ id: '1', campanhaId: 'c1', utmContent: 'v__111', valor: 100, valorLiquido: 90 }),
  venda({ id: '2', campanhaId: 'c1', utmContent: 'sem-id', valor: 50, valorLiquido: 45 }),
  venda({ id: '3', campanhaId: 'c2', valor: 200, valorLiquido: 180 }),
  venda({ id: '4', campanhaId: 'c3', valor: 30, valorLiquido: 25 }), // campanha orgânica
  venda({ id: '5', utmMedium: 'paid_social', valor: 70, valorLiquido: 60 }), // anúncio sem campanha
  venda({ id: '6', valor: 999 }), // orgânica sem campanha
  venda({ id: '7', tipoCobranca: 'RENOVACAO', idAssinatura: 's1', valor: 40, valorLiquido: 36 }),
  venda({ id: '8', tipoCobranca: 'RENOVACAO', valor: 15 }), // sem origem
];
const origens = origemPorAssinatura([
  venda({ idAssinatura: 's1', tipoCobranca: 'NOVA_COMPRA', campanhaId: 'c1', utmContent: 'v__111' }),
]);

const montar = () =>
  montarResultadoTrafego({
    campanhas,
    metricas: [metrica('c1', 60), metrica('c2', 40), metrica('c3', 5), metrica(null, 1)],
    anuncios: [anuncio('111', 50), anuncio('222', 10)],
    vendasAprovadas: vendas,
    origens,
  });

describe('montarResultadoTrafego', () => {
  it('ad total of the table equals the approved "compra nova de anúncio" of the overview', () => {
    const resultado = montar();
    const resumo = calcularResumoExecutivo({
      vendas,
      gasto: 106,
      datasCliente: [],
      inicio: '2026-11-01',
      fim: '2026-11-30',
      plataformaPorCampanha: Object.fromEntries(campanhas.map((item) => [item.id, item.plataforma])),
    });

    expect(resultado.totalAnuncio.vendasNovas).toBe(resumo.compraNovaAnuncioAprovada.quantidade);
    expect(resultado.totalAnuncio.faturamentoNovo).toBe(resumo.compraNovaAnuncioAprovada.faturamento);
    expect(resultado.totalAnuncio.liquidoNovo).toBe(resumo.compraNovaAnuncioAprovada.receitaLiquida);
    expect(resultado.totalAnuncio.faturamentoNovo).toBe(420);
    // retorno = vendas dos anúncios ÷ todo o gasto = MER
    expect(resultado.retornoAnuncio.roas).toBe(resumo.mer);
  });

  it('lists every campaign with platform, keeps the organic ones out of the ad total and adds the "sem campanha" row last', () => {
    const resultado = montar();
    const ultima = resultado.linhas[resultado.linhas.length - 1];

    expect(resultado.linhas.find((linha) => linha.campanhaId === 'c3')?.deAnuncio).toBe(false);
    expect(ultima.nome).toBe('Anúncio sem campanha identificada');
    expect(ultima.resultado.vendasNovas).toBe(1);
    expect(resultado.totalGeral.vendasNovas).toBe(resultado.totalAnuncio.vendasNovas + 1);
    expect(resultado.totalGeral.gasto).toBe(106);
    expect(resultado.totalAnuncio.gasto).toBe(100);
  });

  it('attributes the renewal to the purchase campaign and reports the one without origin', () => {
    const resultado = montar();
    const c1 = resultado.linhas.find((linha) => linha.campanhaId === 'c1');

    expect(c1?.resultado.renovacoesQuantidade).toBe(1);
    expect(c1?.resultado.renovacoesFaturamento).toBe(40);
    expect(resultado.renovacoesSemOrigem).toEqual({ quantidade: 1, valor: 15 });
  });

  it('adds a "Sem criativo identificado" row so creatives sum to the campaign row', () => {
    const resultado = montar();
    const doC1 = resultado.criativos.filter((linha) => linha.campanhaId === 'c1');
    const linhaC1 = resultado.linhas.find((linha) => linha.campanhaId === 'c1');
    const soma = (valorDe: (linha: (typeof doC1)[number]) => number) =>
      Math.round(doC1.reduce((total, linha) => total + valorDe(linha) * 100, 0)) / 100;

    expect(doC1.some((linha) => linha.semCriativo && linha.anuncio === 'Sem criativo identificado')).toBe(true);
    expect(soma((linha) => linha.resultado.vendasNovas)).toBe(linhaC1?.resultado.vendasNovas);
    expect(soma((linha) => linha.resultado.faturamentoNovo)).toBe(linhaC1?.resultado.faturamentoNovo);
    expect(soma((linha) => linha.resultado.renovacoesFaturamento)).toBe(linhaC1?.resultado.renovacoesFaturamento);
    expect(soma((linha) => linha.resultado.gasto)).toBe(linhaC1?.resultado.gasto);
  });

  it('counts creative sales with no campaign linked', () => {
    const resultado = montarResultadoTrafego({
      campanhas,
      metricas: [metrica('c1', 60)],
      anuncios: [anuncio('111', 60)],
      vendasAprovadas: [venda({ utmContent: 'v__111', valor: 80 })],
      origens,
    });

    expect(resultado.criativosSemCampanha).toEqual({ quantidade: 1, valor: 80 });
  });
});
