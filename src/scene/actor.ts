import { LoopOnce, Vector3, type Object3D } from 'three';
import type { Models, Placement } from './models';

/** cleared、landed：一般關卡。spoke、replied、timedOut、beaten：Boss 戰中說話、被回應打中、等不到回應、耐力歸零。 */
export type Reaction = 'cleared' | 'landed' | 'spoke' | 'replied' | 'timedOut' | 'beaten';

/** 場景人物：平時待機，對遊戲中發生的事做出反應。 */
export interface Actor {
  object: Object3D;
  /** Boss 戰特寫時對準的位置。 */
  face: Vector3;
  /** 特寫時，z 大於這個值的東西都不畫，避免擋住人物。 */
  clearFrom: number;
  react(reaction: Reaction): void;
  update(seconds: number): void;
}

export interface ActorSpec extends Placement {
  /** 特寫時對準的高度，大約是下巴。 */
  faceY: number;
  clearFrom: number;
  /** 加上衣帽，讓同一個模型看起來是不同的人。 */
  dress?(body: Object3D): void;
}

export function createActor(models: Models, { faceY, clearFrom, dress, ...placement }: ActorSpec): Actor {
  const [x, , z] = placement.at;
  const { object, mixer, clips } = models.actor('character-employee', placement);
  dress?.(object);
  const action = (name: string) => mixer.clipAction(clips.find((c) => c.name === name)!);
  const idle = action('idle').play();
  const [yes, no] = [action('emote-yes'), action('emote-no')];
  const reactions: Record<Reaction, typeof idle> = {
    cleared: yes,
    landed: no,
    spoke: action('interact-right'),
    replied: yes,
    timedOut: no,
    beaten: action('jump'),
  };
  for (const reaction of Object.values(reactions)) reaction.setLoop(LoopOnce, 1);
  mixer.addEventListener('finished', () => idle.reset().fadeIn(0.2).play());
  return {
    object,
    face: new Vector3(x, faceY, z),
    clearFrom,
    react(name) {
      idle.fadeOut(0.1);
      for (const reaction of Object.values(reactions)) reaction.stop();
      reactions[name].reset().play();
    },
    update: (seconds) => void mixer.update(seconds),
  };
}
