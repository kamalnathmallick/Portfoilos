import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import Lenis from 'lenis'
import { ArrowDown, ArrowDownRight, ArrowUpRight, Check, Copy, Download, Menu, X } from 'lucide-react'
import { Canvas } from '@react-three/fiber'
import { useProgress } from '@react-three/drei'
import { CinematicPostprocess, OrbitalScene } from './scene/OrbitalScene'
import { acts, arsenal, contact, getAct, projects, resume } from './portfolio'
import './style.css'

type PickedProject = typeof projects[number] | null

function LoadingCurtain({ sceneReady }: { sceneReady: boolean }) {
  const { active, progress } = useProgress()
  const [hidden, setHidden] = useState(false)
  useEffect(() => {
    if (!active && progress >= 100 && sceneReady) {
      const timeout = window.setTimeout(() => setHidden(true), 420)
      return () => window.clearTimeout(timeout)
    }
    return undefined
  }, [active, progress, sceneReady])
  useEffect(() => {
    const timeout = window.setTimeout(() => setHidden(true), 10000)
    return () => window.clearTimeout(timeout)
  }, [])
  const percent = active ? Math.min(98, Math.round(progress)) : sceneReady ? 100 : 96
  return (
    <div className={`preloader ${hidden ? 'preloader--done' : ''}`} aria-hidden={hidden} role={hidden ? undefined : 'status'} aria-live="polite">
      <div className="preloader__mark">OI<span>�</span></div>
      <div className="preloader__label"><span>INITIALIZING ORBITAL SYSTEMS</span><span>{percent}%</span></div>
      <div className="preloader__line"><i style={{ width: `${percent}%` }} /></div>
    </div>
  )
}

function ProjectConsole({ project, index, onOpen }: { project: typeof projects[number]; index: number; onOpen: (project: PickedProject) => void }) {
  return (
    <button className={`console console--${index + 1}`} onClick={() => onOpen(project)} aria-label={`Open ${project.name} project details`}>
      <span className="console__top"><span>MODULE {project.id}</span><span className="console__signal"><i /> DATA LINK</span></span>
      <span className="console__glyph" aria-hidden="true"><i /><i /><i /></span>
      <span className="console__title">{project.short}</span>
      <span className="console__bottom"><span>{project.year}</span><span>OPEN FILE <ArrowUpRight size={12} /></span></span>
    </button>
  )
}

