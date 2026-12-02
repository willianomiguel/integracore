import { type EtapaFunil } from 'src/modules/trafego/types/etapa-funil';
import { type VendaDaPessoa } from 'src/modules/trafego/types/venda-da-pessoa';

const DEVOLVIDA = new Set(['REEMBOLSADA', 'CHARGEBACK']);

// A etapa sai dos fatos, não da ordem em que os eventos chegam:
// pagamento aprovado = Cliente; só pagamentos devolvidos = Reembolsado;
// alguma tentativa de pagamento ou checkout aberto = Iniciou checkout; senão, Lead.
export const calcularEtapaFunil = ({
  vendas,
  iniciouCheckout,
}: {
  vendas: VendaDaPessoa[];
  iniciouCheckout: boolean;
}): EtapaFunil => {
  if (vendas.some((venda) => venda.status === 'APROVADA')) {
    return 'CLIENTE';
  }

  if (vendas.some((venda) => venda.status !== null && DEVOLVIDA.has(venda.status))) {
    return 'REEMBOLSADO';
  }

  if (iniciouCheckout || vendas.length > 0) {
    return 'CHECKOUT';
  }

  return 'LEAD';
};
