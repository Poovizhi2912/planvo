import type { UnitSystem } from '../../model/types'
import { formatLength } from '../../model/units'
import { useSceneStore } from '../../store/sceneStore'
import { useUiStore } from '../../store/uiStore'
import { InlineEditableText } from '../ui/InlineEditableText'
import { RoomShapesPanel } from './RoomShapesPanel'
import { SceneElementsTree, useLevelElementCount } from './SceneElementsTree'
import { ToolPalette } from './ToolPalette'

function formatElevation(valueM: number, units: UnitSystem) {
  const body = formatLength(valueM, units, 2)
  return valueM >= 0 ? `+${body}` : body
}

function SceneLayersIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M12 4 3 9l9 5 9-5-9-5Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="m3 14 9 5 9-5M3 9v10l9 5 9-5V9"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function LevelVisibilityIcon({ visible }: { visible: boolean }) {
  if (visible) {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
        <path
          d="M2.036 12.322a1 1 0 0 1 0-.644C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .638C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178Z"
          stroke="currentColor"
          strokeWidth="2"
        />
        <path d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" stroke="currentColor" strokeWidth="2" />
      </svg>
    )
  }
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M3.98 8.223A10.477 10.477 0 0 0 1.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.451 10.451 0 0 1 12 4.5c4.756 0 8.773 3.162 10.065 7.498a10.522 10.522 0 0 1-4.293 5.774M6.228 6.228 3 3m3.228 3.228 3.65 3.65m7.894 7.894L21 21"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function LeftSidebar() {
  const document = useSceneStore((s) => s.document)
  const levels = document.levels
  const activeLevelId = useSceneStore((s) => s.activeLevelId)
  const units = document.units
  const snapEnabled = useSceneStore((s) => s.snapEnabled)
  const setSnapEnabled = useSceneStore((s) => s.setSnapEnabled)
  const setActiveLevel = useSceneStore((s) => s.setActiveLevel)
  const updateLevel = useSceneStore((s) => s.updateLevel)
  const addLevel = useSceneStore((s) => s.addLevel)
  const toggleLevelVisibility = useSceneStore((s) => s.toggleLevelVisibility)

  const showSnapGrid = useUiStore((s) => s.showSnapGrid)
  const setShowSnapGrid = useUiStore((s) => s.setShowSnapGrid)
  const showAxisGuides = useUiStore((s) => s.showAxisGuides)
  const setShowAxisGuides = useUiStore((s) => s.setShowAxisGuides)
  const showRoofOverhang = useUiStore((s) => s.showRoofOverhang)
  const setShowRoofOverhang = useUiStore((s) => s.setShowRoofOverhang)

  const levelElementCount = useLevelElementCount(activeLevelId)

  return (
    <div className="atelier-left-cluster" aria-label="Scene and tools">
      <aside className="scene-panel">
        {/* <header className="scene-panel-header">
          <div className="scene-tab active">
            <SceneLayersIcon />
            <span>Scene</span>
          </div>
        </header> */}

        <section className="scene-section">
          <div className="section-head">
            <h2>Levels</h2>
            <span className="section-meta">
              {levels.length} {levels.length === 1 ? 'Floor' : 'Floors'}
            </span>
          </div>
          <div className="level-list-scroll">
            <ul className="level-list scene-level-list">
              {levels.map((level) => {
                const active = activeLevelId === level.id
                return (
                  <li key={level.id} className={active ? 'active' : undefined}>
                    <div className="level-row scene-level-row">
                      <button
                        type="button"
                        className="level-row-select"
                        onClick={() => setActiveLevel(level.id)}
                      >
                        <span className="level-row-name">
                          <InlineEditableText
                            value={level.name}
                            onCommit={(name) => updateLevel(level.id, { name })}
                            title="Double-click to rename floor"
                          />
                        </span>
                        <span className="level-elev">{formatElevation(level.elevation, units)}</span>
                      </button>
                      <button
                        type="button"
                        className={`level-vis-toggle ${level.visible ? 'is-visible' : ''}`}
                        onClick={() => toggleLevelVisibility(level.id)}
                        title={level.visible ? 'Hide floor in views' : 'Show floor in views'}
                        aria-label={level.visible ? 'Hide floor in views' : 'Show floor in views'}
                        aria-pressed={level.visible}
                      >
                        <LevelVisibilityIcon visible={level.visible} />
                      </button>
                    </div>
                  </li>
                )
              })}
            </ul>
          </div>
          <button type="button" className="btn-rust btn-add-level" onClick={() => addLevel()}>
            + Add level
          </button>
        </section>

        <section className="scene-section scene-section-elements">
          <div className="section-head">
            <h2>Elements</h2>
            {levelElementCount > 0 ? (
              <span className="section-meta">{levelElementCount}</span>
            ) : null}
          </div>
          <SceneElementsTree levelId={activeLevelId} />
        </section>

        <details className="scene-display-details">
          <summary>Plan display</summary>
          <div className="scene-display-toggles">
            <label className="atelier-toggle">
              <span>Snap grid</span>
              <input
                type="checkbox"
                checked={showSnapGrid && snapEnabled}
                onChange={(e) => {
                  const v = e.target.checked
                  setShowSnapGrid(v)
                  setSnapEnabled(v)
                }}
              />
            </label>
            <label className="atelier-toggle">
              <span>Axis guides</span>
              <input
                type="checkbox"
                checked={showAxisGuides}
                onChange={(e) => setShowAxisGuides(e.target.checked)}
              />
            </label>
            <label className="atelier-toggle">
              <span>Roof overhang</span>
              <input
                type="checkbox"
                checked={showRoofOverhang}
                onChange={(e) => setShowRoofOverhang(e.target.checked)}
              />
            </label>
          </div>
        </details>
      </aside>

      <ToolPalette />
      <RoomShapesPanel />
    </div>
  )
}