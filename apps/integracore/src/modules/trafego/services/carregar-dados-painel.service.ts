import { listarCampanhas } from 'src/modules/trafego/services/listar-campanhas.service';
import { listarTodos } from 'src/modules/trafego/services/listar-todos.service';
import { type DadosPainel } from 'src/modules/trafego/types/dados-painel';
import { type VendaExecutivo } from 'src/modules/trafego/types/venda-executivo';
import { dividirEmLotes } from 'src/modules/trafego/utils/dividir-em-lotes.util';
import { ehReceitaRecorrente } from 'src/modules/trafego/utils/classificar-tipo-cobranca.util';
import { mapearNoMetrica } from 'src/modules/trafego/utils/mapear-no-metrica.util';
import { normalizarRepasses } from 'src/modules/trafego/utils/normalizar-repasses.util';
import { microsParaReais } from 'src/modules/trafego/utils/micros-para-reais.util';

const STATUS_PAGOS = ['APROVADA', 'REEMBOLSADA', 'CHARGEBACK'];

const reaisOuNulo = (moeda: { amountMicros?: number | string | null } | null | undefined): number | null =>
  moeda?.amountMicros === null || moeda?.amountMicros === undefined ? null : microsParaReais(moeda.amountMicros);

// Todas as vendas pagas desde `inicio` (qualquer origem) e quem virou cliente: base da visão geral.
const carregarVisaoGeral = async (inicio: string) => {
  const [vendas, pessoas] = await Promise.all([
    listarTodos({
      plural: 'vendas',
      tipoFiltro: 'VendaFilterInput',
      campos:
        'id status dataEvento descricao gateway clienteNome clienteEmail { primaryEmail } utmSource utmCampaign utmMedium utmContent campanhaId valor { amountMicros } valorLiquido { amountMicros } taxaGateway { amountMicros } valorRepasses { amountMicros } repasses tipoCobranca idAssinatura',
      filtro: { status: { in: STATUS_PAGOS }, dataEvento: { gte: `${inicio}T00:00:00.000-03:00` } },
    }),
    listarTodos({
      plural: 'people',
      tipoFiltro: 'PersonFilterInput',
      campos: 'dataCliente',
      filtro: { dataCliente: { gte: `${inicio}T00:00:00.000-03:00` } },
    }),
  ]);

  return {
    vendasPeriodo: vendas.map((venda) => ({
      status: venda.status ?? null,
      dataEvento: venda.dataEvento ?? null,
      valor: microsParaReais(venda.valor?.amountMicros),
      valorLiquido: reaisOuNulo(venda.valorLiquido),
      taxaGateway: reaisOuNulo(venda.taxaGateway),
      id: venda.id ?? null,
      descricao: venda.descricao ?? null,
      gateway: venda.gateway ?? null,
      clienteNome: venda.clienteNome ?? null,
      clienteEmail: venda.clienteEmail?.primaryEmail ?? null,
      utmSource: venda.utmSource ?? null,
      utmCampaign: venda.utmCampaign ?? null,
      utmMedium: venda.utmMedium ?? null,
      valorRepasses: reaisOuNulo(venda.valorRepasses),
      repasses: normalizarRepasses(venda.repasses),
      campanhaId: venda.campanhaId ?? null,
      utmContent: venda.utmContent ?? null,
      tipoCobranca: venda.tipoCobranca ?? null,
      idAssinatura: venda.idAssinatura ?? null,
    })),
    datasCliente: pessoas.map((pessoa) => pessoa.dataCliente ?? null),
  };
};

const TAMANHO_LOTE_ASSINATURAS = 100;

