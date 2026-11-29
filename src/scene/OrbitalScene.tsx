import { Suspense, useEffect, useMemo, useRef } from 'react'
import type { MutableRefObject } from 'react'
import { Stars, useGLTF } from '@react-three/drei'
import { useFrame, useLoader, useThree } from '@react-three/fiber'
import {
  AdditiveBlending,
  BackSide,
  Box3,
  CanvasTexture,
  DoubleSide,
  EquirectangularReflectionMapping,
  Group,
  MathUtils,
  Mesh,
  NoColorSpace,
  PerspectiveCamera,
  SRGBColorSpace,
  TextureLoader,
  Vector2,
  Vector3,
} from 'three'
import { EffectComposer as ThreeEffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { VignetteShader } from 'three/addons/shaders/VignetteShader.js'
import { actRanges } from '../portfolio'

type SceneProps = {
  progress: MutableRefObject<number>
  compact: boolean
  reducedMotion: boolean
  onReady: () => void
}
const SKY_URL = '/assets/milky-way-2k.jpg'
const EARTH_ALBEDO_URL = '/assets/earth-albedo-2k.jpg'
const EARTH_RELIEF_URL = '/assets/earth-relief-etopo-2k.webp'
const EARTH_CLOUDS_URL = '/assets/earth-clouds-2k.jpg'
const STATION_URL = '/assets/orbital-station-iss.glb'
const EARTH_OBSERVER_URL = '/assets/earth-observer-eo1.glb'
const LANDSAT_URL = '/assets/landsat-7-satellite.glb'
const MARS_TEXTURE_URL = '/assets/mars-2k.jpg'
const JUPITER_TEXTURE_URL = '/assets/jupiter-2k.jpg'
const SATURN_TEXTURE_URL = '/assets/saturn-2k.jpg'
const SATURN_RING_URL = '/assets/saturn-rings-alpha-2k.png'
const VENUS_SURFACE_URL = '/assets/venus-surface-2k.jpg'
const VENUS_CLOUDS_URL = '/assets/venus-atmosphere-2k.jpg'
const URANUS_TEXTURE_URL = '/assets/uranus-2k.jpg'
const NEPTUNE_TEXTURE_URL = '/assets/neptune-2k.jpg'
const EARTH_ORBIT_CENTER = new Vector3(0, -14.4, -28)
const EARTH_ORBIT_RADIUS_X = 15.3
const EARTH_ORBIT_RADIUS_Y = 15.0
const EARTH_ORBIT_INCLINATION = 28 * Math.PI / 180
const EXTRA_SATELLITE_ORBITS = [
  { radiusX: 15.4, radiusY: 15.1, inclination: 51.6 * Math.PI / 180, speed: 0.045, phase: 2.55, scale: 0.18 },
  { radiusX: 15.7, radiusY: 15.4, inclination: 97.4 * Math.PI / 180, speed: 0.032, phase: 4.3, scale: 0.16 },
  { radiusX: 16.0, radiusY: 15.7, inclination: 11 * Math.PI / 180, speed: 0.052, phase: 5.8, scale: 0.17 },
  { radiusX: 15.5, radiusY: 15.3, inclination: 64.8 * Math.PI / 180, speed: 0.027, phase: 0.92, scale: 0.15 },
  { radiusX: 16.3, radiusY: 16.0, inclination: 42 * Math.PI / 180, speed: 0.036, phase: 2.04, scale: 0.14 },
  { radiusX: 15.8, radiusY: 15.5, inclination: 98 * Math.PI / 180, speed: 0.024, phase: 5.05, scale: 0.16 },
] as const
const PLANET_PAIR_DURATION = 120
const PLANET_PAIR_TRANSITION_OUT = 8
const PLANET_PAIR_TRANSITION_IN = 20
const PLANET_PAIRS = [
  ['mars', 'jupiter'],
  ['saturn', 'venus'],
  ['uranus', 'neptune'],
] as const

type PlanetOrbit = {
  centerX: number
  centerY: number
  centerZ: number
  radiusX: number
  radiusY: number
  depth: number
  phase: number
  speed: number
  spin: number
  axialTilt: number
  parallaxX: number
  parallaxY: number
}

const BACKGROUND_PLANET_ORBITS: Record<'mars' | 'jupiter' | 'saturn' | 'venus' | 'uranus' | 'neptune', PlanetOrbit> = {
  mars: { centerX: -1, centerY: 14, centerZ: -56, radiusX: 55, radiusY: 12, depth: 3, phase: 4.32, speed: 0.023, spin: 0.025, axialTilt: 0.11, parallaxX: -1.2, parallaxY: 0.3 },
  jupiter: { centerX: 0, centerY: 4, centerZ: -61, radiusX: 60, radiusY: 10, depth: 2, phase: 1.15, speed: 0.018, spin: 0.032, axialTilt: 0.05, parallaxX: 1.1, parallaxY: 0.5 },
  saturn: { centerX: 0, centerY: 15, centerZ: -70, radiusX: 66, radiusY: 10, depth: 3, phase: 4.72, speed: 0.021, spin: 0.029, axialTilt: 0.47, parallaxX: 1.4, parallaxY: -0.3 },
  venus: { centerX: 0, centerY: 6, centerZ: -54, radiusX: 50, radiusY: 10, depth: 4, phase: 5.15, speed: 0.032, spin: -0.012, axialTilt: 3.05, parallaxX: -0.8, parallaxY: 0.8 },
  uranus: { centerX: 0, centerY: 18, centerZ: -76, radiusX: 70, radiusY: 12, depth: 2, phase: 1.55, speed: 0.015, spin: -0.018, axialTilt: 1.71, parallaxX: 1.2, parallaxY: -0.4 },
  neptune: { centerX: 0, centerY: 12, centerZ: -82, radiusX: 72, radiusY: 10, depth: 3, phase: 3.8, speed: 0.013, spin: 0.022, axialTilt: 0.49, parallaxX: -1.5, parallaxY: 0.5 },
}

useGLTF.setDecoderPath('/assets/draco/')

function createEarthRoughnessMap(relief: HTMLImageElement) {
  const width = Math.min(1024, relief.naturalWidth || relief.width)
  const height = Math.min(512, relief.naturalHeight || relief.height)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('Unable to derive the Earth roughness map from local relief data.')
  context.drawImage(relief, 0, 0, width, height)
  const source = context.getImageData(0, 0, width, height)
  const result = context.createImageData(width, height)
  const input = source.data
  const output = result.data
  for (let y = 0; y < height; y++) {
    const aboveY = Math.max(0, y - 1)
    const belowY = Math.min(height - 1, y + 1)
    for (let x = 0; x < width; x++) {
      const leftX = Math.max(0, x - 1)
      const rightX = Math.min(width - 1, x + 1)
      const index = (y * width + x) * 4
      const level = (input[index] + input[index + 1] + input[index + 2]) / 3
      const leftIndex = (y * width + leftX) * 4
      const rightIndex = (y * width + rightX) * 4
      const aboveIndex = (aboveY * width + x) * 4
      const belowIndex = (belowY * width + x) * 4
      const left = (input[leftIndex] + input[leftIndex + 1] + input[leftIndex + 2]) / 3
      const right = (input[rightIndex] + input[rightIndex + 1] + input[rightIndex + 2]) / 3
      const above = (input[aboveIndex] + input[aboveIndex + 1] + input[aboveIndex + 2]) / 3
      const below = (input[belowIndex] + input[belowIndex + 1] + input[belowIndex + 2]) / 3
      const elevation = (level - 128) / 127
      const slope = (Math.abs(level - left) + Math.abs(level - right) + Math.abs(level - above) + Math.abs(level - below)) * 0.25
      const base = elevation > 0 ? 202 + elevation * 34 : 145 + elevation * 30
      const roughness = Math.max(112, Math.min(246, Math.round(base + slope * 0.72)))
      output[index] = roughness
      output[index + 1] = roughness
      output[index + 2] = roughness
      output[index + 3] = 255
    }
  }
  context.putImageData(result, 0, 0)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = NoColorSpace
  texture.anisotropy = 8
  return texture
}

function SpaceEnvironment() {
  const texture = useLoader(TextureLoader, SKY_URL)
  const { scene } = useThree()
  useEffect(() => {
    const previousBackground = scene.background
    const previousEnvironment = scene.environment
    texture.colorSpace = SRGBColorSpace
    texture.mapping = EquirectangularReflectionMapping
    scene.background = texture
    scene.environment = texture
    scene.environmentIntensity = 0.7
    return () => {
      scene.background = previousBackground
      scene.environment = previousEnvironment
      scene.environmentIntensity = 1
    }
  }, [scene, texture])
  return null
}

function moveBackgroundPlanet(group: Group | null, orbit: PlanetOrbit, time: number, progress: number, visible: boolean, edgeOffset: number) {
  if (!group) return
  group.visible = visible
  if (!visible) return
  const angle = orbit.phase + time * orbit.speed
  group.position.set(
    orbit.centerX + Math.cos(angle) * orbit.radiusX + (progress - 0.5) * orbit.parallaxX + (Math.cos(angle) * orbit.radiusX < 0 ? -edgeOffset : edgeOffset),
    orbit.centerY + Math.sin(angle) * orbit.radiusY + (progress - 0.5) * orbit.parallaxY,
    orbit.centerZ + Math.sin(angle * 0.65) * orbit.depth,
  )
  group.rotation.y = time * orbit.spin
  group.rotation.z = orbit.axialTilt
}

function pairContains(pair: readonly string[], planet: string) {
  return pair.includes(planet)
}

function Planet({ progress, time, reducedMotion }: { progress: MutableRefObject<number>; time: MutableRefObject<number>; reducedMotion: boolean }) {
  const [albedo, relief, clouds, marsMap, jupiterMap, saturnMap, saturnRingMap, venusSurface, venusClouds, uranusMap, neptuneMap] = useLoader(TextureLoader, [
    EARTH_ALBEDO_URL,
    EARTH_RELIEF_URL,
    EARTH_CLOUDS_URL,
    MARS_TEXTURE_URL,
    JUPITER_TEXTURE_URL,
    SATURN_TEXTURE_URL,
    SATURN_RING_URL,
    VENUS_SURFACE_URL,
    VENUS_CLOUDS_URL,
    URANUS_TEXTURE_URL,
    NEPTUNE_TEXTURE_URL,
  ])
  const group = useRef<Group>(null)
  const earthSpin = useRef<Group>(null)
  const cloudsLayer = useRef<Group>(null)
  const highCloudsLayer = useRef<Group>(null)
  const mars = useRef<Group>(null)
  const jupiter = useRef<Group>(null)
  const saturn = useRef<Group>(null)
  const venus = useRef<Group>(null)
  const uranus = useRef<Group>(null)
  const neptune = useRef<Group>(null)
  const tilt = useRef(23.4 * Math.PI / 180)
  const roughnessMap = useMemo(() => createEarthRoughnessMap(relief.image as HTMLImageElement), [relief])
  useEffect(() => {
    albedo.colorSpace = SRGBColorSpace
    relief.colorSpace = NoColorSpace
    clouds.colorSpace = NoColorSpace
    saturnRingMap.colorSpace = NoColorSpace
    for (const texture of [albedo, marsMap, jupiterMap, saturnMap, venusSurface, venusClouds, uranusMap, neptuneMap]) {
      texture.colorSpace = SRGBColorSpace
      texture.anisotropy = 8
    }
    relief.anisotropy = 8
    clouds.anisotropy = 8
    saturnRingMap.anisotropy = 8
  }, [albedo, clouds, jupiterMap, marsMap, neptuneMap, relief, saturnMap, saturnRingMap, uranusMap, venusClouds, venusSurface])
  useEffect(() => () => roughnessMap.dispose(), [roughnessMap])
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const p = MathUtils.clamp(progress.current, 0, 1)
    const targetTilt = 23.4 * Math.PI / 180 + (p - 0.5) * 0.055
    tilt.current = reducedMotion ? targetTilt : MathUtils.damp(tilt.current, targetTilt, 3.8, dt)
    if (group.current) group.current.rotation.z = tilt.current
    const t = reducedMotion ? 0 : time.current
    if (earthSpin.current) earthSpin.current.rotation.y = reducedMotion ? 0 : t * 0.08
    if (cloudsLayer.current) cloudsLayer.current.rotation.y = reducedMotion ? 0 : t * 0.11
    if (highCloudsLayer.current) highCloudsLayer.current.rotation.y = 0.34 + (reducedMotion ? 0 : t * 0.094)
    const cycleNumber = Math.floor(t / PLANET_PAIR_DURATION)
    const pairIndex = cycleNumber % PLANET_PAIRS.length
    const cycleElapsed = t - cycleNumber * PLANET_PAIR_DURATION
    const previousPairIndex = (pairIndex + PLANET_PAIRS.length - 1) % PLANET_PAIRS.length
    const transitioningOut = cycleNumber > 0 && cycleElapsed < PLANET_PAIR_TRANSITION_OUT
    const transitioningIn = cycleNumber > 0 && cycleElapsed >= PLANET_PAIR_TRANSITION_OUT && cycleElapsed < PLANET_PAIR_TRANSITION_IN
    const visiblePair = PLANET_PAIRS[transitioningOut ? previousPairIndex : pairIndex]
    const pairOffset = transitioningOut
      ? MathUtils.smoothstep(cycleElapsed, 0, PLANET_PAIR_TRANSITION_OUT) * 76
      : transitioningIn
        ? (1 - MathUtils.smoothstep(cycleElapsed, PLANET_PAIR_TRANSITION_OUT, PLANET_PAIR_TRANSITION_IN)) * 76
        : 0
    moveBackgroundPlanet(mars.current, BACKGROUND_PLANET_ORBITS.mars, t, p, pairContains(visiblePair, 'mars'), pairOffset)
    moveBackgroundPlanet(jupiter.current, BACKGROUND_PLANET_ORBITS.jupiter, t, p, pairContains(visiblePair, 'jupiter'), pairOffset)
    moveBackgroundPlanet(saturn.current, BACKGROUND_PLANET_ORBITS.saturn, t, p, pairContains(visiblePair, 'saturn'), pairOffset)
    moveBackgroundPlanet(venus.current, BACKGROUND_PLANET_ORBITS.venus, t, p, pairContains(visiblePair, 'venus'), pairOffset)
    moveBackgroundPlanet(uranus.current, BACKGROUND_PLANET_ORBITS.uranus, t, p, pairContains(visiblePair, 'uranus'), pairOffset)
    moveBackgroundPlanet(neptune.current, BACKGROUND_PLANET_ORBITS.neptune, t, p, pairContains(visiblePair, 'neptune'), pairOffset)
  })
  return (
    <>
      <group ref={group} position={[0, -14.4, -28]}>
        <group ref={earthSpin}>
          <mesh>
            <sphereGeometry args={[13.5, 128, 128]} />
            <meshPhysicalMaterial map={albedo} bumpMap={relief} bumpScale={0.085} displacementMap={relief} displacementScale={0.018} roughnessMap={roughnessMap} roughness={0.55} metalness={0.05} clearcoat={0.35} clearcoatRoughness={0.25} />
          </mesh>
        </group>
        <group ref={cloudsLayer}>
          <mesh scale={1.004}>
            <sphereGeometry args={[13.5, 96, 96]} />
            <meshStandardMaterial color="#ffffff" alphaMap={clouds} transparent opacity={0.46} depthWrite={false} roughness={1} />
          </mesh>
        </group>
        <group ref={highCloudsLayer}>
          <mesh scale={1.009}>
            <sphereGeometry args={[13.5, 96, 96]} />
            <meshStandardMaterial color="#f3f8ff" alphaMap={clouds} transparent opacity={0.12} depthWrite={false} roughness={1} />
          </mesh>
        </group>
        <mesh scale={1.027}>
          <sphereGeometry args={[13.5, 96, 96]} />
          <AtmosphereMaterial />
        </mesh>
      </group>
      <group ref={mars}>
        <mesh>
          <sphereGeometry args={[2.5, 96, 64]} />
          <meshStandardMaterial map={marsMap} roughness={0.97} metalness={0} />
        </mesh>
        <mesh scale={1.025}>
          <sphereGeometry args={[2.5, 72, 48]} />
          <AtmosphereMaterial />
        </mesh>
      </group>
      <group ref={jupiter}>
        <mesh>
          <sphereGeometry args={[4.2, 96, 64]} />
          <meshStandardMaterial map={jupiterMap} roughness={0.92} metalness={0} />
        </mesh>
      </group>
      <group ref={saturn}>
        <mesh rotation={[Math.PI / 2 - 0.52, 0, 0]}>
          <ringGeometry args={[3.45, 6.3, 128]} />
          <meshStandardMaterial map={saturnRingMap} alphaMap={saturnRingMap} color="#d8c29b" transparent opacity={0.9} side={DoubleSide} depthWrite={false} roughness={0.96} />
        </mesh>
        <mesh>
          <sphereGeometry args={[3.05, 96, 64]} />
          <meshStandardMaterial map={saturnMap} roughness={0.94} metalness={0} />
        </mesh>
      </group>
      <group ref={venus}>
        <mesh>
          <sphereGeometry args={[2.5, 96, 64]} />
          <meshStandardMaterial map={venusClouds} bumpMap={venusSurface} bumpScale={0.006} roughness={0.9} metalness={0} />
        </mesh>
      </group>
      <group ref={uranus}>
        <mesh>
          <sphereGeometry args={[2.8, 96, 64]} />
          <meshStandardMaterial map={uranusMap} roughness={0.93} metalness={0} />
        </mesh>
      </group>
      <group ref={neptune}>
        <mesh>
          <sphereGeometry args={[2.8, 96, 64]} />
          <meshStandardMaterial map={neptuneMap} roughness={0.93} metalness={0} />
        </mesh>
      </group>
    </>
  )
}

