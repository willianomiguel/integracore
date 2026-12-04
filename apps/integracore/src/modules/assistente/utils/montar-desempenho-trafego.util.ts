import { type DesempenhoTrafego } from 'src/modules/assistente/types/desempenho-trafego';
import { type IntervaloIso } from 'src/modules/assistente/types/intervalo-iso';
import { type LinhaDesempenhoTrafego } from 'src/modules/assistente/types/linha-desempenho-trafego';
import { calcularRoi } from 'src/modules/assistente/utils/calcular-roi.util';
import { formatarPercentualPontos } from 'src/modules/assistente/utils/formatar-percentual-pontos.util';
import { formatarPeriodo } from 'src/modules/assistente/utils/formatar-periodo.util';
import { normalizarTextoBusca } from 'src/modules/assistente/utils/normalizar-texto-busca.util';
import { SEM_CAMPANHA } from 'src/modules/trafego/constants/trafego-constantes';
import { type CampanhaResumo } from 'src/modules/trafego/types/campanha-resumo';
import { type LinhaMetrica } from 'src/modules/trafego/types/linha-metrica';
import { type ResultadoAquisicao } from 'src/modules/trafego/types/resultado-aquisicao';
import { type VendaExecutivo } from 'src/modules/trafego/types/venda-executivo';
import { agregarPorCampanha } from 'src/modules/trafego/utils/agregar-por-campanha.util';
import { somarResultados } from 'src/modules/trafego/utils/calcular-resultado-aquisicao.util';
import { filtrarPorPeriodo } from 'src/modules/trafego/utils/filtrar-por-periodo.util';
import { formatarMoedaBrl } from 'src/modules/trafego/utils/formatar-moeda-brl.util';
import { formatarRoas } from 'src/modules/trafego/utils/formatar-roas.util';
import { resultadoPorCampanha } from 'src/modules/trafego/utils/resultado-por-campanha-e-criativo.util';
import { vendasNoPeriodo } from 'src/modules/trafego/utils/regras-faturamento.util';

const LIMITE_CAMPANHAS_MENSAGEM = 10;

const formatarRoi = (roi: number | null): string => (roi === null ? '—' : formatarPercentualPontos(roi * 100));

const montarNumeros = (resultado: ResultadoAquisicao) => ({
  gasto: resultado.gasto,
  receita: resultado.faturamentoNovo,
  liquido: resultado.liquidoNovo,
  lucro: resultado.lucro,
  vendas: resultado.vendasNovas,
  vendasSemTipo: resultado.vendasSemTipo,
  vendasSemLiquido: resultado.vendasSemLiquido,
  roas: resultado.roas,
  roi: calcularRoi(resultado.lucro + resultado.gasto, resultado.gasto),
  cpa: resultado.cpa,
  renovacoesQuantidade: resultado.renovacoesQuantidade,
  renovacoesReceita: resultado.renovacoesFaturamento,
});

