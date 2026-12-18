import { useLayoutEffect, useMemo, useRef, useEffect } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import {
  Edges,
  GizmoHelper,
  GizmoViewport,
  OrbitControls,
  OrthographicCamera,
  PerspectiveCamera,
} from '@react-three/drei'
import * as THREE from 'three'
import { useSceneStore, isSelected } from '../../store/sceneStore'
import { useUiStore } from '../../store/uiStore'
import { createFootprintGeometry } from '../../geometry/footprint'
import { buildWallSegments, roomLoopCornerPad } from '../../geometry/walls'
import type { Shape, Stair, Wall } from '../../model/types'
import { assignPickMetadata, createSceneEventManager, setNonPickable } from './sceneEvents'
import { useElementPicker, usePaintHover } from './useElementPicker'
import { DEFAULT_WALL_COLOR, localPlusZIsInterior, resolveFaceColor } from '../../geometry/wallPaint'
import { getKeyboardNavSurface, setKeyboardNavSurface } from './keyboardNav'
import { WasdCameraMove } from './WasdCameraMove'
import { OpeningMeshes } from './OpeningMeshes'
import { AssetMesh } from './AssetMesh'

/** World origin — default orbit target and grid center. */
const ORBIT_TARGET: [number, number, number] = [0, 0, 0]

const MIN_ORBIT_DISTANCE = 4
const MAX_ORBIT_DISTANCE = 280
const MIN_ORTHO_ZOOM = 10
const MAX_ORTHO_ZOOM = 96

/** Default perspective orbit (origin target). */
const DEFAULT_PERSPECTIVE_POSITION: [number, number, number] = [14, 11, 14]
/** Top-down plan-like orthographic view centered on origin. */
const DEFAULT_ORTHO_POSITION: [number, number, number] = [0, 36, 0]
const DEFAULT_ORTHO_ROTATION: [number, number, number] = [-Math.PI / 2, 0, 0]
const DEFAULT_ORTHO_ZOOM = 34

function ClipPlaneSync({ enabled }: { enabled: boolean }) {
  const { gl } = useThree()
  useEffect(() => {
    gl.localClippingEnabled = enabled
  }, [enabled, gl])
  return null
}

function cssVar(name: string, fallback: string): string {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return v || fallback
}

function SceneThemeSync() {
  const theme = useUiStore((s) => s.theme)
  const { scene } = useThree()
  useLayoutEffect(() => {
    scene.background = new THREE.Color(cssVar('--scene-3d-bg', '#e8edf4'))
  }, [theme, scene])
  return null
}

