import { Fragment, useState, type CSSProperties } from 'react';
import { Tag } from 'integra-ui/primitives/data-display';
import { Button } from 'integra-ui/primitives/input';
import { Text } from 'integra-ui/primitives/typography';
import { useTheme } from 'integra-ui/theme';

import { TabelaRolavel } from 'src/modules/shared/components/tabela-rolavel';
import { Titulo } from 'src/modules/shared/components/titulo';
import { ROTULO_PLATAFORMA } from 'src/modules/trafego/constants/trafego-constantes';
import { VEREDITO_ROI } from 'src/modules/trafego/constants/veredito-roi';
import { type LinhaCriativoPainel } from 'src/modules/trafego/types/linha-criativo-painel';
import { type LinhaResultadoCampanha } from 'src/modules/trafego/types/linha-resultado-campanha';
import { type ResultadoAquisicao } from 'src/modules/trafego/types/resultado-aquisicao';
import { formatarMoedaBrl } from 'src/modules/trafego/utils/formatar-moeda-brl.util';
import { formatarNumero } from 'src/modules/trafego/utils/formatar-numero.util';
import { formatarRoas } from 'src/modules/trafego/utils/formatar-roas.util';
import { type CriterioOrdem } from 'src/modules/trafego/utils/resultado-por-campanha-e-criativo.util';
import { selecionarCriativosVisiveis } from 'src/modules/trafego/utils/selecionar-criativos-visiveis.util';

const AJUDA_COLUNAS = {
  vendas: 'Vendas novas aprovadas ligadas pela UTM. Renovação e upgrade de assinatura não entram aqui.',
  plataforma: 'Só campanhas de Meta, Google ou TikTok Ads entram no total de anúncio.',
  faturamento: 'Valor cheio pago nas vendas novas.',
  liquido: 'O que sobrou das vendas novas depois de taxas e repasses. Venda sem líquido informado pelo gateway conta R$ 0,00.',
  roas: 'Vendas por R$ 1 gasto (ROAS): faturamento das vendas novas ÷ gasto. Acima de 1 já cobriu o gasto, mas o lucro usa o líquido.',
  lucro: 'Lucro = receita líquida das vendas novas − gasto.',
  cpa: 'Custo por venda (CPA): gasto ÷ vendas novas.',
  renovacoes:
    'Renovações e upgrades da mesma assinatura da compra nova que veio desta origem. Mostrado à parte: não entra no lucro nem no ROAS.',
  veredito: 'Resumo para decidir: lucro, prejuízo, ainda sem vendas ou sem gasto.',
} as const;

const COR_PLATAFORMA: Record<string, string> = {
  META_ADS: 'blue',
  GOOGLE_ADS: 'red',
  TIKTOK_ADS: 'purple',
  ORGANICO: 'green',
  EMAIL: 'sky',
  INFLUENCIADOR: 'pink',
  SITE: 'green',
  MANUAL: 'gray',
  OUTRO: 'gray',
};

const useEstilos = () => {
  const theme = useTheme();

  return {
    theme,
    estilos: {
      secao: { display: 'flex', flexDirection: 'column', gap: theme.spacing[3], minWidth: 0 },
      acoes: { alignItems: 'center', display: 'flex', flexWrap: 'wrap', gap: theme.spacing[2] },
      tabelaWrapper: {
        border: `1px solid ${theme.border.color.light}`,
        borderRadius: theme.border.radius.md,
        overflowX: 'auto',
        background: theme.background.primary,
      },
      tabela: { borderCollapse: 'collapse', fontSize: theme.font.size.sm, minWidth: '1100px', width: '100%' },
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
      texto: { maxWidth: '240px', overflow: 'hidden', textAlign: 'left', textOverflow: 'ellipsis' },
      // Nome da linha: fixo à esquerda ao rolar para o lado.
      nome: {
        background: theme.background.primary,
        left: 0,
        // Em tela estreita o nome encolhe para Situação e Lucro caberem sem rolar.
        maxWidth: 'clamp(96px, 28vw, 220px)',
        overflow: 'hidden',
        position: 'sticky',
        textAlign: 'left',
        textOverflow: 'ellipsis',
        zIndex: 1,
      },
      oculto: {
        border: 0,
        clip: 'rect(0 0 0 0)',
        height: '1px',
        margin: '-1px',
        overflow: 'hidden',
        padding: 0,
        position: 'absolute',
        whiteSpace: 'nowrap',
        width: '1px',
      },
    } satisfies Record<string, CSSProperties>,
  };
};

