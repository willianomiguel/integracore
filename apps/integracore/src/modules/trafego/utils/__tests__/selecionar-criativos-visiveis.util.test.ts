import { describe, expect, it } from 'vitest';

import { type LinhaCriativoPainel } from 'src/modules/trafego/types/linha-criativo-painel';
import { calcularResultadoAquisicao } from 'src/modules/trafego/utils/calcular-resultado-aquisicao.util';
import { selecionarCriativosVisiveis } from 'src/modules/trafego/utils/selecionar-criativos-visiveis.util';

const linhas: LinhaCriativoPainel[] = Array.from({ length: 30 }, (_, i) => ({
  idAnuncio: String(i),
  anuncio: `a${i}`,
  conjunto: null,
  campanhaId: 'c1',
  impressoes: 0,
  cliques: 0,
  leads: 0,
  resultado: calcularResultadoAquisicao({ gastoCentavos: 100, vendas: [] }),
}));

describe('selecionarCriativosVisiveis', () => {
  it('shows the first N by spend and counts the hidden ones', () => {
    const r = selecionarCriativosVisiveis({ linhas, limite: 20, ordem: 'gasto', todos: false });

    expect(r.linhas).toHaveLength(20);
    expect(r.ocultos).toBe(10);
  });

  it('always keeps the worst ones when sorted by profit', () => {
    const r = selecionarCriativosVisiveis({ linhas, limite: 20, ordem: 'lucro', todos: false });

    expect(r.linhas).toHaveLength(20);
    expect(r.linhas[r.linhas.length - 1].idAnuncio).toBe('29');
    expect(r.linhas[0].idAnuncio).toBe('0');
    expect(r.cortePosicao).toBe(10);
    expect(r.ocultos).toBe(10);
  });

  it('shows everything when asked or when the list is short', () => {
    expect(selecionarCriativosVisiveis({ linhas, limite: 20, ordem: 'lucro', todos: true }).linhas).toHaveLength(30);
    expect(selecionarCriativosVisiveis({ linhas: linhas.slice(0, 5), limite: 20, ordem: 'lucro', todos: false }).ocultos).toBe(0);
  });
});
