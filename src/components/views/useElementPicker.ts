import { useCallback } from 'react'
import type { ThreeEvent } from '@react-three/fiber'
import type { Object3D } from 'three'
import type { ElementKind } from '../../model/types'
import { useSceneStore } from '../../store/sceneStore'
import { useUiStore } from '../../store/uiStore'
import { applyPaintHit, paintHitFromPointer, previewPaintHit, scheduleClearPaintHover } from './paintTool'

const KIND_MAP: Record<string, ElementKind> = {
  wall: 'wall',
  opening: 'opening',
  shape: 'shape',
  member: 'structuralMember',
  stair: 'stair',
  roof: 'roof',
  asset: 'asset',
}

function readPick(object: Object3D): { id: string; kind: ElementKind } | null {
  let obj: Object3D | null = object
  while (obj) {
    const id = obj.userData?.pickId as string | undefined
    const kindKey = obj.userData?.pickKind as string | undefined
    const kind = kindKey ? KIND_MAP[kindKey] : undefined
    if (id && kind) return { id, kind }
    obj = obj.parent
  }
  return null
}

export function useElementPicker() {
  const select = useSceneStore((s) => s.select)
  const toggleSelect = useSceneStore((s) => s.toggleSelect)

  return useCallback(
    (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation()
      if (useUiStore.getState().planTool === 'paint') {
        const hit = paintHitFromPointer(e)
        if (hit) applyPaintHit(hit)
        return
      }
      const picked = readPick(e.object)
      if (!picked) return
      const multi = e.nativeEvent.ctrlKey || e.nativeEvent.metaKey
      if (multi) toggleSelect(picked)
      else select([picked])
    },
    [select, toggleSelect],
  )
}

export function usePaintHover() {
  const onPointerMove = useCallback((e: ThreeEvent<PointerEvent>) => {
    if (useUiStore.getState().planTool !== 'paint') return
    const hit = paintHitFromPointer(e)
    if (hit) previewPaintHit(hit)
  }, [])

  const onPointerLeave = useCallback(() => {
    if (useUiStore.getState().planTool !== 'paint') return
    scheduleClearPaintHover()
  }, [])

  return { onPointerMove, onPointerLeave }
}
