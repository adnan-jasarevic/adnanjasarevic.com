import { useId, useRef, useState } from 'react'
import { ApiError, errorMessage, request } from './client'
import { projects, putProject, storesBosnian } from './data'
import { ask } from './dialog'
import {
  BilingualField,
  CheckField,
  CustomField,
  EditForm,
  FieldError,
  TextField,
  textBody,
  textValues,
  useForm,
  useFormContext,
  type Errors,
} from './form'
import { prepareScreenshot } from './image'
import { adminImageUrl } from './Projects'
import { flash, navigate } from './router'
import { PROJECT_RULES } from './rules'
import { bosnianLost, BOSNIAN_LOST, NotFound } from './shared'
import type { Project } from './types'
import { Loading, LoadError, PageHead, WakingNote } from './ui'

const BACK = '/admin/projects'

export function ProjectPage({ id }: { id: string }) {
  const { data, error } = projects.useLoaded()
  const project = data?.find((p) => String(p.id) === id)
  if (!data) {
    return (
      <>
        <PageHead num="2" title="Projects" />
        {error ? <LoadError error={error} retry={projects.load} /> : <Loading what="the project" />}
      </>
    )
  }
  if (id !== 'new' && !project) return <NotFound what="project" back={BACK} />
  return <ProjectForm project={project} all={data} />
}

const slugify = (title: string) =>
  title
    .toLowerCase()
    .replaceAll('đ', 'dj')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 100)
    .replace(/^-+|-+$/g, '')

const splitTech = (text: string) =>
  text
    .split(/[,\n]/)
    .map((tech) => tech.trim())
    .filter(Boolean)

function checkTech(text: string): Errors {
  const tech = splitTech(text)
  if (tech.length > 30) return { techStack: 'must have at most 30 items' }
  if (tech.some((item) => [...item].length > 50)) return { techStack: 'items must be at most 50 characters' }
  return {}
}

function ProjectForm({ project, all }: { project?: Project; all: Project[] }) {
  // Set when a new project was created but the form has to stay open.
  const [createdId, setCreatedId] = useState<number>()
  const [ownSlug, setOwnSlug] = useState(project !== undefined)
  const id = project?.id ?? createdId

  const form = useForm({
    rules: PROJECT_RULES,
    initial: () => ({
      ...textValues(PROJECT_RULES, project),
      techStack: project?.techStack.join(', ') ?? '',
      published: project?.published ?? false,
    }),
    validate: (values) => checkTech(values.techStack),
    save: async (values) => {
      const body = {
        ...textBody(PROJECT_RULES, values),
        techStack: splitTech(values.techStack),
        published: values.published,
      }
      const saved = id
        ? await request<Project>('PATCH', `/admin/projects/${id}`, body)
        : await request<Project>('POST', '/admin/projects', {
            ...body,
            sortOrder: Math.max(0, ...all.map((p) => p.sortOrder)) + 10,
          })
      putProject(saved)
      if (bosnianLost(body, saved)) {
        setCreatedId(saved.id)
        return BOSNIAN_LOST
      }
      if (!project) {
        await navigate(`${BACK}/${saved.id}`, { replace: true, saved: `${saved.title} saved. You can add a screenshot now.` })
      }
    },
  })

  return (
    <>
      <PageHead num="2" title={project?.title ?? 'New project'} />
      <EditForm form={form} bosnian={storesBosnian(project ?? all[0]) ?? true} back={BACK} saveLabel="Save project">
        <BilingualField
          name="title"
          onText={(title) => {
            if (!ownSlug) form.set('slug', slugify(title))
          }}
        />
        <TextField
          name="slug"
          hint="Short name for links, like my-project"
          spellCheck={false}
          autoCapitalize="none"
          onText={() => setOwnSlug(true)}
        />
        <BilingualField name="summary" rows={3} />
        <BilingualField name="description" rows={8} />
        <TechField />
        <TextField name="repoUrl" type="url" placeholder="https://github.com/…" spellCheck={false} />
        <TextField name="liveUrl" type="url" placeholder="https://…" spellCheck={false} />
        <CheckField name="published" label="Visibility">
          Published, visible to everyone on the site
        </CheckField>
      </EditForm>
      <section className="a-section" aria-labelledby="screenshot">
        <h2 id="screenshot">Screenshot</h2>
        {project ? (
          <Screenshot project={project} />
        ) : (
          <p className="a-note">Save the project first, then add its screenshot here.</p>
        )}
      </section>
    </>
  )
}