// Compras novas das assinaturas que têm renovação/upgrade no período, SEM limite de data (a compra pode ser antiga).
// Só os campos necessários. Se falhar, as renovações usam a campanha/utm_content delas mesmas e a tela avisa.
const carregarComprasDasAssinaturas = async (
  vendasPeriodo: VendaExecutivo[],
): Promise<{ compras: VendaExecutivo[]; aviso: string | null }> => {
  const ids = [
    ...new Set(
      vendasPeriodo
        .filter((venda) => ehReceitaRecorrente(venda) && venda.idAssinatura)
        .map((venda) => venda.idAssinatura as string),
    ),
  ];

  if (ids.length === 0) return { compras: [], aviso: null };

  try {
    const lotes = await Promise.all(
      dividirEmLotes(ids, TAMANHO_LOTE_ASSINATURAS).map((lote) =>
        listarTodos({
          plural: 'vendas',
          tipoFiltro: 'VendaFilterInput',
          campos: 'gateway idAssinatura tipoCobranca dataEvento campanhaId utmContent utmMedium',
          filtro: { idAssinatura: { in: lote }, status: { in: STATUS_PAGOS } },
        }),
      ),
    );

    return {
      compras: lotes.flat().map((venda) => ({
        status: null,
        dataEvento: venda.dataEvento ?? null,
        valor: 0,
        valorLiquido: null,
        taxaGateway: null,
        gateway: venda.gateway ?? null,
        idAssinatura: venda.idAssinatura ?? null,
        tipoCobranca: venda.tipoCobranca ?? null,
        campanhaId: venda.campanhaId ?? null,
        utmContent: venda.utmContent ?? null,
        utmMedium: venda.utmMedium ?? null,
      })),
      aviso: null,
    };
  } catch (erro) {
    return {
      compras: [],
      aviso: `Não foi possível ler as compras das assinaturas (${erro instanceof Error ? erro.message : String(erro)}). As renovações usam só a campanha e o criativo que elas mesmas trazem.`,
    };
  }
};

// Lê campanhas, métricas a partir de `inicio` e as vendas pagas do período (por dataEvento): as linhas por campanha
// nascem de campanhas + métricas + essas vendas, sem outra consulta de vendas.
// `tipoCobranca` (NOVA_COMPRA, RENOVACAO, UPGRADE ou vazio) vem da venda; renovação e upgrade não entram no ROI.
export const carregarDadosPainel = async (inicio: string): Promise<DadosPainel> => {
  const [campanhas, metricas] = await Promise.all([
    listarCampanhas(),
    listarTodos({
      plural: 'metricasTrafego',
      tipoFiltro: 'MetricaTrafegoFilterInput',
      campos:
        'data campanhaId origem impressoes cliques visitas leads conversoes gasto { amountMicros } idAnuncio anuncio conjunto',
      filtro: { data: { gte: inicio } },
    }),
  ]);

  const visaoGeral = await carregarVisaoGeral(inicio)
    .then((dados) => ({ ...dados, avisoVisaoGeral: null }))
    .catch((erro: unknown) => ({
      vendasPeriodo: [],
      datasCliente: [],
      avisoVisaoGeral: `Não foi possível ler as vendas e os clientes do período (${erro instanceof Error ? erro.message : String(erro)}).`,
    }));

  const assinaturas = await carregarComprasDasAssinaturas(visaoGeral.vendasPeriodo);

  return {
    campanhas,
    metricas: metricas.map(mapearNoMetrica),
    anuncios: metricas
      .filter((no) => typeof no.idAnuncio === 'string' && no.idAnuncio !== '')
      .map((no) => {
        const linha = mapearNoMetrica(no);

        return {
          idAnuncio: no.idAnuncio as string,
          anuncio: (no.anuncio as string | null) ?? null,
          conjunto: (no.conjunto as string | null) ?? null,
          campanhaId: linha.campanhaId,
          impressoes: linha.impressoes,
          cliques: linha.cliques,
          leads: linha.leads,
          gasto: linha.gasto,
        };
      }),
    ...visaoGeral,
    comprasAssinaturas: assinaturas.compras,
    avisoAssinaturas: assinaturas.aviso,
  };
};
