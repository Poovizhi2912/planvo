import * as THREE from 'three'
import type { Opening, Shape, Wall } from '../model/types'
import { distance, wallAngle } from './math'

export interface WallSegment3D {
  wallId: string
  position: THREE.Vector3
  rotationY: number
  length: number
  thickness: number
  height: number
  baseY: number
}

export function buildWallSegments(
  wall: Wall,
  baseY: number,
  openings: Opening[],
): WallSegment3D[] {
  const dx = wall.end.x - wall.start.x
  const dy = wall.end.y - wall.start.y
  const length = Math.hypot(dx, dy)
  if (length < 1e-6) return []

  const angle = wallAngle(wall.start, wall.end)
  const midX = (wall.start.x + wall.end.x) / 2
  const midZ = (wall.start.y + wall.end.y) / 2

  const wallOpenings = openings
    .filter((o) => o.wallId === wall.id)
    .sort((a, b) => a.offset - b.offset)

  if (wallOpenings.length === 0) {
    return [
      {
        wallId: wall.id,
        position: new THREE.Vector3(midX, baseY + wall.height / 2, midZ),
        rotationY: -angle,
        length,
        thickness: wall.thickness,
        height: wall.height,
        baseY,
      },
    ]
  }

  const segments: WallSegment3D[] = []
  let cursor = 0

  const pushSeg = (segStart: number, segEnd: number) => {
    const segLen = segEnd - segStart
    if (segLen <= 0.05) return
    const t = (segStart + segEnd) / 2 / length
    const cx = wall.start.x + dx * t
    const cz = wall.start.y + dy * t
    segments.push({
      wallId: wall.id,
      position: new THREE.Vector3(cx, baseY + wall.height / 2, cz),
      rotationY: -angle,
      length: segLen,
      thickness: wall.thickness,
      height: wall.height,
      baseY,
    })
  }

  for (const opening of wallOpenings) {
    const oStart = opening.offset
    const oEnd = opening.offset + opening.width
    pushSeg(cursor, oStart)
    const cutHeight = Math.min(opening.height, wall.height - opening.sillHeight)
    const below = opening.sillHeight
    const above = wall.height - (opening.sillHeight + cutHeight)
    if (below > 0.05) {
      const t = (oStart + opening.width / 2) / length
      const cx = wall.start.x + dx * t
      const cz = wall.start.y + dy * t
      segments.push({
        wallId: wall.id,
        position: new THREE.Vector3(cx, baseY + below / 2, cz),
        rotationY: -angle,
        length: opening.width,
        thickness: wall.thickness,
        height: below,
        baseY,
      })
    }
    if (above > 0.05) {
      const t = (oStart + opening.width / 2) / length
      const cx = wall.start.x + dx * t
      const cz = wall.start.y + dy * t
      const topH = opening.sillHeight + opening.height
      segments.push({
        wallId: wall.id,
        position: new THREE.Vector3(cx, baseY + topH + above / 2, cz),
        rotationY: -angle,
        length: opening.width,
        thickness: wall.thickness,
        height: above,
        baseY,
      })
    }
    cursor = oEnd
  }
  pushSeg(cursor, length)

  return segments
}

/** Extra length so a closed room loop meets at the corners instead of leaving notches. */
export function roomLoopCornerPad(wall: Wall, segmentCount: number): number {
  if (!wall.roomId || segmentCount !== 1) return 0
  return wall.thickness
}

const ROOM_EDGE_MATCH_TOL = 0.05

/** Room perimeter walls in footprint edge order (for tree nesting and room moves). */
export function orderedRoomLoopWalls(shape: Shape, walls: Wall[]): Wall[] {
  const loop = walls.filter((w) => w.roomId === shape.id)
  if (loop.length === 0 || shape.points.length < 3) return loop

  const ordered: Wall[] = []
  const used = new Set<string>()

  for (let i = 0; i < shape.points.length; i++) {
    const a = shape.points[i]
    const b = shape.points[(i + 1) % shape.points.length]
    const match = loop.find((w) => {
      if (used.has(w.id)) return false
      return (
        (distance(w.start, a) < ROOM_EDGE_MATCH_TOL && distance(w.end, b) < ROOM_EDGE_MATCH_TOL) ||
        (distance(w.start, b) < ROOM_EDGE_MATCH_TOL && distance(w.end, a) < ROOM_EDGE_MATCH_TOL)
      )
    })
    if (match) {
      ordered.push(match)
      used.add(match.id)
    }
  }

  return ordered.length > 0 ? ordered : loop
}