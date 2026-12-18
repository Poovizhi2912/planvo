import type { ThreeEvent } from '@react-three/fiber'
import type { Object3D } from 'three'
import { classifyFace, resolvePaintTargets, type PaintHit } from '../../geometry/wallPaint'
import { useSceneStore } from '../../store/sceneStore'
import { useUiStore } from '../../store/uiStore'

const CLEAR_MS = 80
let clearTimer: number | null = null

function cancelClearPaintHover() {
  if (clearTimer == null) return
  window.clearTimeout(clearTimer)
  clearTimer = null
}

export function scheduleClearPaintHover() {
  cancelClearPaintHover()
  clearTimer = window.setTimeout(() => {
    clearTimer = null
    if (useUiStore.getState().planTool !== 'paint') return
    useUiStore.getState().setPaintHover([])
  }, CLEAR_MS)
}

export function previewPaintHit(hit: PaintHit) {
  cancelClearPaintHover()
  const ui = useUiStore.getState()
  if (ui.planTool !== 'paint') return
  const targets = resolvePaintTargets(hit, ui.paintScope, useSceneStore.getState().document)
  ui.setPaintHover(targets)
}

export function applyPaintHit(hit: PaintHit) {
  const ui = useUiStore.getState()
  if (ui.planTool !== 'paint') return false
  const scene = useSceneStore.getState()
  const targets = resolvePaintTargets(hit, ui.paintScope, scene.document)
  scene.paintFaces(targets, ui.paintColor)
  if (hit.wallId) scene.select([{ id: hit.wallId, kind: 'wall' }])
  else if (hit.shapeId) scene.select([{ id: hit.shapeId, kind: 'shape' }])
  return true
}

function readPick(object: Object3D): { id: string; kind: string } | null {
  let obj: Object3D | null = object
  while (obj) {
    const id = obj.userData?.pickId as string | undefined
    const kind = obj.userData?.pickKind as string | undefined
    if (id && kind) return { id, kind }
    obj = obj.parent
  }
  return null
}

export function paintHitFromPointer(event: ThreeEvent<PointerEvent | MouseEvent>): PaintHit | null {
  const picked = readPick(event.object)
  if (!picked) return null
  const doc = useSceneStore.getState().document
  const point = { x: event.point.x, y: event.point.z }

  if (picked.kind === 'wall' || picked.kind === 'opening') {
    const wallId =
      picked.kind === 'wall'
        ? picked.id
        : doc.openings.find((opening) => opening.id === picked.id)?.wallId
    const wall = wallId ? doc.walls.find((item) => item.id === wallId) : undefined
    if (!wall) return null
    const room = wall.roomId ? (doc.shapes.find((shape) => shape.id === wall.roomId) ?? null) : null
    return {
      wallId: wall.id,
      face: classifyFace(wall, point, room),
      levelId: wall.levelId,
    }
  }

  if (picked.kind === 'shape') {
    const shape = doc.shapes.find((item) => item.id === picked.id)
    if (!shape) return null
    return { shapeId: shape.id, levelId: shape.levelId }
  }

  return null
}
