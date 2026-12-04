import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';
import { defineFrontComponent } from 'integra-sdk/define';
import { Callout } from 'integra-ui/components/feedback';
import { IconRefresh } from 'integra-ui/icon';
import { Button } from 'integra-ui/primitives/input';
import { Heading, Text } from 'integra-ui/primitives/typography';
import { useTheme } from 'integra-ui/theme';

import { ROTULO_PLATAFORMA } from 'src/modules/trafego/constants/trafego-constantes';
import { PAINEL_TRAFEGO_FRONT_COMPONENT_ID } from 'src/modules/trafego/constants/trafego-universal-identifiers';
import { carregarDadosPainel } from 'src/modules/trafego/services/carregar-dados-painel.service';
import { type DadosPainel } from 'src/modules/trafego/types/dados-painel';
import { agregarPorDia } from 'src/modules/trafego/utils/agregar-por-dia.util';
import { agregarPorPlataforma } from 'src/modules/trafego/utils/agregar-por-plataforma.util';
import { agruparRecebedores } from 'src/modules/trafego/utils/agrupar-recebedores.util';
import { origemPorAssinatura } from 'src/modules/trafego/utils/atribuir-renovacoes.util';
import { calcularIndicadores } from 'src/modules/trafego/utils/calcular-indicadores.util';
import { calcularResumoExecutivo } from 'src/modules/trafego/utils/calcular-resumo-executivo.util';
import { dataNoFuso } from 'src/modules/trafego/utils/data-no-fuso.util';
import { formatarMoedaBrl } from 'src/modules/trafego/utils/formatar-moeda-brl.util';
import { formatarNumero } from 'src/modules/trafego/utils/formatar-numero.util';
import { formatarPercentual } from 'src/modules/trafego/utils/formatar-percentual.util';
import { formatarRoas } from 'src/modules/trafego/utils/formatar-roas.util';
import { montarResultadoTrafego } from 'src/modules/trafego/utils/montar-resultado-trafego.util';
import { type CriterioOrdem } from 'src/modules/trafego/utils/resultado-por-campanha-e-criativo.util';
import { vendasNoPeriodo } from 'src/modules/trafego/utils/regras-faturamento.util';
import { somarDias } from 'src/modules/trafego/utils/somar-dias.util';
import { somarMetricas } from 'src/modules/trafego/utils/somar-metricas.util';
import { OrigemFaturamento } from 'src/modules/trafego/front-components/components/origem-faturamento';
import {
  TabelaResultadoCampanhas,
  TabelaResultadoCriativos,
} from 'src/modules/trafego/front-components/components/resultado-aquisicao';
import { CabecalhoPainel } from 'src/modules/shared/components/cabecalho-painel';
import { Titulo } from 'src/modules/shared/components/titulo';
import { IndicadoresPrincipais } from 'src/modules/shared/components/indicadores-principais';
import { IndicadoresSecundarios } from 'src/modules/shared/components/indicadores-secundarios';

const PERIODOS = [7, 14, 30, 90] as const;
const LIMITE_CRIATIVOS = 20;

type Estado =
  | { tipo: 'carregando' }
  | { tipo: 'erro'; mensagem: string }
  | { tipo: 'pronto'; dados: DadosPainel };

const parteDe = (valor: number, total: number): string =>
  total > 0 ? formatarPercentual((valor / total) * 100) : '—';

const textoVendas = (quantidade: number): string =>
  `${formatarNumero(quantidade)} ${quantidade === 1 ? 'venda' : 'vendas'}`;

