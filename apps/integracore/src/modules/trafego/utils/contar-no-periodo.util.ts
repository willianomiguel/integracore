import { dataNoFuso } from 'src/modules/trafego/utils/data-no-fuso.util';

// Quantos instantes (ISO) caem entre inicio e fim (AAAA-MM-DD, inclusivo), no horário de Brasília.
export const contarNoPeriodo = (
  instantes: Array<string | null | undefined>,
  inicio: string,
  fim: string,
): number =>
  instantes.filter((instante) => {
    if (!instante) return false;

    const data = new Date(instante);

    if (Number.isNaN(data.getTime())) return false;

    const dia = dataNoFuso(data);

    return dia >= inicio && dia <= fim;
  }).length;