function AtmosphereMaterial() {
  const vertex = `varying vec3 vNormal; varying vec3 vView; void main(){ vec4 world=modelMatrix*vec4(position,1.0); vNormal=normalize(mat3(modelMatrix)*normal); vView=normalize(cameraPosition-world.xyz); gl_Position=projectionMatrix*viewMatrix*world; }`
  const fragment = `varying vec3 vNormal; varying vec3 vView; void main(){ float rim=pow(1.0-max(dot(normalize(vNormal),normalize(vView)),0.0),3.2); vec3 blue=vec3(0.11,0.52,0.92); vec3 amber=vec3(1.0,0.38,0.12); vec3 color=mix(blue,amber,smoothstep(0.18,0.88,abs(vNormal.y))); gl_FragColor=vec4(color,rim*0.52); }`
  return <shaderMaterial vertexShader={vertex} fragmentShader={fragment} transparent depthWrite={false} side={BackSide} blending={AdditiveBlending} toneMapped={false} />
}

function normalizeSpacecraft(source: Group) {
  const model = source.clone(true)
  model.updateMatrixWorld(true)
  const bounds = new Box3().setFromObject(model)
  const center = bounds.getCenter(new Vector3())
  const dimensions = bounds.getSize(new Vector3())
  const scale = 5.8 / Math.max(dimensions.x, dimensions.y, dimensions.z)
  model.scale.setScalar(scale)
  model.position.set(-center.x * scale, -center.y * scale, -center.z * scale)
  model.updateMatrixWorld(true)
  model.traverse((object) => {
    if ((object as Mesh).isMesh) {
      const mesh = object as Mesh
      mesh.castShadow = false
      mesh.receiveShadow = false
    }
  })
  return model
}