const Veredito = ({ resultado }: { resultado: ResultadoAquisicao }) => {
  const veredito = VEREDITO_ROI[resultado.veredito];

  return (
    <span title={veredito.explicacao}>
      <Tag color={veredito.cor}>{veredito.rotulo}</Tag>
    </span>
  );
};

const SelecaoOrdem = ({ ordem, aoMudar }: { ordem: CriterioOrdem; aoMudar: (ordem: CriterioOrdem) => void }) => {
  const { estilos } = useEstilos();

  return (
    <div style={estilos.acoes} role="group" aria-label="Ordenar por">
      {(['gasto', 'lucro'] as const).map((criterio) => (
        <Button
          key={criterio}
          size="sm"
          variant={criterio === ordem ? 'solid' : 'outline'}
          onClick={() => aoMudar(criterio)}
          aria-pressed={criterio === ordem}
        >
          {criterio === 'gasto' ? 'Mais gasto primeiro' : 'Mais lucro primeiro'}
        </Button>
      ))}
    </div>
  );
};

// Colunas de resultado em duas partes: Situação e Lucro vêm logo depois do nome (ficam visíveis sem rolar);
// o detalhe (vendas, faturamento, líquido, ROAS, custo, renovações) vem depois.
const CabecalhoSituacao = ({ estilos }: { estilos: ReturnType<typeof useEstilos>['estilos'] }) => (
  <>
    <th scope="col" style={{ ...estilos.th, textAlign: 'left' }} title={AJUDA_COLUNAS.veredito}>Situação</th>
    <th scope="col" style={estilos.th} title={AJUDA_COLUNAS.lucro}>Lucro</th>
  </>
);

const CabecalhoDetalhe = ({ estilos }: { estilos: ReturnType<typeof useEstilos>['estilos'] }) => (
  <>
    <th scope="col" style={estilos.th} title={AJUDA_COLUNAS.vendas}>Vendas novas</th>
    <th scope="col" style={estilos.th} title={AJUDA_COLUNAS.faturamento}>Faturamento novo</th>
    <th scope="col" style={estilos.th} title={AJUDA_COLUNAS.liquido}>Receita líquida</th>
    <th scope="col" style={estilos.th} title={AJUDA_COLUNAS.roas}>Vendas por R$ 1 gasto</th>
    <th scope="col" style={estilos.th} title={AJUDA_COLUNAS.cpa}>Custo por venda</th>
    <th scope="col" style={estilos.th} title={AJUDA_COLUNAS.renovacoes}>Renovações depois</th>
  </>
);

const CelulasSituacao = ({
  resultado,
  vendasDisponiveis,
  negrito,
}: {
  resultado: ResultadoAquisicao;
  vendasDisponiveis: boolean;
  negrito?: boolean;
}) => {
  const { theme, estilos } = useEstilos();
  const forte = negrito ? { fontWeight: theme.font.weight.semiBold } : {};
  const cor = resultado.lucro > 0 ? theme.color.green : resultado.lucro < 0 ? theme.color.red : undefined;

  if (!vendasDisponiveis) {
    return (
      <>
        <td style={{ ...estilos.td, textAlign: 'left' }}>Vendas indisponíveis</td>
        <td style={estilos.td}>—</td>
      </>
    );
  }

  return (
    <>
      <td style={{ ...estilos.td, textAlign: 'left' }}>{negrito ? '' : <Veredito resultado={resultado} />}</td>
      <td style={{ ...estilos.td, ...forte, color: cor }}>{formatarMoedaBrl(resultado.lucro)}</td>
    </>
  );
};

