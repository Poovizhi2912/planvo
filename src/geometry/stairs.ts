import type { Stair, Vec2 } from '../model/types'

/** Default clear width, centered on the line between the two points. */
export const DEFAULT_STAIR_WIDTH = 1.2

/** Ignore a second click closer than this so a double-click does not create a stair. */
export const MIN_STAIR_RUN = 0.4

/** Target riser. Step count follows the floor-to-floor rise. */
const TARGET_RISER = 0.175

export function stairStepCount(rise: number): number {
  if (!(rise > 0)) return 2
  return Math.max(2, Math.round(rise / TARGET_RISER))
}

export type StairRun = Pick<Stair, 'origin' | 'width' | 'run' | 'rise' | 'steps' | 'rotation'>

/** Stair whose centerline runs from the first point to the second. */
export function stairFromEndpoints(
  start: Vec2,
  end: Vec2,
  rise: number,
  width = DEFAULT_STAIR_WIDTH,
): StairRun {
  const dx = end.x - start.x
  const dy = end.y - start.y
  return {
    origin: { x: start.x, y: start.y },
    width,
    run: Math.hypot(dx, dy),
    rise,
    steps: stairStepCount(rise),
    rotation: Math.atan2(dy, dx),
  }
}

function basis(rotation: number) {
  const alongX = Math.cos(rotation)
  const alongY = Math.sin(rotation)
  return {
    alongX,
    alongY,
    perpX: -alongY,
    perpY: alongX,
  }
}

/** Closed footprint. Width is centered on the run. */
export function stairFootprint(stair: Pick<Stair, 'origin' | 'run' | 'width' | 'rotation'>): Vec2[] {
  const { alongX, alongY, perpX, perpY } = basis(stair.rotation)
  const half = stair.width / 2
  const ox = stair.origin.x
  const oy = stair.origin.y
  const ex = ox + alongX * stair.run
  const ey = oy + alongY * stair.run
  return [
    { x: ox + perpX * half, y: oy + perpY * half },
    { x: ex + perpX * half, y: ey + perpY * half },
    { x: ex - perpX * half, y: ey - perpY * half },
    { x: ox - perpX * half, y: oy - perpY * half },
  ]
}

/** Tread lines across the width, one between each step. */
export function stairTreadLines(
  stair: Pick<Stair, 'origin' | 'run' | 'width' | 'rotation' | 'steps'>,
): { a: Vec2; b: Vec2 }[] {
  const count = Math.max(1, stair.steps)
  if (!(stair.run > 0) || count < 2) return []
  const { alongX, alongY, perpX, perpY } = basis(stair.rotation)
  const half = stair.width / 2
  const lines: { a: Vec2; b: Vec2 }[] = []
  for (let i = 1; i < count; i++) {
    const t = (i / count) * stair.run
    const x = stair.origin.x + alongX * t
    const y = stair.origin.y + alongY * t
    lines.push({
      a: { x: x + perpX * half, y: y + perpY * half },
      b: { x: x - perpX * half, y: y - perpY * half },
    })
  }
  return lines
}

/** Up-direction marker along the centerline, toward the second point. */
export function stairUpArrow(stair: Pick<Stair, 'origin' | 'run' | 'width' | 'rotation'>): {
  tail: Vec2
  head: Vec2
  left: Vec2
  right: Vec2
} | null {
  if (stair.run < 0.5) return null
  const { alongX, alongY, perpX, perpY } = basis(stair.rotation)
  const wing = Math.min(stair.width * 0.28, stair.run * 0.16)
  const tailT = stair.run * 0.22
  const tipT = stair.run * 0.78
  const tip = {
    x: stair.origin.x + alongX * tipT,
    y: stair.origin.y + alongY * tipT,
  }
  const head = {
    x: tip.x - alongX * wing,
    y: tip.y - alongY * wing,
  }
  return {
    tail: {
      x: stair.origin.x + alongX * tailT,
      y: stair.origin.y + alongY * tailT,
    },
    head: tip,
    left: { x: head.x + perpX * wing * 0.55, y: head.y + perpY * wing * 0.55 },
    right: { x: head.x - perpX * wing * 0.55, y: head.y - perpY * wing * 0.55 },
  }
}
