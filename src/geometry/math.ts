import type { Vec2 } from '../model/types'

export function distance(a: Vec2, b: Vec2): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  return Math.hypot(dx, dy)
}

export function midpoint(a: Vec2, b: Vec2): Vec2 {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
}

export function polygonArea(points: Vec2[]): number {
  if (points.length < 3) return 0
  let sum = 0
  for (let i = 0; i < points.length; i++) {
    const j = (i + 1) % points.length
    sum += points[i].x * points[j].y - points[j].x * points[i].y
  }
  return Math.abs(sum) / 2
}

export function snapValue(value: number, grid: number): number {
  if (grid <= 0) return value
  return Math.round(value / grid) * grid
}

export function snapPoint(p: Vec2, grid: number): Vec2 {
  return { x: snapValue(p.x, grid), y: snapValue(p.y, grid) }
}

/** Plan XZ: scene storage uses X/Y plan mapped to Three.js X/Z */
export function planToWorld3D(p: Vec2, elevationY: number): [number, number, number] {
  return [p.x, elevationY, p.y]
}

export function wallAngle(start: Vec2, end: Vec2): number {
  return Math.atan2(end.y - start.y, end.x - start.x)
}

/** Keep `start` and direction from `start`→`end`; set segment length in meters. */
export function segmentEndAtLength(start: Vec2, end: Vec2, lengthM: number): Vec2 {
  const span = distance(start, end)
  const angle = span < 1e-9 ? 0 : wallAngle(start, end)
  return {
    x: start.x + lengthM * Math.cos(angle),
    y: start.y + lengthM * Math.sin(angle),
  }
}

export function perpendicularOffset(start: Vec2, end: Vec2, dist: number): Vec2 {
  const angle = wallAngle(start, end)
  const nx = -Math.sin(angle)
  const ny = Math.cos(angle)
  return { x: nx * dist, y: ny * dist }
}

export function projectOntoSegment(
  point: Vec2,
  start: Vec2,
  end: Vec2,
): { t: number; distance: number; point: Vec2; segmentLength: number } {
  const dx = end.x - start.x
  const dy = end.y - start.y
  const segmentLength = Math.hypot(dx, dy)
  if (segmentLength < 1e-9) {
    return { t: 0, distance: distance(point, start), point: { ...start }, segmentLength: 0 }
  }
  let t = ((point.x - start.x) * dx + (point.y - start.y) * dy) / (segmentLength * segmentLength)
  t = Math.max(0, Math.min(1, t))
  const proj = { x: start.x + t * dx, y: start.y + t * dy }
  return { t, distance: distance(point, proj), point: proj, segmentLength }
}