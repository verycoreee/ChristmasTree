import * as THREE from 'three';

export type CameraMode = 'diorama' | 'play' | 'train';

export type TownMoodId = 'toybox-twilight' | 'aurora-frost' | 'cozy-hearth';

export type OrnamentStyle = 'bauble' | 'crystal' | 'star';

export type NpcId = 'owl' | 'bunny' | 'bear' | 'squirrel';

export type InteractableKind =
  | 'npc'
  | 'bell'
  | 'bauble'
  | 'apple'
  | 'orbital'
  | 'train'
  | 'tree-star'
  | 'tree-wish'
  | 'wish-orb'
  | 'cottage';

export type ShardId =
  | 'shard-plaza'
  | 'shard-owl'
  | 'shard-bunny'
  | 'shard-bell'
  | 'shard-bear'
  | 'shard-bauble'
  | 'shard-train';

export interface WishItem {
  id: string;
  text: string;
  author: string;
  color: string;
  style: OrnamentStyle;
  createdAt: number;
  isStarter?: boolean;
}

export interface CircleObstacle {
  id: string;
  x: number;
  z: number;
  radius: number;
}

export interface BoxObstacle {
  id: string;
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  rotY: number;
}

export interface DialogPayload {
  speaker: string;
  role: string;
  text: string;
  accentColor: string;
  actionLabel?: string;
  onAction?: () => void;
}

export interface ProximityPrompt {
  id: string;
  kind: InteractableKind;
  label: string;
  worldPos: THREE.Vector3;
}

export interface HeroMoveInput {
  forward: number; // -1..1
  right: number; // -1..1
  sprint: boolean;
  jumpPressed: boolean;
}

export interface ShardDefinition {
  id: ShardId;
  title: string;
  hint: string;
  /** World position where the collectible shard sits or spawns */
  position: [number, number, number];
  /** Whether shard is immediately visible in the world vs unlocked by an interaction */
  initiallySpawned: boolean;
}

export interface NpcDefinition {
  id: NpcId;
  name: string;
  role: string;
  accentColor: string;
  /** Character model world placement */
  position: [number, number, number];
  rotationY: number;
  /** Ground spot where player stands to talk */
  interactAnchor: [number, number, number];
  interactRadius: number;
  shardId: ShardId;
  greetingFirst: string;
  greetingAfter: string;
}

export interface QuestProgress {
  collected: ShardId[];
  total: number;
  finaleUnlocked: boolean;
}

export interface CameraFocusTarget {
  position: [number, number, number];
  target: [number, number, number];
}
