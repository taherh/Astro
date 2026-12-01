export interface Vec2 {
  x: number;
  y: number;
}

export type SpriteKey = 'ship' | 'asteroid' | 'bullet';

export type SoundKey = 'shoot' | 'explosion' | 'thruster';

export type ContinuousAction =
  | 'turn-left'
  | 'turn-right'
  | 'accelerate'
  | 'decelerate'
  | 'shoot';

export type DiscreteAction = 'toggle-pause' | 'reset' | 'toggle-mute';

export type GameStatus = 'playing' | 'paused' | 'won' | 'lost';

export interface GameSnapshot {
  status: GameStatus;
  score: number;
  bestScore: number;
  wave: number;
  asteroidsRemaining: number;
  muted: boolean;
}
