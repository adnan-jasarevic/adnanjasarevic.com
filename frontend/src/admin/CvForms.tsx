import { useId, useState } from 'react'
import { request } from './client'
import type { Section } from './Cv'
import { cv, storesBosnian } from './data'
import { fromMonthValue, toMonthValue, type MonthValue } from './dates'
import {
  BilingualField,
  CheckField,
  CustomField,
  EditForm,
  FieldError,
  PeriodFields,
  TextField,
  textBody,
  textValues,
  TranslationMark,
  useForm,
  useFormContext,
  type Errors,
  type Highlight,
} from './form'
import { navigate } from './router'
import { EDUCATION_RULES, EXPERIENCE_RULES, PROFILE_RULES, SKILL_RULES } from './rules'
import { bosnianLost, BOSNIAN_LOST, NotFound } from './shared'
import type { CV, Education, Experience, Profile, Skill } from './types'
import { Loading, LoadError, PageHead } from './ui'

const BACK = '/admin/cv'

function CvFallback() {
  const { error } = cv.use()
  return (
    <>
      <PageHead num="3" title="CV" />
      {error ? <LoadError error={error} retry={cv.load} /> : <Loading what="the CV" />}
    </>
  )
}

/** Any stored record tells whether this API keeps Bosnian text; with none, assume it does. */
const cvStoresBosnian = (data: CV) =>
  storesBosnian(data.profile ?? data.experience[0] ?? data.education[0] ?? data.skills[0]) ?? true

export function ProfilePage() {
  const { data } = cv.useLoaded()
  return data ? <ProfileForm data={data} /> : <CvFallback />
}

function ProfileForm({ data }: { data: CV }) {
  const form = useForm({
    rules: PROFILE_RULES,
    initial: () => textValues(PROFILE_RULES, data.profile),
    save: async (values) => {
      const body = textBody(PROFILE_RULES, values)
      const profile = await request<Profile>('PUT', '/admin/profile', body)
      cv.update((current) => ({ ...current, profile }))
      if (bosnianLost(body, profile)) return BOSNIAN_LOST
      await navigate(BACK, { saved: 'Profile saved.' })
    },
  })
  return (
    <>
      <PageHead num="3.1" title="Profile" />
      <EditForm form={form} bosnian={cvStoresBosnian(data)} back={BACK} saveLabel="Save profile">
        <TextField name="fullName" />
        <BilingualField name="headline" rows={2} />
        <BilingualField name="summary" rows={7} />
        <BilingualField name="location" />
        <TextField name="email" type="email" spellCheck={false} />
        <TextField name="githubUrl" type="url" placeholder="https://github.com/…" spellCheck={false} />
        <TextField name="linkedinUrl" type="url" placeholder="https://www.linkedin.com/in/…" spellCheck={false} />
      </EditForm>
    </>
  )
}

type Item = { id: number }

export function EntryPage({ section, id }: { section: Section; id: string }) {
  const { data } = cv.useLoaded()
  if (!data) return <CvFallback />
  const find = <T extends Item>(items: T[]) => items.find((item) => String(item.id) === id)
  if (id !== 'new' && !find<Item>(data[section])) return <NotFound what="entry" back={BACK} />
  switch (section) {
    case 'experience':
      return <ExperienceForm data={data} item={find(data.experience)} />
    case 'education':
      return <EducationForm data={data} item={find(data.education)} />
    case 'skills':
      return <SkillForm data={data} item={find(data.skills)} />
  }
}

const newestFirst = (a: { startDate: string }, b: { startDate: string }) => b.startDate.localeCompare(a.startDate)

function placeEntry(data: CV, section: Section, saved: Experience | Education | Skill): CV {
  const others = <T extends Item>(items: T[]) => items.filter((item) => item.id !== saved.id)
  switch (section) {
    case 'experience':
      return { ...data, experience: [...others(data.experience), saved as Experience].sort(newestFirst) }
    case 'education':
      return { ...data, education: [...others(data.education), saved as Education].sort(newestFirst) }
    case 'skills':
      return {
        ...data,
        skills: [...others(data.skills), saved as Skill].sort(
          (a, b) => a.category.localeCompare(b.category) || a.sortOrder - b.sortOrder || a.name.localeCompare(b.name),
        ),
      }
  }
}

/** Creates or updates an entry, and remembers the id when the form stays open after creating. */
function useSaveEntry(section: Section, item: Item | undefined) {
  const [createdId, setCreatedId] = useState<number>()
  const id = item?.id ?? createdId
  return async (body: object) => {
    const saved = await (id
      ? request<Experience | Education | Skill>('PATCH', `/admin/${section}/${id}`, body)
      : request<Experience | Education | Skill>('POST', `/admin/${section}`, body))
    setCreatedId(saved.id)
    cv.update((current) => placeEntry(current, section, saved))
    return { lost: bosnianLost(body, saved), id: saved.id }
  }
}

type PeriodValues = { startDate: MonthValue; endDate: MonthValue; present: boolean }

const periodValues = (item?: Experience | Education): PeriodValues => ({
  startDate: toMonthValue(item?.startDate),
  endDate: toMonthValue(item?.endDate),
  present: item !== undefined && item.endDate === null,
})

