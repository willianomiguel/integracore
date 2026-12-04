import { useMemo, useState, type CSSProperties } from 'react';
import { Tag } from 'integra-ui/primitives/data-display';
import { Button } from 'integra-ui/primitives/input';
import { Text } from 'integra-ui/primitives/typography';
import { useTheme } from 'integra-ui/theme';

import { TabelaRolavel } from 'src/modules/shared/components/tabela-rolavel';
import { Titulo } from 'src/modules/shared/components/titulo';
import { type VendaExecutivo } from 'src/modules/trafego/types/venda-executivo';
import { dataNoFuso } from 'src/modules/trafego/utils/data-no-fuso.util';
import {
  detalharFaturamento,
  rotuloGateway,
  vendasDoFaturamento,
  type AgrupamentoFaturamento,
} from 'src/modules/trafego/utils/detalhar-faturamento.util';
import { formatarMoedaBrl } from 'src/modules/trafego/utils/formatar-moeda-brl.util';
import { formatarNumero } from 'src/modules/trafego/utils/formatar-numero.util';
import { formatarPercentual } from 'src/modules/trafego/utils/formatar-percentual.util';
import { foiDevolvida, liquidoEmCentavos, semLiquidoInformado } from 'src/modules/trafego/utils/regras-faturamento.util';

const AGRUPAMENTOS: Array<{ valor: AgrupamentoFaturamento; rotulo: string; coluna: string }> = [
  { valor: 'tipo', rotulo: 'Anúncio / orgânico', coluna: 'Anúncio / orgânico' },
  { valor: 'cobranca', rotulo: 'Compra nova / renovação', coluna: 'Tipo de cobrança' },
  { valor: 'origem', rotulo: 'Origem', coluna: 'Origem' },
  { valor: 'campanha', rotulo: 'Campanha', coluna: 'Campanha' },
  { valor: 'produto', rotulo: 'Produto', coluna: 'Produto' },
  { valor: 'gateway', rotulo: 'Onde foi pago', coluna: 'Onde foi pago' },
];

const LIMITE_LISTA = 200;

const TIPO_COBRANCA: Record<string, string> = {
  NOVA_COMPRA: 'Compra nova',
  RENOVACAO: 'Renovação',
  UPGRADE: 'Upgrade',
};

const STATUS: Record<string, { rotulo: string; cor: 'green' | 'purple' | 'pink' }> = {
  APROVADA: { rotulo: 'Aprovada', cor: 'green' },
  REEMBOLSADA: { rotulo: 'Reembolsada', cor: 'purple' },
  CHARGEBACK: { rotulo: 'Chargeback', cor: 'pink' },
};

const dataCurta = (instante: string | null): string => {
  if (!instante) return '—';

  const data = new Date(instante);

  return Number.isNaN(data.getTime()) ? '—' : dataNoFuso(data).split('-').reverse().join('/');
};

