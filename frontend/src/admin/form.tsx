import {
  createContext,
  use,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type InputHTMLAttributes,
  type ReactNode,
} from 'react'
import { ApiError, errorMessage } from './client'
import { MONTHS, type MonthValue } from './dates'
import { flash, Link, useUnsaved } from './router'
import { WakingNote } from './ui'

export type Rule = {
  label: string
  required?: boolean
  max?: number
  bilingual?: boolean
  /** Usually the same word in both languages, so an empty translation isn't reported as missing. */
  sameInBoth?: boolean
}
export type Rules = Record<string, Rule>
export type Highlight = { key: number; en: string; bs: string }
export type Values = Record<string, string | boolean | MonthValue | Highlight[]>
export type Errors = Record<string, string>

const length = (s: string) => [...s].length

/** String values for every field in `rules`, with a `Bs` twin for the bilingual ones. */
export function textValues(rules: Rules, record: object | null | undefined): Record<string, string> {
  const source = (record ?? {}) as Record<string, unknown>
  const text = (key: string) => (typeof source[key] === 'string' ? source[key] : '')
  const values: Record<string, string> = {}
  for (const [name, rule] of Object.entries(rules)) {
    values[name] = text(name)
    if (rule.bilingual) values[name + 'Bs'] = text(name + 'Bs')
  }
  return values
}

export function textBody(rules: Rules, values: Values): Record<string, string> {
  const body: Record<string, string> = {}
  for (const [name, rule] of Object.entries(rules)) {
    body[name] = (values[name] as string).trim()
    if (rule.bilingual) body[name + 'Bs'] = (values[name + 'Bs'] as string).trim()
  }
  return body
}

/** Labels of the bilingual fields that have English text but no Bosnian text. */
export function missingBosnian(rules: Rules, record: object): string[] {
  const source = record as Record<string, unknown>
  const filled = (value: unknown) => (Array.isArray(value) ? value.length > 0 : typeof value === 'string' && value.trim() !== '')
  return Object.entries(rules)
    .filter(([name, rule]) => rule.bilingual && !rule.sameInBoth && filled(source[name]) && !filled(source[name + 'Bs']))
    .map(([, rule]) => rule.label)
}

function checkText(rules: Rules, values: Values): Errors {
  const errors: Errors = {}
  for (const [name, rule] of Object.entries(rules)) {
    const value = (values[name] as string).trim()
    if (rule.required && !value) errors[name] = 'is required'
    if (rule.max === undefined) continue
    if (length(value) > rule.max) errors[name] = `must be at most ${rule.max} characters`
    if (rule.bilingual && length((values[name + 'Bs'] as string).trim()) > rule.max) {
      errors[name + 'Bs'] = `must be at most ${rule.max} characters`
    }
  }
  return errors
}

type FormOptions<V extends Values> = {
  initial: () => V
  rules: Rules
  validate?: (values: V) => Errors
  /** Saves the values. A returned text means something wasn't stored, so the form stays unsaved. */
  save: (values: V) => Promise<string | void>
}

type Notice = { text: string; tone: 'ok' | 'warn' | 'error' }

export type Form<V extends Values> = {
  values: V
  errors: Errors
  rules: Rules
  saving: boolean
  dirty: boolean
  notice: Notice | null
  set: (name: string, value: Values[string]) => void
  submit: (event: FormEvent) => void
  ref: React.RefObject<HTMLFormElement | null>
}

export function useForm<V extends Values>({ initial, rules, validate, save }: FormOptions<V>): Form<V> {
  const [values, setValues] = useState(initial)
  const [baseline, setBaseline] = useState(values)
  const [errors, setErrors] = useState<Errors>({})
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)
  const ref = useRef<HTMLFormElement>(null)
  const running = useRef(false)
  const lastFocus = useRef<HTMLElement | null>(null)

  const dirty = useMemo(() => JSON.stringify(values) !== JSON.stringify(baseline), [values, baseline])
  useUnsaved(dirty)

  useEffect(() => {
    if (saving || !lastFocus.current) return
    const invalid = ref.current?.querySelector<HTMLElement>('[aria-invalid="true"]')
    ;(invalid ?? lastFocus.current).focus()
    lastFocus.current = null
  }, [saving, errors])

  function fail(reported: Errors) {
    // Lists hold both languages in one value, so their Bosnian errors belong to the same field.
    const found = Object.fromEntries(
      Object.entries(reported).map(([name, text]) => {
        const base = name.replace(/Bs$/, '')
        return [!(name in values) && base in values ? base : name, text]
      }),
    )
    const shown = Object.keys(found).filter((name) => name in values)
    const hidden = Object.entries(found).filter(([name]) => !(name in values))
    setErrors(found)
    setNotice({
      tone: 'error',
      text: hidden.length
        ? `Not saved: ${hidden.map(([name, text]) => `${name} ${text}`).join(', ')}.`
        : `Not saved. ${shown.length === 1 ? 'One field needs' : `${shown.length} fields need`} a correction.`,
    })
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (running.current) return
    lastFocus.current = document.activeElement as HTMLElement | null
    flash.set(null)

    const found = { ...checkText(rules, values), ...validate?.(values) }
    if (Object.keys(found).length > 0) {
      fail(found)
      return
    }

    running.current = true
    setErrors({})
    setNotice(null)
    setSaving(true)
    try {
      const warning = await save(values)
      if (warning) {
        setNotice({ text: warning, tone: 'warn' })
      } else {
        setBaseline(values)
        setNotice({ text: 'Saved.', tone: 'ok' })
      }
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.fields).length > 0) fail(err.fields)
      else setNotice({ text: errorMessage(err), tone: 'error' })
    } finally {
      running.current = false
      setSaving(false)
    }
  }

  function set(name: string, value: Values[string]) {
    setValues((v) => ({ ...v, [name]: value }))
    setErrors((e) => Object.fromEntries(Object.entries(e).filter(([field]) => field !== name)))
    setNotice(null)
  }

  return { values, errors, rules, saving, dirty, notice, set, submit, ref }
}

