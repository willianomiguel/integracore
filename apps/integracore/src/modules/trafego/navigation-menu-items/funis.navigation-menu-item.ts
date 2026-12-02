import { defineNavigationMenuItem, NavigationMenuItemType } from 'integra-sdk/define';

import { OBJECTS } from 'src/modules/shared/constants/objects';
import { CRM_FUNIS_IDS } from 'src/modules/trafego/constants/crm-funis-ids';
import { PASTA_MENU_ID } from 'src/modules/trafego/constants/pasta-menu.constant';

export default defineNavigationMenuItem({
  universalIdentifier: CRM_FUNIS_IDS.navegacao.funis,
  name: 'Funis',
  icon: 'IconFilter',
  color: 'sky',
  position: 53,
  folderUniversalIdentifier: PASTA_MENU_ID,
  type: NavigationMenuItemType.OBJECT,
  targetObjectUniversalIdentifier: OBJECTS.funil.universalIdentifier,
});
