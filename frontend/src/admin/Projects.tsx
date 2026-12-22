import { API_URL } from '../api'
import { request } from './client'
import { byOrder, projects, putProject, storesBosnian } from './data'
import { ask } from './dialog'
import { missingBosnian } from './form'
import { flash, Link } from './router'
import { PROJECT_RULES } from './rules'
import { BosnianStatus } from './shared'
import type { Project } from './types'
import { Loading, LoadError, PageHead, useAction } from './ui'

export const adminImageUrl = (project: Project) =>
  project.image ? `${API_URL}/admin/projects/${project.id}/image?${project.image.url.split('?')[1] ?? ''}` : null

export function Projects() {
  const { data, error } = projects.useLoaded()
  const { busy, waiting, run } = useAction()

  const setPublished = (project: Project) =>
    run(`publish-${project.id}`, async () => {
      const updated = await request<Project>('PATCH', `/admin/projects/${project.id}`, { published: !project.published })
      putProject(updated)
      flash.set({ text: updated.published ? `${updated.title} is now public.` : `${updated.title} is now hidden.`, tone: 'ok' })
    })

  const move = (index: number, step: -1 | 1) =>
    run('order', async () => {
      const list = projects.get().data ?? []
      const target = index + step
      if (target < 0 || target >= list.length) return
      const next = [...list]
      ;[next[index], next[target]] = [next[target], next[index]]
      const ordered = next.map((project, i) => ({ ...project, sortOrder: (i + 1) * 10 }))
      const before = new Map(list.map((project) => [project.id, project.sortOrder]))
      projects.update(() => ordered)
      try {
        for (const { id, sortOrder } of ordered) {
          if (before.get(id) !== sortOrder) await request('PATCH', `/admin/projects/${id}`, { sortOrder })
        }
      } catch (err) {
        // Some may be stored already, so show the order the API really has.
        projects.update(() => [...list].sort(byOrder))
        void projects.load()
        throw err
      }
      flash.set({ text: `${list[index].title} moved to position ${target + 1}.`, tone: 'ok' })
    })

  async function remove(project: Project) {
    const yes = await ask({
      title: `Delete ${project.title}?`,
      text: 'The project, its translations and its screenshot are deleted for good. To only take it off the site, hide it instead.',
      confirm: 'Delete project',
    })
    if (!yes) return
    await run(`delete-${project.id}`, async () => {
      await request('DELETE', `/admin/projects/${project.id}`)
      projects.update((list) => list.filter((p) => p.id !== project.id))
      flash.set({ text: `${project.title} deleted.`, tone: 'ok' })
      document.querySelector('h1')?.focus()
    })
  }

  return (
    <>
      <PageHead num="2" title="Projects">
        <Link className="btn a-btn" href="/admin/projects/new">
          Add project
        </Link>
      </PageHead>
      {waiting > 0 && <p className="a-note">Still saving. The API is probably waking up.</p>}
      {error && <LoadError error={error} retry={projects.load} />}
      {!data && !error && <Loading what="projects" />}
      {data?.length === 0 && <p className="empty-row">No projects yet. Add one, and publish it when it’s ready.</p>}
      {data && data.length > 0 && (
        <ol className="a-rows">
          {data.map((project, i) => (
            <li key={project.id} className="a-project" aria-busy={busy?.endsWith(`-${project.id}`) || undefined}>
              <Thumbnail project={project} />
              <div className="a-project-text">
                <h2>
                  <Link href={`/admin/projects/${project.id}`}>{project.title}</Link>
                </h2>
                {project.summary && <p>{project.summary}</p>}
                <p className="a-meta">
                  <span className={project.published ? 'a-ok' : undefined}>{project.published ? 'Published' : 'Hidden'}</span>
                  <BosnianStatus missing={storesBosnian(project) ? missingBosnian(PROJECT_RULES, project) : []} />
                </p>
              </div>
              <div className="a-row-actions" role="group" aria-label={project.title}>
                <Link href={`/admin/projects/${project.id}`}>Edit</Link>
                <button type="button" className="a-link" aria-disabled={busy !== null} onClick={() => void setPublished(project)}>
                  {project.published ? 'Hide' : 'Publish'}
                </button>
                <button type="button" className="a-link" aria-disabled={busy !== null || i === 0} onClick={() => void move(i, -1)}>
                  Move up
                </button>
                <button
                  type="button"
                  className="a-link"
                  aria-disabled={busy !== null || i === data.length - 1}
                  onClick={() => void move(i, 1)}
                >
                  Move down
                </button>
                <button
                  type="button"
                  className="a-link a-link-danger"
                  aria-disabled={busy !== null}
                  onClick={() => void remove(project)}
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ol>
      )}
    </>
  )
}

function Thumbnail({ project }: { project: Project }) {
  const src = adminImageUrl(project)
  return (
    <div className="a-thumb">
      {src && project.image ? (
        <img
          src={src}
          crossOrigin="use-credentials"
          width={project.image.width}
          height={project.image.height}
          loading="lazy"
          alt=""
        />
      ) : (
        <span>No image</span>
      )}
    </div>
  )
}
