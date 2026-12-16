import type { Vec2 } from '../../model/types'

/** Screen pixels per meter at 100% camera zoom. */
export const DEFAULT_PLAN_SCALE = 48

export const DEFAULT_PLAN_ZOOM_PERCENT = 100

/** Plan camera cannot zoom out past this. */
export const MIN_PLAN_ZOOM_PERCENT = 32

export const MIN_PLAN_SCALE =
  (DEFAULT_PLAN_SCALE * MIN_PLAN_ZOOM_PERCENT) / DEFAULT_PLAN_ZOOM_PERCENT

/** Pan offset so world (0, 0) sits at the viewport center. */
export function panCenteredOnOrigin(viewW: number, viewH: number): Vec2 {
  return { x: viewW / 2, y: -viewH / 2 }
}

export function zoomPercentFromScale(scale: number): number {
  return Math.round((scale / DEFAULT_PLAN_SCALE) * DEFAULT_PLAN_ZOOM_PERCENT)
}