type FormContextValue = Omit<Form<Values>, 'submit' | 'ref'> & { bosnian: boolean }
const FormContext = createContext<FormContextValue | null>(null)

export function useFormContext() {
  const form = use(FormContext)
  if (!form) throw new Error('form field outside a form')
  return form
}

type EditFormProps<V extends Values> = {
  form: Form<V>
  /** False when the running API can't store Bosnian text. */
  bosnian: boolean
  back: string
  saveLabel: string
  children: ReactNode
}

export function EditForm<V extends Values>({ form, bosnian, back, saveLabel, children }: EditFormProps<V>) {
  const { notice, saving, dirty } = form
  return (
    <FormContext value={{ ...form, bosnian }}>
      <form ref={form.ref} onSubmit={form.submit} noValidate autoComplete="off">
        {!bosnian && (
          <p className="a-note a-warn">
            The running API version can’t store Bosnian text yet, so the Bosnian fields are locked.
          </p>
        )}
        <fieldset className="a-sheet" disabled={saving}>
          <div className="a-sheet-head" aria-hidden="true">
            <span>Field</span>
            <span>English</span>
            <span>Bosnian</span>
          </div>
          {children}
        </fieldset>
        <div className="a-savebar">
          <button type="submit" className="btn a-btn" disabled={saving} aria-busy={saving || undefined}>
            {saving ? 'Saving…' : saveLabel}
          </button>
          <Link href={back} className="a-cancel">
            {dirty ? 'Cancel' : 'Back'}
          </Link>
          <p role="status" className={notice ? `a-${notice.tone}` : undefined}>
            {saving ? (
              <WakingNote active />
            ) : (
              (notice?.text ?? (dirty ? 'Unsaved changes' : ''))
            )}
          </p>
        </div>
      </form>
    </FormContext>
  )
}

export function FieldError({ id, label, name }: { id: string; label: string; name: string }) {
  const { errors } = useFormContext()
  if (!errors[name]) return null
  return (
    <p className="field-error" id={id}>
      {label} {errors[name]}
    </p>
  )
}

function Counter({ value, max }: { value: string; max?: number }) {
  const count = length(value)
  if (!max || count < max * 0.8) return null
  return (
    <span className={count > max ? 'field-count is-error' : 'field-count'}>
      {count} / {max}
    </span>
  )
}

type InputProps = Pick<
  InputHTMLAttributes<HTMLInputElement>,
  'type' | 'inputMode' | 'list' | 'placeholder' | 'spellCheck' | 'autoCapitalize'
>

type TextControlProps = InputProps & {
  id: string
  name: string
  label: string
  labelledBy: string
  lang?: string
  rows?: number
  max?: number
  readOnly?: boolean
  onText?: (value: string) => void
}

function TextControl({ id, name, label, labelledBy, rows, max, onText, ...input }: TextControlProps) {
  const { values, errors, set, rules } = useFormContext()
  const value = values[name] as string
  const props = {
    ...input,
    id,
    name,
    value,
    'aria-labelledby': labelledBy,
    'aria-required': rules[name]?.required || undefined,
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby': errors[name] ? `${id}-error` : undefined,
    onChange: (event: { target: { value: string } }) => {
      set(name, event.target.value)
      onText?.(event.target.value)
    },
  }
  return (
    <>
      {rows ? <textarea {...props} rows={rows} /> : <input {...props} />}
      <Counter value={value} max={max} />
      <FieldError id={`${id}-error`} label={label} name={name} />
    </>
  )
}

type FieldProps = InputProps & {
  name: string
  rows?: number
  hint?: ReactNode
  onText?: (value: string) => void
}

