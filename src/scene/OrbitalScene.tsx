import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Environment, Stars } from '@react-three/drei'
import { AdditiveBlending, CatmullRomCurve3, Color, Group, IcosahedronGeometry, MathUtils, Object3D, PerspectiveCamera, TubeGeometry, Vector2, Vector3 } from 'three'
import { EffectComposer as ThreeEffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { VignetteShader } from 'three/addons/shaders/VignetteShader.js'
import type { MutableRefObject } from 'react'
import type { InstancedMesh } from 'three'

type Props = { progress: MutableRefObject<number>; compact: boolean; reducedMotion: boolean; onReady: () => void }
type Asteroid = { x: number; y: number; z: number; size: number; spinX: number; spinY: number; phase: number }
type Fragment = { x: number; y: number; z: number; size: number; spin: number }

function seeded(seed: number) {
  let value = seed >>> 0
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0
    return value / 4294967296
  }
}

function makeAsteroids(): Asteroid[] {
  const random = seeded(45221)
  return Array.from({ length: 180 }, (_, index) => {
    const angle = random() * Math.PI * 2
    const height = (random() - 0.5) * 30
    const radius = 13 + random() * 45
    return {
      x: Math.cos(angle) * radius,
      y: height,
      z: Math.sin(angle) * radius - 10,
      size: 0.055 + random() * (index < 30 ? 0.27 : 0.15),
      spinX: (random() - 0.5) * 0.38,
      spinY: (random() - 0.5) * 0.52,
      phase: random() * Math.PI * 2,
    }
  })
}

function makeFragments(count: number): Fragment[] {
  const random = seeded(87913 + count)
  return Array.from({ length: count }, () => {
    const angle = random() * Math.PI * 2
    const y = (random() - 0.5) * 1.8
    const x = Math.cos(angle)
    const z = Math.sin(angle)
    return { x, y, z, size: 0.08 + random() * 0.36, spin: (random() - 0.5) * 3 }
  })
}

function chapterFrame(progress: number) {
  if (progress < 0.18) return 0.08
  if (progress < 0.45) return 0.30
  if (progress < 0.75) return 0.60
  if (progress < 0.90) return 0.83
  return 0.96
}

function CameraPath({ progress, motion, reducedMotion }: { progress: MutableRefObject<number>; motion: MutableRefObject<number>; reducedMotion: boolean }) {
  const cameraPath = useMemo(() => {
    const curve = new CatmullRomCurve3([
      new Vector3(0, 1.1, 12), new Vector3(3.8, 1.9, 9.2), new Vector3(1.8, 0.2, 6.2),
      new Vector3(-1.9, 0.5, 4.8), new Vector3(-2.3, 2.1, 7.1), new Vector3(0.4, 4.1, 12.8),
      new Vector3(0, 1.5, 19),
    ])
    const lookCurve = new CatmullRomCurve3([
      new Vector3(0, 0, -1), new Vector3(1.8, 0, -1.4), new Vector3(0.8, 0, -0.4),
      new Vector3(-0.5, 0.5, -0.4), new Vector3(0, 0, -0.6), new Vector3(0, 0.4, -1.1),
      new Vector3(0, 0, -2),
    ])
    const samples = 180
    return {
      eye: Array.from({ length: samples + 1 }, (_, index) => curve.getPoint(index / samples)),
      look: Array.from({ length: samples + 1 }, (_, index) => lookCurve.getPoint(index / samples)),
    }
  }, [])
  const current = useRef(0)
  const desiredEye = useMemo(() => new Vector3(), [])
  const desiredLook = useMemo(() => new Vector3(), [])
  const look = useMemo(() => new Vector3(0, 0, -1), [])

  useFrame(({ camera, clock }, delta) => {
    if (!(camera instanceof PerspectiveCamera)) return
    const target = reducedMotion ? chapterFrame(progress.current) : progress.current
    current.current = reducedMotion ? target : MathUtils.damp(current.current, target, 4, delta)
    motion.current = current.current
    const scaled = current.current * (cameraPath.eye.length - 1)
    const index = Math.min(cameraPath.eye.length - 2, Math.floor(scaled))
    const fraction = scaled - index
    desiredEye.copy(cameraPath.eye[index]).lerp(cameraPath.eye[index + 1], fraction)
    desiredLook.copy(cameraPath.look[index]).lerp(cameraPath.look[index + 1], fraction)
    const impactShake = reducedMotion ? 0 : MathUtils.smoothstep(current.current, 0.278, 0.30) * (1 - MathUtils.smoothstep(current.current, 0.31, 0.35))
    const shake = impactShake * 0.09
    desiredEye.x += Math.sin(clock.elapsedTime * 43) * shake
    desiredEye.y += Math.cos(clock.elapsedTime * 51) * shake * 0.62
    camera.position.x = MathUtils.damp(camera.position.x, desiredEye.x, 4, delta)
    camera.position.y = MathUtils.damp(camera.position.y, desiredEye.y, 4, delta)
    camera.position.z = MathUtils.damp(camera.position.z, desiredEye.z, 4, delta)
    look.x = MathUtils.damp(look.x, desiredLook.x, 4, delta)
    look.y = MathUtils.damp(look.y, desiredLook.y, 4, delta)
    look.z = MathUtils.damp(look.z, desiredLook.z, 4, delta)
    camera.lookAt(look)
  })
  return null
}

