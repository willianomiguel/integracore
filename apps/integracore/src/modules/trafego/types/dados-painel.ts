import { type CampanhaResumo } from 'src/modules/trafego/types/campanha-resumo';
import { type LinhaAnuncio } from 'src/modules/trafego/types/linha-anuncio';
import { type LinhaMetrica } from 'src/modules/trafego/types/linha-metrica';
import { type VendaExecutivo } from 'src/modules/trafego/types/venda-executivo';

export type DadosPainel = {
  campanhas: CampanhaResumo[];
  metricas: LinhaMetrica[];
  // Métricas diárias por anúncio do Meta (tabela "Por criativo"; as vendas vêm de vendasPeriodo, pelo utm_content).
  anuncios: LinhaAnuncio[];
  // Todas as vendas do período e as datas em que pessoas viraram cliente (visão geral).
  vendasPeriodo: VendaExecutivo[];
  datasCliente: Array<string | null>;
  // Motivo quando a visão geral não pôde ser lida (a tela não mostra zeros nesse caso).
  avisoVisaoGeral: string | null;
  // Compras novas (sem limite de data) das assinaturas que renovaram no período: dão campanha e criativo às renovações.
  comprasAssinaturas: VendaExecutivo[];
  avisoAssinaturas: string | null;
};
