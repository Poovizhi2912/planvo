import type { Vec2 } from '../../model/types'
import { snapPoint } from '../../geometry/math'

export function screenToWorld(
  sx: number,
  sy: number,
  pan: Vec2,
  scale: number,
  viewHeight: number,
): Vec2 {
  return { x: (sx - pan.x) / scale, y: (viewHeight - sy + pan.y) / scale }
}

export function pointerToWorld(
  clientX: number,
  clientY: number,
  svg: SVGSVGElement,
  viewWidth: number,
  viewHeight: number,
  pan: Vec2,
  scale: number,
): Vec2 {
  const rect = svg.getBoundingClientRect()
  const sx = ((clientX - rect.left) / rect.width) * viewWidth
  const sy = ((clientY - rect.top) / rect.height) * viewHeight
  return screenToWorld(sx, sy, pan, scale, viewHeight)
}

export function applySnap(
  p: Vec2,
  snapEnabled: boolean,
  gridSize: number,
): Vec2 {
  if (!snapEnabled || gridSize <= 0) return p
  return snapPoint(p, gridSize)
}

export function nearPoint(a: Vec2, b: Vec2, tolerance: number): boolean {
  return Math.hypot(a.x - b.x, a.y - b.y) <= tolerance
}