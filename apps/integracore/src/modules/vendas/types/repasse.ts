// Uma parte do valor da venda, como o gateway informou. Campos ausentes no payload ficam null.
export type Repasse = {
  papel: string;
  rotulo: string;
  nome: string | null;
  identificador: string | null;
  // null quando o gateway não informou um valor válido (inteiro finito ≥ 0).
  valorCentavos: number | null;
};
