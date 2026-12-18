import { v4 as uuidv4 } from 'uuid'
import { parseSceneJson } from '../export/jsonExport'
import type { SceneElementRef } from '../model/types'
import { useSceneStore } from '../store/sceneStore'
import { importedAssetKey, useModelLibrary } from '../store/modelLibrary'
import { parseModelFiles } from './gltfImport'

export type ImportResult = { kind: 'scene' } | { kind: 'models'; count: number }

function isGlb(file: File): boolean {
  return file.name.toLowerCase().endsWith('.glb') || file.type === 'model/gltf-binary'
}

function isGltf(file: File): boolean {
  return file.name.toLowerCase().endsWith('.gltf') || file.type === 'model/gltf+json'
}

function isJson(file: File): boolean {
  const name = file.name.toLowerCase()
  return name.endsWith('.json') || file.type === 'application/json'
}

function modelLabel(file: File): string {
  return file.name.replace(/\.(glb|gltf)$/i, '') || 'Imported model'
}

/**
 * JSON replaces the scene. GLB/GLTF files are placed on the active floor.
 * A .gltf may be selected together with its .bin and image files.
 */
export async function importFiles(files: File[]): Promise<ImportResult> {
  const gltfs = files.filter(isGltf)
  const glbs = files.filter(isGlb)
  const resources = files.filter((file) => !isGltf(file) && !isGlb(file) && !isJson(file))

  const packages: { main: File; files: File[] }[] = [
    ...gltfs.map((main) => ({ main, files: [main, ...resources] })),
    ...glbs.map((main) => ({ main, files: [main] })),
  ]

  const json = files.find(isJson)
  if (json) {
    let doc
    try {
      doc = parseSceneJson(await json.text())
    } catch {
      throw new Error('That JSON file could not be read.')
    }
    if (!doc || !Array.isArray(doc.levels) || !Array.isArray(doc.walls)) {
      throw new Error('That JSON file is not a Planvo scene.')
    }
    useSceneStore.getState().loadDocument(doc)
  }

  if (packages.length === 0) {
    if (!json) throw new Error('Choose a JSON, GLB, or GLTF file.')
    return { kind: 'scene' }
  }

  const store = useSceneStore.getState()
  const levelId = store.activeLevelId || store.document.levels[0]?.id
  if (!levelId) throw new Error('Add a floor before importing a model.')

  let edge = 0
  const placed: SceneElementRef[] = []

  for (const [index, pack] of packages.entries()) {
    const parsed = await parseModelFiles(pack.files)
    const modelId = uuidv4()
    useModelLibrary.getState().register({
      id: modelId,
      name: modelLabel(pack.main),
      scene: parsed.scene,
      animations: parsed.animations,
      size: parsed.size,
    })

    const x = index === 0 ? 0 : edge + parsed.size.x / 2
    edge = (index === 0 ? parsed.size.x / 2 : x + parsed.size.x / 2) + 0.5

    const id = store.addAsset({
      levelId,
      position: { x, y: 0 },
      rotation: 0,
      scale: 1,
      assetId: importedAssetKey(modelId),
      label: modelLabel(pack.main),
    })
    placed.push({ id, kind: 'asset' })
  }

  const primary = placed[0]
  if (primary) store.select(placed.length === 1 ? [primary] : placed)
  return { kind: 'models', count: packages.length }
}
