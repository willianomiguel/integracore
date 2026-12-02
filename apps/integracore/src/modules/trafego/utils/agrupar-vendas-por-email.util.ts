type VendaSemPessoa = {
  id?: unknown;
  pessoaId?: unknown;
  clienteNome?: unknown;
  clienteTelefone?: unknown;
  clienteEmail?: { primaryEmail?: unknown } | null;
};

export type GrupoVendasEmail = {
  email: string;
  nome: string | null;
  telefone: string | null;
  vendaIds: string[];
};

const texto = (valor: unknown): string | null =>
  typeof valor === 'string' && valor.trim() !== '' ? valor.trim() : null;

// Junta as vendas ainda sem pessoa pelo e-mail do cliente (minúsculo). Nome e telefone: o primeiro que vier preenchido.
export const agruparVendasPorEmail = (vendas: VendaSemPessoa[]): GrupoVendasEmail[] => {
  const grupos = new Map<string, GrupoVendasEmail>();

  for (const venda of vendas) {
    const id = texto(venda.id);
    const email = texto(venda.clienteEmail?.primaryEmail)?.toLowerCase() ?? null;

    if (!id || !email || texto(venda.pessoaId)) {
      continue;
    }

    const grupo = grupos.get(email) ?? { email, nome: null, telefone: null, vendaIds: [] };

    grupo.nome ??= texto(venda.clienteNome);
    grupo.telefone ??= texto(venda.clienteTelefone);
    grupo.vendaIds.push(id);
    grupos.set(email, grupo);
  }

  return [...grupos.values()];
};
