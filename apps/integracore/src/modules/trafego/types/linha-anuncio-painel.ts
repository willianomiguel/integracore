// Uma linha da tabela "Por anúncio" do painel (valores em reais).
export type LinhaAnuncioPainel = {
  idAnuncio: string;
  anuncio: string | null;
  conjunto: string | null;
  campanhaId: string | null;
  impressoes: number;
  cliques: number;
  leads: number;
  gasto: number;
  vendas: number;
  receita: number;
};
