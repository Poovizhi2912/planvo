import { create } from 'zustand'
import { produce } from 'immer'
import { v4 as uuidv4 } from 'uuid'
import { defaultFloorName } from '../model/floors'
import { createEmptyScene } from '../model/sampleScene'
import type {
  ElementKind,
  Level,
  Opening,
  Vec2,
  PlacedAsset,
  SceneDocument,
  SceneElementRef,
  Shape,
  Stair,
  StructuralMember,
  UnitSystem,
  Wall,
} from '../model/types'

const HISTORY_LIMIT = 50

function cloneDoc(doc: SceneDocument): SceneDocument {
  return structuredClone(doc)
}

function touchMetadata(doc: SceneDocument): void {
  doc.metadata.modifiedAt = new Date().toISOString()
}

export interface SceneStore {
  document: SceneDocument
  past: string[]
  future: string[]
  /** Bumped on undo/redo so views can reset in-progress draft UI. */
  historyNonce: number
  selection: SceneElementRef[]
  activeLevelId: string
  gridSize: number
  snapEnabled: boolean

  undo: () => void
  redo: () => void
  canUndo: () => boolean
  canRedo: () => boolean

  setUnits: (units: UnitSystem) => void
  setProjectName: (name: string) => void
  setActiveLevel: (levelId: string) => void
  updateLevel: (id: string, patch: Partial<Level>) => void
  addLevel: () => string
  toggleLevelVisibility: (levelId: string) => void
  setGridSize: (size: number) => void
  setSnapEnabled: (enabled: boolean) => void

  select: (refs: SceneElementRef[], replace?: boolean) => void
  clearSelection: () => void
  toggleSelect: (ref: SceneElementRef) => void

  loadDocument: (doc: SceneDocument) => void
  commit: (recipe: (doc: SceneDocument) => void) => void

  updateWall: (id: string, patch: Partial<Wall>) => void
  /** Paint many faces in one undo step. Faces already using `color` are left alone. */
  paintFaces: (targets: { wallId: string; face: 'interior' | 'exterior' }[], color: string) => void
  clearFaces: (targets: { wallId: string; face: 'interior' | 'exterior' }[]) => void
  swapWallFaces: (wallId: string) => void
  addWall: (wall: Omit<Wall, 'id'>) => string
  updateShape: (id: string, patch: Partial<Shape>) => void
  addShape: (shape: Omit<Shape, 'id'>) => string
  /** Closed room: floor shape plus one wall per edge, in a single undo step. */
  addRoomLoop: (room: {
    levelId: string
    points: Vec2[]
    name: string
    wallThickness: number
    wallHeight: number
  }) => string
  updateStructuralMember: (id: string, patch: Partial<StructuralMember>) => void
  addStructuralMember: (member: Omit<StructuralMember, 'id'>) => string
  addStair: (stair: Omit<Stair, 'id'>) => string
  addOpening: (opening: Omit<Opening, 'id'>) => string
  updateOpening: (id: string, patch: Partial<Opening>) => void
  addAsset: (asset: Omit<PlacedAsset, 'id'>) => string
  updateAsset: (id: string, patch: Partial<PlacedAsset>) => void
  updateStair: (id: string, patch: Partial<Stair>) => void
  removeSelected: () => void
  removeElement: (ref: SceneElementRef) => void
}

function pushHistory(state: SceneStore, prevJson: string): Pick<SceneStore, 'past' | 'future'> {
  const past = [...state.past, prevJson].slice(-HISTORY_LIMIT)
  return { past, future: [] }
}