const CelulasDetalhe = ({
  resultado,
  vendasDisponiveis,
  negrito,
}: {
  resultado: ResultadoAquisicao;
  vendasDisponiveis: boolean;
  negrito?: boolean;
}) => {
  const { theme, estilos } = useEstilos();
  const forte = negrito ? { fontWeight: theme.font.weight.semiBold } : {};
  const traco = <td style={estilos.td}>—</td>;
  const pequeno = { color: theme.font.color.tertiary, fontSize: theme.font.size.xs };

  if (!vendasDisponiveis) {
    return (
      <>
        {traco}
        {traco}
        {traco}
        {traco}
        {traco}
        {traco}
      </>
    );
  }

  return (
    <>
      <td style={{ ...estilos.td, ...forte }}>
        {formatarNumero(resultado.vendasNovas)}
        {resultado.vendasSemTipo > 0 ? (
          <span title="Vendas em que o gateway não informou se é compra nova ou renovação; contadas como compra nova.">
            {' '}
            <span style={pequeno}>({formatarNumero(resultado.vendasSemTipo)} sem tipo)</span>
          </span>
        ) : null}
      </td>
      <td style={{ ...estilos.td, ...forte }}>{formatarMoedaBrl(resultado.faturamentoNovo)}</td>
      <td style={{ ...estilos.td, ...forte }}>
        {formatarMoedaBrl(resultado.liquidoNovo)}
        {resultado.vendasSemLiquido > 0 ? (
          <span title="Vendas em que o gateway não informou quanto ficou; contadas como R$ 0,00 no líquido.">
            {' '}
            <span style={pequeno}>({formatarNumero(resultado.vendasSemLiquido)} sem líquido)</span>
          </span>
        ) : null}
      </td>
      <td style={{ ...estilos.td, ...forte }}>{formatarRoas(resultado.roas)}</td>
      <td style={{ ...estilos.td, ...forte }}>{formatarMoedaBrl(resultado.cpa)}</td>
      <td style={{ ...estilos.td, ...forte }} title={AJUDA_COLUNAS.renovacoes}>
        {resultado.renovacoesQuantidade > 0
          ? `${formatarMoedaBrl(resultado.renovacoesFaturamento)} (${formatarNumero(resultado.renovacoesQuantidade)})`
          : '—'}
      </td>
    </>
  );
};

const LinhaTotal = ({
  rotulo,
  resultado,
  vendasDisponiveis,
}: {
  rotulo: string;
  resultado: ResultadoAquisicao;
  vendasDisponiveis: boolean;
}) => {
  const { theme, estilos } = useEstilos();

  return (
    <tr>
      <th scope="row" style={{ ...estilos.td, ...estilos.nome, fontWeight: theme.font.weight.semiBold }}>{rotulo}</th>
      <CelulasSituacao resultado={resultado} vendasDisponiveis={vendasDisponiveis} negrito />
      <td style={estilos.td} />
      <td style={{ ...estilos.td, fontWeight: theme.font.weight.semiBold }}>{formatarMoedaBrl(resultado.gasto)}</td>
      <CelulasDetalhe resultado={resultado} vendasDisponiveis={vendasDisponiveis} negrito />
    </tr>
  );
};

