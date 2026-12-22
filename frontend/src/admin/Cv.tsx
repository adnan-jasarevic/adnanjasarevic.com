import type { ReactNode } from 'react'
import { request } from './client'
import { cv, storesBosnian } from './data'
import { formatPeriod } from './dates'
import { ask } from './dialog'
import { missingBosnian, type Rules } from './form'
import { flash, Link } from './router'
import { EDUCATION_RULES, EXPERIENCE_RULES, HIGHLIGHT_RULES, PROFILE_RULES, SKILL_RULES } from './rules'
import { BosnianStatus } from './shared'
import type { CV, Education, Experience, Profile, Skill } from './types'
import { Loading, LoadError, PageHead, useAction } from './ui'

export type Section = 'experience' | 'education' | 'skills'

const EXPERIENCE_TEXT = { ...EXPERIENCE_RULES, ...HIGHLIGHT_RULES }

const missingIn = (rules: Rules, record: object) => (storesBosnian(record) ? missingBosnian(rules, record) : [])

export function CvPage() {
  const { data, error } = cv.useLoaded()
  return (
    <>
      <PageHead num="3" title="CV" />
      {error && <LoadError error={error} retry={cv.load} />}
      {!data && !error && <Loading what="the CV" />}
      {data && <CvSections data={data} />}
    </>
  )
}

function CvSections({ data }: { data: CV }) {
  const { busy, waiting, run } = useAction()

  async function remove(section: Section, id: number, name: string) {
    const yes = await ask({
      title: `Delete ${name}?`,
      text: 'It’s removed from the CV for good, including its translation.',
      confirm: 'Delete',
    })
    if (!yes) return
    await run(`${section}-${id}`, async () => {
      await request('DELETE', `/admin/${section}/${id}`)
      cv.update((current) => ({ ...current, [section]: current[section].filter((item) => item.id !== id) }))
      flash.set({ text: `${name} deleted.`, tone: 'ok' })
      document.getElementById(`cv-${section}`)?.focus()
    })
  }

  const actions = (section: Section, id: number, name: string) => (
    <div className="a-row-actions" role="group" aria-label={name}>
      <Link href={`/admin/cv/${section}/${id}`}>Edit</Link>
      <button
        type="button"
        className="a-link a-link-danger"
        aria-disabled={busy !== null}
        onClick={() => void remove(section, id, name)}
      >
        Delete
      </button>
    </div>
  )

  return (
    <>
      {waiting > 0 && <p className="a-note">Still deleting. The API is probably waking up.</p>}
      <CvSection num="3.1" title="Profile" id="profile" action={data.profile ? 'Edit profile' : 'Add profile'} href="/admin/cv/profile">
        {data.profile ? <ProfileTable profile={data.profile} /> : <p className="empty-row">No profile yet.</p>}
      </CvSection>

      <CvSection num="3.2" title="Experience" id="experience" action="Add experience" href="/admin/cv/experience/new">
        {data.experience.length === 0 ? (
          <p className="empty-row">No experience yet.</p>
        ) : (
          <ul className="a-rows">
            {data.experience.map((item) => (
              <DatedEntry key={item.id} item={item} title={item.role} place={item.company} missing={missingIn(EXPERIENCE_TEXT, item)}>
                {actions('experience', item.id, `${item.role}, ${item.company}`)}
              </DatedEntry>
            ))}
          </ul>
        )}
      </CvSection>

      <CvSection num="3.3" title="Education" id="education" action="Add education" href="/admin/cv/education/new">
        {data.education.length === 0 ? (
          <p className="empty-row">No education yet.</p>
        ) : (
          <ul className="a-rows">
            {data.education.map((item) => (
              <DatedEntry key={item.id} item={item} title={item.degree} place={item.institution} missing={missingIn(EDUCATION_RULES, item)}>
                {actions('education', item.id, `${item.degree}, ${item.institution}`)}
              </DatedEntry>
            ))}
          </ul>
        )}
      </CvSection>

      <CvSection num="3.4" title="Skills" id="skills" action="Add skill" href="/admin/cv/skills/new">
        {data.skills.length === 0 ? (
          <p className="empty-row">No skills yet.</p>
        ) : (
          <ul className="a-rows">
            {data.skills.map((skill, i) => (
              <li key={skill.id} className="a-entry a-skill">
                <SkillCategory skill={skill} repeated={data.skills[i - 1]?.category === skill.category} />
                <h3>{skill.name}</h3>
                {actions('skills', skill.id, skill.name)}
              </li>
            ))}
          </ul>
        )}
      </CvSection>
    </>
  )
}

type DatedEntryProps = {
  item: Experience | Education
  title: string
  place: string
  missing: string[]
  children: ReactNode
}

function DatedEntry({ item, title, place, missing, children }: DatedEntryProps) {
  return (
    <li className="a-entry">
      <p className="period">{formatPeriod(item.startDate, item.endDate)}</p>
      <div>
        <h3>{title}</h3>
        <p>{place}</p>
        <p className="a-meta">
          <BosnianStatus missing={missing} />
        </p>
      </div>
      {children}
    </li>
  )
}

function SkillCategory({ skill, repeated }: { skill: Skill; repeated: boolean }) {
  return (
    <p className={repeated ? 'a-category a-hidden' : 'a-category'}>
      <span>{skill.category || 'No category'}</span>
      {!repeated && <BosnianStatus missing={missingIn(SKILL_RULES, skill)} />}
    </p>
  )
}

type CvSectionProps = { num: string; title: string; id: string; action: string; href: string; children: ReactNode }

function CvSection({ num, title, id, action, href, children }: CvSectionProps) {
  return (
    <section className="a-section" aria-labelledby={`cv-${id}`}>
      <div className="a-section-head">
        <h2 id={`cv-${id}`} tabIndex={-1}>
          <span className="section-num">{num}</span> {title}
        </h2>
        <Link href={href}>{action}</Link>
      </div>
      {children}
    </section>
  )
}

function ProfileTable({ profile }: { profile: Profile }) {
  const missing = missingIn(PROFILE_RULES, profile)
  const values = profile as Record<string, unknown>
  return (
    <table className="spec a-spec">
      <tbody>
        {Object.entries(PROFILE_RULES).map(([name, rule]) => (
          <tr key={name}>
            <th scope="row">{rule.label}</th>
            <td>
              {values[name] ? String(values[name]) : <span className="a-none">None</span>}
              {missing.includes(rule.label) && <span className="a-warn a-inline">Not translated</span>}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
