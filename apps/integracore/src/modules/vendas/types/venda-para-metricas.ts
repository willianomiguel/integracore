import { type GatewayPagamento } from 'src/modules/vendas/types/gateway-pagamento';
import { type MetodoPagamento } from 'src/modules/vendas/types/metodo-pagamento';
import { type TipoCobranca } from 'src/modules/vendas/types/tipo-cobranca';
import { type VendaStatus } from 'src/modules/vendas/types/venda-status';

// Amounts in reais.
export type VendaParaMetricas = {
  status: VendaStatus | null;
  gateway: GatewayPagamento | null;
  metodoPagamento: MetodoPagamento | null;
  valor: number;
  valorLiquido: number | null;
  taxaGateway: number | null;
  // Soma paga a co-produtor/afiliado; null = desconhecida (venda antiga ou gateway sem divisão).
  valorRepasses?: number | null;
  dataEvento: string | null;
  // null/ausente = o gateway não informou.
  tipoCobranca?: TipoCobranca | null;
};
