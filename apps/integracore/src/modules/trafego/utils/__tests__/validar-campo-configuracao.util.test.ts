import { describe, expect, it } from 'vitest';

import { validarCampoConfiguracao } from 'src/modules/trafego/utils/validar-campo-configuracao.util';

describe('validarCampoConfiguracao', () => {
  it('accepts a Hubla token and trims it', () => {
    expect(validarCampoConfiguracao('HUBLA_WEBHOOK_TOKEN', '  abc12345  ')).toEqual({
      ok: true,
      campo: 'HUBLA_WEBHOOK_TOKEN',
      valor: 'abc12345',
    });
  });

  it('normalizes the Meta ad account with or without act_', () => {
    expect(validarCampoConfiguracao('META_ADS_ACCOUNT_ID', '1234567890')).toMatchObject({ valor: 'act_1234567890' });
    expect(validarCampoConfiguracao('META_ADS_ACCOUNT_ID', 'act_1234567890')).toMatchObject({ valor: 'act_1234567890' });
    expect(validarCampoConfiguracao('META_ADS_ACCOUNT_ID', '123 456 7890')).toMatchObject({ valor: 'act_1234567890' });
    expect(validarCampoConfiguracao('META_ADS_ACCOUNT_ID', 'minha conta')).toEqual({
      ok: false,
      erro: 'O número da conta de anúncios tem só dígitos (ex.: 1234567890).',
    });
  });

  it('rejects unknown fields, empty values, spaces and short Meta tokens', () => {
    expect(validarCampoConfiguracao('TRAFEGO_LEAD_TOKEN', 'x')).toEqual({ ok: false, erro: 'Campo desconhecido.' });
    expect(validarCampoConfiguracao('HUBLA_WEBHOOK_TOKEN', '   ').ok).toBe(false);
    expect(validarCampoConfiguracao('HUBLA_WEBHOOK_TOKEN', 'abc def').ok).toBe(false);
    expect(validarCampoConfiguracao('HUBLA_WEBHOOK_TOKEN', 'a').ok).toBe(false);
    expect(validarCampoConfiguracao('META_ADS_ACCESS_TOKEN', 'EAAcurto').ok).toBe(false);
    expect(validarCampoConfiguracao('META_ADS_ACCESS_TOKEN', `EAA${'x'.repeat(40)}`).ok).toBe(true);
  });
});
