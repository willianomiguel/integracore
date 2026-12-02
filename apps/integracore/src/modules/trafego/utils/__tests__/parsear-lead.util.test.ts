import { describe, expect, it } from 'vitest';

import { parsearLead } from 'src/modules/trafego/utils/parsear-lead.util';

const agora = new Date('2026-12-02T12:00:00.000Z');

describe('parsearLead', () => {
  it('reads a checkout with nested utm and lowercases the e-mail', () => {
    expect(
      parsearLead(
        {
          email: ' Maria@Exemplo.com ',
          nome: 'Maria Silva',
          telefone: '+5511999999999',
          evento: 'checkout',
          data: '2026-12-01T10:00:00-03:00',
          utm: { source: 'meta', medium: 'paid_social', campaign: 'bf__111', content: 'video__222' },
        },
        agora,
      ),
    ).toEqual({
      ok: true,
      lead: {
        email: 'maria@exemplo.com',
        nome: 'Maria Silva',
        telefone: '+5511999999999',
        tipo: 'CHECKOUT',
        data: '2026-12-01T13:00:00.000Z',
        utm: { source: 'meta', medium: 'paid_social', campaign: 'bf__111', content: 'video__222' },
      },
    });
  });

  it('accepts flat utm_* fields and defaults to a lead now', () => {
    const resultado = parsearLead({ email: 'a@b.co', utm_source: 'whatsapp', utm_medium: 'bot' }, agora);

    expect(resultado).toMatchObject({
      ok: true,
      lead: { tipo: 'LEAD', data: agora.toISOString(), utm: { source: 'whatsapp', medium: 'bot', campaign: null } },
    });
  });

  it('only keeps a sent date from the last 24 hours', () => {
    const antiga = parsearLead({ email: 'a@b.co', data: '2000-01-01' }, agora);
    const futura = parsearLead({ email: 'a@b.co', data: '2027-01-01' }, agora);

    expect(antiga.ok && antiga.lead.data).toBe(agora.toISOString());
    expect(futura.ok && futura.lead.data).toBe(agora.toISOString());
  });

  it('rejects a missing e-mail or an unknown event', () => {
    expect(parsearLead({ nome: 'x' }, agora)).toEqual({ ok: false, erro: 'Campo "email" obrigatório e válido.' });
    expect(parsearLead({ email: 'a@b.co', evento: 'compra' }, agora).ok).toBe(false);
    expect(parsearLead(null, agora).ok).toBe(false);
  });
});
