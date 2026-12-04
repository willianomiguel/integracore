export type VereditoRoi = 'LUCRO' | 'PREJUIZO' | 'EMPATE' | 'SEM_VENDAS' | 'SEM_GASTO';

// Resultado de uma campanha ou de um criativo (valores em reais, somados em centavos inteiros).
// Só conta venda de aquisição aprovada; renovação e upgrade ficam em `renovacoes*` (receita recorrente, fora do ROI).
export type ResultadoAquisicao = {
  gasto: number;
  vendasNovas: number;
  // Vendas novas em que o gateway não informou o tipo (já contadas em vendasNovas).
  vendasSemTipo: number;
  faturamentoNovo: number;
  // Líquido das vendas novas; venda sem líquido informado conta 0 (e entra em vendasSemLiquido).
  liquidoNovo: number;
  vendasSemLiquido: number;
  // faturamento novo ÷ gasto; null sem gasto.
  roas: number | null;
  // líquido novo − gasto.
  lucro: number;
  // gasto ÷ vendas novas; null sem vendas ou sem gasto.
  cpa: number | null;
  renovacoesQuantidade: number;
  renovacoesFaturamento: number;
  veredito: VereditoRoi;
};
