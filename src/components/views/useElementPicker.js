import { useCallback } from 'react';
import { useSceneStore } from '../../store/sceneStore';
const KIND_MAP = {
    wall: 'wall',
    opening: 'opening',
    shape: 'shape',
    member: 'structuralMember',
    stair: 'stair',
    roof: 'roof',
    asset: 'asset',
};
export function useElementPicker() {
    const select = useSceneStore((s) => s.select);
    const toggleSelect = useSceneStore((s) => s.toggleSelect);
    return useCallback((e) => {
        e.stopPropagation();
        let obj = e.object;
        while (obj) {
            const id = obj.userData?.pickId;
            const kindKey = obj.userData?.pickKind;
            const kind = kindKey ? KIND_MAP[kindKey] : undefined;
            if (id && kind) {
                const multi = e.nativeEvent.ctrlKey || e.nativeEvent.metaKey;
                if (multi)
                    toggleSelect({ id, kind });
                else
                    select([{ id, kind }]);
                return;
            }
            obj = obj.parent;
        }
    }, [select, toggleSelect]);
}