function App() {
  const progressRef = useRef(0)
  const barRef = useRef<HTMLDivElement>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const activeActRef = useRef(0)
  const [activeAct, setActiveAct] = useState(0)
  const [picked, setPicked] = useState<PickedProject>(null)
  const [copied, setCopied] = useState(false)
  const [sceneReady, setSceneReady] = useState(false)
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [mobile, setMobile] = useState(() => window.matchMedia('(max-width: 767px)').matches)
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    const mobileQuery = window.matchMedia('(max-width: 767px)')
    const updateMotion = () => setReducedMotion(motionQuery.matches)
    const updateMobile = () => setMobile(mobileQuery.matches)
    motionQuery.addEventListener('change', updateMotion)
    mobileQuery.addEventListener('change', updateMobile)
    return () => {
      motionQuery.removeEventListener('change', updateMotion)
      mobileQuery.removeEventListener('change', updateMobile)
    }
  }, [])

  useEffect(() => {
    const update = (progress: number) => {
      const normalized = Math.min(1, Math.max(0, progress))
      progressRef.current = normalized
      if (barRef.current) barRef.current.style.transform = `scaleX(${normalized})`
      const nextAct = getAct(normalized)
      if (nextAct !== activeActRef.current) {
        activeActRef.current = nextAct
        setActiveAct(nextAct)
      }
    }

    if (reducedMotion) {
      const nativeScroll = () => {
        const limit = document.documentElement.scrollHeight - window.innerHeight
        update(limit > 0 ? window.scrollY / limit : 0)
      }
      nativeScroll()
      window.addEventListener('scroll', nativeScroll, { passive: true })
      window.addEventListener('resize', nativeScroll)
      return () => {
        window.removeEventListener('scroll', nativeScroll)
        window.removeEventListener('resize', nativeScroll)
      }
    }

    const lenis = new Lenis({ duration: 1.08, smoothWheel: true, syncTouch: false, wheelMultiplier: 0.92, touchMultiplier: 1.05, autoRaf: true })
    lenis.on('scroll', ({ progress }) => update(progress))
    return () => lenis.destroy()
  }, [reducedMotion])

  useEffect(() => {
    if (picked) dialogRef.current?.showModal()
    else if (dialogRef.current?.open) dialogRef.current.close()
  }, [picked])

  const goToAct = (index: number) => {
    setMenuOpen(false)
    document.getElementById(`act-${index + 1}`)?.scrollIntoView({ behavior: reducedMotion ? 'instant' : 'smooth', block: 'start' })
  }

  const copyEmail = async () => {
    await navigator.clipboard.writeText(contact.email)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1600)
  }

  const closeDialog = () => {
    setPicked(null)
    document.querySelector<HTMLButtonElement>('.console:focus')?.focus()
  }

  return (
    <>
      <div className="scene-backdrop" aria-hidden="true">
        <Canvas camera={{ position: [0, 1, 12], fov: 42, near: 0.1, far: 180 }} dpr={mobile ? 1 : [1, 1.5]} gl={{ antialias: true, powerPreference: 'high-performance', alpha: false }}>
          <OrbitalScene progress={progressRef} compact={mobile} reducedMotion={reducedMotion} onReady={() => setSceneReady(true)} />
          {!mobile && <CinematicPostprocess />}
        </Canvas>
      </div>
      <LoadingCurtain sceneReady={sceneReady} />

      <header className="topbar">
        <a className="brand" href="#act-1" aria-label="Orbital Impact, top"><span className="brand__symbol">?</span><span>KNM <b>//</b> ORBITAL IMPACT</span></a>
        <nav className={`topbar__nav ${menuOpen ? 'topbar__nav--open' : ''}`} aria-label="Portfolio sections">
          {acts.map((act, index) => <button key={act.number} className={activeAct === index ? 'is-active' : ''} onClick={() => goToAct(index)}><span>{act.number}</span>{act.title}</button>)}
        </nav>
        <div className="topbar__actions">
          <a className="resume-link" href={resume} download><span>RESUME</span><Download size={14} /></a>
          <button className="menu-toggle" onClick={() => setMenuOpen((open) => !open)} aria-label={menuOpen ? 'Close navigation' : 'Open navigation'} aria-expanded={menuOpen}>{menuOpen ? <X /> : <Menu />}</button>
        </div>
      </header>

      <div className="hud hud--left" aria-hidden="true"><span>ORBITAL / 03</span><i /><span>SECTOR 21� 08' N</span></div>
      <div className="hud hud--right" aria-hidden="true"><span>FLIGHT PATH</span><b>{String(activeAct + 1).padStart(2, '0')} <em>/ 05</em></b><span>SCROLL TO NAVIGATE</span></div>

      <main className="acts">
        <section className="act act--hero" id="act-1" aria-labelledby="hero-title">
          <div className="section-kicker"><span>01 / DEEP ORBIT</span><span>ORBITAL AI CORE � DORMANT</span></div>
          <div className="hero-copy">
            <p className="eyebrow"><i /> SYSTEMS ENGINEER � BENGALURU, INDIA</p>
            <h1 id="hero-title">ORBITAL<br /><span>IMPACT</span></h1>
            <div className="hero-subline"><span>KAMAL NATH MALLICK</span><i /> <span>FULL-STACK � AI � CYBERSECURITY</span></div>
          </div>
          <div className="hero-foot"><span className="scroll-prompt"><ArrowDown size={15} /> SCROLL TO INITIATE</span><span className="hero-coordinate">12.9716� N &nbsp; 77.5946� E</span></div>
          <span className="act-number">01</span>
        </section>

        <section className="act act--impact" id="act-2" aria-labelledby="impact-title">
          <div className="section-kicker"><span>02 / IMPACT EVENT</span><span>COLLISION COURSE � T-00:03</span></div>
          <div className="impact-copy">
            <p className="eyebrow"><i className="eyebrow--orange" /> CRITICAL EVENT DETECTED</p>
            <h2 id="impact-title">PRESSURE<br /><span>IS A SIGNAL.</span></h2>
            <p className="impact-line">Built to stay resilient under pressure-<br className="desktop-break" />turning chaos into intelligent systems.</p>
          </div>
          <div className="impact-readout"><span>IMPACT VELOCITY</span><b>42.8 <i>KM/S</i></b><span>SHIELD INTEGRITY <b className="readout--danger">COMPROMISED</b></span></div>
          <span className="act-number">02</span>
        </section>

        <section className="act act--projects" id="act-3" aria-labelledby="projects-title">
          <div className="section-kicker"><span>03 / CORE RECONSTRUCTION</span><span>SELECTED WORKS � 03 MODULES</span></div>
          <div className="project-heading"><p className="eyebrow"><i className="eyebrow--cyan" /> TRANSMISSION ARCHIVE</p><h2 id="projects-title">SELECTED <span>WORKS</span></h2><p>Three systems. One orbit.</p></div>
          <div className="console-grid">{projects.map((project, index) => <ProjectConsole key={project.id} project={project} index={index} onOpen={setPicked} />)}</div>
          <div className="project-hint"><span>CLICK A MODULE TO INSPECT</span><span>CORE RECONSTRUCTION <i>������</i> 72%</span></div>
          <span className="act-number">03</span>
        </section>

        <section className="act act--telemetry" id="act-4" aria-labelledby="telemetry-title">
          <div className="section-kicker"><span>04 / DEFENSE GRID ONLINE</span><span>THREAT SURFACE � CONTAINED</span></div>
          <div className="telemetry-heading"><p className="eyebrow"><i className="eyebrow--cyan" /> SYSTEMS NOMINAL</p><h2 id="telemetry-title">TACTICAL<br /><span>TELEMETRY</span></h2></div>
          <div className="telemetry-grid">
            <article className="telemetry-card telemetry-card--wide"><span className="card-label">SYSTEMS STACK <i>01-10</i></span><div className="stack-tags">{arsenal.map((item) => <span key={item}>{item}</span>)}</div></article>
            <article className="telemetry-card"><span className="card-label">EXPERIENCE <i>01</i></span><h3>JB PORTALS</h3><p>FULL-STACK INTERN</p><div className="card-metric"><b>3+</b><span>END-TO-END APPS</span><i /><b>40%</b><span>LESS MANUAL EFFORT</span></div></article>
            <article className="telemetry-card"><span className="card-label">RECOGNITION <i>03</i></span><ul><li><b>RUNNER-UP</b><span>AITHON 2026 � DSCE</span></li><li><b>YUVAAN</b><span>NATIONAL AI HACKATHON � IIT HYDERABAD</span></li><li><b>8 CERTS</b><span>GOOGLE � IBM � COPADO � TATA</span></li></ul></article>
          </div>
          <span className="act-number">04</span>
        </section>

        <section className="act act--contact" id="act-5" aria-labelledby="contact-title">
          <div className="section-kicker"><span>05 / NEW HORIZON</span><span>CHANNEL OPEN � AWAITING TRANSMISSION</span></div>
          <div className="contact-copy"><p className="eyebrow"><i /> END OF TRANSMISSION</p><h2 id="contact-title">INITIATE<br /><span>CONTACT</span></h2><button className="email-copy" onClick={copyEmail}>{copied ? <Check size={15} /> : <Copy size={15} />}{copied ? 'EMAIL COPIED' : contact.email}</button></div>
          <div className="contact-actions"><a className="download-cta" href={resume} download><span>DOWNLOAD RESUME (PDF)</span><Download size={16} /></a><div className="contact-links"><a href={contact.github} target="_blank" rel="noreferrer">GH&nbsp; GITHUB <ArrowUpRight size={12} /></a><a href={contact.linkedin} target="_blank" rel="noreferrer">in&nbsp; LINKEDIN <ArrowUpRight size={12} /></a><a href={`tel:${contact.phone.replaceAll(' ', '')}`}>{contact.phone}</a><span>{contact.location}</span></div></div>
          <div className="contact-orbit" aria-hidden="true"><span>?</span><i /></div>
          <span className="act-number">05</span>
        </section>
      </main>

      <div className="progress-track" aria-hidden="true"><div ref={barRef} className="progress-track__bar" /></div>
      <div className="chapter-rail" aria-label="Current chapter">
        <span>{String(activeAct + 1).padStart(2, '0')}</span><i /><span>{acts[activeAct]?.title.toUpperCase()}</span>
      </div>
      <div className="scroll-cue" aria-hidden="true"><span>SCROLL</span><ArrowDownRight size={14} /></div>

      <dialog ref={dialogRef} className="project-dialog" onClick={(event) => { if (event.target === dialogRef.current) closeDialog() }} onClose={() => setPicked(null)}>
        {picked && <div className="dialog-content" style={{ '--project-accent': picked.color } as CSSProperties}>
          <div className="dialog-top"><span>MISSION FILE // {picked.id}</span><button onClick={closeDialog} aria-label="Close project details"><X size={19} /></button></div>
          <div className="dialog-id">{picked.id}</div><p className="eyebrow"><i /> PROJECT MODULE � {picked.year}</p>
          <h2>{picked.name}</h2><p className="dialog-description">{picked.description}</p>
          <div className="dialog-stack-label">TECHNOLOGY PAYLOAD</div><div className="dialog-stack">{picked.stack.map((item) => <span key={item}>{item}</span>)}</div>
          <div className="dialog-links">{picked.links.map((link) => <a className="dialog-link" key={link.url} href={link.url} target="_blank" rel="noreferrer">{link.label} <ArrowUpRight size={14} /></a>)}<a className="dialog-link dialog-link--profile" href={contact.github} target="_blank" rel="noreferrer">GITHUB PROFILE <ArrowUpRight size={14} /></a></div>
        </div>}
      </dialog>

      <footer className="footer-note"><span>KNM // ORBITAL IMPACT</span><span>DESIGNED FOR THE UNKNOWN <i>?</i></span></footer>
    </>
  )
}

export default App
