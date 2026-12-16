import { create } from 'zustand'
import { produce } from 'immer'
import { v4 as uuidv4 } from 'uuid'
import { createSampleScene } from '../model/sampleScene'
import type {
  ElementKind,
  Level,
  Opening,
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
  addWall: (wall: Omit<Wall, 'id'>) => string
  updateShape: (id: string, patch: Partial<Shape>) => void
  addShape: (shape: Omit<Shape, 'id'>) => string
  updateStructuralMember: (id: string, patch: Partial<StructuralMember>) => void
  addStructuralMember: (member: Omit<StructuralMember, 'id'>) => string
  addStair: (stair: Omit<Stair, 'id'>) => string
  addOpening: (opening: Omit<Opening, 'id'>) => string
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
  const initial = createSampleScene()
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
        const n = doc.levels.length + 1
        doc.levels.push({
          id,
          name: `Level ${n}`,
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
          doc.shapes = doc.shapes.filter((s) => s.id !== ref.id)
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