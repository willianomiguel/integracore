import { defineNavigationMenuItem, NavigationMenuItemType } from 'integra-sdk/define';

import { CRM_FUNIS_IDS } from 'src/modules/trafego/constants/crm-funis-ids';
import { PASTA_MENU_ID } from 'src/modules/trafego/constants/pasta-menu.constant';

export default defineNavigationMenuItem({
  universalIdentifier: CRM_FUNIS_IDS.navegacao.leads,
  name: 'Pessoas do funil',
  icon: 'IconUsers',
  color: 'sky',
  position: 54,
  folderUniversalIdentifier: PASTA_MENU_ID,
  type: NavigationMenuItemType.VIEW,
  viewUniversalIdentifier: CRM_FUNIS_IDS.views.leads,
});
