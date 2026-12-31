import { LoopOnce, type Object3D } from 'three';
import type { Models, Placement } from './models';

export type Reaction = 'cleared' | 'landed';

/** 場景人物：平時待機，對遊戲中發生的事做出反應。 */
export interface Actor {
  object: Object3D;
  react(reaction: Reaction): void;
  update(seconds: number): void;
}

/** dress 用來加上衣帽，讓同一個模型看起來是不同的人。 */
export function createActor(models: Models, placement: Placement, dress?: (body: Object3D) => void): Actor {
  const { object, mixer, clips } = models.actor('character-employee', placement);
  dress?.(object);
  const action = (name: string) => mixer.clipAction(clips.find((c) => c.name === name)!);
  const idle = action('idle').play();
  const reactions = { cleared: action('emote-yes'), landed: action('emote-no') };
  for (const reaction of Object.values(reactions)) reaction.setLoop(LoopOnce, 1);
  mixer.addEventListener('finished', () => idle.reset().fadeIn(0.2).play());
  return {
    object,
    react(name) {
      idle.fadeOut(0.1);
      for (const reaction of Object.values(reactions)) reaction.stop();
      reactions[name].reset().play();
    },
    update: (seconds) => void mixer.update(seconds),
  };
}
