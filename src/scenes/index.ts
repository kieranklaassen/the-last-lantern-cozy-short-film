import type { Scene } from './Scene';
import { HarborScene } from './HarborScene';
import { ForestScene } from './ForestScene';
import { VillageScene } from './VillageScene';
import { HilltopScene } from './HilltopScene';
import { LakeScene } from './LakeScene';

export type { Scene } from './Scene';

/** The five scenes, in timeline order. */
export function createScenes(): Scene[] {
  return [new HarborScene(), new ForestScene(), new VillageScene(), new HilltopScene(), new LakeScene()];
}
