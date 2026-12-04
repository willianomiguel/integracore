import { type GatewayPagamento } from 'src/modules/vendas/types/gateway-pagamento';
import { type MetodoPagamento } from 'src/modules/vendas/types/metodo-pagamento';
import { type Repasse } from 'src/modules/vendas/types/repasse';
import { type TipoCobranca } from 'src/modules/vendas/types/tipo-cobranca';
import { type VendaStatus } from 'src/modules/vendas/types/venda-status';

// Gateway-agnostic sale. Amounts are in reais (decimal), not cents.
export type VendaNormalizada = {
  gateway: GatewayPagamento;
  idExterno: string;
  status: VendaStatus;
  // true when the event legitimately moves a sale back (e.g. a dispute won by the seller)
  forcarStatus?: boolean;
  moeda?: string | null;
  valor?: number | null;
  valorLiquido?: number | null;
  taxaGateway?: number | null;
  // Soma (reais) dos recebedores que não são seller nem platform; null quando o gateway não informa recebedores.
  valorRepasses?: number | null;
  // Divisão completa do valor, como o gateway informou (null = não informou).
  repasses?: Repasse[] | null;
  // Texto simples da divisão (derivado de repasses), para leitura na página da venda.
  divisaoResumo?: string | null;
  descricao?: string | null;
  metodoPagamento?: MetodoPagamento | null;
  parcelas?: number | null;
  clienteNome?: string | null;
  clienteEmail?: string | null;
  dataEvento?: string | null;
  motivoRecusa?: string | null;
  utmSource?: string | null;
  utmMedium?: string | null;
  utmCampaign?: string | null;
  utmContent?: string | null;
  utmTerm?: string | null;
  fbclid?: string | null;
  clienteTelefone?: string | null;
  // Compra nova x renovação x upgrade; null/ausente = o gateway não informou (nunca apaga o valor gravado).
  tipoCobranca?: TipoCobranca | null;
  // Assinatura a que a cobrança pertence (compra nova e renovações compartilham o id); null/ausente = não informado.
  idAssinatura?: string | null;
};
