import { useEffect, useMemo, useRef } from 'react'
import type { RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { Environment, Lightformer, MeshReflectorMaterial } from '@react-three/drei'
import {
  BackSide, CanvasTexture, Color, DoubleSide, MathUtils, Object3D,
  RepeatWrapping,
} from 'three'
import type { InstancedMesh } from 'three'
import { monoliths, randomFrom } from './motion'
import type { MotionState } from './motion'

type Triple = [number, number, number]
type BoxInstance = { at: Triple; scale: Triple; shade?: string }

export function Boxes({ items, color, emissive, roughness = 0.72 }: {
  items: BoxInstance[]
  color: string
  emissive?: boolean
  roughness?: number
}) {
  const mesh = useRef<InstancedMesh>(null!)

  useEffect(() => {
    const dummy = new Object3D()
    const shade = new Color()
    items.forEach(({ at, scale, shade: tint }, index) => {
      dummy.position.set(...at)
      dummy.scale.set(...scale)
      dummy.updateMatrix()
      mesh.current.setMatrixAt(index, dummy.matrix)
      if (tint) mesh.current.setColorAt(index, shade.set(tint))
    })
    mesh.current.instanceMatrix.needsUpdate = true
    if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true
    mesh.current.computeBoundingSphere()
  }, [items])

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, items.length]}>
      <boxGeometry />
      {emissive
        ? <meshBasicMaterial color={new Color(color).multiplyScalar(3.2)} toneMapped={false} />
        : <meshStandardMaterial color={color} metalness={0.26} roughness={roughness} />}
    </instancedMesh>
  )
}

function makeRoadTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const context = canvas.getContext('2d')!
  const image = context.createImageData(256, 256)
  const random = randomFrom(792)
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      const index = (x + y * 256) * 4
      const coarse = Math.sin(x * 0.065 + Math.cos(y * 0.035) * 1.9) * Math.sin(y * 0.073 + 1.6)
      const gravel = 94 + coarse * 55 + random() * 61
      image.data.set([gravel, gravel, gravel, 255], index)
    }
  }
  context.putImageData(image, 0, 0)
  const texture = new CanvasTexture(canvas)
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.repeat.set(13, 130)
  return texture
}

const lanePaint = Array.from({ length: 86 }, (_, index): BoxInstance => ({
  at: [0, 0.012, 19 - index * 5.2], scale: [0.095, 0.015, 2.37],
}))
const borderPaint: BoxInstance[] = [-5.3, 5.3].map((x) => ({
  at: [x, 0.01, -183], scale: [0.085, 0.012, 445],
}))
const safetyStuds: BoxInstance[] = Array.from({ length: 42 }, (_, i) => [-5.62, 5.62].map((x): BoxInstance => ({
  at: [x, 0.03, 9 - i * 6], scale: [0.15, 0.045, 0.17],
}))).flat()

function Asphalt({ compact }: { compact: boolean }) {
  const texture = useMemo(() => makeRoadTexture(), [])
  useEffect(() => () => texture.dispose(), [texture])
  return (
    <>
      <mesh position={[0, 0, -178]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[10.9, 450]} />
        <MeshReflectorMaterial
          resolution={compact ? 192 : 512} blur={compact ? [64, 22] : [220, 70]}
          mixBlur={1} mixStrength={13} mirror={0.44} minDepthThreshold={0.25} maxDepthThreshold={1.25}
          depthScale={0.34} depthToBlurRatioBias={0.5} mixContrast={1.12}
          color="#1a2430" roughness={0.58} roughnessMap={texture}
          bumpMap={texture} bumpScale={0.028} metalness={0.68}
        />
      </mesh>
      <mesh position={[0, -0.105, -170]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[660, 620]} />
        <meshStandardMaterial color="#101720" metalness={0.2} roughness={0.97} />
      </mesh>
      <Boxes items={lanePaint} color="#a1a39e" />
      <Boxes items={borderPaint} color="#737d86" />
      <Boxes items={safetyStuds} color="#3ba2b1" emissive />
    </>
  )
}

