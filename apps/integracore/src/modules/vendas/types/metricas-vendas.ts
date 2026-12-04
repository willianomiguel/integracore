// Amounts in reais, rates as fractions between 0 and 1.
export type MetricasVendas = {
  totalRegistros: number;
  quantidadePagas: number;
  quantidadePendentes: number;
  quantidadeRecusadas: number;
  quantidadeReembolsadas: number;
  quantidadeChargebacks: number;
  faturamentoBruto: number;
  faturamentoLiquido: number;
  totalTaxas: number;
  // Aprovadas sem valor líquido nem taxa informados pelo gateway: ficam fora do faturamento líquido.
  quantidadeSemLiquido: number;
  valorSemLiquido: number;
  valorReembolsado: number;
  valorChargeback: number;
  valorPendente: number;
  valorRecusado: number;
  ticketMedio: number;
  taxaAprovacao: number;
  taxaRecusa: number;
  percentualChargeback: number;
  percentualReembolso: number;
  // Vendas pagas por natureza da cobrança (valor = bruto). Compras novas = NOVA_COMPRA + sem tipo informado
  // (mesma regra do módulo de tráfego), então compras novas + renovações + upgrades = faturamento bruto.
  quantidadeComprasNovas: number;
  valorComprasNovas: number;
  quantidadeRenovacoes: number;
  valorRenovacoes: number;
  quantidadeUpgrades: number;
  valorUpgrades: number;
  // Parte das compras novas em que o gateway não informou o tipo (já incluída nas compras novas).
  quantidadeSemTipo: number;
  valorSemTipo: number;
};
