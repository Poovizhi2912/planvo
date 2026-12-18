/** Internal storage is always meters; display uses `document.units`. */

export type UnitSystem = 'meters' | 'feet'

export type ElementKind =
  | 'wall'
  | 'shape'
  | 'structuralMember'
  | 'opening'
  | 'stair'
  | 'roof'
  | 'asset'

export interface Vec2 {
  x: number
  y: number
}

export interface SceneMetadata {
  name: string
  createdAt: string
  modifiedAt: string
}

export interface Level {
  id: string
  name: string
  /** Floor slab elevation (m) */
  elevation: number
  /** Floor-to-floor height (m) */
  height: number
  visible: boolean
}

/** One painted side of a wall. Omitted means the default plaster color. */
export interface WallFinish {
  /** CSS hex color. */
  color: string
}

export type WallFace = 'interior' | 'exterior'

export interface Wall {
  id: string
  levelId: string
  start: Vec2
  end: Vec2
  thickness: number
  height: number
  name?: string
  /** Room shape this wall was generated with, so the loop stays one room. */
  roomId?: string
  /** Face toward the room, or the left of start→end when the wall is free. */
  interior?: WallFinish
  /** Opposite face. For a room wall this is the side away from that room. */
  exterior?: WallFinish
}

export interface Shape {
  id: string
  levelId: string
  /** Closed polygon footprint (m) */
  points: Vec2[]
  name: string
  /** Space usage category */
  kind: 'room' | 'zone' | 'slab'
  elevation?: number
  extrudeHeight?: number
}

export type StructuralMemberKind = 'column' | 'beam' | 'brace'

export interface StructuralMember {
  id: string
  levelId: string
  kind: StructuralMemberKind
  start: Vec2
  end: Vec2
  width: number
  depth: number
  name?: string
}

export type OpeningKind = 'door' | 'window' | 'opening'

/** Plan swing: which side of the wall the door leaf opens toward. */
export type DoorSwing = 'inside' | 'outside'

/** Hinge jamb flip along the wall (0 = hinge at opening start, 180 = hinge at end). */
export type DoorRotation = 0 | 180

export interface Opening {
  id: string
  wallId: string
  kind: OpeningKind
  name?: string
  /** Distance along wall from start (m) */
  offset: number
  width: number
  height: number
  sillHeight: number
  /** Doors only — default inside when omitted (older scenes). */
  swing?: DoorSwing
  /** Doors only — hinge side along the wall. */
  rotation?: DoorRotation
}

export interface Stair {
  id: string
  levelId: string
  name?: string
  /** Start of the centerline (first point). Width is centered on the run. */
  origin: Vec2
  width: number
  /** Distance from the first point to the second point (m) */
  run: number
  /** Total rise to next level (m) */
  rise: number
  steps: number
  /** Plan angle of the run, radians, from the first point toward the second. */
  rotation: number
}

export interface Roof {
  id: string
  /** Covers footprint on top level */
  points: Vec2[]
  pitch: number
  overhang: number
  thickness: number
  levelId: string
}

export interface PlacedAsset {
  id: string
  levelId: string
  position: Vec2
  rotation: number
  scale: number
  assetId: string
  label: string
}

export const SCENE_SCHEMA_VERSION = 1

export interface SceneDocument {
  schemaVersion: typeof SCENE_SCHEMA_VERSION
  units: UnitSystem
  metadata: SceneMetadata
  levels: Level[]
  walls: Wall[]
  shapes: Shape[]
  structuralMembers: StructuralMember[]
  openings: Opening[]
  stairs: Stair[]
  roofs: Roof[]
  assets: PlacedAsset[]
}

export interface SceneElementRef {
  id: string
  kind: ElementKind
}

export type ViewMode = 'split' | '2d' | '3d'
export type CameraProjection = 'perspective' | 'orthographic'

export interface ClipSettings {
  enabled: boolean
  /** World Y plane height (m) */
  height: number
}