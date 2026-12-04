import { type Repasse } from 'src/modules/vendas/types/repasse';
import { formatarMoedaBrl } from 'src/modules/vendas/utils/formatar-moeda-brl.util';

const PAPEIS_SEM_NOME = ['seller', 'platform'];

// Texto simples da divisão do valor, para o dono ler na página da venda:
// "Você (produtor): R$ 500,00 · Hubla (taxa): R$ 100,00 · Co-produtor Fulano: R$ 300,00". Sem recebedores = null.
export const resumirDivisaoRepasses = (repasses: Repasse[] | null | undefined): string | null => {
  if (!repasses || repasses.length === 0) {
    return null;
  }

  return repasses
    .map((repasse) => {
      const rotulo =
        repasse.nome && !PAPEIS_SEM_NOME.includes(repasse.papel) ? `${repasse.rotulo} ${repasse.nome}` : repasse.rotulo;
      const valor =
        repasse.valorCentavos === null ? 'valor não informado' : formatarMoedaBrl(repasse.valorCentavos / 100);

      return `${rotulo}: ${valor}`;
    })
    .join(' · ');
};