const PainelTrafego = () => {
  const theme = useTheme();
  const [dias, setDias] = useState<number>(30);
  const [estado, setEstado] = useState<Estado>({ tipo: 'carregando' });
  const [versao, setVersao] = useState(0);
  const [ordem, setOrdem] = useState<CriterioOrdem>('gasto');

  const hoje = dataNoFuso(new Date());
  const vendasDisponiveis = estado.tipo === 'pronto' && estado.dados.avisoVisaoGeral === null;
  const inicio = somarDias(hoje, -(dias - 1));

  const recarregar = useCallback(() => setVersao((valor) => valor + 1), []);

  useEffect(() => {
    let cancelado = false;

    setEstado({ tipo: 'carregando' });
    carregarDadosPainel(inicio)
      .then((dados) => {
        if (!cancelado) setEstado({ tipo: 'pronto', dados });
      })
      .catch((erro: unknown) => {
        if (!cancelado) {
          setEstado({
            tipo: 'erro',
            mensagem: erro instanceof Error ? erro.message : String(erro),
          });
        }
      });

    return () => {
      cancelado = true;
    };
  }, [inicio, versao]);

  const resumo = useMemo(() => {
    if (estado.tipo !== 'pronto') return null;

    const { campanhas, metricas } = estado.dados;
    const totais = somarMetricas(metricas);
    const plataformaPorCampanha = Object.fromEntries(
      campanhas.map((campanha) => [campanha.id, campanha.plataforma]),
    );
    const porPlataforma = Object.entries(agregarPorPlataforma(metricas, plataformaPorCampanha))
      .map(([plataforma, valores]) => ({ plataforma, valores }))
      .sort((a, b) => b.valores.gasto - a.valores.gasto);

    // Só vendas aprovadas do período; renovação e upgrade ficam fora do ROI e aparecem em "Renovações depois",
    // atribuídas à campanha e ao criativo da compra nova da mesma assinatura.
    const vendasAprovadas = vendasNoPeriodo(estado.dados.vendasPeriodo, inicio, hoje).filter(
      (venda) => venda.status === 'APROVADA',
    );
    const resultado = montarResultadoTrafego({
      campanhas,
      metricas,
      anuncios: estado.dados.anuncios,
      vendasAprovadas,
      origens: origemPorAssinatura(estado.dados.comprasAssinaturas),
      ordenarPor: ordem,
    });
    // Gasto somado em centavos (o mesmo do total da tabela) para o cartão, o MER e a tabela nunca diferirem em R$ 0,01.
    const gastoTotal = resultado.totalGeral.gasto;
    const executivo = calcularResumoExecutivo({
      vendas: estado.dados.vendasPeriodo,
      gasto: gastoTotal,
      datasCliente: estado.dados.datasCliente,
      inicio,
      fim: hoje,
      plataformaPorCampanha,
    });
    const resultadoTotal = resultado.retornoAnuncio;
    const nomeCampanha: Record<string, string | null> = Object.fromEntries(
      campanhas.map((campanha) => [campanha.id, campanha.nome]),
    );

    return {
      executivo,
      plataformaPorCampanha,
      resultado,
      nomeCampanha,
      totais: { ...totais, gasto: gastoTotal },
      resultadoTotal,
      indicadores: calcularIndicadores({
        totais: { ...totais, gasto: gastoTotal },
        receita: resultadoTotal.faturamentoNovo,
        vendas: resultadoTotal.vendasNovas,
      }),
      linhas: resultado.linhas,
      porDia: agregarPorDia(metricas),
      porPlataforma,
    };
  }, [estado, inicio, hoje, ordem]);

  const estilos = {
    pagina: {
      boxSizing: 'border-box',
      display: 'flex',
      flexDirection: 'column',
      gap: theme.spacing[4],
      height: '100%',
      overflowY: 'auto',
      padding: theme.spacing[4],
      background: theme.background.secondary,
      color: theme.font.color.primary,
      fontFamily: theme.font.family,
    },
    acoes: { alignItems: 'center', display: 'flex', flexWrap: 'wrap', gap: theme.spacing[2] },
    secao: { display: 'flex', flexDirection: 'column', gap: theme.spacing[3], minWidth: 0 },
    duasColunas: {
      display: 'grid',
      gap: theme.spacing[6],
      gridTemplateColumns: 'repeat(auto-fit, minmax(min(320px, 100%), 1fr))',
    },
    tabelaWrapper: {
      border: `1px solid ${theme.border.color.light}`,
      borderRadius: theme.border.radius.md,
      overflowX: 'auto',
      background: theme.background.primary,
    },
    tabela: { borderCollapse: 'collapse', fontSize: theme.font.size.sm, minWidth: '900px', width: '100%' },
    th: {
      background: theme.background.secondary,
      borderBottom: `1px solid ${theme.border.color.light}`,
      color: theme.font.color.tertiary,
      fontWeight: theme.font.weight.medium,
      padding: `${theme.spacing[2]} ${theme.spacing[3]}`,
      textAlign: 'right',
      whiteSpace: 'nowrap',
    },
    td: {
      borderBottom: `1px solid ${theme.border.color.light}`,
      padding: `${theme.spacing[2]} ${theme.spacing[3]}`,
      textAlign: 'right',
      whiteSpace: 'nowrap',
    },
    grafico: {
      alignItems: 'flex-end',
      borderBottom: `1px solid ${theme.border.color.medium}`,
      display: 'flex',
      gap: '1px',
      height: '160px',
      overflow: 'hidden',
      paddingTop: theme.spacing[2],
    },
    eixo: {
      color: theme.font.color.tertiary,
      display: 'flex',
      fontSize: theme.font.size.xs,
      flexWrap: 'wrap',
      gap: theme.spacing[1],
      justifyContent: 'space-between',
    },
  } satisfies Record<string, CSSProperties>;

  const GraficoDiario = ({
    titulo,
    valores,
    formatar,
    cor,
  }: {
    titulo: string;
    valores: Array<{ data: string; valor: number }>;
    formatar: (valor: number) => string;
    cor: string;
  }) => {
    const maximo = Math.max(...valores.map((item) => item.valor), 0);

    return (
      <section style={estilos.secao} aria-label={titulo}>
        <Heading level={3} size="md">
          {titulo}
        </Heading>
        {valores.length === 0 ? (
          <Text size="sm" color="tertiary">
            Sem dados no período.
          </Text>
        ) : valores.length === 1 ? (
          <Text size="sm" color="tertiary">
            Poucos dias para gráfico: só {valores[0].data.split('-').reverse().join('/')} tem dados ({formatar(valores[0].valor)}).
          </Text>
        ) : (
          <>
            <div style={estilos.grafico} role="img" aria-label={`${titulo} por dia`}>
              {valores.map((item) => (
                <div
                  key={item.data}
                  title={`${item.data.split('-').reverse().join('/')}: ${formatar(item.valor)}`}
                  style={{
                    background: cor,
                    borderRadius: '3px 3px 0 0',
                    flex: '1 1 0',
                    height: maximo > 0 ? `${Math.max(2, (item.valor / maximo) * 100)}%` : '2px',
                    minWidth: 0,
                    opacity: 0.85,
                  }}
                />
              ))}
            </div>
            <div style={estilos.eixo}>
              <span>{valores[0].data.split('-').reverse().slice(0, 2).join('/')}</span>
              <span>máx. {formatar(maximo)}</span>
              <span>
                {valores[valores.length - 1].data.split('-').reverse().slice(0, 2).join('/')}
              </span>
            </div>
          </>
        )}
      </section>
    );
  };

  return (
    <main style={estilos.pagina}>
      <CabecalhoPainel
        titulo="Tráfego"
        descricao={`${inicio.split('-').reverse().join('/')} a ${hoje.split('-').reverse().join('/')}`}
        acoes={
        <div style={estilos.acoes} role="group" aria-label="Período">
          {PERIODOS.map((periodo) => (
            <Button
              key={periodo}
              size="sm"
              variant={periodo === dias ? 'solid' : 'outline'}
              onClick={() => setDias(periodo)}
              aria-pressed={periodo === dias}
            >
              {periodo} dias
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

      {estado.tipo === 'erro' ? (
        <Callout
          status="error"
          title="Não foi possível carregar o painel"
          description={estado.mensagem}
          action={
            <Button size="sm" variant="outline" onClick={recarregar}>
              Tentar de novo
            </Button>
          }
        />
      ) : null}

      {estado.tipo === 'carregando' && !resumo ? (
        <Text size="sm" color="tertiary">
          Carregando dados de tráfego…
        </Text>
      ) : null}

      {estado.tipo === 'pronto' && estado.dados.avisoAssinaturas ? (
        <Callout status="warning" title="Renovações sem a compra original" description={estado.dados.avisoAssinaturas} />
      ) : null}

      {resumo && estado.tipo === 'pronto' && estado.dados.avisoVisaoGeral ? (
        <Callout status="warning" title="Visão geral indisponível" description={estado.dados.avisoVisaoGeral} />
      ) : null}

      {resumo && estado.tipo === 'pronto' && !estado.dados.avisoVisaoGeral ? (
        <section style={estilos.secao} aria-label="Visão geral">
          <Titulo
            nivel="secao"
            titulo="Visão geral"
            descricao="Todas as vendas do período. Compra nova (de anúncio ou orgânica) e renovação da assinatura aparecem separadas."
          />
          <IndicadoresPrincipais
            rotulo="Visão geral do período"
            itens={[
              {
                titulo: 'Faturamento',
                valor: formatarMoedaBrl(resumo.executivo.faturamento),
                detalhe: 'tudo que foi pago, inclusive o que foi devolvido depois',
              },
              {
                titulo: 'Receita líquida',
                valor: formatarMoedaBrl(resumo.executivo.receitaLiquida),
                detalhe: 'exclui taxas, repasses e devoluções; vendas sem líquido informado ficam fora',
              },
              {
                titulo: 'Vendas por R$ 1 gasto',
                valor: formatarRoas(resumo.executivo.mer),
                detalhe: 'só compras novas de anúncio aprovadas ÷ gasto em anúncios; renovação não entra',
              },
              {
                titulo: 'Custo por cliente novo',
                valor: formatarMoedaBrl(resumo.executivo.cac),
                detalhe: 'gasto ÷ clientes novos (anúncio e orgânico): pessoas que viraram Cliente no período, só por compra nova aprovada; renovação e upgrade não criam cliente novo',
              },
            ]}
          />
          <IndicadoresSecundarios
            rotulo="Compra nova e renovação"
            itens={[
              {
                titulo: 'Compra nova de anúncio',
                valor: formatarMoedaBrl(resumo.executivo.compraNovaAnuncio.faturamento),
                detalhe: `${textoVendas(resumo.executivo.compraNovaAnuncio.quantidade)}${resumo.executivo.compraNovaAnuncioDevolvidas > 0 ? ` (inclui ${formatarNumero(resumo.executivo.compraNovaAnuncioDevolvidas)} ${resumo.executivo.compraNovaAnuncioDevolvidas === 1 ? 'devolvida' : 'devolvidas'}; aprovadas: ${formatarMoedaBrl(resumo.executivo.compraNovaAnuncioAprovada.faturamento)}, ${textoVendas(resumo.executivo.compraNovaAnuncioAprovada.quantidade)})` : ''} · ${parteDe(resumo.executivo.compraNovaAnuncio.faturamento, resumo.executivo.faturamento)} do faturamento · líquido ${formatarMoedaBrl(resumo.executivo.compraNovaAnuncio.receitaLiquida)}`,
              },
              {
                titulo: 'Compra nova orgânica / sem anúncio',
                valor: formatarMoedaBrl(resumo.executivo.compraNovaOrganica.faturamento),
                detalhe: `${textoVendas(resumo.executivo.compraNovaOrganica.quantidade)} · ${parteDe(resumo.executivo.compraNovaOrganica.faturamento, resumo.executivo.faturamento)} do faturamento (live, indicação, e-mail, sem rastreio) · líquido ${formatarMoedaBrl(resumo.executivo.compraNovaOrganica.receitaLiquida)}`,
              },
              {
                titulo: 'Renovações e upgrades',
                valor: formatarMoedaBrl(resumo.executivo.renovacoes.faturamento),
                detalhe: `${textoVendas(resumo.executivo.renovacoes.quantidade)} · ${parteDe(resumo.executivo.renovacoes.faturamento, resumo.executivo.faturamento)} do faturamento · líquido ${formatarMoedaBrl(resumo.executivo.renovacoes.receitaLiquida)} · cliente que já existia: fora do retorno do anúncio`,
              },
              ...(resumo.executivo.semTipoQuantidade > 0
                ? [
                    {
                      titulo: 'Compras sem tipo informado',
                      valor: formatarNumero(resumo.executivo.semTipoQuantidade),
                      detalhe: 'o gateway não disse se é compra nova ou renovação; contadas como compra nova',
                    },
                  ]
                : []),
            ]}
          />
          <Titulo
            nivel="secao"
            titulo="Para onde foi o faturamento aprovado"
            descricao={`Faturamento aprovado ${formatarMoedaBrl(resumo.executivo.faturamentoAprovado)} = ficou com você + taxas + repasses + descontos não detalhados`}
          />
          <IndicadoresSecundarios
            rotulo="Para onde foi o faturamento aprovado"
            itens={[
              {
                titulo: 'Ficou com você',
                valor: formatarMoedaBrl(resumo.executivo.receitaLiquida),
                detalhe: `${parteDe(resumo.executivo.receitaLiquida, resumo.executivo.faturamentoAprovado)} · receita líquida`,
              },
              {
                titulo: 'Taxas da plataforma de pagamento',
                valor: formatarMoedaBrl(resumo.executivo.taxas),
                detalhe: parteDe(resumo.executivo.taxas, resumo.executivo.faturamentoAprovado),
              },
              {
                titulo: 'Repasses a co-produtores e afiliados',
                valor: formatarMoedaBrl(resumo.executivo.repassesTerceiros),
                detalhe: parteDe(resumo.executivo.repassesTerceiros, resumo.executivo.faturamentoAprovado),
              },
              ...agruparRecebedores(resumo.executivo.repassesPorRecebedor).map((item) => ({
                titulo: item.rotulo,
                valor: item.valor === null ? 'valor não informado' : formatarMoedaBrl(item.valor),
                detalhe:
                  item.semValor && item.valor !== null
                    ? `repasse · soma parcial: ${formatarNumero(item.semValor)} sem valor informado`
                    : 'repasse',
              })),
              ...(resumo.executivo.semLiquidoValor > 0
                ? [
                    {
                      titulo: 'Sem líquido informado',
                      valor: formatarMoedaBrl(resumo.executivo.semLiquidoValor),
                      detalhe: `${formatarNumero(resumo.executivo.semLiquidoQuantidade)} ${resumo.executivo.semLiquidoQuantidade === 1 ? 'venda' : 'vendas'} · a plataforma de pagamento não informou quanto ficou; por isso a receita líquida está menor que a real`,
                    },
                  ]
                : []),
              ...(resumo.executivo.descontosNaoDetalhados > 0
                ? [
                    {
                      titulo: 'Descontos não detalhados pelo gateway',
                      valor: formatarMoedaBrl(resumo.executivo.descontosNaoDetalhados),
                      detalhe: `${formatarNumero(resumo.executivo.descontosNaoDetalhadosQuantidade)} ${resumo.executivo.descontosNaoDetalhadosQuantidade === 1 ? 'venda' : 'vendas'} · taxa ou repasse que a plataforma não detalhou nesta venda`,
                    },
                  ]
                : []),
              ...(resumo.executivo.diferencaNaoExplicada !== 0
                ? [
                    {
                      titulo: 'Diferença sem explicação',
                      valor: `${resumo.executivo.diferencaNaoExplicada > 0 ? '+' : '−'}${formatarMoedaBrl(Math.abs(resumo.executivo.diferencaNaoExplicada))}`,
                      detalhe: 'valor aprovado que não aparece em líquido, taxas nem repasses; vale conferir',
                      tom: 'negativo' as const,
                    },
                  ]
                : []),
            ]}
          />
          <IndicadoresSecundarios
            rotulo="Outros números da visão geral"
            itens={[
              { titulo: 'Gasto em anúncios', valor: formatarMoedaBrl(resumo.executivo.gasto) },
              { titulo: 'Clientes novos', valor: formatarNumero(resumo.executivo.novosClientes) },
              {
                titulo: 'Reembolsos e chargebacks',
                valor: formatarMoedaBrl(resumo.executivo.devolvido),
                detalhe: `${formatarNumero(resumo.executivo.quantidadeDevolvidas)} ${resumo.executivo.quantidadeDevolvidas === 1 ? 'venda' : 'vendas'}`,
              },
            ]}
          />
        </section>
      ) : null}

      {resumo && estado.tipo === 'pronto' && !estado.dados.avisoVisaoGeral ? (
        <OrigemFaturamento
          vendas={estado.dados.vendasPeriodo}
          inicio={inicio}
          fim={hoje}
          nomeCampanha={resumo.nomeCampanha}
          plataformaPorCampanha={resumo.plataformaPorCampanha}
        />
      ) : null}

      {resumo && resumo.linhas.length === 0 ? (
        <Callout
          status="info"
          title="Nenhum dado de tráfego no período"
          description="Envie métricas pelo endpoint de ingestão, configure o Meta Ads ou instale o pixel no site (veja o README do módulo de tráfego)."
        />
      ) : null}

      {resumo && resumo.linhas.length > 0 ? (
        <>
          <Titulo
            nivel="secao"
            titulo="Campanhas e criativos"
            descricao="Só compras novas de anúncio aprovadas entram no retorno (mesma base do 'Compra nova de anúncio' aprovado e das 'Vendas por R$ 1 gasto' da visão geral). Renovações ficam à parte, em 'Renovações depois', ligadas à campanha e ao criativo da compra original da assinatura."
          />
          <IndicadoresPrincipais
            rotulo="Indicadores principais de tráfego"
            itens={[
              { titulo: 'Gasto', valor: formatarMoedaBrl(resumo.totais.gasto), detalhe: 'todas as linhas, somadas em centavos' },
              {
                titulo: 'Faturamento de compra nova',
                valor: vendasDisponiveis ? formatarMoedaBrl(resumo.resultadoTotal.faturamentoNovo) : '—',
                detalhe: 'vendas novas aprovadas das campanhas; sem renovações',
              },
              {
                titulo: 'Vendas por R$ 1 gasto',
                valor: vendasDisponiveis ? formatarRoas(resumo.resultadoTotal.roas) : '—',
                detalhe: 'faturamento de compra nova ÷ gasto (ROAS)',
              },
              {
                titulo: 'Lucro das campanhas',
                valor: vendasDisponiveis ? formatarMoedaBrl(resumo.resultadoTotal.lucro) : '—',
                detalhe: 'receita líquida das vendas novas − gasto',
                tom: !vendasDisponiveis ? 'neutro' : resumo.resultadoTotal.lucro > 0 ? 'positivo' : resumo.resultadoTotal.lucro < 0 ? 'negativo' : 'neutro',
              },
            ]}
          />

          <IndicadoresSecundarios
            rotulo="Outros indicadores de tráfego"
            itens={[
              {
                titulo: 'Vendas novas',
                valor: vendasDisponiveis ? formatarNumero(resumo.resultadoTotal.vendasNovas) : '—',
                detalhe: `${formatarNumero(resumo.totais.conversoes)} conversões nas plataformas · custo por venda ${formatarMoedaBrl(resumo.resultadoTotal.cpa)}`,
              },
              {
                titulo: 'Renovações depois',
                valor: vendasDisponiveis ? formatarMoedaBrl(resumo.resultadoTotal.renovacoesFaturamento) : '—',
                detalhe: `${textoVendas(resumo.resultadoTotal.renovacoesQuantidade)} de assinaturas que começaram nas campanhas · fora do retorno${resumo.resultado.renovacoesSemOrigem.quantidade > 0 ? ` · ${textoVendas(resumo.resultado.renovacoesSemOrigem.quantidade)} (${formatarMoedaBrl(resumo.resultado.renovacoesSemOrigem.valor)}) sem origem identificada` : ''}`,
              },
              {
                titulo: 'Leads',
                valor: formatarNumero(resumo.totais.leads),
                detalhe: `CPL ${formatarMoedaBrl(resumo.indicadores.cpl)}`,
              },
              {
                titulo: 'Cliques',
                valor: formatarNumero(resumo.totais.cliques),
                detalhe: `CTR ${formatarPercentual(resumo.indicadores.ctr)} · CPC ${formatarMoedaBrl(resumo.indicadores.cpc)}`,
              },
              {
                titulo: 'Impressões',
                valor: formatarNumero(resumo.totais.impressoes),
                detalhe: `CPM ${formatarMoedaBrl(resumo.indicadores.cpm)}`,
              },
            ]}
          />

          <div style={estilos.duasColunas}>
            <GraficoDiario
              titulo="Gasto por dia"
              valores={resumo.porDia.map((item) => ({ data: item.data, valor: item.totais.gasto }))}
              formatar={formatarMoedaBrl}
              cor={theme.color.blue}
            />
            <GraficoDiario
              titulo="Cliques por dia"
              valores={resumo.porDia.map((item) => ({ data: item.data, valor: item.totais.cliques }))}
              formatar={(valor) => formatarNumero(valor)}
              cor={theme.color.turquoise}
            />
            <GraficoDiario
              titulo="Leads por dia"
              valores={resumo.porDia.map((item) => ({ data: item.data, valor: item.totais.leads }))}
              formatar={(valor) => formatarNumero(valor)}
              cor={theme.color.orange}
            />
          </div>

          <TabelaResultadoCampanhas
            linhas={resumo.linhas}
            totalAnuncio={resumo.resultado.totalAnuncio}
            totalGeral={resumo.resultado.totalGeral}
            renovacoesSemOrigem={resumo.resultado.renovacoesSemOrigem}
            ordem={ordem}
            aoMudarOrdem={setOrdem}
            vendasDisponiveis={vendasDisponiveis}
          />

          {resumo.resultado.criativos.length > 0 ? (
            <TabelaResultadoCriativos
              linhas={resumo.resultado.criativos}
              criativosSemCampanha={resumo.resultado.criativosSemCampanha}
              nomeCampanha={resumo.nomeCampanha}
              ordem={ordem}
              aoMudarOrdem={setOrdem}
              vendasDisponiveis={vendasDisponiveis}
              limite={LIMITE_CRIATIVOS}
            />
          ) : null}

          <section style={estilos.secao} aria-label="Gasto por plataforma">
            <Heading level={2} size="lg">
              Por plataforma
            </Heading>
            {resumo.porPlataforma.map(({ plataforma, valores }) => {
              const parte = resumo.totais.gasto > 0 ? (valores.gasto / resumo.totais.gasto) * 100 : 0;

              return (
                <div key={plataforma} style={{ display: 'flex', flexDirection: 'column', gap: theme.spacing[1] }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: theme.spacing[2] }}>
                    <Text size="sm" weight="medium">
                      {ROTULO_PLATAFORMA[plataforma] ?? plataforma}
                    </Text>
                    <Text size="sm" color="secondary">
                      {formatarMoedaBrl(valores.gasto)} · {formatarNumero(valores.cliques)} cliques ·{' '}
                      {formatarNumero(valores.visitas)} visitas · {formatarNumero(valores.leads)} leads
                    </Text>
                  </div>
                  <div
                    style={{
                      background: theme.background.tertiary,
                      borderRadius: theme.border.radius.sm,
                      height: '8px',
                      overflow: 'hidden',
                    }}
                  >
                    <div style={{ background: theme.color.blue, height: '100%', width: `${parte}%` }} />
                  </div>
                </div>
              );
            })}
          </section>
        </>
      ) : null}
    </main>
  );
};

export default defineFrontComponent({
  universalIdentifier: PAINEL_TRAFEGO_FRONT_COMPONENT_ID,
  name: 'painel-trafego',
  description:
    'Painel de Tráfego: gasto, cliques, leads, vendas, CPA e ROAS por campanha, por dia e por plataforma.',
  component: PainelTrafego,
});
