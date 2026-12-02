import { describe, expect, it } from 'vitest';

import { montarDadosNovaPessoa } from 'src/modules/trafego/utils/montar-dados-nova-pessoa.util';

describe('montarDadosNovaPessoa', () => {
  it('splits the name and keeps a Brazilian phone', () => {
    expect(
      montarDadosNovaPessoa({ email: 'maria@exemplo.com', nome: 'Maria da Silva', telefone: '+55 (11) 99999-9999' }),
    ).toEqual({
      name: { firstName: 'Maria', lastName: 'da Silva' },
      emails: { primaryEmail: 'maria@exemplo.com', additionalEmails: null },
      phones: { primaryPhoneNumber: '11999999999', primaryPhoneCountryCode: 'BR', primaryPhoneCallingCode: '+55' },
    });
  });

  it('uses the e-mail as the name and drops phones it cannot read', () => {
    expect(montarDadosNovaPessoa({ email: 'joao@x.com', nome: null, telefone: '999' })).toEqual({
      name: { firstName: 'joao', lastName: '' },
      emails: { primaryEmail: 'joao@x.com', additionalEmails: null },
    });
  });
});
