import { create } from 'zustand'
import type { RoomShapeId } from '../geometry/roomShapes'
import {
  PAINT_PRESETS,
  samePaintTargets,
  type PaintScope,
  type PaintTarget,
} from '../geometry/wallPaint'
import type { CameraProjection, ClipSettings, ViewMode } from '../model/types'
import type { Vec2 } from '../model/types'
import { applyTheme, readStoredTheme, storeTheme, type ColorTheme } from '../theme'

export type PlanTool =
  | 'select'
  | 'wall'
  | 'column'
  | 'beam'
  | 'door'
  | 'window'
  | 'stair'
  | 'asset'
  | 'measure'
  | 'room'
  | 'paint'

export interface UiStore {
  theme: ColorTheme
  viewMode: ViewMode
  projection: CameraProjection
  clip: ClipSettings
  showDimensions: boolean
  showAxisGuides: boolean
  showSnapGrid: boolean
  showStructural: boolean
  showRoofOverhang: boolean
  planTool: PlanTool

  cursorWorld: Vec2 | null
  zoomPercent: number
  roomDraftCount: number
  finishRoomSignal: number
  cancelDrawSignal: number
  /** Preset used while the Room tool places a closed wall loop. */
  roomShapePreset: RoomShapeId | null
  roomShapesOpen: boolean
  paintScope: PaintScope
  paintColor: string
  /** Faces that would receive the active color on the next click. */
  paintHover: PaintTarget[]

  setTheme: (theme: ColorTheme) => void
  setViewMode: (mode: ViewMode) => void
  setProjection: (p: CameraProjection) => void
  setClip: (patch: Partial<ClipSettings>) => void
  setShowDimensions: (v: boolean) => void
  setShowAxisGuides: (v: boolean) => void
  setShowSnapGrid: (v: boolean) => void
  setShowStructural: (v: boolean) => void
  setShowRoofOverhang: (v: boolean) => void
  setPlanTool: (tool: PlanTool) => void
  setCursorWorld: (p: Vec2 | null) => void
  setZoomPercent: (z: number) => void
  setRoomDraftCount: (n: number) => void
  signalFinishRoom: () => void
  signalCancelDraw: () => void
  setRoomShapePreset: (id: RoomShapeId) => void
  openRoomShapes: () => void
  closeRoomShapes: () => void
  setPaintScope: (scope: PaintScope) => void
  setPaintColor: (color: string) => void
  setPaintHover: (targets: PaintTarget[]) => void
}

const initialTheme = readStoredTheme()
applyTheme(initialTheme)

export const useUiStore = create<UiStore>((set, get) => ({
  theme: initialTheme,
  viewMode: '2d',
  projection: 'perspective',
  clip: { enabled: false, height: 1.5 },
  showDimensions: true,
  showAxisGuides: true,
  showSnapGrid: true,
  showStructural: true,
  showRoofOverhang: true,
  planTool: 'select',

  cursorWorld: null,
  zoomPercent: 100,
  roomDraftCount: 0,
  finishRoomSignal: 0,
  cancelDrawSignal: 0,
  roomShapePreset: null,
  roomShapesOpen: false,
  paintScope: 'wall',
  paintColor: PAINT_PRESETS[0].color,
  paintHover: [],

  setTheme: (theme) => {
    storeTheme(theme)
    applyTheme(theme)
    set({ theme })
  },
  setViewMode: (mode) => set({ viewMode: mode }),
  setProjection: (p) => set({ projection: p }),
  setClip: (patch) => set((s) => ({ clip: { ...s.clip, ...patch } })),
  setShowDimensions: (v) => set({ showDimensions: v }),
  setShowAxisGuides: (v) => set({ showAxisGuides: v }),
  setShowSnapGrid: (v) => set({ showSnapGrid: v }),
  setShowStructural: (v) => set({ showStructural: v }),
  setShowRoofOverhang: (v) => set({ showRoofOverhang: v }),
  setPlanTool: (tool) =>
    set((s) => ({
      planTool: tool,
      paintHover: [],
      roomShapesOpen: tool === 'room',
      roomShapePreset: tool === 'select' ? null : s.roomShapePreset,
    })),
  setCursorWorld: (p) => set({ cursorWorld: p }),
  setZoomPercent: (z) => set({ zoomPercent: z }),
  setRoomDraftCount: (n) => set({ roomDraftCount: n }),
  signalFinishRoom: () => set((s) => ({ finishRoomSignal: s.finishRoomSignal + 1 })),
  signalCancelDraw: () =>
    set((s) => ({
      cancelDrawSignal: s.cancelDrawSignal + 1,
      planTool: 'select',
      paintHover: [],
      roomShapesOpen: false,
      roomShapePreset: null,
    })),
  setRoomShapePreset: (id) => set({ roomShapePreset: id, roomShapesOpen: false }),
  openRoomShapes: () => set({ roomShapesOpen: true }),
  closeRoomShapes: () => set({ roomShapesOpen: false, roomShapePreset: null }),
  setPaintScope: (paintScope) => set({ paintScope, paintHover: [] }),
  setPaintColor: (paintColor) => set({ paintColor }),
  setPaintHover: (targets) => {
    const current = get().paintHover
    if (samePaintTargets(current, targets)) return
    set({ paintHover: targets })
  },
}))