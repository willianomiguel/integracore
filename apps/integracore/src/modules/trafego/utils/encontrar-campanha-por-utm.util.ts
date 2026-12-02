import { type CampanhaResumo } from 'src/modules/trafego/types/campanha-resumo';
import { extrairIdDaUtm } from 'src/modules/trafego/utils/extrair-id-da-utm.util';
import { normalizarUtm } from 'src/modules/trafego/utils/normalizar-utm.util';

// Devolve a campanha cujo utmCampaign bate com o informado (ignorando maiúsculas/acentos).
// Sem esse casamento, tenta o padrão "<nome>__<id>": o id casa com o ID da campanha na plataforma.
export const encontrarCampanhaPorUtm = (
  campanhas: CampanhaResumo[],
  utmCampaign: string | null | undefined,
): CampanhaResumo | null => {
  const alvo = normalizarUtm(utmCampaign);

  if (!alvo) {
    return null;
  }

  const porUtm = campanhas.find((campanha) => normalizarUtm(campanha.utmCampaign) === alvo);

  if (porUtm) {
    return porUtm;
  }

  const idExterno = extrairIdDaUtm(utmCampaign);

  return idExterno
    ? (campanhas.find((campanha) => campanha.idExterno?.trim() === idExterno) ?? null)
    : null;
};
