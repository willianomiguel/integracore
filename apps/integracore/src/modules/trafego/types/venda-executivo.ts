// Venda lida para a visão geral (valores em reais; null quando o gateway não informou).
export type VendaExecutivo = {
  status: string | null;
  dataEvento: string | null;
  valor: number;
  valorLiquido: number | null;
  taxaGateway: number | null;
};
