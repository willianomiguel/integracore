export type Recebedor = { rotulo: string; valor: number | null };

export type RecebedorListado = Recebedor & {
  // Só no item "+N recebedores": quantos deles o gateway não informou o valor (a soma é parcial).
  semValor?: number;
};

// No máximo `limite` recebedores; o resto vira um item "+N recebedores" com a soma em centavos.
// Se algum do resto não tem valor, o item avisa (`semValor`); se nenhum tem, o valor é null (nunca R$ 0,00 inventado).
export const agruparRecebedores = (itens: Recebedor[], limite = 3): RecebedorListado[] => {
  if (itens.length <= limite) return itens;

  const resto = itens.slice(limite);
  const conhecidos = resto.filter((item) => item.valor !== null);

  return [
    ...itens.slice(0, limite),
    {
      rotulo: `+${resto.length} recebedores`,
      valor: conhecidos.length === 0 ? null : conhecidos.reduce((soma, item) => soma + Math.round((item.valor ?? 0) * 100), 0) / 100,
      semValor: resto.length - conhecidos.length,
    },
  ];
};
