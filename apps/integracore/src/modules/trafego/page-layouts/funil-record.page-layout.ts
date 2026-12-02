import {
  definePageLayout,
  PageLayoutTabLayoutMode,
  PageLayoutType,
} from 'integra-sdk/define';

import { OBJECTS } from 'src/modules/shared/constants/objects';
import { CRM_FUNIS_IDS } from 'src/modules/trafego/constants/crm-funis-ids';

export default definePageLayout({
  universalIdentifier: CRM_FUNIS_IDS.paginas.funilRecord,
  name: 'Página do funil',
  type: PageLayoutType.RECORD_PAGE,
  objectUniversalIdentifier: OBJECTS.funil.universalIdentifier,
  tabs: [
    {
      universalIdentifier: 'cd384eb2-7001-4dfc-9270-dfad796a1e5e',
      title: 'Início',
      position: 10,
      icon: 'IconHome',
      layoutMode: PageLayoutTabLayoutMode.VERTICAL_LIST,
      widgets: [
        {
          universalIdentifier: '3563239b-3d61-464a-83f7-5b8318ba553f',
          title: 'Resultado',
          type: 'FRONT_COMPONENT',
          objectUniversalIdentifier: OBJECTS.funil.universalIdentifier,
          configuration: {
            configurationType: 'FRONT_COMPONENT',
            frontComponentUniversalIdentifier: CRM_FUNIS_IDS.frontComponents.funilResultado,
          },
        },
        {
          universalIdentifier: '8b9c026c-edfa-4ecf-a5f1-c72a1380deca',
          title: 'Campos',
          type: 'FIELDS',
          configuration: {
            configurationType: 'FIELDS',
            viewUniversalIdentifier: CRM_FUNIS_IDS.views.funilRecordFields,
          },
        },
      ],
    },
    {
      universalIdentifier: 'c6a93871-7fb2-4e6a-8654-869e2d53343b',
      title: 'Linha do tempo',
      position: 20,
      icon: 'IconTimelineEvent',
      layoutMode: PageLayoutTabLayoutMode.VERTICAL_LIST,
      widgets: [
        {
          universalIdentifier: 'ff422f2d-c8c7-4dca-9889-dd985ed6b0f3',
          title: 'Linha do tempo',
          type: 'TIMELINE',
          configuration: {
            configurationType: 'TIMELINE',
          },
        },
      ],
    },
  ],
});
