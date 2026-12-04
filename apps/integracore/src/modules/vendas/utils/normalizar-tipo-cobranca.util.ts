import { type TipoCobranca } from 'src/modules/vendas/types/tipo-cobranca';

const ALIASES: Record<string, TipoCobranca> = {
  NOVA_COMPRA: 'NOVA_COMPRA',
  COMPRA_NOVA: 'NOVA_COMPRA',
  COMPRA: 'NOVA_COMPRA',
  NOVA_ASSINATURA: 'NOVA_COMPRA',
  ASSINATURA_NOVA: 'NOVA_COMPRA',
  RENOVACAO: 'RENOVACAO',
  RENOVACAO_DE_ASSINATURA: 'RENOVACAO',
  RENOVACAO_ASSINATURA: 'RENOVACAO',
  RENOVACOES: 'RENOVACAO',
  UPGRADE: 'UPGRADE',
};

// Aceita o contrato (NOVA_COMPRA, RENOVACAO, UPGRADE) e rótulos como "Compra nova" ou "Renovação de assinatura",
// em qualquer caixa, com ou sem acento e com espaço, hífen ou sublinhado; o resto vira null.
export const normalizarTipoCobranca = (valor: string | null | undefined): TipoCobranca | null => {
  const chave = (valor ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .toUpperCase()
    .replace(/[\s_-]+/g, '_');

  return Object.prototype.hasOwnProperty.call(ALIASES, chave) ? ALIASES[chave] : null;
};
