import { type MetricaNormalizada } from 'src/modules/trafego/types/metrica-normalizada';
import { montarChaveMetrica } from 'src/modules/trafego/utils/montar-chave-metrica.util';

// Antes a sincronização do Meta gravava uma linha por campanha e dia ("meta:<campanha>:<data>").
// Agora grava por anúncio; as linhas antigas dos mesmos dias precisam sair para o gasto não contar duas vezes.
export const chavesCampanhaSubstituidas = (metricas: MetricaNormalizada[]): string[] => {
  const chaves = new Set<string>();

  for (const metrica of metricas) {
    const idCampanha = metrica.campanha?.idExterno;

    if (metrica.origem === 'META_ADS' && metrica.idAnuncio && idCampanha) {
      chaves.add(montarChaveMetrica({ origem: 'META_ADS', referencia: idCampanha, data: metrica.data }));
    }
  }

  return [...chaves];
};
