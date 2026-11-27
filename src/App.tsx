import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowUpRight, AudioLines, ChevronRight, Crosshair, Radio, VolumeX, X } from 'lucide-react'
import { acts, arsenal, contact, getAct, projects } from './portfolio'
import type { MotionState } from './cinema/motion'

const Cinema = lazy(() => import('./cinema/Cinema').then((module) => ({ default: module.Cinema })))
const CinemaLoader = lazy(() => import('./cinema/Cinema').then((module) => ({ default: module.CinemaLoader })))

function AudioControl() {
  const [enabled, setEnabled] = useState(false)
  const machine = useRef<{ context: AudioContext; gain: GainNode } | null>(null)

  useEffect(() => () => { void machine.current?.context.close().catch(() => undefined) }, [])

  async function toggle() {
    if (!('AudioContext' in window)) return
    try {
      if (!machine.current) {
        const context = new AudioContext()
        const gain = context.createGain()
        gain.gain.value = 0
        const filter = context.createBiquadFilter()
        filter.type = 'lowpass'
        filter.frequency.value = 115
        filter.connect(gain)
        gain.connect(context.destination)
        for (const [index, hz] of [45, 49.8, 69].entries()) {
          const voice = context.createOscillator()
          voice.type = index === 0 ? 'triangle' : 'sine'
          voice.frequency.value = hz
          voice.connect(filter)
          voice.start()
        }
        machine.current = { context, gain }
      }
      const { context, gain } = machine.current
      await context.resume()
      gain.gain.setTargetAtTime(enabled ? 0 : 0.022, context.currentTime, 0.19)
      setEnabled(!enabled)
    } catch {
      setEnabled(false)
    }
  }

  return (
    <button className="button audio" type="button" aria-pressed={enabled} aria-label="Cinema audio" onClick={() => { void toggle() }}>
      {enabled ? <AudioLines size={16} aria-hidden /> : <VolumeX size={16} aria-hidden />}
      <span>Cinema Audio</span>
    </button>
  )
}

function Brief({ index, onClose }: { index: number; onClose: () => void }) {
  const project = projects[index]
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    dialog.current?.showModal()
  }, [])

  return (
    <dialog
      ref={dialog}
      className="mission-dialog"
      aria-labelledby="brief-title"
      onCancel={(event) => { event.preventDefault(); onClose() }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose() }}
    >
      <div className="mission-dialog__surface">
        <button type="button" className="button mission-dialog__close" onClick={onClose} aria-label="Close mission brief"><X size={20} aria-hidden /></button>
        <p className="eyebrow"><Crosshair size={16} aria-hidden /> Mission {project.id} <span className="dialog-year">{project.year}</span></p>
        <h2 id="brief-title">{project.name}</h2>
        <p className="mission-description">{project.description}</p>
        <ul className="stack" aria-label="Technology stack">{project.stack.map((item) => <li key={item}>{item}</li>)}</ul>
      </div>
    </dialog>
  )
}

function Recon() {
  return (
    <div className="recon">
      <p className="eyebrow"><Crosshair size={15} aria-hidden /> Act 04 / Orbital Recon</p>
      <h2>FIELD INTELLIGENCE</h2>
      <dl>
        <div><dt>Core Arsenal</dt><dd>{arsenal.join(' · ')}</dd></div>
        <div><dt>Field Ops</dt><dd>JB Portals · Full Stack Intern<br /><span>3+ apps · 40% less manual effort</span></dd></div>
        <div><dt>Recognition</dt><dd>Runner-Up, AITHON 2026 (DSCE)<br />YUVAAN National AI Hackathon (IIT Hyderabad)<br /><span>8 industry certifications · Google, IBM, Copado, Tata</span></dd></div>
      </dl>
    </div>
  )
}

function Extraction() {
  return (
    <div className="extraction">
      <p className="eyebrow"><span className="signal-dot" /> Act 05 / Extraction</p>
      <h2>INITIATE<br />NEXT MISSION</h2>
      <div className="extraction__links">
        <a href={contact.github} target="_blank" rel="noreferrer">GitHub <ArrowUpRight size={13} aria-hidden /></a>
        <a href={contact.linkedin} target="_blank" rel="noreferrer">LinkedIn <ArrowUpRight size={13} aria-hidden /></a>
      </div>
    </div>
  )
}

