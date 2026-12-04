import { type CampanhaResumo } from 'src/modules/trafego/types/campanha-resumo';
import { type LinhaAnuncio } from 'src/modules/trafego/types/linha-anuncio';
import { type LinhaCriativoPainel } from 'src/modules/trafego/types/linha-criativo-painel';
import { type LinhaMetrica } from 'src/modules/trafego/types/linha-metrica';
import { type LinhaResultadoCampanha } from 'src/modules/trafego/types/linha-resultado-campanha';
import { type ResultadoAquisicao } from 'src/modules/trafego/types/resultado-aquisicao';
import { type VendaExecutivo } from 'src/modules/trafego/types/venda-executivo';
import { atribuirRenovacoes, type OrigemDaAssinatura } from 'src/modules/trafego/utils/atribuir-renovacoes.util';
import { calcularIndicadores } from 'src/modules/trafego/utils/calcular-indicadores.util';
import { calcularResultadoAquisicao, somarResultados } from 'src/modules/trafego/utils/calcular-resultado-aquisicao.util';
import { classificarOrigemVenda, PLATAFORMAS_DE_ANUNCIO } from 'src/modules/trafego/utils/classificar-origem-venda.util';
import { extrairIdDaUtm } from 'src/modules/trafego/utils/extrair-id-da-utm.util';
import { montarLinhasPainel } from 'src/modules/trafego/utils/montar-linhas-painel.util';
import { montarLinhasResultadoCampanha } from 'src/modules/trafego/utils/montar-linhas-resultado-campanha.util';
import { centavos } from 'src/modules/trafego/utils/regras-faturamento.util';
import {
  ordenarPorCriterio,
  resultadoPorCampanha,
  resultadoPorCriativo,
  type CriterioOrdem,
} from 'src/modules/trafego/utils/resultado-por-campanha-e-criativo.util';
import { totaisVazios } from 'src/modules/trafego/utils/totais-vazios.util';

export const ID_ANUNCIO_SEM_CAMPANHA = 'ANUNCIO_SEM_CAMPANHA';

export type ResultadoTrafego = {
  // Uma linha por campanha (qualquer plataforma) e, no fim, "Anúncio sem campanha identificada" quando existir.
  linhas: LinhaResultadoCampanha[];
  // Só as linhas de Meta/Google/TikTok Ads + "Anúncio sem campanha": bate com "Compra nova de anúncio" aprovada da visão geral.
  totalAnuncio: ResultadoAquisicao;
  // Todas as linhas (inclui site/orgânico/e-mail...).
  totalGeral: ResultadoAquisicao;
  // Vendas dos anúncios contra TODO o gasto: é o "retorno" dos cartões (bate com o MER da visão geral).
  retornoAnuncio: ResultadoAquisicao;
  // Renovações/upgrades sem compra da mesma assinatura e sem campanha/criativo próprios.
  renovacoesSemOrigem: { quantidade: number; valor: number };
  // Todos os criativos, ordenados, com uma linha "Sem criativo identificado" por campanha que precisar.
  criativos: LinhaCriativoPainel[];
  // Vendas que trazem o código de um anúncio no utm_content mas nenhuma campanha ligada (só aparecem em "Por criativo").
  criativosSemCampanha: { quantidade: number; valor: number };
};