function structures() {
  const random = randomFrom(242)
  const concrete: BoxInstance[] = []
  const ribs: BoxInstance[] = []
  const ice: BoxInstance[] = []
  const amber: BoxInstance[] = []
  const red: BoxInstance[] = []
  for (const side of [-1, 1]) {
    for (let index = 0; index < 13; index++) {
      const z = -19 - index * 8
      concrete.push({ at: [side * 7.7, 2.98, z], scale: [2.1, 6, 7.93], shade: index % 2 ? '#65808d' : '#586a79' })
      ribs.push({ at: [side * 6.35, 3.03, z + 3.5], scale: [0.7, 6.05, 0.32] })
      ribs.push({ at: [side * 6.45, 0.33, z], scale: [1.2, 0.66, 7.95] })
      ice.push({ at: [side * 6.62, 2.52, z], scale: [0.06, 0.052, 6.7] })
      if (index % 3 === 1) amber.push({ at: [side * 6.61, 4.18, z + 3.4], scale: [0.1, 0.8, 0.14] })
    }
    for (let index = 0; index < 8; index++) {
      const z = 27 - index * 7
      const height = 8 + random() * 21
      concrete.push({ at: [side * (9 + random() * 2.8), height / 2, z], scale: [5, height, 6.75], shade: '#4c667a' })
      ribs.push({ at: [side * 5.9, 0.22, z], scale: [0.8, 0.44, 6.93] })
      ice.push({ at: [side * 6.52, 1.8, z - 0.2], scale: [0.12, 0.38, 0.15] })
      if (index % 2 === 0) {
        amber.push({ at: [side * 6.1, 3.6, z], scale: [0.3, 0.08, 1.05] })
        ribs.push({ at: [side * 6.25, 1.82, z], scale: [0.115, 3.7, 0.115] })
      }
    }
    for (let index = 0; index < 8; index++) {
      const z = -129 - index * 6.45
      const height = 13.2
      concrete.push({ at: [side * 18.8, height / 2, z], scale: [2.5, height, 6.4], shade: '#526d85' })
      ribs.push({ at: [side * 17, 6.3, z], scale: [1.3, 12.6, 0.98] })
      ice.push({ at: [side * 16.31, 5.33, z], scale: [0.09, 7.5, 0.1] })
      amber.push({ at: [side * 16.38, 0.23, z - 1.7], scale: [0.1, 0.095, 2.72] })
    }
  }
  for (let index = 0; index < 13; index++) {
    const z = -19 - index * 8
    concrete.push({ at: [0, 6.45, z], scale: [15.4, 0.9, 7.95], shade: '#4e6174' })
    ribs.push({ at: [0, 5.92, z + 3.65], scale: [13.7, 0.26, 0.52] })
    ice.push({ at: [0, 5.77, z + 3.65], scale: [7.2, 0.065, 0.11] })
    if (index % 4 === 2) red.push({ at: [0, 5.69, z - 2.7], scale: [2.3, 0.078, 0.13] })
  }
  for (let index = 0; index < 4; index++) {
    const z = -132 - index * 14
    ribs.push({ at: [0, 12.2, z], scale: [38, 1, 1.3] })
    ice.push({ at: [0, 11.68, z], scale: [9.5, 0.075, 0.14] })
  }
  return { concrete, ribs, ice, amber, red }
}

function skyline() {
  const random = randomFrom(31)
  const buildings: BoxInstance[] = []
  const windows: BoxInstance[] = []
  const beacons: BoxInstance[] = []
  for (let row = 0; row < 10; row++) {
    for (let column = -8; column <= 8; column++) {
      if (Math.abs(column) < 1 || random() < 0.14) continue
      const width = 4.4 + random() * 5.3
      const depth = 4 + random() * 8
      const x = column * 11.4 + (random() - 0.5) * 3
      const z = -204 - row * 15 + (random() - 0.5) * 6
      const height = 4 + random() ** 1.52 * 31
      buildings.push({ at: [x, height / 2, z], scale: [width, height, depth], shade: random() > 0.55 ? '#3a546f' : '#293948' })
      if (height > 22) {
        buildings.push({ at: [x, height + 1.25, z], scale: [0.13, 2.5, 0.13], shade: '#667684' })
        beacons.push({ at: [x, height + 2.59, z], scale: [0.085, 0.16, 0.085] })
      }
      const stories = Math.min(16, Math.floor(height / 1.65))
      for (let floor = 1; floor <= stories; floor++) {
        if (random() < 0.31) continue
        const shade = random() < 0.25 ? '#ffc581' : '#5388bd'
        windows.push({ at: [x, floor * 1.55, z + depth / 2 + 0.015], scale: [width * 0.72, 0.1, 0.045], shade })
        windows.push({ at: [x - width / 2 - 0.015, floor * 1.55, z], scale: [0.035, 0.1, depth * 0.68], shade })
      }
    }
  }
  return { buildings, windows, beacons }
}
const architecture = structures()
const city = skyline()

