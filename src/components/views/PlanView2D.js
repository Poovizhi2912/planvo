import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { formatLength, metersToDisplay, unitLabel } from '../../model/units';
import { distance as dist2, midpoint as mid2, projectOntoSegment } from '../../geometry/math';
import { useSceneStore, isSelected, getLevel } from '../../store/sceneStore';
import { useUiStore } from '../../store/uiStore';
import { buildDoorPlanSymbol, buildWallPlanStripPolygons, doorSwingArcPath, } from '../../geometry/openings';
import { DEFAULT_ROOM_WALL_THICKNESS, placeRoomShape } from '../../geometry/roomShapes';
import { applySnap, nearPoint, pointerToWorld } from './planCoords';
import { PlanDraftDimensionBar, } from './PlanDraftDimensionBar';
import { DEFAULT_PLAN_SCALE, panCenteredOnOrigin, zoomPercentFromScale, } from './planViewDefaults';
const MIN_SCALE = 15.36;
const MAX_SCALE = 120;
const CLOSE_ROOM_TOL = 0.35;
function findWallForOpening(walls, point) {
    let best = null;
    for (const wall of walls) {
        const proj = projectOntoSegment(point, wall.start, wall.end);
        const pickDist = Math.max(wall.thickness * 0.85, 0.35);
        if (proj.distance > pickDist)
            continue;
        const offset = proj.t * proj.segmentLength;
        if (!best || proj.distance < best.dist) {
            best = { wall, offset, dist: proj.distance };
        }
    }
    if (!best)
        return null;
    return { wall: best.wall, offset: best.offset };
}
function worldToScreen(p, pan, scale, viewHeight) {
    return { x: pan.x + p.x * scale, y: pan.y + (viewHeight - p.y * scale) };
}
const emptyPreview = () => ({
    walls: {},
    shapes: {},
    members: {},
    assets: {},
    stairs: {},
});
function loopWallPreview(walls, shapeId, points) {
    const loop = walls.filter((wall) => wall.roomId === shapeId);
    if (loop.length !== points.length)
        return {};
    const next = {};
    for (let i = 0; i < points.length; i++) {
        next[loop[i].id] = {
            start: points[i],
            end: points[(i + 1) % points.length],
        };
    }
    return next;
}
function resolveDraftSegment(planTool, wallDraftStart, beamDraftStart, roomPoints, measurePts, draftCursor) {
    if (!draftCursor)
        return null;
    if (planTool === 'wall' && wallDraftStart) {
        return { start: wallDraftStart, end: draftCursor };
    }
    if (planTool === 'beam' && beamDraftStart) {
        return { start: beamDraftStart, end: draftCursor };
    }
    if (planTool === 'room' && roomPoints.length > 0) {
        return { start: roomPoints[roomPoints.length - 1], end: draftCursor };
    }
    if (planTool === 'measure' && measurePts.length === 1) {
        return { start: measurePts[0], end: draftCursor };
    }
    return null;
}
export function PlanView2D() {
    const svgRef = useRef(null);
    const hostRef = useRef(null);
    const [viewSize, setViewSize] = useState({ w: 800, h: 600 });
    const [pan, setPan] = useState(() => panCenteredOnOrigin(800, 600));
    const [scale, setScale] = useState(DEFAULT_PLAN_SCALE);
    const viewCameraInitRef = useRef(false);
    const dragRef = useRef(null);
    const pendingDragRef = useRef(null);
    const [preview, setPreview] = useState(emptyPreview);
    const previewRef = useRef(preview);
    previewRef.current = preview;
    const [wallDraftStart, setWallDraftStart] = useState(null);
    const [beamDraftStart, setBeamDraftStart] = useState(null);
    const [wallCursor, setWallCursor] = useState(null);
    const [roomPoints, setRoomPoints] = useState([]);
    const [measurePts, setMeasurePts] = useState([]);
    const [draftDimsEditing, setDraftDimsEditing] = useState(false);
    const draftBarRef = useRef(null);
    /** Wall segment ids placed in the current continuous wall chain. */
    const wallChainRef = useRef([]);
    const document = useSceneStore((s) => s.document);
    const historyNonce = useSceneStore((s) => s.historyNonce);
    const activeLevelId = useSceneStore((s) => s.activeLevelId);
    const selection = useSceneStore((s) => s.selection);
    const gridSize = useSceneStore((s) => s.gridSize);
    const snapEnabled = useSceneStore((s) => s.snapEnabled);
    const select = useSceneStore((s) => s.select);
    const toggleSelect = useSceneStore((s) => s.toggleSelect);
    const clearSelection = useSceneStore((s) => s.clearSelection);
    const addWall = useSceneStore((s) => s.addWall);
    const addShape = useSceneStore((s) => s.addShape);
    const addRoomLoop = useSceneStore((s) => s.addRoomLoop);
    const addStructuralMember = useSceneStore((s) => s.addStructuralMember);
    const addStair = useSceneStore((s) => s.addStair);
    const addOpening = useSceneStore((s) => s.addOpening);
    const addAsset = useSceneStore((s) => s.addAsset);
    const commit = useSceneStore((s) => s.commit);
    const removeSelected = useSceneStore((s) => s.removeSelected);
    const planTool = useUiStore((s) => s.planTool);
    const showDimensions = useUiStore((s) => s.showDimensions);
    const showAxisGuides = useUiStore((s) => s.showAxisGuides);
    const showSnapGrid = useUiStore((s) => s.showSnapGrid);
    const showStructural = useUiStore((s) => s.showStructural);
    const showRoofOverhang = useUiStore((s) => s.showRoofOverhang);
    const finishRoomSignal = useUiStore((s) => s.finishRoomSignal);
    const cancelDrawSignal = useUiStore((s) => s.cancelDrawSignal);
    const roomShapePreset = useUiStore((s) => s.roomShapePreset);
    const roomShapesOpen = useUiStore((s) => s.roomShapesOpen);
    const cursorWorld = useUiStore((s) => s.cursorWorld);
    const setRoomDraftCount = useUiStore((s) => s.setRoomDraftCount);
    const setCursorWorld = useUiStore((s) => s.setCursorWorld);
    const setZoomPercent = useUiStore((s) => s.setZoomPercent);
    const zoomPercent = useUiStore((s) => s.zoomPercent);
    const level = getLevel(document, activeLevelId);
    const units = document.units;
    const { w: viewW, h: viewH } = viewSize;
    useLayoutEffect(() => {
        const el = hostRef.current;
        if (!el)
            return;
        const measure = () => ({
            w: Math.max(240, Math.round(el.clientWidth)),
            h: Math.max(200, Math.round(el.clientHeight)),
        });
        const applyDefaultCamera = (w, h) => {
            setPan(panCenteredOnOrigin(w, h));
            setScale(DEFAULT_PLAN_SCALE);
            setZoomPercent(zoomPercentFromScale(DEFAULT_PLAN_SCALE));
        };
        const initial = measure();
        setViewSize(initial);
        if (!viewCameraInitRef.current) {
            viewCameraInitRef.current = true;
            applyDefaultCamera(initial.w, initial.h);
        }
        const ro = new ResizeObserver(() => {
            setViewSize(measure());
        });
        ro.observe(el);
        return () => ro.disconnect();
    }, [setZoomPercent]);
    const toScreen = useCallback((p) => worldToScreen(p, pan, scale, viewH), [pan, scale, viewH]);
    const resolveWall = useCallback((wall) => {
        const p = preview.walls[wall.id];
        if (!p)
            return wall;
        return {
            ...wall,
            start: p.start ?? wall.start,
            end: p.end ?? wall.end,
        };
    }, [preview.walls]);
    const visibleWalls = document.walls
        .filter((w) => w.levelId === activeLevelId && getLevel(document, w.levelId)?.visible)
        .map(resolveWall);
    const visibleShapes = document.shapes
        .filter((s) => s.levelId === activeLevelId)
        .map((shape) => {
        const p = preview.shapes[shape.id];
        return p?.points ? { ...shape, points: p.points } : shape;
    });
    const visibleMembers = document.structuralMembers
        .filter((s) => s.levelId === activeLevelId)
        .map((m) => {
        const p = preview.members[m.id];
        if (!p)
            return m;
        return {
            ...m,
            start: p.start ?? m.start,
            end: p.end ?? m.end,
        };
    });
    const visibleStairs = document.stairs
        .filter((s) => s.levelId === activeLevelId)
        .map((st) => {
        const p = preview.stairs[st.id];
        return p?.origin ? { ...st, origin: p.origin } : st;
    });
    const visibleAssets = document.assets
        .filter((s) => s.levelId === activeLevelId)
        .map((a) => {
        const p = preview.assets[a.id];
        return p?.position ? { ...a, position: p.position } : a;
    });
    const worldFromEvent = useCallback((clientX, clientY) => {
        const svg = svgRef.current;
        if (!svg)
            return { x: 0, y: 0 };
        const raw = pointerToWorld(clientX, clientY, svg, viewW, viewH, pan, scale);
        return applySnap(raw, snapEnabled, gridSize);
    }, [pan, scale, snapEnabled, gridSize, viewW, viewH]);
    const cancelDraft = useCallback(() => {
        wallChainRef.current = [];
        setWallDraftStart(null);
        setBeamDraftStart(null);
        setWallCursor(null);
        setRoomPoints([]);
        setMeasurePts([]);
    }, []);
    const registerWallSegment = useCallback((id) => {
        wallChainRef.current.push(id);
    }, []);
    const stopWallDraft = useCallback(() => {
        wallChainRef.current = [];
        setWallDraftStart(null);
        setWallCursor(null);
    }, []);
    const syncDraftAfterHistory = useCallback(() => {
        setPreview(emptyPreview());
        dragRef.current = null;
        pendingDragRef.current = null;
        const walls = useSceneStore.getState().document.walls;
        wallChainRef.current = wallChainRef.current.filter((id) => walls.some((w) => w.id === id));
        if (planTool === 'wall') {
            const chain = wallChainRef.current;
            if (chain.length === 0) {
                setWallDraftStart(null);
                setWallCursor(null);
            }
            else {
                const lastWall = walls.find((w) => w.id === chain[chain.length - 1]);
                if (lastWall) {
                    setWallDraftStart(lastWall.end);
                    setWallCursor(lastWall.end);
                }
                else {
                    setWallDraftStart(null);
                    setWallCursor(null);
                    wallChainRef.current = [];
                }
            }
        }
    }, [planTool]);
    useEffect(() => {
        if (historyNonce === 0)
            return;
        syncDraftAfterHistory();
    }, [historyNonce, syncDraftAfterHistory]);
    const finishRoom = useCallback(() => {
        if (roomPoints.length < 3)
            return;
        const n = document.shapes.filter((s) => s.levelId === activeLevelId).length + 1;
        const id = addShape({
            levelId: activeLevelId,
            points: [...roomPoints],
            name: `Room ${n}`,
            kind: 'room',
        });
        select([{ id, kind: 'shape' }]);
        setRoomPoints([]);
    }, [roomPoints, document.shapes, activeLevelId, addShape, select]);
    const previewDraftEnd = useCallback((end) => {
        setWallCursor(applySnap(end, snapEnabled, gridSize));
    }, [snapEnabled, gridSize]);
    const commitDraftPoint = useCallback((world) => {
        const snapped = applySnap(world, snapEnabled, gridSize);
        if (planTool === 'wall' && wallDraftStart) {
            const len = dist2(wallDraftStart, snapped);
            if (len < 0.1 || !level)
                return;
            const id = addWall({
                levelId: activeLevelId,
                start: wallDraftStart,
                end: snapped,
                thickness: 0.2,
                height: level.height,
            });
            registerWallSegment(id);
            select([{ id, kind: 'wall' }]);
            setWallDraftStart(snapped);
            setWallCursor(snapped);
            return;
        }
        if (planTool === 'beam' && beamDraftStart) {
            const len = dist2(beamDraftStart, snapped);
            if (len < 0.1)
                return;
            const id = addStructuralMember({
                levelId: activeLevelId,
                kind: 'beam',
                start: beamDraftStart,
                end: snapped,
                width: 0.25,
                depth: 0.4,
                name: 'B1',
            });
            select([{ id, kind: 'structuralMember' }]);
            setBeamDraftStart(null);
            setWallCursor(null);
            return;
        }
        if (planTool === 'room') {
            if (roomPoints.length >= 3 && nearPoint(snapped, roomPoints[0], CLOSE_ROOM_TOL)) {
                finishRoom();
                return;
            }
            setRoomPoints((pts) => [...pts, snapped]);
            return;
        }
        if (planTool === 'measure') {
            setMeasurePts((pts) => {
                if (pts.length >= 2)
                    return [snapped];
                return [...pts, snapped];
            });
        }
    }, [
        planTool,
        wallDraftStart,
        beamDraftStart,
        roomPoints,
        snapEnabled,
        gridSize,
        level,
        activeLevelId,
        addWall,
        addStructuralMember,
        select,
        finishRoom,
        registerWallSegment,
    ]);
    const commitPreview = useCallback(() => {
        const p = previewRef.current;
        const hasChanges = Object.keys(p.walls).length > 0 ||
            Object.keys(p.shapes).length > 0 ||
            Object.keys(p.members).length > 0 ||
            Object.keys(p.assets).length > 0 ||
            Object.keys(p.stairs).length > 0;
        if (!hasChanges)
            return;
        commit((doc) => {
            for (const [id, patch] of Object.entries(p.walls)) {
                const wall = doc.walls.find((w) => w.id === id);
                if (wall)
                    Object.assign(wall, patch);
            }
            for (const [id, patch] of Object.entries(p.shapes)) {
                if (!patch.points)
                    continue;
                const shape = doc.shapes.find((s) => s.id === id);
                if (!shape)
                    continue;
                shape.points = patch.points;
                const loop = doc.walls.filter((w) => w.roomId === shape.id);
                if (loop.length !== patch.points.length)
                    continue;
                for (let i = 0; i < patch.points.length; i++) {
                    const start = patch.points[i];
                    const end = patch.points[(i + 1) % patch.points.length];
                    loop[i].start = { x: start.x, y: start.y };
                    loop[i].end = { x: end.x, y: end.y };
                }
            }
            for (const [id, patch] of Object.entries(p.members)) {
                const member = doc.structuralMembers.find((m) => m.id === id);
                if (member)
                    Object.assign(member, patch);
            }
            for (const [id, patch] of Object.entries(p.assets)) {
                if (!patch.position)
                    continue;
                const asset = doc.assets.find((a) => a.id === id);
                if (asset)
                    asset.position = patch.position;
            }
            for (const [id, patch] of Object.entries(p.stairs)) {
                if (!patch.origin)
                    continue;
                const stair = doc.stairs.find((st) => st.id === id);
                if (stair)
                    stair.origin = patch.origin;
            }
        });
        setPreview(emptyPreview());
    }, [commit]);
    useEffect(() => {
        const typingInField = (target) => target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement;
        const onKey = (e) => {
            if (typingInField(e.target))
                return;
            const mod = e.ctrlKey || e.metaKey;
            if (mod) {
                const key = e.key.toLowerCase();
                const isUndo = key === 'z' && !e.shiftKey;
                if (isUndo) {
                    if (planTool === 'room' && roomPoints.length > 0) {
                        e.preventDefault();
                        setRoomPoints((pts) => pts.slice(0, -1));
                        return;
                    }
                    if (planTool === 'measure' && measurePts.length > 0) {
                        e.preventDefault();
                        setMeasurePts((pts) => pts.slice(0, -1));
                        return;
                    }
                    if (planTool === 'beam' && beamDraftStart) {
                        e.preventDefault();
                        setBeamDraftStart(null);
                        setWallCursor(null);
                        return;
                    }
                    if (planTool === 'wall' &&
                        wallDraftStart &&
                        wallChainRef.current.length === 0) {
                        e.preventDefault();
                        stopWallDraft();
                        return;
                    }
                }
            }
            if (e.key === 'Escape') {
                cancelDraft();
                setPreview(emptyPreview());
                dragRef.current = null;
            }
            if ((e.key === 'Delete' || e.key === 'Backspace') && planTool === 'select') {
                e.preventDefault();
                removeSelected();
            }
            if (e.key === 'Tab' && !e.shiftKey) {
                const inDraftBar = e.target instanceof HTMLElement && e.target.closest('.plan-draft-bar');
                if (inDraftBar)
                    return;
                if (e.target instanceof HTMLInputElement ||
                    e.target instanceof HTMLTextAreaElement) {
                    return;
                }
                const segment = resolveDraftSegment(planTool, wallDraftStart, beamDraftStart, roomPoints, measurePts, wallCursor);
                if (segment) {
                    e.preventDefault();
                    draftBarRef.current?.focusField('length');
                }
            }
        };
        window.addEventListener('keydown', onKey, true);
        return () => window.removeEventListener('keydown', onKey, true);
    }, [
        cancelDraft,
        planTool,
        removeSelected,
        wallDraftStart,
        beamDraftStart,
        roomPoints,
        measurePts,
        wallCursor,
        stopWallDraft,
    ]);
    useEffect(() => {
        setRoomDraftCount(roomPoints.length);
    }, [roomPoints.length, setRoomDraftCount]);
    useEffect(() => {
        finishRoom();
    }, [finishRoomSignal]); // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => {
        cancelDraft();
    }, [cancelDrawSignal]); // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => {
        setZoomPercent(zoomPercentFromScale(scale));
    }, [scale, setZoomPercent]);
    const gridLines = useMemo(() => {
        if (!showSnapGrid)
            return [];
        const lines = [];
        const span = 30;
        for (let i = -span; i <= span; i++) {
            const v = i * gridSize;
            const major = i % 2 === 0;
            const a = worldToScreen({ x: v, y: -span * gridSize }, pan, scale, viewH);
            const b = worldToScreen({ x: v, y: span * gridSize }, pan, scale, viewH);
            lines.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, major });
            const c = worldToScreen({ x: -span * gridSize, y: v }, pan, scale, viewH);
            const d = worldToScreen({ x: span * gridSize, y: v }, pan, scale, viewH);
            lines.push({ x1: c.x, y1: c.y, x2: d.x, y2: d.y, major });
        }
        return lines;
    }, [gridSize, pan, scale, viewH, showSnapGrid]);
    const onCanvasContextMenu = (e) => {
        if (planTool === 'wall')
            e.preventDefault();
    };
    const onCanvasPointerDown = (e) => {
        if (e.button === 2 && planTool === 'wall' && wallDraftStart) {
            e.preventDefault();
            e.stopPropagation();
            stopWallDraft();
            return;
        }
        if (e.button === 1 || e.button === 2 || (e.button === 0 && e.shiftKey)) {
            dragRef.current = { kind: 'pan', sx: e.clientX, sy: e.clientY, px: pan.x, py: pan.y };
            svgRef.current?.setPointerCapture(e.pointerId);
            return;
        }
        if (e.button !== 0)
            return;
        const world = worldFromEvent(e.clientX, e.clientY);
        if (planTool === 'wall') {
            e.stopPropagation();
            if (!wallDraftStart) {
                setWallDraftStart(world);
                setWallCursor(world);
            }
            else {
                const len = dist2(wallDraftStart, world);
                if (len >= 0.1 && level) {
                    const id = addWall({
                        levelId: activeLevelId,
                        start: wallDraftStart,
                        end: world,
                        thickness: 0.2,
                        height: level.height,
                    });
                    registerWallSegment(id);
                    select([{ id, kind: 'wall' }]);
                    setWallDraftStart(world);
                    setWallCursor(world);
                }
            }
            return;
        }
        if (planTool === 'room') {
            e.stopPropagation();
            if (roomShapesOpen && roomShapePreset && level) {
                const n = document.shapes.filter((s) => s.levelId === activeLevelId && s.kind === 'room').length +
                    1;
                addRoomLoop({
                    levelId: activeLevelId,
                    points: placeRoomShape(roomShapePreset, world),
                    name: `Room ${n}`,
                    wallThickness: DEFAULT_ROOM_WALL_THICKNESS,
                    wallHeight: level.height,
                });
                setRoomPoints([]);
                return;
            }
            if (roomPoints.length >= 3 && nearPoint(world, roomPoints[0], CLOSE_ROOM_TOL)) {
                finishRoom();
                return;
            }
            setRoomPoints((pts) => [...pts, world]);
            return;
        }
        if (planTool === 'column') {
            e.stopPropagation();
            const id = addStructuralMember({
                levelId: activeLevelId,
                kind: 'column',
                start: world,
                end: world,
                width: 0.35,
                depth: 0.35,
                name: 'C-04',
            });
            select([{ id, kind: 'structuralMember' }]);
            return;
        }
        if (planTool === 'beam') {
            e.stopPropagation();
            if (!beamDraftStart) {
                setBeamDraftStart(world);
                setWallCursor(world);
            }
            else {
                const len = dist2(beamDraftStart, world);
                if (len >= 0.1) {
                    const id = addStructuralMember({
                        levelId: activeLevelId,
                        kind: 'beam',
                        start: beamDraftStart,
                        end: world,
                        width: 0.25,
                        depth: 0.4,
                        name: 'B1',
                    });
                    select([{ id, kind: 'structuralMember' }]);
                }
                setBeamDraftStart(null);
                setWallCursor(null);
            }
            return;
        }
        if (planTool === 'stair' && level) {
            e.stopPropagation();
            const id = addStair({
                levelId: activeLevelId,
                origin: world,
                width: 1.2,
                run: 3.5,
                rise: level.height,
                steps: 18,
                rotation: 0,
            });
            select([{ id, kind: 'stair' }]);
            return;
        }
        if (planTool === 'asset') {
            e.stopPropagation();
            const id = addAsset({
                levelId: activeLevelId,
                position: world,
                rotation: 0,
                scale: 1,
                assetId: 'builtin-table',
                label: 'Studio Table',
            });
            select([{ id, kind: 'asset' }]);
            return;
        }
        if (planTool === 'measure') {
            e.stopPropagation();
            setMeasurePts((pts) => {
                if (pts.length >= 2)
                    return [world];
                return [...pts, world];
            });
            return;
        }
        if (planTool === 'door' || planTool === 'window') {
            e.stopPropagation();
            const wallsOnLevel = document.walls.filter((w) => w.levelId === activeLevelId);
            const hit = findWallForOpening(wallsOnLevel, world);
            if (!hit)
                return;
            const wallLen = dist2(hit.wall.start, hit.wall.end);
            const isWindow = planTool === 'window';
            const width = isWindow ? 1.2 : 0.9;
            const margin = width / 2 + 0.06;
            if (wallLen < width + 0.12)
                return;
            const offset = Math.max(margin, Math.min(wallLen - margin, hit.offset));
            const openingId = addOpening({
                wallId: hit.wall.id,
                kind: isWindow ? 'window' : 'door',
                offset,
                width,
                height: isWindow ? 1.2 : 2.1,
                sillHeight: isWindow ? 0.9 : 0,
            });
            select([{ id: openingId, kind: 'opening' }], true);
            return;
        }
        if (planTool === 'select' && e.target === e.currentTarget) {
            clearSelection();
        }
    };
    const queueDrag = (e, state) => {
        e.stopPropagation();
        pendingDragRef.current = { sx: e.clientX, sy: e.clientY, state };
    };
    const onCanvasDoubleClick = (e) => {
        if (planTool === 'room' && roomPoints.length >= 3) {
            e.stopPropagation();
            finishRoom();
        }
    };
    const onPointerMove = (e) => {
        const pending = pendingDragRef.current;
        if (pending && !dragRef.current) {
            const moved = Math.hypot(e.clientX - pending.sx, e.clientY - pending.sy);
            if (moved > 4) {
                dragRef.current = pending.state;
                svgRef.current?.setPointerCapture(pending.state.pointerId);
                pendingDragRef.current = null;
            }
        }
        const d = dragRef.current;
        const worldHover = worldFromEvent(e.clientX, e.clientY);
        setCursorWorld(worldHover);
        const drafting = !d &&
            ((planTool === 'wall' && wallDraftStart) ||
                (planTool === 'beam' && beamDraftStart) ||
                (planTool === 'room' && roomPoints.length > 0) ||
                (planTool === 'measure' && measurePts.length === 1));
        if (drafting && !draftDimsEditing)
            setWallCursor(worldHover);
        if (!d)
            return;
        if (d.kind === 'pan') {
            setPan({
                x: d.px + (e.clientX - d.sx),
                y: d.py + (e.clientY - d.sy),
            });
            return;
        }
        const world = worldFromEvent(e.clientX, e.clientY);
        const next = { ...previewRef.current, walls: { ...previewRef.current.walls } };
        if (d.kind === 'wallEnd') {
            const wall = document.walls.find((w) => w.id === d.wallId);
            if (!wall)
                return;
            const patch = {
                ...(next.walls[d.wallId] ?? {
                    start: wall.start,
                    end: wall.end,
                }),
            };
            if (d.end === 'start')
                patch.start = world;
            else
                patch.end = world;
            next.walls[d.wallId] = patch;
            setPreview({ ...next, shapes: previewRef.current.shapes, members: previewRef.current.members, assets: previewRef.current.assets, stairs: previewRef.current.stairs });
            return;
        }
        if (d.kind === 'shapeVertex') {
            const shape = document.shapes.find((s) => s.id === d.shapeId);
            if (!shape)
                return;
            const base = previewRef.current.shapes[d.shapeId]?.points ?? shape.points.map((p) => ({ ...p }));
            const points = base.map((p, i) => (i === d.index ? world : p));
            setPreview({
                ...previewRef.current,
                shapes: { ...previewRef.current.shapes, [d.shapeId]: { points } },
                walls: { ...previewRef.current.walls, ...loopWallPreview(document.walls, d.shapeId, points) },
            });
            return;
        }
        if (d.kind === 'moveWall') {
            const delta = { x: world.x - d.grab.x, y: world.y - d.grab.y };
            next.walls[d.wallId] = {
                start: { x: d.start0.x + delta.x, y: d.start0.y + delta.y },
                end: { x: d.end0.x + delta.x, y: d.end0.y + delta.y },
            };
            setPreview({
                ...previewRef.current,
                walls: { ...previewRef.current.walls, ...next.walls },
            });
            return;
        }
        if (d.kind === 'moveShape') {
            const delta = { x: world.x - d.grab.x, y: world.y - d.grab.y };
            const points = d.points0.map((p) => ({ x: p.x + delta.x, y: p.y + delta.y }));
            setPreview({
                ...previewRef.current,
                shapes: { ...previewRef.current.shapes, [d.shapeId]: { points } },
                walls: { ...previewRef.current.walls, ...loopWallPreview(document.walls, d.shapeId, points) },
            });
            return;
        }
        if (d.kind === 'moveColumn') {
            setPreview({
                ...previewRef.current,
                members: {
                    ...previewRef.current.members,
                    [d.memberId]: { start: world, end: world },
                },
            });
            return;
        }
        if (d.kind === 'moveAsset') {
            setPreview({
                ...previewRef.current,
                assets: {
                    ...previewRef.current.assets,
                    [d.assetId]: { position: world },
                },
            });
            return;
        }
        if (d.kind === 'moveStair') {
            setPreview({
                ...previewRef.current,
                stairs: {
                    ...previewRef.current.stairs,
                    [d.stairId]: { origin: world },
                },
            });
        }
    };
    const onPointerUp = (e) => {
        pendingDragRef.current = null;
        const d = dragRef.current;
        if (d && d.kind !== 'pan') {
            commitPreview();
        }
        dragRef.current = null;
        try {
            svgRef.current?.releasePointerCapture(e.pointerId);
        }
        catch {
            /* ignore */
        }
    };
    const onWheel = useCallback((e) => {
        e.preventDefault();
        setScale((s) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, s - e.deltaY * 0.08)));
    }, []);
    const pick = (kind, id, multi) => {
        if (planTool !== 'select')
            return;
        if (multi)
            toggleSelect({ id, kind });
        else
            select([{ id, kind }]);
    };
    const beginDrag = (e, state) => {
        const next = { ...state, pointerId: e.pointerId };
        dragRef.current = next;
        svgRef.current?.setPointerCapture(e.pointerId);
    };
    const startWallEndDrag = (e, wallId, end) => {
        if (planTool !== 'select')
            return;
        e.stopPropagation();
        beginDrag(e, { kind: 'wallEnd', wallId, end, pointerId: e.pointerId });
    };
    const startShapeVertexDrag = (e, shapeId, index) => {
        if (planTool !== 'select')
            return;
        e.stopPropagation();
        beginDrag(e, { kind: 'shapeVertex', shapeId, index, pointerId: e.pointerId });
    };
    const startMoveWall = (e, wall) => {
        if (planTool !== 'select' || !isSelected(selection, wall.id, 'wall') || !e.altKey)
            return;
        const grab = worldFromEvent(e.clientX, e.clientY);
        queueDrag(e, {
            kind: 'moveWall',
            wallId: wall.id,
            grab,
            start0: { ...wall.start },
            end0: { ...wall.end },
            pointerId: e.pointerId,
        });
    };
    const startMoveShape = (e, shapeId, points) => {
        if (planTool !== 'select' || !isSelected(selection, shapeId, 'shape') || !e.altKey)
            return;
        const grab = worldFromEvent(e.clientX, e.clientY);
        queueDrag(e, {
            kind: 'moveShape',
            shapeId,
            grab,
            points0: points.map((p) => ({ ...p })),
            pointerId: e.pointerId,
        });
    };
    const startMoveColumn = (e, memberId, start) => {
        if (planTool !== 'select' || !isSelected(selection, memberId, 'structuralMember'))
            return;
        queueDrag(e, {
            kind: 'moveColumn',
            memberId,
            grab: worldFromEvent(e.clientX, e.clientY),
            start0: { ...start },
            pointerId: e.pointerId,
        });
    };
    const startMoveAsset = (e, assetId, pos) => {
        if (planTool !== 'select' || !isSelected(selection, assetId, 'asset'))
            return;
        queueDrag(e, {
            kind: 'moveAsset',
            assetId,
            grab: worldFromEvent(e.clientX, e.clientY),
            pos0: { ...pos },
            pointerId: e.pointerId,
        });
    };
    const startMoveStair = (e, stairId, origin) => {
        if (planTool !== 'select' || !isSelected(selection, stairId, 'stair'))
            return;
        queueDrag(e, {
            kind: 'moveStair',
            stairId,
            grab: worldFromEvent(e.clientX, e.clientY),
            origin0: { ...origin },
            pointerId: e.pointerId,
        });
    };
    const membersToDraw = showStructural ? visibleMembers : [];
    const roofOutlines = showRoofOverhang
        ? document.roofs.filter((r) => r.levelId === activeLevelId)
        : [];
    const cursorClass = planTool === 'select' ? 'plan-cursor-select' : 'plan-cursor-draw';
    const draftSegment = resolveDraftSegment(planTool, wallDraftStart, beamDraftStart, roomPoints, measurePts, wallCursor);
    const draftDeltaX = draftSegment
        ? Math.abs(draftSegment.end.x - draftSegment.start.x)
        : 0;
    const draftDeltaY = draftSegment
        ? Math.abs(draftSegment.end.y - draftSegment.start.y)
        : 0;
    const draftLength = draftSegment ? dist2(draftSegment.start, draftSegment.end) : 0;
    const draftStroke = planTool === 'room'
        ? '#38bdf8'
        : planTool === 'beam'
            ? 'var(--member-beam)'
            : planTool === 'measure'
                ? '#8b4513'
                : '#8b4513';
    return (_jsxs("div", { className: "view-panel", children: [_jsxs("div", { ref: hostRef, className: "plan-view-host", children: [draftSegment && (_jsx(PlanDraftDimensionBar, { ref: draftBarRef, units: units, segment: draftSegment, onPreviewEnd: previewDraftEnd, onCommitEnd: commitDraftPoint, onEditingChange: setDraftDimsEditing })), _jsxs("svg", { ref: svgRef, className: `plan-svg ${cursorClass}`, viewBox: `0 0 ${viewW} ${viewH}`, preserveAspectRatio: "none", onPointerDown: onCanvasPointerDown, onPointerMove: onPointerMove, onPointerUp: onPointerUp, onDoubleClick: onCanvasDoubleClick, onContextMenu: onCanvasContextMenu, onWheel: onWheel, children: [_jsx("rect", { width: viewW, height: viewH, fill: "var(--plan-bg)" }), gridLines.map((l, i) => (_jsx("line", { x1: l.x1, y1: l.y1, x2: l.x2, y2: l.y2, stroke: l.major ? 'var(--grid-major)' : 'var(--grid-minor)', strokeWidth: l.major ? 1 : 0.5 }, i))), showAxisGuides && (_jsxs(_Fragment, { children: [_jsx("line", { x1: worldToScreen({ x: 0, y: -20 }, pan, scale, viewH).x, y1: worldToScreen({ x: 0, y: -20 }, pan, scale, viewH).y, x2: worldToScreen({ x: 0, y: 20 }, pan, scale, viewH).x, y2: worldToScreen({ x: 0, y: 20 }, pan, scale, viewH).y, stroke: "var(--axis-y)", strokeWidth: 1.5, strokeDasharray: "6 4" }), _jsx("line", { x1: worldToScreen({ x: -20, y: 0 }, pan, scale, viewH).x, y1: worldToScreen({ x: -20, y: 0 }, pan, scale, viewH).y, x2: worldToScreen({ x: 20, y: 0 }, pan, scale, viewH).x, y2: worldToScreen({ x: 20, y: 0 }, pan, scale, viewH).y, stroke: "var(--axis-x)", strokeWidth: 1.5, strokeDasharray: "6 4" }), _jsx("text", { x: worldToScreen({ x: 0, y: -18 }, pan, scale, viewH).x, y: worldToScreen({ x: 0, y: -18 }, pan, scale, viewH).y, className: "axis-label", textAnchor: "middle", children: "Y-AXIS 0.00" })] })), roofOutlines.map((roof) => (_jsx("polygon", { pointerEvents: "none", points: roof.points.map((p) => toScreen(p)).map((p) => `${p.x},${p.y}`).join(' '), fill: "none", stroke: "#b88a5a", strokeWidth: 1, strokeDasharray: "5 4" }, roof.id))), visibleShapes.map((shape) => {
                                const pts = shape.points
                                    .map((p) => toScreen(p))
                                    .map((p) => `${p.x},${p.y}`)
                                    .join(' ');
                                const sel = isSelected(selection, shape.id, 'shape');
                                const centroid = {
                                    x: shape.points.reduce((s, p) => s + p.x, 0) / shape.points.length,
                                    y: shape.points.reduce((s, p) => s + p.y, 0) / shape.points.length,
                                };
                                return (_jsxs("g", { children: [_jsx("polygon", { points: pts, fill: sel ? 'var(--sel-fill)' : 'var(--room-fill)', stroke: sel ? 'var(--sel-stroke)' : 'var(--room-stroke)', strokeWidth: sel ? 2 : 1, onPointerDown: (e) => startMoveShape(e, shape.id, shape.points), onClick: (e) => {
                                                e.stopPropagation();
                                                pick('shape', shape.id, e.ctrlKey || e.metaKey);
                                            } }), _jsx("text", { x: toScreen(centroid).x, y: toScreen(centroid).y, className: "plan-label", textAnchor: "middle", dominantBaseline: "middle", pointerEvents: "none", children: shape.name }), sel && planTool === 'select' &&
                                            shape.points.map((p, i) => {
                                                const s = toScreen(p);
                                                return (_jsx("circle", { cx: s.x, cy: s.y, r: 6, className: "edit-handle", onPointerDown: (e) => startShapeVertexDrag(e, shape.id, i) }, i));
                                            })] }, shape.id));
                            }), visibleWalls.map((wall) => {
                                const wallOpenings = document.openings.filter((o) => o.wallId === wall.id);
                                const polys = buildWallPlanStripPolygons(wall, wallOpenings);
                                const sel = isSelected(selection, wall.id, 'wall');
                                const len = dist2(wall.start, wall.end);
                                const mid = mid2(wall.start, wall.end);
                                const midS = toScreen(mid);
                                const startS = toScreen(wall.start);
                                const endS = toScreen(wall.end);
                                return (_jsxs("g", { children: [polys.map((poly, pi) => {
                                            const pts = poly.map((p) => toScreen(p));
                                            return (_jsx("polygon", { points: pts.map((p) => `${p.x},${p.y}`).join(' '), fill: sel ? 'var(--sel-wall)' : 'var(--wall-fill)', stroke: sel ? 'var(--sel-stroke)' : 'var(--wall-stroke)', strokeWidth: sel ? 2 : 1, onPointerDown: (e) => startMoveWall(e, wall), onClick: (e) => {
                                                    e.stopPropagation();
                                                    pick('wall', wall.id, e.ctrlKey || e.metaKey);
                                                } }, pi));
                                        }), showDimensions && !(wall.roomId && len < 0.85) && (_jsx("text", { x: midS.x, y: midS.y - 6, className: "dim-label", textAnchor: "middle", pointerEvents: "none", children: formatLength(len, units, 2) })), sel && planTool === 'select' && (_jsxs(_Fragment, { children: [_jsx("circle", { cx: startS.x, cy: startS.y, r: 6, className: "edit-handle", onPointerDown: (e) => startWallEndDrag(e, wall.id, 'start') }), _jsx("circle", { cx: endS.x, cy: endS.y, r: 6, className: "edit-handle", onPointerDown: (e) => startWallEndDrag(e, wall.id, 'end') })] }))] }, wall.id));
                            }), visibleWalls.flatMap((wall) => {
                                const wallOpenings = document.openings.filter((o) => o.wallId === wall.id);
                                const frame = (() => {
                                    const wx = wall.end.x - wall.start.x;
                                    const wy = wall.end.y - wall.start.y;
                                    const len = Math.hypot(wx, wy);
                                    if (len < 1e-6)
                                        return null;
                                    const ux = wx / len;
                                    const uy = wy / len;
                                    const nx = -uy;
                                    const ny = ux;
                                    const halfT = wall.thickness / 2;
                                    return {
                                        halfT,
                                        at: (along, perp) => ({
                                            x: wall.start.x + ux * along + nx * perp,
                                            y: wall.start.y + uy * along + ny * perp,
                                        }),
                                    };
                                })();
                                const pickOpening = (e, id) => {
                                    e.stopPropagation();
                                    pick('opening', id, e.ctrlKey || e.metaKey);
                                };
                                return wallOpenings.map((op) => {
                                    const opSel = isSelected(selection, op.id, 'opening');
                                    if (op.kind === 'door') {
                                        const symbol = buildDoorPlanSymbol(wall, op);
                                        if (!symbol)
                                            return null;
                                        const stroke = opSel ? '#3b82f6' : '#8b4513';
                                        const hingeS = toScreen(symbol.hinge);
                                        const jambS = toScreen(symbol.jamb);
                                        const leafS = toScreen(symbol.leafEnd);
                                        const hitS = symbol.hitArea.map((p) => toScreen(p));
                                        const arcR = op.width * scale;
                                        const arcPath = doorSwingArcPath(hingeS, jambS, leafS, arcR);
                                        return (_jsxs("g", { children: [_jsx("polygon", { points: hitS.map((p) => `${p.x},${p.y}`).join(' '), fill: "transparent", stroke: "none", className: "plan-opening-hit", onClick: (e) => pickOpening(e, op.id) }), _jsx("path", { d: arcPath, fill: "none", stroke: stroke, strokeWidth: 1.5, strokeDasharray: "5 4", pointerEvents: "none" }), _jsx("line", { x1: hingeS.x, y1: hingeS.y, x2: leafS.x, y2: leafS.y, stroke: stroke, strokeWidth: 2, pointerEvents: "none" })] }, op.id));
                                    }
                                    if (op.kind === 'window') {
                                        if (!frame)
                                            return null;
                                        const { at, halfT } = frame;
                                        const winPts = [
                                            at(op.offset, -halfT),
                                            at(op.offset + op.width, -halfT),
                                            at(op.offset + op.width, halfT),
                                            at(op.offset, halfT),
                                        ].map((p) => toScreen(p));
                                        const a = winPts[0];
                                        const b = winPts[1];
                                        const c = winPts[2];
                                        const d = winPts[3];
                                        const stroke = opSel ? '#3b82f6' : '#5b9bd5';
                                        return (_jsxs("g", { children: [_jsx("polygon", { points: winPts.map((p) => `${p.x},${p.y}`).join(' '), fill: "rgba(91, 155, 213, 0.22)", stroke: stroke, strokeWidth: 1.5, className: "plan-opening-hit", onClick: (e) => pickOpening(e, op.id) }), _jsx("line", { x1: (a.x + c.x) / 2, y1: (a.y + c.y) / 2, x2: (b.x + d.x) / 2, y2: (b.y + d.y) / 2, stroke: stroke, strokeWidth: 1, pointerEvents: "none" }), _jsx("line", { x1: (a.x + b.x) / 2, y1: (a.y + b.y) / 2, x2: (c.x + d.x) / 2, y2: (c.y + d.y) / 2, stroke: stroke, strokeWidth: 1, pointerEvents: "none" })] }, op.id));
                                    }
                                    return null;
                                });
                            }), membersToDraw.map((m) => {
                                const sel = isSelected(selection, m.id, 'structuralMember');
                                if (m.kind === 'column') {
                                    const c = toScreen(m.start);
                                    const w = m.width * scale;
                                    const h = m.depth * scale;
                                    return (_jsx("rect", { x: c.x - w / 2, y: c.y - h / 2, width: w, height: h, fill: sel ? 'var(--sel-member)' : 'var(--member-fill)', stroke: sel ? 'var(--sel-stroke)' : '#374151', onPointerDown: (e) => startMoveColumn(e, m.id, m.start), onClick: (e) => {
                                            e.stopPropagation();
                                            pick('structuralMember', m.id, e.ctrlKey || e.metaKey);
                                        } }, m.id));
                                }
                                const a = toScreen(m.start);
                                const b = toScreen(m.end);
                                return (_jsx("line", { x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke: sel ? 'var(--sel-stroke)' : 'var(--member-beam)', strokeWidth: Math.max(4, m.width * scale), onClick: (e) => {
                                        e.stopPropagation();
                                        pick('structuralMember', m.id, e.ctrlKey || e.metaKey);
                                    } }, m.id));
                            }), visibleStairs.map((st) => {
                                const o = toScreen(st.origin);
                                const sel = isSelected(selection, st.id, 'stair');
                                return (_jsx("rect", { x: o.x, y: o.y, width: st.run * scale, height: st.width * scale, fill: sel ? 'var(--sel-fill)' : 'var(--stair-fill)', stroke: sel ? 'var(--sel-stroke)' : '#b45309', onPointerDown: (e) => startMoveStair(e, st.id, st.origin), onClick: (e) => {
                                        e.stopPropagation();
                                        pick('stair', st.id, e.ctrlKey || e.metaKey);
                                    } }, st.id));
                            }), visibleAssets.map((a) => {
                                const p = toScreen(a.position);
                                const sel = isSelected(selection, a.id, 'asset');
                                return (_jsx("circle", { cx: p.x, cy: p.y, r: 8, fill: sel ? 'var(--sel-stroke)' : '#6366f1', onPointerDown: (e) => startMoveAsset(e, a.id, a.position), onClick: (e) => {
                                        e.stopPropagation();
                                        pick('asset', a.id, e.ctrlKey || e.metaKey);
                                    } }, a.id));
                            }), planTool === 'room' && roomShapesOpen && roomShapePreset && cursorWorld && (_jsx("polygon", { pointerEvents: "none", points: placeRoomShape(roomShapePreset, cursorWorld)
                                    .map((p) => toScreen(p))
                                    .map((p) => `${p.x},${p.y}`)
                                    .join(' '), fill: "rgba(139, 69, 19, 0.14)", stroke: "#2c2419", strokeWidth: Math.max(2, DEFAULT_ROOM_WALL_THICKNESS * scale), strokeLinejoin: "round" })), roomPoints.length > 0 && (_jsxs("g", { pointerEvents: "none", children: [_jsx("polyline", { points: roomPoints
                                            .map((p) => toScreen(p))
                                            .map((p) => `${p.x},${p.y}`)
                                            .join(' '), fill: "rgba(56, 189, 248, 0.15)", stroke: "#38bdf8", strokeWidth: 2, strokeDasharray: "4 3" }), roomPoints.map((p, i) => {
                                        const s = toScreen(p);
                                        return _jsx("circle", { cx: s.x, cy: s.y, r: 4, fill: "#38bdf8" }, i);
                                    }), roomPoints.length >= 3 && wallCursor && (_jsx("line", { x1: toScreen(roomPoints[0]).x, y1: toScreen(roomPoints[0]).y, x2: toScreen(wallCursor).x, y2: toScreen(wallCursor).y, stroke: "#38bdf8", strokeWidth: 1, strokeDasharray: "3 5", opacity: 0.55 }))] })), draftSegment && (_jsxs("g", { pointerEvents: "none", className: "draft-preview-glyphs", children: [draftDeltaX > 0.02 && draftDeltaY > 0.02 && (_jsx(_Fragment, { children: (() => {
                                            const corner = { x: draftSegment.end.x, y: draftSegment.start.y };
                                            const s0 = toScreen(draftSegment.start);
                                            const sc = toScreen(corner);
                                            const s1 = toScreen(draftSegment.end);
                                            return (_jsxs(_Fragment, { children: [_jsx("line", { x1: s0.x, y1: s0.y, x2: sc.x, y2: sc.y, stroke: "var(--axis-x)", strokeWidth: 1, strokeDasharray: "4 4", opacity: 0.75 }), _jsx("line", { x1: sc.x, y1: sc.y, x2: s1.x, y2: s1.y, stroke: "var(--axis-y)", strokeWidth: 1, strokeDasharray: "4 4", opacity: 0.75 })] }));
                                        })() })), _jsx("line", { x1: toScreen(draftSegment.start).x, y1: toScreen(draftSegment.start).y, x2: toScreen(draftSegment.end).x, y2: toScreen(draftSegment.end).y, stroke: draftStroke, strokeWidth: planTool === 'beam' ? 4 : 2, strokeDasharray: planTool === 'wall' || planTool === 'beam' ? '6 4' : '4 3' }), showDimensions && draftLength >= 0.1 && (_jsx("text", { x: (toScreen(draftSegment.start).x + toScreen(draftSegment.end).x) / 2, y: (toScreen(draftSegment.start).y + toScreen(draftSegment.end).y) / 2 - 8, className: "dim-label", textAnchor: "middle", children: formatLength(draftLength, units, 2) }))] })), measurePts.length === 2 && (_jsxs("g", { pointerEvents: "none", children: [_jsx("line", { x1: toScreen(measurePts[0]).x, y1: toScreen(measurePts[0]).y, x2: toScreen(measurePts[1]).x, y2: toScreen(measurePts[1]).y, stroke: "#8b4513", strokeWidth: 2 }), _jsx("text", { x: (toScreen(measurePts[0]).x + toScreen(measurePts[1]).x) / 2, y: (toScreen(measurePts[0]).y + toScreen(measurePts[1]).y) / 2 - 6, className: "dim-label", textAnchor: "middle", children: formatLength(dist2(measurePts[0], measurePts[1]), units) })] }))] })] }), _jsxs("div", { className: "plan-statusbar", children: [_jsxs("span", { children: ["Camera zoom ", zoomPercent, "%"] }), _jsxs("span", { children: ["Snap ", metersToDisplay(gridSize, units).toFixed(2), " ", unitLabel(units)] })] })] }));
}
