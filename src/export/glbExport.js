import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { getLevel } from '../store/sceneStore';
import { buildWallSegments, roomLoopCornerPad } from '../geometry/walls';
import { polygonArea } from '../geometry/math';
function addExtrudedFootprint(group, points, height, y, color) {
    if (points.length < 3)
        return;
    const shape = new THREE.Shape();
    shape.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) {
        shape.lineTo(points[i].x, points[i].y);
    }
    shape.closePath();
    const geom = new THREE.ExtrudeGeometry(shape, {
        depth: height,
        bevelEnabled: false,
    });
    geom.rotateX(-Math.PI / 2);
    geom.translate(0, y, 0);
    const mesh = new THREE.Mesh(geom, new THREE.MeshStandardMaterial({ color, metalness: 0.05, roughness: 0.85 }));
    group.add(mesh);
}
export function buildExportGroup(doc) {
    const root = new THREE.Group();
    root.name = doc.metadata.name;
    for (const wall of doc.walls) {
        const level = getLevel(doc, wall.levelId);
        if (!level?.visible)
            continue;
        const baseY = level.elevation;
        const openings = doc.openings.filter((o) => o.wallId === wall.id);
        const segments = buildWallSegments(wall, baseY, openings);
        const lengthPad = roomLoopCornerPad(wall, segments.length);
        for (const seg of segments) {
            const geom = new THREE.BoxGeometry(seg.length + lengthPad, seg.height, seg.thickness);
            const mesh = new THREE.Mesh(geom, new THREE.MeshStandardMaterial({ color: 0xd4d0c8, roughness: 0.9 }));
            mesh.position.copy(seg.position);
            mesh.rotation.y = seg.rotationY;
            mesh.name = wall.id;
            root.add(mesh);
        }
    }
    for (const shape of doc.shapes) {
        const level = getLevel(doc, shape.levelId);
        if (!level?.visible || polygonArea(shape.points) <= 0)
            continue;
        const h = shape.extrudeHeight ?? 0.05;
        addExtrudedFootprint(root, shape.points, h, level.elevation, 0xe8e4dc);
    }
    for (const member of doc.structuralMembers) {
        const level = getLevel(doc, member.levelId);
        if (!level?.visible)
            continue;
        const y = level.elevation + level.height / 2;
        if (member.kind === 'column') {
            const geom = new THREE.BoxGeometry(member.width, level.height, member.depth);
            const mesh = new THREE.Mesh(geom, new THREE.MeshStandardMaterial({ color: 0x6b7280, metalness: 0.3, roughness: 0.6 }));
            mesh.position.set(member.start.x, y, member.start.y);
            root.add(mesh);
        }
        else {
            const dx = member.end.x - member.start.x;
            const dz = member.end.y - member.start.y;
            const len = Math.hypot(dx, dz);
            const geom = new THREE.BoxGeometry(len, member.depth, member.width);
            const mesh = new THREE.Mesh(geom, new THREE.MeshStandardMaterial({ color: 0x4b5563, metalness: 0.35, roughness: 0.55 }));
            mesh.position.set((member.start.x + member.end.x) / 2, level.elevation + level.height - member.depth / 2, (member.start.y + member.end.y) / 2);
            mesh.rotation.y = -Math.atan2(dz, dx);
            root.add(mesh);
        }
    }
    return root;
}
export function exportSceneGlb(doc) {
    const group = buildExportGroup(doc);
    const exporter = new GLTFExporter();
    return new Promise((resolve, reject) => {
        exporter.parse(group, (result) => {
            if (result instanceof ArrayBuffer)
                resolve(result);
            else {
                const json = JSON.stringify(result);
                resolve(new TextEncoder().encode(json).buffer);
            }
        }, (err) => reject(err), { binary: true });
    });
}
export async function downloadGlb(doc, filename = 'scene.glb') {
    const buffer = await exportSceneGlb(doc);
    const blob = new Blob([buffer], { type: 'model/gltf-binary' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
}
