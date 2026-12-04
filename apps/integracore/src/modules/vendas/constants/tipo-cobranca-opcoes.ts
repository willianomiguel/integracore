import { type OpcaoSelect } from 'src/modules/vendas/types/opcao-select';
import { type TipoCobranca } from 'src/modules/vendas/types/tipo-cobranca';

export const TIPO_COBRANCA_OPCOES: OpcaoSelect<TipoCobranca>[] = [
  { value: 'NOVA_COMPRA', label: 'Compra nova', color: 'green', position: 0 },
  { value: 'RENOVACAO', label: 'Renovação de assinatura', color: 'purple', position: 1 },
  { value: 'UPGRADE', label: 'Upgrade', color: 'sky', position: 2 },
];
