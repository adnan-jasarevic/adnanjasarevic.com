declare module 'virtual:baked' {
  import type { CV, Project } from './api'

  const baked: {
    cv: CV | null
    projects: Project[] | null
    // API image URL, version included, to the file in this build.
    images: Record<string, string>
  }
  export default baked
}