function RowLabel({ id, htmlFor, rule, hint }: { id: string; htmlFor?: string; rule: Rule; hint?: ReactNode }) {
  return (
    <div className="a-row-label">
      <label id={id} htmlFor={htmlFor}>
        {rule.label}
      </label>
      {rule.required && <span className="a-required">Required</span>}
      {hint && <p className="a-hint">{hint}</p>}
    </div>
  )
}

export function TextField({ name, rows, hint, ...input }: FieldProps) {
  const id = useId()
  const rule = useFormContext().rules[name]
  return (
    <div className="a-row">
      <RowLabel id={`${id}-label`} htmlFor={id} rule={rule} hint={hint} />
      <div className="field a-cell a-cell-wide">
        <TextControl {...input} id={id} name={name} label={rule.label} labelledBy={`${id}-label`} rows={rows} max={rule.max} />
      </div>
    </div>
  )
}

export function TranslationMark({ english, bosnian, sameInBoth }: { english: string; bosnian: string; sameInBoth?: boolean }) {
  if (!english.trim() || bosnian.trim()) return null
  return sameInBoth ? (
    <span className="a-mark">Empty shows the English name</span>
  ) : (
    <span className="a-mark a-warn">Not translated</span>
  )
}

export function BilingualField({ name, rows, hint, onText, ...input }: FieldProps) {
  const id = useId()
  const { rules, values, bosnian } = useFormContext()
  const rule = rules[name]
  const shared = { ...input, rows, max: rule.max }
  return (
    <div className="a-row">
      <RowLabel id={`${id}-label`} htmlFor={`${id}-en`} rule={rule} hint={hint} />
      <div className="field a-cell">
        <span className="a-lang" id={`${id}-en-lang`}>
          English
        </span>
        <TextControl
          {...shared}
          id={`${id}-en`}
          name={name}
          lang="en"
          label={rule.label}
          labelledBy={`${id}-label ${id}-en-lang`}
          onText={onText}
        />
      </div>
      <div className="field a-cell">
        <span className="a-lang" id={`${id}-bs-lang`}>
          Bosnian
        </span>
        <TextControl
          {...shared}
          list={undefined}
          id={`${id}-bs`}
          name={name + 'Bs'}
          lang="bs"
          label={`${rule.label} in Bosnian`}
          labelledBy={`${id}-label ${id}-bs-lang`}
          readOnly={!bosnian}
        />
        {bosnian && (
          <TranslationMark
            english={values[name] as string}
            bosnian={values[name + 'Bs'] as string}
            sameInBoth={rule.sameInBoth}
          />
        )}
      </div>
    </div>
  )
}

export function CustomField({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  const id = useId()
  return (
    <div className="a-row" role="group" aria-labelledby={id}>
      <div className="a-row-label">
        <span className="a-label" id={id}>
          {label}
        </span>
        {hint && <p className="a-hint">{hint}</p>}
      </div>
      <div className="field a-cell a-cell-wide">{children}</div>
    </div>
  )
}

export function CheckField({ name, label, hint, children }: { name: string; label: string; hint?: ReactNode; children: ReactNode }) {
  const { values, set } = useFormContext()
  return (
    <CustomField label={label} hint={hint}>
      <label className="a-check">
        <input type="checkbox" checked={values[name] as boolean} onChange={(e) => set(name, e.target.checked)} />
        <span>{children}</span>
      </label>
    </CustomField>
  )
}

function MonthInputs({ name, label, disabled }: { name: string; label: string; disabled?: boolean }) {
  const id = useId()
  const { values, errors, set } = useFormContext()
  const value = values[name] as MonthValue
  const shared = {
    disabled,
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby': errors[name] ? `${id}-error` : undefined,
  }
  return (
    <>
      <div className="a-month">
        <select
          {...shared}
          aria-label={`${label} month`}
          value={value.month}
          onChange={(e) => set(name, { ...value, month: e.target.value })}
        >
          <option value="">Month</option>
          {MONTHS.map((month, i) => (
            <option key={month} value={String(i + 1)}>
              {month}
            </option>
          ))}
        </select>
        <input
          {...shared}
          aria-label={`${label} year`}
          inputMode="numeric"
          maxLength={4}
          placeholder="Year"
          value={value.year}
          onChange={(e) => set(name, { ...value, year: e.target.value })}
        />
      </div>
      <FieldError id={`${id}-error`} label={label} name={name} />
    </>
  )
}

/** Expects `startDate`, `endDate` and `present` in the form values. */
export function PeriodFields() {
  const { values, set } = useFormContext()
  const present = values.present as boolean
  return (
    <>
      <CustomField label="Start">
        <MonthInputs name="startDate" label="Start" />
      </CustomField>
      <CustomField label="End">
        <label className="a-check">
          <input type="checkbox" checked={present} onChange={(e) => set('present', e.target.checked)} />
          <span>Present, still ongoing</span>
        </label>
        {!present && <MonthInputs name="endDate" label="End" />}
      </CustomField>
    </>
  )
}
