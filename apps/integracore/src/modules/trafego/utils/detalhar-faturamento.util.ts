import { type VendaExecutivo } from 'src/modules/trafego/types/venda-executivo';
import {
  centavos,
  foiDevolvida,
  foiPaga,
  liquidoEmCentavos,
  vendasNoPeriodo,
} from 'src/modules/trafego/utils/regras-faturamento.util';

export type AgrupamentoFaturamento = 'origem' | 'campanha' | 'produto' | 'gateway';

export type LinhaOrigemFaturamento = {
  chave: string;
  rotulo: string;
  // true quando a venda não trouxe a informação (UTM, produto, gateway); a tela mostra em cinza.
  semInformacao: boolean;
  quantidade: number;
  faturamento: number;
  devolvido: number;
  receitaLiquida: number;
  // Fração do faturamento total do período (0 a 1).
  parte: number;
};

const ROTULO_GATEWAY: Record<string, string> = {
  STRIPE: 'Stripe',
  MERCADO_PAGO: 'Mercado Pago',
  ASAAS: 'Asaas',
  PAGARME: 'Pagar.me',
  MANUAL: 'Manual',
  OUTRO: 'Outro',
  HUBLA: 'Hubla',
};

const SEM_INFORMACAO: Record<AgrupamentoFaturamento, string> = {
  origem: 'Sem origem registrada',
  campanha: 'Sem campanha registrada',
  produto: 'Produto não informado',
  gateway: 'Não informado onde foi pago',
};

const texto = (valor: string | null | undefined): string | null => {
  const limpo = valor?.trim();

  return limpo ? limpo : null;
};

// Chave e rótulo do grupo da venda. Só usa o que a venda registrou; nada é deduzido.
const grupoDaVenda = (
  venda: VendaExecutivo,
  agrupamento: AgrupamentoFaturamento,
  nomeCampanha: Record<string, string | null>,
): { chave: string; rotulo: string } | null => {
  if (agrupamento === 'origem') {
    const origem = texto(venda.utmSource);

    return origem ? { chave: origem.toLowerCase(), rotulo: origem } : null;
  }

  if (agrupamento === 'campanha') {
    const nome = venda.campanhaId ? texto(nomeCampanha[venda.campanhaId]) : null;

    if (venda.campanhaId && nome) return { chave: `id:${venda.campanhaId}`, rotulo: nome };

    const utm = texto(venda.utmCampaign);

    return utm ? { chave: `utm:${utm.toLowerCase()}`, rotulo: utm } : null;
  }

  if (agrupamento === 'produto') {
    const produto = texto(venda.descricao);

    return produto ? { chave: produto.toLowerCase(), rotulo: produto } : null;
  }

  const gateway = texto(venda.gateway);

  return gateway ? { chave: gateway, rotulo: ROTULO_GATEWAY[gateway] ?? gateway } : null;
};

export const rotuloGateway = (gateway: string | null | undefined): string | null => {
  const valor = texto(gateway);

  return valor ? (ROTULO_GATEWAY[valor] ?? valor) : null;
};

// Vendas que compõem o cartão Faturamento (pagas no período), mais recentes primeiro.
export const vendasDoFaturamento = (vendas: VendaExecutivo[], inicio: string, fim: string): VendaExecutivo[] =>
  vendasNoPeriodo(vendas, inicio, fim)
    .filter(foiPaga)
    .sort((a, b) => (b.dataEvento ?? '').localeCompare(a.dataEvento ?? ''));

// Faturamento do período aberto por origem, campanha, produto ou gateway. A soma das linhas é
// exatamente o cartão Faturamento (e a da receita líquida, o cartão Receita líquida).
export const detalharFaturamento = ({
  vendas,
  inicio,
  fim,
  agrupamento,
  nomeCampanha = {},
}: {
  vendas: VendaExecutivo[];
  inicio: string;
  fim: string;
  agrupamento: AgrupamentoFaturamento;
  nomeCampanha?: Record<string, string | null>;
}): LinhaOrigemFaturamento[] => {
  const grupos = new Map<
    string,
    { rotulo: string; semInformacao: boolean; quantidade: number; faturamento: number; devolvido: number; liquido: number }
  >();
  let total = 0;

  for (const venda of vendasDoFaturamento(vendas, inicio, fim)) {
    const grupo = grupoDaVenda(venda, agrupamento, nomeCampanha);
    const chave = grupo?.chave ?? '__sem__';
    const atual = grupos.get(chave) ?? {
      rotulo: grupo?.rotulo ?? SEM_INFORMACAO[agrupamento],
      semInformacao: grupo === null,
      quantidade: 0,
      faturamento: 0,
      devolvido: 0,
      liquido: 0,
    };
    const valor = centavos(venda.valor);

    atual.quantidade += 1;
    atual.faturamento += valor;
    atual.devolvido += foiDevolvida(venda) ? valor : 0;
    atual.liquido += liquidoEmCentavos(venda);
    total += valor;
    grupos.set(chave, atual);
  }

  return [...grupos.entries()]
    .map(([chave, grupo]) => ({
      chave,
      rotulo: grupo.rotulo,
      semInformacao: grupo.semInformacao,
      quantidade: grupo.quantidade,
      faturamento: grupo.faturamento / 100,
      devolvido: grupo.devolvido / 100,
      receitaLiquida: grupo.liquido / 100,
      parte: total > 0 ? grupo.faturamento / total : 0,
    }))
    .sort((a, b) => b.faturamento - a.faturamento || a.rotulo.localeCompare(b.rotulo));
};
