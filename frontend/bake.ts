import { createHash } from 'node:crypto'
import { setTimeout as sleep } from 'node:timers/promises'
import type { Plugin } from 'vite'

// The API sleeps when idle and takes about a minute to wake.
const TIMEOUT_MS = 90_000
const RETRY_AFTER_MS = 5_000
const MAX_RETRY_AFTER_MS = 60_000
const MAX_IMAGE_BYTES = 5 * 1024 * 1024

const MODULE_ID = 'virtual:baked'
const RESOLVED_ID = '\0' + MODULE_ID

type Rec = Record<string, unknown>
type Check = (value: unknown) => boolean

const isText: Check = (v) => typeof v === 'string'
const isTextOrNull: Check = (v) => v === null || isText(v)
const isDate: Check = (v) => isText(v) && !Number.isNaN(Date.parse(v as string))
const isDateOrNull: Check = (v) => v === null || isDate(v)
const isId: Check = (v) => Number.isSafeInteger(v)
const isSize: Check = (v) => Number.isSafeInteger(v) && (v as number) > 0
const optional = (check: Check): Check => (v) => v === undefined || check(v)
const listOf = (check: Check): Check => (v) => Array.isArray(v) && v.every(check)
const shape = (fields: Record<string, Check>): Check => (v) =>
  typeof v === 'object' && v !== null && Object.entries(fields).every(([key, check]) => check((v as Rec)[key]))

const isImage: Check = (v) => v === null || shape({ url: isText, width: isSize, height: isSize })(v)

const isCV = shape({
  profile: (v) =>
    v === null ||
    shape({
      fullName: isText,
      headline: isText,
      summary: isText,
      location: isText,
      email: isTextOrNull,
      githubUrl: isTextOrNull,
      linkedinUrl: isTextOrNull,
      updatedAt: isDate,
      headlineBs: optional(isText),
      summaryBs: optional(isText),
      locationBs: optional(isText),
    })(v),
  experience: listOf(
    shape({
      id: isId,
      company: isText,
      role: isText,
      location: isText,
      startDate: isDate,
      endDate: isDateOrNull,
      description: isText,
      highlights: listOf(isText),
      roleBs: optional(isText),
      locationBs: optional(isText),
      descriptionBs: optional(isText),
      highlightsBs: optional(listOf(isText)),
    }),
  ),
  education: listOf(
    shape({
      id: isId,
      institution: isText,
      degree: isText,
      field: isText,
      startDate: isDate,
      endDate: isDateOrNull,
      description: isText,
      institutionBs: optional(isText),
      degreeBs: optional(isText),
      fieldBs: optional(isText),
      descriptionBs: optional(isText),
    }),
  ),
  skills: listOf(
    shape({
      id: isId,
      name: isText,
      category: isText,
      sortOrder: Number.isFinite,
      nameBs: optional(isText),
      categoryBs: optional(isText),
    }),
  ),
})

const isProjects = listOf(
  shape({
    id: isId,
    title: isText,
    summary: isText,
    description: isText,
    techStack: listOf(isText),
    repoUrl: isTextOrNull,
    liveUrl: isTextOrNull,
    titleBs: optional(isText),
    summaryBs: optional(isText),
    descriptionBs: optional(isText),
    image: optional(isImage),
  }),
)

class RateLimited extends Error {
  waitMs: number
  constructor(retryAfter: string | null) {
    super('status 429')
    this.waitMs = Number(retryAfter) * 1000 || RETRY_AFTER_MS
  }
}

async function withRetry<T>(load: () => Promise<T>): Promise<T> {
  try {
    return await load()
  } catch (err) {
    const waitMs = err instanceof RateLimited ? err.waitMs : RETRY_AFTER_MS
    // A longer wait means the daily limit is used up.
    if (waitMs > MAX_RETRY_AFTER_MS) throw err
    await sleep(waitMs)
    return load()
  }
}

