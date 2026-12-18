import { useRef, useState } from 'react'
import { InlineEditableText } from '../ui/InlineEditableText'
import { downloadJson } from '../../export/jsonExport'
import { importFiles } from '../../import/importFiles'
import { useSceneStore } from '../../store/sceneStore'
import { ThemeToggle } from '../ui/ThemeToggle'
import { useUiStore } from '../../store/uiStore'

export function Toolbar() {
  const fileRef = useRef<HTMLInputElement>(null)
  const [importError, setImportError] = useState<string | null>(null)
  const [importing, setImporting] = useState(false)

  const document = useSceneStore((s) => s.document)
  const setUnits = useSceneStore((s) => s.setUnits)
  const setProjectName = useSceneStore((s) => s.setProjectName)

  const viewMode = useUiStore((s) => s.viewMode)
  const setViewMode = useUiStore((s) => s.setViewMode)
  const projection = useUiStore((s) => s.projection)
  const setProjection = useUiStore((s) => s.setProjection)

  const onImport = async (files: File[]) => {
    setImporting(true)
    setImportError(null)
    try {
      const result = await importFiles(files)
      if (result.kind === 'models' && useUiStore.getState().viewMode === '2d') {
        setViewMode('3d')
      }
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Could not import that file.')
    } finally {
      setImporting(false)
    }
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
            onChange={(e) =>
              setProjection(e.target.checked ? 'orthographic' : 'perspective')
            }
          />
          Ortho
        </label>
      </div>

      <div className="topbar-right" aria-label="Project actions">
        <ThemeToggle />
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
        <button
          type="button"
          className="btn-ghost"
          disabled={importing}
          title="Import a JSON scene, or a GLB / GLTF model"
          onClick={() => fileRef.current?.click()}
        >
          {importing ? 'Importing…' : 'Import'}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".json,.glb,.gltf,application/json,model/gltf-binary,model/gltf+json"
          multiple
          hidden
          onChange={(e) => {
            const files = e.target.files ? Array.from(e.target.files) : []
            e.target.value = ''
            if (files.length) void onImport(files)
          }}
        />
        {importError && (
          <span className="import-error" role="alert">
            {importError}
          </span>
        )}
      </div>
    </header>
  )
}