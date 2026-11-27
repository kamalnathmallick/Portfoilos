import { useEffect, useMemo, useRef } from 'react'
import type { RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { Edges, Icosahedron } from '@react-three/drei'
import {
  AdditiveBlending, CanvasTexture, DoubleSide, MathUtils, Object3D, SRGBColorSpace,
} from 'three'
import type { Group, InstancedMesh, Mesh, MeshBasicMaterial } from 'three'
import { projects } from '../portfolio'
import { monoliths, randomFrom, vehicleZ } from './motion'
import type { MotionState } from './motion'
import { LightCone } from './World'

function Rain({ motion, compact }: { motion: RefObject<MotionState>; compact: boolean }) {
  const mesh = useRef<InstancedMesh>(null!)
  const dummy = useMemo(() => new Object3D(), [])
  const drops = useMemo(() => {
    const random = randomFrom(118)
    return Array.from({ length: compact ? 450 : 1350 }, () => ({
      x: (random() - 0.5) * 41, y: random() * 14, z: (random() - 0.5) * 54, velocity: 9 + random() * 14,
    }))
  }, [compact])

  useFrame(({ camera, clock }) => {
    const { progress, speed, reduced } = motion.current
    const time = reduced ? 0 : clock.elapsedTime
    const high = MathUtils.smoothstep(progress, 0.75, 0.81) * (1 - MathUtils.smoothstep(progress, 0.88, 0.92))
    mesh.current.visible = high < 0.72
    if (!mesh.current.visible) return
    drops.forEach((drop, index) => {
      const length = 0.12 + drop.velocity * 0.009 + speed * 0.52
      dummy.position.set(
        camera.position.x + MathUtils.euclideanModulo(drop.x + time * 0.95 + 20.5, 41) - 20.5,
        MathUtils.euclideanModulo(drop.y - time * drop.velocity, 14),
        camera.position.z + MathUtils.euclideanModulo(drop.z + 27 + speed * time * 4, 54) - 27,
      )
      dummy.rotation.set(-0.16 - speed * 0.85, 0, -0.095)
      dummy.scale.set(0.012, length, 0.012)
      dummy.updateMatrix()
      mesh.current.setMatrixAt(index, dummy.matrix)
    })
    mesh.current.instanceMatrix.needsUpdate = true
  })

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, drops.length]} frustumCulled={false}>
      <boxGeometry />
      <meshBasicMaterial color="#a6daff" transparent opacity={compact ? 0.26 : 0.34} depthWrite={false} blending={AdditiveBlending} />
    </instancedMesh>
  )
}

const gatePositions = [-38, -69, -101]

