export type Session = { githubId: number; login: string; expiresAt: string }

export type Message = {
  id: number
  name: string
  email: string | null
  phone: string | null
  message: string
  createdAt: string
  readAt: string | null
}

// Fields marked optional are missing from older API versions.

export type ProjectImage = { url: string; width: number; height: number }

export type Project = {
  id: number
  title: string
  titleBs?: string
  slug: string
  summary: string
  summaryBs?: string
  description: string
  descriptionBs?: string
  techStack: string[]
  repoUrl: string | null
  liveUrl: string | null
  sortOrder: number
  published: boolean
  image?: ProjectImage | null
  createdAt: string
  updatedAt: string
}

export type Profile = {
  fullName: string
  headline: string
  headlineBs?: string
  summary: string
  summaryBs?: string
  location: string
  locationBs?: string
  email: string | null
  githubUrl: string | null
  linkedinUrl: string | null
  updatedAt: string
}

export type Experience = {
  id: number
  company: string
  role: string
  roleBs?: string
  location: string
  locationBs?: string
  startDate: string
  endDate: string | null
  description: string
  descriptionBs?: string
  highlights: string[]
  highlightsBs?: string[]
}

export type Education = {
  id: number
  institution: string
  institutionBs?: string
  degree: string
  degreeBs?: string
  field: string
  fieldBs?: string
  startDate: string
  endDate: string | null
  description: string
  descriptionBs?: string
}

export type Skill = {
  id: number
  name: string
  nameBs?: string
  category: string
  categoryBs?: string
  sortOrder: number
}

export type CV = {
  profile: Profile | null
  experience: Experience[]
  education: Education[]
  skills: Skill[]
}
