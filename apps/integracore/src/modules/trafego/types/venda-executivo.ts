import { type Repasse } from 'src/modules/vendas/types/repasse';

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
  utmMedium?: string | null;
  // Soma do que foi para co-produtor/afiliado e a lista por recebedor; null quando o gateway não informa.
  valorRepasses?: number | null;
  repasses?: Repasse[] | null;
  campanhaId?: string | null;
  // Final do utm_content ("<nome>__<id do anúncio>"): liga a venda ao criativo.
  utmContent?: string | null;
  // NOVA_COMPRA, RENOVACAO ou UPGRADE; null/ausente quando o gateway não informou (conta como compra nova).
  tipoCobranca?: string | null;
  // Código da assinatura: a compra nova e as renovações da mesma assinatura têm o mesmo valor.
  idAssinatura?: string | null;
};
