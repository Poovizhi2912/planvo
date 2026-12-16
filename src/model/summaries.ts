import { polygonArea } from '../geometry/math'
import type { SceneDocument } from './types'

export interface SceneSummary {
  wallCount: number
  shapeCount: number
  memberCount: number
  columnCount: number
  openingCount: number
  stairCount: number
  elementTotal: number
  totalFloorArea: number
  levelAreas: { levelId: string; name: string; area: number }[]
}

export function computeSceneSummary(doc: SceneDocument): SceneSummary {
  const levelAreas = doc.levels.map((level) => {
    const shapes = doc.shapes.filter(
      (s) => s.levelId === level.id && s.kind === 'room',
    )
    const area = shapes.reduce((sum, s) => sum + polygonArea(s.points), 0)
    return { levelId: level.id, name: level.name, area }
  })

  const totalFloorArea = levelAreas.reduce((s, l) => s + l.area, 0)

  const columnCount = doc.structuralMembers.filter((m) => m.kind === 'column').length
  const elementTotal =
    doc.walls.length +
    doc.shapes.length +
    doc.structuralMembers.length +
    doc.openings.length +
    doc.stairs.length +
    doc.roofs.length +
    doc.assets.length

  return {
    wallCount: doc.walls.length,
    shapeCount: doc.shapes.length,
    memberCount: doc.structuralMembers.length,
    columnCount,
    openingCount: doc.openings.length,
    stairCount: doc.stairs.length,
    elementTotal,
    totalFloorArea,
    levelAreas,
  }
}