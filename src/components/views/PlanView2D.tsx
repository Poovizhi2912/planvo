import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { formatLength, metersToDisplay, unitLabel } from '../../model/units'
import { distance as dist2, midpoint as mid2, projectOntoSegment } from '../../geometry/math'
import type { ElementKind, SceneDocument, Vec2, Wall } from '../../model/types'
import {
  MIN_STAIR_RUN,
  stairFootprint,
  stairFromEndpoints,
  stairTreadLines,
  stairUpArrow,
  type StairRun,
} from '../../geometry/stairs'
import { useSceneStore, isSelected, getLevel } from '../../store/sceneStore'
import { useUiStore, type PlanTool } from '../../store/uiStore'
import {
  buildDoorPlanSymbol,
  doorSwingArcPath,
} from '../../geometry/openings'
import { DEFAULT_ROOM_WALL_THICKNESS, placeRoomShape } from '../../geometry/roomShapes'
import { orderedRoomLoopWalls } from '../../geometry/walls'
import {
  buildMiteredWallPlanStripPolygons,
  roomInteriorPolygon,
  roomLoopHasOpenings,
  roomWallBandPath,
} from '../../geometry/wallOutline'
import {
  classifyFace,
  interiorNormal,
  resolveFaceColor,
  splitWallStrip,
} from '../../geometry/wallPaint'
import type { WallFace } from '../../model/types'
import { applyPaintHit, previewPaintHit } from './paintTool'
import { applySnap, nearPoint, pointerToWorld } from './planCoords'
import {
  PlanDraftDimensionBar,
  type PlanDraftDimensionBarHandle,
} from './PlanDraftDimensionBar'
import {
  DEFAULT_PLAN_SCALE,
  MIN_PLAN_SCALE,
  panCenteredOnOrigin,
  zoomPercentFromScale,
} from './planViewDefaults'
import { getKeyboardNavSurface, isTypingTarget, isWasdCode, setKeyboardNavSurface } from './keyboardNav'

const MIN_SCALE = MIN_PLAN_SCALE
const MAX_SCALE = 120
const CLOSE_ROOM_TOL = 0.35

function findWallForOpening(
  walls: Wall[],
  point: Vec2,
): { wall: Wall; offset: number } | null {
  let best: { wall: Wall; offset: number; dist: number } | null = null
  for (const wall of walls) {
    const proj = projectOntoSegment(point, wall.start, wall.end)
    const pickDist = Math.max(wall.thickness * 0.85, 0.35)
    if (proj.distance > pickDist) continue
    const offset = proj.t * proj.segmentLength
    if (!best || proj.distance < best.dist) {
      best = { wall, offset, dist: proj.distance }
    }
  }
  if (!best) return null
  return { wall: best.wall, offset: best.offset }
}

function worldToScreen(
  p: Vec2,
  pan: Vec2,
  scale: number,
  viewHeight: number,
): { x: number; y: number } {
  return { x: pan.x + p.x * scale, y: pan.y + (viewHeight - p.y * scale) }
}

type EditPreview = {
  walls: Record<string, { start?: Vec2; end?: Vec2 }>
  shapes: Record<string, { points?: Vec2[] }>
  members: Record<string, { start?: Vec2; end?: Vec2 }>
  assets: Record<string, { position?: Vec2 }>
  stairs: Record<string, { origin?: Vec2 }>
}

const emptyPreview = (): EditPreview => ({
  walls: {},
  shapes: {},
  members: {},
  assets: {},
  stairs: {},
})

function loopWallPreview(
  document: SceneDocument,
  shapeId: string,
  points: Vec2[],
): EditPreview['walls'] {
  const shape = document.shapes.find((s) => s.id === shapeId)
  if (!shape) return {}
  const loop = orderedRoomLoopWalls(shape, document.walls)
  if (loop.length !== points.length) return {}
  const next: EditPreview['walls'] = {}
  for (let i = 0; i < points.length; i++) {
    next[loop[i].id] = {
      start: points[i],
      end: points[(i + 1) % points.length],
    }
  }
  return next
}

type DraftSegment = { start: Vec2; end: Vec2 }

function resolveDraftSegment(
  planTool: PlanTool,
  wallDraftStart: Vec2 | null,
  beamDraftStart: Vec2 | null,
  stairDraftStart: Vec2 | null,
  roomPoints: Vec2[],
  measurePts: Vec2[],
  draftCursor: Vec2 | null,
): DraftSegment | null {
  if (!draftCursor) return null
  if (planTool === 'wall' && wallDraftStart) {
    return { start: wallDraftStart, end: draftCursor }
  }
  if (planTool === 'beam' && beamDraftStart) {
    return { start: beamDraftStart, end: draftCursor }
  }
  if (planTool === 'stair' && stairDraftStart) {
    return { start: stairDraftStart, end: draftCursor }
  }
  if (planTool === 'room' && roomPoints.length > 0) {
    return { start: roomPoints[roomPoints.length - 1], end: draftCursor }
  }
  if (planTool === 'measure' && measurePts.length === 1) {
    return { start: measurePts[0], end: draftCursor }
  }
  return null
}

function screenPoints(points: Vec2[], toScreen: (p: Vec2) => { x: number; y: number }) {
  return points
    .map((p) => toScreen(p))
    .map((p) => `${p.x},${p.y}`)
    .join(' ')
}

function StairPlanShape({
  stair,
  toScreen,
  selected = false,
  preview = false,
  onPointerDown,
  onClick,
}: {
  stair: StairRun
  toScreen: (p: Vec2) => { x: number; y: number }
  selected?: boolean
  preview?: boolean
  onPointerDown?: (e: React.PointerEvent) => void
  onClick?: (e: React.MouseEvent) => void
}) {
  const stroke = selected ? 'var(--sel-stroke)' : 'var(--rust)'
  const treads = stairTreadLines(stair)
  const arrow = stairUpArrow(stair)
  const arrowScreen = arrow
    ? {
        tail: toScreen(arrow.tail),
        head: toScreen(arrow.head),
        left: toScreen(arrow.left),
        right: toScreen(arrow.right),
      }
    : null
  return (
    <g pointerEvents={preview ? 'none' : undefined}>
      <polygon
        points={screenPoints(stairFootprint(stair), toScreen)}
        fill={selected ? 'var(--sel-fill)' : 'var(--stair-fill)'}
        stroke={stroke}
        strokeWidth={selected ? 2 : 1.5}
        strokeDasharray={preview ? '6 4' : undefined}
        onPointerDown={onPointerDown}
        onClick={onClick}
      />
      {treads.map((line, i) => {
        const a = toScreen(line.a)
        const b = toScreen(line.b)
        return (
          <line
            key={i}
            x1={a.x}
            y1={a.y}
            x2={b.x}
            y2={b.y}
            stroke={stroke}
            strokeWidth={1}
            pointerEvents="none"
          />
        )
      })}
      {arrowScreen && (
        <g pointerEvents="none" stroke={stroke} strokeWidth={1.4} fill="none">
          <line x1={arrowScreen.tail.x} y1={arrowScreen.tail.y} x2={arrowScreen.head.x} y2={arrowScreen.head.y} />
          <polyline
            points={`${arrowScreen.left.x},${arrowScreen.left.y} ${arrowScreen.head.x},${arrowScreen.head.y} ${arrowScreen.right.x},${arrowScreen.right.y}`}
          />
        </g>
      )}
    </g>
  )
}

type PanDragState = { kind: 'pan'; sx: number; sy: number; px: number; py: number }

type PointerDragState =
  | {
      kind: 'wallEnd'
      wallId: string
      end: 'start' | 'end'
      pointerId: number
    }
  | { kind: 'shapeVertex'; shapeId: string; index: number; pointerId: number }
  | {
      kind: 'moveWall'
      wallId: string
      grab: Vec2
      start0: Vec2
      end0: Vec2
      pointerId: number
    }
  | {
      kind: 'moveShape'
      shapeId: string
      grab: Vec2
      points0: Vec2[]
      pointerId: number
    }
  | {
      kind: 'moveColumn'
      memberId: string
      grab: Vec2
      start0: Vec2
      pointerId: number
    }
  | {
      kind: 'moveAsset'
      assetId: string
      grab: Vec2
      pos0: Vec2
      pointerId: number
    }
  | {
      kind: 'moveStair'
      stairId: string
      grab: Vec2
      origin0: Vec2
      pointerId: number
    }

