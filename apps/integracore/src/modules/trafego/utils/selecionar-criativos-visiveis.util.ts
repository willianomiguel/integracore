import { type LinhaCriativoPainel } from 'src/modules/trafego/types/linha-criativo-painel';
import { type CriterioOrdem } from 'src/modules/trafego/utils/resultado-por-campanha-e-criativo.util';

export type CriativosVisiveis = {
  linhas: LinhaCriativoPainel[];
  ocultos: number;
  // Índice (em `linhas`) depois do qual há criativos escondidos no meio da lista; null se nada foi escondido.
  cortePosicao: number | null;
};

// Resumo da tabela quando ela não está aberta por inteiro.
// - "gasto": os `limite` primeiros (quem mais gastou);
// - "lucro": metade do limite no topo (mais lucro) e metade no fim (os que mais perdem), para o prejuízo nunca sumir.
// `todos` mostra a lista completa.
export const selecionarCriativosVisiveis = ({
  linhas,
  limite,
  ordem,
  todos,
}: {
  linhas: LinhaCriativoPainel[];
  limite: number;
  ordem: CriterioOrdem;
  todos: boolean;
}): CriativosVisiveis => {
  if (todos || linhas.length <= limite) return { linhas, ocultos: 0, cortePosicao: null };

  if (ordem === 'gasto') return { linhas: linhas.slice(0, limite), ocultos: linhas.length - limite, cortePosicao: null };

  const fim = Math.floor(limite / 2);
  const inicio = limite - fim;

  return {
    linhas: [...linhas.slice(0, inicio), ...linhas.slice(linhas.length - fim)],
    ocultos: linhas.length - limite,
    cortePosicao: inicio,
  };
};
