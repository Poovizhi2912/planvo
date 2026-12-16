import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { forwardRef, useEffect, useImperativeHandle, useRef, useState, } from 'react';
import { displayToMeters, metersToDisplay, unitLabel, } from '../../model/units';
import { distance as dist2, wallAngle } from '../../geometry/math';
function segmentLengthAndAngle(start, end) {
    const lengthM = dist2(start, end);
    const angleRad = lengthM < 1e-9 ? 0 : wallAngle(start, end);
    const angleDeg = (angleRad * 180) / Math.PI;
    return { lengthM, angleDeg };
}
function endFromLengthAndAngle(start, lengthM, angleDeg) {
    const angleRad = (angleDeg * Math.PI) / 180;
    return {
        x: start.x + lengthM * Math.cos(angleRad),
        y: start.y + lengthM * Math.sin(angleRad),
    };
}
function endFromLength(start, end, lengthM) {
    const { angleDeg } = segmentLengthAndAngle(start, end);
    return endFromLengthAndAngle(start, lengthM, angleDeg);
}
function endFromAngle(start, end, angleDeg) {
    const { lengthM } = segmentLengthAndAngle(start, end);
    const len = lengthM < 1e-9 ? 1 : lengthM;
    return endFromLengthAndAngle(start, len, angleDeg);
}
function toDisplayString(valueM, units) {
    return metersToDisplay(valueM, units).toFixed(2);
}
function toAngleDisplay(angleDeg) {
    return angleDeg.toFixed(1);
}
function parseDisplayInput(raw, units) {
    const n = Number.parseFloat(raw.trim());
    if (!Number.isFinite(n) || n < 0)
        return null;
    return displayToMeters(n, units);
}
function parseAngleInput(raw) {
    const n = Number.parseFloat(raw.trim());
    if (!Number.isFinite(n))
        return null;
    return n;
}
export const PlanDraftDimensionBar = forwardRef(function PlanDraftDimensionBar({ units, segment, onPreviewEnd, onCommitEnd, onEditingChange }, ref) {
    const lenRef = useRef(null);
    const angleRef = useRef(null);
    const { lengthM, angleDeg } = segmentLengthAndAngle(segment.start, segment.end);
    const ul = unitLabel(units);
    const [lenText, setLenText] = useState(() => toDisplayString(lengthM, units));
    const [angleText, setAngleText] = useState(() => toAngleDisplay(angleDeg));
    const [focused, setFocused] = useState(null);
    useImperativeHandle(ref, () => ({
        focusField(field) {
            const map = { length: lenRef, angle: angleRef };
            const el = map[field].current;
            el?.focus();
            el?.select();
        },
    }));
    useEffect(() => {
        if (focused === null) {
            setLenText(toDisplayString(lengthM, units));
            setAngleText(toAngleDisplay(angleDeg));
        }
    }, [lengthM, angleDeg, units, focused]);
    useEffect(() => {
        onEditingChange(focused !== null);
    }, [focused, onEditingChange]);
    const previewFromField = (field, raw) => {
        const start = segment.start;
        const end = segment.end;
        if (field === 'length') {
            const lenM = parseDisplayInput(raw, units);
            if (lenM === null)
                return;
            onPreviewEnd(endFromLength(start, end, lenM));
            return;
        }
        const deg = parseAngleInput(raw);
        if (deg === null)
            return;
        onPreviewEnd(endFromAngle(start, end, deg));
    };
    const commitField = (field, raw) => {
        const start = segment.start;
        const end = segment.end;
        let next = null;
        if (field === 'length') {
            const lenM = parseDisplayInput(raw, units);
            if (lenM !== null)
                next = endFromLength(start, end, lenM);
        }
        else {
            const deg = parseAngleInput(raw);
            if (deg !== null)
                next = endFromAngle(start, end, deg);
        }
        if (!next)
            return;
        onCommitEnd(next);
        setFocused(null);
    };
    const fieldProps = (field, value, setValue, inputRef, label, unit, extraClass = '') => (_jsxs("label", { className: `plan-draft-field ${extraClass}`.trim(), children: [_jsx("span", { children: label }), _jsx("input", { ref: inputRef, type: "text", inputMode: "decimal", className: `plan-draft-input ${field === 'length' ? 'plan-draft-input-length' : ''}`.trim(), value: value, onFocus: () => setFocused(field), onBlur: () => {
                    setFocused(null);
                    if (field === 'length')
                        setLenText(toDisplayString(lengthM, units));
                    else
                        setAngleText(toAngleDisplay(angleDeg));
                }, onChange: (e) => {
                    const v = e.target.value;
                    setValue(v);
                    previewFromField(field, v);
                }, onKeyDown: (e) => {
                    e.stopPropagation();
                    if (e.key === 'Enter') {
                        e.preventDefault();
                        commitField(field, value);
                        return;
                    }
                    if (e.key === 'Escape') {
                        e.preventDefault();
                        if (field === 'length')
                            setLenText(toDisplayString(lengthM, units));
                        else
                            setAngleText(toAngleDisplay(angleDeg));
                        e.target.blur();
                    }
                } }), _jsx("span", { className: "plan-draft-unit", children: unit })] }));
    return (_jsxs("div", { className: "plan-draft-bar", role: "group", "aria-label": "Draft dimensions", children: [fieldProps('length', lenText, setLenText, lenRef, 'Length', ul, 'plan-draft-field-length'), fieldProps('angle', angleText, setAngleText, angleRef, 'Angle', '°')] }));
});
