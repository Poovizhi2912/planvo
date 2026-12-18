import * as THREE from 'three'
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

const DRACO_DECODER_PATH = 'https://www.gstatic.com/draco/versioned/decoders/1.5.7/'

/** Leave real architectural sizes alone. Only rescale extreme files so they stay visible. */
const MIN_EXTENT = 0.25
const MAX_EXTENT = 60
const FIT_EXTENT = 4

export interface ParsedGltfModel {
  scene: THREE.Group
  animations: THREE.AnimationClip[]
  size: { x: number; y: number; z: number }
}

let dracoLoader: DRACOLoader | null = null

function sharedDracoLoader(): DRACOLoader {
  if (!dracoLoader) {
    dracoLoader = new DRACOLoader()
    dracoLoader.setDecoderPath(DRACO_DECODER_PATH)
  }
  return dracoLoader
}

function basename(url: string): string {
  const clean = decodeURIComponent(url.split('?')[0]?.split('#')[0] ?? url)
  const parts = clean.split(/[/\\]/)
  return (parts[parts.length - 1] ?? clean).toLowerCase()
}

function isGlb(file: File): boolean {
  return file.name.toLowerCase().endsWith('.glb') || file.type === 'model/gltf-binary'
}

function isGltf(file: File): boolean {
  return file.name.toLowerCase().endsWith('.gltf') || file.type === 'model/gltf+json'
}

interface GltfJson {
  buffers?: { uri?: string }[]
  images?: { uri?: string }[]
}

function externalUris(json: GltfJson): string[] {
  const uris: string[] = []
  for (const buffer of json.buffers ?? []) {
    if (buffer.uri && !buffer.uri.startsWith('data:')) uris.push(buffer.uri)
  }
  for (const image of json.images ?? []) {
    if (image.uri && !image.uri.startsWith('data:')) uris.push(image.uri)
  }
  return uris
}

function missingResourceNames(uris: string[], files: File[]): string[] {
  const names = new Set(files.map((file) => file.name.toLowerCase()))
  const missing: string[] = []
  for (const uri of uris) {
    if (!names.has(basename(uri))) missing.push(uri)
  }
  return missing
}

function prepareScene(scene: THREE.Group): { root: THREE.Group; size: { x: number; y: number; z: number } } {
  const shifted = new THREE.Group()
  shifted.add(scene)
  shifted.updateMatrixWorld(true)

  const box = new THREE.Box3().setFromObject(shifted)
  if (box.isEmpty()) {
    throw new Error('That file has no visible 3D geometry.')
  }

  const raw = box.getSize(new THREE.Vector3())
  const center = box.getCenter(new THREE.Vector3())
  shifted.position.set(-center.x, -box.min.y, -center.z)

  const maxDim = Math.max(raw.x, raw.y, raw.z)
  let fit = 1
  if (maxDim > MAX_EXTENT) fit = FIT_EXTENT / maxDim
  else if (maxDim > 0 && maxDim < MIN_EXTENT) fit = FIT_EXTENT / maxDim

  const root = new THREE.Group()
  root.add(shifted)
  root.scale.setScalar(fit)
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh
    if (!mesh.isMesh) return
    mesh.castShadow = true
    mesh.receiveShadow = true
  })

  return {
    root,
    size: { x: raw.x * fit, y: raw.y * fit, z: raw.z * fit },
  }
}

function createLoader(files: File[]): GLTFLoader {
  const byName = new Map<string, string>()
  for (const file of files) {
    byName.set(file.name.toLowerCase(), URL.createObjectURL(file))
  }

  const manager = new THREE.LoadingManager()
  manager.setURLModifier((url) => {
    if (url.startsWith('data:') || url.startsWith('blob:')) return url
    return byName.get(basename(url)) ?? url
  })

  const loader = new GLTFLoader(manager)
  loader.setDRACOLoader(sharedDracoLoader())
  loader.setMeshoptDecoder(MeshoptDecoder)
  return loader
}

/** Parse a GLB, or a GLTF plus any companion files selected with it. */
export async function parseModelFiles(files: File[]): Promise<ParsedGltfModel> {
  const glb = files.find(isGlb)
  const gltf = files.find(isGltf)
  if (!glb && !gltf) {
    throw new Error('Choose a .glb or .gltf file.')
  }

  const loader = createLoader(files)

  try {
    if (glb) {
      const buffer = await glb.arrayBuffer()
      const parsed = await loader.parseAsync(buffer, '')
      const prepared = prepareScene(parsed.scene)
      return { scene: prepared.root, animations: parsed.animations, size: prepared.size }
    }

    const text = await gltf!.text()
    let json: GltfJson
    try {
      json = JSON.parse(text) as GltfJson
    } catch {
      throw new Error('That GLTF file is not valid JSON.')
    }
    const missing = missingResourceNames(externalUris(json), files)
    if (missing.length > 0) {
      throw new Error(
        `This GLTF needs other files. Select them together with the .gltf: ${missing.join(', ')}`,
      )
    }
    const parsed = await loader.parseAsync(text, '')
    const prepared = prepareScene(parsed.scene)
    return { scene: prepared.root, animations: parsed.animations, size: prepared.size }
  } catch (err) {
    if (err instanceof Error) throw err
    throw new Error('Could not read that 3D model.')
  }
}
