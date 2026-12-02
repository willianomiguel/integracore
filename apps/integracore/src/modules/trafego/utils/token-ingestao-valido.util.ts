import { createHash, timingSafeEqual } from 'crypto';

import { type RequisicaoRota } from 'src/modules/trafego/types/requisicao-rota';

const hash = (valor: string) => createHash('sha256').update(valor).digest();

// Fechado por padrão: sem token configurado recusa tudo; com token, exige cabeçalho x-trafego-token
// (ou ?token=, quando `aceitarQuery`). Compara em tempo constante.
export const tokenIngestaoValido = (
  requisicao: RequisicaoRota,
  tokenEsperado: string | undefined,
  { aceitarQuery = true }: { aceitarQuery?: boolean } = {},
): boolean => {
  const esperado = (tokenEsperado ?? '').trim();

  if (esperado === '') {
    return false;
  }

  const recebido = (
    requisicao.headers?.['x-trafego-token'] ??
    (aceitarQuery ? requisicao.queryStringParameters?.token : undefined) ??
    ''
  ).trim();

  return recebido !== '' && timingSafeEqual(hash(recebido), hash(esperado));
};
