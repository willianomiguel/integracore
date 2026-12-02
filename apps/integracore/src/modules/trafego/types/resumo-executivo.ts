// Visão geral do período (valores em reais). mer e cac são null quando não há gasto ou clientes novos.
export type ResumoExecutivo = {
  faturamento: number;
  receitaLiquida: number;
  devolvido: number;
  quantidadeDevolvidas: number;
  gasto: number;
  mer: number | null;
  novosClientes: number;
  cac: number | null;
};