// "Por campanha": todas as campanhas, cada uma com a plataforma. O total de anúncio soma só Meta/Google/TikTok Ads
// mais a linha "Anúncio sem campanha identificada" e bate com "Compra nova de anúncio" aprovada da visão geral.
export const TabelaResultadoCampanhas = ({
  linhas,
  totalAnuncio,
  totalGeral,
  renovacoesSemOrigem,
  ordem,
  aoMudarOrdem,
  vendasDisponiveis,
}: {
  linhas: LinhaResultadoCampanha[];
  totalAnuncio: ResultadoAquisicao;
  totalGeral: ResultadoAquisicao;
  renovacoesSemOrigem: { quantidade: number; valor: number };
  ordem: CriterioOrdem;
  aoMudarOrdem: (ordem: CriterioOrdem) => void;
  vendasDisponiveis: boolean;
}) => {
  const { theme, estilos } = useEstilos();
  const temForaDoAnuncio = linhas.some((linha) => !linha.deAnuncio);

  return (
    <section style={estilos.secao} aria-label="Resultado por campanha">
      <Titulo
        nivel="secao"
        titulo="Por campanha"
        descricao="Todas as campanhas, com a plataforma de cada uma. O total de anúncio soma só Meta, Google e TikTok Ads (mais vendas de anúncio sem campanha identificada). Renovações aparecem à parte e não entram no lucro."
        acoes={<SelecaoOrdem ordem={ordem} aoMudar={aoMudarOrdem} />}
      />
      <TabelaRolavel rotulo="Resultado por campanha">
        <table style={{ ...estilos.tabela, minWidth: '1250px' }}>
          <caption style={estilos.oculto}>Gasto, vendas novas, lucro e renovações por campanha</caption>
          <thead>
            <tr>
              <th scope="col" style={{ ...estilos.th, ...estilos.nome }}>Campanha</th>
              <CabecalhoSituacao estilos={estilos} />
              <th scope="col" style={{ ...estilos.th, textAlign: 'left' }} title={AJUDA_COLUNAS.plataforma}>Plataforma</th>
              <th scope="col" style={estilos.th}>Gasto</th>
              <CabecalhoDetalhe estilos={estilos} />
            </tr>
          </thead>
          <tbody>
            {linhas.map((linha) => (
              <tr key={linha.campanhaId ?? 'sem-campanha'}>
                <th scope="row" style={{ ...estilos.td, ...estilos.nome, fontWeight: theme.font.weight.regular }} title={linha.nome}>
                  {linha.nome}
                </th>
                <CelulasSituacao resultado={linha.resultado} vendasDisponiveis={vendasDisponiveis} />
                <td style={{ ...estilos.td, textAlign: 'left' }}>
                  {linha.plataforma ? (
                    <Tag color={(COR_PLATAFORMA[linha.plataforma] ?? 'gray') as 'gray'}>
                      {ROTULO_PLATAFORMA[linha.plataforma] ?? linha.plataforma}
                    </Tag>
                  ) : linha.anuncioSemCampanha ? (
                    <span title="Venda com utm_medium pago, sem campanha ligada.">pelo utm_medium</span>
                  ) : (
                    '—'
                  )}
                </td>
                <td style={estilos.td}>{formatarMoedaBrl(linha.resultado.gasto)}</td>
                <CelulasDetalhe resultado={linha.resultado} vendasDisponiveis={vendasDisponiveis} />
              </tr>
            ))}
          </tbody>
          <tfoot>
            <LinhaTotal rotulo="Total de anúncio" resultado={totalAnuncio} vendasDisponiveis={vendasDisponiveis} />
            {temForaDoAnuncio ? (
              <LinhaTotal rotulo="Total de todas as linhas" resultado={totalGeral} vendasDisponiveis={vendasDisponiveis} />
            ) : null}
          </tfoot>
        </table>
      </TabelaRolavel>
      {vendasDisponiveis && renovacoesSemOrigem.quantidade > 0 ? (
        <Text size="xs" color="tertiary">
          {formatarNumero(renovacoesSemOrigem.quantidade)} {renovacoesSemOrigem.quantidade === 1 ? 'renovação' : 'renovações'} ({formatarMoedaBrl(renovacoesSemOrigem.valor)}) sem origem identificada: sem compra nova da mesma assinatura e sem campanha própria. Ficam fora das tabelas e do retorno.
        </Text>
      ) : null}
    </section>
  );
};

