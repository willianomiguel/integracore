import { ehObjetoJson } from 'src/modules/vendas/utils/eh-objeto-json.util';
import { lerNumero } from 'src/modules/vendas/utils/ler-numero.util';
import { lerTexto } from 'src/modules/vendas/utils/ler-texto.util';

const API_URL = 'https://api.stripe.com/v1/charges';
const TIMEOUT_MS = 5000;

// Valores em centavos (unidade mínima da moeda), exatamente como a Stripe devolve.
export type TaxaStripe = {
  taxaCentavos: number;
  liquidoCentavos: number;
};

// Interface fina: nos testes troca-se por um fake; nada chama a API de verdade.
export type BuscarTaxaStripe = (args: {
  idCharge: string;
  apiKey: string;
  moedaVenda: string | null;
}) => Promise<TaxaStripe | null>;

// Só devolve taxa/líquido quando a moeda do balance_transaction é a da venda.
// A Stripe pode liquidar em outra moeda (ex.: venda em USD, saldo em BRL); nesse caso
// fee/net estão em outra unidade e gravá-los como se fossem da venda falsearia o painel.
export const extrairTaxaDeCharge = (
  charge: unknown,
  moedaVenda: string | null,
): TaxaStripe | null => {
  if (!ehObjetoJson(charge) || !ehObjetoJson(charge.balance_transaction)) {
    return null;
  }

  const transacao = charge.balance_transaction;
  const moedaTransacao = lerTexto(transacao.currency)?.toUpperCase() ?? null;
  const taxaCentavos = lerNumero(transacao.fee);
  const liquidoCentavos = lerNumero(transacao.net);

  if (
    moedaTransacao === null ||
    moedaVenda === null ||
    moedaTransacao !== moedaVenda.toUpperCase() ||
    taxaCentavos === null ||
    liquidoCentavos === null
  ) {
    return null;
  }

  return { taxaCentavos, liquidoCentavos };
};

// GET /v1/charges/{id}?expand[]=balance_transaction. Lança erro em falha de rede/HTTP;
// quem chama decide ignorar. Nunca inclui a chave na mensagem de erro.
export const buscarTaxaStripe: BuscarTaxaStripe = async ({ idCharge, apiKey, moedaVenda }) => {
  const resposta = await fetch(
    `${API_URL}/${encodeURIComponent(idCharge)}?expand[]=balance_transaction`,
    {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    },
  );

  if (!resposta.ok) {
    throw new Error(`Stripe respondeu ${resposta.status} ao buscar a charge ${idCharge}`);
  }

  return extrairTaxaDeCharge(await resposta.json(), moedaVenda);
};
