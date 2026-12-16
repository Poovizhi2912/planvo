import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import * as THREE from 'three';
import { openingFrame3D } from '../../geometry/openings';
import { isSelected } from '../../store/sceneStore';
import { useSceneStore } from '../../store/sceneStore';
import { assignPickMetadata } from './sceneEvents';
const JAMB = 0.055;
const FRAME_DEPTH_RATIO = 1.02;
function DoorAssembly({ frame, selected, onPick, openingId, }) {
    const { width: w, height: h, depth } = frame;
    const j = Math.min(JAMB, w * 0.12, h * 0.08);
    const innerW = Math.max(w - j * 2, 0.2);
    const innerH = Math.max(h - j, 0.4);
    const frameColor = selected ? 0x3b82f6 : 0x5c4033;
    const leafColor = selected ? 0x60a5fa : 0x8b6914;
    const depthScaled = depth * FRAME_DEPTH_RATIO;
    const register = (mesh) => {
        if (mesh)
            assignPickMetadata(mesh, 'opening', openingId);
    };
    return (_jsxs("group", { position: frame.position, rotation: [0, frame.rotationY, 0], children: [_jsxs("mesh", { ref: register, position: [-w / 2 + j / 2, 0, 0], castShadow: true, receiveShadow: true, onClick: onPick, children: [_jsx("boxGeometry", { args: [j, h, depthScaled] }), _jsx("meshStandardMaterial", { color: frameColor, roughness: 0.75 })] }), _jsxs("mesh", { ref: register, position: [w / 2 - j / 2, 0, 0], castShadow: true, receiveShadow: true, onClick: onPick, children: [_jsx("boxGeometry", { args: [j, h, depthScaled] }), _jsx("meshStandardMaterial", { color: frameColor, roughness: 0.75 })] }), _jsxs("mesh", { ref: register, position: [0, h / 2 - j / 2, 0], castShadow: true, onClick: onPick, children: [_jsx("boxGeometry", { args: [w, j, depthScaled] }), _jsx("meshStandardMaterial", { color: frameColor, roughness: 0.75 })] }), _jsxs("mesh", { ref: register, position: [0, -h / 2 + j * 0.35, 0], castShadow: true, receiveShadow: true, onClick: onPick, children: [_jsx("boxGeometry", { args: [w, j * 0.45, depthScaled * 1.05] }), _jsx("meshStandardMaterial", { color: 0x4a3728, roughness: 0.85 })] }), _jsxs("mesh", { ref: register, position: [0, -h / 2 + innerH / 2, 0], castShadow: true, receiveShadow: true, onClick: onPick, children: [_jsx("boxGeometry", { args: [innerW, innerH, 0.04] }), _jsx("meshStandardMaterial", { color: leafColor, roughness: 0.65, metalness: 0.05 })] }), _jsxs("mesh", { ref: register, position: [innerW * 0.38, -h / 2 + innerH * 0.48, 0.03], onClick: onPick, children: [_jsx("sphereGeometry", { args: [0.03, 12, 12] }), _jsx("meshStandardMaterial", { color: 0xc0a050, metalness: 0.85, roughness: 0.25 })] })] }));
}
function WindowAssembly({ frame, selected, onPick, openingId, }) {
    const { width: w, height: h, depth } = frame;
    const j = Math.min(JAMB, w * 0.1, h * 0.1);
    const innerW = Math.max(w - j * 2, 0.15);
    const innerH = Math.max(h - j * 2, 0.15);
    const frameColor = selected ? 0x3b82f6 : 0xe8e6e1;
    const depthScaled = depth * FRAME_DEPTH_RATIO;
    const register = (mesh) => {
        if (mesh)
            assignPickMetadata(mesh, 'opening', openingId);
    };
    return (_jsxs("group", { position: frame.position, rotation: [0, frame.rotationY, 0], children: [_jsxs("mesh", { ref: register, position: [-w / 2 + j / 2, 0, 0], castShadow: true, onClick: onPick, children: [_jsx("boxGeometry", { args: [j, h, depthScaled] }), _jsx("meshStandardMaterial", { color: frameColor, roughness: 0.5, metalness: 0.15 })] }), _jsxs("mesh", { ref: register, position: [w / 2 - j / 2, 0, 0], castShadow: true, onClick: onPick, children: [_jsx("boxGeometry", { args: [j, h, depthScaled] }), _jsx("meshStandardMaterial", { color: frameColor, roughness: 0.5, metalness: 0.15 })] }), _jsxs("mesh", { ref: register, position: [0, h / 2 - j / 2, 0], castShadow: true, onClick: onPick, children: [_jsx("boxGeometry", { args: [w, j, depthScaled] }), _jsx("meshStandardMaterial", { color: frameColor, roughness: 0.5, metalness: 0.15 })] }), _jsxs("mesh", { ref: register, position: [0, -h / 2 + j / 2, 0], castShadow: true, onClick: onPick, children: [_jsx("boxGeometry", { args: [w, j, depthScaled] }), _jsx("meshStandardMaterial", { color: frameColor, roughness: 0.5, metalness: 0.15 })] }), _jsxs("mesh", { ref: register, position: [0, 0, 0], onClick: onPick, children: [_jsx("boxGeometry", { args: [j * 0.65, innerH, depthScaled * 0.85] }), _jsx("meshStandardMaterial", { color: frameColor, roughness: 0.5, metalness: 0.2 })] }), _jsxs("mesh", { ref: register, position: [0, 0, 0], onClick: onPick, children: [_jsx("boxGeometry", { args: [innerW, j * 0.65, depthScaled * 0.85] }), _jsx("meshStandardMaterial", { color: frameColor, roughness: 0.5, metalness: 0.2 })] }), _jsxs("mesh", { ref: register, position: [0, 0, 0], onClick: onPick, children: [_jsx("boxGeometry", { args: [innerW, innerH, 0.012] }), _jsx("meshPhysicalMaterial", { color: selected ? 0x93c5fd : 0xa8d4f0, transparent: true, opacity: 0.42, roughness: 0.05, metalness: 0, transmission: 0.55, thickness: 0.02 })] })] }));
}
export function OpeningMeshes({ wall, baseY, openings, onPick, }) {
    const selection = useSceneStore((s) => s.selection);
    return (_jsx(_Fragment, { children: openings
            .filter((o) => o.wallId === wall.id)
            .map((opening) => {
            const frame = openingFrame3D(wall, baseY, opening);
            if (!frame)
                return null;
            const selected = isSelected(selection, opening.id, 'opening');
            if (opening.kind === 'window') {
                return (_jsx("group", { children: _jsx(WindowAssembly, { frame: frame, selected: selected, onPick: onPick, openingId: opening.id }) }, opening.id));
            }
            if (opening.kind === 'door') {
                return (_jsx(DoorAssembly, { frame: frame, selected: selected, onPick: onPick, openingId: opening.id }, opening.id));
            }
            return null;
        }) }));
}
