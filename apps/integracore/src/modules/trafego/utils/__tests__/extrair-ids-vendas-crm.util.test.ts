import { describe, expect, it } from 'vitest';

import { extrairIdsVendasCrm } from 'src/modules/trafego/utils/extrair-ids-vendas-crm.util';

describe('extrairIdsVendasCrm', () => {
  it('picks unlinked sales with e-mail and linked sales whose status changed', () => {
    expect(
      extrairIdsVendasCrm({
        events: [
          { recordId: 'v1', properties: { after: { id: 'v1', clienteEmail: { primaryEmail: 'a@x.com' } } } },
          { recordId: 'v2', properties: { after: { id: 'v2', clienteEmail: { primaryEmail: '' } } } },
          {
            recordId: 'v3',
            properties: { before: { status: 'APROVADA' }, after: { id: 'v3', pessoaId: 'p1', status: 'REEMBOLSADA' } },
          },
          {
            recordId: 'v4',
            properties: { before: { status: 'APROVADA' }, after: { id: 'v4', pessoaId: 'p1', status: 'APROVADA' } },
          },
        ],
      }),
    ).toEqual(['v1', 'v3']);
  });

  it('returns nothing for invalid payloads', () => {
    expect(extrairIdsVendasCrm(null)).toEqual([]);
    expect(extrairIdsVendasCrm({ recordId: 'v1' })).toEqual([]);
  });
});
