import { defineObject, FieldType } from 'integra-sdk/define';

import { OBJECTS } from 'src/modules/shared/constants/objects';
import { CRM_FUNIS_IDS } from 'src/modules/trafego/constants/crm-funis-ids';

const F = CRM_FUNIS_IDS.funil;
const O = CRM_FUNIS_IDS.opcoesStatusFunil;

export default defineObject({
  universalIdentifier: OBJECTS.funil.universalIdentifier,
  nameSingular: OBJECTS.funil.nameSingular,
  namePlural: OBJECTS.funil.namePlural,
  labelSingular: 'Funil',
  labelPlural: 'Funis',
  description: 'Um funil de venda (ex.: lançamento, oferta, Black Friday) e as campanhas que levam gente para ele',
  icon: 'IconFilter',
  labelIdentifierFieldMetadataUniversalIdentifier: F.nome,
  fields: [
    {
      universalIdentifier: F.nome,
      type: FieldType.TEXT,
      name: 'nome',
      label: 'Nome',
      description: 'Nome do funil',
      icon: 'IconAbc',
      isSearchable: true,
    },
    {
      universalIdentifier: F.descricao,
      type: FieldType.TEXT,
      name: 'descricao',
      label: 'Oferta',
      description: 'Produto, oferta ou página que o funil vende',
      icon: 'IconShoppingBag',
      isNullable: true,
    },
    {
      universalIdentifier: F.status,
      type: FieldType.SELECT,
      name: 'status',
      label: 'Status',
      icon: 'IconProgress',
      isNullable: true,
      defaultValue: "'ATIVO'",
      options: [
        { id: O.PLANEJADO, value: 'PLANEJADO', label: 'Planejado', position: 0, color: 'sky' },
        { id: O.ATIVO, value: 'ATIVO', label: 'Ativo', position: 1, color: 'green' },
        { id: O.ENCERRADO, value: 'ENCERRADO', label: 'Encerrado', position: 2, color: 'gray' },
      ],
    },
    {
      universalIdentifier: F.dataInicio,
      type: FieldType.DATE,
      name: 'dataInicio',
      label: 'Início',
      description: 'Sem data, o resultado do funil mostra os últimos 30 dias',
      icon: 'IconCalendarEvent',
      isNullable: true,
    },
    {
      universalIdentifier: F.dataFim,
      type: FieldType.DATE,
      name: 'dataFim',
      label: 'Fim',
      icon: 'IconCalendarCheck',
      isNullable: true,
    },
  ],
});
