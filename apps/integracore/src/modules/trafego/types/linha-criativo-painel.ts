import { type ResultadoAquisicao } from 'src/modules/trafego/types/resultado-aquisicao';

// Uma linha da tabela "Por criativo" (anúncio): métricas do Meta + resultado de aquisição.
export type LinhaCriativoPainel = {
  idAnuncio: string;
  anuncio: string | null;
  conjunto: string | null;
  campanhaId: string | null;
  impressoes: number;
  cliques: number;
  leads: number;
  resultado: ResultadoAquisicao;
  // Linha "Sem criativo identificado" de uma campanha: vendas (e gasto) que o anúncio não explica.
  semCriativo?: boolean;
};