function TechField() {
  const id = useId()
  const { values, errors, set } = useFormContext()
  const value = values.techStack as string
  const count = splitTech(value).length
  return (
    <CustomField label="Tech stack" hint="Separate with commas. The site keeps this order.">
      <input
        name="techStack"
        aria-label="Tech stack, separated by commas"
        value={value}
        placeholder="Go, PostgreSQL, React…"
        spellCheck={false}
        aria-invalid={errors.techStack ? true : undefined}
        aria-describedby={errors.techStack ? id : undefined}
        onChange={(e) => set('techStack', e.target.value)}
      />
      {count > 0 && <span className="field-count">{count === 1 ? '1 item' : `${count} items`}</span>}
      <FieldError id={id} label="Tech stack" name="techStack" />
    </CustomField>
  )
}

type Work = { kind: 'idle' | 'preparing' | 'uploading' | 'removing' } | { kind: 'failed'; text: string }

function explain(err: unknown) {
  if (err instanceof ApiError) {
    return err.kind === 'unsupported'
      ? 'The running API version can’t store screenshots yet. Update the API, then try again.'
      : errorMessage(err)
  }
  return err instanceof Error ? err.message : errorMessage(err)
}

function Screenshot({ project }: { project: Project }) {
  const [work, setWork] = useState<Work>({ kind: 'idle' })
  const input = useRef<HTMLInputElement>(null)
  const src = adminImageUrl(project)
  const busy = work.kind !== 'idle' && work.kind !== 'failed'

  async function upload(file: File) {
    setWork({ kind: 'preparing' })
    try {
      const blob = await prepareScreenshot(file)
      setWork({ kind: 'uploading' })
      putProject(await request<Project>('PUT', `/admin/projects/${project.id}/image`, blob))
      setWork({ kind: 'idle' })
      flash.set({ text: 'Screenshot saved.', tone: 'ok' })
    } catch (err) {
      setWork({ kind: 'failed', text: explain(err) })
    }
  }

  async function remove() {
    const yes = await ask({
      title: 'Remove the screenshot?',
      text: `${project.title} stays on the site without a picture.`,
      confirm: 'Remove screenshot',
    })
    if (!yes) return
    setWork({ kind: 'removing' })
    try {
      await request('DELETE', `/admin/projects/${project.id}/image`)
      projects.update((list) => list.map((p) => (p.id === project.id ? { ...p, image: null } : p)))
      setWork({ kind: 'idle' })
      flash.set({ text: 'Screenshot removed.', tone: 'ok' })
      requestAnimationFrame(() => input.current?.focus())
    } catch (err) {
      setWork({ kind: 'failed', text: explain(err) })
    }
  }

  return (
    <div className="a-shot">
      {src && project.image && (
        <img
          src={src}
          crossOrigin="use-credentials"
          width={project.image.width}
          height={project.image.height}
          alt={`Current screenshot of ${project.title}`}
        />
      )}
      <div className="field">
        <label htmlFor="screenshot-file">{project.image ? 'Replace screenshot' : 'Choose screenshot'}</label>
        <input
          ref={input}
          id="screenshot-file"
          type="file"
          accept="image/png,image/jpeg,image/webp"
          disabled={busy}
          aria-describedby="screenshot-help"
          onChange={(event) => {
            const file = event.target.files?.[0]
            event.target.value = ''
            if (file && !busy) void upload(file)
          }}
        />
      </div>
      <p className="a-hint" id="screenshot-help">
        Uploaded as soon as you choose it, separately from the form above. Pictures are shrunk to at most 1600 pixels wide and
        300&nbsp;KB.
      </p>
      {project.image && (
        <button type="button" className="a-link a-link-danger" disabled={busy} onClick={() => void remove()}>
          Remove screenshot
        </button>
      )}
      <p role="status" className={work.kind === 'failed' ? 'a-error' : undefined}>
        {work.kind === 'preparing' && 'Preparing the picture…'}
        {work.kind === 'uploading' && <WakingNote active idle="Uploading…" />}
        {work.kind === 'removing' && <WakingNote active idle="Removing…" />}
        {work.kind === 'failed' && work.text}
      </p>
    </div>
  )
}
