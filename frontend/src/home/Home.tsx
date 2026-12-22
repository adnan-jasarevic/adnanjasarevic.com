import { useState, type CSSProperties, type ReactNode } from 'react'
import baked from 'virtual:baked'
import { API_URL, type CV, type Education, type Experience, type Project, type ProjectImage, type Skill } from '../api'
import { Band } from '../Band'
import { useContent, useI18n, type Strings } from '../i18n'
import { sites } from '../portfolio/sites'
import { site } from '../site'
import { ContactForm } from './ContactForm'
import { useApiStatus, useResource, type Resource } from './hooks'
import { SystemFigure } from './SystemFigure'

const YEAR = new Date().getFullYear()
const REPO_URL = 'https://github.com/adnan-jasarevic/adnanjasarevic.com'

const SECTIONS = ['features', 'system', 'projects', 'experience', 'education', 'links'] as const
type SectionId = (typeof SECTIONS)[number]

function Section({ id, children }: { id: SectionId; children: ReactNode }) {
  const { t } = useI18n()
  return (
    <section id={id} className="sheet-section" aria-labelledby={`${id}-heading`}>
      <h2 id={`${id}-heading`} className="section-heading">
        <span className="section-num">{SECTIONS.indexOf(id) + 1}</span>
        {sectionTitle(t.sections, id)}
      </h2>
      {children}
    </section>
  )
}

function sectionTitle(titles: Strings['sections'], id: SectionId) {
  return id === 'links' && site.cvPdf ? titles.linksCv : titles[id]
}

function Ghost({ rows = 3, note }: { rows?: number; note?: string }) {
  return (
    <div className="ghost" role="status">
      {note && <p className="ghost-note">{note}</p>}
      {Array.from({ length: rows }, (_, i) => (
        <span key={i} className="ghost-row" aria-hidden="true" />
      ))}
    </div>
  )
}

function Loadable<T>({ resource, rows, children }: { resource: Resource<T>; rows?: number; children: (data: T) => ReactNode }) {
  const { t } = useI18n()
  if (resource.status === 'loading') return <Ghost rows={rows} note={t.loading} />
  if (resource.status === 'error') return <p className="empty-row">{t.notLoaded}</p>
  return <>{children(resource.data)}</>
}

function Empty() {
  const { t } = useI18n()
  return <p className="empty-row">{t.noEntries}</p>
}

type TextProps = { as?: 'span' | 'p' | 'h3'; className?: string; en: string; bs: string | undefined }

function Text({ as: Tag = 'span', className, en, bs }: TextProps) {
  const { value, lang } = useContent()(en, bs)
  return value ? (
    <Tag className={className} lang={lang}>
      {value}
    </Tag>
  ) : null
}

