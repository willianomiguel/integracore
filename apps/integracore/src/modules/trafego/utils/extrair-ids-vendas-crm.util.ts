type RegistroVenda = {
  id?: string;
  status?: string | null;
  pessoaId?: string | null;
  clienteEmail?: { primaryEmail?: string | null } | string | null;
};

type EventoRegistro = {
  recordId?: string;
  properties?: { before?: RegistroVenda; after?: RegistroVenda };
};

const temEmail = (registro: RegistroVenda): boolean => {
  const email =
    typeof registro.clienteEmail === 'string' ? registro.clienteEmail : registro.clienteEmail?.primaryEmail;

  return typeof email === 'string' && email.trim() !== '';
};

// Vendas que mexem no CRM: com e-mail e ainda sem pessoa, ou já ligadas e com status novo.
// A ligação feita pelo próprio CRM (só pessoaId muda) não volta para cá.
export const extrairIdsVendasCrm = (payload: unknown): string[] => {
  if (typeof payload !== 'object' || payload === null) {
    return [];
  }

  const lote = (payload as { events?: unknown }).events;
  const eventos = (Array.isArray(lote) ? lote : [payload]) as EventoRegistro[];
  const ids = new Set<string>();

  for (const evento of eventos) {
    const depois = evento?.properties?.after;
    const antes = evento?.properties?.before;
    const id = depois?.id ?? evento?.recordId;

    if (!id || !depois) {
      continue;
    }

    const semPessoa = !depois.pessoaId && temEmail(depois);
    const statusNovo = Boolean(depois.pessoaId) && (antes === undefined || antes.status !== depois.status);

    if (semPessoa || statusNovo) {
      ids.add(id);
    }
  }

  return [...ids];
};
