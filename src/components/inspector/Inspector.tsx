import { useMemo } from 'react'
import { computeSceneSummary } from '../../model/summaries'
import { formatArea, formatLength, unitLabel } from '../../model/units'
import type { ElementKind } from '../../model/types'
import { useSceneStore } from '../../store/sceneStore'

const KIND_LABELS: Record<ElementKind, string> = {
  wall: 'Wall',
  shape: 'Space',
  structuralMember: 'Structural',
  opening: 'Opening',
  stair: 'Stair',
  roof: 'Roof',
  asset: 'Asset',
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="inspector-field">
      <span>{label}</span>
      {children}
    </label>
  )
}

export function Inspector() {
  const document = useSceneStore((s) => s.document)
  const selection = useSceneStore((s) => s.selection)
  const units = document.units
  const updateWall = useSceneStore((s) => s.updateWall)
  const updateShape = useSceneStore((s) => s.updateShape)
  const updateStructuralMember = useSceneStore((s) => s.updateStructuralMember)

  const summary = useMemo(() => computeSceneSummary(document), [document])
  const selected = selection[0]

  const wall =
    selected?.kind === 'wall'
      ? (document.walls.find((w) => w.id === selected.id) ?? null)
      : null
  const shape =
    selected?.kind === 'shape'
      ? (document.shapes.find((s) => s.id === selected.id) ?? null)
      : null
  const member =
    selected?.kind === 'structuralMember'
      ? (document.structuralMembers.find((m) => m.id === selected.id) ?? null)
      : null
  const opening =
    selected?.kind === 'opening'
      ? (document.openings.find((o) => o.id === selected.id) ?? null)
      : null
  const stair =
    selected?.kind === 'stair'
      ? (document.stairs.find((st) => st.id === selected.id) ?? null)
      : null
  const asset =
    selected?.kind === 'asset'
      ? (document.assets.find((a) => a.id === selected.id) ?? null)
      : null

  const title = member
    ? `${member.name ?? (member.kind === 'column' ? 'Column' : 'Beam')} ${member.id.slice(0, 4).toUpperCase()}`
    : wall?.name
      ? wall.name
      : shape?.name
        ? shape.name
        : selected
          ? KIND_LABELS[selected.kind]
          : 'No selection'

  return (
    <aside className="atelier-float atelier-right" aria-label="Inspector">
      <div className="atelier-card inspector-card">
        <h2>Properties Inspector</h2>
        {!selected ? (
          <p className="inspector-empty">Select an element on the plan or in 3D.</p>
        ) : (
          <>
            <p className="inspector-selection">{title}</p>

            {member && (
              <div className="field-grid">
                <Field label="Width">
                  <input
                    type="number"
                    step={0.01}
                    value={member.width}
                    onChange={(e) =>
                      updateStructuralMember(member.id, { width: Number(e.target.value) })
                    }
                  />
                  <span className="unit-suffix">{unitLabel(units)}</span>
                </Field>
                <Field label="Depth">
                  <input
                    type="number"
                    step={0.01}
                    value={member.depth}
                    onChange={(e) =>
                      updateStructuralMember(member.id, { depth: Number(e.target.value) })
                    }
                  />
                  <span className="unit-suffix">{unitLabel(units)}</span>
                </Field>
                <Field label="Origin X">
                  <input type="number" step={0.01} value={member.start.x} readOnly />
                  <span className="unit-suffix">{unitLabel(units)}</span>
                </Field>
                <Field label="Origin Y">
                  <input type="number" step={0.01} value={member.start.y} readOnly />
                  <span className="unit-suffix">{unitLabel(units)}</span>
                </Field>
              </div>
            )}

            {wall && (
              <div className="field-grid">
                <Field label="Thickness">
                  <input
                    type="number"
                    step={0.01}
                    value={wall.thickness}
                    onChange={(e) =>
                      updateWall(wall.id, { thickness: Number(e.target.value) })
                    }
                  />
                </Field>
                <Field label="Height">
                  <input
                    type="number"
                    step={0.1}
                    value={wall.height}
                    onChange={(e) => updateWall(wall.id, { height: Number(e.target.value) })}
                  />
                </Field>
              </div>
            )}

            {shape && (
              <div className="field-grid">
                <Field label={shape.kind === 'room' ? 'Room name' : 'Name'}>
                  <input
                    type="text"
                    value={shape.name}
                    onChange={(e) => updateShape(shape.id, { name: e.target.value })}
                  />
                </Field>
                <p className="inspector-meta">{shape.kind} · {shape.points.length} vertices</p>
              </div>
            )}
            {opening && (
              <p className="inspector-meta">
                {opening.kind} · {formatLength(opening.width, units)}
              </p>
            )}
            {stair && (
              <p className="inspector-meta">
                {stair.steps}R · rise {formatLength(stair.rise, units)}
              </p>
            )}
            {asset && <p className="inspector-meta">{asset.label}</p>}

            <label className="inspector-field full">
              <span>Material &amp; spec</span>
              <input
                type="text"
                readOnly
                value={
                  member?.kind === 'column'
                    ? 'Douglas Fir Glulam GL28h'
                    : wall
                      ? 'Masonry / stud assembly'
                      : '—'
                }
              />
            </label>
          </>
        )}
      </div>

      <div className="atelier-card">
        <h2>Area Summary</h2>
        <div className="summary-metrics">
          <div>
            <span>Net usable</span>
            <strong>{formatArea(summary.totalFloorArea, units)}</strong>
          </div>
          <div>
            <span>Elements</span>
            <strong>{summary.elementTotal} total</strong>
          </div>
        </div>
        <ul className="summary-breakdown">
          <li>
            <span>Walls</span>
            <strong>{summary.wallCount}</strong>
          </li>
          <li>
            <span>Columns</span>
            <strong>{summary.columnCount}</strong>
          </li>
          <li>
            <span>Openings</span>
            <strong>{summary.openingCount}</strong>
          </li>
          <li>
            <span>Stairs</span>
            <strong>{summary.stairCount}</strong>
          </li>
        </ul>
      </div>
    </aside>
  )
}