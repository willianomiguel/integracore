export type TipoCobranca = 'NOVA_COMPRA' | 'RENOVACAO' | 'UPGRADE';

export const TIPOS_RECORRENTES = new Set<string>(['RENOVACAO', 'UPGRADE']);

// Renovação e upgrade são receita recorrente de quem já era cliente: não entram no ROI de campanha nem de criativo.
export const ehReceitaRecorrente = (venda: { tipoCobranca?: string | null }): boolean =>
  typeof venda.tipoCobranca === 'string' && TIPOS_RECORRENTES.has(venda.tipoCobranca);

// Venda de aquisição: NOVA_COMPRA ou sem tipo (o gateway não informou). Sem tipo conta, e o painel mostra quantas são.
export const ehAquisicao = (venda: { tipoCobranca?: string | null }): boolean => !ehReceitaRecorrente(venda);

export const semTipoInformado = (venda: { tipoCobranca?: string | null }): boolean =>
  venda.tipoCobranca === null || venda.tipoCobranca === undefined || venda.tipoCobranca === '';
