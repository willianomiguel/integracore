// Métrica diária de um anúncio do Meta (gasto em reais).
export type LinhaAnuncio = {
  idAnuncio: string;
  anuncio: string | null;
  conjunto: string | null;
  campanhaId: string | null;
  impressoes: number;
  cliques: number;
  leads: number;
  gasto: number;
};
