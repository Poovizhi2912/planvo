import type { ReactNode } from 'react'
import { useUiStore } from '../../store/uiStore'
import type { PlanTool } from '../../store/uiStore'

const TOOLS: { id: PlanTool; label: string; icon: ReactNode }[] = [
  {
    id: 'select',
    label: 'Select',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
        <path
          d="m4 4 8 2 2 8 2-5 5-2L4 4Z"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    id: 'wall',
    label: 'Wall',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
        <rect x="5" y="7" width="14" height="10" rx="2" stroke="currentColor" strokeWidth="2" />
        <path d="M8 12h8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'room',
    label: 'Room',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
        <path
          d="M6 8.5V18h12V8.5L12 5 6 8.5Z"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    id: 'column',
    label: 'Column',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
        <path d="M12 4v16" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'beam',
    label: 'Beam',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
        <path d="M5 12h14" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'door',
    label: 'Door',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
        <path
          d="M8 5v14h10V9.5a2 2 0 0 0-1.2-1.84L12 5H8Z"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <circle cx="15" cy="12" r="0.75" fill="currentColor" />
      </svg>
    ),
  },
  {
    id: 'window',
    label: 'Window',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
        <rect x="5" y="7" width="14" height="10" rx="1.5" stroke="currentColor" strokeWidth="2" />
        <path d="M12 7v10M5 12h14" stroke="currentColor" strokeWidth="2" />
      </svg>
    ),
  },
  {
    id: 'stair',
    label: 'Stair',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
        <path
          d="M5 17h4v-4h4V9h6"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    id: 'asset',
    label: 'Asset',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
        <path
          d="M6 14h5v4H6v-4Zm7-6h5v10h-5V8Z"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    id: 'measure',
    label: 'Measure',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
        <path d="M4 16 16 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        <path
          d="M5.5 14.5v2h2M14.5 5.5h2v2"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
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