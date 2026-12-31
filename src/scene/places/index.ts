import type { SceneId } from '../../content/scenes';
import { buildCafe } from './cafe';
import { buildConvenienceStore } from './convenience-store';
import type { BuildPlace } from './place';
import { buildSnackStall } from './snack-stall';

/** 每個場景的布景；少了任何一個，型別檢查就不會通過。 */
export const PLACES: Record<SceneId, BuildPlace> = {
  'snack-stall': buildSnackStall,
  'convenience-store': buildConvenienceStore,
  cafe: buildCafe,
};
