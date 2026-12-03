import { useCallback, useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { RestApiClient } from 'integra-client-sdk/rest';
import { defineFrontComponent } from 'integra-sdk/define';
import { AppPath, navigate } from 'integra-sdk/front-component';
import { Callout } from 'integra-ui/components/feedback';
import { IconChevronDown, IconChevronUp, IconRefresh } from 'integra-ui/icon';
import { Button } from 'integra-ui/primitives/input';
import { Heading, Text } from 'integra-ui/primitives/typography';
import { useTheme } from 'integra-ui/theme';

import { CabecalhoPainel } from 'src/modules/shared/components/cabecalho-painel';
import {
  CONFIGURACAO_IDS,
  ROTA_CONFIGURACAO_SALVAR,
  ROTA_CONFIGURACAO_STATUS,
} from 'src/modules/trafego/constants/configuracao-ids';
import {
  BlocoCopiar,
  CampoSalvar,
  Destaque,
  EtiquetaEstado,
  Instrucoes,
  Retorno,
  type RetornoAcao,
} from 'src/modules/trafego/front-components/components/pecas-configuracao';
import { type PassoConfiguracao, type StatusConfiguracao } from 'src/modules/trafego/types/status-configuracao';
import { montarPassosConfiguracao } from 'src/modules/trafego/utils/montar-passos-configuracao.util';

const PARAMETROS_META =
  'utm_source=meta&utm_medium=paid_social&utm_campaign={{campaign.name}}__{{campaign.id}}&utm_content={{ad.name}}__{{ad.id}}&utm_term={{adset.name}}__{{adset.id}}';
const SUFIXO_GOOGLE =
  'utm_source=google&utm_medium=cpc&utm_campaign=google__{campaignid}&utm_content=anuncio__{creative}&utm_term={keyword}';
const SUFIXO_WHATSAPP = 'utm_source=whatsapp&utm_medium=bot&utm_campaign=atendimento';

type RespostaSalvar = { ok: boolean; erro?: string; chave?: string; linhas?: number };

const horaAgora = () =>
  new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' }).format(new Date());

const pedir = async (corpo: Record<string, unknown>): Promise<RespostaSalvar> => {
  try {
    const resposta = await new RestApiClient().post<RespostaSalvar>(`/s${ROTA_CONFIGURACAO_SALVAR}`, corpo);

    return resposta ?? { ok: false, erro: 'O servidor não respondeu.' };
  } catch (erro) {
    // Respostas 4xx/5xx chegam como erro, com a mensagem do servidor no corpo (ex.: "token curto demais").
    const corpo = (erro as { body?: { erro?: unknown } } | null)?.body;

    return {
      ok: false,
      erro:
        typeof corpo?.erro === 'string'
          ? corpo.erro
          : 'Não foi possível falar com o servidor. Verifique a internet e tente de novo.',
    };
  }
};

const ConfigurarTrafego = () => {
  const theme = useTheme();
  const [status, setStatus] = useState<StatusConfiguracao | null>(null);
  const [erroCarga, setErroCarga] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [conferidoAs, setConferidoAs] = useState<string | null>(null);
  const [abertos, setAbertos] = useState<Record<string, boolean> | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [retornos, setRetornos] = useState<Record<string, RetornoAcao | null>>({});
  const [chaveNova, setChaveNova] = useState<string | null>(null);
  const [confirmarChaveNova, setConfirmarChaveNova] = useState(false);

  const carregar = useCallback(async () => {
    setCarregando(true);
    try {
      const resposta = await new RestApiClient().get<{ ok: boolean; status?: StatusConfiguracao }>(
        `/s${ROTA_CONFIGURACAO_STATUS}`,
      );

      if (!resposta?.ok || !resposta.status) throw new Error('resposta vazia');
      setStatus(resposta.status);
      setErroCarga(null);
      setConferidoAs(horaAgora());
      // Abre os passos que faltam só na primeira carga: depois, cada cartão fica como a pessoa deixou.
      setAbertos(
        (atual) =>
          atual ??
          Object.fromEntries(
            montarPassosConfiguracao(resposta.status as StatusConfiguracao).map((passo) => [passo.id, passo.estado !== 'PRONTO']),
          ),
      );
    } catch (erro) {
      setErroCarga(erro instanceof Error ? erro.message : String(erro));
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const salvarCampo = (campo: string, nome: string) => async (valor: string): Promise<RetornoAcao> => {
    const resposta = await pedir({ acao: 'salvar', campo, valor });

    if (!resposta.ok) return { tipo: 'erro', texto: resposta.erro ?? 'Não foi possível salvar.' };
    await carregar();

    return { tipo: 'ok', texto: `${nome} salvo.` };
  };

  const acaoDoPasso = async (passo: string, acao: string, sucesso: (resposta: RespostaSalvar) => string) => {
    setOcupado(acao);
    setRetornos((atual) => ({ ...atual, [passo]: null }));
    const resposta = await pedir({ acao });

    if (resposta.ok && resposta.chave) setChaveNova(resposta.chave);
    setRetornos((atual) => ({
      ...atual,
      [passo]: resposta.ok
        ? { tipo: 'ok', texto: sucesso(resposta) }
        : { tipo: 'erro', texto: resposta.erro ?? 'Não deu certo. Tente de novo.' },
    }));
    setOcupado(null);
    await carregar();
  };

  const passos = status ? montarPassosConfiguracao(status) : [];
  const prontos = passos.filter((passo) => passo.estado === 'PRONTO').length;
  const verificaveis = passos.filter((passo) => passo.estado !== 'CONFERIR').length;
  const tudoPronto = status !== null && prontos === verificaveis;

  const estilos = {
    pagina: {
      boxSizing: 'border-box',
      color: theme.font.color.primary,
      display: 'flex',
      flexDirection: 'column',
      fontFamily: theme.font.family,
      gap: theme.spacing[4],
      height: '100%',
      overflowY: 'auto',
      padding: theme.spacing[4],
    },
    lista: {
      display: 'flex',
      flexDirection: 'column',
      gap: theme.spacing[3],
      listStyle: 'none',
      margin: 0,
      maxWidth: '860px',
      padding: 0,
      width: '100%',
    },
    cartao: {
      background: theme.background.primary,
      border: `1px solid ${theme.border.color.medium}`,
      borderRadius: theme.border.radius.md,
      display: 'flex',
      flexDirection: 'column',
      gap: theme.spacing[3],
      padding: theme.spacing[4],
    },
    topoCartao: { alignItems: 'flex-start', display: 'flex', flexWrap: 'wrap', gap: theme.spacing[3] },
    numero: {
      alignItems: 'center',
      background: theme.background.tertiary,
      borderRadius: '999px',
      color: theme.font.color.secondary,
      display: 'flex',
      flexShrink: 0,
      fontSize: theme.font.size.sm,
      fontWeight: theme.font.weight.semiBold,
      height: '28px',
      justifyContent: 'center',
      width: '28px',
    },
    titulos: { display: 'flex', flex: '1 1 240px', flexDirection: 'column', gap: theme.spacing[1], minWidth: 0 },
    linhaTitulo: { alignItems: 'center', display: 'flex', flexWrap: 'wrap', gap: theme.spacing[2] },
    corpo: { display: 'flex', flexDirection: 'column', gap: theme.spacing[3] },
    acoes: { alignItems: 'center', display: 'flex', flexWrap: 'wrap', gap: theme.spacing[2], marginTop: theme.spacing[2] },
  } satisfies Record<string, CSSProperties>;

  const conteudo = (passo: PassoConfiguracao, dados: StatusConfiguracao): ReactNode => {
    switch (passo.id) {
      case 'hubla':
        return (
          <Instrucoes
            itens={[
              <>
                Na Hubla, abra <Destaque>Integrações → Webhooks</Destaque> e crie um webhook novo.
              </>,
              <>
                No campo do endereço (URL), cole este:
                <BlocoCopiar texto={dados.urls.webhookHubla} rotulo="Copiar o endereço do webhook da Hubla" />
              </>,
              <>
                Marque os avisos de <Destaque>Fatura</Destaque> (criada, paga, falhou, expirada, reembolsada e status
                atualizado) e <Destaque>Solicitação de reembolso aceita</Destaque>. Salve o webhook.
              </>,
              <>
                Abra a aba <Destaque>Autenticação</Destaque> desse webhook, copie o{' '}
                <Destaque>Token de Autenticação</Destaque> e cole aqui:
                <CampoSalvar
                  rotulo="Token de Autenticação da Hubla"
                  segredo
                  jaSalvo={dados.hubla.tokenSalvo}
                  aoSalvar={salvarCampo('HUBLA_WEBHOOK_TOKEN', 'Token da Hubla')}
                />
              </>,
              <>
                Na Hubla, clique em <Destaque>Testar</Destaque> no webhook. Depois clique em{' '}
                <Destaque>Verificar de novo</Destaque>, no topo desta página: a etiqueta deste passo muda para
                &ldquo;Funcionando&rdquo;. O teste não vira venda.
              </>,
            ]}
          />
        );
      case 'meta':
        return (
          <Instrucoes
            itens={[
              <>
                No <Destaque>Gerenciador de Anúncios</Destaque> do Meta, o número da conta aparece no menu de contas,
                abaixo do nome. Copie só os números e cole aqui:
                <CampoSalvar
                  rotulo="Número da conta de anúncios"
                  dica={dados.meta.conta ? `Número salvo: ${dados.meta.conta.replace(/^act_/, '')}` : undefined}
                  jaSalvo={dados.meta.contaSalva}
                  aoSalvar={salvarCampo('META_ADS_ACCOUNT_ID', 'Número da conta')}
                />
              </>,
              <>
                Crie um app no Meta (se a empresa já tiver um, pule este item). Entre em{' '}
                <Destaque>developers.facebook.com</Destaque> com o Facebook que administra a conta de anúncios e clique
                em <Destaque>Meus apps → Criar app</Destaque>. Dê um nome (ex.: IntegraCore Gestão). No caso de uso,
                escolha <Destaque>Medir dados de desempenho de anúncios com a API de Marketing</Destaque> (se não
                aparecer, <Destaque>Criar e gerenciar anúncios com a API de Marketing</Destaque>). No portfólio
                empresarial, escolha o da empresa. O app pode ficar em modo de desenvolvimento: para ler só a sua
                própria conta, não precisa de revisão.
              </>,
              <>
                Em <Destaque>business.facebook.com</Destaque>, abra{' '}
                <Destaque>Configurações do negócio → Usuários → Usuários do sistema</Destaque> e crie um usuário do
                sistema. Depois, em <Destaque>Contas → Contas de anúncios</Destaque>, abra a conta, clique em{' '}
                <Destaque>Adicionar pessoas</Destaque> e dê acesso a esse usuário.
              </>,
              <>
                Ainda em Configurações do negócio, abra <Destaque>Contas → Apps</Destaque>, escolha o app, clique em{' '}
                <Destaque>Atribuir pessoas</Destaque>, selecione o usuário do sistema e marque{' '}
                <Destaque>Controle total</Destaque>. Sem isso, o app não aparece na hora de gerar o token.
              </>,
              <>
                Em <Destaque>Usuários do sistema</Destaque>, abra o usuário e clique em{' '}
                <Destaque>Gerar novo token</Destaque>. Escolha o app, deixe a validade como{' '}
                <Destaque>Nunca</Destaque>, marque a permissão <Destaque>ads_read</Destaque> e gere. Copie o token e
                cole aqui:
                <CampoSalvar
                  rotulo="Token de acesso do Meta"
                  segredo
                  jaSalvo={dados.meta.tokenSalvo}
                  aoSalvar={salvarCampo('META_ADS_ACCESS_TOKEN', 'Token do Meta')}
                />
              </>,
              <>
                Teste a conexão. Depois disso, a busca roda sozinha todo dia de manhã.
                <div style={estilos.acoes}>
                  <Button
                    size="sm"
                    variant="outline"
                    loading={ocupado === 'buscarMeta'}
                    disabled={!dados.meta.tokenSalvo || !dados.meta.contaSalva || ocupado !== null}
                    onClick={() =>
                      void acaoDoPasso('meta', 'buscarMeta', (r) =>
                        r.linhas
                          ? `Conectado: chegaram ${r.linhas} linhas de dados do Meta.`
                          : 'Conectado, mas o Meta não tem gasto nos últimos dias. A busca segue sozinha toda manhã.',
                      )
                    }
                  >
                    Buscar dados agora
                  </Button>
                  {!dados.meta.tokenSalvo || !dados.meta.contaSalva ? (
                    <Text size="sm" color="tertiary">
                      Salve o número da conta e o token acima para liberar o teste.
                    </Text>
                  ) : null}
                </div>
              </>,
              <>
                Se o teste der erro com o código <Destaque>#274</Destaque>: no painel do app em
                developers.facebook.com, abra <Destaque>Configurações do app → Avançado → Contas de anúncios</Destaque>,
                adicione o número da conta e teste de novo.
              </>,
            ]}
          />
        );
      case 'leads':
        return (
          <Instrucoes
            itens={[
              <>
                Este passo termina no servidor do IntegraTube. Você cria a chave aqui e manda a mensagem pronta para quem
                cuida do servidor.
                {chaveNova ? null : (
                  <div style={estilos.acoes}>
                    {dados.leads.tokenSalvo && !confirmarChaveNova ? (
                      <Button size="sm" variant="outline" disabled={ocupado !== null} onClick={() => setConfirmarChaveNova(true)}>
                        Criar chave nova
                      </Button>
                    ) : null}
                    {dados.leads.tokenSalvo && confirmarChaveNova ? (
                      <>
                        <Text size="sm" color="secondary">
                          A chave atual para de funcionar na hora, até a nova ser colada no IntegraTube. Criar mesmo
                          assim?
                        </Text>
                        <Button
                          size="sm"
                          variant="solid"
                          loading={ocupado === 'gerarChaveLeads'}
                          onClick={() => {
                            setConfirmarChaveNova(false);
                            void acaoDoPasso('leads', 'gerarChaveLeads', () => 'Chave criada.');
                          }}
                        >
                          Criar mesmo assim
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setConfirmarChaveNova(false)}>
                          Cancelar
                        </Button>
                      </>
                    ) : null}
                    {!dados.leads.tokenSalvo ? (
                      <Button
                        size="sm"
                        variant="solid"
                        loading={ocupado === 'gerarChaveLeads'}
                        disabled={ocupado !== null}
                        onClick={() => void acaoDoPasso('leads', 'gerarChaveLeads', () => 'Chave criada.')}
                      >
                        Criar chave
                      </Button>
                    ) : null}
                  </div>
                )}
              </>,
              chaveNova ? (
                <>
                  <div style={{ marginBottom: theme.spacing[1] }}>
                    <Callout
                      status="warning"
                      title="Copie agora: esta chave não aparece de novo"
                      description="Copie a mensagem abaixo e mande para quem cuida do servidor do IntegraTube. Se perder, crie outra chave."
                    />
                  </div>
                  <BlocoCopiar
                    texto={`Por favor, no arquivo .env do backend do IntegraTube, adicione estas duas linhas e reinicie o backend:\n\nGESTAO_LEADS_URL="${dados.urls.leads}"\nGESTAO_LEADS_TOKEN="${chaveNova}"`}
                    rotulo="Copiar a mensagem para quem cuida do servidor"
                  />
                  <div style={estilos.acoes}>
                    <Button size="sm" variant="outline" onClick={() => setChaveNova(null)}>
                      Já copiei e mandei
                    </Button>
                  </div>
                </>
              ) : (
                <>Depois de criar a chave, aparece aqui a mensagem pronta para copiar.</>
              ),
              <>
                Quando o servidor estiver atualizado, faça um cadastro de teste no site do IntegraTube e clique em{' '}
                <Destaque>Verificar de novo</Destaque>.
              </>,
            ]}
          />
        );
      case 'anuncios':
        return (
          <Instrucoes
            itens={[
              <>
                No Gerenciador de Anúncios, selecione os anúncios ativos (pode marcar vários), clique em{' '}
                <Destaque>Editar</Destaque> e, em <Destaque>Destino → Parâmetros de URL</Destaque>, cole:
                <BlocoCopiar texto={PARAMETROS_META} rotulo="Copiar os parâmetros de URL do Meta" />
              </>,
              <>
                Faça o mesmo em todo anúncio novo. O Meta troca o que está entre chaves pelo nome e pelo número de cada
                campanha e anúncio, e é assim que a venda é ligada ao anúncio certo.
              </>,
              <>
                Só se usar Google Ads: em <Destaque>Configurações da conta → Rastreamento → Sufixo do URL final</Destaque>,
                cole:
                <BlocoCopiar texto={SUFIXO_GOOGLE} rotulo="Copiar o sufixo de URL do Google Ads" />
              </>,
            ]}
          />
        );
      case 'whatsapp':
        return (
          <Instrucoes
            itens={[
              <>
                Todo link do site que o atendimento ou o agente de WhatsApp manda precisa ter uma marcação no fim. Se o
                link <Destaque>não tem</Destaque> o sinal <Destaque>?</Destaque>, cole isto no fim:
                <BlocoCopiar texto={`?${SUFIXO_WHATSAPP}`} rotulo="Copiar a marcação para link sem ponto de interrogação" />
              </>,
              <>
                Se o link <Destaque>já tem</Destaque> o sinal <Destaque>?</Destaque>, cole isto no fim:
                <BlocoCopiar texto={`&${SUFIXO_WHATSAPP}`} rotulo="Copiar a marcação para link que já tem ponto de interrogação" />
              </>,
              <>
                Link de pagamento direto da Stripe (buy.stripe.com) não guarda essa marcação. Prefira mandar o link da
                página de planos do site.
              </>,
            ]}
          />
        );
      case 'funil':
        return (
          <Instrucoes
            itens={[
              <>
                Crie um funil com o nome da oferta (ex.: Black Friday Plano Pro) e as datas.
                <div style={estilos.acoes}>
                  <Button size="sm" variant="outline" onClick={() => navigate(AppPath.RecordIndexPage, { objectNamePlural: 'funis' })}>
                    Abrir Funis
                  </Button>
                </div>
              </>,
              <>
                Abra cada campanha que leva para essa oferta e escolha o funil no campo <Destaque>Funil</Destaque>.
                <div style={estilos.acoes}>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => navigate(AppPath.RecordIndexPage, { objectNamePlural: 'campanhas' })}
                  >
                    Abrir Campanhas
                  </Button>
                </div>
              </>,
              <>A página do funil mostra quantas pessoas passaram por cada etapa e quanto custou cada uma.</>,
            ]}
          />
        );
    }
  };

  return (
    <main style={estilos.pagina} aria-busy={carregando}>
      <CabecalhoPainel
        titulo="Configurar tráfego"
        descricao={
          status
            ? `${prontos} de ${verificaveis} passos funcionando. Siga de cima para baixo.${conferidoAs ? ` Conferido às ${conferidoAs}.` : ''}`
            : 'Siga de cima para baixo; cada passo diz o que falta.'
        }
        acoes={
          <Button
            size="sm"
            variant="outline"
            startIcon={<IconRefresh size={16} aria-hidden />}
            loading={carregando}
            onClick={() => void carregar()}
          >
            Verificar de novo
          </Button>
        }
      />

      {erroCarga ? (
        <Callout
          status="error"
          title="Não foi possível conferir agora. Verifique a internet e tente de novo."
          description={`Detalhe: ${erroCarga}`}
          action={
            <Button size="sm" variant="outline" onClick={() => void carregar()}>
              Tentar de novo
            </Button>
          }
        />
      ) : null}

      {tudoPronto ? (
        <Callout
          status="success"
          title="Tudo configurado"
          description="As vendas, os anúncios e os cadastros já estão chegando. Confira só os passos marcados como Conferir você mesmo."
        />
      ) : null}

      {!status && carregando ? (
        <Text size="sm" color="tertiary">
          Conferindo as conexões…
        </Text>
      ) : null}

      {status ? (
        <ol style={estilos.lista} aria-label="Passos da configuração">
          {passos.map((passo, indice) => {
            const aberto = abertos?.[passo.id] ?? passo.estado !== 'PRONTO';
            const idCorpo = `passo-${passo.id}`;

            return (
              <li key={passo.id} style={estilos.cartao}>
                <div style={estilos.topoCartao}>
                  <span style={estilos.numero} aria-hidden>
                    {indice + 1}
                  </span>
                  <div style={estilos.titulos}>
                    <div style={estilos.linhaTitulo}>
                      <Heading level={2} size="md">
                        {passo.titulo}
                      </Heading>
                      <EtiquetaEstado estado={passo.estado} />
                    </div>
                    <Text size="sm" color="secondary">
                      {passo.situacao}
                    </Text>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-expanded={aberto}
                    aria-controls={idCorpo}
                    aria-label={`${aberto ? 'Esconder' : 'Ver'} o passo a passo: ${passo.titulo}`}
                    endIcon={aberto ? <IconChevronUp size={16} aria-hidden /> : <IconChevronDown size={16} aria-hidden />}
                    onClick={() => setAbertos((atual) => ({ ...(atual ?? {}), [passo.id]: !aberto }))}
                  >
                    {aberto ? 'Esconder' : 'Ver passo a passo'}
                  </Button>
                </div>
                <Retorno retorno={retornos[passo.id] ?? null} />
                {aberto ? (
                  <div id={idCorpo} style={estilos.corpo}>
                    {conteudo(passo, status)}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ol>
      ) : null}
    </main>
  );
};

export default defineFrontComponent({
  universalIdentifier: CONFIGURACAO_IDS.frontComponent,
  name: 'configurar-trafego',
  description: 'Passo a passo para ligar a Hubla, o Meta Ads, os cadastros do IntegraTube, as UTMs e os funis.',
  component: ConfigurarTrafego,
});
