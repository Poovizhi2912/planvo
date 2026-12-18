import type { Opening, Shape, Vec2, Wall } from '../model/types'
import { distance } from './math'
import { orderedRoomLoopWalls } from './walls'

const VERTEX_TOL = 0.06

/** Exterior normal (right of edge) for a counter-clockwise loop. */
function exteriorNormal(a: Vec2, b: Vec2): Vec2 {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len = Math.hypot(dx, dy)
  if (len < 1e-9) return { x: 0, y: 0 }
  return { x: dy / len, y: -dx / len }
}

function lineIntersect(p1: Vec2, d1: Vec2, p2: Vec2, d2: Vec2): Vec2 | null {
  const cross = d1.x * d2.y - d1.y * d2.x
  if (Math.abs(cross) < 1e-10) return null
  const dx = p2.x - p1.x
  const dy = p2.y - p1.y
  const t = (dx * d2.y - dy * d2.x) / cross
  return { x: p1.x + t * d1.x, y: p1.y + t * d1.y }
}

function unitDir(from: Vec2, to: Vec2): Vec2 {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const len = Math.hypot(dx, dy)
  if (len < 1e-9) return { x: 1, y: 0 }
  return { x: dx / len, y: dy / len }
}

/** Miter (or bevel) offset corner on a closed CCW polygon. */
export function offsetPolygon(points: Vec2[], offset: number, miterLimit = 4): Vec2[] {
  const n = points.length
  if (n < 3 || Math.abs(offset) < 1e-9) return points.map((p) => ({ ...p }))

  const out: Vec2[] = []
  const maxDist = Math.abs(offset) * miterLimit

  for (let i = 0; i < n; i++) {
    const prev = points[(i + n - 1) % n]
    const curr = points[i]
    const next = points[(i + 1) % n]

    const n1 = exteriorNormal(prev, curr)
    const n2 = exteriorNormal(curr, next)
    const d1 = unitDir(prev, curr)
    const d2 = unitDir(curr, next)

    const p1 = { x: curr.x + n1.x * offset, y: curr.y + n1.y * offset }
    const p2 = { x: curr.x + n2.x * offset, y: curr.y + n2.y * offset }
    let m = lineIntersect(p1, d1, p2, d2)
    if (!m) {
      m = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 }
    } else if (Math.hypot(m.x - curr.x, m.y - curr.y) > maxDist) {
      m = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 }
    }
    out.push(m)
  }
  return out
}

export function roomInteriorPolygon(points: Vec2[], wallThickness: number): Vec2[] {
  return offsetPolygon(points, -wallThickness / 2)
}

export function roomWallBandPath(
  points: Vec2[],
  wallThickness: number,
  map: (p: Vec2) => Vec2 = (p) => p,
): string {
  const half = wallThickness / 2
  const outer = offsetPolygon(points, half).map(map)
  const inner = offsetPolygon(points, -half).map(map)
  return `${ringToPath(outer)} ${ringToPath(inner)}`
}

function ringToPath(points: Vec2[]): string {
  if (points.length === 0) return ''
  const head = points[0]
  const rest = points
    .slice(1)
    .map((p) => `L ${p.x} ${p.y}`)
    .join(' ')
  return `M ${head.x} ${head.y} ${rest} Z`
}

export function pointsToSvg(points: Vec2[]): string {
  return points.map((p) => `${p.x},${p.y}`).join(' ')
}

type CornerPair = { outer: Vec2; inner: Vec2 }

function vertexMiterPair(prev: Vec2, curr: Vec2, next: Vec2, halfThickness: number): CornerPair {
  const nIn = exteriorNormal(prev, curr)
  const nOut = exteriorNormal(curr, next)
  const dIn = unitDir(prev, curr)
  const dOut = unitDir(curr, next)

  const pOut1 = { x: curr.x + nIn.x * halfThickness, y: curr.y + nIn.y * halfThickness }
  const pOut2 = { x: curr.x + nOut.x * halfThickness, y: curr.y + nOut.y * halfThickness }
  const pIn1 = { x: curr.x - nIn.x * halfThickness, y: curr.y - nIn.y * halfThickness }
  const pIn2 = { x: curr.x - nOut.x * halfThickness, y: curr.y - nOut.y * halfThickness }

  const outer =
    lineIntersect(pOut1, dIn, pOut2, dOut) ?? {
      x: (pOut1.x + pOut2.x) / 2,
      y: (pOut1.y + pOut2.y) / 2,
    }
  const inner =
    lineIntersect(pIn1, dIn, pIn2, dOut) ?? {
      x: (pIn1.x + pIn2.x) / 2,
      y: (pIn1.y + pIn2.y) / 2,
    }
  return { outer, inner }
}

function capCorner(at: Vec2, along: Vec2, halfThickness: number): CornerPair {
  const n = exteriorNormal(at, along)
  return {
    outer: { x: at.x + n.x * halfThickness, y: at.y + n.y * halfThickness },
    inner: { x: at.x - n.x * halfThickness, y: at.y - n.y * halfThickness },
  }
}

function neighborWall(
  wall: Wall,
  vertex: 'start' | 'end',
  walls: Wall[],
): { wall: Wall; at: 'start' | 'end' } | null {
  const p = vertex === 'start' ? wall.start : wall.end
  for (const other of walls) {
    if (other.id === wall.id) continue
    if (distance(other.start, p) < VERTEX_TOL) return { wall: other, at: 'start' }
    if (distance(other.end, p) < VERTEX_TOL) return { wall: other, at: 'end' }
  }
  return null
}

