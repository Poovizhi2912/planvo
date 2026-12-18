import { PAINT_PRESETS, PAINT_SCOPES } from '../../geometry/wallPaint'
import { useUiStore } from '../../store/uiStore'

export function PaintControls() {
  const planTool = useUiStore((s) => s.planTool)
  const paintScope = useUiStore((s) => s.paintScope)
  const paintColor = useUiStore((s) => s.paintColor)
  const setPaintScope = useUiStore((s) => s.setPaintScope)
  const setPaintColor = useUiStore((s) => s.setPaintColor)

  if (planTool !== 'paint') return null

  const hint = PAINT_SCOPES.find((scope) => scope.id === paintScope)?.hint

  return (
    <div className="paint-panel" role="region" aria-label="Paint">
      <h2>Paint</h2>
      <div className="paint-swatches" role="listbox" aria-label="Colors">
        {PAINT_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            className={`paint-swatch ${paintColor.toLowerCase() === preset.color.toLowerCase() ? 'active' : ''}`}
            style={{ background: preset.color }}
            title={preset.label}
            aria-label={preset.label}
            aria-selected={paintColor.toLowerCase() === preset.color.toLowerCase()}
            onClick={() => setPaintColor(preset.color)}
          />
        ))}
        <label className="paint-custom" title="Custom color">
          <input
            type="color"
            value={paintColor}
            aria-label="Custom color"
            onChange={(e) => setPaintColor(e.target.value)}
          />
        </label>
      </div>
      <div className="paint-scopes" role="radiogroup" aria-label="Paint scope">
        {PAINT_SCOPES.map((scope) => (
          <button
            key={scope.id}
            type="button"
            role="radio"
            aria-checked={paintScope === scope.id}
            className={`paint-scope ${paintScope === scope.id ? 'active' : ''}`}
            onClick={() => setPaintScope(scope.id)}
          >
            {scope.label}
          </button>
        ))}
      </div>
      {hint && <p className="paint-hint">{hint}</p>}
    </div>
  )
}
