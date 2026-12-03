// Venda lida para a visão geral (valores em reais; null quando o gateway não informou).
// Os campos opcionais alimentam "De onde veio o faturamento"; ausentes contam como não informados.
export type VendaExecutivo = {
  status: string | null;
  dataEvento: string | null;
  valor: number;
  valorLiquido: number | null;
  taxaGateway: number | null;
  id?: string | null;
  descricao?: string | null;
  gateway?: string | null;
  clienteNome?: string | null;
  clienteEmail?: string | null;
  utmSource?: string | null;
  utmCampaign?: string | null;
  campanhaId?: string | null;
};
