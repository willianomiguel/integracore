import { STATUS_VENDA_APROVADA } from 'src/modules/trafego/constants/trafego-constantes';
import { type ReceitaCampanha } from 'src/modules/trafego/types/receita-campanha';
import { type VendaResumo } from 'src/modules/trafego/types/venda-resumo';
import { ehAquisicao } from 'src/modules/trafego/utils/classificar-tipo-cobranca.util';

// Soma receita e quantidade das vendas APROVADAS de aquisição ligadas a cada campanha
// (renovação e upgrade ficam de fora: são receita recorrente, não retorno do anúncio).
export const somarReceitaPorCampanha = (
  vendas: VendaResumo[],
): Record<string, ReceitaCampanha> => {
  const resultado: Record<string, ReceitaCampanha> = {};

  for (const venda of vendas) {
    if (!venda.campanhaId || venda.status !== STATUS_VENDA_APROVADA || !ehAquisicao(venda)) {
      continue;
    }

    const atual = (resultado[venda.campanhaId] ??= { receita: 0, vendas: 0 });

    atual.receita += venda.valor || 0;
    atual.vendas += 1;
  }

  return resultado;
};
