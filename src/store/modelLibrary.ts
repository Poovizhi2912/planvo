import * as THREE from 'three'
import { create } from 'zustand'

const IMPORTED_PREFIX = 'imported:'

export interface ImportedModelRecord {
  id: string
  name: string
  scene: THREE.Group
  animations: THREE.AnimationClip[]
  size: { x: number; y: number; z: number }
}

interface ModelLibraryState {
  models: Record<string, ImportedModelRecord>
  register: (model: ImportedModelRecord) => void
}

export const useModelLibrary = create<ModelLibraryState>((set) => ({
  models: {},
  register: (model) =>
    set((state) => ({
      models: { ...state.models, [model.id]: model },
    })),
}))

export function importedAssetKey(modelId: string): string {
  return `${IMPORTED_PREFIX}${modelId}`
}

export function modelIdFromAsset(assetId: string): string | null {
  return assetId.startsWith(IMPORTED_PREFIX) ? assetId.slice(IMPORTED_PREFIX.length) : null
}
