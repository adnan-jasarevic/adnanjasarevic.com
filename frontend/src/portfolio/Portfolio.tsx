import { useEffect } from 'react'
import { Band } from '../Band'
import { ContactForm } from '../home/ContactForm'
import { useApiStatus } from '../home/hooks'
import { useI18n } from '../i18n'
import { site as me } from '../site'
import { sites } from './sites'
import type { ClientSite, Screenshot } from './types'
import './portfolio.css'

const YEAR = new Date().getFullYear()

function Shot({ image, alt, marks }: { image: Screenshot; alt: string; marks: { n: number; x: number; y: number }[] }) {
  return (
    <span className="shot">
      <img src={image.src} width={image.width} height={image.height} alt={alt} />
      {marks.map((m) => (
        <span key={m.n} className="mark" style={{ left: `${m.x}%`, top: `${m.y}%` }} aria-hidden="true">
          {m.n}
        </span>
      ))}
    </span>
  )
}

function Facts({ site }: { site: ClientSite }) {
  const { t, lang } = useI18n()
  const p = t.portfolio
  const rows = [
    [p.client, `${site.name}, ${site.location}`],
    [p.business, site.business[lang]],
    [p.task, site.task[lang]],
    [p.built, site.built[lang]],
  ]
  return (
    <table className="spec">
      <tbody>
        {rows.map(([label, value]) => (
          <tr key={label}>
            <th scope="row">{label}</th>
            <td>{value}</td>
          </tr>
        ))}
        {site.url && (
          <tr>
            <th scope="row">{p.address}</th>
            <td>
              <a href={site.url}>{site.url.replace(/^https?:\/\/(www\.)?|\/$/g, '')}</a>
            </td>
          </tr>
        )}
      </tbody>
    </table>
  )
}

function SiteEntry({ site, number }: { site: ClientSite; number: number }) {
  const { t, lang } = useI18n()
  const p = t.portfolio
  const marks = (on: 'desktop' | 'phone') => site.notes.flatMap((n, i) => (n.on === on ? [{ n: i + 1, x: n.x, y: n.y }] : []))
  const href = `/portfolio/${site.slug}`

  return (
    <section className="site" aria-labelledby={`site-${site.slug}`}>
      <h2 id={`site-${site.slug}`} className="section-heading">
        <span className="section-num">{number}</span>
        {site.name}
      </h2>
      <figure>
        <a className="plate" href={href} aria-label={p.openFull(site.name)}>
          <span className="plate-item">
            <Shot image={site.desktop} alt={p.onDesktop(site.name)} marks={marks('desktop')} />
            <span className="dim">{p.desktop}</span>
          </span>
          <span className="plate-item plate-phone">
            <Shot image={site.phone} alt={p.onPhone(site.name)} marks={marks('phone')} />
            <span className="dim">{p.phone}</span>
          </span>
        </a>
        <figcaption className="plate-foot">
          <span className="plate-caption">{p.caption(number, site.name)}</span>
          <a className="btn" href={href}>
            {p.seeFull}
          </a>
        </figcaption>
      </figure>
      <div className="site-details">
        <ol className="notes">
          {site.notes.map((note, i) => (
            <li key={note.title.en}>
              <span className="mark" aria-hidden="true">
                {i + 1}
              </span>
              <div>
                <h3>{note.title[lang]}</h3>
                <p>{note.text[lang]}</p>
              </div>
            </li>
          ))}
        </ol>
        <Facts site={site} />
      </div>
    </section>
  )
}

function SiteList() {
  const { t } = useI18n()
  return (
    <>
      <div className="pf-head">
        <h1>{t.portfolio.heading}</h1>
        <p className="pf-lead">{t.portfolio.lead}</p>
      </div>
      {sites.map((site, i) => (
        <SiteEntry key={site.slug} site={site} number={i + 1} />
      ))}
    </>
  )
}

function FullPage({ site }: { site: ClientSite }) {
  const { t, lang } = useI18n()
  const p = t.portfolio
  return (
    <>
      <div className="pf-head pf-head-full">
        <div>
          <a href="/portfolio">{p.back}</a>
          <h1>{site.name}</h1>
          <p className="pf-lead">{p.fullLead}</p>
        </div>
        <Facts site={site} />
      </div>
      <ol className="parts">
        {site.parts.map((part, i) => (
          <li className="part" key={part.title.en}>
            <div className="part-note">
              <span className="mark" aria-hidden="true">
                {i + 1}
              </span>
              <h2>{part.title[lang]}</h2>
              <p>{part.text[lang]}</p>
            </div>
            <picture className="part-shot">
              <source media="(max-width: 600px)" srcSet={part.phone.src} width={part.phone.width} height={part.phone.height} />
              <img
                src={part.desktop.src}
                width={part.desktop.width}
                height={part.desktop.height}
                alt={p.part(site.name, i + 1, site.parts.length)}
                loading={i === 0 ? 'eager' : 'lazy'}
              />
            </picture>
          </li>
        ))}
      </ol>
    </>
  )
}

export function Portfolio({ slug }: { slug: string | undefined }) {
  const { t } = useI18n()
  const p = t.portfolio
  const apiStatus = useApiStatus()
  const site = sites.find((s) => s.slug === slug)
  const title = `${site ? site.name : p.heading} · ${me.name}`

  useEffect(() => {
    document.title = title
  }, [title])

  return (
    <>
      <Band title={p.tab} />
      <nav className="band-nav" aria-label={p.navLabel}>
        <ol>
          <li>
            <a href="/">{p.about}</a>
          </li>
          <li>
            <a href="/portfolio" className="nav-current" aria-current={site ? 'true' : 'page'}>
              {p.tab}
            </a>
          </li>
          <li>
            <a href="#contact" className="nav-contact">
              {t.nav.contact}
            </a>
          </li>
        </ol>
      </nav>

      <main className="sheet">
        {site ? <FullPage site={site} /> : <SiteList />}

        <div className="enquiry">
          <div>
            <h2>{p.enquiryHeading}</h2>
            <p className="pf-lead">{p.enquiryLead}</p>
          </div>
          <section id="contact" className="contact-panel" aria-labelledby="contact-heading">
            <h2 id="contact-heading" className="contact-panel-head">
              {p.enquiryTitle}
            </h2>
            <div className="contact-panel-body">
              <ContactForm apiStatus={apiStatus} email={me.email} />
            </div>
          </section>
        </div>
      </main>

      <footer className="sheet-foot">
        <span className="foot-id">
          <b>AJ</b> · © {YEAR} {me.name}
        </span>
        <a href="#top">{t.footer.top}</a>
      </footer>
    </>
  )
}
