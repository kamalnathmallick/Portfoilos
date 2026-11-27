export const resume = `${import.meta.env.BASE_URL}KamalNathMallick_Resume.pdf`

export const contact = {
  email: 'kamalnathmallick@gmail.com',
  github: 'https://github.com/kamalnathmallick',
  linkedin: 'https://www.linkedin.com/in/kamalnathmallick/',
  phone: '+91 9164269798',
  location: 'Bangalore, IN',
} as const

export const acts = [
  { number: '01', title: 'Deep Orbit', start: 0, cue: 0.08 },
  { number: '02', title: 'Impact Event', start: 0.18, cue: 0.30 },
  { number: '03', title: 'Core Reconstruction', start: 0.45, cue: 0.60 },
  { number: '04', title: 'Defense Grid', start: 0.75, cue: 0.83 },
  { number: '05', title: 'New Horizon', start: 0.9, cue: 0.96 },
] as const

export function getAct(progress: number) {
  return acts.findLastIndex(({ start }) => progress >= start)
}

export const projects = [
  {
    id: '01',
    name: 'Ayushman Bhava + GhostNet AI',
    short: 'AYUSHMAN BHAVA',
    year: '2026',
    description: 'Unified AI healthcare platform with deception-based intrusion detection for suspicious activity around sensitive health data.',
    stack: ['Next.js', 'FastAPI', 'PostgreSQL', 'TypeScript', 'Python'],
    links: [{ label: 'AYUSHMAN BHAVA', url: 'https://github.com/kamalnathmallick/aithon_ayushmanbhava' }],
    color: '#61f4ff',
  },
  {
    id: '02',
    name: 'Multimodal RAG System',
    short: 'MULTIMODAL RAG',
    year: '2025-2026',
    description: 'PDF and image intelligence system using Gemini and retrieval-augmented generation to cut research time by 80%.',
    stack: ['Python', 'Gemini API', 'RAG', 'OCR'],
    links: [{ label: 'SOURCE REPOSITORY', url: 'https://github.com/kamalnathmallick/Multimodal-RAG-System---AI-Powered-PDF-Image-Chat' }],
    color: '#90baff',
  },
  {
    id: '03',
    name: 'Digital Library System',
    short: 'DIGITAL LIBRARY',
    year: '2025',
    description: 'Role-based web application with JWT/Bcrypt authentication and real-time MySQL trigger updates.',
    stack: ['Java', 'JavaScript', 'MySQL'],
    links: [{ label: 'SOURCE REPOSITORY', url: 'https://github.com/kamalnathmallick/Digital-Library-Management-System' }],
    color: '#ff8a58',
  },
] as const

export const arsenal = ['Java', 'Python', 'TypeScript', 'Next.js', 'FastAPI', 'Gemini API', 'RAG', 'MySQL', 'PostgreSQL', 'IoT']
