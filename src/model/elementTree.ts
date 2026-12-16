import { orderedRoomLoopWalls } from '../geometry/walls'
import type {
  Opening,
  SceneDocument,
  SceneElementRef,
  Shape,
  Stair,
  StructuralMember,
  Wall,
} from './types'

export interface ElementTreeNode {
  id: string
  ref: SceneElementRef
  label: string
  children: ElementTreeNode[]
}

function wallLabel(wall: Wall, index: number): string {
  if (wall.name?.trim()) return wall.name.trim()
  return `Wall ${index + 1}`
}

function openingLabel(opening: Opening): string {
  if (opening.name?.trim()) return opening.name.trim()
  if (opening.kind === 'door') return 'Door'
  if (opening.kind === 'window') return 'Window'
  return 'Opening'
}

function memberLabel(member: StructuralMember, index: number): string {
  if (member.name?.trim()) return member.name.trim()
  const base = member.kind === 'column' ? 'Column' : member.kind === 'beam' ? 'Beam' : 'Brace'
  return `${base} ${index + 1}`
}

function stairLabel(stair: Stair, index: number): string {
  if (stair.name?.trim()) return stair.name.trim()
  return `Stair ${index + 1}`
}

function wallNode(
  wall: Wall,
  wallIndex: number,
  openingsByWall: Map<string, Opening[]>,
): ElementTreeNode {
  const ref: SceneElementRef = { id: wall.id, kind: 'wall' }
  const openings = openingsByWall.get(wall.id) ?? []
  return {
    id: `wall-${wall.id}`,
    ref,
    label: wallLabel(wall, wallIndex),
    children: openings.map((opening) => ({
      id: `opening-${opening.id}`,
      ref: { id: opening.id, kind: 'opening' },
      label: openingLabel(opening),
      children: [],
    })),
  }
}

/** Scene elements on one level as a parent–child tree (rooms → walls → openings). */
export function buildLevelElementTree(
  doc: SceneDocument,
  levelId: string,
): ElementTreeNode[] {
  const walls = doc.walls.filter((w) => w.levelId === levelId)
  const shapes = doc.shapes.filter((s) => s.levelId === levelId)
  const members = doc.structuralMembers.filter((m) => m.levelId === levelId)
  const stairs = doc.stairs.filter((s) => s.levelId === levelId)
  const assets = doc.assets.filter((a) => a.levelId === levelId)
  const roofs = doc.roofs.filter((r) => r.levelId === levelId)

  const openingsByWall = new Map<string, Opening[]>()
  for (const opening of doc.openings) {
    const wall = doc.walls.find((w) => w.id === opening.wallId)
    if (!wall || wall.levelId !== levelId) continue
    const list = openingsByWall.get(opening.wallId) ?? []
    list.push(opening)
    openingsByWall.set(opening.wallId, list)
  }

  const roomShapes = shapes.filter((s) => s.kind === 'room')
  const roomIds = new Set(roomShapes.map((s) => s.id))
  const assignedWallIds = new Set<string>()
  const nodes: ElementTreeNode[] = []

  let looseWallIndex = 0

  for (const shape of roomShapes) {
    const roomWalls = orderedRoomLoopWalls(shape, walls)
    roomWalls.forEach((w) => assignedWallIds.add(w.id))
    const wallChildren = roomWalls.map((w, index) => wallNode(w, index, openingsByWall))
    nodes.push({
      id: `shape-${shape.id}`,
      ref: { id: shape.id, kind: 'shape' },
      label: shape.name,
      children: wallChildren,
    })
  }

  const looseWalls = walls.filter((w) => !w.roomId || !roomIds.has(w.roomId))
  for (const wall of looseWalls) {
    if (assignedWallIds.has(wall.id)) continue
    nodes.push(wallNode(wall, looseWallIndex++, openingsByWall))
  }

  const otherShapes = shapes.filter((s) => s.kind !== 'room')
  for (const shape of otherShapes) {
    nodes.push(shapeNode(shape))
  }

  members.forEach((member, index) => {
    nodes.push({
      id: `member-${member.id}`,
      ref: { id: member.id, kind: 'structuralMember' },
      label: memberLabel(member, index),
      children: [],
    })
  })

  stairs.forEach((stair, index) => {
    nodes.push({
      id: `stair-${stair.id}`,
      ref: { id: stair.id, kind: 'stair' },
      label: stairLabel(stair, index),
      children: [],
    })
  })

  for (const asset of assets) {
    nodes.push({
      id: `asset-${asset.id}`,
      ref: { id: asset.id, kind: 'asset' },
      label: asset.label?.trim() || 'Asset',
      children: [],
    })
  }

  for (const roof of roofs) {
    nodes.push({
      id: `roof-${roof.id}`,
      ref: { id: roof.id, kind: 'roof' },
      label: 'Roof',
      children: [],
    })
  }

  return nodes
}

function shapeNode(shape: Shape): ElementTreeNode {
  return {
    id: `shape-${shape.id}`,
    ref: { id: shape.id, kind: 'shape' },
    label: shape.name,
    children: [],
  }
}

export function countTreeNodes(nodes: ElementTreeNode[]): number {
  let n = 0
  const walk = (list: ElementTreeNode[]) => {
    for (const node of list) {
      n += 1
      walk(node.children)
    }
  }
  walk(nodes)
  return n
}