const skyVertex = `
  varying vec3 vDirection;
  void main() {
    vDirection = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`
const skyFragment = `
  varying vec3 vDirection;
  float hash(vec2 point) { return fract(sin(dot(point, vec2(127.1, 311.7))) * 43758.5453); }
  void main() {
    vec3 dir = normalize(vDirection);
    float horizon = exp(-abs(dir.y) * 7.5);
    float amber = pow(max(dot(dir, normalize(vec3(-0.08, -0.015, -1.0))), 0.0), 11.0);
    vec3 sky = vec3(.006, .012, .027) + horizon * vec3(.026, .049, .077);
    sky += amber * horizon * vec3(.15, .041, .027);
    vec2 grid = vec2(atan(dir.z, dir.x), asin(dir.y)) * 145.;
    vec2 fractGrid = fract(grid) - .5;
    float star = smoothstep(.07, .035, length(fractGrid)) * step(.976, hash(floor(grid)));
    sky += star * smoothstep(.025, .29, dir.y) * vec3(.4, .59, .75);
    gl_FragColor = vec4(sky, 1.);
  }
`

function Sky() {
  return (
    <mesh position={[0, 0, -118]}>
      <sphereGeometry args={[470, 32, 20]} />
      <shaderMaterial vertexShader={skyVertex} fragmentShader={skyFragment} side={BackSide} depthWrite={false} />
    </mesh>
  )
}

const coneVertex = `
  varying vec3 vPosition;
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    vPosition = position;
    vNormal = normalMatrix * normal;
    vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
    vView = -viewPosition.xyz;
    gl_Position = projectionMatrix * viewPosition;
  }
`
const coneFragment = `
  uniform vec3 tint;
  uniform float strength;
  uniform float height;
  varying vec3 vPosition;
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    float y = clamp(vPosition.y / height + .5, 0., 1.);
    float edge = pow(abs(dot(normalize(vNormal), normalize(vView))), 1.8);
    float ripple = .83 + .17 * sin(vPosition.x * 4. + vPosition.z * 2.);
    float alpha = smoothstep(.0, .22, y) * pow(y, .82) * ripple * edge * strength;
    gl_FragColor = vec4(tint, alpha);
  }
`

export function LightCone({ position, radius, height, color, opacity = 0.13, rotation }: {
  position: Triple
  radius: number
  height: number
  color: string
  opacity?: number
  rotation?: Triple
}) {
  const uniforms = useMemo(() => ({
    tint: { value: new Color(color) },
    strength: { value: opacity },
    height: { value: height },
  }), [color, opacity, height])
  return (
    <mesh position={position} rotation={rotation} renderOrder={3}>
      <coneGeometry args={[radius, height, 32, 1, true]} />
      <shaderMaterial uniforms={uniforms} vertexShader={coneVertex} fragmentShader={coneFragment} transparent depthWrite={false} side={DoubleSide} blending={2} />
    </mesh>
  )
}

function PortalSign() {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 768
    canvas.height = 160
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#0b1c27'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.strokeStyle = '#508a9e'
    ctx.lineWidth = 3
    ctx.strokeRect(8, 9, 752, 142)
    ctx.font = '700 64px monospace'
    ctx.fillStyle = '#95dce8'
    ctx.textAlign = 'center'
    ctx.fillText('GHOSTNET // 09', 384, 104)
    return new CanvasTexture(canvas)
  }, [])
  useEffect(() => () => texture.dispose(), [texture])
  return (
    <mesh position={[0.3, 4.86, -14.86]}>
      <planeGeometry args={[4.2, 0.88]} />
      <meshBasicMaterial map={texture} color="#c7e4fb" side={DoubleSide} />
    </mesh>
  )
}

