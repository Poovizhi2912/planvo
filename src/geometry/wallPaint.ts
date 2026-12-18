import type { SceneDocument, Shape, Vec2, Wall, WallFace } from '../model/types'

/** Unpainted 3D plaster. Plan view keeps its own stroke fill until a face is painted. */
export const DEFAULT_WALL_COLOR = '#d4d0c8'

export const PAINT_PRESETS: { id: string; label: string; color: string }[] = [
  { id: 'sage', label: 'Sage', color: '#9CAF88' },
  { id: 'cream', label: 'Warm cream', color: '#F3E6D0' },
  { id: 'white', label: 'White', color: '#F7F4EF' },
  { id: 'terracotta', label: 'Terracotta', color: '#C4623A' },
  { id: 'navy', label: 'Navy', color: '#243E73' },
  { id: 'ochre', label: 'Ochre', color: '#C8963E' },
]

export type PaintScope = 'wall' | 'room' | 'facade' | 'building'

export const PAINT_SCOPES: { id: PaintScope; label: string; hint: string }[] = [
  {
    id: 'wall',
    label: 'Single wall',
    hint: 'Click one face. The other side of the wall stays as it is.',
  },
  {
    id: 'room',
    label: 'Whole room',
    hint: 'Click a room to paint every interior face. Exteriors stay as they are.',
  },
  {
    id: 'facade',
    label: 'Exterior facade',
    hint: 'Click a wall to paint exterior faces on that floor that look onto open air.',
  },
  {
    id: 'building',
    label: 'Entire building',
    hint: 'Click to paint both faces of every wall on every floor.',
  },
]

export interface PaintTarget {
  wallId: string
  face: WallFace
}

export interface PaintHit {
  wallId?: string
  shapeId?: string
  face?: WallFace
  levelId: string
}

export function pointInPolygon(point: Vec2, polygon: Vec2[]): boolean {
  if (polygon.length < 3) return false
  let inside = false
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x
    const yi = polygon[i].y
    const xj = polygon[j].x
    const yj = polygon[j].y
    const crosses = yi > point.y !== yj > point.y
    if (!crosses) continue
    const xAtY = ((xj - xi) * (point.y - yi)) / (yj - yi) + xi
    if (point.x < xAtY) inside = !inside
  }
  return inside
}

function leftNormal(start: Vec2, end: Vec2): Vec2 {
  const dx = end.x - start.x
  const dy = end.y - start.y
  const len = Math.hypot(dx, dy)
  if (len < 1e-9) return { x: 0, y: 1 }
  return { x: -dy / len, y: dx / len }
}

function negate(v: Vec2): Vec2 {
  return { x: -v.x, y: -v.y }
}

/** Unit plan vector pointing toward the room, or to the left of start→end for a free wall. */
export function interiorNormal(wall: Wall, room: Shape | null | undefined): Vec2 {
  const left = leftNormal(wall.start, wall.end)
  if (!room || room.points.length < 3) return left

  const mid = {
    x: (wall.start.x + wall.end.x) / 2,
    y: (wall.start.y + wall.end.y) / 2,
  }
  const reach = wall.thickness * 0.5 + 0.05
  const towardLeft = { x: mid.x + left.x * reach, y: mid.y + left.y * reach }
  if (pointInPolygon(towardLeft, room.points)) return left
  const towardRight = { x: mid.x - left.x * reach, y: mid.y - left.y * reach }
  if (pointInPolygon(towardRight, room.points)) return negate(left)
  return left
}

export function classifyFace(wall: Wall, point: Vec2, room: Shape | null | undefined): WallFace {
  const mid = {
    x: (wall.start.x + wall.end.x) / 2,
    y: (wall.start.y + wall.end.y) / 2,
  }
  const inward = interiorNormal(wall, room)
  const side = (point.x - mid.x) * inward.x + (point.y - mid.y) * inward.y
  return side >= 0 ? 'interior' : 'exterior'
}

/**
 * Box geometry uses local +Z as the left of start→end after the wall's Y rotation.
 * True when that side is the interior face.
 */
