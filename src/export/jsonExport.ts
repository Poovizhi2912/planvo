import type { SceneDocument } from '../model/types'

export function exportSceneJson(doc: SceneDocument): string {
  return JSON.stringify(doc, null, 2)
}

export function downloadJson(doc: SceneDocument, filename = 'scene.json'): void {
  const blob = new Blob([exportSceneJson(doc)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export function parseSceneJson(text: string): SceneDocument {
  return JSON.parse(text) as SceneDocument
}