/**
 * 一個場景的 3D 布景。新增場景：寫一個 BuildPlace，並在 places/index.ts 登記。
 * 座標與街道相同，見 street.ts；店面放在 x = ±3、z = 1.7 以內。
 * 切換場景時，object 與 actor 底下的幾何、材質與貼圖都會自動釋放，布景不必自行處理，但也不可掛事件監聽或計時器。
 * 點光源盡量維持 4 盞，與其他場景相同，切換時就不必重新編譯街道的材質。
 */
import type { Object3D } from 'three';
import type { Actor } from '../actor';
import type { Models } from '../models';

export interface Atmosphere {
  /** 天空由上到下的漸層。 */
  sky: readonly (readonly [offset: number, color: string])[];
  fog: number;
  /** 天空照在街上的環境光。 */
  skyLight: number;
  rain: boolean;
}

export interface Place {
  object: Object3D;
  /** 場景人物，會對遊戲中發生的事做出反應。 */
  actor: Actor;
  atmosphere: Atmosphere;
}

export type BuildPlace = (models: Models) => Place;