export default function App() {
  const [act, setAct] = useState(0)
  const [mission, setMission] = useState<number | null>(null)
  const [ready, setReady] = useState(false)
  const [fallback, setFallback] = useState(false)
  const [compact, setCompact] = useState(() => window.matchMedia('(max-width: 760px), (pointer: coarse)').matches)
  const motion = useRef<MotionState>({ target: 0, progress: 0, velocity: 0, speed: 0, compact, reduced: false })
  const meter = useRef<HTMLDivElement>(null)

  const onReady = useCallback(() => setReady(true), [])
  const onFallback = useCallback(() => {
    setFallback(true)
    setReady(true)
  }, [])
  const onSelect = useCallback((index: number) => setMission(index), [])

  useEffect(() => {
    const small = window.matchMedia('(max-width: 760px), (pointer: coarse)')
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
    function updatePreferences() {
      motion.current.compact = small.matches
      motion.current.reduced = reduce.matches
      setCompact(small.matches)
    }
    updatePreferences()
    small.addEventListener('change', updatePreferences)
    reduce.addEventListener('change', updatePreferences)
    return () => {
      small.removeEventListener('change', updatePreferences)
      reduce.removeEventListener('change', updatePreferences)
    }
  }, [])

  useEffect(() => {
    function syncScroll() {
      const range = Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
      const progress = Math.max(0, Math.min(1, window.scrollY / range))
      motion.current.target = progress
      meter.current?.style.setProperty('--progress', `${progress * 100}%`)
      setAct(getAct(progress))
    }
    syncScroll()
    window.addEventListener('scroll', syncScroll, { passive: true })
    window.addEventListener('resize', syncScroll)
    return () => {
      window.removeEventListener('scroll', syncScroll)
      window.removeEventListener('resize', syncScroll)
    }
  }, [])

  function jump(index: number) {
    window.scrollTo({
      top: Math.round((document.documentElement.scrollHeight - window.innerHeight) * acts[index].cue),
      behavior: motion.current.reduced ? 'instant' : 'smooth',
    })
  }

  return (
    <>
      <div className="scroll-track" aria-hidden />
      <main className="film" data-act={act + 1}>
        <header className="hud">
          <button className="brand" type="button" onClick={() => jump(0)} aria-label="Protocol GhostNet, back to Ignition">
            <span className="brand__icon"><Radio size={20} strokeWidth={1.5} aria-hidden /></span>
            <span><span className="brand__name">KNM <span>//</span></span><strong>PROTOCOL: GHOSTNET</strong></span>
          </button>
          <div className="hud__right"><AudioControl /></div>
        </header>

        <div className="stage">
          <div className={`stage__fallback ${fallback ? 'stage__fallback--active' : ''}`} aria-hidden />
          {!fallback && (
            <div className="stage__canvas" aria-label="Interactive 3D action scene">
              <Suspense fallback={null}>
                <Cinema motion={motion} compact={compact} focus={mission} onSelect={onSelect} onReady={onReady} onFallback={onFallback} />
              </Suspense>
            </div>
          )}
          <div className="stage__grade" aria-hidden />
          <div className="frame-marks" aria-hidden><i /><i /><i /><i /></div>

          <div className={`subtitle ${ready ? 'subtitle--ready' : ''}`} key={act} aria-hidden={!ready} inert={!ready}>
            {act === 0 && (
              <div className="hero">
                <p className="eyebrow"><span className="signal-dot" /> Act 01 / Ignition</p>
                <h1>KAMAL NATH<br /><span>MALLICK</span></h1>
                <p className="hero__role">FULL-STACK · AI · CYBERSECURITY</p>
              </div>
            )}
            {act === 1 && (
              <div className="breach">
                <p className="eyebrow"><span className="signal-dot" /> Act 02 / The Breach</p>
                <p>Turning raw data and cyber threats into intelligent, production-grade systems.</p>
              </div>
            )}
            {act === 2 && (
              <div className="vault">
                <p className="eyebrow"><Crosshair size={15} aria-hidden /> Act 03 / The Vault</p>
                <div className="vault__projects" aria-label="Project mission briefs">
                  {projects.map((project, index) => (
                    <button type="button" key={project.id} onClick={() => onSelect(index)} aria-label={`Open ${project.name} mission brief`}>
                      <span>{project.id}</span>{project.short}<ChevronRight size={14} aria-hidden />
                    </button>
                  ))}
                </div>
              </div>
            )}
            {act === 3 && <Recon />}
            {act === 4 && <Extraction />}
          </div>
        </div>

        <footer className="deck">
          <nav className="acts" aria-label="Film chapters" ref={meter}>
            <div className="acts__rail" aria-hidden><span /></div>
            {acts.map((chapter, index) => (
              <button type="button" key={chapter.number} aria-current={act === index ? 'step' : undefined} onClick={() => jump(index)}>
                <span>{chapter.number}</span><span>{chapter.title}</span>
              </button>
            ))}
          </nav>
          <button className="advance" type="button" onClick={() => jump(act === 4 ? 0 : act + 1)}>
            {act === 4 ? 'Replay film' : act === 0 ? 'Scroll to engage' : 'Next act'}<span><ArrowDown size={16} aria-hidden /></span>
          </button>
        </footer>
        <Suspense fallback={<div className="loader"><div className="loader__body"><div className="loader__caption"><span>INITIALIZING CINEMA</span><span>0%</span></div><div className="loader__track" /></div></div>}>
          <CinemaLoader loaded={ready} />
        </Suspense>
      </main>
      {mission !== null && <Brief index={mission} onClose={() => setMission(null)} />}
    </>
  )
}
