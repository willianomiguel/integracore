import { somarDias } from 'src/modules/trafego/utils/somar-dias.util';

// Período (AAAA-MM-DD, inclusivo) do resultado do funil. Com `dias`, os últimos N dias até hoje.
// Sem `dias`: do início ao fim do funil; sem início, os últimos 30 dias; o fim nunca passa de hoje.
export const periodoDoFunil = ({
  dataInicio,
  dataFim,
  hoje,
  dias,
}: {
  dataInicio: string | null;
  dataFim: string | null;
  hoje: string;
  dias: number | null;
}): { inicio: string; fim: string } => {
  if (dias !== null) {
    return { inicio: somarDias(hoje, -(dias - 1)), fim: hoje };
  }

  const fim = dataFim && dataFim < hoje ? dataFim.slice(0, 10) : hoje;
  const inicio = dataInicio ? dataInicio.slice(0, 10) : somarDias(fim, -29);

  return { inicio: inicio > fim ? fim : inicio, fim };
};