// Cruza gasto, vendas aprovadas do período e criativos nas duas tabelas do painel.
// Critério único de "de anúncio" (o mesmo de `classificarOrigemVenda`, usado na visão geral):
// - venda ligada a uma campanha de plataforma conhecida vai para a linha da campanha, e só soma no total de anúncio se a
//   plataforma é Meta/Google/TikTok Ads;
// - sem campanha de plataforma conhecida, o utm_medium pago manda a venda para "Anúncio sem campanha identificada";
// - o resto (orgânica sem campanha) não aparece nas tabelas.
export const montarResultadoTrafego = ({
  campanhas,
  metricas,
  anuncios,
  vendasAprovadas,
  origens,
  ordenarPor = 'gasto',
}: {
  campanhas: CampanhaResumo[];
  metricas: LinhaMetrica[];
  anuncios: LinhaAnuncio[];
  vendasAprovadas: VendaExecutivo[];
  origens: Map<string, OrigemDaAssinatura>;
  ordenarPor?: CriterioOrdem;
}): ResultadoTrafego => {
  const { vendas, semOrigem } = atribuirRenovacoes(vendasAprovadas, origens);
  const plataformaPorCampanha: Record<string, string | null> = Object.fromEntries(
    campanhas.map((campanha) => [campanha.id, campanha.plataforma]),
  );

  const vendasDeCampanha: VendaExecutivo[] = [];
  const vendasAnuncioSemCampanha: VendaExecutivo[] = [];

  for (const venda of vendas) {
    const plataforma = venda.campanhaId ? plataformaPorCampanha[venda.campanhaId] : null;

    if (venda.campanhaId && plataforma) vendasDeCampanha.push(venda);
    else if (classificarOrigemVenda(venda, plataformaPorCampanha) === 'ANUNCIO') vendasAnuncioSemCampanha.push(venda);
    else if (venda.campanhaId) vendasDeCampanha.push(venda);
  }

  const linhasMetricas = montarLinhasPainel({ campanhas, metricas, vendas: [] });
  const gastoPorCampanha: Record<string, number> = {};

  for (const linha of linhasMetricas) gastoPorCampanha[linha.campanhaId ?? 'SEM_CAMPANHA'] = linha.totais.gasto;

  const resultados = resultadoPorCampanha({ gastoPorCampanha, vendas: vendasDeCampanha });
  const linhasBase = montarLinhasResultadoCampanha({ linhas: linhasMetricas, resultados, campanhas, ordenarPor }).map(
    (linha): LinhaResultadoCampanha => ({
      ...linha,
      deAnuncio: linha.plataforma !== null && PLATAFORMAS_DE_ANUNCIO.has(linha.plataforma),
    }),
  );

  const linhas: LinhaResultadoCampanha[] = [...linhasBase];

  if (vendasAnuncioSemCampanha.length > 0) {
    const totais = totaisVazios();

    linhas.push({
      campanhaId: ID_ANUNCIO_SEM_CAMPANHA,
      nome: 'Anúncio sem campanha identificada',
      plataforma: null,
      status: null,
      totais,
      indicadores: calcularIndicadores({ totais, receita: 0, vendas: 0 }),
      resultado: calcularResultadoAquisicao({ gastoCentavos: 0, vendas: vendasAnuncioSemCampanha }),
      deAnuncio: true,
      anuncioSemCampanha: true,
    });
  }

  const linhasAnuncio = linhas.filter((linha) => linha.deAnuncio);
  const totalGeral = somarResultados(linhas.map((linha) => linha.resultado));
  const totalAnuncio = somarResultados(linhasAnuncio.map((linha) => linha.resultado));
  const gastoForaDoAnuncio = Math.max(0, centavos(totalGeral.gasto) - centavos(totalAnuncio.gasto));
  const retornoAnuncio = somarResultados([
    totalAnuncio,
    calcularResultadoAquisicao({ gastoCentavos: gastoForaDoAnuncio, vendas: [] }),
  ]);

  const { criativos, semCampanha } = montarCriativos({ anuncios, vendas, linhasBase, ordenarPor });

  return {
    linhas,
    totalAnuncio,
    totalGeral,
    retornoAnuncio,
    renovacoesSemOrigem: {
      quantidade: semOrigem.length,
      valor: semOrigem.reduce((soma, venda) => soma + centavos(venda.valor), 0) / 100,
    },
    criativos,
    criativosSemCampanha: semCampanha,
  };
};

const montarCriativos = ({
  anuncios,
  vendas,
  linhasBase,
  ordenarPor,
}: {
  anuncios: LinhaAnuncio[];
  vendas: VendaExecutivo[];
  linhasBase: LinhaResultadoCampanha[];
  ordenarPor: CriterioOrdem;
}) => {
  const porAnuncio = resultadoPorCriativo({ anuncios, vendas, ordenarPor });
  const idsDosAnuncios = new Set(porAnuncio.map((linha) => linha.idAnuncio));
  const extras: LinhaCriativoPainel[] = [];

  for (const campanha of linhasBase) {
    const id = campanha.campanhaId;

    if (!id) continue;

    const semCriativo = vendas.filter((venda) => {
      if (venda.campanhaId !== id) return false;

      const codigo = extrairIdDaUtm(venda.utmContent);

      return !codigo || !idsDosAnuncios.has(codigo);
    });
    const dosAnuncios = porAnuncio.filter((linha) => linha.campanhaId === id);
    const gastoAnuncios = dosAnuncios.reduce((soma, linha) => soma + centavos(linha.resultado.gasto), 0);
    const sobra = Math.max(0, centavos(campanha.resultado.gasto) - gastoAnuncios);

    if (semCriativo.length === 0 && !(dosAnuncios.length > 0 && sobra > 0)) continue;

    extras.push({
      idAnuncio: `sem-criativo:${id}`,
      anuncio: 'Sem criativo identificado',
      conjunto: null,
      campanhaId: id,
      impressoes: 0,
      cliques: 0,
      leads: 0,
      resultado: calcularResultadoAquisicao({ gastoCentavos: sobra, vendas: semCriativo }),
      semCriativo: true,
    });
  }

  const doCriativoSemCampanha = vendas.filter((venda) => {
    const codigo = extrairIdDaUtm(venda.utmContent);

    return !venda.campanhaId && codigo !== null && idsDosAnuncios.has(codigo);
  });

  return {
    criativos: ordenarPorCriterio([...porAnuncio, ...extras], (linha) => linha.resultado, ordenarPor),
    semCampanha: {
      quantidade: doCriativoSemCampanha.length,
      valor: doCriativoSemCampanha.reduce((soma, venda) => soma + centavos(venda.valor), 0) / 100,
    },
  };
};
