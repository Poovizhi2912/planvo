import type { ReactNode } from 'react'
import { useUiStore } from '../../store/uiStore'
import type { PlanTool } from '../../store/uiStore'

function ToolGlyph({ children }: { children: ReactNode }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      {children}
    </svg>
  )
}

const line = {
  stroke: 'currentColor',
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
}

const TOOLS: { id: PlanTool; label: string; icon: ReactNode }[] = [
  {
    id: 'select',
    label: 'Select',
    icon: (
      <ToolGlyph>
        <path
          fill="currentColor"
          d="M4.04 4.69a.5.5 0 0 1 .65-.65l16 6.5a.5.5 0 0 1-.06.95l-6.13 1.58a2 2 0 0 0-1.43 1.43l-1.58 6.13a.5.5 0 0 1-.95.06L4.04 4.69Z"
        />
      </ToolGlyph>
    ),
  },
  {
    id: 'wall',
    label: 'Wall',
    icon: (
      <ToolGlyph>
        <rect x="3.25" y="4.25" width="17.5" height="15.5" rx="1.5" {...line} strokeWidth="1.7" />
        <path d="M3.25 9.4h17.5M3.25 14.6h17.5" stroke="currentColor" strokeWidth="1.45" />
        <path d="M8.6 4.25v5.15M15.4 9.4v5.2M8.6 14.6v5.15" stroke="currentColor" strokeWidth="1.45" />
      </ToolGlyph>
    ),
  },
  {
    id: 'room',
    label: 'Room',
    icon: (
      <ToolGlyph>
        <path d="M5.25 5.25h13.5v13.5h-13.5V14.25" {...line} strokeWidth="1.75" />
        <path d="M5.25 5.25V9.5" {...line} strokeWidth="1.75" />
        <path d="M5.25 9.5H10" {...line} strokeWidth="1.75" />
        <path d="M10 9.5a4.75 4.75 0 0 1-4.75 4.75" {...line} strokeWidth="1.35" />
      </ToolGlyph>
    ),
  },
  {
    id: 'column',
    label: 'Column',
    icon: (
      <ToolGlyph>
        <path d="M7.25 4.35h9.5" {...line} strokeWidth="1.85" />
        <path d="M8.35 6.2h7.3" {...line} strokeWidth="1.7" />
        <path d="M9.45 6.2v11.6M14.55 6.2v11.6" {...line} strokeWidth="1.7" />
        <path d="M8.35 17.8h7.3" {...line} strokeWidth="1.7" />
        <path d="M7.25 19.65h9.5" {...line} strokeWidth="1.85" />
      </ToolGlyph>
    ),
  },
  {
    id: 'beam',
    label: 'Beam',
    icon: (
      <ToolGlyph>
        <path d="M3.75 8.15h16.5M3.75 15.85h16.5" {...line} strokeWidth="1.85" />
        <path d="M3.75 8.15v7.7M20.25 8.15v7.7" {...line} strokeWidth="1.85" />
        <path d="M3.75 12h16.5" {...line} strokeWidth="1.35" />
      </ToolGlyph>
    ),
  },
  {
    id: 'door',
    label: 'Door',
    icon: (
      <ToolGlyph>
        <path d="M7 19.25V6.25" {...line} strokeWidth="1.85" />
        <path d="M7 6.25h11.25" {...line} strokeWidth="1.85" />
        <path d="M18.25 6.25A11.25 11.25 0 0 1 7 17.5" {...line} strokeWidth="1.4" />
      </ToolGlyph>
    ),
  },
  {
    id: 'window',
    label: 'Window',
    icon: (
      <ToolGlyph>
        <rect x="4.25" y="4.25" width="15.5" height="12.75" rx="1.15" {...line} strokeWidth="1.75" />
        <path d="M12 4.25v12.75M4.25 10.6h15.5" {...line} strokeWidth="1.45" />
        <path d="M3.4 19.35h17.2" {...line} strokeWidth="1.85" />
      </ToolGlyph>
    ),
  },
  {
    id: 'stair',
    label: 'Stair',
    icon: (
      <ToolGlyph>
        <path
          d="M3.6 20V16.05h4.2V12.1h4.2V8.15h4.2V4.2H20.4"
          {...line}
          strokeWidth="1.8"
        />
      </ToolGlyph>
    ),
  },
  {
    id: 'asset',
    label: 'Asset',
    icon: (
      <ToolGlyph>
        <path d="M12 3.4 20.1 8.1 12 12.8 3.9 8.1 12 3.4Z" {...line} strokeWidth="1.65" />
        <path d="M3.9 8.1v7.7L12 20.6l8.1-4.8V8.1" {...line} strokeWidth="1.65" />
        <path d="M12 12.8v7.8" {...line} strokeWidth="1.4" />
      </ToolGlyph>
    ),
  },
  {
    id: 'paint',
    label: 'Paint',
    icon: (
      <ToolGlyph>
        <path d="M4.8 15.6h6.4a2 2 0 0 0 2-2V12" {...line} strokeWidth="1.7" />
        <path d="M8 15.6v3.15" {...line} strokeWidth="1.7" />
        <rect x="9.4" y="3.5" width="9.4" height="5.1" rx="1.15" {...line} strokeWidth="1.7" />
        <path d="M14.1 8.6v1.5" {...line} strokeWidth="1.6" />
      </ToolGlyph>
    ),
  },
  {
    id: 'measure',
    label: 'Measure',
    icon: (
      <ToolGlyph>
        <path d="M4.75 7v10.5M19.25 7v10.5" {...line} strokeWidth="1.7" />
        <path d="M4.75 12.25h14.5" {...line} strokeWidth="1.7" />
        <path d="m7.15 10.15-2.4 2.1 2.4 2.1M16.85 10.15l2.4 2.1-2.4 2.1" {...line} strokeWidth="1.55" />
      </ToolGlyph>
    ),
  },
]

export function ToolPalette() {
  const planTool = useUiStore((s) => s.planTool)
  const setPlanTool = useUiStore((s) => s.setPlanTool)
  const openRoomShapes = useUiStore((s) => s.openRoomShapes)
  const roomDraftCount = useUiStore((s) => s.roomDraftCount)
  const signalFinishRoom = useUiStore((s) => s.signalFinishRoom)
  const signalCancelDraw = useUiStore((s) => s.signalCancelDraw)

  return (
    <div className="tool-palette-wrap">
      <nav className="tool-palette" aria-label="Drafting tools">
        {TOOLS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`tool-palette-btn ${planTool === t.id ? 'active' : ''}`}
            onClick={() => {
              if (t.id === 'room' && planTool === 'room') {
                openRoomShapes()
                return
              }
              setPlanTool(t.id)
            }}
            title={t.label}
            aria-label={t.label}
            aria-pressed={planTool === t.id}
          >
            {t.icon}
          </button>
        ))}
      </nav>

      {planTool === 'room' && roomDraftCount >= 3 && (
        <div className="tool-palette-actions">
          <button type="button" className="btn-rust" onClick={signalFinishRoom}>
            Finish
          </button>
          <button type="button" className="btn-ghost" onClick={signalCancelDraw}>
            Cancel
          </button>
        </div>
      )}
    </div>
  )
}