// "De onde veio o faturamento": abre o cartão Faturamento por origem, campanha, produto ou
// gateway e lista as vendas que o compõem. Mesmas regras do cartão (a soma sempre bate).
export const OrigemFaturamento = ({
  vendas,
  inicio,
  fim,
  nomeCampanha,
  plataformaPorCampanha,
}: {
  vendas: VendaExecutivo[];
  inicio: string;
  fim: string;
  nomeCampanha: Record<string, string | null>;
  plataformaPorCampanha: Record<string, string | null>;
}) => {
  const theme = useTheme();
  const [agrupamento, setAgrupamento] = useState<AgrupamentoFaturamento>('origem');

  const linhas = useMemo(
    () => detalharFaturamento({ vendas, inicio, fim, agrupamento, nomeCampanha, plataformaPorCampanha }),
    [vendas, inicio, fim, agrupamento, nomeCampanha, plataformaPorCampanha],
  );
  const lista = useMemo(() => vendasDoFaturamento(vendas, inicio, fim), [vendas, inicio, fim]);
  const coluna = AGRUPAMENTOS.find((item) => item.valor === agrupamento)?.coluna ?? '';

  const estilos = {
    secao: { display: 'flex', flexDirection: 'column', gap: theme.spacing[3], minWidth: 0 },
    acoes: { display: 'flex', flexWrap: 'wrap', gap: theme.spacing[2] },
    tabelaWrapper: {
      border: `1px solid ${theme.border.color.light}`,
      borderRadius: theme.border.radius.md,
      overflowX: 'auto',
      background: theme.background.primary,
    },
    tabela: { borderCollapse: 'collapse', fontSize: theme.font.size.sm, width: '100%' },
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
    texto: {
      maxWidth: '260px',
      overflow: 'hidden',
      textAlign: 'left',
      textOverflow: 'ellipsis',
    },
    barra: {
      background: theme.background.tertiary,
      borderRadius: theme.border.radius.sm,
      height: '6px',
      marginTop: theme.spacing[1],
      overflow: 'hidden',
      width: '100%',
    },
    total: { fontWeight: theme.font.weight.semiBold },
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
  } satisfies Record<string, CSSProperties>;

  const totais = linhas.reduce(
    (soma, linha) => ({
      quantidade: soma.quantidade + linha.quantidade,
      faturamento: soma.faturamento + Math.round(linha.faturamento * 100),
      devolvido: soma.devolvido + Math.round(linha.devolvido * 100),
      liquido: soma.liquido + Math.round(linha.receitaLiquida * 100),
    }),
    { quantidade: 0, faturamento: 0, devolvido: 0, liquido: 0 },
  );

  return (
    <section style={estilos.secao} aria-label="De onde veio o faturamento">
      <Titulo
        nivel="secao"
        titulo="De onde veio o faturamento"
        descricao="As mesmas vendas do cartão Faturamento, separadas. O total de cada visão bate com os cartões acima."
        acoes={
          <div style={estilos.acoes} role="group" aria-label="Separar o faturamento por">
            {AGRUPAMENTOS.map((item) => (
              <Button
                key={item.valor}
                size="sm"
                variant={item.valor === agrupamento ? 'solid' : 'outline'}
                onClick={() => setAgrupamento(item.valor)}
                aria-pressed={item.valor === agrupamento}
              >
                {item.rotulo}
              </Button>
            ))}
          </div>
        }
      />

      {linhas.length === 0 ? (
        <Text size="sm" color="tertiary">
          Nenhuma venda paga no período.
        </Text>
      ) : (
        <>
          <TabelaRolavel rotulo={`Faturamento por ${coluna.toLowerCase()}`}>
            <table style={{ ...estilos.tabela, minWidth: '720px' }}>
              <caption style={estilos.oculto}>Faturamento separado por {coluna.toLowerCase()}</caption>
              <thead>
                <tr>
                  <th scope="col" style={{ ...estilos.th, textAlign: 'left' }}>{coluna}</th>
                  <th scope="col" style={estilos.th}>Vendas</th>
                  <th scope="col" style={estilos.th}>Faturamento</th>
                  <th scope="col" style={estilos.th}>% do faturamento</th>
                  <th scope="col" style={estilos.th}>Devolvido</th>
                  <th scope="col" style={estilos.th}>Receita líquida</th>
                </tr>
              </thead>
              <tbody>
                {linhas.map((linha) => (
                  <tr key={linha.chave}>
                    <th
                      scope="row"
                      style={{
                        ...estilos.td,
                        ...estilos.texto,
                        color: linha.semInformacao ? theme.font.color.secondary : undefined,
                        fontStyle: linha.semInformacao ? 'italic' : undefined,
                        fontWeight: theme.font.weight.regular,
                      }}
                      title={linha.rotulo}
                    >
                      {linha.rotulo}
                    </th>
                    <td style={estilos.td}>{formatarNumero(linha.quantidade)}</td>
                    <td style={estilos.td}>{formatarMoedaBrl(linha.faturamento)}</td>
                    <td style={{ ...estilos.td, minWidth: '120px' }}>
                      {formatarPercentual(linha.parte * 100)}
                      <div style={estilos.barra} aria-hidden>
                        <div style={{ background: theme.color.blue, height: '100%', width: `${linha.parte * 100}%` }} />
                      </div>
                    </td>
                    <td style={estilos.td}>{linha.devolvido > 0 ? formatarMoedaBrl(linha.devolvido) : '—'}</td>
                    <td style={estilos.td}>{formatarMoedaBrl(linha.receitaLiquida)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row" style={{ ...estilos.td, ...estilos.total, textAlign: 'left' }}>Total</th>
                  <td style={{ ...estilos.td, ...estilos.total }}>{formatarNumero(totais.quantidade)}</td>
                  <td style={{ ...estilos.td, ...estilos.total }}>{formatarMoedaBrl(totais.faturamento / 100)}</td>
                  <td style={{ ...estilos.td, ...estilos.total }}>100%</td>
                  <td style={{ ...estilos.td, ...estilos.total }}>{formatarMoedaBrl(totais.devolvido / 100)}</td>
                  <td style={{ ...estilos.td, ...estilos.total }}>{formatarMoedaBrl(totais.liquido / 100)}</td>
                </tr>
              </tfoot>
            </table>
          </TabelaRolavel>

          <Titulo
            nivel="secao"
            titulo="Vendas do período"
            descricao={
              lista.length > LIMITE_LISTA
                ? `Mostrando as ${formatarNumero(LIMITE_LISTA)} mais recentes de ${formatarNumero(lista.length)}. A lista completa está em Vendas, filtrando pela data.`
                : `${formatarNumero(lista.length)} ${lista.length === 1 ? 'venda paga' : 'vendas pagas'}, das mais recentes para as mais antigas.`
            }
          />
          <TabelaRolavel rotulo="Lista de vendas do período">
            <table style={{ ...estilos.tabela, minWidth: '1060px' }}>
              <caption style={estilos.oculto}>Vendas pagas do período</caption>
              <thead>
                <tr>
                  <th scope="col" style={{ ...estilos.th, textAlign: 'left' }}>Cliente</th>
                  <th scope="col" style={estilos.th}>Valor</th>
                  <th scope="col" style={{ ...estilos.th, textAlign: 'left' }}>Status</th>
                  <th scope="col" style={estilos.th}>Receita líquida</th>
                  <th scope="col" style={{ ...estilos.th, textAlign: 'left' }}>Data</th>
                  <th scope="col" style={{ ...estilos.th, textAlign: 'left' }}>Produto</th>
                  <th scope="col" style={{ ...estilos.th, textAlign: 'left' }}>Onde foi pago</th>
                  <th scope="col" style={{ ...estilos.th, textAlign: 'left' }}>Origem · campanha</th>
                  <th scope="col" style={{ ...estilos.th, textAlign: 'left' }}>Tipo</th>
                  <th scope="col" style={estilos.th}>Repasses</th>
                </tr>
              </thead>
              <tbody>
                {lista.slice(0, LIMITE_LISTA).map((venda, indice) => {
                  const status = STATUS[venda.status ?? ''];
                  const cliente = venda.clienteNome?.trim() || venda.clienteEmail?.trim() || '—';
                  const campanha =
                    (venda.campanhaId ? nomeCampanha[venda.campanhaId] : null) ?? venda.utmCampaign?.trim() ?? '';
                  const origem = [venda.utmSource?.trim(), campanha].filter(Boolean).join(' · ');
                  const celulaTexto: CSSProperties = { ...estilos.td, ...estilos.texto, maxWidth: '200px' };

                  return (
                    <tr key={venda.id ?? `venda-${indice}`}>
                      <td style={celulaTexto} title={cliente}>{cliente}</td>
                      <td style={estilos.td}>{formatarMoedaBrl(venda.valor)}</td>
                      <td style={{ ...estilos.td, textAlign: 'left' }}>
                        {status ? <Tag color={status.cor}>{status.rotulo}</Tag> : venda.status}
                      </td>
                      <td style={estilos.td}>
                        {venda.status === 'APROVADA' && !semLiquidoInformado(venda) ? (
                          formatarMoedaBrl(liquidoEmCentavos(venda) / 100)
                        ) : (
                          <span title={foiDevolvida(venda) ? 'Devolvida: fora da receita líquida' : 'Líquido não informado'}>—</span>
                        )}
                      </td>
                      <td style={{ ...estilos.td, textAlign: 'left' }}>{dataCurta(venda.dataEvento)}</td>
                      <td style={celulaTexto} title={venda.descricao ?? ''}>{venda.descricao?.trim() || '—'}</td>
                      <td style={{ ...estilos.td, textAlign: 'left' }}>{rotuloGateway(venda.gateway) ?? '—'}</td>
                      <td style={{ ...celulaTexto, maxWidth: '240px' }} title={origem}>{origem || '—'}</td>
                      <td style={{ ...estilos.td, textAlign: 'left' }}>
                        {TIPO_COBRANCA[venda.tipoCobranca ?? ''] ?? 'Compra nova (sem tipo)'}
                      </td>
                      <td style={estilos.td}>
                        {venda.valorRepasses === null || venda.valorRepasses === undefined ? '—' : formatarMoedaBrl(venda.valorRepasses)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </TabelaRolavel>
        </>
      )}
    </section>
  );
};