function formatMonth(iso: string, locale: string) {
  const month = new Intl.DateTimeFormat(locale, { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(iso))
  // The Bosnian page formats with a Serbian locale (see i18n.tsx), and August is the one month that differs.
  return month.replace(/^avg/, 'aug')
}

function Period({ start, end }: { start: string; end: string | null }) {
  const { t, locale } = useI18n()
  return (
    <span className="period">
      <time dateTime={start.slice(0, 7)}>{formatMonth(start, locale)}</time>
      {' – '}
      {end ? <time dateTime={end.slice(0, 7)}>{formatMonth(end, locale)}</time> : t.table.present}
    </span>
  )
}

function Features({ skills }: { skills: Skill[] }) {
  const { t } = useI18n()
  const content = useContent()
  if (skills.length === 0) return <Empty />
  // Grouped by the English category, so a partly translated category stays in one row.
  const groups = new Map<string, Skill[]>()
  for (const skill of skills.toSorted((a, b) => a.sortOrder - b.sortOrder)) {
    const group = groups.get(skill.category)
    if (group) group.push(skill)
    else groups.set(skill.category, [skill])
  }
  return (
    <dl className="features">
      {[...groups].map(([category, members]) => {
        const label = category ? content(category, members.find((s) => s.categoryBs)?.categoryBs) : { value: t.skillsOther }
        return (
          <div className="features-row" key={category}>
            <dt lang={label.lang}>{label.value}</dt>
            <dd>
              <ul>
                {members.map((s) => {
                  const name = content(s.name, s.nameBs)
                  return (
                    <li key={s.id} lang={name.lang}>
                      {name.value}
                    </li>
                  )
                })}
              </ul>
            </dd>
          </div>
        )
      })}
    </dl>
  )
}

function ProjectShot({ image, alt }: { image: ProjectImage; alt: string }) {
  // A tab left open across a deploy can ask for a baked file that is gone, so the API is the fallback.
  const sources = [baked.images[image.url], API_URL + image.url].filter(Boolean)
  const [failures, setFailures] = useState(0)
  const src = sources[failures]
  if (!src) return null
  return (
    <div className="project-shot">
      <img
        src={src}
        alt={alt}
        width={image.width}
        height={image.height}
        loading="lazy"
        decoding="async"
        style={{ '--ratio': image.width / image.height, maxWidth: image.width } as CSSProperties}
        onError={() => setFailures((n) => n + 1)}
      />
    </div>
  )
}

function Projects({ projects }: { projects: Project[] }) {
  const { t } = useI18n()
  const content = useContent()
  if (projects.length === 0) return <Empty />
  return (
    <div className="projects">
      {projects.map((p, i) => {
        const title = content(p.title, p.titleBs)
        return (
          <article className="project" key={p.id} aria-labelledby={`project-${p.id}`}>
            <div className="project-text">
              <h3 id={`project-${p.id}`}>
                <span className="project-num">3.{i + 1}</span>
                <span lang={title.lang}>{title.value}</span>
              </h3>
              <Text as="p" className="project-summary" en={p.summary} bs={p.summaryBs} />
              <Text as="p" className="project-desc" en={p.description} bs={p.descriptionBs} />
            </div>
            <div className="project-side">
              {p.image && <ProjectShot key={p.image.url} image={p.image} alt={t.projects.imageAlt(title.value)} />}
              <table className="spec">
                <tbody>
                  <tr>
                    <th scope="row">{t.projects.tech}</th>
                    <td>{p.techStack.length > 0 ? p.techStack.join(', ') : t.projects.none}</td>
                  </tr>
                  <tr>
                    <th scope="row">{t.projects.source}</th>
                    <td>{p.repoUrl ? <a href={p.repoUrl}>{t.projects.viewSource}</a> : t.projects.none}</td>
                  </tr>
                  <tr>
                    <th scope="row">{t.projects.live}</th>
                    <td>{p.liveUrl ? <a href={p.liveUrl}>{t.projects.viewLive}</a> : t.projects.none}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </article>
        )
      })}
    </div>
  )
}

function ExperienceTable({ items }: { items: Experience[] }) {
  const { t } = useI18n()
  const content = useContent()
  if (items.length === 0) return <Empty />
  return (
    <div className="rows" role="list">
      <div className="rows-head" aria-hidden="true">
        <span>{t.table.period}</span>
        <span>{t.table.role}</span>
        <span>{t.table.company}</span>
        <span>{t.table.location}</span>
      </div>
      {items.map((x) => {
        const highlights = content(x.highlights, x.highlightsBs)
        return (
          <article className="row" role="listitem" key={x.id}>
            <Period start={x.startDate} end={x.endDate} />
            <Text as="h3" className="row-title" en={x.role} bs={x.roleBs} />
            <span className="row-org">{x.company}</span>
            <Text className="row-loc" en={x.location} bs={x.locationBs} />
            {(content(x.description, x.descriptionBs).value || highlights.value.length > 0) && (
              <div className="row-body">
                <Text as="p" en={x.description} bs={x.descriptionBs} />
                {highlights.value.length > 0 && (
                  <ul lang={highlights.lang}>
                    {highlights.value.map((h) => (
                      <li key={h}>{h}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </article>
        )
      })}
    </div>
  )
}

function EducationTable({ items }: { items: Education[] }) {
  const { t } = useI18n()
  const content = useContent()
  if (items.length === 0) return <Empty />
  return (
    <div className="rows" role="list">
      <div className="rows-head is-edu" aria-hidden="true">
        <span>{t.table.period}</span>
        <span>{t.table.degree}</span>
        <span>{t.table.institution}</span>
      </div>
      {items.map((x) => (
        <article className="row is-edu" role="listitem" key={x.id}>
          <Period start={x.startDate} end={x.endDate} />
          <h3 className="row-title">
            <Text en={x.degree} bs={x.degreeBs} />
            {content(x.degree, x.degreeBs).value && content(x.field, x.fieldBs).value && ', '}
            <Text en={x.field} bs={x.fieldBs} />
          </h3>
          <Text className="row-org" en={x.institution} bs={x.institutionBs} />
          {content(x.description, x.descriptionBs).value && (
            <div className="row-body">
              <Text as="p" en={x.description} bs={x.descriptionBs} />
            </div>
          )}
        </article>
      ))}
    </div>
  )
}

function Links({ cv }: { cv: Resource<CV> }) {
  const { t } = useI18n()
  const profile = cv.status === 'ready' ? cv.data.profile : null
  const email = profile?.email ?? site.email
  const rows: { label: string; value: ReactNode }[] = [
    { label: t.links.email, value: <a href={`mailto:${email}`}>{email}</a> },
  ]
  if (profile?.githubUrl) rows.push({ label: t.links.github, value: <a href={profile.githubUrl}>{profile.githubUrl.replace(/^https?:\/\//, '')}</a> })
  if (profile?.linkedinUrl) rows.push({ label: t.links.linkedin, value: <a href={profile.linkedinUrl}>{profile.linkedinUrl.replace(/^https?:\/\/(www\.)?/, '')}</a> })
  if (profile?.location) rows.push({ label: t.links.location, value: <Text en={profile.location} bs={profile.locationBs} /> })
  if (site.cvPdf) rows.push({ label: t.links.cv, value: <a href={site.cvPdf} download>{t.links.downloadCv}</a> })

  return (
    <div className={`links${site.photo ? ' has-photo' : ''}`}>
      {site.photo && (
        <img className="portrait" src={site.photo} alt={t.links.photoAlt(profile?.fullName ?? site.name)} width={240} height={300} />
      )}
      <table className="spec">
        <tbody>
          {rows.map((r) => (
            <tr key={r.label}>
              <th scope="row">{r.label}</th>
              <td>{r.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function Home() {
  const { t, locale } = useI18n()
  const apiStatus = useApiStatus()
  const cv = useResource<CV>('/cv', baked.cv)
  const projects = useResource<Project[]>('/projects', baked.projects)

  const profile = cv.status === 'ready' ? cv.data.profile : null
  const name = profile?.fullName || site.name
  const email = profile?.email ?? site.email
  const failed = [cv, projects].flatMap((r) => (r.status === 'error' ? [r] : []))
  const rev = profile ? new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(profile.updatedAt)) : null

  return (
    <>
      <Band title={t.datasheet}>
        {rev && (
          <span className="band-rev">
            {' · '}
            {t.rev} {rev}
          </span>
        )}
      </Band>
      <nav className="band-nav" aria-label={t.navLabel}>
        <ol>
          {SECTIONS.map((id, i) => (
            <li key={id}>
              <a href={`#${id}`}>
                <span className="nav-num">{i + 1}</span>
                {sectionTitle(t.nav, id)}
              </a>
            </li>
          ))}
          {sites.length > 0 && (
            <li className="nav-page">
              <a href="/portfolio">{t.portfolio.tab}</a>
            </li>
          )}
          <li>
            <a href="#contact" className="nav-contact">
              {t.nav.contact}
            </a>
          </li>
        </ol>
      </nav>

      <main className="sheet">
        <div className="masthead">
          <div className="masthead-text">
            <h1>{name}</h1>
            {profile && <Text as="p" className="headline" en={profile.headline} bs={profile.headlineBs} />}
            {cv.status === 'loading' && <span className="ghost-row ghost-headline" aria-hidden="true" />}
            {failed.length > 0 && (
              <div className="load-error" role="alert">
                <p>{t.loadFailed}</p>
                <button type="button" className="btn btn-quiet" onClick={() => failed.forEach((r) => r.retry())}>
                  {t.retry}
                </button>
              </div>
            )}
          </div>

          <section id="contact" className="contact-panel" aria-labelledby="contact-heading">
            <h2 id="contact-heading" className="contact-panel-head">
              {t.sections.contact}
            </h2>
            <div className="contact-panel-body">
              <p className="contact-intro">{t.contact.intro}</p>
              <ContactForm apiStatus={apiStatus} email={email} />
            </div>
          </section>
          {profile && <Text as="p" className="summary" en={profile.summary} bs={profile.summaryBs} />}
        </div>

        <div className="lead-grid">
          <Section id="features">
            <Loadable resource={cv} rows={4}>
              {(data) => <Features skills={data.skills} />}
            </Loadable>
          </Section>

          <Section id="system">
            <SystemFigure status={apiStatus} />
          </Section>
        </div>

        <Section id="projects">
          <Loadable resource={projects} rows={3}>
            {(data) => <Projects projects={data} />}
          </Loadable>
        </Section>

        <Section id="experience">
          <Loadable resource={cv} rows={3}>
            {(data) => <ExperienceTable items={data.experience} />}
          </Loadable>
        </Section>

        <Section id="education">
          <Loadable resource={cv} rows={2}>
            {(data) => <EducationTable items={data.education} />}
          </Loadable>
        </Section>

        <Section id="links">
          <Links cv={cv} />
        </Section>
      </main>

      <footer className="sheet-foot">
        <span className="foot-id">
          <b>AJ</b> · {t.datasheet}
          {rev && ` · ${t.rev} ${rev}`} · © {YEAR} {name}
        </span>
        <a href={REPO_URL}>{t.footer.source}</a>
        <a href="#top">{t.footer.top}</a>
      </footer>
    </>
  )
}
