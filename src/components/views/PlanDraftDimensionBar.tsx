import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type RefObject,
} from 'react'
import type { UnitSystem, Vec2 } from '../../model/types'
import {
  displayToMeters,
  metersToDisplay,
  unitLabel,
} from '../../model/units'
import { distance as dist2, wallAngle } from '../../geometry/math'

export type DraftDimField = 'length' | 'angle'

export type PlanDraftDimensionBarHandle = {
  focusField: (field: DraftDimField) => void
}

type DraftSegment = { start: Vec2; end: Vec2 }

function segmentLengthAndAngle(start: Vec2, end: Vec2) {
  const lengthM = dist2(start, end)
  const angleRad = lengthM < 1e-9 ? 0 : wallAngle(start, end)
  const angleDeg = (angleRad * 180) / Math.PI
  return { lengthM, angleDeg }
}

function endFromLengthAndAngle(start: Vec2, lengthM: number, angleDeg: number): Vec2 {
  const angleRad = (angleDeg * Math.PI) / 180
  return {
    x: start.x + lengthM * Math.cos(angleRad),
    y: start.y + lengthM * Math.sin(angleRad),
  }
}

function endFromLength(start: Vec2, end: Vec2, lengthM: number): Vec2 {
  const { angleDeg } = segmentLengthAndAngle(start, end)
  return endFromLengthAndAngle(start, lengthM, angleDeg)
}

function endFromAngle(start: Vec2, end: Vec2, angleDeg: number): Vec2 {
  const { lengthM } = segmentLengthAndAngle(start, end)
  const len = lengthM < 1e-9 ? 1 : lengthM
  return endFromLengthAndAngle(start, len, angleDeg)
}

function toDisplayString(valueM: number, units: UnitSystem) {
  return metersToDisplay(valueM, units).toFixed(2)
}

function toAngleDisplay(angleDeg: number) {
  return angleDeg.toFixed(1)
}

function parseDisplayInput(raw: string, units: UnitSystem): number | null {
  const n = Number.parseFloat(raw.trim())
  if (!Number.isFinite(n) || n < 0) return null
  return displayToMeters(n, units)
}

function parseAngleInput(raw: string): number | null {
  const n = Number.parseFloat(raw.trim())
  if (!Number.isFinite(n)) return null
  return n
}

type Props = {
  units: UnitSystem
  segment: DraftSegment
  onPreviewEnd: (end: Vec2) => void
  onCommitEnd: (end: Vec2) => void
  onEditingChange: (editing: boolean) => void
}

export const PlanDraftDimensionBar = forwardRef<PlanDraftDimensionBarHandle, Props>(
  function PlanDraftDimensionBar(
    { units, segment, onPreviewEnd, onCommitEnd, onEditingChange },
    ref,
  ) {
    const lenRef = useRef<HTMLInputElement>(null)
    const angleRef = useRef<HTMLInputElement>(null)

    const { lengthM, angleDeg } = segmentLengthAndAngle(segment.start, segment.end)
    const ul = unitLabel(units)

    const [lenText, setLenText] = useState(() => toDisplayString(lengthM, units))
    const [angleText, setAngleText] = useState(() => toAngleDisplay(angleDeg))
    const [focused, setFocused] = useState<DraftDimField | null>(null)

    useImperativeHandle(ref, () => ({
      focusField(field) {
        const map = { length: lenRef, angle: angleRef } as const
        const el = map[field].current
        el?.focus()
        el?.select()
      },
    }))

    useEffect(() => {
      if (focused === null) {
        setLenText(toDisplayString(lengthM, units))
        setAngleText(toAngleDisplay(angleDeg))
      }
    }, [lengthM, angleDeg, units, focused])

    useEffect(() => {
      onEditingChange(focused !== null)
    }, [focused, onEditingChange])

    const previewFromField = (field: DraftDimField, raw: string) => {
      const start = segment.start
      const end = segment.end

      if (field === 'length') {
        const lenM = parseDisplayInput(raw, units)
        if (lenM === null) return
        onPreviewEnd(endFromLength(start, end, lenM))
        return
      }
      const deg = parseAngleInput(raw)
      if (deg === null) return
      onPreviewEnd(endFromAngle(start, end, deg))
    }

    const commitField = (field: DraftDimField, raw: string) => {
      const start = segment.start
      const end = segment.end
      let next: Vec2 | null = null

      if (field === 'length') {
        const lenM = parseDisplayInput(raw, units)
        if (lenM !== null) next = endFromLength(start, end, lenM)
      } else {
        const deg = parseAngleInput(raw)
        if (deg !== null) next = endFromAngle(start, end, deg)
      }

      if (!next) return
      onCommitEnd(next)
      setFocused(null)
    }

    const fieldProps = (
      field: DraftDimField,
      value: string,
      setValue: (v: string) => void,
      inputRef: RefObject<HTMLInputElement | null>,
      label: string,
      unit: string,
      extraClass = '',
    ) => (
      <label className={`plan-draft-field ${extraClass}`.trim()}>
        <span>{label}</span>
        <input
          ref={inputRef}
          type="text"
          inputMode="decimal"
          className={`plan-draft-input ${field === 'length' ? 'plan-draft-input-length' : ''}`.trim()}
          value={value}
          onFocus={() => setFocused(field)}
          onBlur={() => {
            setFocused(null)
            if (field === 'length') setLenText(toDisplayString(lengthM, units))
            else setAngleText(toAngleDisplay(angleDeg))
          }}
          onChange={(e) => {
            const v = e.target.value
            setValue(v)
            previewFromField(field, v)
          }}
          onKeyDown={(e) => {
            e.stopPropagation()
            if (e.key === 'Enter') {
              e.preventDefault()
              commitField(field, value)
              return
            }
            if (e.key === 'Escape') {
              e.preventDefault()
              if (field === 'length') setLenText(toDisplayString(lengthM, units))
              else setAngleText(toAngleDisplay(angleDeg))
              ;(e.target as HTMLInputElement).blur()
            }
          }}
        />
        <span className="plan-draft-unit">{unit}</span>
      </label>
    )

    return (
      <div className="plan-draft-bar" role="group" aria-label="Draft dimensions">
        {fieldProps(
          'length',
          lenText,
          setLenText,
          lenRef,
          'Length',
          ul,
          'plan-draft-field-length',
        )}
        {fieldProps('angle', angleText, setAngleText, angleRef, 'Angle', '°')}
      </div>
    )
  },
)