import * as THREE from 'three';
import { wallAngle } from './math';
export function buildWallSegments(wall, baseY, openings) {
    const dx = wall.end.x - wall.start.x;
    const dy = wall.end.y - wall.start.y;
    const length = Math.hypot(dx, dy);
    if (length < 1e-6)
        return [];
    const angle = wallAngle(wall.start, wall.end);
    const midX = (wall.start.x + wall.end.x) / 2;
    const midZ = (wall.start.y + wall.end.y) / 2;
    const wallOpenings = openings
        .filter((o) => o.wallId === wall.id)
        .sort((a, b) => a.offset - b.offset);
    if (wallOpenings.length === 0) {
        return [
            {
                wallId: wall.id,
                position: new THREE.Vector3(midX, baseY + wall.height / 2, midZ),
                rotationY: -angle,
                length,
                thickness: wall.thickness,
                height: wall.height,
                baseY,
            },
        ];
    }
    const segments = [];
    let cursor = 0;
    const pushSeg = (segStart, segEnd) => {
        const segLen = segEnd - segStart;
        if (segLen <= 0.05)
            return;
        const t = (segStart + segEnd) / 2 / length;
        const cx = wall.start.x + dx * t;
        const cz = wall.start.y + dy * t;
        segments.push({
            wallId: wall.id,
            position: new THREE.Vector3(cx, baseY + wall.height / 2, cz),
            rotationY: -angle,
            length: segLen,
            thickness: wall.thickness,
            height: wall.height,
            baseY,
        });
    };
    for (const opening of wallOpenings) {
        const oStart = opening.offset;
        const oEnd = opening.offset + opening.width;
        pushSeg(cursor, oStart);
        const cutHeight = Math.min(opening.height, wall.height - opening.sillHeight);
        const below = opening.sillHeight;
        const above = wall.height - (opening.sillHeight + cutHeight);
        if (below > 0.05) {
            const t = (oStart + opening.width / 2) / length;
            const cx = wall.start.x + dx * t;
            const cz = wall.start.y + dy * t;
            segments.push({
                wallId: wall.id,
                position: new THREE.Vector3(cx, baseY + below / 2, cz),
                rotationY: -angle,
                length: opening.width,
                thickness: wall.thickness,
                height: below,
                baseY,
            });
        }
        if (above > 0.05) {
            const t = (oStart + opening.width / 2) / length;
            const cx = wall.start.x + dx * t;
            const cz = wall.start.y + dy * t;
            const topH = opening.sillHeight + opening.height;
            segments.push({
                wallId: wall.id,
                position: new THREE.Vector3(cx, baseY + topH + above / 2, cz),
                rotationY: -angle,
                length: opening.width,
                thickness: wall.thickness,
                height: above,
                baseY,
            });
        }
        cursor = oEnd;
    }
    pushSeg(cursor, length);
    return segments;
}
/** Extra length so a closed room loop meets at the corners instead of leaving notches. */
export function roomLoopCornerPad(wall, segmentCount) {
    if (!wall.roomId || segmentCount !== 1)
        return 0;
    return wall.thickness;
}
