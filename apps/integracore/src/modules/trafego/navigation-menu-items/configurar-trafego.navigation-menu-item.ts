import { defineNavigationMenuItem, NavigationMenuItemType } from 'integra-sdk/define';

import { CONFIGURACAO_IDS } from 'src/modules/trafego/constants/configuracao-ids';
import { PASTA_MENU_ID } from 'src/modules/trafego/constants/pasta-menu.constant';

export default defineNavigationMenuItem({
  universalIdentifier: CONFIGURACAO_IDS.navegacao,
  name: 'Configurar tráfego',
  icon: 'IconSettings',
  color: 'sky',
  position: 59,
  folderUniversalIdentifier: PASTA_MENU_ID,
  type: NavigationMenuItemType.PAGE_LAYOUT,
  pageLayoutUniversalIdentifier: CONFIGURACAO_IDS.pageLayout,
});
