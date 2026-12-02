import { type ResumoExecutivo } from 'src/modules/trafego/types/resumo-executivo';
import { type VendaExecutivo } from 'src/modules/trafego/types/venda-executivo';
import { contarNoPeriodo } from 'src/modules/trafego/utils/contar-no-periodo.util';

const PAGAS = new Set(['APROVADA', 'REEMBOLSADA', 'CHARGEBACK']);
const DEVOLVIDAS = new Set(['REEMBOLSADA', 'CHARGEBACK']);

const centavos = (reais: number | null | undefined): number => Math.round((reais ?? 0) * 100);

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
  const noPeriodo = vendas.filter(
    (venda) => venda.status !== null && contarNoPeriodo([venda.dataEvento], inicio, fim) === 1,
  );
  const pagas = noPeriodo.filter((venda) => PAGAS.has(venda.status as string));
  const aprovadas = noPeriodo.filter((venda) => venda.status === 'APROVADA');
  const devolvidas = noPeriodo.filter((venda) => DEVOLVIDAS.has(venda.status as string));

  const faturamento = pagas.reduce((soma, venda) => soma + centavos(venda.valor), 0);
  const faturamentoAprovado = aprovadas.reduce((soma, venda) => soma + centavos(venda.valor), 0);
  const liquido = aprovadas.reduce(
    (soma, venda) =>
      soma +
      (venda.valorLiquido !== null
        ? centavos(venda.valorLiquido)
        : centavos(venda.valor) - centavos(venda.taxaGateway)),
    0,
  );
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
