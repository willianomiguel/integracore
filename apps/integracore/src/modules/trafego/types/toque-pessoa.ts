import { type UtmOrigem } from 'src/modules/trafego/types/utm-origem';

// Um contato da pessoa com a empresa: cadastro (LEAD), checkout aberto (CHECKOUT) ou cobrança (VENDA).
export type ToquePessoa = {
  tipo: 'LEAD' | 'CHECKOUT' | 'VENDA';
  data: string | null;
  utm: UtmOrigem;
};
