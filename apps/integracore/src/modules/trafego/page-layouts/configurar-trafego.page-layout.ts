import {
  definePageLayout,
  PageLayoutTabLayoutMode,
  PageLayoutWidgetVerticalListHeightBehavior,
} from 'integra-sdk/define';

import { CONFIGURACAO_IDS } from 'src/modules/trafego/constants/configuracao-ids';

export default definePageLayout({
  universalIdentifier: CONFIGURACAO_IDS.pageLayout,
  name: 'Configurar tráfego',
  type: 'STANDALONE_PAGE',
  tabs: [
    {
      universalIdentifier: CONFIGURACAO_IDS.tab,
      title: 'Passo a passo',
      position: 0,
      icon: 'IconListCheck',
      layoutMode: PageLayoutTabLayoutMode.VERTICAL_LIST,
      widgets: [
        {
          universalIdentifier: CONFIGURACAO_IDS.widget,
          title: ' ',
          type: 'FRONT_COMPONENT',
          heightBehavior: PageLayoutWidgetVerticalListHeightBehavior.TAB_VIEWPORT,
          configuration: {
            configurationType: 'FRONT_COMPONENT',
            frontComponentUniversalIdentifier: CONFIGURACAO_IDS.frontComponent,
          },
        },
      ],
    },
  ],
});
