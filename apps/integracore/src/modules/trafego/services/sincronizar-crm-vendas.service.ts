import { executarGraphql } from 'src/modules/trafego/services/executar-graphql.service';
import { listarCampanhas } from 'src/modules/trafego/services/listar-campanhas.service';
import { listarTodos } from 'src/modules/trafego/services/listar-todos.service';
import { obterOuCriarPessoa, recalcularPessoa } from 'src/modules/trafego/services/pessoas-crm.service';
import { agruparVendasPorEmail } from 'src/modules/trafego/utils/agrupar-vendas-por-email.util';

const LIGAR_VENDA = `mutation LigarVendaPessoa($id: UUID!, $data: VendaUpdateInput!) {
  updateVenda(id: $id, data: $data) { id }
}`;

// Liga cada venda à pessoa do mesmo e-mail (criando a pessoa se precisar) e recalcula a etapa de quem mudou.
// Com `ids`, olha só essas vendas (evento de banco); sem, todas as vendas ainda sem pessoa (cron).
export const sincronizarCrmVendas = async (
  ids?: string[],
): Promise<{ verificadas: number; ligadas: number; pessoasCriadas: number; pessoasAtualizadas: number }> => {
  if (ids && ids.length === 0) {
    return { verificadas: 0, ligadas: 0, pessoasCriadas: 0, pessoasAtualizadas: 0 };
  }

  const vendas = await listarTodos({
    plural: 'vendas',
    tipoFiltro: 'VendaFilterInput',
    campos: 'id pessoaId clienteNome clienteTelefone clienteEmail { primaryEmail }',
    filtro: ids ? { id: { in: ids } } : { pessoaId: { is: 'NULL' } },
  });

  const afetadas = new Set<string>(
    vendas.map((venda) => venda.pessoaId).filter((id): id is string => Boolean(id)),
  );
  let ligadas = 0;
  let pessoasCriadas = 0;

  for (const grupo of agruparVendasPorEmail(vendas)) {
    const { pessoa, criada } = await obterOuCriarPessoa(grupo);

    pessoasCriadas += criada ? 1 : 0;
    afetadas.add(pessoa.id);

    for (const vendaId of grupo.vendaIds) {
      await executarGraphql(LIGAR_VENDA, { id: vendaId, data: { pessoaId: pessoa.id } });
      ligadas += 1;
    }
  }

  let pessoasAtualizadas = 0;

  if (afetadas.size > 0) {
    const campanhas = await listarCampanhas();

    for (const pessoaId of afetadas) {
      const { atualizada } = await recalcularPessoa({ pessoaId, campanhas });

      pessoasAtualizadas += atualizada ? 1 : 0;
    }
  }

  return { verificadas: vendas.length, ligadas, pessoasCriadas, pessoasAtualizadas };
};
