import { storesBosnian } from './data'
import { Link } from './router'

export const BOSNIAN_LOST =
  'The English text is saved, but the running API version can’t store Bosnian text yet. Your Bosnian text is only in this form: copy it before you leave.'

/** An older API accepts Bosnian fields without storing them. */
export function bosnianLost(sent: object, saved: object) {
  const hasBosnian = Object.entries(sent).some(([key, value]) => key.endsWith('Bs') && value.length > 0)
  return hasBosnian && !storesBosnian(saved)
}

export function BosnianStatus({ missing }: { missing: string[] }) {
  if (missing.length === 0) return null
  return <span className="a-warn">No Bosnian: {missing.join(', ').toLowerCase()}</span>
}

export function NotFound({ what, back }: { what: string; back: string }) {
  return (
    <p className="a-note a-missing">
      This {what} doesn’t exist or was deleted. <Link href={back}>Back to the list</Link>
    </p>
  )
}
