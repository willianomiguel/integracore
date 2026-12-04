import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';
import { defineFrontComponent, PageLayoutType } from 'integra-sdk/define';
import { useRecordId } from 'integra-sdk/front-component';
import { Callout } from 'integra-ui/components/feedback';
import { IconRefresh } from 'integra-ui/icon';
import { Button } from 'integra-ui/primitives/input';
import { Text } from 'integra-ui/primitives/typography';
import { useTheme } from 'integra-ui/theme';

import { OBJECTS } from 'src/modules/shared/constants/objects';
import { IndicadoresPrincipais } from 'src/modules/shared/components/indicadores-principais';
import { Titulo } from 'src/modules/shared/components/titulo';
import { CRM_FUNIS_IDS } from 'src/modules/trafego/constants/crm-funis-ids';
import {
  carregarDadosFunil,
  carregarFunil,
  type DadosFunil,
  type FunilRegistro,
} from 'src/modules/trafego/services/carregar-dados-funil.service';
import { somarEmCentavos } from 'src/modules/trafego/utils/somar-em-centavos.util';
import { contarNoPeriodo } from 'src/modules/trafego/utils/contar-no-periodo.util';
import { dataNoFuso } from 'src/modules/trafego/utils/data-no-fuso.util';
import { formatarMoedaBrl } from 'src/modules/trafego/utils/formatar-moeda-brl.util';
import { formatarNumero } from 'src/modules/trafego/utils/formatar-numero.util';
import { formatarPercentual } from 'src/modules/trafego/utils/formatar-percentual.util';
import { formatarRoas } from 'src/modules/trafego/utils/formatar-roas.util';
import { montarEtapasFunil } from 'src/modules/trafego/utils/montar-etapas-funil.util';
import { periodoDoFunil } from 'src/modules/trafego/utils/periodo-do-funil.util';

const PERIODOS: Array<{ dias: number | null; rotulo: string }> = [
  { dias: null, rotulo: 'Período do funil' },
  { dias: 7, rotulo: '7 dias' },
  { dias: 30, rotulo: '30 dias' },
  { dias: 90, rotulo: '90 dias' },
];

type Estado =
  | { tipo: 'carregando' }
  | { tipo: 'erro'; mensagem: string }
  | { tipo: 'pronto'; funil: FunilRegistro | null; dados: DadosFunil | null; inicio: string; fim: string };

const dataBr = (iso: string) => iso.split('-').reverse().join('/');

