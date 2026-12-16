import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
import { PointerLockControls } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
const MOVE_SPEED = 4.2;
const EYE_HEIGHT = 1.65;
const SPAWN = new THREE.Vector3(0, EYE_HEIGHT, 0);
const movement = { forward: false, back: false, left: false, right: false };
function bindMovementKey(code, down) {
    if (code === 'KeyW' || code === 'ArrowUp')
        movement.forward = down;
    if (code === 'KeyS' || code === 'ArrowDown')
        movement.back = down;
    if (code === 'KeyA' || code === 'ArrowLeft')
        movement.left = down;
    if (code === 'KeyD' || code === 'ArrowRight')
        movement.right = down;
}
function MovementDriver({ active }) {
    const { camera } = useThree();
    const dir = useRef(new THREE.Vector3());
    const right = useRef(new THREE.Vector3());
    const deltaMove = useRef(new THREE.Vector3());
    useEffect(() => {
        if (!active)
            return;
        camera.position.copy(SPAWN);
        const lookAt = new THREE.Vector3(1, EYE_HEIGHT, 0);
        camera.lookAt(lookAt);
    }, [active, camera]);
    useEffect(() => {
        if (!active)
            return;
        const onKeyDown = (e) => {
            if (e.code === 'Escape')
                return;
            bindMovementKey(e.code, true);
        };
        const onKeyUp = (e) => bindMovementKey(e.code, false);
        window.addEventListener('keydown', onKeyDown);
        window.addEventListener('keyup', onKeyUp);
        return () => {
            window.removeEventListener('keydown', onKeyDown);
            window.removeEventListener('keyup', onKeyUp);
            movement.forward = movement.back = movement.left = movement.right = false;
        };
    }, [active]);
    useFrame((_, dt) => {
        if (!active)
            return;
        const moving = movement.forward || movement.back || movement.left || movement.right;
        if (!moving)
            return;
        camera.getWorldDirection(dir.current);
        dir.current.y = 0;
        if (dir.current.lengthSq() < 1e-6)
            return;
        dir.current.normalize();
        right.current.set(dir.current.z, 0, -dir.current.x);
        deltaMove.current.set(0, 0, 0);
        if (movement.forward)
            deltaMove.current.add(dir.current);
        if (movement.back)
            deltaMove.current.sub(dir.current);
        if (movement.right)
            deltaMove.current.add(right.current);
        if (movement.left)
            deltaMove.current.sub(right.current);
        if (deltaMove.current.lengthSq() > 0) {
            deltaMove.current.normalize().multiplyScalar(MOVE_SPEED * dt);
            camera.position.add(deltaMove.current);
        }
        camera.position.y = EYE_HEIGHT;
    });
    return null;
}
export function FirstPersonExplorer({ active }) {
    if (!active)
        return null;
    return (_jsxs(_Fragment, { children: [_jsx(MovementDriver, { active: active }), _jsx(PointerLockControls, { makeDefault: true })] }));
}