function setOrbiterPose(group: Group, tangent: Vector3, angle: number, radiusX: number, radiusY: number, inclination: number, roll: number) {
  const cosine = Math.cos(angle)
  const sine = Math.sin(angle)
  group.position.set(
    EARTH_ORBIT_CENTER.x + radiusX * cosine,
    EARTH_ORBIT_CENTER.y + radiusY * sine * Math.cos(inclination),
    EARTH_ORBIT_CENTER.z + radiusY * sine * Math.sin(inclination),
  )
  tangent.set(-radiusX * sine, radiusY * cosine * Math.cos(inclination), radiusY * cosine * Math.sin(inclination)).normalize()
  group.rotation.set(
    Math.atan2(-tangent.z, Math.hypot(tangent.x, tangent.y)),
    -Math.atan2(tangent.z, tangent.x),
    Math.atan2(tangent.y, tangent.x) + Math.PI * 0.5 + roll,
  )
}

function ISSStation({ time, compact, reducedMotion }: { time: MutableRefObject<number>; compact: boolean; reducedMotion: boolean }) {
  const { scene: issScene } = useGLTF(STATION_URL)
  const { scene: observerScene } = useGLTF(EARTH_OBSERVER_URL)
  const { scene: landsatScene } = useGLTF(LANDSAT_URL)
  const model = useMemo(() => normalizeSpacecraft(issScene), [issScene])
  const observerModel = useMemo(() => normalizeSpacecraft(observerScene), [observerScene])
  const landsatModel = useMemo(() => normalizeSpacecraft(landsatScene), [landsatScene])
  const companionModel = useMemo(() => observerModel.clone(true), [observerModel])
  const satelliteModels = useMemo(() => EXTRA_SATELLITE_ORBITS.map((_, index) => (index % 2 === 0 ? observerModel : landsatModel).clone(true)), [landsatModel, observerModel])
  const station = useRef<Group>(null)
  const companion = useRef<Group>(null)
  const satelliteRefs = useRef<Array<Group | null>>([])
  const stationAngle = useRef(0)
  const companionAngle = useRef(0.4)
  const satelliteAngles = useRef(EXTRA_SATELLITE_ORBITS.map((orbit) => orbit.phase))
  const stationTangent = useMemo(() => new Vector3(), [])
  const companionTangent = useMemo(() => new Vector3(), [])
  const satelliteTangents = useMemo(() => EXTRA_SATELLITE_ORBITS.map(() => new Vector3()), [])
  const visibleSatelliteCount = compact ? 3 : EXTRA_SATELLITE_ORBITS.length
  useFrame((_, delta) => {
    if (!station.current) return
    const dt = Math.min(delta, 0.05)
    const orbitalTime = reducedMotion ? 0 : time.current
    if (!reducedMotion) {
      stationAngle.current += dt * 0.035
      companionAngle.current += dt * 0.05
      for (let index = 0; index < visibleSatelliteCount; index++) {
        satelliteAngles.current[index] += dt * EXTRA_SATELLITE_ORBITS[index].speed
      }
    }
    setOrbiterPose(station.current, stationTangent, 1.3 + stationAngle.current, EARTH_ORBIT_RADIUS_X, EARTH_ORBIT_RADIUS_Y, EARTH_ORBIT_INCLINATION, Math.sin(orbitalTime * 0.6) * 0.03)
    station.current.scale.setScalar(compact ? 0.25 : 0.3)
    if (companion.current) {
      const companionInclination = -0.72
      const radiusX = EARTH_ORBIT_RADIUS_X * 1.06
      const radiusY = EARTH_ORBIT_RADIUS_Y * 1.04
      setOrbiterPose(companion.current, companionTangent, 0.5 + companionAngle.current, radiusX, radiusY, companionInclination, Math.sin(orbitalTime * 0.6 + 1.3) * 0.025)
      companion.current.scale.setScalar(compact ? 0.18 : 0.22)
    }
    for (let index = 0; index < visibleSatelliteCount; index++) {
      const orbit = EXTRA_SATELLITE_ORBITS[index]
      const satellite = satelliteRefs.current[index]
      if (!satellite) continue
      setOrbiterPose(satellite, satelliteTangents[index], satelliteAngles.current[index], orbit.radiusX, orbit.radiusY, orbit.inclination, Math.sin(orbitalTime * 0.6 + orbit.phase) * 0.02)
      satellite.scale.setScalar(orbit.scale * (compact ? 0.82 : 1))
    }
  })
  return (
    <>
    <group ref={station}>
      <primitive object={model} dispose={null} />
      <pointLight color="#8ad9ff" intensity={0.48} distance={7} />
    </group>
    <group ref={companion}>
      <primitive object={companionModel} dispose={null} />
    </group>
    {satelliteModels.map((satelliteModel, index) => (
      index < visibleSatelliteCount ? (
        <group key={`leo-satellite-${index}`} ref={(group) => { satelliteRefs.current[index] = group }}>
          <primitive object={satelliteModel} dispose={null} />
        </group>
      ) : null
    ))}
    </>
  )
}

