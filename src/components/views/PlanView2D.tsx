import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { formatLength, metersToDisplay, unitLabel } from '../../model/units'
import {
  distance as dist2,
  midpoint as mid2,
  projectOntoSegment,
  wallAngle,
} from '../../geometry/math'
import type { ElementKind, Vec2, Wall } from '../../model/types'
import { useSceneStore, isSelected, getLevel } from '../../store/sceneStore'
import { useUiStore } from '../../store/uiStore'
import { buildWallPlanStripPolygons } from '../../geometry/openings'
import { applySnap, nearPoint, pointerToWorld } from './planCoords'

const MIN_SCALE = 8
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
  const [pan, setPan] = useState({ x: 48, y: 48 })
  const [scale, setScale] = useState(48)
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
  const [wallCursor, setWallCursor] = useState<Vec2 | null>(null)
  const [roomPoints, setRoomPoints] = useState<Vec2[]>([])
  const [measurePts, setMeasurePts] = useState<Vec2[]>([])

  const document = useSceneStore((s) => s.document)
  const activeLevelId = useSceneStore((s) => s.activeLevelId)
  const selection = useSceneStore((s) => s.selection)
  const gridSize = useSceneStore((s) => s.gridSize)
  const snapEnabled = useSceneStore((s) => s.snapEnabled)
  const select = useSceneStore((s) => s.select)
  const toggleSelect = useSceneStore((s) => s.toggleSelect)
  const clearSelection = useSceneStore((s) => s.clearSelection)
  const addWall = useSceneStore((s) => s.addWall)
  const addShape = useSceneStore((s) => s.addShape)
  const addStructuralMember = useSceneStore((s) => s.addStructuralMember)
  const addStair = useSceneStore((s) => s.addStair)
  const addOpening = useSceneStore((s) => s.addOpening)
  const addAsset = useSceneStore((s) => s.addAsset)
  const updateWall = useSceneStore((s) => s.updateWall)
  const updateShape = useSceneStore((s) => s.updateShape)
  const updateStructuralMember = useSceneStore((s) => s.updateStructuralMember)
  const updateAsset = useSceneStore((s) => s.updateAsset)
  const updateStair = useSceneStore((s) => s.updateStair)
  const removeElement = useSceneStore((s) => s.removeElement)
  const removeSelected = useSceneStore((s) => s.removeSelected)

  const planTool = useUiStore((s) => s.planTool)
  const showDimensions = useUiStore((s) => s.showDimensions)
  const showAxisGuides = useUiStore((s) => s.showAxisGuides)
  const showSnapGrid = useUiStore((s) => s.showSnapGrid)
  const showStructural = useUiStore((s) => s.showStructural)
  const showRoofOverhang = useUiStore((s) => s.showRoofOverhang)
  const finishRoomSignal = useUiStore((s) => s.finishRoomSignal)
  const cancelDrawSignal = useUiStore((s) => s.cancelDrawSignal)
  const setRoomDraftCount = useUiStore((s) => s.setRoomDraftCount)
  const setCursorWorld = useUiStore((s) => s.setCursorWorld)
  const setZoomPercent = useUiStore((s) => s.setZoomPercent)
  const cursorWorld = useUiStore((s) => s.cursorWorld)
  const zoomPercent = useUiStore((s) => s.zoomPercent)

  const level = getLevel(document, activeLevelId)
  const units = document.units
  const { w: viewW, h: viewH } = viewSize

  useEffect(() => {
    const el = hostRef.current
    if (!el) return
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect
      if (!rect) return
      setViewSize({
        w: Math.max(240, Math.round(rect.width)),
        h: Math.max(200, Math.round(rect.height)),
      })
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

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
    setWallDraftStart(null)
    setBeamDraftStart(null)
    setWallCursor(null)
    setRoomPoints([])
    setMeasurePts([])
  }, [])

  const finishRoom = useCallback(() => {
    if (roomPoints.length < 3) return
    const n =
      document.shapes.filter((s) => s.levelId === activeLevelId).length + 1
    const id = addShape({
      levelId: activeLevelId,
      points: [...roomPoints],
      name: `Room ${n}`,
      kind: 'room',
    })
    select([{ id, kind: 'shape' }])
    setRoomPoints([])
  }, [roomPoints, document.shapes, activeLevelId, addShape, select])

  const commitPreview = useCallback(() => {
    const p = previewRef.current
    for (const [id, patch] of Object.entries(p.walls)) {
      updateWall(id, patch)
    }
    for (const [id, patch] of Object.entries(p.shapes)) {
      if (patch.points) updateShape(id, { points: patch.points })
    }
    for (const [id, patch] of Object.entries(p.members)) {
      updateStructuralMember(id, patch)
    }
    for (const [id, patch] of Object.entries(p.assets)) {
      if (patch.position) updateAsset(id, { position: patch.position })
    }
    for (const [id, patch] of Object.entries(p.stairs)) {
      if (patch.origin) updateStair(id, { origin: patch.origin })
    }
    setPreview(emptyPreview())
  }, [updateWall, updateShape, updateStructuralMember, updateAsset, updateStair])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return
      }
      if (e.key === 'Escape') {
        cancelDraft()
        setPreview(emptyPreview())
        dragRef.current = null
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && planTool === 'select') {
        e.preventDefault()
        removeSelected()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [cancelDraft, planTool, removeSelected])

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
    setZoomPercent(Math.round((scale / 48) * 100))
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

  const onCanvasPointerDown = (e: React.PointerEvent) => {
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
          select([{ id, kind: 'wall' }])
        }
        setWallDraftStart(null)
        setWallCursor(null)
      }
      return
    }

    if (planTool === 'room') {
      e.stopPropagation()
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
      const id = addStair({
        levelId: activeLevelId,
        origin: world,
        width: 1.2,
        run: 3.5,
        rise: level.height,
        steps: 18,
        rotation: 0,
      })
      select([{ id, kind: 'stair' }])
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

    if ((planTool === 'wall' || planTool === 'beam') && (wallDraftStart || beamDraftStart) && !d) {
      setWallCursor(worldHover)
    }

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
      setPreview({
        ...previewRef.current,
        stairs: {
          ...previewRef.current.stairs,
          [d.stairId]: { origin: world },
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
    if (planTool === 'eraser') {
      removeElement({ id, kind })
      return
    }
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
    planTool === 'eraser'
      ? 'plan-cursor-eraser'
      : planTool === 'select'
        ? 'plan-cursor-select'
        : 'plan-cursor-draw'

  return (
    <div className="view-panel">
      <div ref={hostRef} className="plan-view-host">
        <svg
          ref={svgRef}
          className={`plan-svg ${cursorClass}`}
          viewBox={`0 0 ${viewW} ${viewH}`}
          preserveAspectRatio="none"
          onPointerDown={onCanvasPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onDoubleClick={onCanvasDoubleClick}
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
            stroke="#b88a5a"
            strokeWidth={1}
            strokeDasharray="5 4"
          />
        ))}

        {visibleShapes.map((shape) => {
          const pts = shape.points
            .map((p) => toScreen(p))
            .map((p) => `${p.x},${p.y}`)
            .join(' ')
          const sel = isSelected(selection, shape.id, 'shape')
          const centroid = {
            x: shape.points.reduce((s, p) => s + p.x, 0) / shape.points.length,
            y: shape.points.reduce((s, p) => s + p.y, 0) / shape.points.length,
          }
          return (
            <g key={shape.id}>
              <polygon
                points={pts}
                fill={sel ? 'var(--sel-fill)' : 'var(--room-fill)'}
                stroke={sel ? 'var(--sel-stroke)' : 'var(--room-stroke)'}
                strokeWidth={sel ? 2 : 1}
                onPointerDown={(e) => startMoveShape(e, shape.id, shape.points)}
                onClick={(e) => {
                  e.stopPropagation()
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

        {visibleWalls.map((wall) => {
          const wallOpenings = document.openings.filter((o) => o.wallId === wall.id)
          const polys = buildWallPlanStripPolygons(wall, wallOpenings)
          const sel = isSelected(selection, wall.id, 'wall')
          const len = dist2(wall.start, wall.end)
          const mid = mid2(wall.start, wall.end)
          const midS = toScreen(mid)
          const startS = toScreen(wall.start)
          const endS = toScreen(wall.end)
          return (
            <g key={wall.id}>
              {polys.map((poly, pi) => {
                const pts = poly.map((p) => toScreen(p))
                return (
                  <polygon
                    key={pi}
                    points={pts.map((p) => `${p.x},${p.y}`).join(' ')}
                    fill={sel ? 'var(--sel-wall)' : 'var(--wall-fill)'}
                    stroke={sel ? 'var(--sel-stroke)' : 'var(--wall-stroke)'}
                    strokeWidth={sel ? 2 : 1}
                    onPointerDown={(e) => startMoveWall(e, wall)}
                    onClick={(e) => {
                      e.stopPropagation()
                      pick('wall', wall.id, e.ctrlKey || e.metaKey)
                    }}
                  />
                )
              })}
              {showDimensions && (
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
          const angle = wallAngle(wall.start, wall.end)
          const dx = Math.cos(angle)
          const dy = Math.sin(angle)
          const px = -dy
          const py = dx
          const pLen = Math.hypot(px, py) || 1
          const halfT = wall.thickness / 2
          const nx = px / pLen
          const ny = py / pLen
          const at = (along: number, perp: number): Vec2 => ({
            x: wall.start.x + dx * along + nx * perp,
            y: wall.start.y + dy * along + ny * perp,
          })
          const pickOpening = (e: React.MouseEvent, id: string) => {
            e.stopPropagation()
            pick('opening', id, e.ctrlKey || e.metaKey)
          }
          return wallOpenings.map((op) => {
            const opSel = isSelected(selection, op.id, 'opening')
            if (op.kind === 'door') {
              const frameBrown = opSel ? '#3b82f6' : '#8b4513'
              const framePts = [
                at(op.offset, -halfT),
                at(op.offset + op.width, -halfT),
                at(op.offset + op.width, halfT),
                at(op.offset, halfT),
              ]
              const hingeCorner = at(op.offset, halfT)
              const leafTip = {
                x: hingeCorner.x + nx * op.width,
                y: hingeCorner.y + ny * op.width,
              }
              const swingEnd = at(op.offset + op.width, halfT)
              const frameS = framePts.map((p) => toScreen(p))
              const hingeS = toScreen(hingeCorner)
              const leafS = toScreen(leafTip)
              const swingEndS = toScreen(swingEnd)
              const arcR = op.width * scale
              const arcPath = `M ${swingEndS.x} ${swingEndS.y} A ${arcR} ${arcR} 0 0 1 ${leafS.x} ${leafS.y}`
              const cutPad = Math.min(op.width * 0.12, halfT)
              const cutA = toScreen(at(op.offset + op.width / 2, -halfT - cutPad))
              const cutB = toScreen(at(op.offset + op.width / 2, halfT + op.width))
              const cutColor = opSel ? '#22d3ee' : '#0e7490'
              return (
                <g key={op.id}>
                  <polygon
                    points={frameS.map((p) => `${p.x},${p.y}`).join(' ')}
                    fill="#ffffff"
                    stroke={frameBrown}
                    strokeWidth={1.2}
                    className="plan-opening-hit"
                    onClick={(e) => pickOpening(e, op.id)}
                  />
                  <path
                    d={arcPath}
                    fill="none"
                    stroke={frameBrown}
                    strokeWidth={1.5}
                    strokeDasharray="5 4"
                    pointerEvents="none"
                  />
                  <line
                    x1={hingeS.x}
                    y1={hingeS.y}
                    x2={leafS.x}
                    y2={leafS.y}
                    stroke={frameBrown}
                    strokeWidth={1.5}
                    strokeDasharray="5 4"
                    pointerEvents="none"
                  />
                  <line
                    x1={cutA.x}
                    y1={cutA.y}
                    x2={cutB.x}
                    y2={cutB.y}
                    stroke={cutColor}
                    strokeWidth={2.75}
                    strokeDasharray="7 5"
                    strokeLinecap="round"
                    pointerEvents="none"
                  />
                </g>
              )
            }
            if (op.kind === 'window') {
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
                    onClick={(e) => pickOpening(e, op.id)}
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
                stroke={sel ? 'var(--sel-stroke)' : '#374151'}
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
          const o = toScreen(st.origin)
          const sel = isSelected(selection, st.id, 'stair')
          return (
            <rect
              key={st.id}
              x={o.x}
              y={o.y}
              width={st.run * scale}
              height={st.width * scale}
              fill={sel ? 'var(--sel-fill)' : 'var(--stair-fill)'}
              stroke={sel ? 'var(--sel-stroke)' : '#b45309'}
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

        {roomPoints.length > 0 && (
          <g pointerEvents="none">
            <polyline
              points={roomPoints
                .map((p) => toScreen(p))
                .map((p) => `${p.x},${p.y}`)
                .join(' ')}
              fill="rgba(56, 189, 248, 0.15)"
              stroke="#38bdf8"
              strokeWidth={2}
              strokeDasharray="4 3"
            />
            {roomPoints.map((p, i) => {
              const s = toScreen(p)
              return <circle key={i} cx={s.x} cy={s.y} r={4} fill="#38bdf8" />
            })}
          </g>
        )}

        {(wallDraftStart || beamDraftStart) && wallCursor && (
          <line
            pointerEvents="none"
            x1={toScreen((wallDraftStart ?? beamDraftStart)!).x}
            y1={toScreen((wallDraftStart ?? beamDraftStart)!).y}
            x2={toScreen(wallCursor).x}
            y2={toScreen(wallCursor).y}
            stroke="#8b4513"
            strokeWidth={2}
            strokeDasharray="6 4"
          />
        )}

        {measurePts.length === 2 && (
          <g pointerEvents="none">
            <line
              x1={toScreen(measurePts[0]).x}
              y1={toScreen(measurePts[0]).y}
              x2={toScreen(measurePts[1]).x}
              y2={toScreen(measurePts[1]).y}
              stroke="#8b4513"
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
        <span>
          X: {formatLength(cursorWorld?.x ?? 0, units)} Y:{' '}
          {formatLength(cursorWorld?.y ?? 0, units)}
        </span>
        <span>
          Snap {metersToDisplay(gridSize, units).toFixed(2)} {unitLabel(units)}
        </span>
        <span>Zoom {zoomPercent}%</span>
      </div>
    </div>
  )
}