function checkPeriod({ startDate, endDate, present }: PeriodValues): Errors {
  const errors: Errors = {}
  const start = fromMonthValue(startDate)
  const end = fromMonthValue(endDate)
  if (!start) errors.startDate = 'needs a month and a four-digit year'
  if (!present && !end) errors.endDate = 'needs a month and a four-digit year, or tick “Present”'
  else if (!present && start && end && end < start) errors.endDate = 'must not be before the start'
  return errors
}

const periodBody = ({ startDate, endDate, present }: PeriodValues) => ({
  startDate: fromMonthValue(startDate) ?? '',
  endDate: present ? '' : (fromMonthValue(endDate) ?? ''),
})

let highlightKey = 0
const newHighlight = (en = '', bs = ''): Highlight => ({ key: ++highlightKey, en, bs })

function highlightRows(item?: Experience): Highlight[] {
  const en = item?.highlights ?? []
  const bs = item?.highlightsBs ?? []
  return Array.from({ length: Math.max(en.length, bs.length) }, (_, i) => newHighlight(en[i], bs[i]))
}

function checkHighlights(rows: Highlight[]): Errors {
  const filled = rows.filter((row) => row.en.trim() || row.bs.trim())
  const translated = filled.filter((row) => row.bs.trim()).length
  if (filled.length > 20) return { highlights: 'must have at most 20 items' }
  if (filled.some((row) => !row.en.trim())) return { highlights: 'need English text wherever there’s Bosnian text' }
  if (filled.some((row) => [...row.en.trim()].length > 500 || [...row.bs.trim()].length > 500)) {
    return { highlights: 'must be at most 500 characters each' }
  }
  // The site shows either the whole Bosnian list or the whole English one.
  if (translated > 0 && translated < filled.length) {
    return {
      highlights: `need all ${filled.length} translations or none, because the site shows one full list (${translated} translated so far)`,
    }
  }
  return {}
}

function ExperienceForm({ data, item }: { data: CV; item?: Experience }) {
  const saveEntry = useSaveEntry('experience', item)
  const form = useForm({
    rules: EXPERIENCE_RULES,
    initial: () => ({ ...textValues(EXPERIENCE_RULES, item), ...periodValues(item), highlights: highlightRows(item) }),
    validate: (values) => ({ ...checkPeriod(values), ...checkHighlights(values.highlights) }),
    save: async (values) => {
      const rows = values.highlights.filter((row) => row.en.trim())
      const { lost } = await saveEntry({
        ...textBody(EXPERIENCE_RULES, values),
        ...periodBody(values),
        highlights: rows.map((row) => row.en.trim()),
        highlightsBs: rows.map((row) => row.bs.trim()).filter(Boolean),
      })
      if (lost) return BOSNIAN_LOST
      await navigate(BACK, { saved: 'Experience saved.' })
    },
  })
  return (
    <>
      <PageHead num="3.2" title={item?.role ?? 'New experience'} />
      <EditForm form={form} bosnian={cvStoresBosnian(data)} back={BACK} saveLabel="Save experience">
        <BilingualField name="role" />
        <TextField name="company" />
        <PeriodFields />
        <BilingualField name="location" />
        <BilingualField name="description" rows={5} />
        <Highlights />
      </EditForm>
    </>
  )
}

function Highlights() {
  const id = useId()
  const { values, errors, set, bosnian } = useFormContext()
  const rows = values.highlights as Highlight[]
  const change = (key: number, patch: Partial<Highlight>) =>
    set(
      'highlights',
      rows.map((row) => (row.key === key ? { ...row, ...patch } : row)),
    )

  function move(index: number, step: -1 | 1) {
    const target = index + step
    if (target < 0 || target >= rows.length) return
    const next = [...rows]
    ;[next[index], next[target]] = [next[target], next[index]]
    set('highlights', next)
  }

  function remove(key: number) {
    set(
      'highlights',
      rows.filter((row) => row.key !== key),
    )
    document.getElementById(`${id}-add`)?.focus()
  }

  const shared = {
    rows: 2,
    'aria-invalid': errors.highlights ? true : undefined,
    'aria-describedby': errors.highlights ? id : undefined,
  }

  return (
    <CustomField label="Highlights" hint="Bullet points under the description">
      {rows.map((row, i) => (
        <div className="a-highlight" key={row.key} role="group" aria-label={`Highlight ${i + 1}`}>
          <div>
            <span className="a-lang">English</span>
            <textarea
              {...shared}
              lang="en"
              aria-label={`Highlight ${i + 1}, English`}
              value={row.en}
              onChange={(e) => change(row.key, { en: e.target.value })}
            />
          </div>
          <div>
            <span className="a-lang">Bosnian</span>
            <textarea
              {...shared}
              lang="bs"
              aria-label={`Highlight ${i + 1}, Bosnian`}
              readOnly={!bosnian}
              value={row.bs}
              onChange={(e) => change(row.key, { bs: e.target.value })}
            />
            {bosnian && <TranslationMark english={row.en} bosnian={row.bs} />}
          </div>
          <div className="a-row-actions">
            <button type="button" className="a-link" aria-disabled={i === 0} onClick={() => move(i, -1)}>
              Move up
            </button>
            <button type="button" className="a-link" aria-disabled={i === rows.length - 1} onClick={() => move(i, 1)}>
              Move down
            </button>
            <button type="button" className="a-link a-link-danger" onClick={() => remove(row.key)}>
              Remove
            </button>
          </div>
        </div>
      ))}
      <FieldError id={id} label="Highlights" name="highlights" />
      <button
        type="button"
        id={`${id}-add`}
        className="btn btn-quiet a-btn a-add"
        onClick={() => set('highlights', [...rows, newHighlight()])}
      >
        Add highlight
      </button>
    </CustomField>
  )
}