function SimulationClock({ time, reducedMotion }: { time: MutableRefObject<number>; reducedMotion: boolean }) {
  useFrame((_, delta) => {
    if (!reducedMotion) time.current += Math.min(delta, 0.05)
  }, -2)
  return null
}

function CameraTimeline({ progress, motion, time, reducedMotion }: { progress: MutableRefObject<number>; motion: MutableRefObject<number>; time: MutableRefObject<number>; reducedMotion: boolean }) {
  const poses = useMemo(() => ({
    eyes: [new Vector3(0.2, 0.85, 12.6), new Vector3(-1.2, 1.1, 9.2), new Vector3(0.7, 1.4, 8.3), new Vector3(0.2, 2.2, 13.4), new Vector3(-0.25, 3.2, 11.5)],
    looks: [new Vector3(0, 0, -8.8), new Vector3(-0.3, -1.1, -12), new Vector3(0, -2.2, -18), new Vector3(0, -3.8, -21), new Vector3(-0.25, -6.4, -25)],
    fov: [45, 52, 50, 46, 44],
  }), [])
  const desiredEye = useMemo(() => new Vector3(), [])
  const desiredLook = useMemo(() => new Vector3(), [])
  const smoothLook = useMemo(() => new Vector3(), [])
  const roll = useRef(0)
  const lastFov = useRef(45)
  useFrame(({ camera }, delta) => {
    const dt = Math.min(delta, 0.05)
    const target = MathUtils.clamp(progress.current, 0, 1)
    motion.current = reducedMotion ? target : MathUtils.damp(motion.current, target, 3.8, dt)
    const p = motion.current
    let segment = 0
    while (segment < actRanges.length - 2 && p > actRanges[segment + 1]) segment++
    const local = MathUtils.clamp((p - actRanges[segment]) / (actRanges[segment + 1] - actRanges[segment]), 0, 1)
    desiredEye.lerpVectors(poses.eyes[segment], poses.eyes[segment + 1], local)
    desiredLook.lerpVectors(poses.looks[segment], poses.looks[segment + 1], local)
    if (!reducedMotion) {
      const t = time.current
      desiredEye.x += Math.sin(t * 0.17) * 0.12
      desiredEye.y += Math.cos(t * 0.13) * 0.07
      desiredLook.y += Math.sin(t * 0.12) * 0.045
    }
    const targetFov = MathUtils.lerp(poses.fov[segment], poses.fov[segment + 1], local)
    const targetRoll = reducedMotion ? 0 : Math.sin(p * 12 + time.current * 0.16) * 0.012 * MathUtils.smoothstep(p, actRanges[1], actRanges[2]) * (1 - MathUtils.smoothstep(p, actRanges[2], actRanges[3]))
    if (reducedMotion) {
      camera.position.copy(desiredEye)
      smoothLook.copy(desiredLook)
      roll.current = 0
    } else {
      camera.position.x = MathUtils.damp(camera.position.x, desiredEye.x, 3.8, dt)
      camera.position.y = MathUtils.damp(camera.position.y, desiredEye.y, 3.8, dt)
      camera.position.z = MathUtils.damp(camera.position.z, desiredEye.z, 3.8, dt)
      smoothLook.x = MathUtils.damp(smoothLook.x, desiredLook.x, 3.8, dt)
      smoothLook.y = MathUtils.damp(smoothLook.y, desiredLook.y, 3.8, dt)
      smoothLook.z = MathUtils.damp(smoothLook.z, desiredLook.z, 3.8, dt)
      roll.current = MathUtils.damp(roll.current, targetRoll, 3.8, dt)
    }
    camera.lookAt(smoothLook)
    camera.rotateZ(roll.current)
    camera.updateMatrixWorld()
    if (camera instanceof PerspectiveCamera) {
      const fov = reducedMotion ? targetFov : MathUtils.damp(camera.fov, targetFov, 3.8, dt)
      if (Math.abs(fov - lastFov.current) > 0.001) {
        camera.fov = fov
        camera.updateProjectionMatrix()
        lastFov.current = fov
      }
    }
  }, -1)
  return null
}

