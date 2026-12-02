import { type PassoConfiguracao, type StatusConfiguracao } from 'src/modules/trafego/types/status-configuracao';

const dataHora = (iso: string): string => {
  const data = new Date(iso);

  if (Number.isNaN(data.getTime())) return iso;

  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(data);
};

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

// Os passos da configuração, em ordem, com o estado de cada um a partir dos dados reais.
export const montarPassosConfiguracao = (status: StatusConfiguracao): PassoConfiguracao[] => {
  const { hubla, meta, leads, origem, funis } = status;
  const percentual = origem.vendas30d > 0 ? Math.round((origem.comOrigem30d / origem.vendas30d) * 100) : 0;

  return [
    {
      id: 'hubla',
      titulo: 'Receber as vendas da Hubla',
      ...(!hubla.tokenSalvo
        ? { estado: 'FALTA' as const, situacao: 'O token da Hubla ainda não foi salvo.' }
        : hubla.ultimoEvento === null
          ? { estado: 'ESPERANDO' as const, situacao: 'Token salvo. Falta chegar o primeiro aviso da Hubla.' }
          : { estado: 'PRONTO' as const, situacao: `Funcionando. Último aviso da Hubla em ${dataHora(hubla.ultimoEvento)}.` }),
    },
    {
      id: 'meta',
      titulo: 'Puxar o gasto do Meta Ads',
      ...(!meta.tokenSalvo || !meta.contaSalva
        ? {
            estado: 'FALTA' as const,
            situacao: !meta.contaSalva && !meta.tokenSalvo
              ? 'Faltam o número da conta de anúncios e o token.'
              : !meta.contaSalva
                ? 'Falta o número da conta de anúncios.'
                : 'Falta o token de acesso.',
          }
        : meta.ultimaMetrica === null
          ? { estado: 'ESPERANDO' as const, situacao: 'Conta e token salvos. Clique em "Buscar dados agora". Se o Meta ainda não tiver gasto, a busca segue sozinha toda manhã.' }
          : { estado: 'PRONTO' as const, situacao: `Funcionando. Dados do Meta até ${meta.ultimaMetrica.split('-').reverse().join('/')}.` }),
    },
    {
      id: 'leads',
      titulo: 'Receber os cadastros do IntegraTube',
      ...(!leads.tokenSalvo
        ? { estado: 'FALTA' as const, situacao: 'A chave ainda não foi criada. Este passo precisa de quem cuida do servidor do IntegraTube.' }
        : leads.ultimoLead === null
          ? { estado: 'ESPERANDO' as const, situacao: 'Chave criada. Falta chegar o primeiro cadastro.' }
          : { estado: 'PRONTO' as const, situacao: `Funcionando. Último cadastro em ${dataHora(leads.ultimoLead)}.` }),
    },
    {
      id: 'anuncios',
      titulo: 'Marcar os links dos anúncios',
      ...(origem.vendas30d === 0
        ? { estado: 'CONFERIR' as const, situacao: 'Ainda não há vendas nos últimos 30 dias para conferir. Marque os anúncios mesmo assim.' }
        : percentual >= 50
          ? {
              estado: 'PRONTO' as const,
              situacao: `${percentual}% das vendas dos últimos 30 dias chegaram com a origem (${origem.comOrigem30d} de ${origem.vendas30d}).`,
            }
          : {
              estado: 'FALTA' as const,
              situacao: `Só ${percentual}% das vendas dos últimos 30 dias chegaram com a origem (${origem.comOrigem30d} de ${origem.vendas30d}). Depois de marcar os anúncios, o número sobe com as vendas novas.`,
            }),
    },
    {
      id: 'whatsapp',
      titulo: 'Marcar os links do WhatsApp',
      estado: 'CONFERIR',
      situacao: 'A gestão não tem como conferir sozinha. Siga o passo uma vez.',
    },
    {
      id: 'funil',
      titulo: 'Criar o primeiro funil',
      ...(funis.funis === 0
        ? { estado: 'FALTA' as const, situacao: 'Nenhum funil criado ainda.' }
        : funis.campanhasComFunil === 0
          ? {
              estado: 'FALTA' as const,
              situacao: `${plural(funis.funis, 'funil criado', 'funis criados')}. Falta ligar pelo menos uma campanha.`,
            }
          : {
              estado: 'PRONTO' as const,
              situacao: `${plural(funis.funis, 'funil', 'funis')} com ${plural(funis.campanhasComFunil, 'campanha ligada', 'campanhas ligadas')}.`,
            }),
    },
  ];
};
