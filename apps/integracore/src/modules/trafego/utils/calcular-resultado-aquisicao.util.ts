import { type ResultadoAquisicao, type VereditoRoi } from 'src/modules/trafego/types/resultado-aquisicao';
import { type VendaExecutivo } from 'src/modules/trafego/types/venda-executivo';
import {
  ehAquisicao,
  ehReceitaRecorrente,
  semTipoInformado,
} from 'src/modules/trafego/utils/classificar-tipo-cobranca.util';
import {
  centavos,
  liquidoEmCentavos,
  semLiquidoInformado,
} from 'src/modules/trafego/utils/regras-faturamento.util';

export const vereditoDoRoi = ({
  gastoCentavos,
  vendasNovas,
  lucroCentavos,
}: {
  gastoCentavos: number;
  vendasNovas: number;
  lucroCentavos: number;
}): VereditoRoi => {
  if (gastoCentavos <= 0) return 'SEM_GASTO';
  if (vendasNovas === 0) return 'SEM_VENDAS';
  if (lucroCentavos > 0) return 'LUCRO';

  return lucroCentavos < 0 ? 'PREJUIZO' : 'EMPATE';
};

// Resultado de aquisição de um grupo de vendas (as de uma campanha ou de um criativo) contra o gasto dele.
// - só vendas APROVADAS entram; NOVA_COMPRA e sem tipo = aquisição; RENOVACAO e UPGRADE vão para "renovações depois";
// - lucro = líquido das vendas novas − gasto; venda sem líquido informado conta 0 no líquido (vendasSemLiquido avisa);
// - ROAS e CPA são null quando a divisão seria por zero.
export const calcularResultadoAquisicao = ({
  gastoCentavos,
  vendas,
}: {
  gastoCentavos: number;
  vendas: VendaExecutivo[];
}): ResultadoAquisicao => {
  const aprovadas = vendas.filter((venda) => venda.status === 'APROVADA');
  const novas = aprovadas.filter(ehAquisicao);
  const renovacoes = aprovadas.filter(ehReceitaRecorrente);
  const somar = (lista: VendaExecutivo[], valorDe: (venda: VendaExecutivo) => number) =>
    lista.reduce((total, venda) => total + valorDe(venda), 0);
  const bruto = (venda: VendaExecutivo) => centavos(venda.valor);

  const gasto = Math.max(0, Math.round(gastoCentavos));
  const faturamentoNovo = somar(novas, bruto);
  const liquidoNovo = somar(novas, liquidoEmCentavos);
  const lucro = liquidoNovo - gasto;

  return {
    gasto: gasto / 100,
    vendasNovas: novas.length,
    vendasSemTipo: novas.filter(semTipoInformado).length,
    faturamentoNovo: faturamentoNovo / 100,
    liquidoNovo: liquidoNovo / 100,
    vendasSemLiquido: novas.filter(semLiquidoInformado).length,
    roas: gasto > 0 ? faturamentoNovo / gasto : null,
    lucro: lucro / 100,
    cpa: gasto > 0 && novas.length > 0 ? gasto / novas.length / 100 : null,
    renovacoesQuantidade: renovacoes.length,
    renovacoesFaturamento: somar(renovacoes, bruto) / 100,
    veredito: vereditoDoRoi({ gastoCentavos: gasto, vendasNovas: novas.length, lucroCentavos: lucro }),
  };
};

// Soma dos resultados (linha "Total" dos painéis): recalcula a partir das somas, não das médias.
export const somarResultados = (resultados: ResultadoAquisicao[]): ResultadoAquisicao => {
  const soma = (valorDe: (resultado: ResultadoAquisicao) => number) =>
    resultados.reduce((total, resultado) => total + Math.round(valorDe(resultado) * 100), 0);
  const gasto = soma((resultado) => resultado.gasto);
  const faturamentoNovo = soma((resultado) => resultado.faturamentoNovo);
  const liquidoNovo = soma((resultado) => resultado.liquidoNovo);
  const vendasNovas = resultados.reduce((total, resultado) => total + resultado.vendasNovas, 0);
  const lucro = liquidoNovo - gasto;

  return {
    gasto: gasto / 100,
    vendasNovas,
    vendasSemTipo: resultados.reduce((total, resultado) => total + resultado.vendasSemTipo, 0),
    faturamentoNovo: faturamentoNovo / 100,
    liquidoNovo: liquidoNovo / 100,
    vendasSemLiquido: resultados.reduce((total, resultado) => total + resultado.vendasSemLiquido, 0),
    roas: gasto > 0 ? faturamentoNovo / gasto : null,
    lucro: lucro / 100,
    cpa: gasto > 0 && vendasNovas > 0 ? gasto / vendasNovas / 100 : null,
    renovacoesQuantidade: resultados.reduce((total, resultado) => total + resultado.renovacoesQuantidade, 0),
    renovacoesFaturamento: soma((resultado) => resultado.renovacoesFaturamento) / 100,
    veredito: vereditoDoRoi({ gastoCentavos: gasto, vendasNovas, lucroCentavos: lucro }),
  };
};