function pointAcrossNeighbor(neighbor: { wall: Wall; at: 'start' | 'end' }): Vec2 {
  return neighbor.at === 'start' ? neighbor.wall.end : neighbor.wall.start
}

function wallEndCorner(
  wall: Wall,
  end: 'start' | 'end',
  walls: Wall[],
  loopPrev: Vec2 | null,
  loopNext: Vec2 | null,
  halfThickness: number,
): CornerPair {
  const vertex = end === 'start' ? wall.start : wall.end
  const along = end === 'start' ? wall.end : wall.start

  if (end === 'start' && loopPrev) {
    return vertexMiterPair(loopPrev, vertex, along, halfThickness)
  }
  if (end === 'end' && loopNext) {
    return vertexMiterPair(along, vertex, loopNext, halfThickness)
  }

  const neighbor = neighborWall(wall, end, walls)
  if (neighbor) {
    const remote = pointAcrossNeighbor(neighbor)
    if (end === 'start') return vertexMiterPair(remote, vertex, along, halfThickness)
    return vertexMiterPair(along, vertex, remote, halfThickness)
  }
  return capCorner(vertex, along, halfThickness)
}

function pointAlongWall(wall: Wall, along: number): Vec2 {
  const dx = wall.end.x - wall.start.x
  const dy = wall.end.y - wall.start.y
  const length = Math.hypot(dx, dy)
  if (length < 1e-9) return { ...wall.start }
  const t = along / length
  return { x: wall.start.x + dx * t, y: wall.start.y + dy * t }
}

function stripPolygon(
  wall: Wall,
  along0: number,
  along1: number,
  startCorner: CornerPair,
  endCorner: CornerPair,
): Vec2[] {
  const dx = wall.end.x - wall.start.x
  const dy = wall.end.y - wall.start.y
  const length = Math.hypot(dx, dy)
  if (length < 1e-6 || along1 - along0 < 0.01) return []

  const useStart = along0 <= 0.02
  const useEnd = along1 >= length - 0.02

  if (useStart && useEnd) {
    return [startCorner.outer, endCorner.outer, endCorner.inner, startCorner.inner]
  }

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

  const outerStart = useStart ? startCorner.outer : { x: sx + nx, y: sy + ny }
  const outerEnd = useEnd ? endCorner.outer : { x: ex + nx, y: ey + ny }
  const innerEnd = useEnd ? endCorner.inner : { x: ex - nx, y: ey - ny }
  const innerStart = useStart ? startCorner.inner : { x: sx - nx, y: sy - ny }

  return [outerStart, outerEnd, innerEnd, innerStart]
}

function loopCornerPoints(wall: Wall, shape: Shape, walls: Wall[]): { prev: Vec2; next: Vec2 } | null {
  const loop = orderedRoomLoopWalls(shape, walls)
  if (loop.length < 3 || shape.points.length < 3) return null
  const n = shape.points.length
  for (let i = 0; i < n; i++) {
    if (loop[i]?.id !== wall.id) continue
    return {
      prev: shape.points[(i + n - 1) % n],
      next: shape.points[(i + 2) % n],
    }
  }
  return null
}

/** Wall strip quads with mitered joins at corners and gaps for openings. */
export function buildMiteredWallPlanStripPolygons(
  wall: Wall,
  openings: Opening[],
  allWalls: Wall[],
  shapeForRoom?: Shape | null,
): Vec2[][] {
  const dx = wall.end.x - wall.start.x
  const dy = wall.end.y - wall.start.y
  const length = Math.hypot(dx, dy)
  if (length < 1e-6) return []

  let loopPrev: Vec2 | null = null
  let loopNext: Vec2 | null = null
  if (shapeForRoom) {
    const corners = loopCornerPoints(wall, shapeForRoom, allWalls)
    if (corners) {
      loopPrev = corners.prev
      loopNext = corners.next
    }
  }

  const half = wall.thickness / 2
  const startCorner = wallEndCorner(wall, 'start', allWalls, loopPrev, loopNext, half)
  const endCorner = wallEndCorner(wall, 'end', allWalls, loopPrev, loopNext, half)

  const wallOpenings = openings
    .filter((o) => o.wallId === wall.id)
    .sort((a, b) => a.offset - b.offset)

  if (wallOpenings.length === 0) {
    const poly = stripPolygon(wall, 0, length, startCorner, endCorner)
    return poly.length ? [poly] : []
  }

  const polys: Vec2[][] = []
  let cursor = 0
  for (const opening of wallOpenings) {
    const gapStart = pointAlongWall(wall, opening.offset)
    const part = stripPolygon(
      wall,
      cursor,
      opening.offset,
      cursor <= 0.02
        ? startCorner
        : capCorner(pointAlongWall(wall, cursor), wall.end, half),
      capCorner(gapStart, wall.start, half),
    )
    if (part.length) polys.push(part)
    cursor = opening.offset + opening.width
  }
  const tail = stripPolygon(
    wall,
    cursor,
    length,
    capCorner(pointAlongWall(wall, cursor), wall.end, half),
    endCorner,
  )
  if (tail.length) polys.push(tail)
  return polys
}

export function roomLoopHasOpenings(loop: Wall[], openings: Opening[]): boolean {
  const ids = new Set(loop.map((w) => w.id))
  return openings.some((o) => ids.has(o.wallId))
}