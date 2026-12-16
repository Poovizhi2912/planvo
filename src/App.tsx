import { useEffect } from 'react'
import { Toolbar } from './components/layout/Toolbar'
import { LeftSidebar } from './components/layout/LeftSidebar'
import { RoomShapesPanel } from './components/layout/RoomShapesPanel'
import { Inspector } from './components/inspector/Inspector'
import { PlanView2D } from './components/views/PlanView2D'
import { Scene3DView } from './components/views/Scene3D'
import { useSceneStore } from './store/sceneStore'
import { useUiStore } from './store/uiStore'
import './App.css'

function Viewport() {
  const viewMode = useUiStore((s) => s.viewMode)

  if (viewMode === '2d') {
    return <PlanView2D />
  }
  if (viewMode === '3d') {
    return <Scene3DView />
  }
  return (
    <div className="viewport-split">
      <PlanView2D />
      <Scene3DView />
    </div>
  )
}

function isTypingInTextField(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)) {
    return false
  }
  if (target instanceof HTMLTextAreaElement) return true
  const textTypes = new Set(['', 'text', 'search', 'email', 'url', 'password'])
  return textTypes.has(target.type.toLowerCase())
}

export default function App() {
  const exploreMode = useUiStore((s) => s.exploreMode)
  const setExploreMode = useUiStore((s) => s.setExploreMode)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey
      if (!mod) return
      const key = e.key.toLowerCase()
      const isUndo = key === 'z' && !e.shiftKey
      const isRedo = key === 'y' || (key === 'z' && e.shiftKey)
      if (!isUndo && !isRedo) return
      if (isTypingInTextField(e.target)) return

      const store = useSceneStore.getState()
      if (isUndo) {
        if (!store.canUndo()) return
        e.preventDefault()
        store.undo()
        return
      }
      if (!store.canRedo()) return
      e.preventDefault()
      store.redo()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    if (!exploreMode) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExploreMode(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [exploreMode, setExploreMode])

  return (
    <div className="app-shell">
      <Toolbar />
      <div className="editor-stage">
        <Viewport />
        {exploreMode && (
          <div className="explore-hint" aria-live="polite">
            <p>Click the 3D view to look around · WASD to move · Esc exits explore</p>
            <button type="button" className="btn-ghost" onClick={() => setExploreMode(false)}>
              Done
            </button>
          </div>
        )}
        <LeftSidebar />
        <RoomShapesPanel />
        <Inspector />
      </div>
    </div>
  )
}