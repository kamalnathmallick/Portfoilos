import { Component, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode, RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { Edges, useGLTF } from '@react-three/drei'
import { Box3, BufferGeometry, Float32BufferAttribute, MathUtils, Vector3 } from 'three'
import type { Group, MeshStandardMaterial, SpotLight } from 'three'
import { vehicleZ } from './motion'
import type { MotionState } from './motion'

type Section = [z: number, halfWidth: number, shoulder: number, crown: number, bottom: number]

function hull(rows: Section[]) {
  const vertices = rows.flatMap(([z, width, shoulder, crown, floor]) => [
    -width * 0.82, floor, z,
    -width, shoulder - 0.15, z,
    -width * 0.91, shoulder, z,
    -width * 0.59, crown, z,
    width * 0.59, crown, z,
    width * 0.91, shoulder, z,
    width, shoulder - 0.15, z,
    width * 0.82, floor, z,
  ])
  const indices: number[] = []
  for (let ring = 0; ring < rows.length - 1; ring++) {
    for (let edge = 0; edge < 8; edge++) {
      const a = ring * 8 + edge
      const b = ring * 8 + ((edge + 1) % 8)
      indices.push(a, b, a + 8, b, b + 8, a + 8)
    }
  }
  for (let edge = 1; edge < 7; edge++) {
    const last = (rows.length - 1) * 8
    indices.push(0, edge + 1, edge, last, last + edge, last + edge + 1)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

const spokes = Array.from({ length: 9 }, (_, index) => (index / 9) * Math.PI * 2)
const wheelPositions = [[-1.03, -1.75], [1.03, -1.75], [-1.03, 1.72], [1.03, 1.72]] as const

function Wheel({ side, z, register }: { side: number; z: number; register: (group: Group | null) => void }) {
  return (
    <group position={[side, 0.49, z]}>
      <group ref={register} rotation={[0, 0, Math.PI / 2]}>
        <mesh>
          <cylinderGeometry args={[0.49, 0.49, 0.37, 30, 1]} />
          <meshStandardMaterial color="#151821" roughness={0.72} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.405, 0.082, 9, 36]} />
          <meshStandardMaterial color="#080b11" roughness={0.8} />
        </mesh>
        <mesh position={[0, side * -0.192, 0]}>
          <cylinderGeometry args={[0.355, 0.355, 0.025, 28]} />
          <meshStandardMaterial color="#222e3c" metalness={0.9} roughness={0.34} />
        </mesh>
        {spokes.map((angle) => (
          <mesh key={angle} position={[Math.cos(angle) * 0.217, side * -0.213, Math.sin(angle) * 0.217]} rotation={[0, -angle, 0]}>
            <boxGeometry args={[0.22, 0.027, 0.046]} />
            <meshStandardMaterial color="#707e8c" metalness={0.88} roughness={0.3} />
          </mesh>
        ))}
        <mesh position={[0, side * -0.235, 0]}>
          <cylinderGeometry args={[0.098, 0.098, 0.04, 12]} />
          <meshStandardMaterial color="#121f2b" metalness={0.85} roughness={0.37} />
        </mesh>
      </group>
    </group>
  )
}

function ProceduralInterceptor({ motion }: { motion: RefObject<MotionState> }) {
  const wheels = useRef<(Group | null)[]>([])
  const lamps = useRef<MeshStandardMaterial[]>([])
  const body = useMemo(() => hull([
    [-2.87, 0.98, 0.57, 0.58, 0.25], [-2.46, 1.12, 0.66, 0.76, 0.24],
    [-1.76, 1.24, 0.83, 0.85, 0.32], [-1.0, 1.19, 0.77, 0.86, 0.29],
    [0.35, 1.19, 0.73, 0.84, 0.28], [1.59, 1.27, 0.86, 0.92, 0.32],
    [2.41, 1.22, 0.86, 0.89, 0.26], [2.72, 1.14, 0.78, 0.8, 0.25],
  ]), [])
  const canopy = useMemo(() => hull([
    [-1.32, 0.78, 0.83, 0.86, 0.69], [-0.48, 0.68, 1.24, 1.34, 0.77],
    [0.66, 0.66, 1.28, 1.34, 0.76], [1.63, 0.86, 0.86, 0.9, 0.73],
  ]), [])
  const lastZ = useRef(vehicleZ(0))
  const spin = useRef(0)

  useFrame(() => {
    const progress = motion.current.progress
    const z = vehicleZ(progress)
    spin.current += (lastZ.current - z) / 0.49
    lastZ.current = z
    for (const wheel of wheels.current) if (wheel) wheel.rotation.y = spin.current
    const ignition = MathUtils.smoothstep(progress, 0, 0.035)
    for (const lamp of lamps.current) if (lamp) lamp.emissiveIntensity = 2.4 + ignition * 7.5
  })

  return (
    <>
      <mesh geometry={body}>
        <meshPhysicalMaterial color="#222831" metalness={0.78} roughness={0.27} clearcoat={0.75} clearcoatRoughness={0.11} envMapIntensity={1.6} flatShading side={2} />
        <Edges threshold={24} color="#344455" />
      </mesh>
      <mesh geometry={canopy}>
        <meshPhysicalMaterial color="#0a1220" metalness={0.66} roughness={0.09} clearcoat={1} envMapIntensity={2.1} flatShading side={2} />
        <Edges threshold={24} color="#3d4857" />
      </mesh>

      <mesh position={[0, 0.265, -2.73]}>
        <boxGeometry args={[2.09, 0.083, 0.67]} />
        <meshStandardMaterial color="#181e27" metalness={0.82} roughness={0.34} />
      </mesh>
      <mesh position={[0, 0.402, -2.872]}>
        <boxGeometry args={[1.49, 0.17, 0.032]} />
        <meshStandardMaterial color="#070a0f" metalness={0.62} roughness={0.4} />
      </mesh>
      {[-1, 1].map((side, index) => (
        <group key={side}>
          <group position={[side * 0.61, 0.574, -2.895]} rotation={[0, side * 0.145, side * 0.055]}>
            <mesh>
              <boxGeometry args={[0.82, 0.116, 0.09]} />
              <meshStandardMaterial color="#182632" roughness={0.25} metalness={0.9} />
            </mesh>
            <mesh position={[0, 0.018, -0.052]}>
              <boxGeometry args={[0.76, 0.048, 0.018]} />
              <meshStandardMaterial ref={(material) => { if (material) lamps.current[index] = material }} color="#cdfcff" emissive="#a8f4ff" emissiveIntensity={5} />
            </mesh>
            <mesh position={[side * 0.31, -0.04, -0.053]}>
              <boxGeometry args={[0.14, 0.024, 0.015]} />
              <meshBasicMaterial color={[0.07, 1.85, 2.6]} toneMapped={false} />
            </mesh>
          </group>
          <mesh position={[side * 1.14, 0.45, -0.12]}>
            <boxGeometry args={[0.19, 0.12, 2.16]} />
            <meshStandardMaterial color="#131d26" metalness={0.88} roughness={0.35} />
          </mesh>
          <mesh position={[side * 0.87, 0.886, -0.64]} rotation={[0.05, 0, side * -0.22]}>
            <boxGeometry args={[0.25, 0.09, 0.32]} />
            <meshStandardMaterial color="#39434d" metalness={0.84} roughness={0.31} />
          </mesh>
          <mesh position={[side * 0.64, 0.747, 2.74]}>
            <boxGeometry args={[0.76, 0.105, 0.055]} />
            <meshBasicMaterial color={[3.8, 0.024, 0.055]} toneMapped={false} />
          </mesh>
          <mesh position={[side * 0.66, 0.411, 2.71]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.14, 0.16, 0.29, 12, 1, true]} />
            <meshStandardMaterial color="#697079" metalness={0.95} roughness={0.32} side={2} />
          </mesh>
        </group>
      ))}
      {wheelPositions.map(([side, z], index) => (
        <Wheel key={index} side={side} z={z} register={(group) => { wheels.current[index] = group }} />
      ))}
    </>
  )
}

