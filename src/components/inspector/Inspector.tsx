import { useMemo } from 'react'
import { computeSceneSummary } from '../../model/summaries'
import { distance, segmentEndAtLength } from '../../geometry/math'
import { formatArea, formatLength, displayToMeters, metersToDisplay, unitLabel } from '../../model/units'
import { DEFAULT_WALL_COLOR } from '../../geometry/wallPaint'
import type { ElementKind, Wall, WallFace } from '../../model/types'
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

function FaceSwatch({
  label,
  color,
  onChange,
  onClear,
}: {
  label: string
  color?: string
  onChange: (color: string) => void
  onClear: () => void
}) {
  return (
    <label className="inspector-field face-color-field">
      <span>{label}</span>
      <span className="face-color-row">
        <input
          type="color"
          aria-label={label}
          value={color ?? DEFAULT_WALL_COLOR}
          onChange={(e) => onChange(e.target.value)}
        />
        <button type="button" className="btn-ghost face-clear" onClick={onClear} disabled={!color}>
          Default
        </button>
      </span>
    </label>
  )
}

function WallFaceFields({
  wall,
  onPaint,
  onClear,
  onSwap,
}: {
  wall: Wall
  onPaint: (face: WallFace, color: string) => void
  onClear: (face: WallFace) => void
  onSwap: () => void
}) {
  return (
    <>
      <FaceSwatch
        label="Interior"
        color={wall.interior?.color}
        onChange={(color) => onPaint('interior', color)}
        onClear={() => onClear('interior')}
      />
      <FaceSwatch
        label="Exterior"
        color={wall.exterior?.color}
        onChange={(color) => onPaint('exterior', color)}
        onClear={() => onClear('exterior')}
      />
      <button type="button" className="btn-ghost face-swap" onClick={onSwap}>
        Swap faces
      </button>
    </>
  )
}

function RoomInteriorField({ roomId }: { roomId: string }) {
  const walls = useSceneStore((s) => s.document.walls)
  const paintFaces = useSceneStore((s) => s.paintFaces)
  const clearFaces = useSceneStore((s) => s.clearFaces)
  const roomWalls = walls.filter((wall) => wall.roomId === roomId)
  if (roomWalls.length === 0) return null
  const colors = new Set(roomWalls.map((wall) => wall.interior?.color ?? ''))
  const mixed = colors.size > 1
  const shared = colors.size === 1 ? [...colors][0] : ''
  return (
    <>
      <FaceSwatch
        label={mixed ? 'Interior walls (mixed)' : 'Interior walls'}
        color={shared || undefined}
        onChange={(color) =>
          paintFaces(
            roomWalls.map((wall) => ({ wallId: wall.id, face: 'interior' })),
            color,
          )
        }
        onClear={() =>
          clearFaces(roomWalls.map((wall) => ({ wallId: wall.id, face: 'interior' })))
        }
      />
    </>
  )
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
  const updateOpening = useSceneStore((s) => s.updateOpening)
  const paintFaces = useSceneStore((s) => s.paintFaces)
  const clearFaces = useSceneStore((s) => s.clearFaces)
  const swapWallFaces = useSceneStore((s) => s.swapWallFaces)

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
                {member.kind !== 'column' && distance(member.start, member.end) > 1e-6 && (
                  <Field label="Length">
                    <input
                      type="number"
                      step={0.01}
                      min={0.05}
                      value={metersToDisplay(distance(member.start, member.end), units).toFixed(2)}
                      onChange={(e) => {
                        const lenM = displayToMeters(Number(e.target.value), units)
                        if (!Number.isFinite(lenM) || lenM < 0.05) return
                        updateStructuralMember(member.id, {
                          end: segmentEndAtLength(member.start, member.end, lenM),
                        })
                      }}
                    />
                    <span className="unit-suffix">{unitLabel(units)}</span>
                  </Field>
                )}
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
                <Field label="Length">
                  <input
                    type="number"
                    step={0.01}
                    min={0.05}
                    value={metersToDisplay(distance(wall.start, wall.end), units).toFixed(2)}
                    onChange={(e) => {
                      const lenM = displayToMeters(Number(e.target.value), units)
                      if (!Number.isFinite(lenM) || lenM < 0.05) return
                      updateWall(wall.id, {
                        end: segmentEndAtLength(wall.start, wall.end, lenM),
                      })
                    }}
                  />
                  <span className="unit-suffix">{unitLabel(units)}</span>
                </Field>
                <Field label="Thickness">
                  <input
                    type="number"
                    step={0.01}
                    value={wall.thickness}
                    onChange={(e) =>
                      updateWall(wall.id, { thickness: Number(e.target.value) })
                    }
                  />
                  <span className="unit-suffix">{unitLabel(units)}</span>
                </Field>
                <Field label="Height">
                  <input
                    type="number"
                    step={0.1}
                    value={wall.height}
                    onChange={(e) => updateWall(wall.id, { height: Number(e.target.value) })}
                  />
                  <span className="unit-suffix">{unitLabel(units)}</span>
                </Field>
                <WallFaceFields
                  wall={wall}
                  onPaint={(face, color) => paintFaces([{ wallId: wall.id, face }], color)}
                  onClear={(face) => clearFaces([{ wallId: wall.id, face }])}
                  onSwap={() => swapWallFaces(wall.id)}
                />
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
                {shape.kind === 'room' && <RoomInteriorField roomId={shape.id} />}
                <p className="inspector-meta">{shape.kind} · {shape.points.length} vertices</p>
              </div>
            )}
            {opening && (
              <div className="field-grid">
                <Field label="Width">
                  <input
                    type="number"
                    step={0.01}
                    min={0.05}
                    value={metersToDisplay(opening.width, units).toFixed(2)}
                    onChange={(e) => {
                      const w = displayToMeters(Number(e.target.value), units)
                      if (!Number.isFinite(w) || w < 0.05) return
                      updateOpening(opening.id, { width: w })
                    }}
                  />
                  <span className="unit-suffix">{unitLabel(units)}</span>
                </Field>
                {opening.kind === 'door' && (
                  <>
                    <Field label="Swing">
                      <select
                        value={opening.swing ?? 'inside'}
                        onChange={(e) =>
                          updateOpening(opening.id, {
                            swing: e.target.value === 'outside' ? 'outside' : 'inside',
                          })
                        }
                      >
                        <option value="inside">Inside</option>
                        <option value="outside">Outside</option>
                      </select>
                    </Field>
                    <Field label="Rotation">
                      <select
                        value={String(opening.rotation ?? 0)}
                        onChange={(e) =>
                          updateOpening(opening.id, {
                            rotation: Number(e.target.value) === 180 ? 180 : 0,
                          })
                        }
                      >
                        <option value="0">0°</option>
                        <option value="180">180°</option>
                      </select>
                    </Field>
                  </>
                )}
                <p className="inspector-meta">{opening.kind}</p>
              </div>
            )}
            {stair && (
              <p className="inspector-meta">
                {stair.steps}R · run {formatLength(stair.run, units)} · rise {formatLength(stair.rise, units)}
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