function NightEnvironment({ compact }: { compact: boolean }) {
  if (import.meta.env.VITE_NIGHT_HDR === 'true') return <Environment preset="night" environmentIntensity={0.8} />
  return (
    <Environment resolution={compact ? 64 : 128} environmentIntensity={0.9}>
      <Lightformer form="rect" intensity={3.8} color="#a3d6ff" position={[0, 8, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[10, 25, 1]} />
      <Lightformer form="rect" intensity={4.1} color="#24bdff" position={[5, 4, -2]} rotation={[0, Math.PI / 2, 0]} scale={[2, 8, 1]} />
      <Lightformer form="rect" intensity={3.2} color="#ff7751" position={[-6, 2.5, 7]} rotation={[0, -0.9, 0]} scale={[3, 6, 1]} />
      <Lightformer form="rect" intensity={1.4} color="#6886b3" position={[0, 2, -9]} scale={[10, 5, 1]} />
    </Environment>
  )
}

export function World({ motion, compact }: { motion: RefObject<MotionState>; compact: boolean }) {
  const fog = useRef<{ density: number }>(null!)

  useFrame(() => {
    const { progress } = motion.current
    const altitude = MathUtils.smoothstep(progress, 0.744, 0.82) * (1 - MathUtils.smoothstep(progress, 0.882, 0.933))
    fog.current.density = MathUtils.lerp(0.038, 0.0068, altitude)
  })

  return (
    <>
      <fogExp2 ref={fog} attach="fog" args={['#172637', 0.038]} />
      <Sky />
      <NightEnvironment compact={compact} />
      <ambientLight intensity={0.34} color="#a7caff" />
      <hemisphereLight args={['#a2c9ff', '#1c2432', 1.15]} />
      <directionalLight position={[5, 9, -7]} intensity={2.0} color="#92c7ff" />
      <spotLight position={[4.5, 6.5, -5]} color="#00f0ff" intensity={310} angle={0.48} penumbra={0.75} distance={30} />
      <pointLight position={[-3.9, 2.7, 1.1]} color="#ff6b2b" intensity={95} distance={21} />
      <pointLight position={[5.2, 2.8, 8]} color="#61dfff" intensity={55} distance={22} />
      <pointLight position={[0, 4.4, -37]} color="#ff1e42" intensity={78} distance={36} />
      <pointLight position={[0, 4.4, -83]} color="#ff1e42" intensity={70} distance={36} />
      <pointLight position={[0, 6.5, -151]} color="#56c9ff" intensity={188} distance={39} />
      <pointLight position={[0, 3.5, -199]} color="#ff6b2b" intensity={55} distance={29} />
      <Asphalt compact={compact} />
      <Boxes items={architecture.concrete} color="#657486" />
      <Boxes items={architecture.ribs} color="#2c3746" roughness={0.57} />
      <Boxes items={architecture.ice} color="#5be4ff" emissive />
      <Boxes items={architecture.amber} color="#ff9052" emissive />
      <Boxes items={architecture.red} color="#ff1639" emissive />
      <Boxes items={city.buildings} color="#8391a0" />
      <Boxes items={city.windows} color="#99c6ff" emissive />
      <Boxes items={city.beacons} color="#ff1a3d" emissive />
      <PortalSign />
      {monoliths.map(({ x, z }, index) => (
        <LightCone key={index} position={[x, 7.04, z]} radius={3.15} height={9.9} color="#69afff" opacity={0.16} />
      ))}
      <LightCone position={[4.6, 3.2, -1.2]} radius={2.35} height={6.3} color="#54c7ff" opacity={0.17} />
      <LightCone position={[-4.8, 3.1, 7.8]} radius={2.15} height={5.8} color="#ffa46e" opacity={0.12} />
    </>
  )
}
