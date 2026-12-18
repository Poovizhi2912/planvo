import * as THREE from 'three'
import type { Opening, Wall } from '../../model/types'
import { openingFrame3D } from '../../geometry/openings'
import { isSelected } from '../../store/sceneStore'
import { useSceneStore } from '../../store/sceneStore'
import { assignPickMetadata } from './sceneEvents'
import { usePaintHover, type useElementPicker } from './useElementPicker'

const JAMB = 0.055
const FRAME_DEPTH_RATIO = 1.02

function DoorAssembly({
  frame,
  selected,
  onPick,
  openingId,
  swing = 'inside',
  rotation = 0,
}: {
  frame: NonNullable<ReturnType<typeof openingFrame3D>>
  selected: boolean
  onPick: ReturnType<typeof useElementPicker>
  openingId: string
  swing?: 'inside' | 'outside'
  rotation?: 0 | 180
}) {
  const { width: w, height: h, depth } = frame
  const j = Math.min(JAMB, w * 0.12, h * 0.08)
  const innerW = Math.max(w - j * 2, 0.2)
  const innerH = Math.max(h - j, 0.4)
  const frameColor = selected ? 0x3b82f6 : 0x5c4033
  const leafColor = selected ? 0x60a5fa : 0x8b6914
  const depthScaled = depth * FRAME_DEPTH_RATIO
  const leafZ = (swing === 'outside' ? -1 : 1) * depthScaled * 0.22
  const leafMirror = rotation === 180 ? -1 : 1

  const register = (mesh: THREE.Mesh | null) => {
    if (mesh) assignPickMetadata(mesh, 'opening', openingId)
  }

  return (
    <group position={frame.position} rotation={[0, frame.rotationY, 0]}>
      {/* Left jamb */}
      <mesh
        ref={register}
        position={[-w / 2 + j / 2, 0, 0]}
        castShadow
        receiveShadow
        onClick={onPick}
      >
        <boxGeometry args={[j, h, depthScaled]} />
        <meshStandardMaterial color={frameColor} roughness={0.75} />
      </mesh>
      {/* Right jamb */}
      <mesh
        ref={register}
        position={[w / 2 - j / 2, 0, 0]}
        castShadow
        receiveShadow
        onClick={onPick}
      >
        <boxGeometry args={[j, h, depthScaled]} />
        <meshStandardMaterial color={frameColor} roughness={0.75} />
      </mesh>
      {/* Header */}
      <mesh ref={register} position={[0, h / 2 - j / 2, 0]} castShadow onClick={onPick}>
        <boxGeometry args={[w, j, depthScaled]} />
        <meshStandardMaterial color={frameColor} roughness={0.75} />
      </mesh>
      {/* Threshold */}
      <mesh
        ref={register}
        position={[0, -h / 2 + j * 0.35, 0]}
        castShadow
        receiveShadow
        onClick={onPick}
      >
        <boxGeometry args={[w, j * 0.45, depthScaled * 1.05]} />
        <meshStandardMaterial color={0x4a3728} roughness={0.85} />
      </mesh>
      {/* Door leaf — closed; mirror X when hinge is on the opposite jamb */}
      <group scale={[leafMirror, 1, 1]}>
        <mesh
          ref={register}
          position={[0, -h / 2 + innerH / 2, leafZ]}
          castShadow
          receiveShadow
          onClick={onPick}
        >
          <boxGeometry args={[innerW, innerH, 0.04]} />
          <meshStandardMaterial color={leafColor} roughness={0.65} metalness={0.05} />
        </mesh>
        <mesh
          ref={register}
          position={[innerW * 0.38, -h / 2 + innerH * 0.48, 0.03]}
          onClick={onPick}
        >
          <sphereGeometry args={[0.03, 12, 12]} />
          <meshStandardMaterial color={0xc0a050} metalness={0.85} roughness={0.25} />
        </mesh>
      </group>
    </group>
  )
}

