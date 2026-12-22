import type { Rules } from './form'

// Same limits as the API.

export const PROJECT_RULES: Rules = {
  title: { label: 'Title', required: true, max: 200, bilingual: true },
  slug: { label: 'Slug', required: true, max: 100 },
  summary: { label: 'Summary', max: 500, bilingual: true },
  description: { label: 'Description', max: 20000, bilingual: true },
  repoUrl: { label: 'Repository link' },
  liveUrl: { label: 'Live link' },
}

export const PROFILE_RULES: Rules = {
  fullName: { label: 'Full name', required: true, max: 100 },
  headline: { label: 'Headline', max: 200, bilingual: true },
  summary: { label: 'Summary', max: 5000, bilingual: true },
  location: { label: 'Location', max: 100, bilingual: true },
  email: { label: 'Email', max: 254 },
  githubUrl: { label: 'GitHub link' },
  linkedinUrl: { label: 'LinkedIn link' },
}

export const EXPERIENCE_RULES: Rules = {
  role: { label: 'Role', required: true, max: 200, bilingual: true },
  company: { label: 'Company', required: true, max: 200 },
  location: { label: 'Location', max: 100, bilingual: true },
  description: { label: 'Description', max: 5000, bilingual: true },
}

export const EDUCATION_RULES: Rules = {
  degree: { label: 'Degree', required: true, max: 200, bilingual: true },
  institution: { label: 'Institution', required: true, max: 200, bilingual: true },
  field: { label: 'Field', max: 200, bilingual: true },
  description: { label: 'Description', max: 5000, bilingual: true },
}

export const SKILL_RULES: Rules = {
  name: { label: 'Name', required: true, max: 50, bilingual: true, sameInBoth: true },
  category: { label: 'Category', max: 50, bilingual: true },
}

export const HIGHLIGHT_RULES: Rules = { highlights: { label: 'Highlights', bilingual: true } }
