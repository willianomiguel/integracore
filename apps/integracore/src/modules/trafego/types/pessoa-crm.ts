import { type EtapaFunil } from 'src/modules/trafego/types/etapa-funil';

// Campos de CRM da pessoa (objeto padrão Pessoa) que o app mantém.
export type PessoaCrm = {
  id: string;
  etapaFunil: EtapaFunil | null;
  dataLead: string | null;
  dataCheckout: string | null;
  dataCliente: string | null;
  primeiraUtmSource: string | null;
  primeiraUtmMedium: string | null;
  primeiraUtmCampaign: string | null;
  primeiraUtmContent: string | null;
  ultimaUtmSource: string | null;
  ultimaUtmMedium: string | null;
  ultimaUtmCampaign: string | null;
  ultimaUtmContent: string | null;
  campanhaOrigemId: string | null;
};