function DroppedInModel({ url }: { url: string }) {
  const { scene } = useGLTF(url)
  const placement = useMemo(() => {
    const bounds = new Box3().setFromObject(scene)
    const center = bounds.getCenter(new Vector3())
    const size = bounds.getSize(new Vector3())
    const scale = 5.65 / Math.max(size.z, size.x, 0.001)
    return { scale, position: [-center.x * scale, -bounds.min.y * scale, -center.z * scale] as [number, number, number] }
  }, [scene])
  return <group {...placement}><primitive object={scene} /></group>
}

class ModelBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

export function Interceptor({ motion }: { motion: RefObject<MotionState> }) {
  const vehicle = useRef<Group>(null!)
  const target = useRef<Group>(null!)
  const headlight = useRef<SpotLight>(null!)
  const defaultModel = <ProceduralInterceptor motion={motion} />
  const [modelUrl, setModelUrl] = useState<string | undefined>(import.meta.env.VITE_CAR_MODEL_URL)

  useEffect(() => {
    if (import.meta.env.VITE_CAR_MODEL_URL) return
    const url = `${import.meta.env.BASE_URL}models/car.glb`
    const controller = new AbortController()
    void fetch(url, { method: 'HEAD', signal: controller.signal }).then((response) => {
      if (response.ok && /model\/gltf-binary|application\/octet-stream/.test(response.headers.get('content-type') ?? '')) setModelUrl(url)
    }).catch(() => undefined)
    return () => controller.abort()
  }, [])

  useFrame(({ clock }) => {
    const { progress, speed, reduced } = motion.current
    vehicle.current.position.z = vehicleZ(progress)
    vehicle.current.position.y = reduced ? 0 : Math.sin(clock.elapsedTime * 9) * 0.008 * (1 + speed)
    target.current.position.set(0, 0.04, vehicle.current.position.z - 20)
    headlight.current.target = target.current
    headlight.current.intensity = 39 + MathUtils.smoothstep(progress, 0, 0.065) * 155
  })

  return (
    <>
      <group ref={target} />
      <group ref={vehicle} position={[0, 0, 3.5]}>
        {modelUrl ? <ModelBoundary fallback={defaultModel}><Suspense fallback={defaultModel}><DroppedInModel url={modelUrl} /></Suspense></ModelBoundary> : defaultModel}
        <spotLight ref={headlight} position={[0, 0.6, -2.82]} angle={0.56} penumbra={0.78} distance={32} color="#b9efff" intensity={80} />
        <pointLight color="#ffa37a" position={[0, 0.42, 2.77]} intensity={4.5} distance={6} />
        <pointLight color="#00bfff" position={[0, 0.12, 0]} intensity={5} distance={4.6} />
      </group>
    </>
  )
}
