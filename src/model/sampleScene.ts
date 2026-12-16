import type { SceneDocument } from './types'
import { SCENE_SCHEMA_VERSION } from './types'

const now = new Date().toISOString()

export function createSampleScene(): SceneDocument {
  const groundId = 'level-ground'
  const upperId = 'level-upper'

  return {
    schemaVersion: SCENE_SCHEMA_VERSION,
    units: 'meters',
    metadata: {
      name: 'Kestrel Pavilion – Rev 4',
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
      {
        id: upperId,
        name: 'Level 2',
        elevation: 3.2,
        height: 3,
        visible: true,
      },
    ],
    walls: [
      {
        id: 'wall-n',
        levelId: groundId,
        start: { x: 0, y: 0 },
        end: { x: 12, y: 0 },
        thickness: 0.2,
        height: 3.2,
        name: 'North wall',
      },
      {
        id: 'wall-e',
        levelId: groundId,
        start: { x: 12, y: 0 },
        end: { x: 12, y: 8 },
        thickness: 0.2,
        height: 3.2,
      },
      {
        id: 'wall-s',
        levelId: groundId,
        start: { x: 12, y: 8 },
        end: { x: 0, y: 8 },
        thickness: 0.2,
        height: 3.2,
      },
      {
        id: 'wall-w',
        levelId: groundId,
        start: { x: 0, y: 8 },
        end: { x: 0, y: 0 },
        thickness: 0.2,
        height: 3.2,
      },
      {
        id: 'wall-div',
        levelId: groundId,
        start: { x: 7, y: 0 },
        end: { x: 7, y: 5 },
        thickness: 0.15,
        height: 3.2,
        name: 'Partition',
      },
    ],
    shapes: [
      {
        id: 'room-living',
        levelId: groundId,
        points: [
          { x: 0.2, y: 0.2 },
          { x: 6.8, y: 0.2 },
          { x: 6.8, y: 7.8 },
          { x: 0.2, y: 7.8 },
        ],
        name: 'Living',
        kind: 'room',
      },
      {
        id: 'room-office',
        levelId: groundId,
        points: [
          { x: 7.15, y: 0.2 },
          { x: 11.8, y: 0.2 },
          { x: 11.8, y: 4.8 },
          { x: 7.15, y: 4.8 },
        ],
        name: 'Office',
        kind: 'room',
      },
    ],
    structuralMembers: [
      {
        id: 'col-1',
        levelId: groundId,
        kind: 'column',
        start: { x: 3, y: 3 },
        end: { x: 3, y: 3 },
        width: 0.35,
        depth: 0.35,
        name: 'C1',
      },
      {
        id: 'beam-1',
        levelId: groundId,
        kind: 'beam',
        start: { x: 0, y: 4 },
        end: { x: 12, y: 4 },
        width: 0.25,
        depth: 0.4,
        name: 'B1',
      },
    ],
    openings: [
      {
        id: 'door-entry',
        wallId: 'wall-s',
        kind: 'door',
        offset: 5.5,
        width: 1,
        height: 2.1,
        sillHeight: 0,
      },
      {
        id: 'win-n',
        wallId: 'wall-n',
        kind: 'window',
        offset: 2,
        width: 2.4,
        height: 1.2,
        sillHeight: 1,
      },
    ],
    stairs: [
      {
        id: 'stair-main',
        levelId: groundId,
        origin: { x: 9.5, y: 5.2 },
        width: 1.2,
        run: 3.5,
        rise: 3.2,
        steps: 16,
        rotation: 0,
      },
    ],
    roofs: [
      {
        id: 'roof-main',
        levelId: upperId,
        points: [
          { x: -0.5, y: -0.5 },
          { x: 12.5, y: -0.5 },
          { x: 12.5, y: 8.5 },
          { x: -0.5, y: 8.5 },
        ],
        pitch: 25,
        overhang: 0.5,
        thickness: 0.15,
      },
    ],
    assets: [
      {
        id: 'asset-desk',
        levelId: groundId,
        position: { x: 9, y: 2.5 },
        rotation: -Math.PI / 2,
        scale: 1,
        assetId: 'builtin-desk',
        label: 'Desk',
      },
    ],
  }
}