async function get(url: URL, accept: string) {
  const res = await fetch(url, { headers: { Accept: accept }, signal: AbortSignal.timeout(TIMEOUT_MS) })
  if (res.status === 429) throw new RateLimited(res.headers.get('Retry-After'))
  if (!res.ok) throw new Error(`status ${res.status}`)
  return res
}

async function getChecked(url: URL, check: Check): Promise<unknown> {
  const res = await get(url, 'application/json')
  const data: unknown = await res.json().catch(() => {
    throw new Error('the response is not JSON')
  })
  if (!check(data)) throw new Error('the response does not have the expected fields')
  return data
}

function imageExtension(bytes: Buffer) {
  if (bytes.subarray(0, 4).toString('latin1') === 'RIFF' && bytes.subarray(8, 12).toString('latin1') === 'WEBP') return 'webp'
  if (bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a') return 'png'
  if (bytes.subarray(0, 3).toString('hex') === 'ffd8ff') return 'jpg'
  return null
}

async function getImage(url: URL) {
  const bytes = Buffer.from(await (await get(url, 'image/*')).arrayBuffer())
  const ext = imageExtension(bytes)
  if (!ext) throw new Error('the response is not a WebP, PNG or JPEG image')
  if (bytes.length > MAX_IMAGE_BYTES) throw new Error('the image is too large')
  return { bytes, ext }
}

const reason = (err: unknown) => {
  if (!(err instanceof Error)) return String(err)
  const cause = err.cause as { code?: string; message?: string } | undefined
  const detail = cause?.code ?? cause?.message
  return detail ? `${err.message} (${detail})` : err.message
}

/** Puts the API's content and project images into the build as `virtual:baked`. */
export function bake(): Plugin {
  let building = false
  let apiUrl = ''

  return {
    name: 'bake-content',
    configResolved(config) {
      building = config.command === 'build'
      apiUrl = (config.env.VITE_API_URL ?? '').replace(/\/$/, '')
    },
    resolveId: (id) => (id === MODULE_ID ? RESOLVED_ID : undefined),
    async load(id) {
      if (id !== RESOLVED_ID) return
      const images: Record<string, string> = {}
      const toModule = (cv: unknown, projects: unknown) =>
        // A string literal keeps API text from being read as code.
        `export default JSON.parse(${JSON.stringify(JSON.stringify({ cv, projects, images }))})`

      if (!building) return toModule(null, null)
      if (!apiUrl) {
        this.info('VITE_API_URL is not set: building without baked content.')
        return toModule(null, null)
      }

      const bakeJSON = async (path: string, check: Check) => {
        try {
          return await withRetry(() => getChecked(new URL(apiUrl + path), check))
        } catch (err) {
          this.warn(`Could not bake ${path} from ${apiUrl}: ${reason(err)}. The site will load it at runtime.`)
          return null
        }
      }

      const [cv, projects] = await Promise.all([bakeJSON('/cv', isCV), bakeJSON('/projects', isProjects)])

      await Promise.all(
        ((projects ?? []) as { id: number; image?: { url: string } | null }[]).map(async ({ id: projectId, image }) => {
          if (!image) return
          try {
            const url = new URL(apiUrl + image.url)
            if (url.origin !== new URL(apiUrl).origin) throw new Error('the image is not on the API')
            const { bytes, ext } = await withRetry(() => getImage(url))
            const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 12)
            const fileName = `assets/project-${projectId}-${hash}.${ext}`
            this.emitFile({ type: 'asset', fileName, source: bytes })
            images[image.url] = '/' + fileName
          } catch (err) {
            this.warn(`Could not bake the image of project ${projectId}: ${reason(err)}. The site will load it from the API.`)
          }
        }),
      )

      if (cv || projects) {
        const parts = [cv && '/cv', projects && '/projects', `${Object.keys(images).length} image(s)`].filter(Boolean)
        this.info(`Baked ${parts.join(', ')} from ${apiUrl}.`)
      }
      return toModule(cv, projects)
    },
  }
}
