import { type VendaExecutivo } from 'src/modules/trafego/types/venda-executivo';
import { contarNoPeriodo } from 'src/modules/trafego/utils/contar-no-periodo.util';

// Regras únicas do faturamento: os cartões da visão geral e o detalhamento usam as mesmas,
// para que a soma do detalhamento sempre bata com o cartão.
export const STATUS_PAGOS = new Set(['APROVADA', 'REEMBOLSADA', 'CHARGEBACK']);
export const STATUS_DEVOLVIDOS = new Set(['REEMBOLSADA', 'CHARGEBACK']);

export const centavos = (reais: number | null | undefined): number => Math.round((reais ?? 0) * 100);

export const vendasNoPeriodo = (vendas: VendaExecutivo[], inicio: string, fim: string): VendaExecutivo[] =>
  vendas.filter((venda) => venda.status !== null && contarNoPeriodo([venda.dataEvento], inicio, fim) === 1);

export const foiPaga = (venda: VendaExecutivo): boolean => STATUS_PAGOS.has(venda.status as string);

export const foiDevolvida = (venda: VendaExecutivo): boolean => STATUS_DEVOLVIDOS.has(venda.status as string);

// Receita líquida da venda em centavos: só aprovadas; valor líquido do gateway ou valor − taxa.
export const liquidoEmCentavos = (venda: VendaExecutivo): number => {
  if (venda.status !== 'APROVADA') return 0;

  return venda.valorLiquido !== null
    ? centavos(venda.valorLiquido)
    : centavos(venda.valor) - centavos(venda.taxaGateway);
};
