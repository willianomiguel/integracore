import { type TipoCobranca } from 'src/modules/vendas/types/tipo-cobranca';
import { type ObjetoJson } from 'src/modules/vendas/types/objeto-json';
import { type Repasse } from 'src/modules/vendas/types/repasse';
import { type ResultadoNormalizacao } from 'src/modules/vendas/types/resultado-normalizacao';
import { type VendaStatus } from 'src/modules/vendas/types/venda-status';
import { ehObjetoJson } from 'src/modules/vendas/utils/eh-objeto-json.util';
import { lerDataIso } from 'src/modules/vendas/utils/ler-data-iso.util';
import { lerNumero } from 'src/modules/vendas/utils/ler-numero.util';
import { lerObjeto } from 'src/modules/vendas/utils/ler-objeto.util';
import { lerTexto } from 'src/modules/vendas/utils/ler-texto.util';
import { resumirDivisaoRepasses } from 'src/modules/vendas/utils/resumir-divisao-repasses.util';
import { normalizarMetodoPagamento } from 'src/modules/vendas/utils/normalizar-metodo-pagamento.util';

type Mapeamento = { status: VendaStatus; motivo?: string };

// Webhooks v2 da Hubla (https://hubla.gitbook.io/docs/webhooks/eventos/fatura).
const EVENTOS: Record<string, Mapeamento> = {
  'invoice.created': { status: 'PENDENTE' },
  'invoice.payment_succeeded': { status: 'APROVADA' },
  'invoice.payment_failed': { status: 'RECUSADA', motivo: 'Pagamento recusado ou cartão não cobrado no vencimento' },
  'invoice.expired': { status: 'CANCELADA', motivo: 'Fatura venceu sem pagamento (pix ou boleto)' },
  'invoice.refunded': { status: 'REEMBOLSADA', motivo: 'Fatura reembolsada' },
};

const SUFIXO_TIPO_FATURA: Record<string, string> = {
  renewal: 'renovação',
  upgrade: 'upgrade',
};

// invoice.type da Hubla: sell = compra inicial (valor visto em produção); renewal e upgrade vêm da documentação
// da API. standalone (cobrança avulsa sem checkout) e valores desconhecidos ficam sem tipo (null).
const TIPO_COBRANCA_HUBLA: Record<string, TipoCobranca> = {
  sell: 'NOVA_COMPRA',
  renewal: 'RENOVACAO',
  upgrade: 'UPGRADE',
};

const centavosParaReais = (centavos: unknown): number | null => {
  const numero = lerNumero(centavos);

  return numero === null ? null : Math.round(numero) / 100;
};

const lista = (valor: unknown): ObjetoJson[] =>
  Array.isArray(valor) ? valor.filter(ehObjetoJson) : [];

// Soma, em reais, o que os recebedores de um papel levam da fatura (seller = líquido, platform = taxa da Hubla).
// Recebedor com valor inválido (negativo, maior que a fatura, não numérico) não entra na soma.
const somarRecebedores = (recebedores: ObjetoJson[], papel: string, totalFatura: number | null): number | null => {
  const doPapel = recebedores.filter((recebedor) => lerTexto(recebedor.role) === papel);

  if (doPapel.length === 0) {
    return null;
  }

  const centavos = doPapel.reduce(
    (soma, recebedor) => soma + (lerCentavosRecebedor(recebedor.totalCents, totalFatura) ?? 0),
    0,
  );

  return centavos / 100;
};

const ROTULOS_RECEBEDOR: Record<string, string> = {
  seller: 'Você (produtor)',
  platform: 'Hubla (taxa)',
  partner: 'Co-produtor',
  coproducer: 'Co-produtor',
  'co-producer': 'Co-produtor',
  affiliate: 'Afiliado',
};

// Centavos válidos: inteiro finito entre 0 e o total da fatura; fora disso fica sem informação.
const lerCentavosRecebedor = (valor: unknown, totalFatura: number | null): number | null => {
  const numero = lerNumero(valor);

  if (numero === null || numero < 0 || (totalFatura !== null && numero > totalFatura)) {
    return null;
  }

  return Math.round(numero);
};

// Lista toda a divisão do valor (receivers[]: role, name, id, totalCents). Sem recebedores = null.
// O e-mail do recebedor não é guardado (minimização de dado pessoal de terceiros).
const montarRepasses = (recebedores: ObjetoJson[], totalFatura: number | null): Repasse[] | null => {
  if (recebedores.length === 0) {
    return null;
  }

  return recebedores.map((recebedor) => {
    const papel = lerTexto(recebedor.role) ?? 'desconhecido';

    return {
      papel,
      rotulo: Object.prototype.hasOwnProperty.call(ROTULOS_RECEBEDOR, papel) ? ROTULOS_RECEBEDOR[papel] : papel,
      nome: lerTexto(recebedor.name),
      identificador: lerTexto(recebedor.id),
      valorCentavos: lerCentavosRecebedor(recebedor.totalCents, totalFatura),
    };
  });
};

// Soma, em reais, o que foi para recebedores que não são o produtor nem a plataforma.
// Terceiro com valor desconhecido (null) torna a soma desconhecida (null), nunca 0.
const somarRepasses = (repasses: Repasse[] | null): number | null => {
  if (repasses === null) {
    return null;
  }

  const terceiros = repasses.filter((repasse) => repasse.papel !== 'seller' && repasse.papel !== 'platform');

  if (terceiros.some((repasse) => repasse.valorCentavos === null)) {
    return null;
  }

  return terceiros.reduce((soma, repasse) => soma + (repasse.valorCentavos ?? 0), 0) / 100;
};