function NonInteractiveGrid() {
  const theme = useUiStore((s) => s.theme)
  const ref = useRef<THREE.GridHelper>(null)
  const gridA = cssVar('--scene-grid-a', '#b8c0cc')
  const gridB = cssVar('--scene-grid-b', '#d4dae3')
  useLayoutEffect(() => {
    if (ref.current) setNonPickable(ref.current)
  }, [])
  return (
    <gridHelper
      key={`${theme}-${gridA}-${gridB}`}
      ref={ref}
      args={[80, 80, gridA, gridB]}
      position={[0, 0, 0]}
    />
  )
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
  const shapes = useSceneStore((s) => s.document.shapes)
  const selection = useSceneStore((s) => s.selection)
  const selected = isSelected(selection, wall.id, 'wall')
  const planTool = useUiStore((s) => s.planTool)
  const paintHover = useUiStore((s) => s.paintHover)
  const paintColor = useUiStore((s) => s.paintColor)
  const paintHoverHandlers = usePaintHover()

  const segments = useMemo(
    () => buildWallSegments(wall, baseY, openings.filter((o) => o.wallId === wall.id)),
    [wall, baseY, openings],
  )

  const room = wall.roomId ? (shapes.find((shape) => shape.id === wall.roomId) ?? null) : null
  const plusZInterior = localPlusZIsInterior(wall, room)
  const preview = planTool === 'paint'
  const interiorColor = resolveFaceColor(
    wall,
    'interior',
    paintHover,
    paintColor,
    preview,
    DEFAULT_WALL_COLOR,
  )
  const exteriorColor = resolveFaceColor(
    wall,
    'exterior',
    paintHover,
    paintColor,
    preview,
    DEFAULT_WALL_COLOR,
  )
  const clipPlanes = clipPlane ? [clipPlane] : []
  const plusZ = plusZInterior ? interiorColor : exteriorColor
  const minusZ = plusZInterior ? exteriorColor : interiorColor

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
          {...paintHoverHandlers}
        >
          <boxGeometry args={[seg.length + lengthPad, seg.height, seg.thickness]} />
          <meshStandardMaterial attach="material-0" color={DEFAULT_WALL_COLOR} roughness={0.88} clippingPlanes={clipPlanes} />
          <meshStandardMaterial attach="material-1" color={DEFAULT_WALL_COLOR} roughness={0.88} clippingPlanes={clipPlanes} />
          <meshStandardMaterial attach="material-2" color={DEFAULT_WALL_COLOR} roughness={0.88} clippingPlanes={clipPlanes} />
          <meshStandardMaterial attach="material-3" color={DEFAULT_WALL_COLOR} roughness={0.88} clippingPlanes={clipPlanes} />
          <meshStandardMaterial attach="material-4" color={plusZ} roughness={0.88} clippingPlanes={clipPlanes} />
          <meshStandardMaterial attach="material-5" color={minusZ} roughness={0.88} clippingPlanes={clipPlanes} />
          {selected && <Edges threshold={15} color="#3b82f6" raycast={() => null} />}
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
  const paintHoverHandlers = usePaintHover()

  const geom = useMemo(
    () => createFootprintGeometry(shape.points, shape.extrudeHeight ?? 0.06, elevation),
    [shape, elevation],
  )

  if (!geom) return null

  return (
    <mesh
      ref={(m) => m && assignPickMetadata(m, 'shape', shape.id)}
      geometry={geom}
      castShadow
      receiveShadow
      onClick={onPick}
      {...paintHoverHandlers}
    >
      <meshStandardMaterial
        color={selected ? 0x93c5fd : shape.kind === 'zone' ? 0xe8e4dc : 0xcfc8bc}
        transparent={shape.kind === 'zone'}
        opacity={shape.kind === 'zone' ? 0.72 : 1}
        roughness={0.92}
        polygonOffset
        polygonOffsetFactor={1}
        polygonOffsetUnits={1}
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

  const geom = useMemo(
    () => createFootprintGeometry(points, thickness, y),
    [points, y, thickness],
  )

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

function StairMesh({
  stair,
  elevation,
  onPick,
}: {
  stair: Stair
  elevation: number
  onPick: ReturnType<typeof useElementPicker>
}) {
  const steps = Math.max(1, stair.steps)
  const stepH = stair.rise / steps
  const stepD = stair.run / steps
  return (
    <group
      position={[stair.origin.x, elevation, stair.origin.y]}
      rotation={[0, -stair.rotation, 0]}
    >
      {Array.from({ length: steps }).map((_, i) => (
        <mesh key={i} position={[i * stepD + stepD / 2, (i + 0.5) * stepH, 0]} castShadow>
          <boxGeometry args={[stepD, stepH, stair.width]} />
          <meshStandardMaterial color="#d97706" />
        </mesh>
      ))}
      <mesh
        ref={(mesh) => mesh && assignPickMetadata(mesh, 'stair', stair.id)}
        position={[stair.run / 2, stair.rise / 2, 0]}
        onClick={onPick}
      >
        <boxGeometry args={[Math.max(stair.run, 0.05), Math.max(stair.rise, 0.05), stair.width]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  )
}

function SceneContent() {
  const document = useSceneStore((s) => s.document)
  const selection = useSceneStore((s) => s.selection)
  const clip = useUiStore((s) => s.clip)
  const projection = useUiStore((s) => s.projection)
  const onPick = useElementPicker()

  const clipPlane = useMemo(() => {
    if (!clip.enabled) return null
    return new THREE.Plane(new THREE.Vector3(0, -1, 0), clip.height)
  }, [clip.enabled, clip.height])

  const visibleLevels = document.levels.filter((l) => l.visible)

  return (
    <>
      <ClipPlaneSync enabled={clip.enabled} />
      <SceneThemeSync />
      <ambientLight intensity={0.55} />
      <directionalLight position={[12, 18, 8]} intensity={1.1} castShadow />
      <NonInteractiveGrid />

      {projection === 'orthographic' ? (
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

      <OrbitControls
        makeDefault
        target={ORBIT_TARGET}
        maxPolarAngle={Math.PI / 2.05}
        minDistance={MIN_ORBIT_DISTANCE}
        maxDistance={MAX_ORBIT_DISTANCE}
        minZoom={MIN_ORTHO_ZOOM}
        maxZoom={MAX_ORTHO_ZOOM}
      />
      <WasdCameraMove />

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
                    <meshStandardMaterial color={sel ? 0xf97316 : 0x0ea5e9} metalness={0.35} />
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
            {stairs.map((st) => (
              <StairMesh key={st.id} stair={st} elevation={level.elevation} onPick={onPick} />
            ))}
            {assets.map((asset) => (
              <AssetMesh
                key={asset.id}
                asset={asset}
                elevation={level.elevation}
                selected={isSelected(selection, asset.id, 'asset')}
                clipPlane={clipPlane}
                onPick={onPick}
              />
            ))}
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
    <div
      className="view-panel view-panel-3d"
      onPointerEnter={() => setKeyboardNavSurface('3d')}
      onPointerLeave={() => {
        if (getKeyboardNavSurface() === '3d') setKeyboardNavSurface(null)
        useUiStore.getState().setPaintHover([])
      }}
    >
      <div className="view-canvas-host">
        <Canvas
          className="view-canvas"
          shadows
          dpr={[1, 2]}
          resize={{ scroll: false, debounce: { scroll: 50, resize: 0 } }}
          events={createSceneEventManager}
          onPointerMissed={(e) => {
            if (useUiStore.getState().planTool === 'paint') {
              useUiStore.getState().setPaintHover([])
              return
            }
            if (e.button === 0) useSceneStore.getState().clearSelection()
          }}
        >
          <SceneContent />
        </Canvas>
      </div>
      <div className="plan-statusbar">WASD to move</div>
    </div>
  )
}