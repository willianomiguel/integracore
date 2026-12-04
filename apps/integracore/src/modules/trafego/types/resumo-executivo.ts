export type ParteFaturamento = { quantidade: number; faturamento: number; receitaLiquida: number };

// Visão geral do período (valores em reais). mer e cac são null quando não há gasto ou clientes novos.
export type ResumoExecutivo = {
  faturamento: number;
  receitaLiquida: number;
  // Separação por tipo (De anúncio / Orgânica ou sem origem); cada par soma o total do cartão.
  faturamentoAnuncio: number;
  faturamentoOrganico: number;
  receitaLiquidaAnuncio: number;
  receitaLiquidaOrganica: number;
  // Separação em três (cada trio soma o faturamento e a receita líquida do cartão):
  // compra nova de anúncio, compra nova orgânica / sem anúncio, e renovações + upgrades (receita recorrente).
  compraNovaAnuncio: ParteFaturamento;
  compraNovaOrganica: ParteFaturamento;
  renovacoes: ParteFaturamento;
  // "Compra nova de anúncio" tem duas bases: o cartão mostra as PAGAS (compraNovaAnuncio, inclui devolvidas) e o retorno
  // (MER, tabelas por campanha e criativo) usa só as APROVADAS (compraNovaAnuncioAprovada). A diferença é a quantidade
  // de devolvidas (reembolsadas ou contestadas) dentro do cartão.
  compraNovaAnuncioAprovada: ParteFaturamento;
  compraNovaAnuncioDevolvidas: number;
  // Compras novas pagas cujo gateway não informou o tipo (contadas como compra nova, dentro das duas primeiras partes).
  semTipoQuantidade: number;
  // Aprovadas sem valor líquido e sem taxa informados: ficam fora da receita líquida.
  semLiquidoQuantidade: number;
  semLiquidoValor: number;
  // Divisão do faturamento aprovado (mesma base da receita líquida; aprovadas sem líquido ficam em semLiquidoValor).
  faturamentoAprovado: number;
  taxas: number;
  repassesTerceiros: number;
  // valor === null: o gateway não informou o valor daquele recebedor (a tela mostra "valor não informado").
  repassesPorRecebedor: Array<{ rotulo: string; valor: number | null }>;
  // Resto de vendas com líquido conhecido em que a taxa ou o repasse não foi detalhado pela plataforma.
  descontosNaoDetalhados: number;
  descontosNaoDetalhadosQuantidade: number;
  // Faturamento aprovado − (líquido + taxas + repasses + sem líquido + descontos não detalhados); 0 quando fecha.
  // Só aparece quando todas as partes são conhecidas e não fecham, ou quando as partes passam do valor.
  diferencaNaoExplicada: number;
  devolvido: number;
  quantidadeDevolvidas: number;
  gasto: number;
  mer: number | null;
  novosClientes: number;
  cac: number | null;
};
