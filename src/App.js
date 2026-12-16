import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect } from 'react';
import { Toolbar } from './components/layout/Toolbar';
import { LeftSidebar } from './components/layout/LeftSidebar';
import { RoomShapesPanel } from './components/layout/RoomShapesPanel';
import { Inspector } from './components/inspector/Inspector';
import { PlanView2D } from './components/views/PlanView2D';
import { Scene3DView } from './components/views/Scene3D';
import { useSceneStore } from './store/sceneStore';
import { useUiStore } from './store/uiStore';
import './App.css';
function Viewport() {
    const viewMode = useUiStore((s) => s.viewMode);
    if (viewMode === '2d') {
        return _jsx(PlanView2D, {});
    }
    if (viewMode === '3d') {
        return _jsx(Scene3DView, {});
    }
    return (_jsxs("div", { className: "viewport-split", children: [_jsx(PlanView2D, {}), _jsx(Scene3DView, {})] }));
}
function isTypingInTextField(target) {
    if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)) {
        return false;
    }
    if (target instanceof HTMLTextAreaElement)
        return true;
    const textTypes = new Set(['', 'text', 'search', 'email', 'url', 'password']);
    return textTypes.has(target.type.toLowerCase());
}
export default function App() {
    const exploreMode = useUiStore((s) => s.exploreMode);
    const setExploreMode = useUiStore((s) => s.setExploreMode);
    useEffect(() => {
        const onKey = (e) => {
            const mod = e.ctrlKey || e.metaKey;
            if (!mod)
                return;
            const key = e.key.toLowerCase();
            const isUndo = key === 'z' && !e.shiftKey;
            const isRedo = key === 'y' || (key === 'z' && e.shiftKey);
            if (!isUndo && !isRedo)
                return;
            if (isTypingInTextField(e.target))
                return;
            const store = useSceneStore.getState();
            if (isUndo) {
                if (!store.canUndo())
                    return;
                e.preventDefault();
                store.undo();
                return;
            }
            if (!store.canRedo())
                return;
            e.preventDefault();
            store.redo();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);
    useEffect(() => {
        if (!exploreMode)
            return;
        const onKey = (e) => {
            if (e.key === 'Escape')
                setExploreMode(false);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [exploreMode, setExploreMode]);
    return (_jsxs("div", { className: "app-shell", children: [_jsx(Toolbar, {}), _jsxs("div", { className: "editor-stage", children: [_jsx(Viewport, {}), exploreMode && (_jsxs("div", { className: "explore-hint", "aria-live": "polite", children: [_jsx("p", { children: "Click the 3D view to look around \u00B7 WASD to move \u00B7 Esc exits explore" }), _jsx("button", { type: "button", className: "btn-ghost", onClick: () => setExploreMode(false), children: "Done" })] })), _jsx(LeftSidebar, {}), _jsx(RoomShapesPanel, {}), _jsx(Inspector, {})] })] }));
}