const statusDoEvento = (tipoEvento: string, corpo: ObjetoJson, fatura: ObjetoJson): Mapeamento | 'IGNORAR' => {
  const mapeamento = EVENTOS[tipoEvento];

  if (mapeamento) {
    return mapeamento;
  }

  if (tipoEvento === 'refund_request.accepted') {
    // Chega duas vezes: com refund.status "pending" (começou) e "accepted" (concluído).
    return lerTexto(lerObjeto(corpo, 'event', 'refund').status) === 'accepted'
      ? { status: 'REEMBOLSADA', motivo: 'Solicitação de reembolso aceita' }
      : 'IGNORAR';
  }

  if (tipoEvento === 'invoice.status_updated') {
    const status = lerTexto(fatura.status);

    if (status === 'chargeback') return { status: 'CHARGEBACK', motivo: 'Contestação perdida (chargeback)' };
    // disputed → paid só gera este evento: a contestação foi ganha e a venda segue aprovada.
    if (status === 'paid') return { status: 'APROVADA' };
  }

  return 'IGNORAR';
};

const dataPaga = (fatura: ObjetoJson): string | null => {
  const pago = lista(fatura.statusAt).find((item) => lerTexto(item.status) === 'paid');

  return lerDataIso(pago?.when) ?? lerDataIso(fatura.saleDate);
};

export const normalizarEventoHubla = (corpo: unknown): ResultadoNormalizacao => {
  const dados = lerObjeto(corpo);
  const evento = lerObjeto(dados, 'event');
  const fatura = lerObjeto(evento, 'invoice');
  const tipoEvento = lerTexto(dados.type) ?? 'desconhecido';
  const idExterno = lerTexto(fatura.id);

  if (idExterno === null) {
    return {
      tipo: 'IGNORADO',
      tipoEvento,
      idExterno: null,
      motivo: `Evento Hubla "${tipoEvento}" sem fatura (event.invoice.id)`,
    };
  }

  const mapeamento = statusDoEvento(tipoEvento, dados, fatura);

  if (mapeamento === 'IGNORAR') {
    return {
      tipo: 'IGNORADO',
      tipoEvento,
      idExterno,
      motivo: `Evento Hubla "${tipoEvento}" não muda a venda`,
    };
  }

  const pagador = lerObjeto(fatura, 'payer');
  const sessao = lerObjeto(fatura, 'paymentSession');
  const utm = lerObjeto(sessao, 'utm');
  const valores = lerObjeto(fatura, 'amount');
  const recebedores = lista(fatura.receivers);
  const produto =
    lerTexto(lerObjeto(evento, 'product').name) ?? lerTexto(lista(evento.products)[0]?.name);
  const tipoFatura = lerTexto(fatura.type)?.toLowerCase() ?? '';
  const sufixo = SUFIXO_TIPO_FATURA[lerTexto(fatura.type) ?? ''];
  const nome = [lerTexto(pagador.firstName), lerTexto(pagador.lastName)].filter(Boolean).join(' ');
  const parcelas = lerNumero(fatura.installments);
  const totalFatura = lerNumero(valores.totalCents);
  const repasses = montarRepasses(recebedores, totalFatura);
  const aprovada = mapeamento.status === 'APROVADA';

  return {
    tipo: 'VENDA',
    tipoEvento,
    venda: {
      gateway: 'HUBLA',
      idExterno,
      status: mapeamento.status,
      moeda: lerTexto(fatura.currency)?.toUpperCase() ?? 'BRL',
      valor: centavosParaReais(valores.totalCents) ?? lerNumero(valores.total),
      valorLiquido: somarRecebedores(recebedores, 'seller', totalFatura),
      taxaGateway: somarRecebedores(recebedores, 'platform', totalFatura),
      valorRepasses: somarRepasses(repasses),
      repasses,
      divisaoResumo: resumirDivisaoRepasses(repasses),
      descricao: produto ? (sufixo ? `${produto} · ${sufixo}` : produto) : null,
      metodoPagamento: normalizarMetodoPagamento(lerTexto(fatura.paymentMethod)),
      parcelas: parcelas === null ? null : Math.round(parcelas),
      clienteNome: nome === '' ? null : nome,
      clienteEmail: lerTexto(pagador.email),
      clienteTelefone: lerTexto(pagador.phone),
      dataEvento: aprovada
        ? (dataPaga(fatura) ?? lerDataIso(fatura.modifiedAt))
        : (lerDataIso(fatura.modifiedAt) ?? lerDataIso(fatura.createdAt)),
      motivoRecusa: mapeamento.motivo ?? null,
      utmSource: lerTexto(utm.source),
      utmMedium: lerTexto(utm.medium),
      utmCampaign: lerTexto(utm.campaign),
      utmContent: lerTexto(utm.content),
      utmTerm: lerTexto(utm.term),
      fbclid: lerTexto(lerObjeto(sessao, 'cookies').fbclid),
      idAssinatura: lerTexto(fatura.subscriptionId),
      tipoCobranca: Object.prototype.hasOwnProperty.call(TIPO_COBRANCA_HUBLA, tipoFatura)
        ? TIPO_COBRANCA_HUBLA[tipoFatura]
        : null,
    },
  };
};
