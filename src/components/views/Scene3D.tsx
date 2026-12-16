import { useLayoutEffect, useMemo, useRef, useEffect } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import {
  GizmoHelper,
  GizmoViewport,
  OrbitControls,
  OrthographicCamera,
  PerspectiveCamera,
} from '@react-three/drei'
import * as THREE from 'three'
import { useSceneStore, isSelected } from '../../store/sceneStore'
import { useUiStore } from '../../store/uiStore'
import { buildWallSegments, roomLoopCornerPad } from '../../geometry/walls'
import type { Shape, Wall } from '../../model/types'
import { assignPickMetadata, createSceneEventManager, setNonPickable } from './sceneEvents'
import { useElementPicker } from './useElementPicker'
import { FirstPersonExplorer } from './FirstPersonExplorer'
import { OpeningMeshes } from './OpeningMeshes'

/** World origin — default orbit target and grid center. */
const ORBIT_TARGET: [number, number, number] = [0, 0, 0]

const MIN_ORBIT_DISTANCE = 4
const MAX_ORBIT_DISTANCE = 72
const MIN_ORTHO_ZOOM = 10
const MAX_ORTHO_ZOOM = 96

/** Default perspective orbit (origin target). */
const DEFAULT_PERSPECTIVE_POSITION: [number, number, number] = [14, 11, 14]
/** Top-down plan-like orthographic view centered on origin. */
const DEFAULT_ORTHO_POSITION: [number, number, number] = [0, 36, 0]
const DEFAULT_ORTHO_ROTATION: [number, number, number] = [-Math.PI / 2, 0, 0]
const DEFAULT_ORTHO_ZOOM = 34
const EXPLORE_SPAWN: [number, number, number] = [0, 1.65, 0]

function ClipPlaneSync({ enabled }: { enabled: boolean }) {
  const { gl } = useThree()
  useEffect(() => {
    gl.localClippingEnabled = enabled
  }, [enabled, gl])
  return null
}

function NonInteractiveGrid() {
  const ref = useRef<THREE.GridHelper>(null)
  useLayoutEffect(() => {
    if (ref.current) setNonPickable(ref.current)
  }, [])
  return <gridHelper ref={ref} args={[80, 80, '#334155', '#1e293b']} position={[0, 0, 0]} />
}

function WallMeshes({
  wall,
  baseY,
  clipPlane,
  onPick,
}: {
  wall: Wall
  baseY: number
  clipPlane: THREE.Plane | null
  onPick: ReturnType<typeof useElementPicker>
}) {
  const openings = useSceneStore((s) => s.document.openings)
  const selection = useSceneStore((s) => s.selection)
  const selected = isSelected(selection, wall.id, 'wall')

  const segments = useMemo(
    () => buildWallSegments(wall, baseY, openings.filter((o) => o.wallId === wall.id)),
    [wall, baseY, openings],
  )

  const register = (mesh: THREE.Mesh | null) => {
    if (mesh) assignPickMetadata(mesh, 'wall', wall.id)
  }
  const lengthPad = roomLoopCornerPad(wall, segments.length)

  return (
    <>
      {segments.map((seg, i) => (
        <mesh
          key={i}
          ref={register}
          position={seg.position}
          rotation={[0, seg.rotationY, 0]}
          castShadow
          receiveShadow
          onClick={onPick}
        >
          <boxGeometry args={[seg.length + lengthPad, seg.height, seg.thickness]} />
          <meshStandardMaterial
            color={selected ? 0x3b82f6 : 0xd4d0c8}
            roughness={0.88}
            clippingPlanes={clipPlane ? [clipPlane] : []}
          />
        </mesh>
      ))}
    </>
  )
}

function ShapeMesh({
  shape,
  elevation,
  clipPlane,
  onPick,
}: {
  shape: Shape
  elevation: number
  clipPlane: THREE.Plane | null
  onPick: ReturnType<typeof useElementPicker>
}) {
  const selection = useSceneStore((s) => s.selection)
  const selected = isSelected(selection, shape.id, 'shape')

  const geom = useMemo(() => {
    const s = new THREE.Shape()
    if (shape.points.length < 3) return null
    s.moveTo(shape.points[0].x, shape.points[0].y)
    for (let i = 1; i < shape.points.length; i++) s.lineTo(shape.points[i].x, shape.points[i].y)
    s.closePath()
    const depth = Math.max(0.02, shape.extrudeHeight ?? 0.06)
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false })
    g.rotateX(-Math.PI / 2)
    g.translate(0, elevation, 0)
    return g
  }, [shape, elevation])

  if (!geom) return null

  return (
    <mesh
      ref={(m) => m && assignPickMetadata(m, 'shape', shape.id)}
      geometry={geom}
      castShadow
      receiveShadow
      onClick={onPick}
    >
      <meshStandardMaterial
        color={selected ? 0x60a5fa : 0xe8e4dc}
        transparent
        opacity={0.72}
        depthWrite={false}
        polygonOffset
        polygonOffsetFactor={-1}
        polygonOffsetUnits={-1}
        clippingPlanes={clipPlane ? [clipPlane] : []}
      />
    </mesh>
  )
}