function LaserGate({ z, motion, compact }: { z: number; motion: RefObject<MotionState>; compact: boolean }) {
  const lasers = useRef<Group>(null!)
  const shards = useRef<InstancedMesh>(null!)
  const flash = useRef<MeshBasicMaterial>(null!)
  const dummy = useMemo(() => new Object3D(), [])
  const fragments = useMemo(() => {
    const random = randomFrom(-z * 11)
    return Array.from({ length: compact ? 38 : 108 }, () => ({
      x: (random() - 0.5) * 10,
      y: 0.3 + random() * 4.9,
      vx: (random() - 0.5) * 26,
      vy: 1.5 + random() * 10.5,
      vz: (random() - 0.65) * 25,
      size: 0.026 + random() * 0.088,
    }))
  }, [compact, z])

  useFrame(() => {
    const { progress } = motion.current
    const travelled = z + 2.5 - vehicleZ(progress)
    const t = travelled / 23
    lasers.current.visible = travelled < 0
    shards.current.visible = t >= 0 && t < 1
    if (!shards.current.visible) return
    flash.current.opacity = (1 - t) ** 1.55
    fragments.forEach((fragment, index) => {
      dummy.position.set(
        fragment.x + fragment.vx * t,
        Math.max(0.055, fragment.y + fragment.vy * t - 9.8 * t * t),
        fragment.vz * t,
      )
      dummy.rotation.set(t * 11 + index, index * 0.27, t * 8)
      dummy.scale.setScalar(Math.max(0.004, fragment.size * (1 - t) * 1.7))
      dummy.updateMatrix()
      shards.current.setMatrixAt(index, dummy.matrix)
    })
    shards.current.instanceMatrix.needsUpdate = true
  })

  return (
    <group position={[0, 0, z]}>
      <group ref={lasers}>
        {Array.from({ length: 7 }, (_, line) => (
          <mesh key={line} position={[0, 0.36 + line * 0.72, 0]}>
            <boxGeometry args={[12.15, 0.023, 0.027]} />
            <meshBasicMaterial color={[4.2, 0.018, 0.065]} toneMapped={false} />
          </mesh>
        ))}
        {Array.from({ length: 11 }, (_, line) => (
          <mesh key={line} position={[-5.7 + line * 1.14, 2.55, 0.014]}>
            <boxGeometry args={[0.016, 4.52, 0.018]} />
            <meshBasicMaterial color={[2.5, 0.02, 0.06]} toneMapped={false} />
          </mesh>
        ))}
      </group>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 6.14, 2.63, 0]}>
          <boxGeometry args={[0.32, 5.24, 0.62]} />
          <meshStandardMaterial color="#2b3746" metalness={0.72} roughness={0.46} />
        </mesh>
      ))}
      <instancedMesh ref={shards} args={[undefined, undefined, fragments.length]} frustumCulled={false} visible={false}>
        <tetrahedronGeometry args={[1, 0]} />
        <meshBasicMaterial ref={flash} color={[0.15, 2.8, 4.3]} toneMapped={false} transparent depthWrite={false} blending={AdditiveBlending} />
      </instancedMesh>
    </group>
  )
}

function makePanel(project: (typeof projects)[number]) {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 768
  const ctx = canvas.getContext('2d')!
  const background = ctx.createLinearGradient(0, 0, 512, 768)
  background.addColorStop(0, '#06131c')
  background.addColorStop(0.7, '#10252d')
  background.addColorStop(1, '#05131d')
  ctx.fillStyle = background
  ctx.fillRect(0, 0, 512, 768)
  ctx.strokeStyle = project.color + '42'
  ctx.lineWidth = 1
  for (let offset = 20; offset < 768; offset += 23) {
    ctx.beginPath()
    ctx.moveTo(0, offset)
    ctx.lineTo(512, offset)
    ctx.stroke()
  }
  ctx.strokeStyle = project.color
  ctx.lineWidth = 3
  ctx.strokeRect(17, 18, 478, 732)
  ctx.fillStyle = project.color
  ctx.font = '600 24px monospace'
  ctx.fillText('MISSION BRIEF / ' + project.id, 36, 64)
  ctx.fillText(project.year, 36, 720)
  ctx.save()
  ctx.translate(256, 323)
  for (let layer = 0; layer < 4; layer++) {
    ctx.strokeStyle = project.color + (layer % 2 ? '6a' : 'b8')
    ctx.lineWidth = layer === 3 ? 4 : 2
    ctx.beginPath()
    for (let point = 0; point <= 6; point++) {
      const angle = (Math.PI / 3) * point + Math.PI / 6
      const radius = 77 + layer * 25
      ctx.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius)
    }
    ctx.stroke()
  }
  ctx.fillStyle = project.color
  ctx.font = '500 69px monospace'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(project.id, 0, 3)
  ctx.restore()
  ctx.fillStyle = '#f2feff'
  ctx.font = 'bold 34px sans-serif'
  ctx.fillText(project.short.toUpperCase(), 36, 576, 440)
  ctx.fillStyle = project.color
  ctx.font = '18px monospace'
  ctx.fillText('OPEN TRANSMISSION', 36, 625)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

