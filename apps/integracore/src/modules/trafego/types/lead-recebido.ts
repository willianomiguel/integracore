import { type UtmOrigem } from 'src/modules/trafego/types/utm-origem';

// Lead enviado ao endpoint de leads, já validado. E-mail sempre em minúsculas.
export type LeadRecebido = {
  email: string;
  nome: string | null;
  telefone: string | null;
  tipo: 'LEAD' | 'CHECKOUT';
  data: string;
  utm: UtmOrigem;
};
