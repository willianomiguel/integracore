// O que a tela "Configurar tráfego" precisa saber. Nunca leva o valor de um token, só se ele está salvo.
export type StatusConfiguracao = {
  urls: { webhookHubla: string; leads: string };
  hubla: { tokenSalvo: boolean; ultimoEvento: string | null };
  meta: { tokenSalvo: boolean; contaSalva: boolean; conta: string | null; ultimaMetrica: string | null };
  leads: { tokenSalvo: boolean; ultimoLead: string | null };
  origem: { vendas30d: number; comOrigem30d: number };
  funis: { funis: number; campanhasComFunil: number };
};

export type EstadoPasso = 'PRONTO' | 'ESPERANDO' | 'FALTA' | 'CONFERIR';

export type PassoConfiguracao = {
  id: 'hubla' | 'meta' | 'leads' | 'anuncios' | 'whatsapp' | 'funil';
  titulo: string;
  estado: EstadoPasso;
  // Uma frase que diz o que está acontecendo agora, em palavras simples.
  situacao: string;
};
