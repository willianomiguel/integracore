import { type Repasse } from 'src/modules/vendas/types/repasse';

const texto = (valor: unknown): string | null => (typeof valor === 'string' ? valor : null);

// Lê o RAW_JSON repasses (pode vir como texto JSON, nulo ou malformado) e devolve só os itens válidos.
// Devolve null quando não há lista nenhuma (repasse não registrado); nada aqui lança erro.
export const normalizarRepasses = (valor: unknown): Repasse[] | null => {
  let bruto = valor;

  if (typeof bruto === 'string') {
    try {
      bruto = JSON.parse(bruto);
    } catch {
      return null;
    }
  }

  if (!Array.isArray(bruto)) return null;

  const repasses: Repasse[] = [];

  for (const item of bruto) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;

    const { papel, rotulo, nome, identificador, valorCentavos } = item as Record<string, unknown>;

    if (typeof papel !== 'string') continue;

    repasses.push({
      papel,
      rotulo: texto(rotulo) ?? papel,
      nome: texto(nome),
      identificador: texto(identificador),
      valorCentavos:
        typeof valorCentavos === 'number' && Number.isInteger(valorCentavos) && valorCentavos >= 0
          ? valorCentavos
          : null,
    });
  }

  return repasses;
};