type DragState = PanDragState | PointerDragState

export function PlanView2D() {
  const svgRef = useRef<SVGSVGElement>(null)
  const hostRef = useRef<HTMLDivElement>(null)
  const [viewSize, setViewSize] = useState({ w: 800, h: 600 })
  const [pan, setPan] = useState(() => panCenteredOnOrigin(800, 600))
  const [scale, setScale] = useState(DEFAULT_PLAN_SCALE)
  const viewCameraInitRef = useRef(false)
  const dragRef = useRef<DragState | null>(null)
  const pendingDragRef = useRef<{
    sx: number
    sy: number
    state: PointerDragState
  } | null>(null)
  const [preview, setPreview] = useState<EditPreview>(emptyPreview)
  const previewRef = useRef(preview)
  previewRef.current = preview

  const [wallDraftStart, setWallDraftStart] = useState<Vec2 | null>(null)
  const [beamDraftStart, setBeamDraftStart] = useState<Vec2 | null>(null)
  const [stairDraftStart, setStairDraftStart] = useState<Vec2 | null>(null)
  const [wallCursor, setWallCursor] = useState<Vec2 | null>(null)
  const [roomPoints, setRoomPoints] = useState<Vec2[]>([])
  const [measurePts, setMeasurePts] = useState<Vec2[]>([])
  const [draftDimsEditing, setDraftDimsEditing] = useState(false)
  const draftBarRef = useRef<PlanDraftDimensionBarHandle>(null)
  /** Wall segment ids placed in the current continuous wall chain. */
  const wallChainRef = useRef<string[]>([])

  const document = useSceneStore((s) => s.document)
  const historyNonce = useSceneStore((s) => s.historyNonce)
  const activeLevelId = useSceneStore((s) => s.activeLevelId)
  const selection = useSceneStore((s) => s.selection)
  const gridSize = useSceneStore((s) => s.gridSize)
  const snapEnabled = useSceneStore((s) => s.snapEnabled)
  const select = useSceneStore((s) => s.select)
  const toggleSelect = useSceneStore((s) => s.toggleSelect)
  const clearSelection = useSceneStore((s) => s.clearSelection)
  const addWall = useSceneStore((s) => s.addWall)
  const addRoomLoop = useSceneStore((s) => s.addRoomLoop)
  const addStructuralMember = useSceneStore((s) => s.addStructuralMember)
  const addStair = useSceneStore((s) => s.addStair)
  const addOpening = useSceneStore((s) => s.addOpening)
  const addAsset = useSceneStore((s) => s.addAsset)
  const commit = useSceneStore((s) => s.commit)
  const removeSelected = useSceneStore((s) => s.removeSelected)

  const planTool = useUiStore((s) => s.planTool)
  const setPlanTool = useUiStore((s) => s.setPlanTool)
  const showDimensions = useUiStore((s) => s.showDimensions)
  const showAxisGuides = useUiStore((s) => s.showAxisGuides)
  const showSnapGrid = useUiStore((s) => s.showSnapGrid)
  const showStructural = useUiStore((s) => s.showStructural)
  const showRoofOverhang = useUiStore((s) => s.showRoofOverhang)
  const finishRoomSignal = useUiStore((s) => s.finishRoomSignal)
  const cancelDrawSignal = useUiStore((s) => s.cancelDrawSignal)
  const roomShapePreset = useUiStore((s) => s.roomShapePreset)
  const openRoomShapes = useUiStore((s) => s.openRoomShapes)
  const cursorWorld = useUiStore((s) => s.cursorWorld)
  const setRoomDraftCount = useUiStore((s) => s.setRoomDraftCount)
  const setCursorWorld = useUiStore((s) => s.setCursorWorld)
  const setZoomPercent = useUiStore((s) => s.setZoomPercent)
  const zoomPercent = useUiStore((s) => s.zoomPercent)
  const paintHover = useUiStore((s) => s.paintHover)
  const paintColor = useUiStore((s) => s.paintColor)
  const setPaintHover = useUiStore((s) => s.setPaintHover)

  const level = getLevel(document, activeLevelId)
  const units = document.units
  const { w: viewW, h: viewH } = viewSize

  useLayoutEffect(() => {
    const el = hostRef.current
    if (!el) return

    const measure = () => ({
      w: Math.max(240, Math.round(el.clientWidth)),
      h: Math.max(200, Math.round(el.clientHeight)),
    })

    const applyDefaultCamera = (w: number, h: number) => {
      setPan(panCenteredOnOrigin(w, h))
      setScale(DEFAULT_PLAN_SCALE)
      setZoomPercent(zoomPercentFromScale(DEFAULT_PLAN_SCALE))
    }

    const initial = measure()
    setViewSize(initial)
    if (!viewCameraInitRef.current) {
      viewCameraInitRef.current = true
      applyDefaultCamera(initial.w, initial.h)
    }

    const ro = new ResizeObserver(() => {
      setViewSize(measure())
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [setZoomPercent])

  const toScreen = useCallback(
    (p: Vec2) => worldToScreen(p, pan, scale, viewH),
    [pan, scale, viewH],
  )

  const resolveWall = useCallback(
    (wall: Wall): Wall => {
      const p = preview.walls[wall.id]
      if (!p) return wall
      return {
        ...wall,
        start: p.start ?? wall.start,
        end: p.end ?? wall.end,
      }
    },
    [preview.walls],
  )

  const visibleWalls = document.walls
    .filter((w) => w.levelId === activeLevelId && getLevel(document, w.levelId)?.visible)
    .map(resolveWall)
  const visibleShapes = document.shapes
    .filter((s) => s.levelId === activeLevelId)
    .map((shape) => {
      const p = preview.shapes[shape.id]
      return p?.points ? { ...shape, points: p.points } : shape
    })
  const visibleMembers = document.structuralMembers
    .filter((s) => s.levelId === activeLevelId)
    .map((m) => {
      const p = preview.members[m.id]
      if (!p) return m
      return {
        ...m,
        start: p.start ?? m.start,
        end: p.end ?? m.end,
      }
    })
  const visibleStairs = document.stairs
    .filter((s) => s.levelId === activeLevelId)
    .map((st) => {
      const p = preview.stairs[st.id]
      return p?.origin ? { ...st, origin: p.origin } : st
    })
  const visibleAssets = document.assets
    .filter((s) => s.levelId === activeLevelId)
    .map((a) => {
      const p = preview.assets[a.id]
      return p?.position ? { ...a, position: p.position } : a
    })

  const roomPlanDecor = useMemo(() => {
    const decor = new Map<
      string,
      { interior: Vec2[]; thickness: number; loop: Wall[] }
    >()
    for (const shape of visibleShapes) {
      if (shape.kind !== 'room' || shape.points.length < 3) continue
      const loop = orderedRoomLoopWalls(shape, visibleWalls)
      if (loop.length < 3) continue
      if (roomLoopHasOpenings(loop, document.openings)) continue
      const thickness = loop[0]?.thickness ?? DEFAULT_ROOM_WALL_THICKNESS
      decor.set(shape.id, {
        interior: roomInteriorPolygon(shape.points, thickness),
        thickness,
        loop,
      })
    }
    return decor
  }, [visibleShapes, visibleWalls, document.openings])

  const hoveredWallIds = useMemo(
    () => new Set(paintHover.map((target) => target.wallId)),
    [paintHover],
  )

  const wallUsesRoomBand = useCallback(
    (wall: Wall) => {
      if (!wall.roomId) return false
      const entry = roomPlanDecor.get(wall.roomId)
      if (!entry?.loop.some((item) => item.id === wall.id)) return false
      return !entry.loop.some(
        (item) => item.interior || item.exterior || hoveredWallIds.has(item.id),
      )
    },
    [roomPlanDecor, hoveredWallIds],
  )

  const rawWorldFromEvent = useCallback(
    (clientX: number, clientY: number): Vec2 | null => {
      const svg = svgRef.current
      if (!svg) return null
      return pointerToWorld(clientX, clientY, svg, viewW, viewH, pan, scale)
    },
    [viewW, viewH, pan, scale],
  )

  const faceAtPointer = useCallback(
    (wall: Wall, clientX: number, clientY: number): WallFace | null => {
      const raw = rawWorldFromEvent(clientX, clientY)
      if (!raw) return null
      const room = wall.roomId
        ? (document.shapes.find((shape) => shape.id === wall.roomId) ?? null)
        : null
      return classifyFace(wall, raw, room)
    },
    [rawWorldFromEvent, document.shapes],
  )

  const worldFromEvent = useCallback(
    (clientX: number, clientY: number) => {
      const svg = svgRef.current
      if (!svg) return { x: 0, y: 0 }
      const raw = pointerToWorld(clientX, clientY, svg, viewW, viewH, pan, scale)
      return applySnap(raw, snapEnabled, gridSize)
    },
    [pan, scale, snapEnabled, gridSize, viewW, viewH],
  )

  const cancelDraft = useCallback(() => {
    wallChainRef.current = []
    setWallDraftStart(null)
    setBeamDraftStart(null)
    setStairDraftStart(null)
    setWallCursor(null)
    setRoomPoints([])
    setMeasurePts([])
  }, [])

  const registerWallSegment = useCallback((id: string) => {
    wallChainRef.current.push(id)
  }, [])

  const stopWallDraft = useCallback(() => {
    wallChainRef.current = []
    setWallDraftStart(null)
    setWallCursor(null)
  }, [])

  const syncDraftAfterHistory = useCallback(() => {
    setPreview(emptyPreview())
    dragRef.current = null
    pendingDragRef.current = null

    const walls = useSceneStore.getState().document.walls
    wallChainRef.current = wallChainRef.current.filter((id) => walls.some((w) => w.id === id))

    if (planTool === 'wall') {
      const chain = wallChainRef.current
      if (chain.length === 0) {
        setWallDraftStart(null)
        setWallCursor(null)
      } else {
        const lastWall = walls.find((w) => w.id === chain[chain.length - 1])
        if (lastWall) {
          setWallDraftStart(lastWall.end)
          setWallCursor(lastWall.end)
        } else {
          setWallDraftStart(null)
          setWallCursor(null)
          wallChainRef.current = []
        }
      }
    }
  }, [planTool])

  useEffect(() => {
    if (historyNonce === 0) return
    syncDraftAfterHistory()
  }, [historyNonce, syncDraftAfterHistory])

  const finishRoom = useCallback(() => {
    if (roomPoints.length < 3 || !level) return
    const n =
      document.shapes.filter((s) => s.levelId === activeLevelId && s.kind === 'room').length + 1
    addRoomLoop({
      levelId: activeLevelId,
      points: [...roomPoints],
      name: `Room ${n}`,
      wallThickness: DEFAULT_ROOM_WALL_THICKNESS,
      wallHeight: level.height,
    })
    setRoomPoints([])
    openRoomShapes()
  }, [roomPoints, document.shapes, activeLevelId, level, addRoomLoop, openRoomShapes])

  const previewDraftEnd = useCallback(
    (end: Vec2) => {
      setWallCursor(applySnap(end, snapEnabled, gridSize))
    },
    [snapEnabled, gridSize],
  )

  const commitStair = useCallback(
    (start: Vec2, end: Vec2) => {
      if (!level || dist2(start, end) < MIN_STAIR_RUN) return
      const id = addStair({
        levelId: activeLevelId,
        ...stairFromEndpoints(start, end, level.height),
      })
      select([{ id, kind: 'stair' }])
      setStairDraftStart(null)
      setWallCursor(null)
    },
    [level, activeLevelId, addStair, select],
  )

  const commitDraftPoint = useCallback(
    (world: Vec2) => {
      const snapped = applySnap(world, snapEnabled, gridSize)

      if (planTool === 'wall' && wallDraftStart) {
        const len = dist2(wallDraftStart, snapped)
        if (len < 0.1 || !level) return
        const id = addWall({
          levelId: activeLevelId,
          start: wallDraftStart,
          end: snapped,
          thickness: 0.2,
          height: level.height,
        })
        registerWallSegment(id)
        select([{ id, kind: 'wall' }])
        setWallDraftStart(snapped)
        setWallCursor(snapped)
        return
      }

      if (planTool === 'beam' && beamDraftStart) {
        const len = dist2(beamDraftStart, snapped)
        if (len < 0.1) return
        const id = addStructuralMember({
          levelId: activeLevelId,
          kind: 'beam',
          start: beamDraftStart,
          end: snapped,
          width: 0.25,
          depth: 0.4,
          name: 'B1',
        })
        select([{ id, kind: 'structuralMember' }])
        setBeamDraftStart(null)
        setWallCursor(null)
        return
      }

      if (planTool === 'stair' && stairDraftStart) {
        commitStair(stairDraftStart, snapped)
        return
      }

      if (planTool === 'room') {
        if (roomPoints.length >= 3 && nearPoint(snapped, roomPoints[0], CLOSE_ROOM_TOL)) {
          finishRoom()
          return
        }
        setRoomPoints((pts) => [...pts, snapped])
        return
      }

      if (planTool === 'measure') {
        setMeasurePts((pts) => {
          if (pts.length >= 2) return [snapped]
          return [...pts, snapped]
        })
      }
    },
    [
      planTool,
      wallDraftStart,
      beamDraftStart,
      stairDraftStart,
      roomPoints,
      snapEnabled,
      gridSize,
      level,
      activeLevelId,
      addWall,
      addStructuralMember,
      select,
      finishRoom,
      registerWallSegment,
      commitStair,
    ],
  )

  const commitPreview = useCallback(() => {
    const p = previewRef.current
    const hasChanges =
      Object.keys(p.walls).length > 0 ||
      Object.keys(p.shapes).length > 0 ||
      Object.keys(p.members).length > 0 ||
      Object.keys(p.assets).length > 0 ||
      Object.keys(p.stairs).length > 0
    if (!hasChanges) return

    commit((doc) => {
      for (const [id, patch] of Object.entries(p.walls)) {
        const wall = doc.walls.find((w) => w.id === id)
        if (wall) Object.assign(wall, patch)
      }
      for (const [id, patch] of Object.entries(p.shapes)) {
        if (!patch.points) continue
        const shape = doc.shapes.find((s) => s.id === id)
        if (!shape) continue
        shape.points = patch.points
        const loop = orderedRoomLoopWalls(shape, doc.walls)
        if (loop.length !== patch.points.length) continue
        for (let i = 0; i < patch.points.length; i++) {
          const start = patch.points[i]
          const end = patch.points[(i + 1) % patch.points.length]
          loop[i].start = { x: start.x, y: start.y }
          loop[i].end = { x: end.x, y: end.y }
        }
      }
      for (const [id, patch] of Object.entries(p.members)) {
        const member = doc.structuralMembers.find((m) => m.id === id)
        if (member) Object.assign(member, patch)
      }
      for (const [id, patch] of Object.entries(p.assets)) {
        if (!patch.position) continue
        const asset = doc.assets.find((a) => a.id === id)
        if (asset) asset.position = patch.position
      }
      for (const [id, patch] of Object.entries(p.stairs)) {
        if (!patch.origin) continue
        const stair = doc.stairs.find((st) => st.id === id)
        if (stair) stair.origin = patch.origin
      }
    })
    setPreview(emptyPreview())
  }, [commit])

  useEffect(() => {
    const typingInField = (target: EventTarget | null) =>
      target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement

    const onKey = (e: KeyboardEvent) => {
      if (typingInField(e.target)) return

      const mod = e.ctrlKey || e.metaKey
      if (mod) {
        const key = e.key.toLowerCase()
        const isUndo = key === 'z' && !e.shiftKey
        if (isUndo) {
          if (planTool === 'room' && roomPoints.length > 0) {
            e.preventDefault()
            setRoomPoints((pts) => pts.slice(0, -1))
            return
          }
          if (planTool === 'measure' && measurePts.length > 0) {
            e.preventDefault()
            setMeasurePts((pts) => pts.slice(0, -1))
            return
          }
          if (planTool === 'beam' && beamDraftStart) {
            e.preventDefault()
            setBeamDraftStart(null)
            setWallCursor(null)
            return
          }
          if (planTool === 'stair' && stairDraftStart) {
            e.preventDefault()
            setStairDraftStart(null)
            setWallCursor(null)
            return
          }
          if (
            planTool === 'wall' &&
            wallDraftStart &&
            wallChainRef.current.length === 0
          ) {
            e.preventDefault()
            stopWallDraft()
            return
          }
        }
      }

      if (e.key === 'Escape') {
        cancelDraft()
        setPlanTool('select')
        setPreview(emptyPreview())
        dragRef.current = null
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && planTool === 'select') {
        e.preventDefault()
        removeSelected()
      }
      if (e.key === 'Tab' && !e.shiftKey) {
        const inDraftBar =
          e.target instanceof HTMLElement && e.target.closest('.plan-draft-bar')
        if (inDraftBar) return
        if (
          e.target instanceof HTMLInputElement ||
          e.target instanceof HTMLTextAreaElement
        ) {
          return
        }
        const segment = resolveDraftSegment(
          planTool,
          wallDraftStart,
          beamDraftStart,
          stairDraftStart,
          roomPoints,
          measurePts,
          wallCursor,
        )
        if (segment) {
          e.preventDefault()
          draftBarRef.current?.focusField('length')
        }
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [
    cancelDraft,
    planTool,
    setPlanTool,
    removeSelected,
    wallDraftStart,
    beamDraftStart,
    stairDraftStart,
    roomPoints,
    measurePts,
    wallCursor,
    stopWallDraft,
  ])

  useEffect(() => {
    const keys = { up: false, down: false, left: false, right: false }
    let raf = 0
    let last = 0

    const setKey = (code: string, down: boolean) => {
      if (code === 'KeyW' || code === 'ArrowUp') keys.up = down
      else if (code === 'KeyS' || code === 'ArrowDown') keys.down = down
      else if (code === 'KeyA' || code === 'ArrowLeft') keys.left = down
      else if (code === 'KeyD' || code === 'ArrowRight') keys.right = down
    }

    const moving = () => keys.up || keys.down || keys.left || keys.right

    const frame = (now: number) => {
      raf = 0
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0
      last = now
      const mode = useUiStore.getState().viewMode
      const surface = getKeyboardNavSurface()
      const active = surface === '2d' || (surface == null && mode === '2d')
      if (active && moving() && !dragRef.current && !pendingDragRef.current) {
        const step = 480 * dt
        setPan((p) => ({
          x: p.x + (keys.left ? step : 0) - (keys.right ? step : 0),
          y: p.y + (keys.up ? step : 0) - (keys.down ? step : 0),
        }))
      }
      if (moving()) raf = requestAnimationFrame(frame)
      else last = 0
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target) || e.metaKey || e.ctrlKey || e.altKey) return
      if (!isWasdCode(e.code)) return
      e.preventDefault()
      setKey(e.code, true)
      if (!raf) {
        last = 0
        raf = requestAnimationFrame(frame)
      }
    }
    const onKeyUp = (e: KeyboardEvent) => setKey(e.code, false)
    const stop = () => {
      keys.up = keys.down = keys.left = keys.right = false
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', stop)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', stop)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [])

  useEffect(() => {
    setRoomDraftCount(roomPoints.length)
  }, [roomPoints.length, setRoomDraftCount])

  useEffect(() => {
    finishRoom()
  }, [finishRoomSignal]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    cancelDraft()
  }, [cancelDrawSignal]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setZoomPercent(zoomPercentFromScale(scale))
  }, [scale, setZoomPercent])

  const gridLines = useMemo(() => {
    if (!showSnapGrid) return []
    const lines: { x1: number; y1: number; x2: number; y2: number; major: boolean }[] = []
    const span = 30
    for (let i = -span; i <= span; i++) {
      const v = i * gridSize
      const major = i % 2 === 0
      const a = worldToScreen({ x: v, y: -span * gridSize }, pan, scale, viewH)
      const b = worldToScreen({ x: v, y: span * gridSize }, pan, scale, viewH)
      lines.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, major })
      const c = worldToScreen({ x: -span * gridSize, y: v }, pan, scale, viewH)
      const d = worldToScreen({ x: span * gridSize, y: v }, pan, scale, viewH)
      lines.push({ x1: c.x, y1: c.y, x2: d.x, y2: d.y, major })
    }
    return lines
  }, [gridSize, pan, scale, viewH, showSnapGrid])

  const onCanvasContextMenu = (e: React.MouseEvent) => {
    if (planTool === 'wall' || (planTool === 'stair' && stairDraftStart)) e.preventDefault()
  }

  const onCanvasPointerDown = (e: React.PointerEvent) => {
    if (e.button === 2 && planTool === 'wall' && wallDraftStart) {
      e.preventDefault()
      e.stopPropagation()
      stopWallDraft()
      return
    }
    if (e.button === 2 && planTool === 'stair' && stairDraftStart) {
      e.preventDefault()
      e.stopPropagation()
      setStairDraftStart(null)
      setWallCursor(null)
      return
    }
    if (e.button === 1 || e.button === 2 || (e.button === 0 && e.shiftKey)) {
      dragRef.current = { kind: 'pan', sx: e.clientX, sy: e.clientY, px: pan.x, py: pan.y }
      svgRef.current?.setPointerCapture(e.pointerId)
      return
    }
    if (e.button !== 0) return

    const world = worldFromEvent(e.clientX, e.clientY)

    if (planTool === 'wall') {
      e.stopPropagation()
      if (!wallDraftStart) {
        setWallDraftStart(world)
        setWallCursor(world)
      } else {
        const len = dist2(wallDraftStart, world)
        if (len >= 0.1 && level) {
          const id = addWall({
            levelId: activeLevelId,
            start: wallDraftStart,
            end: world,
            thickness: 0.2,
            height: level.height,
          })
          registerWallSegment(id)
          select([{ id, kind: 'wall' }])
          setWallDraftStart(world)
          setWallCursor(world)
        }
      }
      return
    }

    if (planTool === 'room') {
      e.stopPropagation()
      if (roomShapePreset && level) {
        const n =
          document.shapes.filter((s) => s.levelId === activeLevelId && s.kind === 'room').length +
          1
        addRoomLoop({
          levelId: activeLevelId,
          points: placeRoomShape(roomShapePreset, world),
          name: `Room ${n}`,
          wallThickness: DEFAULT_ROOM_WALL_THICKNESS,
          wallHeight: level.height,
        })
        setRoomPoints([])
        openRoomShapes()
        return
      }
      if (roomPoints.length >= 3 && nearPoint(world, roomPoints[0], CLOSE_ROOM_TOL)) {
        finishRoom()
        return
      }
      setRoomPoints((pts) => [...pts, world])
      return
    }

    if (planTool === 'column') {
      e.stopPropagation()
      const id = addStructuralMember({
        levelId: activeLevelId,
        kind: 'column',
        start: world,
        end: world,
        width: 0.35,
        depth: 0.35,
        name: 'C-04',
      })
      select([{ id, kind: 'structuralMember' }])
      return
    }

    if (planTool === 'beam') {
      e.stopPropagation()
      if (!beamDraftStart) {
        setBeamDraftStart(world)
        setWallCursor(world)
      } else {
        const len = dist2(beamDraftStart, world)
        if (len >= 0.1) {
          const id = addStructuralMember({
            levelId: activeLevelId,
            kind: 'beam',
            start: beamDraftStart,
            end: world,
            width: 0.25,
            depth: 0.4,
            name: 'B1',
          })
          select([{ id, kind: 'structuralMember' }])
        }
        setBeamDraftStart(null)
        setWallCursor(null)
      }
      return
    }

    if (planTool === 'stair' && level) {
      e.stopPropagation()
      if (!stairDraftStart) {
        setStairDraftStart(world)
        setWallCursor(world)
      } else {
        commitStair(stairDraftStart, world)
      }
      return
    }

    if (planTool === 'asset') {
      e.stopPropagation()
      const id = addAsset({
        levelId: activeLevelId,
        position: world,
        rotation: 0,
        scale: 1,
        assetId: 'builtin-table',
        label: 'Studio Table',
      })
      select([{ id, kind: 'asset' }])
      return
    }

    if (planTool === 'measure') {
      e.stopPropagation()
      setMeasurePts((pts) => {
        if (pts.length >= 2) return [world]
        return [...pts, world]
      })
      return
    }

    if (planTool === 'door' || planTool === 'window') {
      if (
        e.target instanceof Element &&
        (e.target.classList.contains('plan-opening-hit') || e.target.closest('.plan-opening-hit'))
      ) {
        return
      }
      e.stopPropagation()
      const wallsOnLevel = document.walls.filter((w) => w.levelId === activeLevelId)
      const hit = findWallForOpening(wallsOnLevel, world)
      if (!hit) return
      const wallLen = dist2(hit.wall.start, hit.wall.end)
      const isWindow = planTool === 'window'
      const width = isWindow ? 1.2 : 0.9
      const margin = width / 2 + 0.06
      if (wallLen < width + 0.12) return
      const offset = Math.max(margin, Math.min(wallLen - margin, hit.offset))
      const openingId = addOpening({
        wallId: hit.wall.id,
        kind: isWindow ? 'window' : 'door',
        offset,
        width,
        height: isWindow ? 1.2 : 2.1,
        sillHeight: isWindow ? 0.9 : 0,
        swing: isWindow ? undefined : 'inside',
        rotation: isWindow ? undefined : 0,
      })
      select([{ id: openingId, kind: 'opening' }], true)
      return
    }

    if (planTool === 'select' && e.target === e.currentTarget) {
      clearSelection()
    }
  }

  const queueDrag = (e: React.PointerEvent, state: PointerDragState) => {
    e.stopPropagation()
    pendingDragRef.current = { sx: e.clientX, sy: e.clientY, state }
  }

  const onCanvasDoubleClick = (e: React.MouseEvent) => {
    if (planTool === 'room' && roomPoints.length >= 3) {
      e.stopPropagation()
      finishRoom()
    }
  }

  const onPointerMove = (e: React.PointerEvent) => {
    const pending = pendingDragRef.current
    if (pending && !dragRef.current) {
      const moved = Math.hypot(e.clientX - pending.sx, e.clientY - pending.sy)
      if (moved > 4) {
        dragRef.current = pending.state
        svgRef.current?.setPointerCapture(pending.state.pointerId)
        pendingDragRef.current = null
      }
    }

    const d = dragRef.current

    const worldHover = worldFromEvent(e.clientX, e.clientY)
    setCursorWorld(worldHover)

    if (planTool === 'paint') {
      const target = e.target
      if (!(target instanceof Element) || !target.closest('[data-paint-hit]')) {
        setPaintHover([])
      }
    }

    const drafting =
      !d &&
      ((planTool === 'wall' && wallDraftStart) ||
        (planTool === 'beam' && beamDraftStart) ||
        (planTool === 'stair' && stairDraftStart) ||
        (planTool === 'room' && roomPoints.length > 0) ||
        (planTool === 'measure' && measurePts.length === 1))
    if (drafting && !draftDimsEditing) setWallCursor(worldHover)

    if (!d) return

    if (d.kind === 'pan') {
      setPan({
        x: d.px + (e.clientX - d.sx),
        y: d.py + (e.clientY - d.sy),
      })
      return
    }

    const world = worldFromEvent(e.clientX, e.clientY)
    const next = { ...previewRef.current, walls: { ...previewRef.current.walls } }

    if (d.kind === 'wallEnd') {
      const wall = document.walls.find((w) => w.id === d.wallId)
      if (!wall) return
      const patch = {
        ...(next.walls[d.wallId] ?? {
          start: wall.start,
          end: wall.end,
        }),
      }
      if (d.end === 'start') patch.start = world
      else patch.end = world
      next.walls[d.wallId] = patch
      setPreview({ ...next, shapes: previewRef.current.shapes, members: previewRef.current.members, assets: previewRef.current.assets, stairs: previewRef.current.stairs })
      return
    }

    if (d.kind === 'shapeVertex') {
      const shape = document.shapes.find((s) => s.id === d.shapeId)
      if (!shape) return
      const base = previewRef.current.shapes[d.shapeId]?.points ?? shape.points.map((p) => ({ ...p }))
      const points = base.map((p, i) => (i === d.index ? world : p))
      setPreview({
        ...previewRef.current,
        shapes: { ...previewRef.current.shapes, [d.shapeId]: { points } },
        walls: { ...previewRef.current.walls, ...loopWallPreview(document, d.shapeId, points) },
      })
      return
    }

    if (d.kind === 'moveWall') {
      const delta = { x: world.x - d.grab.x, y: world.y - d.grab.y }
      next.walls[d.wallId] = {
        start: { x: d.start0.x + delta.x, y: d.start0.y + delta.y },
        end: { x: d.end0.x + delta.x, y: d.end0.y + delta.y },
      }
      setPreview({
        ...previewRef.current,
        walls: { ...previewRef.current.walls, ...next.walls },
      })
      return
    }

    if (d.kind === 'moveShape') {
      const delta = { x: world.x - d.grab.x, y: world.y - d.grab.y }
      const points = d.points0.map((p) => ({ x: p.x + delta.x, y: p.y + delta.y }))
      setPreview({
        ...previewRef.current,
        shapes: { ...previewRef.current.shapes, [d.shapeId]: { points } },
        walls: { ...previewRef.current.walls, ...loopWallPreview(document, d.shapeId, points) },
      })
      return
    }

    if (d.kind === 'moveColumn') {
      setPreview({
        ...previewRef.current,
        members: {
          ...previewRef.current.members,
          [d.memberId]: { start: world, end: world },
        },
      })
      return
    }

    if (d.kind === 'moveAsset') {
      setPreview({
        ...previewRef.current,
        assets: {
          ...previewRef.current.assets,
          [d.assetId]: { position: world },
        },
      })
      return
    }

    if (d.kind === 'moveStair') {
      const delta = { x: world.x - d.grab.x, y: world.y - d.grab.y }
      setPreview({
        ...previewRef.current,
        stairs: {
          ...previewRef.current.stairs,
          [d.stairId]: {
            origin: { x: d.origin0.x + delta.x, y: d.origin0.y + delta.y },
          },
        },
      })
    }
  }

  const onPointerUp = (e: React.PointerEvent) => {
    pendingDragRef.current = null
    const d = dragRef.current
    if (d && d.kind !== 'pan') {
      commitPreview()
    }
    dragRef.current = null
    try {
      svgRef.current?.releasePointerCapture(e.pointerId)
    } catch {
      /* ignore */
    }
  }

  const onWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault()
    setScale((s) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, s - e.deltaY * 0.08)))
  }, [])

  const pick = (kind: ElementKind, id: string, multi: boolean) => {
    if (planTool !== 'select') return
    if (multi) toggleSelect({ id, kind })
    else select([{ id, kind }])
  }

  const beginDrag = (e: React.PointerEvent, state: PointerDragState) => {
    const next = { ...state, pointerId: e.pointerId }
    dragRef.current = next
    svgRef.current?.setPointerCapture(e.pointerId)
  }

  const startWallEndDrag = (
    e: React.PointerEvent,
    wallId: string,
    end: 'start' | 'end',
  ) => {
    if (planTool !== 'select') return
    e.stopPropagation()
    beginDrag(e, { kind: 'wallEnd', wallId, end, pointerId: e.pointerId })
  }

  const startShapeVertexDrag = (e: React.PointerEvent, shapeId: string, index: number) => {
    if (planTool !== 'select') return
    e.stopPropagation()
    beginDrag(e, { kind: 'shapeVertex', shapeId, index, pointerId: e.pointerId })
  }

  const startMoveWall = (e: React.PointerEvent, wall: Wall) => {
    if (planTool !== 'select' || !isSelected(selection, wall.id, 'wall') || !e.altKey) return
    const grab = worldFromEvent(e.clientX, e.clientY)
    queueDrag(e, {
      kind: 'moveWall',
      wallId: wall.id,
      grab,
      start0: { ...wall.start },
      end0: { ...wall.end },
      pointerId: e.pointerId,
    })
  }

  const startMoveShape = (e: React.PointerEvent, shapeId: string, points: Vec2[]) => {
    if (planTool !== 'select' || !isSelected(selection, shapeId, 'shape') || !e.altKey) return
    const grab = worldFromEvent(e.clientX, e.clientY)
    queueDrag(e, {
      kind: 'moveShape',
      shapeId,
      grab,
      points0: points.map((p) => ({ ...p })),
      pointerId: e.pointerId,
    })
  }

  const startMoveColumn = (e: React.PointerEvent, memberId: string, start: Vec2) => {
    if (planTool !== 'select' || !isSelected(selection, memberId, 'structuralMember')) return
    queueDrag(e, {
      kind: 'moveColumn',
      memberId,
      grab: worldFromEvent(e.clientX, e.clientY),
      start0: { ...start },
      pointerId: e.pointerId,
    })
  }

  const startMoveAsset = (e: React.PointerEvent, assetId: string, pos: Vec2) => {
    if (planTool !== 'select' || !isSelected(selection, assetId, 'asset')) return
    queueDrag(e, {
      kind: 'moveAsset',
      assetId,
      grab: worldFromEvent(e.clientX, e.clientY),
      pos0: { ...pos },
      pointerId: e.pointerId,
    })
  }

  const startMoveStair = (e: React.PointerEvent, stairId: string, origin: Vec2) => {
    if (planTool !== 'select' || !isSelected(selection, stairId, 'stair')) return
    queueDrag(e, {
      kind: 'moveStair',
      stairId,
      grab: worldFromEvent(e.clientX, e.clientY),
      origin0: { ...origin },
      pointerId: e.pointerId,
    })
  }

  const membersToDraw = showStructural ? visibleMembers : []

  const roofOutlines = showRoofOverhang
    ? document.roofs.filter((r) => r.levelId === activeLevelId)
    : []

  const cursorClass =
    planTool === 'select' ? 'plan-cursor-select' : 'plan-cursor-draw'

  const draftSegment = resolveDraftSegment(
    planTool,
    wallDraftStart,
    beamDraftStart,
    stairDraftStart,
    roomPoints,
    measurePts,
    wallCursor,
  )
  const draftDeltaX = draftSegment
    ? Math.abs(draftSegment.end.x - draftSegment.start.x)
    : 0
  const draftDeltaY = draftSegment
    ? Math.abs(draftSegment.end.y - draftSegment.start.y)
    : 0
  const draftLength = draftSegment ? dist2(draftSegment.start, draftSegment.end) : 0
  const draftStair =
    planTool === 'stair' && level && draftSegment && draftLength >= 0.05
      ? stairFromEndpoints(draftSegment.start, draftSegment.end, level.height)
      : null

  const draftStroke =
    planTool === 'room'
      ? 'var(--guide)'
      : planTool === 'beam'
        ? 'var(--member-beam)'
        : 'var(--rust)'

  return (
    <div
      className="view-panel"
      onPointerEnter={() => setKeyboardNavSurface('2d')}
      onPointerLeave={() => {
        if (getKeyboardNavSurface() === '2d') setKeyboardNavSurface(null)
        setPaintHover([])
      }}
    >
      <div ref={hostRef} className="plan-view-host">
        {draftSegment && (
          <PlanDraftDimensionBar
            ref={draftBarRef}
            units={units}
            segment={draftSegment}
            onPreviewEnd={previewDraftEnd}
            onCommitEnd={commitDraftPoint}
            onEditingChange={setDraftDimsEditing}
          />
        )}
        <svg
          ref={svgRef}
          className={`plan-svg ${cursorClass}`}
          viewBox={`0 0 ${viewW} ${viewH}`}
          preserveAspectRatio="none"
          onPointerDown={onCanvasPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onDoubleClick={onCanvasDoubleClick}
          onContextMenu={onCanvasContextMenu}
          onWheel={onWheel}
        >
          <rect width={viewW} height={viewH} fill="var(--plan-bg)" />
        {gridLines.map((l, i) => (
          <line
            key={i}
            x1={l.x1}
            y1={l.y1}
            x2={l.x2}
            y2={l.y2}
            stroke={l.major ? 'var(--grid-major)' : 'var(--grid-minor)'}
            strokeWidth={l.major ? 1 : 0.5}
          />
        ))}

        {showAxisGuides && (
          <>
            <line
              x1={worldToScreen({ x: 0, y: -20 }, pan, scale, viewH).x}
              y1={worldToScreen({ x: 0, y: -20 }, pan, scale, viewH).y}
              x2={worldToScreen({ x: 0, y: 20 }, pan, scale, viewH).x}
              y2={worldToScreen({ x: 0, y: 20 }, pan, scale, viewH).y}
              stroke="var(--axis-y)"
              strokeWidth={1.5}
              strokeDasharray="6 4"
            />
            <line
              x1={worldToScreen({ x: -20, y: 0 }, pan, scale, viewH).x}
              y1={worldToScreen({ x: -20, y: 0 }, pan, scale, viewH).y}
              x2={worldToScreen({ x: 20, y: 0 }, pan, scale, viewH).x}
              y2={worldToScreen({ x: 20, y: 0 }, pan, scale, viewH).y}
              stroke="var(--axis-x)"
              strokeWidth={1.5}
              strokeDasharray="6 4"
            />
            <text
              x={worldToScreen({ x: 0, y: -18 }, pan, scale, viewH).x}
              y={worldToScreen({ x: 0, y: -18 }, pan, scale, viewH).y}
              className="axis-label"
              textAnchor="middle"
            >
              Y-AXIS 0.00
            </text>
          </>
        )}

        {roofOutlines.map((roof) => (
          <polygon
            key={roof.id}
            pointerEvents="none"
            points={roof.points.map((p) => toScreen(p)).map((p) => `${p.x},${p.y}`).join(' ')}
            fill="none"
            stroke="var(--muted)"
            strokeWidth={1}
            strokeDasharray="5 4"
          />
        ))}

        {visibleShapes.map((shape) => {
          const roomDecor = shape.kind === 'room' ? roomPlanDecor.get(shape.id) : undefined
          const fillPoints = roomDecor?.interior ?? shape.points
          const pts = fillPoints
            .map((p) => toScreen(p))
            .map((p) => `${p.x},${p.y}`)
            .join(' ')
          const sel = isSelected(selection, shape.id, 'shape')
          const centroid = {
            x: fillPoints.reduce((s, p) => s + p.x, 0) / fillPoints.length,
            y: fillPoints.reduce((s, p) => s + p.y, 0) / fillPoints.length,
          }
          return (
            <g key={shape.id}>
              <polygon
                points={pts}
                data-paint-hit=""
                fill={sel ? 'var(--sel-fill)' : 'var(--room-fill)'}
                stroke={roomDecor ? 'none' : sel ? 'var(--sel-stroke)' : 'var(--room-stroke)'}
                strokeWidth={roomDecor ? 0 : sel ? 2 : 1}
                onPointerDown={(e) => {
                  if (planTool === 'paint') return
                  startMoveShape(e, shape.id, shape.points)
                }}
                onPointerMove={() => {
                  if (planTool !== 'paint') return
                  previewPaintHit({ shapeId: shape.id, levelId: shape.levelId })
                }}
                onClick={(e) => {
                  e.stopPropagation()
                  if (planTool === 'paint') {
                    applyPaintHit({ shapeId: shape.id, levelId: shape.levelId })
                    return
                  }
                  pick('shape', shape.id, e.ctrlKey || e.metaKey)
                }}
              />
              <text
                x={toScreen(centroid).x}
                y={toScreen(centroid).y}
                className="plan-label"
                textAnchor="middle"
                dominantBaseline="middle"
                pointerEvents="none"
              >
                {shape.name}
              </text>
              {sel && planTool === 'select' &&
                shape.points.map((p, i) => {
                  const s = toScreen(p)
                  return (
                    <circle
                      key={i}
                      cx={s.x}
                      cy={s.y}
                      r={6}
                      className="edit-handle"
                      onPointerDown={(e) => startShapeVertexDrag(e, shape.id, i)}
                    />
                  )
                })}
            </g>
          )
        })}

        {Array.from(roomPlanDecor.entries()).map(([shapeId, decor]) => {
          const shape = visibleShapes.find((s) => s.id === shapeId)
          if (!shape) return null
          const shapeSelected = isSelected(selection, shapeId, 'shape')
          const wallSelected = decor.loop.some((w) => isSelected(selection, w.id, 'wall'))
          const sel = shapeSelected || wallSelected
          return (
            <path
              key={`room-band-${shapeId}`}
              d={roomWallBandPath(shape.points, decor.thickness, toScreen)}
              fill={sel ? 'var(--sel-wall)' : 'var(--wall-fill)'}
              stroke={sel ? 'var(--sel-stroke)' : 'var(--wall-stroke)'}
              strokeWidth={sel ? 2 : 1.5}
              strokeLinejoin="round"
              fillRule="evenodd"
              pointerEvents="none"
            />
          )
        })}

        {visibleWalls.map((wall) => {
          const wallOpenings = document.openings.filter((o) => o.wallId === wall.id)
          const roomShape = wall.roomId
            ? visibleShapes.find((s) => s.id === wall.roomId)
            : null
          const polys = buildMiteredWallPlanStripPolygons(
            wall,
            wallOpenings,
            visibleWalls,
            roomShape ?? null,
          )
          const banded = wallUsesRoomBand(wall)
          const sel = isSelected(selection, wall.id, 'wall')
          const len = dist2(wall.start, wall.end)
          const mid = mid2(wall.start, wall.end)
          const midS = toScreen(mid)
          const startS = toScreen(wall.start)
          const endS = toScreen(wall.end)
          const inward = interiorNormal(wall, roomShape ?? null)
          const paintWallEvent = (e: React.MouseEvent) => {
            const face = faceAtPointer(wall, e.clientX, e.clientY)
            if (!face) return
            applyPaintHit({ wallId: wall.id, face, levelId: wall.levelId })
          }
          const hoverWallEvent = (e: React.PointerEvent) => {
            if (planTool !== 'paint') return
            const face = faceAtPointer(wall, e.clientX, e.clientY)
            if (!face) return
            previewPaintHit({ wallId: wall.id, face, levelId: wall.levelId })
          }
          const faceFill = (face: WallFace) =>
            resolveFaceColor(wall, face, paintHover, paintColor, planTool === 'paint', 'var(--wall-fill)')
          return (
            <g key={wall.id}>
              {polys.map((poly, pi) => {
                const screenPts = (points: Vec2[]) =>
                  points
                    .map((p) => toScreen(p))
                    .map((p) => `${p.x},${p.y}`)
                    .join(' ')
                const interiorFill = faceFill('interior')
                const exteriorFill = faceFill('exterior')
                const halves =
                  !banded && interiorFill !== exteriorFill ? splitWallStrip(poly, inward) : null
                const plain =
                  interiorFill === 'var(--wall-fill)' && exteriorFill === 'var(--wall-fill)'
                if (!halves) {
                  return (
                    <polygon
                      key={pi}
                      data-paint-hit=""
                      points={screenPts(poly)}
                      fill={
                        banded ? 'transparent' : sel && plain ? 'var(--sel-wall)' : interiorFill
                      }
                      stroke={banded ? 'none' : sel ? 'var(--sel-stroke)' : 'var(--wall-stroke)'}
                      strokeWidth={banded ? 0 : sel ? 2 : 1}
                      onPointerDown={(e) => {
                        if (planTool === 'paint') return
                        startMoveWall(e, wall)
                      }}
                      onPointerMove={hoverWallEvent}
                      onClick={(e) => {
                        e.stopPropagation()
                        if (planTool === 'paint') {
                          paintWallEvent(e)
                          return
                        }
                        pick('wall', wall.id, e.ctrlKey || e.metaKey)
                      }}
                    />
                  )
                }
                return (
                  <g key={pi}>
                    {(['interior', 'exterior'] as const).map((face) => (
                      <polygon
                        key={face}
                        data-paint-hit=""
                        points={screenPts(halves[face])}
                        fill={faceFill(face)}
                        stroke="none"
                        onPointerDown={(e) => {
                          if (planTool === 'paint') return
                          startMoveWall(e, wall)
                        }}
                        onPointerMove={hoverWallEvent}
                        onClick={(e) => {
                          e.stopPropagation()
                          if (planTool === 'paint') {
                            paintWallEvent(e)
                            return
                          }
                          pick('wall', wall.id, e.ctrlKey || e.metaKey)
                        }}
                      />
                    ))}
                    <polygon
                      points={screenPts(poly)}
                      fill="none"
                      stroke={sel ? 'var(--sel-stroke)' : 'var(--wall-stroke)'}
                      strokeWidth={sel ? 2 : 1.5}
                      pointerEvents="none"
                    />
                  </g>
                )
              })}
              {showDimensions && !(wall.roomId && len < 0.85) && (
                <text
                  x={midS.x}
                  y={midS.y - 6}
                  className="dim-label"
                  textAnchor="middle"
                  pointerEvents="none"
                >
                  {formatLength(len, units, 2)}
                </text>
              )}
              {sel && planTool === 'select' && (
                <>
                  <circle
                    cx={startS.x}
                    cy={startS.y}
                    r={6}
                    className="edit-handle"
                    onPointerDown={(e) => startWallEndDrag(e, wall.id, 'start')}
                  />
                  <circle
                    cx={endS.x}
                    cy={endS.y}
                    r={6}
                    className="edit-handle"
                    onPointerDown={(e) => startWallEndDrag(e, wall.id, 'end')}
                  />
                </>
              )}
            </g>
          )
        })}

        {visibleWalls.flatMap((wall) => {
          const wallOpenings = document.openings.filter((o) => o.wallId === wall.id)
          const frame = (() => {
            const wx = wall.end.x - wall.start.x
            const wy = wall.end.y - wall.start.y
            const len = Math.hypot(wx, wy)
            if (len < 1e-6) return null
            const ux = wx / len
            const uy = wy / len
            const nx = -uy
            const ny = ux
            const halfT = wall.thickness / 2
            return {
              halfT,
              at: (along: number, perp: number): Vec2 => ({
                x: wall.start.x + ux * along + nx * perp,
                y: wall.start.y + uy * along + ny * perp,
              }),
            }
          })()
          const pickOpening = (e: React.PointerEvent | React.MouseEvent, id: string) => {
            e.stopPropagation()
            const multi = e.ctrlKey || e.metaKey
            if (multi) toggleSelect({ id, kind: 'opening' })
            else select([{ id, kind: 'opening' }])
          }
          const paintOpening = (e: React.MouseEvent) => {
            const face = faceAtPointer(wall, e.clientX, e.clientY)
            if (!face) return
            applyPaintHit({ wallId: wall.id, face, levelId: wall.levelId })
          }
          const hoverOpening = (e: React.PointerEvent) => {
            if (planTool !== 'paint') return
            const face = faceAtPointer(wall, e.clientX, e.clientY)
            if (!face) return
            previewPaintHit({ wallId: wall.id, face, levelId: wall.levelId })
          }
          return wallOpenings.map((op) => {
            const opSel = isSelected(selection, op.id, 'opening')
            if (op.kind === 'door') {
              const symbol = buildDoorPlanSymbol(wall, op)
              if (!symbol) return null
              const stroke = opSel ? 'var(--sel-wall)' : 'var(--opening-door)'
              const hingeS = toScreen(symbol.hinge)
              const jambS = toScreen(symbol.jamb)
              const leafS = toScreen(symbol.leafEnd)
              const hitS = symbol.hitArea.map((p) => toScreen(p))
              const arcR = op.width * scale
              const arcPath = doorSwingArcPath(hingeS, jambS, leafS, arcR)
              return (
                <g key={op.id}>
                  <polygon
                    points={hitS.map((p) => `${p.x},${p.y}`).join(' ')}
                    fill="var(--sel-fill)"
                    stroke="none"
                    className="plan-opening-hit"
                    data-paint-hit=""
                    onPointerDown={(e) => {
                      if (planTool === 'paint' || e.button !== 0) return
                      pickOpening(e, op.id)
                    }}
                    onPointerMove={hoverOpening}
                    onClick={(e) => {
                      if (planTool !== 'paint') return
                      e.stopPropagation()
                      paintOpening(e)
                    }}
                  />
                  <path
                    d={arcPath}
                    fill="none"
                    stroke={stroke}
                    strokeWidth={1.5}
                    strokeDasharray="5 4"
                    pointerEvents="none"
                  />
                  <line
                    x1={hingeS.x}
                    y1={hingeS.y}
                    x2={leafS.x}
                    y2={leafS.y}
                    stroke={stroke}
                    strokeWidth={2}
                    pointerEvents="none"
                  />
                </g>
              )
            }
            if (op.kind === 'window') {
              if (!frame) return null
              const { at, halfT } = frame
              const winPts = [
                at(op.offset, -halfT),
                at(op.offset + op.width, -halfT),
                at(op.offset + op.width, halfT),
                at(op.offset, halfT),
              ].map((p) => toScreen(p))
              const a = winPts[0]
              const b = winPts[1]
              const c = winPts[2]
              const d = winPts[3]
              const stroke = opSel ? '#3b82f6' : '#5b9bd5'
              return (
                <g key={op.id}>
                  <polygon
                    points={winPts.map((p) => `${p.x},${p.y}`).join(' ')}
                    fill="rgba(91, 155, 213, 0.22)"
                    stroke={stroke}
                    strokeWidth={1.5}
                    className="plan-opening-hit"
                    data-paint-hit=""
                    onPointerDown={(e) => {
                      if (planTool === 'paint' || e.button !== 0) return
                      pickOpening(e, op.id)
                    }}
                    onPointerMove={hoverOpening}
                    onClick={(e) => {
                      if (planTool !== 'paint') return
                      e.stopPropagation()
                      paintOpening(e)
                    }}
                  />
                  <line
                    x1={(a.x + c.x) / 2}
                    y1={(a.y + c.y) / 2}
                    x2={(b.x + d.x) / 2}
                    y2={(b.y + d.y) / 2}
                    stroke={stroke}
                    strokeWidth={1}
                    pointerEvents="none"
                  />
                  <line
                    x1={(a.x + b.x) / 2}
                    y1={(a.y + b.y) / 2}
                    x2={(c.x + d.x) / 2}
                    y2={(c.y + d.y) / 2}
                    stroke={stroke}
                    strokeWidth={1}
                    pointerEvents="none"
                  />
                </g>
              )
            }
            return null
          })
        })}

        {membersToDraw.map((m) => {
          const sel = isSelected(selection, m.id, 'structuralMember')
          if (m.kind === 'column') {
            const c = toScreen(m.start)
            const w = m.width * scale
            const h = m.depth * scale
            return (
              <rect
                key={m.id}
                x={c.x - w / 2}
                y={c.y - h / 2}
                width={w}
                height={h}
                fill={sel ? 'var(--sel-member)' : 'var(--member-fill)'}
                stroke={sel ? 'var(--sel-member)' : 'var(--member-stroke)'}
                onPointerDown={(e) => startMoveColumn(e, m.id, m.start)}
                onClick={(e) => {
                  e.stopPropagation()
                  pick('structuralMember', m.id, e.ctrlKey || e.metaKey)
                }}
              />
            )
          }
          const a = toScreen(m.start)
          const b = toScreen(m.end)
          return (
            <line
              key={m.id}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke={sel ? 'var(--sel-stroke)' : 'var(--member-beam)'}
              strokeWidth={Math.max(4, m.width * scale)}
              onClick={(e) => {
                e.stopPropagation()
                pick('structuralMember', m.id, e.ctrlKey || e.metaKey)
              }}
            />
          )
        })}

        {visibleStairs.map((st) => {
          const sel = isSelected(selection, st.id, 'stair')
          return (
            <StairPlanShape
              key={st.id}
              stair={st}
              toScreen={toScreen}
              selected={sel}
              onPointerDown={(e) => startMoveStair(e, st.id, st.origin)}
              onClick={(e) => {
                e.stopPropagation()
                pick('stair', st.id, e.ctrlKey || e.metaKey)
              }}
            />
          )
        })}

        {visibleAssets.map((a) => {
          const p = toScreen(a.position)
          const sel = isSelected(selection, a.id, 'asset')
          return (
            <circle
              key={a.id}
              cx={p.x}
              cy={p.y}
              r={8}
              fill={sel ? 'var(--sel-stroke)' : '#6366f1'}
              onPointerDown={(e) => startMoveAsset(e, a.id, a.position)}
              onClick={(e) => {
                e.stopPropagation()
                pick('asset', a.id, e.ctrlKey || e.metaKey)
              }}
            />
          )
        })}

        {planTool === 'room' && roomShapePreset && cursorWorld && (() => {
          const footprint = placeRoomShape(roomShapePreset, cursorWorld)
          const interior = roomInteriorPolygon(footprint, DEFAULT_ROOM_WALL_THICKNESS)
          return (
            <g pointerEvents="none">
              <polygon
                points={interior
                  .map((p) => toScreen(p))
                  .map((p) => `${p.x},${p.y}`)
                  .join(' ')}
                fill="var(--room-fill)"
                stroke="none"
              />
              <path
                d={roomWallBandPath(footprint, DEFAULT_ROOM_WALL_THICKNESS, toScreen)}
                fill="var(--wall-fill)"
                stroke="var(--wall-stroke)"
                strokeWidth={1.5}
                strokeLinejoin="round"
                fillRule="evenodd"
              />
            </g>
          )
        })()}

        {roomPoints.length > 0 && (
          <g pointerEvents="none">
            <polyline
              points={roomPoints
                .map((p) => toScreen(p))
                .map((p) => `${p.x},${p.y}`)
                .join(' ')}
              fill="var(--sel-fill)"
              stroke="var(--guide)"
              strokeWidth={2}
              strokeDasharray="4 3"
            />
            {roomPoints.map((p, i) => {
              const s = toScreen(p)
              return <circle key={i} cx={s.x} cy={s.y} r={4} fill="var(--guide)" />
            })}
            {roomPoints.length >= 3 && wallCursor && (
              <line
                x1={toScreen(roomPoints[0]).x}
                y1={toScreen(roomPoints[0]).y}
                x2={toScreen(wallCursor).x}
                y2={toScreen(wallCursor).y}
                stroke="var(--guide)"
                strokeWidth={1}
                strokeDasharray="3 5"
                opacity={0.55}
              />
            )}
          </g>
        )}

        {planTool === 'stair' && stairDraftStart && (
          <circle
            cx={toScreen(stairDraftStart).x}
            cy={toScreen(stairDraftStart).y}
            r={4.5}
            fill="var(--rust)"
            pointerEvents="none"
          />
        )}

        {draftSegment && (
          <g pointerEvents="none" className="draft-preview-glyphs">
            {draftStair && <StairPlanShape stair={draftStair} toScreen={toScreen} preview />}
            {draftDeltaX > 0.02 && draftDeltaY > 0.02 && (
              <>
                {(() => {
                  const corner = { x: draftSegment.end.x, y: draftSegment.start.y }
                  const s0 = toScreen(draftSegment.start)
                  const sc = toScreen(corner)
                  const s1 = toScreen(draftSegment.end)
                  return (
                    <>
                      <line
                        x1={s0.x}
                        y1={s0.y}
                        x2={sc.x}
                        y2={sc.y}
                        stroke="var(--axis-x)"
                        strokeWidth={1}
                        strokeDasharray="4 4"
                        opacity={0.75}
                      />
                      <line
                        x1={sc.x}
                        y1={sc.y}
                        x2={s1.x}
                        y2={s1.y}
                        stroke="var(--axis-y)"
                        strokeWidth={1}
                        strokeDasharray="4 4"
                        opacity={0.75}
                      />
                    </>
                  )
                })()}
              </>
            )}
            {planTool !== 'stair' && (
              <line
                x1={toScreen(draftSegment.start).x}
                y1={toScreen(draftSegment.start).y}
                x2={toScreen(draftSegment.end).x}
                y2={toScreen(draftSegment.end).y}
                stroke={draftStroke}
                strokeWidth={planTool === 'beam' ? 4 : 2}
                strokeDasharray={planTool === 'wall' || planTool === 'beam' ? '6 4' : '4 3'}
              />
            )}
            {showDimensions && draftLength >= 0.1 && (
              <text
                x={(toScreen(draftSegment.start).x + toScreen(draftSegment.end).x) / 2}
                y={(toScreen(draftSegment.start).y + toScreen(draftSegment.end).y) / 2 - 8}
                className="dim-label"
                textAnchor="middle"
              >
                {formatLength(draftLength, units, 2)}
              </text>
            )}
          </g>
        )}

        {measurePts.length === 2 && (
          <g pointerEvents="none">
            <line
              x1={toScreen(measurePts[0]).x}
              y1={toScreen(measurePts[0]).y}
              x2={toScreen(measurePts[1]).x}
              y2={toScreen(measurePts[1]).y}
              stroke="var(--rust)"
              strokeWidth={2}
            />
            <text
              x={(toScreen(measurePts[0]).x + toScreen(measurePts[1]).x) / 2}
              y={(toScreen(measurePts[0]).y + toScreen(measurePts[1]).y) / 2 - 6}
              className="dim-label"
              textAnchor="middle"
            >
              {formatLength(dist2(measurePts[0], measurePts[1]), units)}
            </text>
          </g>
        )}
        </svg>
      </div>
      <div className="plan-statusbar">
        <span>WASD to pan</span>
        <span>Camera zoom {zoomPercent}%</span>
        <span>
          Snap {metersToDisplay(gridSize, units).toFixed(2)} {unitLabel(units)}
        </span>
      </div>
    </div>
  )
}