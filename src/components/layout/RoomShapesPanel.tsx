import { metersToDisplay, unitLabel } from '../../model/units'
import type { UnitSystem } from '../../model/types'
import { ROOM_SHAPE_PRESETS, roomShapePreset, type RoomShapeId } from '../../geometry/roomShapes'
import { useSceneStore } from '../../store/sceneStore'
import { useUiStore } from '../../store/uiStore'

function formatSpan(width: number, depth: number, units: UnitSystem) {
  const w = metersToDisplay(width, units).toFixed(1)
  const d = metersToDisplay(depth, units).toFixed(1)
  return `${w} × ${d} ${unitLabel(units)}`
}

const iconStroke = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.6,
  strokeLinejoin: 'round' as const,
  strokeLinecap: 'round' as const,
}

function ShapeGlyph({ id }: { id: RoomShapeId }) {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" aria-hidden>
      {id === 'square' && <rect x="5" y="5" width="14" height="14" {...iconStroke} />}
      {id === 'rectangle' && <rect x="3" y="7.5" width="18" height="9" {...iconStroke} />}
      {id === 'circle' && <circle cx="12" cy="12" r="7" {...iconStroke} />}
      {id === 'rhombus' && <path d="M12 3.5 20.5 12 12 20.5 3.5 12Z" {...iconStroke} />}
      {id === 'lshape' && <path d="M5.5 5.5H12V12H18.5V18.5H5.5V5.5Z" {...iconStroke} />}
      {id === 'triangle' && <path d="M12 4.5 20.5 19.5H3.5L12 4.5Z" {...iconStroke} />}
    </svg>
  )
}

export function RoomShapesPanel() {
  const planTool = useUiStore((s) => s.planTool)
  const open = useUiStore((s) => s.roomShapesOpen)
  const presetId = useUiStore((s) => s.roomShapePreset)
  const setPreset = useUiStore((s) => s.setRoomShapePreset)
  const close = useUiStore((s) => s.closeRoomShapes)
  const units = useSceneStore((s) => s.document.units)

  if (planTool !== 'room' || !open) return null

  const active = presetId ? roomShapePreset(presetId) : null

  return (
    <div className="room-shapes-panel" role="dialog" aria-label="Room shapes">
      <div className="room-shapes-head">
        <div>
          <h2>Room Shapes</h2>
          <p className="room-shapes-sub">Wall loop presets</p>
        </div>
        <button type="button" className="room-shapes-close" onClick={close} aria-label="Close">
          ×
        </button>
      </div>

      <div className="room-shapes-grid">
        {ROOM_SHAPE_PRESETS.map((preset) => {
          const selected = preset.id === presetId
          return (
            <button
              key={preset.id}
              type="button"
              className={`room-shape-tile${selected ? ' is-selected' : ''}`}
              aria-pressed={selected}
              onClick={() => setPreset(preset.id)}
            >
              <ShapeGlyph id={preset.id} />
              <span>{preset.label}</span>
            </button>
          )
        })}
      </div>

      {active && (
        <div className="room-shapes-foot">
          <span>Default wall</span>
          <strong>{formatSpan(active.width, active.depth, units)}</strong>
        </div>
      )}
    </div>
  )
}
