// Soma valores em reais em centavos inteiros (sem deriva de float) e devolve reais.
export const somarEmCentavos = (valores: Array<number | null | undefined>): number =>
  valores.reduce<number>((soma, valor) => soma + Math.round((valor ?? 0) * 100), 0) / 100;
