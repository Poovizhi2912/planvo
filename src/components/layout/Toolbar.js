import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useRef } from 'react';
import { InlineEditableText } from '../ui/InlineEditableText';
import { downloadGlb } from '../../export/glbExport';
import { downloadJson, parseSceneJson } from '../../export/jsonExport';
import { useSceneStore } from '../../store/sceneStore';
import { useUiStore } from '../../store/uiStore';
export function Toolbar() {
    const fileRef = useRef(null);
    const document = useSceneStore((s) => s.document);
    const canUndo = useSceneStore((s) => s.past.length > 0);
    const canRedo = useSceneStore((s) => s.future.length > 0);
    const undo = useSceneStore((s) => s.undo);
    const redo = useSceneStore((s) => s.redo);
    const setUnits = useSceneStore((s) => s.setUnits);
    const setProjectName = useSceneStore((s) => s.setProjectName);
    const loadDocument = useSceneStore((s) => s.loadDocument);
    const viewMode = useUiStore((s) => s.viewMode);
    const setViewMode = useUiStore((s) => s.setViewMode);
    const projection = useUiStore((s) => s.projection);
    const setProjection = useUiStore((s) => s.setProjection);
    const exploreMode = useUiStore((s) => s.exploreMode);
    const setExploreMode = useUiStore((s) => s.setExploreMode);
    const toggleExplore = () => {
        if (exploreMode) {
            setExploreMode(false);
            return;
        }
        setViewMode('3d');
        setExploreMode(true);
    };
    const onImport = async (file) => {
        loadDocument(parseSceneJson(await file.text()));
    };
    return (_jsxs("header", { className: "atelier-topbar", children: [_jsxs("div", { className: "topbar-left", children: [_jsx("div", { className: "app-title", children: _jsx("strong", { children: "Planvo" }) }), _jsx(InlineEditableText, { className: "project-name", inputClassName: "project-name project-name-input", value: document.metadata.name, onCommit: setProjectName, title: "Double-click to rename project" }), _jsxs("div", { className: "history-btns", role: "group", "aria-label": "History", children: [_jsx("button", { type: "button", className: "btn-ghost", disabled: !canUndo, onClick: () => undo(), title: "Undo (Ctrl+Z)", children: "Undo" }), _jsx("button", { type: "button", className: "btn-ghost", disabled: !canRedo, onClick: () => redo(), title: "Redo (Ctrl+Y)", children: "Redo" })] })] }), _jsxs("div", { className: "view-mode", role: "group", "aria-label": "View mode", children: [[
                        { id: '2d', label: '2D Plan' },
                        { id: '3d', label: '3D Model' },
                        { id: 'split', label: 'Split' },
                    ].map((m) => (_jsx("button", { type: "button", className: viewMode === m.id ? 'active' : '', onClick: () => setViewMode(m.id), children: m.label }, m.id))), _jsxs("label", { className: "ortho-toggle", children: [_jsx("input", { type: "checkbox", checked: projection === 'orthographic', disabled: exploreMode, onChange: (e) => setProjection(e.target.checked ? 'orthographic' : 'perspective') }), "Ortho"] }), _jsx("button", { type: "button", className: exploreMode ? 'btn-rust active' : 'btn-outline', onClick: toggleExplore, title: "First-person walkthrough (3D)", children: exploreMode ? 'Exit explore' : 'Explore' })] }), _jsxs("div", { className: "topbar-right", "aria-label": "Export", children: [_jsx("button", { type: "button", className: document.units === 'meters' ? 'unit active' : 'unit', onClick: () => setUnits('meters'), children: "m" }), _jsx("button", { type: "button", className: document.units === 'feet' ? 'unit active' : 'unit', onClick: () => setUnits('feet'), children: "ft" }), _jsx("button", { type: "button", className: "btn-outline", onClick: () => downloadJson(document), children: "Export JSON" }), _jsx("button", { type: "button", className: "btn-rust", onClick: () => void downloadGlb(document), children: "Export GLB" }), _jsx("button", { type: "button", className: "btn-ghost", onClick: () => fileRef.current?.click(), children: "Import" }), _jsx("input", { ref: fileRef, type: "file", accept: "application/json,.json", hidden: true, onChange: (e) => {
                            const f = e.target.files?.[0];
                            if (f)
                                void onImport(f);
                            e.target.value = '';
                        } })] })] }));
}
