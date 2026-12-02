import { randomBytes } from 'crypto';
import { defineLogicFunction, type RoutePayload } from 'integra-sdk/define';
import { Response } from 'integra-sdk/logic-function';

import { CONFIGURACAO_IDS, ROTA_CONFIGURACAO_SALVAR } from 'src/modules/trafego/constants/configuracao-ids';
import { metaAdsSyncHandler } from 'src/modules/trafego/logic-functions/trafego-meta-ads-sync.logic-function';
import { executarGraphql } from 'src/modules/trafego/services/executar-graphql.service';
import { gravarVariavelApp } from 'src/modules/trafego/services/gravar-variavel-app.service';
import { lerCorpoJson } from 'src/modules/trafego/utils/ler-corpo-json.util';
import { validarCampoConfiguracao } from 'src/modules/trafego/utils/validar-campo-configuracao.util';

const resposta = (status: number, corpo: object) => new Response(corpo, { status });

const INTERVALO_BUSCA_META_MS = 2 * 60 * 1000;

// Evita várias buscas seguidas no Meta (gasta o limite de chamadas do token): olha a última linha gravada.
const buscouMetaAgoraPouco = async (): Promise<boolean> => {
  const dados = await executarGraphql<{ metricasTrafego?: { edges?: Array<{ node: { updatedAt?: string } }> } }>(
    `query { metricasTrafego(filter: { origem: { eq: META_ADS } }, orderBy: [{ updatedAt: DescNullsLast }], first: 1) { edges { node { updatedAt } } } }`,
  );
  const ultima = dados.metricasTrafego?.edges?.[0]?.node?.updatedAt;

  return Boolean(ultima) && Date.now() - new Date(ultima as string).getTime() < INTERVALO_BUSCA_META_MS;
};

// POST /s/trafego/configuracao/salvar — ações da tela "Configurar tráfego" (só com login):
// { acao: "salvar", campo, valor } grava um token/conta; { acao: "gerarChaveLeads" } cria a chave de leads
// e devolve uma única vez; { acao: "buscarMeta" } roda a sincronização do Meta agora.
export const configuracaoSalvarHandler = async (payload: RoutePayload<unknown>) => {
  if (!payload.userWorkspaceId) {
    return resposta(401, { ok: false, erro: 'Entre no sistema para configurar.' });
  }

  const corpo = lerCorpoJson(payload.body ?? payload.rawBody) as Record<string, unknown> | null;
  const acao = corpo?.acao;

  try {
    if (acao === 'salvar') {
      const validado = validarCampoConfiguracao(corpo?.campo, corpo?.valor);

      if (!validado.ok) {
        return resposta(400, { ok: false, erro: validado.erro });
      }

      await gravarVariavelApp(validado.campo, validado.valor);

      return resposta(200, { ok: true });
    }

    if (acao === 'gerarChaveLeads') {
      const chave = randomBytes(24).toString('hex');

      await gravarVariavelApp('TRAFEGO_LEAD_TOKEN', chave);

      // Única vez em que a chave sai do servidor: a tela mostra para copiar no IntegraTube.
      return resposta(200, { ok: true, chave });
    }

    if (acao === 'buscarMeta') {
      if (await buscouMetaAgoraPouco()) {
        return resposta(429, { ok: false, erro: 'Os dados do Meta foram buscados há menos de 2 minutos. Espere um pouco e tente de novo.' });
      }

      const resultado = await metaAdsSyncHandler();

      if (!('linhas' in resultado)) {
        return resposta(200, { ok: false, erro: 'Salve o número da conta e o token do Meta antes.' });
      }

      return resposta(200, { ok: true, linhas: resultado.linhas, avisos: resultado.erros });
    }

    return resposta(400, { ok: false, erro: 'Ação desconhecida.' });
  } catch (erro) {
    const mensagem = erro instanceof Error ? erro.message : String(erro);

    // Erro do Meta (token vencido, conta errada) é útil para quem está configurando; o resto fica genérico.
    return resposta(500, {
      ok: false,
      erro: mensagem.startsWith('Meta Ads respondeu') ? mensagem : 'Não foi possível salvar. Tente de novo.',
    });
  }
};

export default defineLogicFunction({
  universalIdentifier: CONFIGURACAO_IDS.salvarLogicFunction,
  name: 'trafego-configuracao-salvar',
  description: 'Grava os tokens do tráfego (Hubla, Meta Ads), cria a chave de leads e testa a busca do Meta Ads.',
  timeoutSeconds: 300,
  handler: configuracaoSalvarHandler,
  httpRouteTriggerSettings: {
    path: ROTA_CONFIGURACAO_SALVAR,
    httpMethod: 'POST',
    isAuthRequired: true,
  },
});
