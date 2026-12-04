import { type LinhaPainelCampanha } from 'src/modules/trafego/types/linha-painel-campanha';
import { type ResultadoAquisicao } from 'src/modules/trafego/types/resultado-aquisicao';

// Linha da tabela "Por campanha": métricas das plataformas + resultado de aquisição (sem renovações).
export type LinhaResultadoCampanha = Omit<LinhaPainelCampanha, 'receita' | 'vendas'> & {
  resultado: ResultadoAquisicao;
  // true quando a plataforma da campanha é Meta, Google ou TikTok Ads: só essas linhas somam no "total de anúncio".
  deAnuncio?: boolean;
  // Linha extra no fim da tabela: vendas com utm_medium pago sem campanha ligada.
  anuncioSemCampanha?: boolean;
};
