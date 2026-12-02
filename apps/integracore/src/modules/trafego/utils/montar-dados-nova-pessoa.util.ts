// Dados de criação de uma Pessoa (objeto padrão) a partir de e-mail, nome e telefone.
// Telefone brasileiro em formato internacional (+55...) vira DDI + número; outros formatos ficam de fora
// para a criação não falhar na validação de telefone do motor.
export const montarDadosNovaPessoa = ({
  email,
  nome,
  telefone,
}: {
  email: string;
  nome: string | null;
  telefone: string | null;
}): Record<string, unknown> => {
  const partes = (nome ?? '').trim().split(/\s+/).filter(Boolean);
  const primeiroNome = partes[0] ?? email.split('@')[0];
  const digitos = (telefone ?? '').replace(/\D/g, '');
  const telefoneBr = /^55\d{10,11}$/.test(digitos);

  return {
    name: { firstName: primeiroNome, lastName: partes.slice(1).join(' ') },
    emails: { primaryEmail: email, additionalEmails: null },
    ...(telefoneBr
      ? {
          phones: {
            primaryPhoneNumber: digitos.slice(2),
            primaryPhoneCountryCode: 'BR',
            primaryPhoneCallingCode: '+55',
          },
        }
      : {}),
  };
};
