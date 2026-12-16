import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useMemo } from 'react';
import { computeSceneSummary } from '../../model/summaries';
import { formatArea, formatLength, unitLabel } from '../../model/units';
import { useSceneStore } from '../../store/sceneStore';
const KIND_LABELS = {
    wall: 'Wall',
    shape: 'Space',
    structuralMember: 'Structural',
    opening: 'Opening',
    stair: 'Stair',
    roof: 'Roof',
    asset: 'Asset',
};
function Field({ label, children }) {
    return (_jsxs("label", { className: "inspector-field", children: [_jsx("span", { children: label }), children] }));
}
export function Inspector() {
    const document = useSceneStore((s) => s.document);
    const selection = useSceneStore((s) => s.selection);
    const units = document.units;
    const updateWall = useSceneStore((s) => s.updateWall);
    const updateShape = useSceneStore((s) => s.updateShape);
    const updateStructuralMember = useSceneStore((s) => s.updateStructuralMember);
    const summary = useMemo(() => computeSceneSummary(document), [document]);
    const selected = selection[0];
    const wall = selected?.kind === 'wall'
        ? (document.walls.find((w) => w.id === selected.id) ?? null)
        : null;
    const shape = selected?.kind === 'shape'
        ? (document.shapes.find((s) => s.id === selected.id) ?? null)
        : null;
    const member = selected?.kind === 'structuralMember'
        ? (document.structuralMembers.find((m) => m.id === selected.id) ?? null)
        : null;
    const opening = selected?.kind === 'opening'
        ? (document.openings.find((o) => o.id === selected.id) ?? null)
        : null;
    const stair = selected?.kind === 'stair'
        ? (document.stairs.find((st) => st.id === selected.id) ?? null)
        : null;
    const asset = selected?.kind === 'asset'
        ? (document.assets.find((a) => a.id === selected.id) ?? null)
        : null;
    const title = member
        ? `${member.name ?? (member.kind === 'column' ? 'Column' : 'Beam')} ${member.id.slice(0, 4).toUpperCase()}`
        : wall?.name
            ? wall.name
            : shape?.name
                ? shape.name
                : selected
                    ? KIND_LABELS[selected.kind]
                    : 'No selection';
    return (_jsxs("aside", { className: "atelier-float atelier-right", "aria-label": "Inspector", children: [_jsxs("div", { className: "atelier-card inspector-card", children: [_jsx("h2", { children: "Properties Inspector" }), !selected ? (_jsx("p", { className: "inspector-empty", children: "Select an element on the plan or in 3D." })) : (_jsxs(_Fragment, { children: [_jsx("p", { className: "inspector-selection", children: title }), member && (_jsxs("div", { className: "field-grid", children: [_jsxs(Field, { label: "Width", children: [_jsx("input", { type: "number", step: 0.01, value: member.width, onChange: (e) => updateStructuralMember(member.id, { width: Number(e.target.value) }) }), _jsx("span", { className: "unit-suffix", children: unitLabel(units) })] }), _jsxs(Field, { label: "Depth", children: [_jsx("input", { type: "number", step: 0.01, value: member.depth, onChange: (e) => updateStructuralMember(member.id, { depth: Number(e.target.value) }) }), _jsx("span", { className: "unit-suffix", children: unitLabel(units) })] }), _jsxs(Field, { label: "Origin X", children: [_jsx("input", { type: "number", step: 0.01, value: member.start.x, readOnly: true }), _jsx("span", { className: "unit-suffix", children: unitLabel(units) })] }), _jsxs(Field, { label: "Origin Y", children: [_jsx("input", { type: "number", step: 0.01, value: member.start.y, readOnly: true }), _jsx("span", { className: "unit-suffix", children: unitLabel(units) })] })] })), wall && (_jsxs("div", { className: "field-grid", children: [_jsx(Field, { label: "Thickness", children: _jsx("input", { type: "number", step: 0.01, value: wall.thickness, onChange: (e) => updateWall(wall.id, { thickness: Number(e.target.value) }) }) }), _jsx(Field, { label: "Height", children: _jsx("input", { type: "number", step: 0.1, value: wall.height, onChange: (e) => updateWall(wall.id, { height: Number(e.target.value) }) }) })] })), shape && (_jsxs("div", { className: "field-grid", children: [_jsx(Field, { label: shape.kind === 'room' ? 'Room name' : 'Name', children: _jsx("input", { type: "text", value: shape.name, onChange: (e) => updateShape(shape.id, { name: e.target.value }) }) }), _jsxs("p", { className: "inspector-meta", children: [shape.kind, " \u00B7 ", shape.points.length, " vertices"] })] })), opening && (_jsxs("p", { className: "inspector-meta", children: [opening.kind, " \u00B7 ", formatLength(opening.width, units)] })), stair && (_jsxs("p", { className: "inspector-meta", children: [stair.steps, "R \u00B7 rise ", formatLength(stair.rise, units)] })), asset && _jsx("p", { className: "inspector-meta", children: asset.label }), _jsxs("label", { className: "inspector-field full", children: [_jsx("span", { children: "Material & spec" }), _jsx("input", { type: "text", readOnly: true, value: member?.kind === 'column'
                                            ? 'Douglas Fir Glulam GL28h'
                                            : wall
                                                ? 'Masonry / stud assembly'
                                                : '—' })] })] }))] }), _jsxs("div", { className: "atelier-card", children: [_jsx("h2", { children: "Area Summary" }), _jsxs("div", { className: "summary-metrics", children: [_jsxs("div", { children: [_jsx("span", { children: "Net usable" }), _jsx("strong", { children: formatArea(summary.totalFloorArea, units) })] }), _jsxs("div", { children: [_jsx("span", { children: "Elements" }), _jsxs("strong", { children: [summary.elementTotal, " total"] })] })] }), _jsxs("ul", { className: "summary-breakdown", children: [_jsxs("li", { children: [_jsx("span", { children: "Walls" }), _jsx("strong", { children: summary.wallCount })] }), _jsxs("li", { children: [_jsx("span", { children: "Columns" }), _jsx("strong", { children: summary.columnCount })] }), _jsxs("li", { children: [_jsx("span", { children: "Openings" }), _jsx("strong", { children: summary.openingCount })] }), _jsxs("li", { children: [_jsx("span", { children: "Stairs" }), _jsx("strong", { children: summary.stairCount })] })] })] })] }));
}
