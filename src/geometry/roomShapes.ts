import type { Vec2 } from '../model/types'

export type RoomShapeId =
  | 'square'
  | 'rectangle'
  | 'circle'
  | 'rhombus'
  | 'lshape'
  | 'triangle'

export interface RoomShapePreset {
  id: RoomShapeId
  label: string
  /** Bounding width (m), along plan X. */
  width: number
  /** Bounding depth (m), along plan Y. */
  depth: number
}

/** Matches walls drawn with the wall tool. */
export const DEFAULT_ROOM_WALL_THICKNESS = 0.2

export const ROOM_SHAPE_PRESETS: RoomShapePreset[] = [
  { id: 'square', label: 'Square', width: 4, depth: 4 },
  { id: 'rectangle', label: 'Rectangle', width: 6, depth: 4 },
  { id: 'circle', label: 'Circle', width: 4, depth: 4 },
  { id: 'rhombus', label: 'Rhombus', width: 4, depth: 4 },
  { id: 'lshape', label: 'L-Shape', width: 4, depth: 4 },
  { id: 'triangle', label: 'Triangle', width: 4, depth: 3.5 },
]

export function roomShapePreset(id: RoomShapeId): RoomShapePreset {
  return ROOM_SHAPE_PRESETS.find((preset) => preset.id === id) ?? ROOM_SHAPE_PRESETS[0]
}

/** Closed, counter-clockwise footprint centered on `origin`. */
export function placeRoomShape(id: RoomShapeId, origin: Vec2): Vec2[] {
  const preset = roomShapePreset(id)
  const hw = preset.width / 2
  const hd = preset.depth / 2

  let local: Vec2[]
  switch (preset.id) {
    case 'square':
    case 'rectangle':
      local = [
        { x: -hw, y: -hd },
        { x: hw, y: -hd },
        { x: hw, y: hd },
        { x: -hw, y: hd },
      ]
      break
    case 'circle': {
      const steps = 24
      local = []
      for (let i = 0; i < steps; i++) {
        const angle = (i / steps) * Math.PI * 2 - Math.PI / 2
        local.push({ x: Math.cos(angle) * hw, y: Math.sin(angle) * hd })
      }
      break
    }
    case 'rhombus':
      local = [
        { x: 0, y: -hd },
        { x: hw, y: 0 },
        { x: 0, y: hd },
        { x: -hw, y: 0 },
      ]
      break
    case 'lshape':
      local = [
        { x: -hw, y: -hd },
        { x: hw, y: -hd },
        { x: hw, y: 0 },
        { x: 0, y: 0 },
        { x: 0, y: hd },
        { x: -hw, y: hd },
      ]
      break
    case 'triangle':
      local = [
        { x: -hw, y: -hd },
        { x: hw, y: -hd },
        { x: 0, y: hd },
      ]
      break
  }

  return local.map((point) => ({ x: point.x + origin.x, y: point.y + origin.y }))
}
