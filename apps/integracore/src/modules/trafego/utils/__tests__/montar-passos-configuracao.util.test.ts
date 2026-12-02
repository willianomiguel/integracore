import { describe, expect, it } from 'vitest';

import { type StatusConfiguracao } from 'src/modules/trafego/types/status-configuracao';
import { montarPassosConfiguracao } from 'src/modules/trafego/utils/montar-passos-configuracao.util';

const vazio: StatusConfiguracao = {
  urls: { webhookHubla: 'https://g/s/vendas/webhook/hubla', leads: 'https://g/webhooks/server/r/f' },
  hubla: { tokenSalvo: false, ultimoEvento: null },
  meta: { tokenSalvo: false, contaSalva: false, conta: null, ultimaMetrica: null },
  leads: { tokenSalvo: false, ultimoLead: null },
  origem: { vendas30d: 0, comOrigem30d: 0 },
  funis: { funis: 0, campanhasComFunil: 0 },
};

const estados = (status: StatusConfiguracao) =>
  Object.fromEntries(montarPassosConfiguracao(status).map((passo) => [passo.id, passo.estado]));

describe('montarPassosConfiguracao', () => {
  it('starts with everything missing, in order', () => {
    expect(montarPassosConfiguracao(vazio).map((passo) => passo.id)).toEqual([
      'hubla',
      'meta',
      'leads',
      'anuncios',
      'whatsapp',
      'funil',
    ]);
    expect(estados(vazio)).toEqual({
      hubla: 'FALTA',
      meta: 'FALTA',
      leads: 'FALTA',
      anuncios: 'CONFERIR',
      whatsapp: 'CONFERIR',
      funil: 'FALTA',
    });
  });

  it('waits for the first data once a token is saved', () => {
    const passos = montarPassosConfiguracao({
      ...vazio,
      hubla: { tokenSalvo: true, ultimoEvento: null },
      meta: { tokenSalvo: true, contaSalva: true, conta: 'act_1', ultimaMetrica: null },
      leads: { tokenSalvo: true, ultimoLead: null },
      funis: { funis: 1, campanhasComFunil: 0 },
    });

    expect(passos.map((passo) => passo.estado)).toEqual(['ESPERANDO', 'ESPERANDO', 'ESPERANDO', 'CONFERIR', 'CONFERIR', 'FALTA']);
    expect(passos[5].situacao).toBe('1 funil criado. Falta ligar pelo menos uma campanha.');
  });

  it('is ready with real data and judges the share of sales with origin', () => {
    const pronto = montarPassosConfiguracao({
      ...vazio,
      hubla: { tokenSalvo: true, ultimoEvento: '2026-12-02T15:00:00.000Z' },
      meta: { tokenSalvo: true, contaSalva: true, conta: 'act_1', ultimaMetrica: '2026-12-02' },
      leads: { tokenSalvo: true, ultimoLead: '2026-12-02T15:00:00.000Z' },
      origem: { vendas30d: 10, comOrigem30d: 6 },
      funis: { funis: 2, campanhasComFunil: 3 },
    });

    expect(pronto.map((passo) => passo.estado)).toEqual(['PRONTO', 'PRONTO', 'PRONTO', 'PRONTO', 'CONFERIR', 'PRONTO']);
    expect(pronto[0].situacao).toBe('Funcionando. Último aviso da Hubla em 02/12, 12:00.');
    expect(pronto[1].situacao).toBe('Funcionando. Dados do Meta até 02/12/2026.');
    expect(pronto[3].situacao).toBe('60% das vendas dos últimos 30 dias chegaram com a origem (6 de 10).');

    const poucaOrigem = montarPassosConfiguracao({ ...vazio, origem: { vendas30d: 10, comOrigem30d: 1 } });

    expect(poucaOrigem[3]).toMatchObject({ estado: 'FALTA' });
    expect(poucaOrigem[3].situacao).toContain('Só 10% das vendas dos últimos 30 dias chegaram com a origem (1 de 10).');
  });

  it('says exactly what is missing on Meta', () => {
    expect(montarPassosConfiguracao({ ...vazio, meta: { ...vazio.meta, tokenSalvo: true } })[1].situacao).toBe(
      'Falta o número da conta de anúncios.',
    );
  });
});
