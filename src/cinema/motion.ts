import { CatmullRomCurve3, MathUtils, Vector3 } from 'three'

export interface MotionState {
  target: number
  progress: number
  velocity: number
  speed: number
  compact: boolean
  reduced: boolean
}

export const monoliths = [
  new Vector3(-7.1, 3.9, -154.5),
  new Vector3(0, 4.05, -157),
  new Vector3(7.1, 3.9, -154.5),
]

const shots = [
  { at: 0, eye: [4.7, 0.48, -4.5], look: [1.85, 0.95, 3.3] },
  { at: 0.08, eye: [5.5, 0.7, -1.4], look: [1.45, 0.95, 2.8] },
  { at: 0.145, eye: [4.1, 1.4, 2.7], look: [0, 0.95, -4.1] },
  { at: 0.18, eye: [0.6, 1.65, 1.3], look: [0, 1.2, -14] },
  { at: 0.25, eye: [0.4, 1.78, -25], look: [0, 1.4, -44] },
  { at: 0.36, eye: [-0.36, 1.62, -74], look: [0, 1.28, -100] },
  { at: 0.45, eye: [1.6, 2.65, -113.3], look: [0, 2.85, -145] },
  { at: 0.55, eye: [9.8, 4.5, -135.3], look: [0.6, 4, -154.8] },
  { at: 0.645, eye: [0, 4.8, -136.5], look: [0, 4.05, -156] },
  { at: 0.73, eye: [-10, 5.2, -138], look: [-0.7, 4.2, -155] },
  { at: 0.75, eye: [-13, 11.8, -140], look: [0, 7, -168] },
  { at: 0.825, eye: [-23, 64, -166], look: [8, 14, -230] },
  { at: 0.89, eye: [11, 38, -169], look: [0, 6, -234] },
  { at: 0.93, eye: [2.7, 2.65, -183], look: [0, 1.6, -224] },
  { at: 0.965, eye: [1.2, 1.9, -199], look: [0, 5.5, -255] },
  { at: 1, eye: [0, 2.3, -210], look: [0, 32, -345] },
]
const path = new CatmullRomCurve3(shots.map(({ eye }) => new Vector3(...eye)))
const aim = new CatmullRomCurve3(shots.map(({ look }) => new Vector3(...look)))

export function getShot(progress: number, eye: Vector3, look: Vector3) {
  const index = Math.min(shots.length - 2, shots.findLastIndex(({ at }) => progress >= at))
  const local = MathUtils.inverseLerp(shots[index].at, shots[index + 1].at, progress)
  const t = (index + local) / (shots.length - 1)
  path.getPoint(t, eye)
  aim.getPoint(t, look)
}

export function vehicleZ(p: number) {
  if (p < 0.18) return MathUtils.lerp(3.5, -4.4, MathUtils.smoothstep(p, 0.09, 0.18))
  if (p < 0.45) return MathUtils.lerp(-4.4, -121, MathUtils.inverseLerp(0.18, 0.45, p))
  if (p < 0.75) return MathUtils.lerp(-121, -144, MathUtils.smoothstep(p, 0.45, 0.62))
  if (p < 0.9) return MathUtils.lerp(-144, -187, MathUtils.smoothstep(p, 0.75, 0.9))
  const time = MathUtils.inverseLerp(0.9, 1, p)
  return MathUtils.lerp(-187, -379, time * time)
}

export function randomFrom(seed: number) {
  let state = seed
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 4294967296
  }
}
