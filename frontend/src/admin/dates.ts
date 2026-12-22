export const MONTHS = Array.from({ length: 12 }, (_, i) =>
  new Intl.DateTimeFormat('en-GB', { month: 'long', timeZone: 'UTC' }).format(Date.UTC(2024, i, 1)),
)

const monthYear = new Intl.DateTimeFormat('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' })
const dateTime = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' })

export const formatMonth = (iso: string) => monthYear.format(new Date(iso.slice(0, 10)))
export const formatPeriod = (start: string, end: string | null) =>
  `${formatMonth(start)} – ${end ? formatMonth(end) : 'present'}`
export const formatDateTime = (iso: string) => dateTime.format(new Date(iso))

/** A month and year as typed in the form. Both empty means no date. */
export type MonthValue = { month: string; year: string }

export const toMonthValue = (iso: string | null | undefined): MonthValue =>
  iso ? { year: iso.slice(0, 4), month: String(Number(iso.slice(5, 7))) } : { year: '', month: '' }

export function fromMonthValue({ month, year }: MonthValue): string | null {
  if (!month || !/^(19|20)\d\d$/.test(year.trim())) return null
  return `${year.trim()}-${month.padStart(2, '0')}-01`
}
