import { type EtapaFunil } from 'src/modules/trafego/types/etapa-funil';
import { type PessoaCrm } from 'src/modules/trafego/types/pessoa-crm';

// Campos de CRM pedidos ao GraphQL para montar a PessoaCrm.
export const CAMPOS_PESSOA_CRM =
  'id etapaFunil dataLead dataCheckout dataCliente primeiraUtmSource primeiraUtmMedium primeiraUtmCampaign primeiraUtmContent ultimaUtmSource ultimaUtmMedium ultimaUtmCampaign ultimaUtmContent campanhaOrigemId';

const texto = (valor: unknown): string | null => (typeof valor === 'string' && valor !== '' ? valor : null);

export const mapearNoPessoaCrm = (no: Record<string, unknown>): PessoaCrm => ({
  id: String(no.id),
  etapaFunil: texto(no.etapaFunil) as EtapaFunil | null,
  dataLead: texto(no.dataLead),
  dataCheckout: texto(no.dataCheckout),
  dataCliente: texto(no.dataCliente),
  primeiraUtmSource: texto(no.primeiraUtmSource),
  primeiraUtmMedium: texto(no.primeiraUtmMedium),
  primeiraUtmCampaign: texto(no.primeiraUtmCampaign),
  primeiraUtmContent: texto(no.primeiraUtmContent),
  ultimaUtmSource: texto(no.ultimaUtmSource),
  ultimaUtmMedium: texto(no.ultimaUtmMedium),
  ultimaUtmCampaign: texto(no.ultimaUtmCampaign),
  ultimaUtmContent: texto(no.ultimaUtmContent),
  campanhaOrigemId: texto(no.campanhaOrigemId),
});
