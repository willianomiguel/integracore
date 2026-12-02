// Uma etapa no resultado do funil. conversao em % da etapa anterior; custo em reais.
export type EtapaResultadoFunil = {
  nome: string;
  // Como ler o custo: "gasto de R$ x por <unidade>".
  unidade: string;
  quantidade: number;
  conversao: number | null;
  custoPorUnidade: number | null;
};