export const useSceneStore = create<SceneStore>((set, get) => {
  const initial = createEmptyScene()
  const activeLevelId = initial.levels[0]?.id ?? ''

  return {
    document: initial,
    past: [],
    future: [],
    historyNonce: 0,
    selection: [],
    activeLevelId,
    gridSize: 0.5,
    snapEnabled: true,

    canUndo: () => get().past.length > 0,
    canRedo: () => get().future.length > 0,

    undo: () =>
      set((state) => {
        if (state.past.length === 0) return state
        const prevJson = state.past[state.past.length - 1]
        const future = [JSON.stringify(state.document), ...state.future]
        const past = state.past.slice(0, -1)
        const document = JSON.parse(prevJson) as SceneDocument
        return {
          ...state,
          document,
          past,
          future,
          selection: [],
          historyNonce: state.historyNonce + 1,
        }
      }),

    redo: () =>
      set((state) => {
        if (state.future.length === 0) return state
        const [nextJson, ...future] = state.future
        const past = [...state.past, JSON.stringify(state.document)]
        const document = JSON.parse(nextJson) as SceneDocument
        return {
          ...state,
          document,
          past,
          future,
          selection: [],
          historyNonce: state.historyNonce + 1,
        }
      }),

    setUnits: (units) =>
      get().commit((doc) => {
        doc.units = units
      }),

    setProjectName: (name) =>
      get().commit((doc) => {
        doc.metadata.name = name
      }),

    setActiveLevel: (levelId) => set({ activeLevelId: levelId }),

    updateLevel: (id, patch) =>
      get().commit((doc) => {
        const level = doc.levels.find((l) => l.id === id)
        if (level) Object.assign(level, patch)
      }),

    addLevel: () => {
      const id = uuidv4()
      get().commit((doc) => {
        const sorted = [...doc.levels].sort((a, b) => a.elevation - b.elevation)
        const top = sorted[sorted.length - 1]
        doc.levels.push({
          id,
          name: defaultFloorName(doc.levels.length),
          elevation: top ? top.elevation + top.height : 0,
          height: top?.height ?? 3.2,
          visible: true,
        })
      })
      set({ activeLevelId: id })
      return id
    },

    toggleLevelVisibility: (levelId) =>
      get().commit((doc) => {
        const level = doc.levels.find((l) => l.id === levelId)
        if (level) level.visible = !level.visible
      }),

    setGridSize: (size) => set({ gridSize: size }),
    setSnapEnabled: (enabled) => set({ snapEnabled: enabled }),

    select: (refs, replace = true) =>
      set((state) => ({
        selection: replace ? refs : [...state.selection, ...refs],
      })),

    clearSelection: () => set({ selection: [] }),

    toggleSelect: (ref) =>
      set((state) => {
        const exists = state.selection.some((s) => s.id === ref.id && s.kind === ref.kind)
        if (exists) {
          return {
            selection: state.selection.filter(
              (s) => !(s.id === ref.id && s.kind === ref.kind),
            ),
          }
        }
        return { selection: [...state.selection, ref] }
      }),

    loadDocument: (doc) =>
      set({
        document: cloneDoc(doc),
        past: [],
        future: [],
        historyNonce: 0,
        selection: [],
        activeLevelId: doc.levels[0]?.id ?? '',
      }),

    commit: (recipe) =>
      set((state) => {
        const prevJson = JSON.stringify(state.document)
        const next = produce(state.document, (draft) => {
          recipe(draft)
          touchMetadata(draft)
        })
        const history = pushHistory(state, prevJson)
        return { ...state, document: next, ...history }
      }),

    updateWall: (id, patch) =>
      get().commit((doc) => {
        const wall = doc.walls.find((w) => w.id === id)
        if (wall) Object.assign(wall, patch)
      }),

    paintFaces: (targets, color) => {
      const walls = get().document.walls
      const pending = targets.filter((target) => {
        const wall = walls.find((item) => item.id === target.wallId)
        return wall != null && wall[target.face]?.color !== color
      })
      if (pending.length === 0) return
      get().commit((doc) => {
        for (const target of pending) {
          const wall = doc.walls.find((item) => item.id === target.wallId)
          if (wall) wall[target.face] = { color }
        }
      })
    },

    clearFaces: (targets) => {
      const walls = get().document.walls
      const pending = targets.filter((target) => {
        const wall = walls.find((item) => item.id === target.wallId)
        return wall?.[target.face] != null
      })
      if (pending.length === 0) return
      get().commit((doc) => {
        for (const target of pending) {
          const wall = doc.walls.find((item) => item.id === target.wallId)
          if (wall) delete wall[target.face]
        }
      })
    },

    swapWallFaces: (wallId) => {
      const wall = get().document.walls.find((item) => item.id === wallId)
      if (!wall || (!wall.interior && !wall.exterior)) return
      get().commit((doc) => {
        const next = doc.walls.find((item) => item.id === wallId)
        if (!next) return
        const interior = next.exterior
        const exterior = next.interior
        if (interior) next.interior = interior
        else delete next.interior
        if (exterior) next.exterior = exterior
        else delete next.exterior
      })
    },

    addWall: (wall) => {
      const id = uuidv4()
      get().commit((doc) => {
        doc.walls.push({ ...wall, id })
      })
      return id
    },

    updateShape: (id, patch) =>
      get().commit((doc) => {
        const shape = doc.shapes.find((s) => s.id === id)
        if (shape) Object.assign(shape, patch)
      }),

    addShape: (shape) => {
      const id = uuidv4()
      get().commit((doc) => {
        doc.shapes.push({ ...shape, id })
      })
      return id
    },

    addRoomLoop: (room) => {
      const shapeId = uuidv4()
      get().commit((doc) => {
        doc.shapes.push({
          id: shapeId,
          levelId: room.levelId,
          points: room.points.map((point) => ({ ...point })),
          name: room.name,
          kind: 'room',
          extrudeHeight: 0.08,
        })
        let wallIndex = 0
        for (let i = 0; i < room.points.length; i++) {
          const start = room.points[i]
          const end = room.points[(i + 1) % room.points.length]
          if (Math.hypot(end.x - start.x, end.y - start.y) < 0.05) continue
          wallIndex += 1
          doc.walls.push({
            id: uuidv4(),
            levelId: room.levelId,
            start: { ...start },
            end: { ...end },
            thickness: room.wallThickness,
            height: room.wallHeight,
            name: `Wall ${wallIndex}`,
            roomId: shapeId,
          })
        }
      })
      set({ selection: [{ id: shapeId, kind: 'shape' }] })
      return shapeId
    },

    updateStructuralMember: (id, patch) =>
      get().commit((doc) => {
        const member = doc.structuralMembers.find((m) => m.id === id)
        if (member) Object.assign(member, patch)
      }),

    addStructuralMember: (member) => {
      const id = uuidv4()
      get().commit((doc) => {
        doc.structuralMembers.push({ ...member, id })
      })
      return id
    },

    addStair: (stair) => {
      const id = uuidv4()
      get().commit((doc) => {
        doc.stairs.push({ ...stair, id })
      })
      return id
    },

    addOpening: (opening) => {
      const id = uuidv4()
      get().commit((doc) => {
        doc.openings.push({ ...opening, id })
      })
      return id
    },

    updateOpening: (id, patch) =>
      get().commit((doc) => {
        const opening = doc.openings.find((o) => o.id === id)
        if (opening) Object.assign(opening, patch)
      }),

    addAsset: (asset) => {
      const id = uuidv4()
      get().commit((doc) => {
        doc.assets.push({ ...asset, id })
      })
      return id
    },

    updateAsset: (id, patch) =>
      get().commit((doc) => {
        const asset = doc.assets.find((a) => a.id === id)
        if (asset) Object.assign(asset, patch)
      }),

    updateStair: (id, patch) =>
      get().commit((doc) => {
        const stair = doc.stairs.find((st) => st.id === id)
        if (stair) Object.assign(stair, patch)
      }),

    removeElement: (ref) => {
      get().commit((doc) => {
        if (ref.kind === 'wall') {
          doc.walls = doc.walls.filter((w) => w.id !== ref.id)
          doc.openings = doc.openings.filter((o) => o.wallId !== ref.id)
        } else if (ref.kind === 'shape') {
          const loopWallIds = new Set(
            doc.walls.filter((w) => w.roomId === ref.id).map((w) => w.id),
          )
          doc.shapes = doc.shapes.filter((s) => s.id !== ref.id)
          doc.walls = doc.walls.filter((w) => w.roomId !== ref.id)
          doc.openings = doc.openings.filter((o) => !loopWallIds.has(o.wallId))
        } else if (ref.kind === 'structuralMember') {
          doc.structuralMembers = doc.structuralMembers.filter((m) => m.id !== ref.id)
        } else if (ref.kind === 'opening') {
          doc.openings = doc.openings.filter((o) => o.id !== ref.id)
        } else if (ref.kind === 'stair') {
          doc.stairs = doc.stairs.filter((st) => st.id !== ref.id)
        } else if (ref.kind === 'roof') {
          doc.roofs = doc.roofs.filter((r) => r.id !== ref.id)
        } else if (ref.kind === 'asset') {
          doc.assets = doc.assets.filter((a) => a.id !== ref.id)
        }
      })
      set((state) => ({
        selection: state.selection.filter((s) => !(s.id === ref.id && s.kind === ref.kind)),
      }))
    },

    removeSelected: () =>
      get().commit((doc) => {
        const sel = get().selection
        const idsFor = (kind: ElementKind) =>
          new Set(sel.filter((s) => s.kind === kind).map((s) => s.id))
        const wallIds = idsFor('wall')
        const shapeIds = idsFor('shape')
        for (const wall of doc.walls) {
          if (wall.roomId && shapeIds.has(wall.roomId)) wallIds.add(wall.id)
        }
        const memberIds = idsFor('structuralMember')
        const openingIds = idsFor('opening')
        const stairIds = idsFor('stair')
        const roofIds = idsFor('roof')
        const assetIds = idsFor('asset')

        doc.walls = doc.walls.filter((w) => !wallIds.has(w.id))
        doc.openings = doc.openings.filter((o) => !wallIds.has(o.wallId))
        doc.shapes = doc.shapes.filter((s) => !shapeIds.has(s.id))
        doc.structuralMembers = doc.structuralMembers.filter((m) => !memberIds.has(m.id))
        doc.openings = doc.openings.filter((o) => !openingIds.has(o.id))
        doc.stairs = doc.stairs.filter((st) => !stairIds.has(st.id))
        doc.roofs = doc.roofs.filter((r) => !roofIds.has(r.id))
        doc.assets = doc.assets.filter((a) => !assetIds.has(a.id))
      }),
  }
})

export function getLevel(doc: SceneDocument, levelId: string): Level | undefined {
  return doc.levels.find((l) => l.id === levelId)
}

export function isSelected(
  selection: SceneElementRef[],
  id: string,
  kind: ElementKind,
): boolean {
  return selection.some((s) => s.id === id && s.kind === kind)
}