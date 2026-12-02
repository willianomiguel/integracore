import { type LeadRecebido } from 'src/modules/trafego/types/lead-recebido';

const texto = (valor: unknown): string | null => {
  if (typeof valor !== 'string') {
    return null;
  }

  const limpo = valor.trim();

  return limpo === '' ? null : limpo.slice(0, 500);
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const UM_DIA_MS = 24 * 60 * 60 * 1000;

// Aceita a data enviada só se estiver nas últimas 24 h (atraso de fila); fora disso vale "agora".
// Uma data antiga recuaria para sempre as datas de lead/checkout da pessoa.
const lerData = (valor: unknown, agora: Date): string => {
  const data = typeof valor === 'string' || typeof valor === 'number' ? new Date(valor) : null;
  const ms = data?.getTime() ?? Number.NaN;

  return !Number.isNaN(ms) && ms <= agora.getTime() && ms >= agora.getTime() - UM_DIA_MS
    ? new Date(ms).toISOString()
    : agora.toISOString();
};

// Corpo do endpoint de leads (formato no README do módulo). Aceita utm aninhado ou utm_* soltos.
export const parsearLead = (
  corpo: unknown,
  agora: Date,
): { ok: true; lead: LeadRecebido } | { ok: false; erro: string } => {
  if (typeof corpo !== 'object' || corpo === null || Array.isArray(corpo)) {
    return { ok: false, erro: 'Envie um objeto JSON.' };
  }

  const dados = corpo as Record<string, unknown>;
  const email = texto(dados.email)?.toLowerCase() ?? null;

  if (email === null || !EMAIL.test(email)) {
    return { ok: false, erro: 'Campo "email" obrigatório e válido.' };
  }

  const evento = (texto(dados.evento) ?? 'lead').toLowerCase();

  if (evento !== 'lead' && evento !== 'checkout') {
    return { ok: false, erro: 'Campo "evento" deve ser "lead" ou "checkout".' };
  }

  const utm =
    typeof dados.utm === 'object' && dados.utm !== null ? (dados.utm as Record<string, unknown>) : {};
  const campo = (nome: string) => texto(utm[nome]) ?? texto(dados[`utm_${nome}`]);

  return {
    ok: true,
    lead: {
      email,
      nome: texto(dados.nome),
      telefone: texto(dados.telefone),
      tipo: evento === 'checkout' ? 'CHECKOUT' : 'LEAD',
      data: lerData(dados.data, agora),
      utm: {
        source: campo('source'),
        medium: campo('medium'),
        campaign: campo('campaign'),
        content: campo('content'),
      },
    },
  };
};