function AsteroidField({ compact, reducedMotion }: { compact: boolean; reducedMotion: boolean }) {
  const mesh = useRef<InstancedMesh>(null)
  const all = useMemo(makeAsteroids, [])
  const count = compact ? 90 : all.length
  const dummy = useMemo(() => new Object3D(), [])
  useLayoutEffect(() => {
    if (!mesh.current) return
    for (let index = 0; index < count; index++) {
      const item = all[index]
      dummy.position.set(item.x, item.y, item.z)
      dummy.scale.setScalar(item.size)
      dummy.rotation.set(item.phase * 0.18, item.phase, 0)
      dummy.updateMatrix()
      mesh.current.setMatrixAt(index, dummy.matrix)
      mesh.current.setColorAt(index, new Color(index % 5 === 0 ? '#718093' : '#4c596a'))
    }
    mesh.current.instanceMatrix.needsUpdate = true
    if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true
    mesh.current.computeBoundingSphere()
  }, [all, count, dummy])
  useFrame(({ clock }) => {
    if (!mesh.current || reducedMotion) return
    const time = clock.elapsedTime
    for (let index = 0; index < count; index++) {
      const item = all[index]
      dummy.position.set(item.x, item.y + Math.sin(time * 0.18 + item.phase) * 0.12, item.z)
      dummy.scale.setScalar(item.size)
      dummy.rotation.set(item.phase * 0.18 + time * item.spinX, item.phase + time * item.spinY, 0)
      dummy.updateMatrix()
      mesh.current.setMatrixAt(index, dummy.matrix)
    }
    mesh.current.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={mesh} args={[undefined, undefined, count]} frustumCulled={false}><dodecahedronGeometry args={[1, 1]} /><meshStandardMaterial color="#66717d" metalness={0.62} roughness={0.86} /></instancedMesh>
}

function FractureField({ progress, compact }: { progress: MutableRefObject<number>; compact: boolean }) {
  const debrisMesh = useRef<InstancedMesh>(null)
  const sparksMesh = useRef<InstancedMesh>(null)
  const count = compact ? 48 : 96
  const debris = useMemo(() => makeFragments(count), [count])
  const sparks = useMemo(() => makeFragments(count), [count])
  const dummy = useMemo(() => new Object3D(), [])
  useFrame(() => {
    const p = progress.current
    const flight = MathUtils.smoothstep(p, 0.28, 0.47)
    const visible = p > 0.26 && p < 0.83
    if (debrisMesh.current) {
      debrisMesh.current.visible = visible
      for (let index = 0; index < count; index++) {
        const item = debris[index]
        const distance = 0.45 + flight * (1.4 + (index % 8) * 0.32)
        dummy.position.set(2.6 + item.x * distance, -0.9 + item.y * distance + Math.sin(p * 18 + index) * 0.13, -1.8 + item.z * distance)
        dummy.scale.setScalar(item.size * (0.8 + flight * 0.42))
        dummy.rotation.set(item.y * p * 8, item.spin * p * 3, item.x * p * 7)
        dummy.updateMatrix()
        debrisMesh.current.setMatrixAt(index, dummy.matrix)
      }
      debrisMesh.current.instanceMatrix.needsUpdate = true
    }
    if (sparksMesh.current) {
      sparksMesh.current.visible = visible
      for (let index = 0; index < count; index++) {
        const item = sparks[index]
        const distance = 0.25 + flight * (2.4 + (index % 11) * 0.38)
        dummy.position.set(2.5 + item.x * distance, -0.85 + item.y * distance, -1.8 + item.z * distance)
        dummy.scale.setScalar(item.size * (0.10 + flight * 0.16))
        dummy.rotation.set(0, 0, 0)
        dummy.updateMatrix()
        sparksMesh.current.setMatrixAt(index, dummy.matrix)
      }
      sparksMesh.current.instanceMatrix.needsUpdate = true
    }
  })
  return <>
    <instancedMesh ref={debrisMesh} args={[undefined, undefined, count]} frustumCulled={false} visible={false}><dodecahedronGeometry args={[1, 0]} /><meshStandardMaterial color="#8b756e" metalness={0.42} roughness={0.88} /></instancedMesh>
    <instancedMesh ref={sparksMesh} args={[undefined, undefined, count]} frustumCulled={false} visible={false}><icosahedronGeometry args={[1, 0]} /><meshBasicMaterial color="#ff6b32" toneMapped={false} blending={AdditiveBlending} transparent opacity={0.9} depthWrite={false} /></instancedMesh>
  </>
}

function makePlanetGeometry() {
  const geometry = new IcosahedronGeometry(2.72, 5)
  const positions = geometry.attributes.position
  for (let index = 0; index < positions.count; index++) {
    const x = positions.getX(index)
    const y = positions.getY(index)
    const z = positions.getZ(index)
    const noise = Math.sin(x * 9.1 + y * 3.8) * Math.cos(z * 8.4 - y * 4.7)
    const crater = Math.max(0, Math.sin(x * 3.2 + z * 4.3) * Math.cos(y * 4.1))
    const scale = 1 + noise * 0.018 - crater * 0.014
    positions.setXYZ(index, x * scale, y * scale, z * scale)
  }
  geometry.computeVertexNormals()
  return geometry
}

function makeCrackGeometry() {
  const random = seeded(1154)
  return Array.from({ length: 11 }, (_, index) => {
    const start = random() * Math.PI * 2
    const tilt = (random() - 0.5) * 2.0
    const points = Array.from({ length: 6 }, (_, part) => {
      const turn = (part / 5 - 0.5) * (0.35 + random() * 0.7)
      const angle = start + turn + Math.sin(part * 2 + index) * 0.05
      const latitude = tilt + (part / 5 - 0.5) * (0.3 + random() * 0.6)
      const radius = 2.78
      return new Vector3(Math.cos(latitude) * Math.cos(angle) * radius, Math.sin(latitude) * radius, Math.cos(latitude) * Math.sin(angle) * radius)
    })
    return new TubeGeometry(new CatmullRomCurve3(points), 34, 0.014 + random() * 0.012, 4, false)
  })
}
function Planet({ reducedMotion }: { reducedMotion: boolean }) {
  const geometry = useMemo(makePlanetGeometry, [])
  const cracks = useMemo(makeCrackGeometry, [])
  const glow = useRef<{ intensity: number }>(null)
  const magma = useRef<{ intensity: number }>(null)
  useFrame(({ clock }) => {
    const pulse = reducedMotion ? 1 : 0.88 + Math.sin(clock.elapsedTime * 1.6) * 0.12
    if (glow.current) glow.current.intensity = 3.2 * pulse
    if (magma.current) magma.current.intensity = 2.1 * pulse
  })
  return <group position={[2.6, -0.9, -1.8]}>
    <mesh geometry={geometry} castShadow receiveShadow><meshStandardMaterial color="#24282f" metalness={0.36} roughness={0.95} /></mesh>
    <mesh scale={0.95}><sphereGeometry args={[2.72, 30, 24]} /><meshStandardMaterial color="#200c0a" emissive="#ff3009" emissiveIntensity={0.22} roughness={1} /></mesh>
    {cracks.map((crack, index) => <mesh key={index} geometry={crack}><meshBasicMaterial color={index % 3 === 0 ? '#ffb15d' : '#ff3d17'} toneMapped={false} transparent opacity={0.68} blending={AdditiveBlending} /></mesh>)}
    <mesh rotation={[0.18, 0.4, -0.12]}><torusGeometry args={[3.05, 0.025, 5, 100]} /><meshBasicMaterial color="#ff5b2a" toneMapped={false} transparent opacity={0.32} /></mesh>
    <pointLight ref={glow} color="#ff4500" intensity={3.2} distance={9} />
    <pointLight ref={magma} position={[-0.6, 0.4, 2.3]} color="#ff8b38" intensity={2.1} distance={5} />
  </group>
}

function Core({ progress, reducedMotion }: { progress: MutableRefObject<number>; reducedMotion: boolean }) {
  const root = useRef<Group>(null)
  const ringA = useRef<Group>(null)
  const ringB = useRef<Group>(null)
  const modules = useRef<Array<Group | null>>([])
  const moduleOrigins = useMemo(() => [
    { from: [-4.8, 2.8, -1.5], to: [-1.2, 0.9, 0.18], rotation: [0.3, 0.4, -0.2] },
    { from: [4.6, -2.6, 1.1], to: [1.1, -0.78, 0.12], rotation: [-0.3, -0.5, 0.2] },
    { from: [0.2, 4.6, -2.2], to: [0.1, 1.5, -0.14], rotation: [0.1, 0.2, 0.1] },
  ], [])
  useFrame(({ clock }) => {
    const t = reducedMotion ? 0 : clock.elapsedTime
    const rebuild = MathUtils.smoothstep(progress.current, 0.44, 0.73)
    if (root.current) {
      root.current.rotation.y = t * 0.085
      root.current.position.y = reducedMotion ? 0 : Math.sin(t * 0.42) * 0.065
    }
    if (ringA.current) ringA.current.rotation.z = t * 0.17
    if (ringB.current) ringB.current.rotation.x = -t * 0.12
    for (let index = 0; index < modules.current.length; index++) {
      const module = modules.current[index]
      if (!module) continue
      const data = moduleOrigins[index]
      const amount = MathUtils.smoothstep(rebuild, index * 0.12, 0.72 + index * 0.07)
      module.position.set(
        MathUtils.lerp(data.from[0], data.to[0], amount),
        MathUtils.lerp(data.from[1], data.to[1], amount),
        MathUtils.lerp(data.from[2], data.to[2], amount),
      )
      module.rotation.set(data.rotation[0] * (1 - amount), data.rotation[1] * (1 - amount), data.rotation[2] * (1 - amount))
    }
  })
  return <group ref={root} position={[-0.45, 0.3, -0.7]}>
    <group ref={ringA}><mesh><torusGeometry args={[1.86, 0.075, 12, 96]} /><meshStandardMaterial color="#697580" metalness={0.91} roughness={0.24} /></mesh></group>
    <group ref={ringB} rotation={[0.9, 0.12, 0.4]}><mesh><torusGeometry args={[2.25, 0.042, 10, 96]} /><meshStandardMaterial color="#3a4a56" metalness={0.88} roughness={0.29} /></mesh></group>
    <mesh><octahedronGeometry args={[1.16, 2]} /><meshPhysicalMaterial color="#33404a" metalness={0.85} roughness={0.25} clearcoat={0.6} /></mesh>
    <mesh scale={0.61}><icosahedronGeometry args={[1, 2]} /><meshStandardMaterial color="#0b1b21" emissive="#00d8ff" emissiveIntensity={2.4} metalness={0.58} roughness={0.2} /></mesh>
    <mesh scale={0.38}><sphereGeometry args={[1, 24, 24]} /><meshBasicMaterial color="#94f8ff" toneMapped={false} /></mesh>
    <pointLight color="#00d8ff" intensity={4.2} distance={8} />
    {moduleOrigins.map((data, index) => <group key={index} ref={(element) => { modules.current[index] = element }} position={data.from as [number, number, number]}>
      <mesh castShadow><boxGeometry args={[0.86, 1.14, 0.55]} /><meshStandardMaterial color="#29323a" metalness={0.91} roughness={0.22} /></mesh>
      <mesh position={[0, 0, 0.284]}><boxGeometry args={[0.48, 0.06, 0.018]} /><meshBasicMaterial color="#20edff" toneMapped={false} /></mesh>
      <mesh position={[0, -0.42, 0.284]}><boxGeometry args={[0.62, 0.025, 0.018]} /><meshBasicMaterial color="#ff793c" toneMapped={false} /></mesh>
    </group>)}
    <mesh position={[0, -0.01, -0.08]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.055, 0.055, 5.8, 12]} /><meshStandardMaterial color="#74828a" metalness={0.95} roughness={0.18} /></mesh>
  </group>
}

function HologramPanels({ progress, reducedMotion }: { progress: MutableRefObject<number>; reducedMotion: boolean }) {
  const panels = useRef<Array<Group | null>>([])
  const positions = useMemo(() => [[-3.05, 1.25, -0.5], [0.05, 2.05, -0.65], [3.0, 1.15, -0.15]] as const, [])
  useFrame(({ clock }) => {
    const visible = progress.current >= 0.44 && progress.current <= 0.76
    const time = reducedMotion ? 0 : clock.elapsedTime
    for (let index = 0; index < panels.current.length; index++) {
      const panel = panels.current[index]
      if (!panel) continue
      panel.visible = visible
      panel.rotation.y = (index - 1) * -0.12 + Math.sin(time * 0.38 + index) * (reducedMotion ? 0 : 0.025)
      panel.position.y = positions[index][1] + Math.sin(time * 0.65 + index * 1.4) * (reducedMotion ? 0 : 0.045)
    }
  })
  return <>
    {positions.map((position, index) => <group key={index} ref={(element) => { panels.current[index] = element }} position={position}>
      <mesh><boxGeometry args={[1.7, 2.08, 0.055]} /><meshPhysicalMaterial color={index === 1 ? '#12323c' : '#10232b'} metalness={0.62} roughness={0.26} transparent opacity={0.42} clearcoat={0.8} /></mesh>
      <mesh position={[0, 0, 0.035]}><planeGeometry args={[1.62, 2.0]} /><meshBasicMaterial color={index === 2 ? '#ff8a58' : '#52ecf7'} wireframe transparent opacity={0.14} /></mesh>
      <mesh position={[0, 0.79, 0.05]}><boxGeometry args={[1.28, 0.035, 0.025]} /><meshBasicMaterial color={index === 2 ? '#ff8a58' : '#52ecf7'} toneMapped={false} /></mesh>
      <mesh position={[-0.55, -0.82, 0.05]}><boxGeometry args={[0.23, 0.035, 0.025]} /><meshBasicMaterial color="#f3f8f7" toneMapped={false} /></mesh>
      <mesh position={[-0.31, -0.82, 0.05]}><boxGeometry args={[0.21, 0.035, 0.025]} /><meshBasicMaterial color="#74858c" toneMapped={false} /></mesh>
    </group>)}
  </>
}

function ImpactSequence({ progress }: { progress: MutableRefObject<number> }) {
  const asteroid = useRef<Group>(null)
  const shockwave = useRef<Group>(null)
  const shockMaterial = useRef<{ opacity: number }>(null)
  const impactLight = useRef<{ intensity: number }>(null)
  useFrame(() => {
    const p = progress.current
    const approach = MathUtils.smoothstep(p, 0.16, 0.30)
    const depart = MathUtils.smoothstep(p, 0.30, 0.46)
    if (asteroid.current) {
      asteroid.current.visible = p > 0.16 && p < 0.465
      asteroid.current.position.set(MathUtils.lerp(-11, 2.6, approach) - depart * 5, MathUtils.lerp(5.5, -0.8, approach) + depart * 2, MathUtils.lerp(3.3, -1.7, approach) - depart * 4)
      asteroid.current.rotation.set(p * 8, p * 11, p * 5)
    }
    const expansion = MathUtils.smoothstep(p, 0.294, 0.45)
    if (shockwave.current) {
      shockwave.current.visible = p > 0.285 && p < 0.5
      shockwave.current.scale.setScalar(0.18 + expansion * 3.7)
    }
    if (shockMaterial.current) shockMaterial.current.opacity = (1 - expansion) * 0.88
    if (impactLight.current) impactLight.current.intensity = MathUtils.smoothstep(p, 0.284, 0.30) * (1 - MathUtils.smoothstep(p, 0.315, 0.39)) * 45
  })
  return <>
    <group ref={asteroid} visible={false}>
      <mesh castShadow><dodecahedronGeometry args={[0.75, 2]} /><meshStandardMaterial color="#44312b" emissive="#ff4a16" emissiveIntensity={1.25} metalness={0.22} roughness={0.87} /></mesh>
      <mesh position={[-2.15, 0, 0]} rotation={[0, 0, -Math.PI / 2]} scale={[0.33, 5.1, 0.33]}><coneGeometry args={[1, 1, 12, 1, true]} /><meshBasicMaterial color="#ff4b1b" transparent opacity={0.34} side={2} depthWrite={false} blending={AdditiveBlending} /></mesh>
      <pointLight color="#ff5d22" intensity={24} distance={8} />
    </group>
    <group ref={shockwave} visible={false} position={[2.6, -0.9, -1.8]} rotation={[0.3, 0.15, 0.1]}>
      <mesh><torusGeometry args={[1.45, 0.055, 8, 100]} /><meshBasicMaterial ref={shockMaterial} color="#ff6a32" toneMapped={false} transparent opacity={0} blending={AdditiveBlending} depthWrite={false} /></mesh>
      <mesh rotation={[0.3, 0.2, 0]}><torusGeometry args={[1.75, 0.016, 6, 90]} /><meshBasicMaterial color="#ffc07c" toneMapped={false} transparent opacity={0.7} blending={AdditiveBlending} depthWrite={false} /></mesh>
    </group>
    <pointLight ref={impactLight} position={[2.6, -0.9, -1.8]} color="#ff4500" intensity={0} distance={20} />
  </>
}

function ShaderWarmup({ onReady }: { onReady: () => void }) {
  const { gl, scene, camera } = useThree()
  const ready = useRef(onReady)
  ready.current = onReady
  useEffect(() => {
    let active = true
    const frame = requestAnimationFrame(() => {
      gl.compileAsync(scene, camera).catch(() => undefined).then(() => {
        requestAnimationFrame(() => { if (active) ready.current() })
      })
    })
    return () => {
      active = false
      cancelAnimationFrame(frame)
    }
  }, [camera, gl, scene])
  return null
}

export function OrbitalScene({ progress, compact, reducedMotion, onReady }: Props) {
  const motion = useRef(0)
  return <>
    <color attach="background" args={['#030408']} />
    <Stars radius={120} depth={60} count={compact ? 1900 : 3500} factor={4} fade speed={reducedMotion ? 0 : 0.08} />
    <ambientLight intensity={0.18} color="#7893b4" />
    <directionalLight position={[-8, 9, 7]} color="#fff4e6" intensity={3.1} />
    <pointLight position={[-5, 2, -3]} color="#00d8ff" intensity={2.8} distance={19} />
    <Environment preset="city" resolution={compact ? 64 : 128} />
    <CameraPath progress={progress} motion={motion} reducedMotion={reducedMotion} />
    <AsteroidField compact={compact} reducedMotion={reducedMotion} />
    <Planet reducedMotion={reducedMotion} />
    <Core progress={motion} reducedMotion={reducedMotion} />
    <HologramPanels progress={motion} reducedMotion={reducedMotion} />
    <ImpactSequence progress={motion} />
    <FractureField progress={motion} compact={compact} />
    <mesh position={[0, 0, -11]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[6.7, 6.74, 120]} /><meshBasicMaterial color="#328da2" transparent opacity={0.24} side={2} /></mesh>
    <mesh position={[0, 0, -12]} rotation={[-Math.PI / 2, 0, 0]}><torusGeometry args={[7.2, 0.018, 3, 140]} /><meshBasicMaterial color="#ff672f" toneMapped={false} transparent opacity={0.44} /></mesh>
    <ShaderWarmup onReady={onReady} />
  </>
}

export function CinematicPostprocess() {
  const { gl, scene, camera, size, viewport } = useThree()
  const pipeline = useMemo(() => {
    const composer = new ThreeEffectComposer(gl)
    composer.renderTarget1.samples = 0
    composer.renderTarget2.samples = 0
    const render = new RenderPass(scene, camera)
    const bloom = new UnrealBloomPass(new Vector2(512, 512), 1.3, 0.35, 1.0)
    const vignette = new ShaderPass(VignetteShader)
    vignette.uniforms.offset.value = 0.25
    vignette.uniforms.darkness.value = 0.7
    const output = new OutputPass()
    composer.addPass(render)
    composer.addPass(bloom)
    composer.addPass(vignette)
    composer.addPass(output)
    return { composer, bloom, vignette, output }
  }, [camera, gl, scene])
  useEffect(() => {
    pipeline.composer.setPixelRatio(Math.min(viewport.dpr, 1.5))
    pipeline.composer.setSize(size.width, size.height)
  }, [pipeline, size.width, size.height, viewport.dpr])
  useEffect(() => () => {
    pipeline.bloom.dispose()
    pipeline.vignette.dispose()
    pipeline.output.dispose()
    pipeline.composer.dispose()
  }, [pipeline])
  useFrame((_, delta) => pipeline.composer.render(delta), 1)
  return null
}

