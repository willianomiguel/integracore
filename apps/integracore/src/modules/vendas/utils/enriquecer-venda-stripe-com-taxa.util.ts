import { type ResultadoNormalizacao } from 'src/modules/vendas/types/resultado-normalizacao';
import { type VendaNormalizada } from 'src/modules/vendas/types/venda-normalizada';
import { centavosParaReais } from 'src/modules/vendas/utils/centavos-para-reais.util';
import { lerObjeto } from 'src/modules/vendas/utils/ler-objeto.util';
import { lerTexto } from 'src/modules/vendas/utils/ler-texto.util';
import { mensagemDeErro } from 'src/modules/vendas/utils/mensagem-de-erro.util';
import { type BuscarInvoiceStripe } from 'src/modules/vendas/vendas-client/buscar-invoice-stripe';
import { type BuscarTaxaStripe } from 'src/modules/vendas/vendas-client/buscar-taxa-stripe';

type Registrar = (mensagem: string) => void;

const buscarDadosDaTaxa = async ({
  venda,
  apiKey,
  buscarTaxa,
  idCharge,
  registrarAviso,
}: {
  venda: VendaNormalizada;
  apiKey: string;
  buscarTaxa: BuscarTaxaStripe;
  idCharge: string | null;
  registrarAviso: Registrar;
}): Promise<Pick<VendaNormalizada, 'valorLiquido' | 'taxaGateway'>> => {
  if (idCharge === null) {
    registrarAviso('PaymentIntent sem latest_charge válido; líquido e taxa ficam vazios.');

    return {};
  }

  try {
    const taxa = await buscarTaxa({ idCharge, apiKey, moedaVenda: venda.moeda ?? null });

    if (taxa === null) {
      registrarAviso(`Sem taxa utilizável para a charge ${idCharge} (moeda diferente ou dados ausentes).`);

      return {};
    }

    return {
      valorLiquido: centavosParaReais(taxa.liquidoCentavos),
      taxaGateway: centavosParaReais(taxa.taxaCentavos),
    };
  } catch (erro) {
    // A mensagem não contém a chave (ver buscarTaxaStripe).
    registrarAviso(`Falha ao buscar a taxa da charge ${idCharge}: ${mensagemDeErro(erro)}`);

    return {};
  }
};

const buscarDadosDaInvoice = async ({
  venda,
  apiKey,
  buscarInvoice,
  idCharge,
  registrarAviso,
}: {
  venda: VendaNormalizada;
  apiKey: string;
  buscarInvoice: BuscarInvoiceStripe;
  idCharge: string | null;
  registrarAviso: Registrar;
}): Promise<Pick<VendaNormalizada, 'tipoCobranca' | 'idAssinatura'>> => {
  if (!/^pi_[A-Za-z0-9]{1,250}$/.test(venda.idExterno ?? '')) {
    registrarAviso('PaymentIntent com id fora do formato; tipo de cobrança fica vazio.');

    return {};
  }

  try {
    const invoice = await buscarInvoice({ idPaymentIntent: venda.idExterno, idCharge, apiKey });

    if (invoice === null) {
      return {};
    }

    return {
      ...(invoice.tipoCobranca !== null ? { tipoCobranca: invoice.tipoCobranca } : {}),
      ...(invoice.idAssinatura !== null ? { idAssinatura: invoice.idAssinatura } : {}),
    };
  } catch (erro) {
    registrarAviso(`Falha ao buscar a invoice do pagamento ${venda.idExterno}: ${mensagemDeErro(erro)}`);

    return {};
  }
};

// Só para payment_intent.succeeded: busca a taxa real na charge (valorLiquido/taxaGateway) e, se houver
// buscarInvoice, a invoice do pagamento (billing_reason → tipoCobranca, subscription → idAssinatura).
// Qualquer falha (sem chave, rede, HTTP, moeda diferente) mantém a venda como está; uma parte não derruba a outra.
export const enriquecerVendaStripeComTaxa = async ({
  evento,
  resultado,
  apiKey,
  buscarTaxa,
  buscarInvoice,
  registrarAviso = () => undefined,
}: {
  evento: unknown;
  resultado: ResultadoNormalizacao;
  apiKey: string | undefined;
  buscarTaxa: BuscarTaxaStripe;
  buscarInvoice?: BuscarInvoiceStripe;
  registrarAviso?: Registrar;
}): Promise<ResultadoNormalizacao> => {
  if (resultado.tipo !== 'VENDA' || resultado.tipoEvento !== 'payment_intent.succeeded') {
    return resultado;
  }

  if (!apiKey) {
    registrarAviso('STRIPE_API_KEY não configurada; líquido, taxa e tipo de cobrança ficam vazios.');

    return resultado;
  }

  const objeto = lerObjeto(evento, 'data', 'object');
  // latest_charge vem como id; se estiver expandido, é um objeto com id.
  // Endpoints com API anterior a 2022-11-15 mandam charges.data[0] em vez de latest_charge.
  const cobrancas = lerObjeto(objeto, 'charges').data;
  const primeiraCobranca = Array.isArray(cobrancas) ? lerTexto(lerObjeto(cobrancas[0]).id) : null;
  const candidato =
    lerTexto(objeto.latest_charge) ?? lerTexto(lerObjeto(objeto, 'latest_charge').id) ?? primeiraCobranca;
  const idCharge = candidato !== null && /^(ch|py)_[A-Za-z0-9]{1,250}$/.test(candidato) ? candidato : null;
  const venda = resultado.venda;
  const [taxa, invoice] = await Promise.all([
    buscarDadosDaTaxa({ venda, apiKey, buscarTaxa, idCharge, registrarAviso }),
    buscarInvoice
      ? buscarDadosDaInvoice({ venda, apiKey, buscarInvoice, idCharge, registrarAviso })
      : Promise.resolve({}),
  ]);

  return { ...resultado, venda: { ...venda, ...taxa, ...invoice } };
};
