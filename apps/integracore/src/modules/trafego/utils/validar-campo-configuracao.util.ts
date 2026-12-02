// Campos que a tela "Configurar tráfego" pode gravar. Qualquer outro nome é recusado.
export const CAMPOS_CONFIGURACAO = ['HUBLA_WEBHOOK_TOKEN', 'META_ADS_ACCESS_TOKEN', 'META_ADS_ACCOUNT_ID'] as const;

export type CampoConfiguracao = (typeof CAMPOS_CONFIGURACAO)[number];

// Limpa e confere o valor colado pela pessoa. Devolve a mensagem de erro em palavras simples.
export const validarCampoConfiguracao = (
  campo: unknown,
  valor: unknown,
): { ok: true; campo: CampoConfiguracao; valor: string } | { ok: false; erro: string } => {
  if (!CAMPOS_CONFIGURACAO.includes(campo as CampoConfiguracao)) {
    return { ok: false, erro: 'Campo desconhecido.' };
  }

  const texto = typeof valor === 'string' ? valor.trim() : '';

  if (texto === '') {
    return { ok: false, erro: 'Cole o valor antes de salvar.' };
  }

  if (campo === 'META_ADS_ACCOUNT_ID') {
    const numero = texto.replace(/[\s.-]/g, '').replace(/^act_/i, '');

    if (!/^\d{5,25}$/.test(numero)) {
      return { ok: false, erro: 'O número da conta de anúncios tem só dígitos (ex.: 1234567890).' };
    }

    return { ok: true, campo, valor: `act_${numero}` };
  }

  if (texto.length > 1000 || /\s/.test(texto)) {
    return { ok: false, erro: 'O valor colado tem espaços ou está grande demais. Copie de novo, só o código.' };
  }

  if (campo === 'HUBLA_WEBHOOK_TOKEN' && texto.length < 8) {
    return { ok: false, erro: 'Esse token parece curto demais. Copie o token inteiro da aba Autenticação.' };
  }

  if (campo === 'META_ADS_ACCESS_TOKEN' && texto.length < 30) {
    return { ok: false, erro: 'Esse token parece curto demais. Copie o token inteiro gerado no Meta.' };
  }

  return { ok: true, campo: campo as CampoConfiguracao, valor: texto };
};