function RoofMesh({
  roofId,
  points,
  y,
  thickness,
  clipPlane,
  onPick,
}: {
  roofId: string
  points: { x: number; y: number }[]
  y: number
  thickness: number
  clipPlane: THREE.Plane | null
  onPick: ReturnType<typeof useElementPicker>
}) {
  const selection = useSceneStore((s) => s.selection)
  const selected = isSelected(selection, roofId, 'roof')

  const geom = useMemo(() => {
    if (points.length < 3) return null
    const shape = new THREE.Shape()
    shape.moveTo(points[0].x, points[0].y)
    for (let i = 1; i < points.length; i++) shape.lineTo(points[i].x, points[i].y)
    shape.closePath()
    const g = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false })
    g.rotateX(-Math.PI / 2)
    g.translate(0, y, 0)
    return g
  }, [points, y, thickness])

  if (!geom) return null

  return (
    <mesh
      ref={(m) => m && assignPickMetadata(m, 'roof', roofId)}
      geometry={geom}
      castShadow
      onClick={onPick}
    >
      <meshStandardMaterial
        color={selected ? 0x3b82f6 : 0xb45309}
        clippingPlanes={clipPlane ? [clipPlane] : []}
      />
    </mesh>
  )
}

function SceneContent() {
  const document = useSceneStore((s) => s.document)
  const selection = useSceneStore((s) => s.selection)
  const clip = useUiStore((s) => s.clip)
  const projection = useUiStore((s) => s.projection)
  const exploreMode = useUiStore((s) => s.exploreMode)
  const onPick = useElementPicker()

  const clipPlane = useMemo(() => {
    if (!clip.enabled) return null
    return new THREE.Plane(new THREE.Vector3(0, -1, 0), clip.height)
  }, [clip.enabled, clip.height])

  const visibleLevels = document.levels.filter((l) => l.visible)

  return (
    <>
      <ClipPlaneSync enabled={clip.enabled} />
      <color attach="background" args={['#0f1419']} />
      <ambientLight intensity={0.55} />
      <directionalLight position={[12, 18, 8]} intensity={1.1} castShadow />
      <NonInteractiveGrid />

      {exploreMode ? (
        <PerspectiveCamera
          makeDefault
          position={EXPLORE_SPAWN}
          fov={70}
          near={0.1}
          far={500}
        />
      ) : projection === 'orthographic' ? (
        <OrthographicCamera
          makeDefault
          position={DEFAULT_ORTHO_POSITION}
          rotation={DEFAULT_ORTHO_ROTATION}
          zoom={DEFAULT_ORTHO_ZOOM}
          near={0.1}
          far={500}
        />
      ) : (
        <PerspectiveCamera
          makeDefault
          position={DEFAULT_PERSPECTIVE_POSITION}
          fov={45}
          near={0.1}
          far={500}
        />
      )}

      {exploreMode ? (
        <FirstPersonExplorer active />
      ) : (
        <OrbitControls
          makeDefault
          target={ORBIT_TARGET}
          maxPolarAngle={Math.PI / 2.05}
          minDistance={MIN_ORBIT_DISTANCE}
          maxDistance={MAX_ORBIT_DISTANCE}
          minZoom={MIN_ORTHO_ZOOM}
          maxZoom={MAX_ORTHO_ZOOM}
        />
      )}

      {visibleLevels.map((level) => {
        const walls = document.walls.filter((w) => w.levelId === level.id)
        const shapes = document.shapes.filter((s) => s.levelId === level.id)
        const members = document.structuralMembers.filter((m) => m.levelId === level.id)
        const stairs = document.stairs.filter((st) => st.levelId === level.id)
        const assets = document.assets.filter((a) => a.levelId === level.id)
        const roofs = document.roofs.filter((r) => r.levelId === level.id)

        return (
          <group key={level.id}>
            {shapes.map((shape) => (
              <ShapeMesh
                key={shape.id}
                shape={shape}
                elevation={level.elevation}
                clipPlane={clipPlane}
                onPick={onPick}
              />
            ))}
            {walls.map((wall) => (
              <WallMeshes
                key={wall.id}
                wall={wall}
                baseY={level.elevation}
                clipPlane={clipPlane}
                onPick={onPick}
              />
            ))}
            {walls.map((wall) => (
              <OpeningMeshes
                key={`${wall.id}-openings`}
                wall={wall}
                baseY={level.elevation}
                openings={document.openings}
                onPick={onPick}
              />
            ))}
            {members.map((m) => {
              const sel = isSelected(selection, m.id, 'structuralMember')
              if (m.kind === 'column') {
                return (
                  <mesh
                    key={m.id}
                    ref={(mesh) => mesh && assignPickMetadata(mesh, 'member', m.id)}
                    position={[m.start.x, level.elevation + level.height / 2, m.start.y]}
                    castShadow
                    onClick={onPick}
                  >
                    <boxGeometry args={[m.width, level.height, m.depth]} />
                    <meshStandardMaterial color={sel ? 0x3b82f6 : 0x6b7280} metalness={0.35} />
                  </mesh>
                )
              }
              const dx = m.end.x - m.start.x
              const dz = m.end.y - m.start.y
              const len = Math.hypot(dx, dz)
              return (
                <mesh
                  key={m.id}
                  ref={(mesh) => mesh && assignPickMetadata(mesh, 'member', m.id)}
                  position={[
                    (m.start.x + m.end.x) / 2,
                    level.elevation + level.height - m.depth / 2,
                    (m.start.y + m.end.y) / 2,
                  ]}
                  rotation={[0, -Math.atan2(dz, dx), 0]}
                  castShadow
                  onClick={onPick}
                >
                  <boxGeometry args={[len, m.depth, m.width]} />
                  <meshStandardMaterial color={sel ? 0x3b82f6 : 0x4b5563} metalness={0.4} />
                </mesh>
              )
            })}
            {stairs.map((st) => {
              const stepH = st.rise / st.steps
              const stepD = st.run / st.steps
              return (
                <group key={st.id} position={[st.origin.x, level.elevation, st.origin.y]}>
                  {Array.from({ length: st.steps }).map((_, i) => (
                    <mesh
                      key={i}
                      position={[i * stepD + stepD / 2, (i + 0.5) * stepH, st.width / 2]}
                    >
                      <boxGeometry args={[stepD, stepH, st.width]} />
                      <meshStandardMaterial color="#d97706" />
                    </mesh>
                  ))}
                  <mesh
                    ref={(mesh) => mesh && assignPickMetadata(mesh, 'stair', st.id)}
                    position={[st.run / 2, st.rise / 2, st.width / 2]}
                    onClick={onPick}
                  >
                    <boxGeometry args={[st.run, st.rise, st.width]} />
                    <meshBasicMaterial transparent opacity={0} depthWrite={false} />
                  </mesh>
                </group>
              )
            })}
            {assets.map((a) => {
              const sel = isSelected(selection, a.id, 'asset')
              return (
                <mesh
                  key={a.id}
                  ref={(mesh) => mesh && assignPickMetadata(mesh, 'asset', a.id)}
                  position={[a.position.x, level.elevation + 0.4, a.position.y]}
                  rotation={[0, a.rotation, 0]}
                  onClick={onPick}
                >
                  <boxGeometry args={[1.2 * a.scale, 0.75 * a.scale, 0.6 * a.scale]} />
                  <meshStandardMaterial color={sel ? 0x3b82f6 : '#6366f1'} />
                </mesh>
              )
            })}
            {roofs.map((roof) => (
              <RoofMesh
                key={roof.id}
                roofId={roof.id}
                points={roof.points}
                y={level.elevation + level.height}
                thickness={roof.thickness}
                clipPlane={clipPlane}
                onPick={onPick}
              />
            ))}
          </group>
        )
      })}

      {clip.enabled && (
        <mesh
          ref={(m) => m && setNonPickable(m)}
          position={[0, clip.height, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <planeGeometry args={[24, 16]} />
          <meshBasicMaterial color="#38bdf8" transparent opacity={0.12} side={THREE.DoubleSide} />
        </mesh>
      )}

      <GizmoHelper alignment="bottom-right" margin={[72, 72]}>
        <GizmoViewport />
      </GizmoHelper>
    </>
  )
}

export function Scene3DView() {
  return (
    <div className="view-panel view-panel-3d">
      <div className="view-canvas-host">
        <Canvas
          className="view-canvas"
          shadows
          dpr={[1, 2]}
          resize={{ scroll: false, debounce: { scroll: 50, resize: 0 } }}
          events={createSceneEventManager}
          onPointerMissed={(e) => {
            if (useUiStore.getState().exploreMode) return
            if (e.button === 0) useSceneStore.getState().clearSelection()
          }}
        >
          <SceneContent />
        </Canvas>
      </div>
    </div>
  )
}