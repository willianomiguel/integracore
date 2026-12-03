import { type ResumoExecutivo } from 'src/modules/trafego/types/resumo-executivo';
import { type VendaExecutivo } from 'src/modules/trafego/types/venda-executivo';
import { contarNoPeriodo } from 'src/modules/trafego/utils/contar-no-periodo.util';
import {
  centavos,
  foiDevolvida,
  foiPaga,
  liquidoEmCentavos,
  vendasNoPeriodo,
} from 'src/modules/trafego/utils/regras-faturamento.util';

// Números da diretoria no período, de TODAS as vendas (não só das ligadas a campanhas).
// Soma em centavos inteiros e só converte para reais no fim.
// - faturamento: vendas pagas (aprovadas, depois reembolsadas ou contestadas);
// - receita líquida: só aprovadas, valor líquido (ou valor − taxa quando o gateway não informa);
// - MER: faturamento das aprovadas ÷ gasto total em anúncios;
// - CAC: gasto total ÷ pessoas que viraram cliente no período.
export const calcularResumoExecutivo = ({
  vendas,
  gasto,
  datasCliente,
  inicio,
  fim,
}: {
  vendas: VendaExecutivo[];
  gasto: number;
  datasCliente: Array<string | null>;
  inicio: string;
  fim: string;
}): ResumoExecutivo => {
  const noPeriodo = vendasNoPeriodo(vendas, inicio, fim);
  const pagas = noPeriodo.filter(foiPaga);
  const aprovadas = noPeriodo.filter((venda) => venda.status === 'APROVADA');
  const devolvidas = noPeriodo.filter(foiDevolvida);

  const faturamento = pagas.reduce((soma, venda) => soma + centavos(venda.valor), 0);
  const faturamentoAprovado = aprovadas.reduce((soma, venda) => soma + centavos(venda.valor), 0);
  const liquido = aprovadas.reduce((soma, venda) => soma + liquidoEmCentavos(venda), 0);
  const devolvido = devolvidas.reduce((soma, venda) => soma + centavos(venda.valor), 0);
  const gastoCentavos = centavos(gasto);
  const novosClientes = contarNoPeriodo(datasCliente, inicio, fim);

  return {
    faturamento: faturamento / 100,
    receitaLiquida: liquido / 100,
    devolvido: devolvido / 100,
    quantidadeDevolvidas: devolvidas.length,
    gasto: gastoCentavos / 100,
    mer: gastoCentavos > 0 ? faturamentoAprovado / gastoCentavos : null,
    novosClientes,
    cac: novosClientes > 0 && gastoCentavos > 0 ? gastoCentavos / novosClientes / 100 : null,
  };
};