function WindowAssembly({
  frame,
  selected,
  onPick,
  openingId,
}: {
  frame: NonNullable<ReturnType<typeof openingFrame3D>>
  selected: boolean
  onPick: ReturnType<typeof useElementPicker>
  openingId: string
}) {
  const { width: w, height: h, depth } = frame
  const j = Math.min(JAMB, w * 0.1, h * 0.1)
  const innerW = Math.max(w - j * 2, 0.15)
  const innerH = Math.max(h - j * 2, 0.15)
  const frameColor = selected ? 0x3b82f6 : 0xe8e6e1
  const depthScaled = depth * FRAME_DEPTH_RATIO

  const register = (mesh: THREE.Mesh | null) => {
    if (mesh) assignPickMetadata(mesh, 'opening', openingId)
  }

  return (
    <group position={frame.position} rotation={[0, frame.rotationY, 0]}>
      <mesh
        ref={register}
        position={[-w / 2 + j / 2, 0, 0]}
        castShadow
        onClick={onPick}
      >
        <boxGeometry args={[j, h, depthScaled]} />
        <meshStandardMaterial color={frameColor} roughness={0.5} metalness={0.15} />
      </mesh>
      <mesh
        ref={register}
        position={[w / 2 - j / 2, 0, 0]}
        castShadow
        onClick={onPick}
      >
        <boxGeometry args={[j, h, depthScaled]} />
        <meshStandardMaterial color={frameColor} roughness={0.5} metalness={0.15} />
      </mesh>
      <mesh ref={register} position={[0, h / 2 - j / 2, 0]} castShadow onClick={onPick}>
        <boxGeometry args={[w, j, depthScaled]} />
        <meshStandardMaterial color={frameColor} roughness={0.5} metalness={0.15} />
      </mesh>
      <mesh ref={register} position={[0, -h / 2 + j / 2, 0]} castShadow onClick={onPick}>
        <boxGeometry args={[w, j, depthScaled]} />
        <meshStandardMaterial color={frameColor} roughness={0.5} metalness={0.15} />
      </mesh>
      {/* Mullion */}
      <mesh ref={register} position={[0, 0, 0]} onClick={onPick}>
        <boxGeometry args={[j * 0.65, innerH, depthScaled * 0.85]} />
        <meshStandardMaterial color={frameColor} roughness={0.5} metalness={0.2} />
      </mesh>
      <mesh ref={register} position={[0, 0, 0]} onClick={onPick}>
        <boxGeometry args={[innerW, j * 0.65, depthScaled * 0.85]} />
        <meshStandardMaterial color={frameColor} roughness={0.5} metalness={0.2} />
      </mesh>
      {/* Glass */}
      <mesh ref={register} position={[0, 0, 0]} onClick={onPick}>
        <boxGeometry args={[innerW, innerH, 0.012]} />
        <meshPhysicalMaterial
          color={selected ? 0x93c5fd : 0xa8d4f0}
          transparent
          opacity={0.42}
          roughness={0.05}
          metalness={0}
          transmission={0.55}
          thickness={0.02}
        />
      </mesh>
    </group>
  )
}

export function OpeningMeshes({
  wall,
  baseY,
  openings,
  onPick,
}: {
  wall: Wall
  baseY: number
  openings: Opening[]
  onPick: ReturnType<typeof useElementPicker>
}) {
  const selection = useSceneStore((s) => s.selection)
  const paintHover = usePaintHover()

  return (
    <>
      {openings
        .filter((o) => o.wallId === wall.id)
        .map((opening) => {
          const frame = openingFrame3D(wall, baseY, opening)
          if (!frame) return null
          const selected = isSelected(selection, opening.id, 'opening')

          if (opening.kind === 'window') {
            return (
              <group key={opening.id} {...paintHover}>
                <WindowAssembly
                  frame={frame}
                  selected={selected}
                  onPick={onPick}
                  openingId={opening.id}
                />
              </group>
            )
          }

          if (opening.kind === 'door') {
            return (
              <group key={opening.id} {...paintHover}>
              <DoorAssembly
                frame={frame}
                selected={selected}
                onPick={onPick}
                openingId={opening.id}
                swing={opening.swing ?? 'inside'}
                rotation={opening.rotation ?? 0}
              />
              </group>
            )
          }

          return null
        })}
    </>
  )
}