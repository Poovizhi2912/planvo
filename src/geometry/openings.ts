import * as THREE from 'three'
import type { Opening, Vec2, Wall } from '../model/types'
import { wallAngle } from './math'

type WallFrame = {
  length: number
  halfT: number
  nx: number
  ny: number
  pointAt: (along: number, perp: number) => Vec2
}

function wallFrame(wall: Wall): WallFrame | null {
  const wx = wall.end.x - wall.start.x
  const wy = wall.end.y - wall.start.y
  const length = Math.hypot(wx, wy)
  if (length < 1e-6) return null
  const ux = wx / length
  const uy = wy / length
  const nx = -uy
  const ny = ux
  return {
    length,
    halfT: wall.thickness / 2,
    nx,
    ny,
    pointAt: (along, perp) => ({
      x: wall.start.x + ux * along + nx * perp,
      y: wall.start.y + uy * along + ny * perp,
    }),
  }
}

/** Standard plan door: hinge at opening start, leaf swings 90° into +normal side of wall. */
export interface DoorPlanSymbol {
  hinge: Vec2
  jamb: Vec2
  leafEnd: Vec2
  swingFace: Vec2[]
  hitArea: Vec2[]
}

export function buildDoorPlanSymbol(wall: Wall, opening: Opening): DoorPlanSymbol | null {
  const frame = wallFrame(wall)
  if (!frame || opening.width <= 0) return null
  const { pointAt, halfT, nx, ny } = frame
  const along0 = opening.offset
  const along1 = opening.offset + opening.width
  const face = halfT
  const swingSign = opening.swing === 'outside' ? -1 : 1
  const flipHinge = opening.rotation === 180
  const alongHinge = flipHinge ? along1 : along0
  const alongJamb = flipHinge ? along0 : along1
  const hinge = pointAt(alongHinge, face)
  const jamb = pointAt(alongJamb, face)
  const leafEnd = {
    x: hinge.x + nx * opening.width * swingSign,
    y: hinge.y + ny * opening.width * swingSign,
  }
  const swingFace = [hinge, jamb]
  const swingDepth = opening.width * swingSign
  const swingTip = face + swingDepth
  const perpMin = Math.min(-halfT, face, swingTip) - 0.08
  const perpMax = Math.max(halfT, face, swingTip) + 0.08
  const hitArea = [
    pointAt(along0, perpMin),
    pointAt(along1, perpMin),
    pointAt(along1, perpMax),
    pointAt(along0, perpMax),
  ]
  return { hinge, jamb, leafEnd, swingFace, hitArea }
}

/** SVG arc in screen space; sweep derived from coordinates (handles Y-flipped plan view). */
export function doorSwingArcPath(
  hinge: { x: number; y: number },
  jamb: { x: number; y: number },
  leafEnd: { x: number; y: number },
  radius: number,
): string {
  const cross =
    (jamb.x - hinge.x) * (leafEnd.y - hinge.y) - (jamb.y - hinge.y) * (leafEnd.x - hinge.x)
  const sweep = cross < 0 ? 0 : 1
  return `M ${jamb.x} ${jamb.y} A ${radius} ${radius} 0 0 ${sweep} ${leafEnd.x} ${leafEnd.y}`
}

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