function ProjectPanel({ index, motion, onSelect }: {
  index: number
  motion: RefObject<MotionState>
  onSelect: (index: number) => void
}) {
  const project = projects[index]
  const base = monoliths[index]
  const panel = useRef<Group>(null!)
  const hover = useRef(false)
  const texture = useMemo(() => makePanel(project), [project])
  useEffect(() => () => texture.dispose(), [texture])

  useFrame(({ clock }) => {
    const t = motion.current.reduced ? 0 : clock.elapsedTime
    panel.current.position.y = base.y + Math.sin(t * 0.77 + index * 1.6) * 0.17
    panel.current.rotation.y = (index - 1) * -0.15 + Math.sin(t * 0.38 + index) * 0.045
    panel.current.scale.setScalar(MathUtils.lerp(panel.current.scale.x, hover.current ? 1.075 : 1, 0.095))
  })

  return (
    <group ref={panel} position={base}>
      <mesh
        onClick={(event) => {
          event.stopPropagation()
          if (motion.current.progress >= 0.45 && motion.current.progress <= 0.757) onSelect(index)
        }}
        onPointerOver={() => { hover.current = true }}
        onPointerOut={() => { hover.current = false }}
      >
        <boxGeometry args={[3.6, 5.7, 0.2]} />
        <meshPhysicalMaterial color={project.color} metalness={0.52} roughness={0.19} clearcoat={1} transparent opacity={0.31} />
        <Edges color={project.color} />
      </mesh>
      <mesh position={[0, 0, 0.107]} raycast={() => null}>
        <planeGeometry args={[3.45, 5.49]} />
        <meshBasicMaterial map={texture} transparent opacity={0.91} side={DoubleSide} />
      </mesh>
      <Icosahedron args={[0.27, 0]} position={[0, 3.30, 0]}>
        <meshBasicMaterial color={project.color} wireframe toneMapped={false} />
      </Icosahedron>
      <mesh position={[0, -3.54, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.72, 1.76, 48]} />
        <meshBasicMaterial color={project.color} toneMapped={false} side={DoubleSide} />
      </mesh>
    </group>
  )
}

function Boosters({ motion }: { motion: RefObject<MotionState> }) {
  const frame = useRef<Group>(null!)
  const trail = useRef<(Mesh | null)[]>([])
  useFrame(({ clock }) => {
    const { progress, reduced } = motion.current
    const intensity = MathUtils.smoothstep(progress, 0.912, 0.99)
    frame.current.visible = intensity > 0.004
    frame.current.position.z = vehicleZ(progress) + 2.76
    for (let index = 0; index < trail.current.length; index++) {
      const spark = trail.current[index]!
      const flutter = reduced ? 0 : Math.sin(clock.elapsedTime * 60 + index) * 0.16
      spark.scale.y = 0.5 + intensity * 7.8 + flutter
      spark.position.z = spark.scale.y * 0.46
    }
  })
  return (
    <group ref={frame} visible={false}>
      {[-1, 1].map((side, index) => (
        <group key={side} position={[side * 0.66, 0.41, 0]}>
          <mesh ref={(mesh) => { trail.current[index] = mesh }} rotation={[Math.PI / 2, 0, 0]}>
            <coneGeometry args={[0.115, 1, 16]} />
            <meshBasicMaterial color={[0.14, 4.5, 6.5]} toneMapped={false} transparent opacity={0.87} blending={AdditiveBlending} depthWrite={false} />
          </mesh>
          <pointLight intensity={12} distance={8} color="#47deff" />
        </group>
      ))}
    </group>
  )
}

export function Action({ motion, compact, onSelect }: {
  motion: RefObject<MotionState>
  compact: boolean
  onSelect: (index: number) => void
}) {
  return (
    <>
      <Rain motion={motion} compact={compact} />
      {gatePositions.map((z) => <LaserGate key={z} z={z} motion={motion} compact={compact} />)}
      {projects.map(({ id }, index) => <ProjectPanel key={id} index={index} motion={motion} onSelect={onSelect} />)}
      <Boosters motion={motion} />
      <LightCone position={[0, 2.6, -117.3]} radius={6.1} height={10} color="#3384b3" opacity={0.08} rotation={[1.47, 0, 0]} />
    </>
  )
}