// "Por criativo": cada anúncio do Meta; a venda liga pelo ID no fim do utm_content. Mostra `limite` linhas; em "Mais lucro
// primeiro" mostra os melhores e os piores. "Ver todos" abre a lista inteira.
export const TabelaResultadoCriativos = ({
  linhas,
  nomeCampanha,
  ordem,
  aoMudarOrdem,
  vendasDisponiveis,
  limite,
  criativosSemCampanha,
}: {
  linhas: LinhaCriativoPainel[];
  nomeCampanha: Record<string, string | null>;
  ordem: CriterioOrdem;
  aoMudarOrdem: (ordem: CriterioOrdem) => void;
  vendasDisponiveis: boolean;
  limite: number;
  criativosSemCampanha: { quantidade: number; valor: number };
}) => {
  const { theme, estilos } = useEstilos();
  const [todos, setTodos] = useState(false);
  const visiveis = selecionarCriativosVisiveis({ linhas, limite, ordem, todos });
  const resumido = visiveis.ocultos > 0;

  return (
    <section style={estilos.secao} aria-label="Resultado por criativo">
      <Titulo
        nivel="secao"
        titulo="Por criativo (anúncio)"
        descricao={
          resumido
            ? ordem === 'lucro'
              ? `Mostrando os ${formatarNumero(limite / 2)} que mais deram lucro e os ${formatarNumero(limite / 2)} que mais perdem, de ${formatarNumero(linhas.length)} linhas. A venda só conta para o anúncio quando o link dele leva o código do anúncio no fim do utm_content.`
              : `Mostrando os ${formatarNumero(limite)} que mais gastaram, de ${formatarNumero(linhas.length)} linhas. A venda só conta para o anúncio quando o link dele leva o código do anúncio no fim do utm_content.`
            : 'A venda só conta para o anúncio quando o link dele leva o código do anúncio no fim do utm_content (padrão no README do módulo). "Sem criativo identificado" reúne, por campanha, o que não tem código de anúncio; assim a soma dos criativos bate com a linha da campanha.'
        }
        acoes={<SelecaoOrdem ordem={ordem} aoMudar={aoMudarOrdem} />}
      />
      <TabelaRolavel rotulo="Resultado por criativo">
        <table style={{ ...estilos.tabela, minWidth: '1350px' }}>
          <caption style={estilos.oculto}>Gasto, vendas novas, lucro e renovações por criativo</caption>
          <thead>
            <tr>
              <th scope="col" style={{ ...estilos.th, ...estilos.nome }}>Criativo</th>
              <CabecalhoSituacao estilos={estilos} />
              <th scope="col" style={{ ...estilos.th, textAlign: 'left' }}>Campanha</th>
              <th scope="col" style={estilos.th}>Gasto</th>
              <CabecalhoDetalhe estilos={estilos} />
            </tr>
          </thead>
          <tbody>
            {visiveis.linhas.map((linha, indice) => {
              const campanha = linha.campanhaId ? nomeCampanha[linha.campanhaId] : null;

              return (
                <Fragment key={linha.idAnuncio}>
                  {visiveis.cortePosicao === indice ? (
                    <tr>
                      <td colSpan={11} style={{ ...estilos.td, textAlign: 'center', color: theme.font.color.tertiary }}>
                        … {formatarNumero(visiveis.ocultos)} criativos do meio da lista escondidos …
                      </td>
                    </tr>
                  ) : null}
                  <tr>
                    <th
                      scope="row"
                      style={{
                        ...estilos.td,
                        ...estilos.nome,
                        fontStyle: linha.semCriativo ? 'italic' : undefined,
                        fontWeight: theme.font.weight.regular,
                      }}
                      title={linha.anuncio ?? linha.idAnuncio}
                    >
                      {linha.anuncio ?? linha.idAnuncio}
                    </th>
                    <CelulasSituacao resultado={linha.resultado} vendasDisponiveis={vendasDisponiveis} />
                    <td style={{ ...estilos.td, ...estilos.texto }} title={campanha ?? ''}>
                      {campanha ?? '—'}
                    </td>
                    <td style={estilos.td}>{formatarMoedaBrl(linha.resultado.gasto)}</td>
                    <CelulasDetalhe resultado={linha.resultado} vendasDisponiveis={vendasDisponiveis} />
                  </tr>
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </TabelaRolavel>
      {linhas.length > limite ? (
        <div style={estilos.acoes}>
          <Button size="sm" variant="outline" onClick={() => setTodos((valor) => !valor)} aria-pressed={todos}>
            {todos ? `Mostrar só ${formatarNumero(limite)}` : `Ver todos os ${formatarNumero(linhas.length)} criativos`}
          </Button>
        </div>
      ) : null}
      {vendasDisponiveis && criativosSemCampanha.quantidade > 0 ? (
        <Text size="xs" color="tertiary">
          {formatarNumero(criativosSemCampanha.quantidade)} {criativosSemCampanha.quantidade === 1 ? 'venda' : 'vendas'} ({formatarMoedaBrl(criativosSemCampanha.valor)}) trazem o código de um anúncio no utm_content, mas nenhuma campanha ligada: aparecem só aqui, no criativo, e não na tabela por campanha.
        </Text>
      ) : null}
    </section>
  );
};
