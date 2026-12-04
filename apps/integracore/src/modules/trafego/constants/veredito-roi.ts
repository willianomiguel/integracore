import { type VereditoRoi } from 'src/modules/trafego/types/resultado-aquisicao';

export type CorVeredito = 'green' | 'red' | 'orange' | 'gray';

// Texto para leigo e cor de cada veredito.
export const VEREDITO_ROI: Record<VereditoRoi, { rotulo: string; cor: CorVeredito; explicacao: string }> = {
  LUCRO: {
    rotulo: 'Dando lucro',
    cor: 'green',
    explicacao: 'O que sobrou das vendas novas (já sem taxas e repasses) é maior que o gasto.',
  },
  PREJUIZO: {
    rotulo: 'No prejuízo',
    cor: 'red',
    explicacao: 'O que sobrou das vendas novas (já sem taxas e repasses) é menor que o gasto.',
  },
  EMPATE: {
    rotulo: 'Empatou',
    cor: 'gray',
    explicacao: 'O que sobrou das vendas novas é igual ao gasto: nem lucro nem prejuízo.',
  },
  SEM_VENDAS: {
    rotulo: 'Sem vendas ainda',
    cor: 'orange',
    explicacao: 'Tem gasto, mas nenhuma venda nova ligada a ele no período.',
  },
  SEM_GASTO: {
    rotulo: 'Sem gasto',
    cor: 'gray',
    explicacao: 'Sem gasto registrado no período: não dá para calcular o retorno.',
  },
};