// Mesmos números do painel de Tráfego: período das vendas por `dataEvento` em Brasília; só compra nova
// (NOVA_COMPRA ou sem tipo) entra em receita, ROAS, CPA e lucro; renovação e upgrade vêm à parte.
export const montarDesempenhoTrafego = ({
  campanhas,
  metricas,
  vendas,
  intervalo,
  campanhaBusca,
}: {
  campanhas: CampanhaResumo[];
  metricas: LinhaMetrica[];
  vendas: VendaExecutivo[];
  intervalo: IntervaloIso;
  campanhaBusca: string | null;
}): DesempenhoTrafego => {
  const termo = campanhaBusca ? normalizarTextoBusca(campanhaBusca) : null;
  const totaisPorCampanha = agregarPorCampanha(filtrarPorPeriodo(metricas, intervalo.inicio, intervalo.fim));
  const gastoPorCampanha = Object.fromEntries(Object.entries(totaisPorCampanha).map(([id, t]) => [id, t.gasto]));
  const vendasPeriodo = vendasNoPeriodo(vendas, intervalo.inicio, intervalo.fim).filter((venda) => venda.campanhaId);
  const resultados = resultadoPorCampanha({ gastoPorCampanha, vendas: vendasPeriodo });
  const campanhaPorId = new Map(campanhas.map((campanha) => [campanha.id, campanha]));

  const selecionadas = Object.entries(resultados)
    .map(([id, resultado]) => {
      const campanha = id === SEM_CAMPANHA ? undefined : campanhaPorId.get(id);

      return {
        resultado,
        campanhaId: id === SEM_CAMPANHA ? null : id,
        nome: id === SEM_CAMPANHA ? 'Sem campanha (site/orgânico)' : (campanha?.nome ?? 'Campanha sem nome'),
        plataforma: campanha?.plataforma ?? null,
      };
    })
    .filter((linha) => termo === null || normalizarTextoBusca(linha.nome).includes(termo))
    .sort((a, b) => b.resultado.gasto - a.resultado.gasto || b.resultado.faturamentoNovo - a.resultado.faturamentoNovo);

  const linhas = selecionadas.map(
    (linha): LinhaDesempenhoTrafego => ({
      campanhaId: linha.campanhaId,
      nome: linha.nome,
      plataforma: linha.plataforma,
      ...montarNumeros(linha.resultado),
    }),
  );
  const total = montarNumeros(somarResultados(selecionadas.map((linha) => linha.resultado)));

  if (linhas.length === 0) {
    return {
      inicio: intervalo.inicio,
      fim: intervalo.fim,
      total,
      campanhas: [],
      mensagem: `Sem dados de tráfego em ${formatarPeriodo(intervalo)}${campanhaBusca ? ` para "${campanhaBusca}"` : ''}.`,
    };
  }

  const resumoRenovacoes = (item: { renovacoesQuantidade: number; renovacoesReceita: number }) =>
    item.renovacoesQuantidade > 0
      ? ` Renovações/upgrades à parte (fora do ROAS): ${item.renovacoesQuantidade}, ${formatarMoedaBrl(item.renovacoesReceita)}.`
      : '';
  const linhasMensagem = linhas
    .slice(0, LIMITE_CAMPANHAS_MENSAGEM)
    .map(
      (linha) =>
        `- ${linha.nome}: gasto ${formatarMoedaBrl(linha.gasto)}, receita de compra nova ${formatarMoedaBrl(linha.receita)}, ROAS ${formatarRoas(linha.roas)}, lucro ${formatarMoedaBrl(linha.lucro)}, CPA ${formatarMoedaBrl(linha.cpa)}, ${linha.vendas} venda(s) nova(s).${resumoRenovacoes(linha)}`,
    );
  const avisos = [
    total.vendasSemTipo > 0 ? `${total.vendasSemTipo} venda(s) sem tipo de cobrança contadas como compra nova.` : null,
    total.vendasSemLiquido > 0 ? `${total.vendasSemLiquido} venda(s) sem valor líquido informado (líquido 0 no lucro).` : null,
  ].filter((aviso): aviso is string => aviso !== null);

  return {
    inicio: intervalo.inicio,
    fim: intervalo.fim,
    total,
    campanhas: linhas,
    mensagem: [
      `Tráfego de ${formatarPeriodo(intervalo)}: gasto ${formatarMoedaBrl(total.gasto)}, receita de compra nova ${formatarMoedaBrl(total.receita)}, ROAS ${formatarRoas(total.roas)}, lucro ${formatarMoedaBrl(total.lucro)} (ROI ${formatarRoi(total.roi)}), CPA ${formatarMoedaBrl(total.cpa)}, ${total.vendas} venda(s) nova(s).${resumoRenovacoes(total)}`,
      ...linhasMensagem,
      ...avisos,
    ].join('\n'),
  };
};
