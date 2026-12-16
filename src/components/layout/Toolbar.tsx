import { useRef } from 'react'
import { InlineEditableText } from '../ui/InlineEditableText'
import { downloadGlb } from '../../export/glbExport'
import { downloadJson, parseSceneJson } from '../../export/jsonExport'
import { useSceneStore } from '../../store/sceneStore'
import { useUiStore } from '../../store/uiStore'

export function Toolbar() {
  const fileRef = useRef<HTMLInputElement>(null)

  const document = useSceneStore((s) => s.document)
  const canUndo = useSceneStore((s) => s.past.length > 0)
  const canRedo = useSceneStore((s) => s.future.length > 0)
  const undo = useSceneStore((s) => s.undo)
  const redo = useSceneStore((s) => s.redo)
  const setUnits = useSceneStore((s) => s.setUnits)
  const setProjectName = useSceneStore((s) => s.setProjectName)
  const loadDocument = useSceneStore((s) => s.loadDocument)

  const viewMode = useUiStore((s) => s.viewMode)
  const setViewMode = useUiStore((s) => s.setViewMode)
  const projection = useUiStore((s) => s.projection)
  const setProjection = useUiStore((s) => s.setProjection)
  const exploreMode = useUiStore((s) => s.exploreMode)
  const setExploreMode = useUiStore((s) => s.setExploreMode)

  const toggleExplore = () => {
    if (exploreMode) {
      setExploreMode(false)
      return
    }
    setViewMode('3d')
    setExploreMode(true)
  }

  const onImport = async (file: File) => {
    loadDocument(parseSceneJson(await file.text()))
  }

  return (
    <header className="atelier-topbar">
      <div className="topbar-left">
        <div className="app-title">
          <strong>Planvo</strong>
        </div>
        <InlineEditableText
          className="project-name"
          inputClassName="project-name project-name-input"
          value={document.metadata.name}
          onCommit={setProjectName}
          title="Double-click to rename project"
        />
        <div className="history-btns" role="group" aria-label="History">
          <button
            type="button"
            className="btn-ghost"
            disabled={!canUndo}
            onClick={() => undo()}
            title="Undo (Ctrl+Z)"
          >
            Undo
          </button>
          <button
            type="button"
            className="btn-ghost"
            disabled={!canRedo}
            onClick={() => redo()}
            title="Redo (Ctrl+Y)"
          >
            Redo
          </button>
        </div>
      </div>

      <div className="view-mode" role="group" aria-label="View mode">
        {(
          [
            { id: '2d' as const, label: '2D Plan' },
            { id: '3d' as const, label: '3D Model' },
            { id: 'split' as const, label: 'Split' },
          ] as const
        ).map((m) => (
          <button
            key={m.id}
            type="button"
            className={viewMode === m.id ? 'active' : ''}
            onClick={() => setViewMode(m.id)}
          >
            {m.label}
          </button>
        ))}
        <label className="ortho-toggle">
          <input
            type="checkbox"
            checked={projection === 'orthographic'}
            disabled={exploreMode}
            onChange={(e) =>
              setProjection(e.target.checked ? 'orthographic' : 'perspective')
            }
          />
          Ortho
        </label>
        <button
          type="button"
          className={exploreMode ? 'btn-rust active' : 'btn-outline'}
          onClick={toggleExplore}
          title="First-person walkthrough (3D)"
        >
          {exploreMode ? 'Exit explore' : 'Explore'}
        </button>
      </div>

      <div className="topbar-right" aria-label="Export">
        <button
          type="button"
          className={document.units === 'meters' ? 'unit active' : 'unit'}
          onClick={() => setUnits('meters')}
        >
          m
        </button>
        <button
          type="button"
          className={document.units === 'feet' ? 'unit active' : 'unit'}
          onClick={() => setUnits('feet')}
        >
          ft
        </button>
        <button type="button" className="btn-outline" onClick={() => downloadJson(document)}>
          Export JSON
        </button>
        <button type="button" className="btn-rust" onClick={() => void downloadGlb(document)}>
          Export GLB
        </button>
        <button type="button" className="btn-ghost" onClick={() => fileRef.current?.click()}>
          Import
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) void onImport(f)
            e.target.value = ''
          }}
        />
      </div>
    </header>
  )
}