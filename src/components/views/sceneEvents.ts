import {
  events as createPointerEvents,
  type DomEvent,
  type RootState,
} from '@react-three/fiber'
import * as THREE from 'three'

export const PICK_PRIORITY = {
  opening: 110,
  wall: 100,
  member: 90,
  asset: 85,
  stair: 80,
  roof: 70,
  shape: 15,
} as const

export function assignPickMetadata(
  obj: THREE.Object3D,
  kind: keyof typeof PICK_PRIORITY,
  id: string,
) {
  obj.userData.pickable = true
  obj.userData.pickKind = kind
  obj.userData.pickId = id
  obj.userData.pickPriority = PICK_PRIORITY[kind]
}

export function setNonPickable(obj: THREE.Object3D) {
  obj.userData.pickable = false
  obj.raycast = () => undefined
}

/** Prefer structural shells over floor slabs; ignore decorative helpers. */
export function createSceneEventManager(store: Parameters<typeof createPointerEvents>[0]) {
  const base = createPointerEvents(store)

  return {
    ...base,
    compute(event: DomEvent, state: RootState, previous?: RootState) {
      base.compute?.(event, state, previous)
    },
    filter(items: THREE.Intersection[], state: RootState) {
      const usable = items.filter((hit) => hit.object.userData?.pickable !== false)

      usable.sort((a, b) => {
        const pa = (a.object.userData?.pickPriority as number | undefined) ?? 0
        const pb = (b.object.userData?.pickPriority as number | undefined) ?? 0
        if (pb !== pa) return pb - pa
        return a.distance - b.distance
      })

      return base.filter ? base.filter(usable, state) : usable
    },
  }
}