function ShaderWarmup({ onReady }: { onReady: () => void }) {
  const { gl, scene, camera } = useThree()
  const ready = useRef(onReady)
  ready.current = onReady
  useEffect(() => {
    let active = true
    const frame = requestAnimationFrame(() => {
      gl.compileAsync(scene, camera).catch(() => undefined).then(() => requestAnimationFrame(() => { if (active) ready.current() }))
    })
    return () => { active = false; cancelAnimationFrame(frame) }
  }, [camera, gl, scene])
  return null
}

export function OrbitalScene({ progress, compact, reducedMotion, onReady }: SceneProps) {
  const motion = useRef(0)
  const time = useRef(0)
  return <>
    <Suspense fallback={null}><SpaceEnvironment /></Suspense>
    <SimulationClock time={time} reducedMotion={reducedMotion} />
    <Stars radius={120} depth={60} count={compact ? 1800 : 3500} factor={4} saturation={0.05} fade speed={reducedMotion ? 0 : 0.1} />
    <ambientLight intensity={0.07} color="#172333" />
    <directionalLight position={[18, 8, 12]} color="#fff5e6" intensity={4.5} />
    <CameraTimeline progress={progress} motion={motion} time={time} reducedMotion={reducedMotion} />
    <Suspense fallback={null}><Planet progress={motion} time={time} reducedMotion={reducedMotion} /></Suspense>
    <Suspense fallback={null}><ISSStation time={time} compact={compact} reducedMotion={reducedMotion} /></Suspense>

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
    const bloom = new UnrealBloomPass(new Vector2(512, 512), 1.3, 0.35, 1.1)
    const vignette = new ShaderPass(VignetteShader)
    vignette.uniforms.offset.value = 0.25
    vignette.uniforms.darkness.value = 0.72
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
  useFrame(() => pipeline.composer.render(), 1)
  return null
}
