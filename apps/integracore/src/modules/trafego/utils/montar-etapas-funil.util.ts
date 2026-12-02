import { type EtapaResultadoFunil } from 'src/modules/trafego/types/etapa-resultado-funil';

type Entrada = {
  gasto: number;
  impressoes: number;
  cliques: number;
  visitas: number;
  leads: number;
  checkouts: number;
  vendas: number;
};

const ETAPAS: Array<{ chave: keyof Omit<Entrada, 'gasto'>; nome: string; unidade: string; opcional?: boolean }> = [
  { chave: 'impressoes', nome: 'Impressões', unidade: 'impressão' },
  { chave: 'cliques', nome: 'Cliques', unidade: 'clique' },
  { chave: 'visitas', nome: 'Visitas na página', unidade: 'visita', opcional: true },
  { chave: 'leads', nome: 'Leads', unidade: 'lead' },
  { chave: 'checkouts', nome: 'Iniciou checkout', unidade: 'checkout' },
  { chave: 'vendas', nome: 'Vendas aprovadas', unidade: 'venda' },
];

// Etapas do funil em ordem, com a conversão em relação à etapa anterior e o custo por unidade.
// "Visitas" só aparece quando há dado (pixel ou landing page view do Meta); sem ela, cliques → leads.
export const montarEtapasFunil = (entrada: Entrada): EtapaResultadoFunil[] => {
  const etapas = ETAPAS.filter((etapa) => !etapa.opcional || entrada[etapa.chave] > 0);

  return etapas.map((etapa, indice) => {
    const quantidade = entrada[etapa.chave];
    const anterior = indice > 0 ? entrada[etapas[indice - 1].chave] : null;

    return {
      nome: etapa.nome,
      unidade: etapa.unidade,
      quantidade,
      conversao: anterior !== null && anterior > 0 ? (quantidade / anterior) * 100 : null,
      custoPorUnidade: quantidade > 0 && entrada.gasto > 0 ? entrada.gasto / quantidade : null,
    };
  });
};
