import { defineLogicFunction, type RoutePayload } from 'integra-sdk/define';
import { Response } from 'integra-sdk/logic-function';

import { CRM_FUNIS_IDS } from 'src/modules/trafego/constants/crm-funis-ids';
import { listarCampanhas } from 'src/modules/trafego/services/listar-campanhas.service';
import { obterOuCriarPessoa, recalcularPessoa } from 'src/modules/trafego/services/pessoas-crm.service';
import { lerCorpoJson } from 'src/modules/trafego/utils/ler-corpo-json.util';
import { parsearLead } from 'src/modules/trafego/utils/parsear-lead.util';
import { tokenIngestaoValido } from 'src/modules/trafego/utils/token-ingestao-valido.util';

// POST <getServerRouteUrl(registrarLead)> — cadastro, formulário, WhatsApp ou checkout aberto (formato no README).
export const trafegoLeadHandler = async (payload: RoutePayload<unknown>) => {
  const token = process.env.TRAFEGO_LEAD_TOKEN;

  if ((token ?? '').trim() === '') {
    return new Response(
      { ok: false, erro: 'Endpoint desativado: configure TRAFEGO_LEAD_TOKEN nas variáveis do app.' },
      { status: 503 },
    );
  }

  // Só cabeçalho: token em URL acaba em log.
  if (!tokenIngestaoValido(payload, token, { aceitarQuery: false })) {
    return new Response({ ok: false, erro: 'Token inválido. Envie o cabeçalho x-trafego-token.' }, { status: 401 });
  }

  const resultado = parsearLead(lerCorpoJson(payload.body ?? payload.rawBody), new Date());

  if (!resultado.ok) {
    return new Response({ ok: false, erro: resultado.erro }, { status: 400 });
  }

  const { lead } = resultado;

  try {
    const { pessoa } = await obterOuCriarPessoa(lead);

    await recalcularPessoa({
      pessoaId: pessoa.id,
      toquesExtras: [{ tipo: lead.tipo, data: lead.data, utm: lead.utm }],
      campanhas: await listarCampanhas(),
    });

    // Não devolve dados da pessoa: quem tem o token não consegue descobrir quem é cliente.
    return new Response({ ok: true });
  } catch (erro) {
    console.error('trafego-lead:', erro instanceof Error ? erro.message : String(erro));

    return new Response({ ok: false, erro: 'Não foi possível registrar o lead. Tente de novo.' }, { status: 500 });
  }
};

export default defineLogicFunction({
  universalIdentifier: CRM_FUNIS_IDS.logicFunctions.registrarLead,
  name: 'trafego-lead',
  description:
    'Endpoint que recebe leads (cadastro, formulário, WhatsApp) e checkouts abertos, cria ou atualiza a Pessoa com a origem e a etapa do funil.',
  timeoutSeconds: 60,
  handler: trafegoLeadHandler,
  serverRouteTriggerSettings: {
    httpMethods: ['POST'],
    forwardedRequestHeaders: ['x-trafego-token'],
  },
});
