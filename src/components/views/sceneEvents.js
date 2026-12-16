import { events as createPointerEvents, } from '@react-three/fiber';
import * as THREE from 'three';
export const PICK_PRIORITY = {
    wall: 100,
    opening: 96,
    member: 90,
    asset: 85,
    stair: 80,
    roof: 70,
    shape: 15,
};
export function assignPickMetadata(obj, kind, id) {
    obj.userData.pickable = true;
    obj.userData.pickKind = kind;
    obj.userData.pickId = id;
    obj.userData.pickPriority = PICK_PRIORITY[kind];
}
export function setNonPickable(obj) {
    obj.userData.pickable = false;
    obj.raycast = () => undefined;
}
/** Prefer structural shells over floor slabs; ignore decorative helpers. */
export function createSceneEventManager(store) {
    const base = createPointerEvents(store);
    return {
        ...base,
        compute(event, state, previous) {
            base.compute?.(event, state, previous);
        },
        filter(items, state) {
            const usable = items.filter((hit) => hit.object.userData?.pickable !== false);
            usable.sort((a, b) => {
                const pa = a.object.userData?.pickPriority ?? 0;
                const pb = b.object.userData?.pickPriority ?? 0;
                if (pb !== pa)
                    return pb - pa;
                return a.distance - b.distance;
            });
            return base.filter ? base.filter(usable, state) : usable;
        },
    };
}
