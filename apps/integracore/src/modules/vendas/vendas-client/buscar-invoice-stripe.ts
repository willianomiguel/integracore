import { type TipoCobranca } from 'src/modules/vendas/types/tipo-cobranca';
import { ehObjetoJson } from 'src/modules/vendas/utils/eh-objeto-json.util';
import { lerObjeto } from 'src/modules/vendas/utils/ler-objeto.util';
import { lerTexto } from 'src/modules/vendas/utils/ler-texto.util';

const API_URL = 'https://api.stripe.com/v1';
// Prazo TOTAL da busca (até 3 chamadas em sequência): o webhook precisa responder rápido à Stripe.
const PRAZO_TOTAL_MS = 8000;

export type InvoiceStripe = {
  tipoCobranca: TipoCobranca | null;
  idAssinatura: string | null;
};

// Interface fina: nos testes troca-se por um fake; nada chama a API de verdade.
export type BuscarInvoiceStripe = (args: {
  idPaymentIntent: string;
  idCharge: string | null;
  apiKey: string;
}) => Promise<InvoiceStripe | null>;

export const tipoCobrancaDeBillingReason = (motivo: string | null): TipoCobranca | null => {
  if (motivo === 'subscription_create') return 'NOVA_COMPRA';
  if (motivo === 'subscription_cycle') return 'RENOVACAO';
  if (motivo === 'subscription_update') return 'UPGRADE';

  return null;
};

const idDe = (valor: unknown): string | null => lerTexto(valor) ?? lerTexto(lerObjeto(valor).id);

// Lê billing_reason e a assinatura de uma Invoice. A assinatura vem em `subscription` (API até 2025-03-31)
// ou em `parent.subscription_details.subscription` (API basil em diante). null = não é de assinatura/ausente.
export const extrairDadosDeInvoice = (invoice: unknown): InvoiceStripe | null => {
  if (!ehObjetoJson(invoice)) {
    return null;
  }

  const tipoCobranca = tipoCobrancaDeBillingReason(lerTexto(invoice.billing_reason));
  const idAssinatura =
    idDe(invoice.subscription) ?? idDe(lerObjeto(invoice, 'parent', 'subscription_details').subscription);

  if (tipoCobranca === null && idAssinatura === null) {
    return null;
  }

  return { tipoCobranca, idAssinatura };
};

const get = async (caminho: string, apiKey: string, prazo: AbortSignal): Promise<unknown> => {
  const resposta = await fetch(`${API_URL}${caminho}`, {
    headers: { Authorization: `Bearer ${apiKey}` },
    signal: prazo,
  });

  if (!resposta.ok) {
    throw new Error(`Stripe respondeu ${resposta.status} em ${caminho.split('?')[0]}`);
  }

  return resposta.json();
};

// Caminho 1 (documentado, API basil+): GET /v1/invoice_payments filtrando pelo PaymentIntent, com a invoice expandida.
// Caminho 2 (API antiga): a charge tem `invoice` (id) e GET /v1/invoices/{id}.
// Lança erro só se os dois caminhos falharem; quem chama ignora e segue sem tipo.
export const buscarInvoiceStripe: BuscarInvoiceStripe = async ({ idPaymentIntent, idCharge, apiKey }) => {
  let ultimoErro: unknown = null;
  const prazo = AbortSignal.timeout(PRAZO_TOTAL_MS);

  try {
    const pagamentos = await get(
      `/invoice_payments?payment[type]=payment_intent&payment[payment_intent]=${encodeURIComponent(idPaymentIntent)}&limit=1&expand[]=data.invoice`,
      apiKey,
      prazo,
    );
    const dados = lerObjeto(pagamentos).data;
    const invoice = Array.isArray(dados) ? lerObjeto(dados[0]).invoice : null;

    if (ehObjetoJson(invoice)) {
      return extrairDadosDeInvoice(invoice);
    }
  } catch (erro) {
    ultimoErro = erro;
  }

  if (idCharge !== null) {
    try {
      const charge = await get(`/charges/${encodeURIComponent(idCharge)}`, apiKey, prazo);
      const idInvoice = idDe(lerObjeto(charge).invoice);

      if (idInvoice === null) {
        return null;
      }

      return extrairDadosDeInvoice(await get(`/invoices/${encodeURIComponent(idInvoice)}`, apiKey, prazo));
    } catch (erro) {
      ultimoErro = erro;
    }
  }

  if (ultimoErro !== null) {
    throw ultimoErro;
  }

  return null;
};
