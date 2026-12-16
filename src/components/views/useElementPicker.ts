import { useCallback } from 'react'
import type { ThreeEvent } from '@react-three/fiber'
import type { Object3D } from 'three'
import type { ElementKind } from '../../model/types'
import { useSceneStore } from '../../store/sceneStore'

const KIND_MAP: Record<string, ElementKind> = {
  wall: 'wall',
  opening: 'opening',
  shape: 'shape',
  member: 'structuralMember',
  stair: 'stair',
  roof: 'roof',
  asset: 'asset',
}

export function useElementPicker() {
  const select = useSceneStore((s) => s.select)
  const toggleSelect = useSceneStore((s) => s.toggleSelect)

  return useCallback(
    (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation()
      let obj: Object3D | null = e.object
      while (obj) {
        const id = obj.userData?.pickId as string | undefined
        const kindKey = obj.userData?.pickKind as string | undefined
        const kind = kindKey ? KIND_MAP[kindKey] : undefined
        if (id && kind) {
          const multi = e.nativeEvent.ctrlKey || e.nativeEvent.metaKey
          if (multi) toggleSelect({ id, kind })
          else select([{ id, kind }])
          return
        }
        obj = obj.parent
      }
    },
    [select, toggleSelect],
  )
}