export function localPlusZIsInterior(wall: Wall, room: Shape | null | undefined): boolean {
  const left = leftNormal(wall.start, wall.end)
  const inward = interiorNormal(wall, room)
  return left.x * inward.x + left.y * inward.y >= 0
}

/** Exterior face looks onto open air, not into another room on the same floor. */
export function isFacadeExterior(wall: Wall, rooms: Shape[]): boolean {
  if (!wall.roomId) return false
  const room = rooms.find((shape) => shape.id === wall.roomId) ?? null
  const inward = interiorNormal(wall, room)
  const dx = wall.end.x - wall.start.x
  const dy = wall.end.y - wall.start.y
  const reach = wall.thickness * 0.5 + 0.12
  const samples = [0.2, 0.5, 0.8].map((t) => ({
    x: wall.start.x + dx * t - inward.x * reach,
    y: wall.start.y + dy * t - inward.y * reach,
  }))
  return samples.every(
    (sample) => !rooms.some((shape) => shape.points.length >= 3 && pointInPolygon(sample, shape.points)),
  )
}

export function resolvePaintTargets(
  hit: PaintHit,
  scope: PaintScope,
  doc: SceneDocument,
): PaintTarget[] {
  const wall = hit.wallId ? doc.walls.find((item) => item.id === hit.wallId) : undefined
  const shape = hit.shapeId ? doc.shapes.find((item) => item.id === hit.shapeId) : undefined

  if (scope === 'wall') {
    if (!wall || !hit.face) return []
    return [{ wallId: wall.id, face: hit.face }]
  }

  if (scope === 'room') {
    const roomId = wall?.roomId ?? (shape?.kind === 'room' ? shape.id : undefined)
    if (!roomId) {
      if (wall && hit.face) return [{ wallId: wall.id, face: hit.face }]
      return []
    }
    return doc.walls
      .filter((item) => item.roomId === roomId)
      .map((item) => ({ wallId: item.id, face: 'interior' as const }))
  }

  if (scope === 'facade') {
    const levelId = wall?.levelId ?? shape?.levelId
    if (!levelId) return []
    const rooms = doc.shapes.filter((item) => item.levelId === levelId && item.kind === 'room')
    return doc.walls
      .filter((item) => item.levelId === levelId && isFacadeExterior(item, rooms))
      .map((item) => ({ wallId: item.id, face: 'exterior' as const }))
  }

  return doc.walls.flatMap((item) => [
    { wallId: item.id, face: 'interior' as const },
    { wallId: item.id, face: 'exterior' as const },
  ])
}

export function samePaintTargets(a: PaintTarget[], b: PaintTarget[]): boolean {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) {
    if (a[i].wallId !== b[i].wallId || a[i].face !== b[i].face) return false
  }
  return true
}

export function resolveFaceColor(
  wall: Wall,
  face: WallFace,
  hover: PaintTarget[],
  previewColor: string,
  previewActive: boolean,
  fallback: string,
): string {
  if (previewActive && hover.some((target) => target.wallId === wall.id && target.face === face)) {
    return previewColor
  }
  return wall[face]?.color ?? fallback
}

/** Split a 4-point wall strip into interior and exterior halves along its centerline. */
export function splitWallStrip(
  poly: Vec2[],
  inward: Vec2,
): { interior: Vec2[]; exterior: Vec2[] } | null {
  if (poly.length !== 4) return null
  const [p0, p1, p2, p3] = poly
  const startMid = { x: (p0.x + p3.x) / 2, y: (p0.y + p3.y) / 2 }
  const endMid = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 }
  const sideA = { x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2 }
  const sideB = { x: (p2.x + p3.x) / 2, y: (p2.y + p3.y) / 2 }
  const aIsInterior = (sideA.x - sideB.x) * inward.x + (sideA.y - sideB.y) * inward.y >= 0
  const quadA = [p0, p1, endMid, startMid]
  const quadB = [startMid, endMid, p2, p3]
  return aIsInterior
    ? { interior: quadA, exterior: quadB }
    : { interior: quadB, exterior: quadA }
}
