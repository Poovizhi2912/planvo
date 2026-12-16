import * as THREE from 'three'
import type { Vec2 } from '../model/types'

/**
 * Closed plan polygon as a slab whose bottom sits on `baseY`.
 * Plan X/Y map to world X/Z, the same way walls do, so the floor lies under the room.
 */
export function createFootprintGeometry(
  points: Vec2[],
  thickness: number,
  baseY: number,
): THREE.BufferGeometry | null {
  if (points.length < 3) return null
  const shape = new THREE.Shape()
  shape.moveTo(points[0].x, points[0].y)
  for (let i = 1; i < points.length; i++) shape.lineTo(points[i].x, points[i].y)
  shape.closePath()

  const depth = Math.max(0.02, thickness)
  const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false })
  // Extrusion is +Z. +90° X turns plan Y into +Z and thickness downward; lift so the bottom is on the grid.
  geometry.rotateX(Math.PI / 2)
  geometry.translate(0, baseY + depth, 0)
  geometry.computeVertexNormals()
  return geometry
}
