import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { formatLength } from '../../model/units';
import { useSceneStore } from '../../store/sceneStore';
import { useUiStore } from '../../store/uiStore';
import { InlineEditableText } from '../ui/InlineEditableText';
function formatElevation(valueM, units) {
    const body = formatLength(valueM, units, 2);
    return valueM >= 0 ? `+${body}` : body;
}
const DRAFT_TOOLS = [
    { id: 'select', label: 'Select', glyph: '◆' },
    { id: 'wall', label: 'Wall', glyph: '▭' },
    { id: 'room', label: 'Room', glyph: '⬡' },
    { id: 'column', label: 'Column', glyph: '■' },
    { id: 'beam', label: 'Beam', glyph: '═' },
    { id: 'door', label: 'Door', glyph: '⌒' },
    { id: 'window', label: 'Window', glyph: '▣' },
    { id: 'stair', label: 'Stair', glyph: '⌐' },
    { id: 'asset', label: 'Asset', glyph: '⬚' },
    { id: 'measure', label: 'Measure', glyph: '↔' },
];
function LevelVisibilityIcon({ visible }) {
    if (visible) {
        return (_jsxs("svg", { width: "18", height: "18", viewBox: "0 0 24 24", fill: "none", "aria-hidden": true, children: [_jsx("path", { d: "M2.036 12.322a1 1 0 0 1 0-.644C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .638C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178Z", stroke: "currentColor", strokeWidth: "2" }), _jsx("path", { d: "M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z", stroke: "currentColor", strokeWidth: "2" })] }));
    }
    return (_jsx("svg", { width: "18", height: "18", viewBox: "0 0 24 24", fill: "none", "aria-hidden": true, children: _jsx("path", { d: "M3.98 8.223A10.477 10.477 0 0 0 1.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.451 10.451 0 0 1 12 4.5c4.756 0 8.773 3.162 10.065 7.498a10.522 10.522 0 0 1-4.293 5.774M6.228 6.228 3 3m3.228 3.228 3.65 3.65m7.894 7.894L21 21m-3.228-3.228-3.65-3.65m0 0a3 3 0 1 0-4.243-4.243m4.242 4.242L9.88 9.88", stroke: "currentColor", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" }) }));
}
function ToggleRow({ label, checked, onChange, }) {
    return (_jsxs("label", { className: "atelier-toggle", children: [_jsx("span", { children: label }), _jsx("input", { type: "checkbox", checked: checked, onChange: (e) => onChange(e.target.checked) })] }));
}
export function LeftSidebar() {
    const levels = useSceneStore((s) => s.document.levels);
    const activeLevelId = useSceneStore((s) => s.activeLevelId);
    const units = useSceneStore((s) => s.document.units);
    const snapEnabled = useSceneStore((s) => s.snapEnabled);
    const setSnapEnabled = useSceneStore((s) => s.setSnapEnabled);
    const setActiveLevel = useSceneStore((s) => s.setActiveLevel);
    const updateLevel = useSceneStore((s) => s.updateLevel);
    const addLevel = useSceneStore((s) => s.addLevel);
    const toggleLevelVisibility = useSceneStore((s) => s.toggleLevelVisibility);
    const planTool = useUiStore((s) => s.planTool);
    const setPlanTool = useUiStore((s) => s.setPlanTool);
    const showSnapGrid = useUiStore((s) => s.showSnapGrid);
    const setShowSnapGrid = useUiStore((s) => s.setShowSnapGrid);
    const showAxisGuides = useUiStore((s) => s.showAxisGuides);
    const setShowAxisGuides = useUiStore((s) => s.setShowAxisGuides);
    const showRoofOverhang = useUiStore((s) => s.showRoofOverhang);
    const setShowRoofOverhang = useUiStore((s) => s.setShowRoofOverhang);
    const roomDraftCount = useUiStore((s) => s.roomDraftCount);
    const roomShapesOpen = useUiStore((s) => s.roomShapesOpen);
    const roomShapePreset = useUiStore((s) => s.roomShapePreset);
    const signalFinishRoom = useUiStore((s) => s.signalFinishRoom);
    const signalCancelDraw = useUiStore((s) => s.signalCancelDraw);
    return (_jsxs("aside", {
        className: "atelier-float atelier-left", "aria-label": "Drafting and layers", children: [_jsxs("div", { className: "atelier-card", children: [_jsx("h2", { children: "Drafting Tools" }), _jsx("div", { className: "tool-grid", children: DRAFT_TOOLS.map((t) => (_jsxs("button", { type: "button", className: `tool-tile ${planTool === t.id ? 'active' : ''}`, onClick: () => setPlanTool(t.id), title: t.label, children: [_jsx("span", { className: "tool-glyph", "aria-hidden": true, children: t.glyph }), _jsx("span", { className: "tool-label", children: t.label })] }, t.id))) }), planTool === 'room' && roomShapesOpen && roomShapePreset && (_jsx("p", { className: "tool-hint", children: "Click the plan to place this shape. The walls extrude in 3D." })), planTool === 'room' && roomDraftCount >= 3 && (_jsxs("div", { className: "draft-actions", children: [_jsx("button", { type: "button", className: "btn-rust", onClick: signalFinishRoom, children: "Finish room" }), _jsx("button", { type: "button", className: "btn-ghost", onClick: signalCancelDraw, children: "Cancel" })] })), planTool === 'wall' && (_jsx("p", { className: "tool-hint", children: "Click to draw a continuous wall. Tab to type dimensions \u00B7 Enter to place \u00B7 Right-click to stop." })), planTool === 'door' && (_jsx("p", { className: "tool-hint", children: "Click a wall to place a door opening." })), planTool === 'window' && (_jsx("p", { className: "tool-hint", children: "Click a wall to place a window opening." }))] }), _jsxs("div", {
            className: "atelier-card atelier-card-levels", children: [_jsxs("div", { className: "card-head", children: [_jsx("h2", { children: "Levels" }), _jsxs("span", { className: "card-head-meta", children: [levels.length, " ", levels.length === 1 ? 'Floor' : 'Floors'] })] }), _jsx("div", {
                className: "level-list-scroll", children: _jsx("ul", {
                    className: "level-list", children: levels.map((level, i) => {
                        const active = activeLevelId === level.id;
                        return (_jsx("li", { className: active ? 'active' : undefined, children: _jsxs("div", { className: "level-row", children: [_jsxs("button", { type: "button", className: "level-row-select", onClick: () => setActiveLevel(level.id), children: [_jsxs("span", { className: "level-row-name", children: [_jsx(InlineEditableText, { value: level.name, onCommit: (name) => updateLevel(level.id, { name }), title: "Double-click to rename floor" })] }), _jsx("span", { className: "level-elev", children: formatElevation(level.elevation, units) })] }), _jsx("button", { type: "button", className: `level-vis-toggle ${level.visible ? 'is-visible' : ''}`, onClick: () => toggleLevelVisibility(level.id), title: level.visible ? 'Hide floor in views' : 'Show floor in views', "aria-label": level.visible ? 'Hide floor in views' : 'Show floor in views', "aria-pressed": level.visible, children: _jsx(LevelVisibilityIcon, { visible: level.visible }) })] }) }, level.id));
                    })
                })
            }), _jsx("button", { type: "button", className: "btn-rust btn-add-level", onClick: () => addLevel(), children: "+ Add level" })]
        }), _jsxs("div", {
            className: "atelier-card", children: [_jsx("h2", { children: "Plan Layers" }), _jsx(ToggleRow, {
                label: "Snap grid", checked: showSnapGrid && snapEnabled, onChange: (v) => {
                    setShowSnapGrid(v);
                    setSnapEnabled(v);
                }
            }), _jsx(ToggleRow, { label: "Axis guides", checked: showAxisGuides, onChange: setShowAxisGuides }), _jsx(ToggleRow, { label: "Roof overhang", checked: showRoofOverhang, onChange: setShowRoofOverhang })]
        })]
    }));
}
