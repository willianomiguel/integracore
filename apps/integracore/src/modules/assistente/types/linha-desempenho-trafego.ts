export type LinhaDesempenhoTrafego = {
  campanhaId: string | null;
  nome: string;
  plataforma: string | null;
  gasto: number;
  // Faturamento bruto das vendas NOVAS aprovadas (NOVA_COMPRA ou sem tipo); renovação e upgrade ficam fora.
  receita: number;
  // Líquido das vendas novas (venda sem líquido informado conta 0).
  liquido: number;
  // liquido - gasto (mesmo lucro do painel de Tráfego).
  lucro: number;
  // Quantidade de vendas novas aprovadas.
  vendas: number;
  // Vendas novas em que o gateway não informou o tipo (já contadas em `vendas`).
  vendasSemTipo: number;
  vendasSemLiquido: number;
  roas: number | null;
  // lucro / gasto; null quando o gasto é zero.
  roi: number | null;
  cpa: number | null;
  // Renovações e upgrades aprovados no período: receita recorrente, fora do ROAS/ROI/CPA/lucro.
  renovacoesQuantidade: number;
  renovacoesReceita: number;
};
