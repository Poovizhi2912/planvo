import * as THREE from 'three'
import type { Opening, Vec2, Wall } from '../model/types'
import { wallAngle } from './math'

/** Wall strips along the wall axis with gaps where openings sit (plan cut). */
export function buildWallPlanStripPolygons(wall: Wall, openings: Opening[]): Vec2[][] {
  const dx = wall.end.x - wall.start.x
  const dy = wall.end.y - wall.start.y
  const length = Math.hypot(dx, dy)
  if (length < 1e-6) return []

  const wallOpenings = openings
    .filter((o) => o.wallId === wall.id)
    .sort((a, b) => a.offset - b.offset)

  const strip = (along0: number, along1: number): Vec2[] => {
    if (along1 - along0 < 0.01) return []
    const t0 = along0 / length
    const t1 = along1 / length
    const sx = wall.start.x + dx * t0
    const sy = wall.start.y + dy * t0
    const ex = wall.start.x + dx * t1
    const ey = wall.start.y + dy * t1
    const segLen = Math.hypot(ex - sx, ey - sy) || length
    const sdx = ex - sx
    const sdy = ey - sy
    const nx = (-sdy / segLen) * (wall.thickness / 2)
    const ny = (sdx / segLen) * (wall.thickness / 2)
    return [
      { x: sx + nx, y: sy + ny },
      { x: ex + nx, y: ey + ny },
      { x: ex - nx, y: ey - ny },
      { x: sx - nx, y: sy - ny },
    ]
  }

  if (wallOpenings.length === 0) return [strip(0, length)]

  const polys: Vec2[][] = []
  let cursor = 0
  for (const opening of wallOpenings) {
    const part = strip(cursor, opening.offset)
    if (part.length) polys.push(part)
    cursor = opening.offset + opening.width
  }
  const tail = strip(cursor, length)
  if (tail.length) polys.push(tail)
  return polys
}

export interface OpeningFrame3D {
  position: THREE.Vector3
  rotationY: number
  width: number
  height: number
  depth: number
  baseY: number
  sillY: number
}

export function openingFrame3D(wall: Wall, baseY: number, opening: Opening): OpeningFrame3D | null {
  const dx = wall.end.x - wall.start.x
  const dy = wall.end.y - wall.start.y
  const length = Math.hypot(dx, dy)
  if (length < 1e-6) return null

  const angle = wallAngle(wall.start, wall.end)
  const t = (opening.offset + opening.width / 2) / length
  const cx = wall.start.x + dx * t
  const cz = wall.start.y + dy * t
  const sillY = baseY + opening.sillHeight
  const centerY = sillY + opening.height / 2

  return {
    position: new THREE.Vector3(cx, centerY, cz),
    rotationY: -angle,
    width: opening.width,
    height: opening.height,
    depth: wall.thickness,
    baseY,
    sillY,
  }
}