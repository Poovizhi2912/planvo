import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js'
import * as THREE from 'three'
import type { PlacedAsset } from '../../model/types'
import { modelIdFromAsset, useModelLibrary } from '../../store/modelLibrary'
import { assignPickMetadata, setNonPickable } from './sceneEvents'
import type { useElementPicker } from './useElementPicker'

function ImportedAssetMesh({
  asset,
  elevation,
  selected,
  clipPlane,
  onPick,
}: {
  asset: PlacedAsset
  elevation: number
  selected: boolean
  clipPlane: THREE.Plane | null
  onPick: ReturnType<typeof useElementPicker>
}) {
  const modelId = modelIdFromAsset(asset.assetId)
  const model = useModelLibrary((s) => (modelId ? s.models[modelId] : undefined))
  const groupRef = useRef<THREE.Group>(null)
  const mixerRef = useRef<THREE.AnimationMixer | null>(null)

  const clone = useMemo(() => {
    if (!model) return null
    return SkeletonUtils.clone(model.scene)
  }, [model])

  useLayoutEffect(() => {
    const root = groupRef.current
    if (!root || !clone) return
    root.traverse((obj) => assignPickMetadata(obj, 'asset', asset.id))
  }, [asset.id, clone])

  useLayoutEffect(() => {
    if (!clone) return
    clone.traverse((obj) => {
      const mesh = obj as THREE.Mesh
      if (!mesh.isMesh) return
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
      for (const material of materials) {
        material.clippingPlanes = clipPlane ? [clipPlane] : []
        material.clipShadows = true
        material.needsUpdate = true
      }
    })
  }, [clone, clipPlane])

  useLayoutEffect(() => {
    if (!clone || !model || model.animations.length === 0) {
      mixerRef.current = null
      return
    }
    const mixer = new THREE.AnimationMixer(clone)
    for (const clip of model.animations) mixer.clipAction(clip).play()
    mixerRef.current = mixer
    return () => {
      mixer.stopAllAction()
      if (mixerRef.current === mixer) mixerRef.current = null
    }
  }, [clone, model])

  useFrame((_, delta) => {
    mixerRef.current?.update(delta)
  })

  if (!model || !clone) return null

  const { size } = model

  return (
    <group
      ref={groupRef}
      position={[asset.position.x, elevation, asset.position.y]}
      rotation={[0, asset.rotation, 0]}
      scale={asset.scale}
      onClick={onPick}
    >
      <primitive object={clone} />
      {selected && size.x > 0 && size.y > 0 && size.z > 0 && (
        <mesh position={[0, size.y / 2, 0]} ref={(mesh) => mesh && setNonPickable(mesh)}>
          <boxGeometry args={[size.x, size.y, size.z]} />
          <meshBasicMaterial color="#3b82f6" wireframe />
        </mesh>
      )}
    </group>
  )
}

export function AssetMesh({
  asset,
  elevation,
  selected,
  clipPlane,
  onPick,
}: {
  asset: PlacedAsset
  elevation: number
  selected: boolean
  clipPlane: THREE.Plane | null
  onPick: ReturnType<typeof useElementPicker>
}) {
  const modelId = modelIdFromAsset(asset.assetId)
  const hasModel = useModelLibrary((s) => (modelId ? s.models[modelId] != null : false))
  if (modelId && hasModel) {
    return (
      <ImportedAssetMesh
        asset={asset}
        elevation={elevation}
        selected={selected}
        clipPlane={clipPlane}
        onPick={onPick}
      />
    )
  }

  return (
    <mesh
      ref={(mesh) => mesh && assignPickMetadata(mesh, 'asset', asset.id)}
      position={[asset.position.x, elevation + 0.4, asset.position.y]}
      rotation={[0, asset.rotation, 0]}
      onClick={onPick}
    >
      <boxGeometry args={[1.2 * asset.scale, 0.75 * asset.scale, 0.6 * asset.scale]} />
      <meshStandardMaterial
        color={selected ? 0x3b82f6 : '#6366f1'}
        clippingPlanes={clipPlane ? [clipPlane] : []}
      />
    </mesh>
  )
}
