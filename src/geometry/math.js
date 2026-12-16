export function distance(a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    return Math.hypot(dx, dy);
}
export function midpoint(a, b) {
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}
export function polygonArea(points) {
    if (points.length < 3)
        return 0;
    let sum = 0;
    for (let i = 0; i < points.length; i++) {
        const j = (i + 1) % points.length;
        sum += points[i].x * points[j].y - points[j].x * points[i].y;
    }
    return Math.abs(sum) / 2;
}
export function snapValue(value, grid) {
    if (grid <= 0)
        return value;
    return Math.round(value / grid) * grid;
}
export function snapPoint(p, grid) {
    return { x: snapValue(p.x, grid), y: snapValue(p.y, grid) };
}
/** Plan XZ: scene storage uses X/Y plan mapped to Three.js X/Z */
export function planToWorld3D(p, elevationY) {
    return [p.x, elevationY, p.y];
}
export function wallAngle(start, end) {
    return Math.atan2(end.y - start.y, end.x - start.x);
}
export function perpendicularOffset(start, end, dist) {
    const angle = wallAngle(start, end);
    const nx = -Math.sin(angle);
    const ny = Math.cos(angle);
    return { x: nx * dist, y: ny * dist };
}
export function projectOntoSegment(point, start, end) {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const segmentLength = Math.hypot(dx, dy);
    if (segmentLength < 1e-9) {
        return { t: 0, distance: distance(point, start), point: { ...start }, segmentLength: 0 };
    }
    let t = ((point.x - start.x) * dx + (point.y - start.y) * dy) / (segmentLength * segmentLength);
    t = Math.max(0, Math.min(1, t));
    const proj = { x: start.x + t * dx, y: start.y + t * dy };
    return { t, distance: distance(point, proj), point: proj, segmentLength };
}
