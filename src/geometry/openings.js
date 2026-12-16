import * as THREE from 'three';
import { wallAngle } from './math';
function wallFrame(wall) {
    const wx = wall.end.x - wall.start.x;
    const wy = wall.end.y - wall.start.y;
    const length = Math.hypot(wx, wy);
    if (length < 1e-6)
        return null;
    const ux = wx / length;
    const uy = wy / length;
    const nx = -uy;
    const ny = ux;
    return {
        length,
        halfT: wall.thickness / 2,
        nx,
        ny,
        pointAt: (along, perp) => ({
            x: wall.start.x + ux * along + nx * perp,
            y: wall.start.y + uy * along + ny * perp,
        }),
    };
}
export function buildDoorPlanSymbol(wall, opening) {
    const frame = wallFrame(wall);
    if (!frame || opening.width <= 0)
        return null;
    const { pointAt, halfT, nx, ny } = frame;
    const along0 = opening.offset;
    const along1 = opening.offset + opening.width;
    const face = halfT;
    const hinge = pointAt(along0, face);
    const jamb = pointAt(along1, face);
    const leafEnd = {
        x: hinge.x + nx * opening.width,
        y: hinge.y + ny * opening.width,
    };
    const swingFace = [hinge, jamb];
    const hitArea = [
        pointAt(along0, -halfT),
        pointAt(along1, -halfT),
        pointAt(along1, face + opening.width),
        pointAt(along0, face + opening.width),
    ];
    return { hinge, jamb, leafEnd, swingFace, hitArea };
}
/** SVG arc in screen space; sweep derived from coordinates (handles Y-flipped plan view). */
export function doorSwingArcPath(hinge, jamb, leafEnd, radius) {
    const cross = (jamb.x - hinge.x) * (leafEnd.y - hinge.y) - (jamb.y - hinge.y) * (leafEnd.x - hinge.x);
    const sweep = cross < 0 ? 0 : 1;
    return `M ${jamb.x} ${jamb.y} A ${radius} ${radius} 0 0 ${sweep} ${leafEnd.x} ${leafEnd.y}`;
}
/** Wall strips along the wall axis with gaps where openings sit (plan cut). */
export function buildWallPlanStripPolygons(wall, openings) {
    const dx = wall.end.x - wall.start.x;
    const dy = wall.end.y - wall.start.y;
    const length = Math.hypot(dx, dy);
    if (length < 1e-6)
        return [];
    const wallOpenings = openings
        .filter((o) => o.wallId === wall.id)
        .sort((a, b) => a.offset - b.offset);
    const strip = (along0, along1) => {
        if (along1 - along0 < 0.01)
            return [];
        const t0 = along0 / length;
        const t1 = along1 / length;
        const sx = wall.start.x + dx * t0;
        const sy = wall.start.y + dy * t0;
        const ex = wall.start.x + dx * t1;
        const ey = wall.start.y + dy * t1;
        const segLen = Math.hypot(ex - sx, ey - sy) || length;
        const sdx = ex - sx;
        const sdy = ey - sy;
        const nx = (-sdy / segLen) * (wall.thickness / 2);
        const ny = (sdx / segLen) * (wall.thickness / 2);
        return [
            { x: sx + nx, y: sy + ny },
            { x: ex + nx, y: ey + ny },
            { x: ex - nx, y: ey - ny },
            { x: sx - nx, y: sy - ny },
        ];
    };
    if (wallOpenings.length === 0)
        return [strip(0, length)];
    const polys = [];
    let cursor = 0;
    for (const opening of wallOpenings) {
        const part = strip(cursor, opening.offset);
        if (part.length)
            polys.push(part);
        cursor = opening.offset + opening.width;
    }
    const tail = strip(cursor, length);
    if (tail.length)
        polys.push(tail);
    return polys;
}
export function openingFrame3D(wall, baseY, opening) {
    const dx = wall.end.x - wall.start.x;
    const dy = wall.end.y - wall.start.y;
    const length = Math.hypot(dx, dy);
    if (length < 1e-6)
        return null;
    const angle = wallAngle(wall.start, wall.end);
    const t = (opening.offset + opening.width / 2) / length;
    const cx = wall.start.x + dx * t;
    const cz = wall.start.y + dy * t;
    const sillY = baseY + opening.sillHeight;
    const centerY = sillY + opening.height / 2;
    return {
        position: new THREE.Vector3(cx, centerY, cz),
        rotationY: -angle,
        width: opening.width,
        height: opening.height,
        depth: wall.thickness,
        baseY,
        sillY,
    };
}
