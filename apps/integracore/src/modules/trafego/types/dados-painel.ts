import { type CampanhaResumo } from 'src/modules/trafego/types/campanha-resumo';
import { type LinhaAnuncio } from 'src/modules/trafego/types/linha-anuncio';
import { type LinhaMetrica } from 'src/modules/trafego/types/linha-metrica';
import { type VendaExecutivo } from 'src/modules/trafego/types/venda-executivo';
import { type VendaResumo } from 'src/modules/trafego/types/venda-resumo';

export type DadosPainel = {
  campanhas: CampanhaResumo[];
  metricas: LinhaMetrica[];
  vendas: VendaResumo[];
  // Mensagem quando as vendas não puderam ser lidas (ex.: módulo de vendas ainda não instalado).
  avisoVendas: string | null;
  // Métricas diárias por anúncio do Meta e vendas aprovadas com utm_content (tabela "Por anúncio").
  anuncios: LinhaAnuncio[];
  vendasPorConteudo: Array<{ utmContent: string | null; valor: number }>;
  // Todas as vendas do período e as datas em que pessoas viraram cliente (visão geral).
  vendasPeriodo: VendaExecutivo[];
  datasCliente: Array<string | null>;
  // Motivo quando a visão geral não pôde ser lida (a tela não mostra zeros nesse caso).
  avisoVisaoGeral: string | null;
};