function EducationForm({ data, item }: { data: CV; item?: Education }) {
  const saveEntry = useSaveEntry('education', item)
  const form = useForm({
    rules: EDUCATION_RULES,
    initial: () => ({ ...textValues(EDUCATION_RULES, item), ...periodValues(item) }),
    validate: checkPeriod,
    save: async (values) => {
      const { lost } = await saveEntry({ ...textBody(EDUCATION_RULES, values), ...periodBody(values) })
      if (lost) return BOSNIAN_LOST
      await navigate(BACK, { saved: 'Education saved.' })
    },
  })
  return (
    <>
      <PageHead num="3.3" title={item?.degree ?? 'New education'} />
      <EditForm form={form} bosnian={cvStoresBosnian(data)} back={BACK} saveLabel="Save education">
        <BilingualField name="degree" />
        <BilingualField name="institution" />
        <BilingualField name="field" />
        <PeriodFields />
        <BilingualField name="description" rows={5} />
      </EditForm>
    </>
  )
}

/** Skills in the category whose Bosnian category name differs. */
function otherNames(skills: Skill[], id: number | undefined, category: string, categoryBs: string) {
  if (!category || !categoryBs) return []
  return skills.filter((s) => s.id !== id && s.category === category && (s.categoryBs ?? '') !== categoryBs)
}

function SkillForm({ data, item }: { data: CV; item?: Skill }) {
  const saveEntry = useSaveEntry('skills', item)
  const categories = [...new Set(data.skills.map((skill) => skill.category).filter(Boolean))]
  const form = useForm({
    rules: SKILL_RULES,
    initial: () => ({
      ...textValues(SKILL_RULES, item),
      sortOrder: String(item?.sortOrder ?? Math.max(0, ...data.skills.map((skill) => skill.sortOrder)) + 10),
      wholeCategory: true,
    }),
    validate: ({ sortOrder }): Errors =>
      /^-?\d{1,9}$/.test(sortOrder.trim()) ? {} : { sortOrder: 'must be a whole number' },
    save: async (values) => {
      const body = textBody(SKILL_RULES, values)
      const { lost, id } = await saveEntry({ ...body, sortOrder: Number(values.sortOrder) })
      if (lost) return BOSNIAN_LOST
      if (values.wholeCategory) {
        for (const other of otherNames(cv.get().data?.skills ?? [], id, body.category, body.categoryBs)) {
          const saved = await request<Skill>('PATCH', `/admin/skills/${other.id}`, { categoryBs: body.categoryBs })
          cv.update((current) => placeEntry(current, 'skills', saved))
        }
      }
      await navigate(BACK, { saved: `${body.name} saved.` })
    },
  })

  const { category, categoryBs } = textBody(SKILL_RULES, form.values)
  const others = otherNames(data.skills, item?.id, category, categoryBs).length
  return (
    <>
      <PageHead num="3.4" title={item?.name ?? 'New skill'} />
      <EditForm form={form} bosnian={cvStoresBosnian(data)} back={BACK} saveLabel="Save skill">
        <BilingualField name="name" />
        <BilingualField
          name="category"
          list="skill-categories"
          onText={(text) => {
            const known = data.skills.find((skill) => skill.category === text.trim() && skill.categoryBs)
            if (known?.categoryBs && !categoryBs) form.set('categoryBs', known.categoryBs)
          }}
        />
        {others > 0 && (
          <CheckField name="wholeCategory" label="Same category">
            Use “{categoryBs}” for the {others === 1 ? 'other skill' : `other ${others} skills`} in {category} too
          </CheckField>
        )}
        <PositionField />
      </EditForm>
      <datalist id="skill-categories">
        {categories.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>
    </>
  )
}

function PositionField() {
  const id = useId()
  const { values, errors, set } = useFormContext()
  return (
    <CustomField label="Position" hint="Lower numbers come first in the category">
      <input
        className="a-short"
        name="sortOrder"
        aria-label="Position"
        inputMode="numeric"
        value={values.sortOrder as string}
        aria-invalid={errors.sortOrder ? true : undefined}
        aria-describedby={errors.sortOrder ? id : undefined}
        onChange={(e) => set('sortOrder', e.target.value)}
      />
      <FieldError id={id} label="Position" name="sortOrder" />
    </CustomField>
  )
}
