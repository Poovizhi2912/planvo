import { snapPoint } from '../../geometry/math';
export function screenToWorld(sx, sy, pan, scale, viewHeight) {
    return { x: (sx - pan.x) / scale, y: (viewHeight - sy + pan.y) / scale };
}
export function pointerToWorld(clientX, clientY, svg, viewWidth, viewHeight, pan, scale) {
    const rect = svg.getBoundingClientRect();
    const sx = ((clientX - rect.left) / rect.width) * viewWidth;
    const sy = ((clientY - rect.top) / rect.height) * viewHeight;
    return screenToWorld(sx, sy, pan, scale, viewHeight);
}
export function applySnap(p, snapEnabled, gridSize) {
    if (!snapEnabled || gridSize <= 0)
        return p;
    return snapPoint(p, gridSize);
}
export function nearPoint(a, b, tolerance) {
    return Math.hypot(a.x - b.x, a.y - b.y) <= tolerance;
}
