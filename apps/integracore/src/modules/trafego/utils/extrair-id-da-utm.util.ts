// Padrão de UTM da proposta: "<nome>__<id da plataforma>" (ex.: black-friday__120211234567).
// Devolve o id depois do último "__", ou null quando a UTM não segue o padrão.
export const extrairIdDaUtm = (utm: string | null | undefined): string | null => {
  if (typeof utm !== 'string') {
    return null;
  }

  const posicao = utm.lastIndexOf('__');

  if (posicao < 0) {
    return null;
  }

  const id = utm.slice(posicao + 2).trim();

  return id === '' ? null : id;
};
