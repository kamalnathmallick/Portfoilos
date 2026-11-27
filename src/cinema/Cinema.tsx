import { Component, Suspense, useEffect, useMemo, useRef } from 'react'
import type { ReactNode, RefObject } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useProgress } from '@react-three/drei'
import { ACESFilmicToneMapping, MathUtils, PerspectiveCamera, Vector2, Vector3 } from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { Action } from './Action'
import { Interceptor } from './Interceptor'
import { getShot, monoliths } from './motion'
import type { MotionState } from './motion'
import { World } from './World'

type CinemaProps = {
  motion: RefObject<MotionState>
  compact: boolean
  focus: number | null
  onSelect: (index: number) => void
  onReady: () => void
  onFallback: () => void
}

const lensShader = {
  uniforms: { tDiffuse: { value: null }, warp: { value: 0.001 }, time: { value: 0 }, grain: { value: 0.03 } },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float warp;
    uniform float time;
    uniform float grain;
    varying vec2 vUv;
    void main() {
      vec2 center = vUv - .5;
      vec2 shift = center * dot(center, center) * warp;
      vec3 color = vec3(
        texture2D(tDiffuse, vUv + shift).r,
        texture2D(tDiffuse, vUv).g,
        texture2D(tDiffuse, vUv - shift).b
      );
      float vignette = smoothstep(.15, .73, length(center * vec2(.96, 1.2)));
      float noise = fract(sin(dot(gl_FragCoord.xy + time, vec2(12.9898, 78.233))) * 43758.5453) - .5;
      float lightLevel = sqrt(clamp(dot(color, vec3(.2126, .7152, .0722)), 0., 1.));
      color = max(vec3(0.), color * (1. - vignette * .75) + noise * grain * (.12 + lightLevel * .55));
      gl_FragColor = vec4(color, 1.);
    }
  `,
}

function Lens({ motion, compact }: Pick<CinemaProps, 'motion' | 'compact'>) {
  const { gl, scene, camera, size, viewport } = useThree()
  const pipeline = useMemo(() => {
    const composer = new EffectComposer(gl)
    const render = new RenderPass(scene, camera)
    const bloom = new UnrealBloomPass(new Vector2(512, 512), 1.4, 0.34, 0.9)
    const lens = new ShaderPass(lensShader)
    const output = new OutputPass()
    composer.addPass(render)
    composer.addPass(bloom)
    composer.addPass(lens)
    composer.addPass(output)
    return { composer, bloom, lens, output }
  }, [camera, gl, scene])

  useEffect(() => {
    pipeline.composer.setPixelRatio(Math.min(viewport.dpr, compact ? 1 : 1.5))
    pipeline.composer.setSize(size.width, size.height)
  }, [compact, pipeline, size.width, size.height, viewport.dpr])

  useEffect(() => () => {
    pipeline.bloom.dispose()
    pipeline.lens.dispose()
    pipeline.output.dispose()
    pipeline.composer.dispose()
  }, [pipeline])

  useFrame(({ clock }, delta) => {
    const { speed, reduced } = motion.current
    Object.assign(pipeline.lens.uniforms.warp, { value: reduced ? 0 : 0.003 + speed * 0.049 })
    Object.assign(pipeline.lens.uniforms.time, { value: reduced ? 0 : clock.elapsedTime })
    Object.assign(pipeline.lens.uniforms.grain, { value: compact ? 0.018 : 0.03 })
    pipeline.composer.render(delta)
  }, 1)

  return null
}

function CameraRig({ motion, focus }: Pick<CinemaProps, 'motion' | 'focus'>) {
  const vectors = useMemo(() => ({
    eye: new Vector3(), target: new Vector3(), focusEye: new Vector3(),
  }), [])
  const focusWeight = useRef(0)
  const targetIndex = useRef(0)

  useFrame(({ camera, clock }, delta) => {
    if (!(camera instanceof PerspectiveCamera)) return
    const time = Math.min(delta, 0.08)
    const state = motion.current
    const last = state.progress
    const target = focus === null ? state.target : state.progress
    const progress = state.reduced ? target : MathUtils.damp(state.progress, target, 9, time)
    const velocity = MathUtils.damp(state.velocity, delta > 0 ? (progress - last) / delta : 0, 7.5, time)
    Object.assign(state, { progress, velocity, speed: state.reduced ? 0 : MathUtils.clamp(Math.abs(velocity) * 1.5, 0, 1) })

    const { eye, target: look, focusEye } = vectors
    getShot(state.progress, eye, look)

    if (focus !== null) targetIndex.current = focus
    focusWeight.current = state.reduced
      ? Number(focus !== null)
      : MathUtils.damp(focusWeight.current, Number(focus !== null), 5.4, time)
    if (focusWeight.current > 0.005) {
      const panel = monoliths[targetIndex.current]
      focusEye.copy(panel).add(new Vector3(0.8, 0.65, state.compact ? 12 : 8.6))
      eye.lerp(focusEye, focusWeight.current)
      look.lerp(panel, focusWeight.current)
    }

    if (state.compact) eye.lerp(look, -0.14 * (1 - focusWeight.current))
    const shake = state.speed ** 1.2 * 0.18
    eye.x += Math.sin(clock.elapsedTime * 52) * shake
    eye.y += Math.cos(clock.elapsedTime * 57) * shake * 0.67
    camera.position.copy(eye)
    camera.lookAt(look)

    const chase = MathUtils.smoothstep(state.progress, 0.17, 0.23) * (1 - MathUtils.smoothstep(state.progress, 0.42, 0.47))
    const wide = 45 + state.speed * 25 * chase + 5 * Number(state.compact)
    const nextFov = MathUtils.lerp(wide, 35, focusWeight.current)
    if (Math.abs(camera.fov - nextFov) > 0.01) {
      camera.setFocalLength(camera.getFilmHeight() / (2 * Math.tan(MathUtils.degToRad(nextFov) / 2)))
    }
  }, -2)

  return null
}

function Readiness({ onReady }: { onReady: () => void }) {
  const { gl, scene, camera } = useThree()
  const didWarm = useRef(false)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])

  useFrame(() => {
    if (didWarm.current) return
    didWarm.current = true
    gl.compileAsync(scene, camera).catch(() => undefined).then(() => {
      requestAnimationFrame(() => { if (mounted.current) onReady() })
    })
  })
  return null
}

class SceneBoundary extends Component<{ children: ReactNode; onFallback: () => void }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch() {
    this.props.onFallback()
  }

  render() {
    return this.state.failed ? null : this.props.children
  }
}

export function Cinema(props: CinemaProps) {
  const { focus, compact, motion, onSelect, onReady, onFallback } = props
  return (
    <SceneBoundary onFallback={onFallback}>
      <Canvas
        camera={{ position: [4.7, 0.48, -4.5], fov: 45, near: 0.075, far: 900 }}
        dpr={compact ? 1 : [1, 2]}
        gl={{ antialias: false, powerPreference: 'high-performance', toneMapping: ACESFilmicToneMapping }}
        fallback="WebGL cinema unavailable in this browser."
        resize={{ scroll: false }}
        onCreated={({ gl }) => {
          gl.toneMappingExposure = 1.05
          gl.domElement.addEventListener('webglcontextlost', onFallback, { once: true })
        }}
      >
        <Suspense fallback={null}>
          <World motion={motion} compact={compact} />
          <CameraRig motion={motion} focus={focus} />
          <Interceptor motion={motion} />
          <Action motion={motion} compact={compact} onSelect={onSelect} />
          <Lens motion={motion} compact={compact} />
          <Readiness onReady={onReady} />
        </Suspense>
      </Canvas>
    </SceneBoundary>
  )
}

export function CinemaLoader({ loaded }: { loaded: boolean }) {
  const { active, progress } = useProgress()
  const count = loaded ? 100 : active ? Math.min(94, Math.round(progress)) : 86
  return (
    <div className={`loader ${loaded ? 'loader--ready' : ''}`} aria-hidden={loaded}>
      <div className="loader__scanner" />
      <div className="loader__body" role="status">
        <div className="loader__caption"><span>INITIALIZING CINEMA</span><span>{count}%</span></div>
        <div className="loader__track"><span style={{ width: `${count}%` }} /></div>
      </div>
    </div>
  )
}
