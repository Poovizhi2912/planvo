import { SCENE_SCHEMA_VERSION } from './types';
const now = new Date().toISOString();
/** Blank project: one ground level, no geometry. */
export function createEmptyScene() {
    const groundId = 'level-ground';
    return {
        schemaVersion: SCENE_SCHEMA_VERSION,
        units: 'meters',
        metadata: {
            name: 'Untitled project',
            createdAt: now,
            modifiedAt: now,
        },
        levels: [
            {
                id: groundId,
                name: 'Ground Floor',
                elevation: 0,
                height: 3.2,
                visible: true,
            },
        ],
        walls: [],
        shapes: [],
        structuralMembers: [],
        openings: [],
        stairs: [],
        roofs: [],
        assets: [],
    };
}
