export const contact = {
  github: 'https://github.com/kamalnathmallick',
  linkedin: 'https://www.linkedin.com/in/kamalnathmallick/',
}

export const acts = [
  { number: '01', title: 'Ignition', start: 0, cue: 0 },
  { number: '02', title: 'The Breach', start: 0.18, cue: 0.26 },
  { number: '03', title: 'The Vault', start: 0.45, cue: 0.59 },
  { number: '04', title: 'Orbital Recon', start: 0.75, cue: 0.83 },
  { number: '05', title: 'Extraction', start: 0.9, cue: 0.96 },
] as const

export function getAct(progress: number) {
  return acts.findLastIndex(({ start }) => progress >= start)
}

export const projects = [
  {
    id: '01',
    name: 'Ayushman Bhava + GhostNet AI',
    short: 'Ayushman Bhava',
    year: '2026',
    description: 'An AI-enabled healthcare platform with deception-based intrusion detection to identify suspicious activity around sensitive health data.',
    stack: ['Next.js', 'FastAPI', 'PostgreSQL', 'TypeScript', 'Python'],
    color: '#4bf7ff',
  },
  {
    id: '02',
    name: 'Multimodal RAG System',
    short: 'Multimodal RAG',
    year: '2025–2026',
    description: 'A Gemini-powered document intelligence system for PDFs and images that cut manual research time by 80%.',
    stack: ['Python', 'Gemini API', 'RAG', 'OCR'],
    color: '#75aaff',
  },
  {
    id: '03',
    name: 'Digital Library System',
    short: 'Digital Library',
    year: '2025',
    description: 'A digital library with role-based access, JWT and Bcrypt authentication, and real-time inventory updates through MySQL triggers.',
    stack: ['Java', 'JavaScript', 'MySQL'],
    color: '#ff5c62',
  },
] as const

export const arsenal = ['Java', 'Python', 'TypeScript', 'Next.js', 'FastAPI', 'Gemini API', 'RAG', 'MySQL', 'PostgreSQL', 'IoT']