const FunilResultado = () => {
  const theme = useTheme();
  const recordId = useRecordId();
  const [dias, setDias] = useState<number | null>(null);
  const [versao, setVersao] = useState(0);
  const [estado, setEstado] = useState<Estado>({ tipo: 'carregando' });

  const recarregar = useCallback(() => setVersao((valor) => valor + 1), []);

  useEffect(() => {
    let cancelado = false;

    if (!recordId) {
      setEstado({ tipo: 'pronto', funil: null, dados: null, inicio: '', fim: '' });

      return undefined;
    }

    setEstado({ tipo: 'carregando' });

    (async () => {
      const funil = await carregarFunil(recordId);
      const { inicio, fim } = periodoDoFunil({
        dataInicio: funil?.dataInicio ?? null,
        dataFim: funil?.dataFim ?? null,
        hoje: dataNoFuso(new Date()),
        dias,
      });
      const dados = funil
        ? await carregarDadosFunil({ campanhaIds: funil.campanhas.map((campanha) => campanha.id), inicio, fim })
        : null;

      return { funil, dados, inicio, fim };
    })()
      .then((resultado) => {
        if (!cancelado) setEstado({ tipo: 'pronto', ...resultado });
      })
      .catch((erro: unknown) => {
        if (!cancelado) {
          setEstado({ tipo: 'erro', mensagem: erro instanceof Error ? erro.message : String(erro) });
        }
      });

    return () => {
      cancelado = true;
    };
  }, [recordId, dias, versao]);

  const resumo = useMemo(() => {
    if (estado.tipo !== 'pronto' || !estado.dados) return null;

    const { dados, inicio, fim } = estado;
    const vendas = dados.vendasAprovadas;
    const receita = somarEmCentavos(vendas.map((venda) => venda.valor));
    const vendasLidas = dados.avisoVendas === null;
    const etapas = montarEtapasFunil({
      gasto: dados.totais.gasto,
      impressoes: dados.totais.impressoes,
      cliques: dados.totais.cliques,
      visitas: dados.visitas,
      leads: contarNoPeriodo(dados.datasLead, inicio, fim),
      checkouts: contarNoPeriodo(dados.datasCheckout, inicio, fim),
      vendas: vendasLidas ? vendas.length : 0,
    }).filter((etapa) => vendasLidas || etapa.unidade !== 'venda');

    return {
      gasto: dados.totais.gasto,
      vendasLidas,
      aviso: dados.avisoVendas,
      receita,
      roas: vendasLidas && dados.totais.gasto > 0 ? receita / dados.totais.gasto : null,
      cac: vendasLidas && vendas.length > 0 && dados.totais.gasto > 0 ? dados.totais.gasto / vendas.length : null,
      leadsPlataforma: dados.totais.leads,
      etapas,
    };
  }, [estado]);

  const estilos = {
    pagina: {
      boxSizing: 'border-box',
      display: 'flex',
      flexDirection: 'column',
      gap: theme.spacing[4],
      padding: theme.spacing[4],
      color: theme.font.color.primary,
      fontFamily: theme.font.family,
      minWidth: 0,
    },
    acoes: { alignItems: 'center', display: 'flex', flexWrap: 'wrap', gap: theme.spacing[2] },
    lista: { display: 'flex', flexDirection: 'column', gap: theme.spacing[3] },
    linha: {
      alignItems: 'baseline',
      columnGap: theme.spacing[3],
      display: 'flex',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      rowGap: theme.spacing[1],
    },
    numeros: {
      color: theme.font.color.secondary,
      fontSize: theme.font.size.sm,
      fontVariantNumeric: 'tabular-nums',
      textAlign: 'right',
    },
    trilho: {
      background: theme.background.tertiary,
      borderRadius: theme.border.radius.sm,
      flexBasis: '100%',
      height: '8px',
      overflow: 'hidden',
    },
  } satisfies Record<string, CSSProperties>;

  const cabecalho = (
    <Titulo
      nivel="secao"
      titulo="Resultado"
      descricao={
        estado.tipo === 'pronto' && estado.funil
          ? `${dataBr(estado.inicio)} a ${dataBr(estado.fim)} · ${estado.funil.campanhas.length} ${estado.funil.campanhas.length === 1 ? 'campanha' : 'campanhas'}`
          : undefined
      }
      acoes={
        <div style={estilos.acoes} role="group" aria-label="Período">
          {PERIODOS.map((periodo) => (
            <Button
              key={periodo.rotulo}
              size="sm"
              variant={periodo.dias === dias ? 'solid' : 'outline'}
              onClick={() => setDias(periodo.dias)}
              aria-pressed={periodo.dias === dias}
            >
              {periodo.rotulo}
            </Button>
          ))}
          <Button
            size="sm"
            variant="ghost"
            startIcon={<IconRefresh size={16} aria-hidden />}
            onClick={recarregar}
            loading={estado.tipo === 'carregando'}
          >
            Atualizar
          </Button>
        </div>
      }
    />
  );

  if (estado.tipo !== 'pronto') {
    return (
      <section style={estilos.pagina} aria-label="Resultado do funil" aria-busy={estado.tipo === 'carregando'}>
        {cabecalho}
        {estado.tipo === 'erro' ? (
          <Callout
            status="error"
            title="Não foi possível carregar o resultado do funil"
            description={estado.mensagem}
            action={
              <Button size="sm" variant="outline" onClick={recarregar}>
                Tentar de novo
              </Button>
            }
          />
        ) : (
          <Text size="sm" color="tertiary">
            Carregando o resultado do funil…
          </Text>
        )}
      </section>
    );
  }

  if (!estado.funil) {
    return (
      <div style={estilos.pagina}>
        <Callout status="warning" title="Funil não encontrado" description="Abra o funil pela lista de Funis." />
      </div>
    );
  }

  const semCampanhas = estado.funil.campanhas.length === 0;

  return (
    <section style={estilos.pagina} aria-label="Resultado do funil">
      {cabecalho}

      {semCampanhas ? (
        <Callout
          status="info"
          title="Nenhuma campanha neste funil"
          description="Abra cada campanha de tráfego que leva para este funil e escolha o funil no campo Funil."
        />
      ) : null}

      {resumo?.aviso && !semCampanhas ? (
        <Callout status="warning" title="Vendas indisponíveis" description={resumo.aviso} />
      ) : null}

      {resumo && !semCampanhas ? (
        <>
          <IndicadoresPrincipais
            rotulo="Indicadores do funil"
            itens={[
              { titulo: 'Gasto', valor: formatarMoedaBrl(resumo.gasto) },
              { titulo: 'Receita', valor: resumo.vendasLidas ? formatarMoedaBrl(resumo.receita) : '—', detalhe: 'vendas aprovadas das campanhas' },
              { titulo: 'Vendas por R$ 1 gasto', valor: resumo.vendasLidas ? formatarRoas(resumo.roas) : '—', detalhe: 'vendas das campanhas ÷ gasto' },
              { titulo: 'Custo por venda', valor: resumo.vendasLidas ? formatarMoedaBrl(resumo.cac) : '—', detalhe: 'gasto ÷ vendas aprovadas' },
            ]}
          />

          <div style={estilos.lista} role="list" aria-label="Etapas do funil">
            {resumo.etapas.map((etapa) => (
              <div key={etapa.nome} style={estilos.linha} role="listitem">
                <Text size="sm" weight="medium">
                  {etapa.nome}
                </Text>
                <span style={estilos.numeros}>
                  <strong style={{ color: theme.font.color.primary }}>{formatarNumero(etapa.quantidade)}</strong>
                  {etapa.conversao !== null ? ` · ${formatarPercentual(etapa.conversao)} da etapa anterior` : ''}
                  {etapa.custoPorUnidade !== null ? ` · gasto de ${formatarMoedaBrl(etapa.custoPorUnidade)} por ${etapa.unidade}` : ''}
                </span>
                <div style={estilos.trilho} aria-hidden>
                  <div
                    style={{
                      background: theme.color.turquoise,
                      height: '100%',
                      width: `${etapa.quantidade === 0 ? 0 : Math.min(100, Math.max(2, etapa.conversao ?? 100))}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          <Text size="sm" color="tertiary">
            Leads e checkouts contam as pessoas cuja campanha de origem é deste funil. As plataformas informaram{' '}
            {formatarNumero(resumo.leadsPlataforma)} {resumo.leadsPlataforma === 1 ? 'lead' : 'leads'} no período. A barra mostra a conversão da etapa anterior.
          </Text>
        </>
      ) : null}
    </section>
  );
};

export default defineFrontComponent({
  universalIdentifier: CRM_FUNIS_IDS.frontComponents.funilResultado,
  name: 'funil-resultado',
  description: 'Resultado do funil: gasto, receita, ROAS e conversão etapa por etapa das campanhas do funil.',
  component: FunilResultado,
  widgetAvailability: {
    pageLayoutType: PageLayoutType.RECORD_PAGE,
    objectUniversalIdentifiers: [OBJECTS.funil.universalIdentifier],
  },
});
