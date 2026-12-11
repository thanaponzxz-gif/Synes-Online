/** Engine-neutral, deeply readonly presentation data. Distances are metres; screen units CSS px. */
export type Ground = Readonly<{ x: number; z: number }>;
export type CssPoint = Readonly<{ x: number; y: number }>;
export type CssRect = Readonly<{ left: number; top: number; width: number; height: number }>;
export type Bounds = Readonly<{ x0: number; x1: number; z0: number; z1: number }>;
export type Tier = 'low' | 'medium' | 'high';
export type CameraFrame = Readonly<{ center: Ground; origin: CssPoint; k: number; safe: CssRect }>;
export type ActorView = Readonly<{
  id: number; kind: string; foot: Ground; facing: Ground; radius: number;
  pose: string; poseAge: number; hp: number; maxHp: number; leader: boolean; warp: boolean;
}>;
export type TelegraphView = Readonly<{
  id: number; owner: number; shape: 'circle' | 'cone' | 'line' | 'ring' | 'arena';
  foot: Ground; direction: Ground; r: number; w: number; cos: number;
  remaining: number; total: number; area: boolean; innerRadius: number; coneInner: number;
  red: boolean; gap?: Readonly<{ direction: Ground; cos: number }>;
  safe: readonly Readonly<{ foot: Ground; r: number }>[];
  exits: readonly Ground[];
}>;
export type WorldView = Readonly<{
  runId: string; zoneId: string; tick: number; playerId: number;
  actors: readonly ActorView[]; telegraphs: readonly TelegraphView[];
  gates: Readonly<Record<string, boolean>>; window: Bounds;
}>;
export type EventView =
  | Readonly<{ type: 'bolt'; phase: 'spawn' | 'move' | 'end'; id: number; foot?: Ground }>
  | Readonly<{ type: 'meteor'; foot: Ground; pulse: number }>;
export type ViewEvent = Readonly<{ runId: string; tick: number; ordinal: number; payload: EventView }>;
export type ShapeView =
  | Readonly<{ id: string; type: 'circle'; x: number; z: number; r: number; gate?: string }>
  | Readonly<{ id: string; type: 'capsule'; ax: number; az: number; bx: number; bz: number; r: number; gate?: string }>;
export type PropView = Readonly<{ id: number; kind: string; foot: Ground; r: number }>;
export type SceneManifest = Readonly<{
  schemaVersion: 1; mapId: string; bounds: Bounds;
  walkable: readonly ShapeView[]; paths: readonly ShapeView[]; props: readonly PropView[];
  bridge: Readonly<{ foot: Ground; halfWidth: number; halfLength: number }>;
}>;
export type RenderStats = Readonly<{
  /** textures/targets count adapter-owned allocations; framebuffer bytes are a color-only estimate. */
  draws: number | null; quads: number; triangles: number; textures: number; targets: number;
  textureBytesEstimate: number; targetBytesEstimate: number; backend: string;
}>;
export interface RendererAdapter {
  loadZone(manifest: SceneManifest, signal: AbortSignal): Promise<void>;
  applyTick(prev: WorldView, curr: WorldView, events: readonly ViewEvent[]): void;
  draw(alpha: number, dtSeconds: number, camera: CameraFrame): void;
  project(ground: Ground, heightM?: number): CssPoint;
  groundAt(point: CssPoint): Ground;
  actorRect(actorId: number): CssRect | null;
  resize(widthCss: number, heightCss: number, dpr: number): void;
  setQuality(tier: Tier): void;
  stats(): RenderStats;
  dispose(): void;
}
