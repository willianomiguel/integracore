import { type DadosVendaRegistro } from 'src/modules/vendas/types/dados-venda-registro';
import { type Repasse } from 'src/modules/vendas/types/repasse';
import { normalizarEventoHubla } from 'src/modules/vendas/utils/normalizar-evento-hubla.util';
import { resumirDivisaoRepasses } from 'src/modules/vendas/utils/resumir-divisao-repasses.util';
import { reaisParaMicros } from 'src/modules/vendas/utils/reais-para-micros.util';

export const TIPO_EVENTO_BACKFILL_HUBLA = 'invoice.payment_succeeded';

type VendaAtual = {
  idExterno: string;
  repasses?: unknown;
  valorRepasses?: { amountMicros?: number | string | null } | null;
  tipoCobranca?: string | null;
  idAssinatura?: string | null;
  divisaoResumo?: string | null;
};

export type DadosBackfillRepasses = Pick<
  DadosVendaRegistro,
  'repasses' | 'valorRepasses' | 'tipoCobranca' | 'idAssinatura' | 'divisaoResumo'
>;

export type PlanoBackfillRepasses =
  | { acao: 'PREENCHER'; dados: DadosBackfillRepasses }
  | { acao: 'PULAR'; motivo: 'JA_PREENCHIDA' | 'SEM_EVENTO' | 'EVENTO_INVALIDO' | 'SEM_RECEBEDORES' };

const repassesVazio = (repasses: unknown) => repasses === null || repasses === undefined || (Array.isArray(repasses) && repasses.length === 0);

const textoVazio = (texto: string | null | undefined) => texto === null || texto === undefined || texto === '';

const valorVazio = (valor: VendaAtual['valorRepasses']) =>
  valor === null || valor === undefined || valor.amountMicros === null || valor.amountMicros === undefined;

// Estado atual (relido antes de gravar) dos campos que o backfill preenche.
type EstadoRelido = {
  repasses?: unknown;
  valorRepasses?: { amountMicros?: number | string | null } | null;
  tipoCobranca?: string | null;
  idAssinatura?: string | null;
  divisaoResumo?: string | null;
};

// Tira do plano os campos que um webhook gravou entre a leitura da página e a gravação; os demais continuam.
// Devolve null quando não sobrou nada a gravar.
export const removerCamposJaGravados = (
  dados: DadosBackfillRepasses,
  atual: EstadoRelido | null | undefined,
): DadosBackfillRepasses | null => {
  const restante: DadosBackfillRepasses = { ...dados };

  if (!repassesVazio(atual?.repasses)) delete restante.repasses;
  if (!valorVazio(atual?.valorRepasses)) delete restante.valorRepasses;
  if (!textoVazio(atual?.divisaoResumo)) delete restante.divisaoResumo;
  if (atual?.tipoCobranca !== null && atual?.tipoCobranca !== undefined) delete restante.tipoCobranca;
  if (atual?.idAssinatura !== null && atual?.idAssinatura !== undefined && atual.idAssinatura !== '') {
    delete restante.idAssinatura;
  }

  return Object.keys(restante).length === 0 ? null : restante;
};

// Orçamento de tempo de uma execução (a função tem timeout de 300 s): para ao passar do limite.
export const ORCAMENTO_BACKFILL_MS = 240_000;

export const orcamentoEsgotado = (inicioMs: number, agoraMs: number, limiteMs = ORCAMENTO_BACKFILL_MS): boolean =>
  agoraMs - inicioMs >= limiteMs;

// Núcleo puro do backfill: dado o estado atual da venda e o payload bruto do evento aprovado mais recente,
// decide o que preencher. Só mexe em campo vazio de repasses/valorRepasses/tipoCobranca; nunca em status, valor ou líquido.
export const planejarBackfillRepassesHubla = ({
  venda,
  payload,
}: {
  venda: VendaAtual;
  payload: unknown;
}): PlanoBackfillRepasses => {
  const precisaRepasses = repassesVazio(venda.repasses);
  const precisaValor = valorVazio(venda.valorRepasses);
  const precisaTipo = venda.tipoCobranca === null || venda.tipoCobranca === undefined;
  const precisaResumo = textoVazio(venda.divisaoResumo);
  const precisaAssinatura = venda.idAssinatura === null || venda.idAssinatura === undefined || venda.idAssinatura === '';

  if (!precisaRepasses && !precisaValor && !precisaTipo && !precisaAssinatura && !precisaResumo) {
    return { acao: 'PULAR', motivo: 'JA_PREENCHIDA' };
  }

  if (payload === null || payload === undefined) {
    return { acao: 'PULAR', motivo: 'SEM_EVENTO' };
  }

  const normalizado = normalizarEventoHubla(payload);

  if (
    normalizado.tipo !== 'VENDA' ||
    normalizado.tipoEvento !== TIPO_EVENTO_BACKFILL_HUBLA ||
    normalizado.venda.idExterno !== venda.idExterno
  ) {
    return { acao: 'PULAR', motivo: 'EVENTO_INVALIDO' };
  }

  const repasses: Repasse[] | null | undefined = normalizado.venda.repasses;
  const soma = normalizado.venda.valorRepasses;
  const temRecebedores = Boolean(repasses && repasses.length > 0 && soma !== null && soma !== undefined);
  const tipo = normalizado.venda.tipoCobranca ?? null;
  const resumo = resumirDivisaoRepasses(repasses);
  const idAssinatura = normalizado.venda.idAssinatura ?? null;
  const dados: DadosBackfillRepasses = {
    ...(precisaRepasses && temRecebedores && repasses ? { repasses } : {}),
    ...(precisaValor && temRecebedores && soma !== null && soma !== undefined
      ? { valorRepasses: { amountMicros: reaisParaMicros(soma), currencyCode: normalizado.venda.moeda ?? 'BRL' } }
      : {}),
    ...(precisaResumo && resumo !== null ? { divisaoResumo: resumo } : {}),
    ...(precisaTipo && tipo !== null ? { tipoCobranca: tipo } : {}),
    ...(precisaAssinatura && idAssinatura !== null ? { idAssinatura } : {}),
  };

  if (Object.keys(dados).length === 0) {
    // Repasses já gravados e o evento não informa o tipo: nada a fazer nesta venda.
    return { acao: 'PULAR', motivo: precisaRepasses || precisaValor || precisaResumo ? 'SEM_RECEBEDORES' : 'JA_PREENCHIDA' };
  }

  return { acao: 'PREENCHER', dados };
};
