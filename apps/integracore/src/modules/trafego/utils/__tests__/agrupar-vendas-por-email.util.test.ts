import { describe, expect, it } from 'vitest';

import { agruparVendasPorEmail } from 'src/modules/trafego/utils/agrupar-vendas-por-email.util';

describe('agruparVendasPorEmail', () => {
  it('groups unlinked sales by lowercase e-mail and keeps the first name and phone', () => {
    expect(
      agruparVendasPorEmail([
        { id: 'v1', clienteEmail: { primaryEmail: 'Maria@x.com' }, clienteNome: null },
        { id: 'v2', clienteEmail: { primaryEmail: 'maria@x.com' }, clienteNome: 'Maria', clienteTelefone: '+5511999999999' },
        { id: 'v3', clienteEmail: { primaryEmail: 'joao@x.com' }, clienteNome: 'João' },
      ]),
    ).toEqual([
      { email: 'maria@x.com', nome: 'Maria', telefone: '+5511999999999', vendaIds: ['v1', 'v2'] },
      { email: 'joao@x.com', nome: 'João', telefone: null, vendaIds: ['v3'] },
    ]);
  });

  it('skips sales already linked or without e-mail', () => {
    expect(
      agruparVendasPorEmail([
        { id: 'v1', pessoaId: 'p1', clienteEmail: { primaryEmail: 'a@x.com' } },
        { id: 'v2', clienteEmail: null },
        { id: 'v3', clienteEmail: { primaryEmail: '' } },
      ]),
    ).toEqual([]);
  });
});
