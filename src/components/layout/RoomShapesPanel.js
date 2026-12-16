import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { metersToDisplay, unitLabel } from '../../model/units';
import { ROOM_SHAPE_PRESETS, roomShapePreset } from '../../geometry/roomShapes';
import { useSceneStore } from '../../store/sceneStore';
import { useUiStore } from '../../store/uiStore';
function formatSpan(width, depth, units) {
    const w = metersToDisplay(width, units).toFixed(1);
    const d = metersToDisplay(depth, units).toFixed(1);
    return `${w} × ${d} ${unitLabel(units)}`;
}
const iconStroke = {
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.6,
    strokeLinejoin: 'round',
    strokeLinecap: 'round',
};
function ShapeGlyph({ id }) {
    return (_jsxs("svg", { width: "28", height: "28", viewBox: "0 0 24 24", "aria-hidden": true, children: [id === 'square' && _jsx("rect", { x: "5", y: "5", width: "14", height: "14", ...iconStroke }), id === 'rectangle' && _jsx("rect", { x: "3", y: "7.5", width: "18", height: "9", ...iconStroke }), id === 'circle' && _jsx("circle", { cx: "12", cy: "12", r: "7", ...iconStroke }), id === 'rhombus' && _jsx("path", { d: "M12 3.5 20.5 12 12 20.5 3.5 12Z", ...iconStroke }), id === 'lshape' && _jsx("path", { d: "M5.5 5.5H12V12H18.5V18.5H5.5V5.5Z", ...iconStroke }), id === 'triangle' && _jsx("path", { d: "M12 4.5 20.5 19.5H3.5L12 4.5Z", ...iconStroke })] }));
}
export function RoomShapesPanel() {
    const planTool = useUiStore((s) => s.planTool);
    const open = useUiStore((s) => s.roomShapesOpen);
    const presetId = useUiStore((s) => s.roomShapePreset);
    const setPreset = useUiStore((s) => s.setRoomShapePreset);
    const close = useUiStore((s) => s.closeRoomShapes);
    const units = useSceneStore((s) => s.document.units);
    if (planTool !== 'room' || !open || !presetId)
        return null;
    const active = roomShapePreset(presetId);
    return (_jsxs("div", { className: "room-shapes-panel", role: "dialog", "aria-label": "Room shapes", children: [_jsxs("div", { className: "room-shapes-head", children: [_jsxs("div", { children: [_jsx("h2", { children: "Room Shapes" }), _jsx("p", { className: "room-shapes-sub", children: "Wall loop presets" })] }), _jsx("button", { type: "button", className: "room-shapes-close", onClick: close, "aria-label": "Close", children: "\u00D7" })] }), _jsx("div", { className: "room-shapes-grid", children: ROOM_SHAPE_PRESETS.map((preset) => {
                    const selected = preset.id === presetId;
                    return (_jsxs("button", { type: "button", className: `room-shape-tile${selected ? ' is-selected' : ''}`, "aria-pressed": selected, onClick: () => setPreset(preset.id), children: [_jsx(ShapeGlyph, { id: preset.id }), _jsx("span", { children: preset.label })] }, preset.id));
                }) }), _jsxs("div", { className: "room-shapes-foot", children: [_jsx("span", { children: "Default wall" }), _jsx("strong", { children: formatSpan(active.width, active.depth, units) })] })] }));
}
