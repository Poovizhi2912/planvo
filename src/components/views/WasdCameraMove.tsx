import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { useUiStore } from '../../store/uiStore'
import { getKeyboardNavSurface, isTypingTarget, isWasdCode } from './keyboardNav'

const movement = { forward: false, back: false, left: false, right: false }

function bindMovementKey(code: string, down: boolean) {
  if (code === 'KeyW' || code === 'ArrowUp') movement.forward = down
  else if (code === 'KeyS' || code === 'ArrowDown') movement.back = down
  else if (code === 'KeyA' || code === 'ArrowLeft') movement.left = down
  else if (code === 'KeyD' || code === 'ArrowRight') movement.right = down
}

function horizontalBasis(camera: THREE.Camera, forward: THREE.Vector3, right: THREE.Vector3) {
  camera.getWorldDirection(forward)
  forward.y = 0
  if (forward.lengthSq() > 1e-6) {
    forward.normalize()
    right.set(forward.z, 0, -forward.x)
    return
  }

  right.setFromMatrixColumn(camera.matrixWorld, 0)
  forward.setFromMatrixColumn(camera.matrixWorld, 1)
  right.y = 0
  forward.y = 0
  if (right.lengthSq() < 1e-8) right.set(1, 0, 0)
  else right.normalize()
  if (forward.lengthSq() < 1e-8) forward.set(0, 0, -1)
  else forward.normalize()
}

type OrbitTarget = { target: THREE.Vector3 }

/** Slides the orbit camera with WASD / arrows. Mouse orbit stays available. */
export function WasdCameraMove() {
  const camera = useThree((s) => s.camera)
  const controls = useThree((s) => s.controls) as OrbitTarget | null
  const forward = useRef(new THREE.Vector3())
  const right = useRef(new THREE.Vector3())
  const delta = useRef(new THREE.Vector3())

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target) || e.metaKey || e.ctrlKey || e.altKey) return
      if (!isWasdCode(e.code)) return
      e.preventDefault()
      bindMovementKey(e.code, true)
    }
    const onKeyUp = (e: KeyboardEvent) => bindMovementKey(e.code, false)
    const clear = () => {
      movement.forward = movement.back = movement.left = movement.right = false
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', clear)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', clear)
      clear()
    }
  }, [])

  useFrame((_, dt) => {
    const moving = movement.forward || movement.back || movement.left || movement.right
    if (!moving || !controls?.target) return

    const viewMode = useUiStore.getState().viewMode
    const surface = getKeyboardNavSurface()
    const active = surface === '3d' || (surface == null && viewMode === '3d')
    if (!active) return

    horizontalBasis(camera, forward.current, right.current)
    delta.current.set(0, 0, 0)
    if (movement.forward) delta.current.add(forward.current)
    if (movement.back) delta.current.sub(forward.current)
    if (movement.right) delta.current.add(right.current)
    if (movement.left) delta.current.sub(right.current)
    if (delta.current.lengthSq() === 0) return

    delta.current.normalize()
    let speed: number
    if ((camera as THREE.OrthographicCamera).isOrthographicCamera) {
      const zoom = (camera as THREE.OrthographicCamera).zoom || 1
      speed = Math.max(3, 220 / zoom)
    } else {
      speed = Math.max(3.5, camera.position.distanceTo(controls.target) * 0.55)
    }
    delta.current.multiplyScalar(Math.min(dt, 0.05) * speed)
    camera.position.add(delta.current)
    controls.target.add(delta.current)
  })

  return null
}
