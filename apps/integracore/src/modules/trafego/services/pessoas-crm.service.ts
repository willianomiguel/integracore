import { executarGraphql } from 'src/modules/trafego/services/executar-graphql.service';
import { listarTodos } from 'src/modules/trafego/services/listar-todos.service';
import { type CampanhaResumo } from 'src/modules/trafego/types/campanha-resumo';
import { type PessoaCrm } from 'src/modules/trafego/types/pessoa-crm';
import { type ToquePessoa } from 'src/modules/trafego/types/toque-pessoa';
import {
  CAMPOS_PESSOA_CRM,
  mapearNoPessoaCrm,
} from 'src/modules/trafego/utils/mapear-no-pessoa-crm.util';
import { montarDadosNovaPessoa } from 'src/modules/trafego/utils/montar-dados-nova-pessoa.util';
import { planejarAtualizacaoPessoa } from 'src/modules/trafego/utils/planejar-atualizacao-pessoa.util';

const texto = (valor: unknown): string | null => (typeof valor === 'string' && valor !== '' ? valor : null);

export const buscarPessoaPorEmail = async (email: string): Promise<PessoaCrm | null> => {
  const [no] = await listarTodos({
    plural: 'people',
    tipoFiltro: 'PersonFilterInput',
    campos: CAMPOS_PESSOA_CRM,
    filtro: { emails: { primaryEmail: { eq: email } } },
    limite: 1,
  });

  return no ? mapearNoPessoaCrm(no) : null;
};

const buscarPessoaPorId = async (id: string): Promise<PessoaCrm | null> => {
  const [no] = await listarTodos({
    plural: 'people',
    tipoFiltro: 'PersonFilterInput',
    campos: CAMPOS_PESSOA_CRM,
    filtro: { id: { eq: id } },
    limite: 1,
  });

  return no ? mapearNoPessoaCrm(no) : null;
};

const criar = (dados: Record<string, unknown>) =>
  executarGraphql<{ createPerson?: { id: string } }>(
    `mutation CriarPessoa($data: PersonCreateInput!) { createPerson(data: $data) { id } }`,
    { data: dados },
  );

// Acha a pessoa pelo e-mail ou cria. Se outra execução criou no meio do caminho (e-mail é único), relê.
export const obterOuCriarPessoa = async ({
  email,
  nome,
  telefone,
}: {
  email: string;
  nome: string | null;
  telefone: string | null;
}): Promise<{ pessoa: PessoaCrm; criada: boolean }> => {
  const existente = await buscarPessoaPorEmail(email);

  if (existente) {
    return { pessoa: existente, criada: false };
  }

  const dados = montarDadosNovaPessoa({ email, nome, telefone });

  try {
    let resposta;

    try {
      resposta = await criar(dados);
    } catch (erro) {
      if (!('phones' in dados)) throw erro;
      // Telefone recusado pela validação do motor: cria sem ele.
      resposta = await criar(
        Object.fromEntries(Object.entries(dados).filter(([campo]) => campo !== 'phones')),
      );
    }

    const id = resposta.createPerson?.id;

    if (!id) {
      throw new Error('O IntegraCore não devolveu a pessoa criada');
    }

    return {
      pessoa: mapearNoPessoaCrm({ id }),
      criada: true,
    };
  } catch (erro) {
    const outra = await buscarPessoaPorEmail(email);

    if (outra) {
      return { pessoa: outra, criada: false };
    }

    throw erro;
  }
};

// Relê as cobranças ligadas à pessoa, soma os contatos extras (ex.: lead recebido agora) e grava só o que mudou.
export const recalcularPessoa = async ({
  pessoaId,
  toquesExtras = [],
  campanhas,
}: {
  pessoaId: string;
  toquesExtras?: ToquePessoa[];
  campanhas: CampanhaResumo[];
}): Promise<{ atualizada: boolean; etapa: string | null }> => {
  const atual = await buscarPessoaPorId(pessoaId);

  if (!atual) {
    return { atualizada: false, etapa: null };
  }

  const vendas = await listarTodos({
    plural: 'vendas',
    tipoFiltro: 'VendaFilterInput',
    campos: 'status dataEvento createdAt utmSource utmMedium utmCampaign utmContent',
    filtro: { pessoaId: { eq: pessoaId } },
  });

  const toquesVendas: ToquePessoa[] = vendas.map((venda) => ({
    tipo: 'VENDA',
    data: texto(venda.dataEvento) ?? texto(venda.createdAt),
    utm: {
      source: texto(venda.utmSource),
      medium: texto(venda.utmMedium),
      campaign: texto(venda.utmCampaign),
      content: texto(venda.utmContent),
    },
  }));

  const plano = planejarAtualizacaoPessoa({
    atual,
    toques: [...toquesVendas, ...toquesExtras],
    vendas: vendas.map((venda) => ({
      status: texto(venda.status),
      dataEvento: texto(venda.dataEvento) ?? texto(venda.createdAt),
    })),
    campanhas,
  });

  if (Object.keys(plano).length === 0) {
    return { atualizada: false, etapa: atual.etapaFunil };
  }

  await executarGraphql(
    `mutation AtualizarPessoa($id: UUID!, $data: PersonUpdateInput!) { updatePerson(id: $id, data: $data) { id } }`,
    { id: pessoaId, data: plano },
  );

  return { atualizada: true, etapa: (plano.etapaFunil as string | undefined) ?? atual.etapaFunil };
};
