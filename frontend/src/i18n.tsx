import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Theme } from './theme'

export type Lang = 'en' | 'bs'

// Chrome claims to support bs but has no data for it and prints months as "M03".
// Serbian in Latin script formats dates and numbers the same way, except for August.
const BS_LOCALE = 'sr-Latn-BA'

const en = {
  datasheet: 'Datasheet',
  rev: 'Rev',
  langSwitch: 'Bosanski',
  langSwitchLabel: 'Bosanski: prikaži stranicu na bosanskom',
  themeSwitch: (to: Theme): string => (to === 'dark' ? 'Switch to the dark theme' : 'Switch to the light theme'),
  navLabel: 'Sections',
  nav: {
    features: 'Features',
    system: 'System',
    contact: 'Contact',
    projects: 'Projects',
    experience: 'Experience',
    education: 'Education',
    links: 'Links',
    linksCv: 'Links & CV',
  },
  sections: {
    features: 'Features',
    system: 'Typical application',
    contact: 'Contact',
    projects: 'Projects',
    experience: 'Experience',
    education: 'Education',
    links: 'Links',
    linksCv: 'Links & CV',
  },
  loading: 'Loading from the API. After a quiet spell the server needs up to a minute to wake.',
  loadFailed: "Couldn't load the projects and CV from the API.",
  notLoaded: 'Not loaded.',
  retry: 'Try again',
  noEntries: 'No entries yet.',
  skillsOther: 'Other',
  figure: {
    browser: 'Browser',
    browserSub: 'React · Cloudflare Workers',
    api: 'Go API',
    apiSub: 'Render · Frankfurt',
    db: 'PostgreSQL',
    dbSub: 'Neon · Frankfurt',
    mail: 'Resend',
    mailSub: 'Contact notifications',
    caption: 'Figure 1. The system serving this page. The API status is measured live from your browser.',
    checking: 'Checking…',
    waking: 'Waking up…',
    up: (ms: number) => `Up · ${ms.toLocaleString('en')} ms`,
    woke: (s: number) => `Up · woke in ${s} s`,
    down: 'Unreachable',
  },
  contact: {
    intro: 'Hiring, a project, or a question about the code: write here and the message lands in my inbox.',
    name: 'Name',
    reply: 'Email or phone',
    message: 'Message',
    send: 'Send message',
    sending: 'Sending…',
    sendingCold: 'Sending. The server is waking up, which can take up to a minute.',
    sent: (reply: string) => `Message sent. I'll get back to you at ${reply}.`,
    sendAnother: 'Send another message',
    required: 'Required.',
    tooLong: (max: number) => `Keep it under ${max.toLocaleString('en')} characters.`,
    badReply: 'Enter an email like name@example.com or a phone number like +387 61 000 000.',
    rateLimited: (minutes: number) =>
      `Too many messages from your connection. Try again in ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}, or email me directly.`,
    failed: "The message couldn't be sent. Email me directly instead:",
    orEmail: 'Or email',
    counter: (n: number, max: number) => `${n.toLocaleString('en')} / ${max.toLocaleString('en')}`,
  },
  projects: {
    tech: 'Technology',
    source: 'Source',
    live: 'Live',
    viewSource: 'View on GitHub',
    viewLive: 'Open site',
    imageAlt: (title: string) => `Screenshot of ${title}`,
    none: '—',
  },
  table: {
    period: 'Period',
    role: 'Role',
    company: 'Company',
    location: 'Location',
    degree: 'Degree',
    institution: 'Institution',
    present: 'Present',
  },
  links: {
    email: 'Email',
    github: 'GitHub',
    linkedin: 'LinkedIn',
    location: 'Based in',
    cv: 'CV (PDF)',
    downloadCv: 'Download CV',
    photoAlt: (name: string) => `Portrait of ${name}`,
  },
  portfolio: {
    tab: 'Portfolio',
    about: 'About me',
    navLabel: 'Pages',
    heading: 'Websites I build',
    lead: 'How each site looks on a computer and on a phone, and what its parts do for the business.',
    desktop: 'Computer',
    phone: 'Phone',
    onDesktop: (name: string) => `${name} home page on a computer`,
    onPhone: (name: string) => `${name} home page on a phone`,
    caption: (n: number, name: string) => `Figure ${n}. ${name}, home page. The numbers match the notes below.`,
    seeFull: 'See the whole page',
    openFull: (name: string) => `See the whole ${name} page`,
    back: 'All websites',
    fullLead: 'The whole page from top to bottom, with a note on what each part is for.',
    part: (name: string, n: number, total: number) => `${name} home page, part ${n} of ${total}`,
    client: 'Client',
    business: 'Business',
    task: 'Request',
    built: 'Delivered',
    address: 'Address',
    enquiryHeading: 'Need a website?',
    enquiryLead: 'Tell me what your business does and what you need. The message comes straight to me.',
    enquiryTitle: 'Website enquiry',
  },
  footer: {
    source: 'Source code',
    top: 'Back to top',
  },
}

export type Strings = typeof en

const bs: Strings = {
  datasheet: 'Tehnički list',
  rev: 'Rev',
  langSwitch: 'English',
  langSwitchLabel: 'English: show the page in English',
  themeSwitch: (to: Theme): string => (to === 'dark' ? 'Uključi tamnu temu' : 'Uključi svijetlu temu'),
  navLabel: 'Sekcije',
  nav: {
    features: 'Vještine',
    system: 'Sistem',
    contact: 'Kontakt',
    projects: 'Projekti',
    experience: 'Iskustvo',
    education: 'Obrazovanje',
    links: 'Linkovi',
    linksCv: 'Linkovi i CV',
  },
  sections: {
    features: 'Vještine',
    system: 'Tipična primjena',
    contact: 'Kontakt',
    projects: 'Projekti',
    experience: 'Radno iskustvo',
    education: 'Obrazovanje',
    links: 'Linkovi',
    linksCv: 'Linkovi i CV',
  },
  loading: 'Učitavanje s API-ja. Nakon neaktivnosti serveru treba do jedne minute da se pokrene.',
  loadFailed: 'Projekti i CV se nisu mogli učitati s API-ja.',
  notLoaded: 'Nije učitano.',
  retry: 'Pokušaj ponovo',
  noEntries: 'Još nema unosa.',
  skillsOther: 'Ostalo',
  figure: {
    browser: 'Preglednik',
    browserSub: 'React · Cloudflare Workers',
    api: 'Go API',
    apiSub: 'Render · Frankfurt',
    db: 'PostgreSQL',
    dbSub: 'Neon · Frankfurt',
    mail: 'Resend',
    mailSub: 'Obavještenja o porukama',
    caption: 'Slika 1. Sistem koji služi ovu stranicu. Status API-ja se mjeri uživo iz vašeg preglednika.',
    checking: 'Provjera…',
    waking: 'Pokretanje…',
    up: (ms: number) => `Radi · ${ms.toLocaleString(BS_LOCALE)} ms`,
    woke: (s: number) => `Radi · pokrenut za ${s} s`,
    down: 'Nedostupan',
  },
  contact: {
    intro: 'Posao, projekat ili pitanje o kodu: napišite ovdje i poruka stiže direktno u moj inbox.',
    name: 'Ime',
    reply: 'Email ili telefon',
    message: 'Poruka',
    send: 'Pošalji poruku',
    sending: 'Slanje…',
    sendingCold: 'Slanje. Server se pokreće, što može potrajati do jedne minute.',
    sent: (reply: string) => `Poruka je poslana. Javit ću vam se na ${reply}.`,
    sendAnother: 'Pošalji novu poruku',
    required: 'Obavezno polje.',
    tooLong: (max: number) => `Najviše ${max.toLocaleString(BS_LOCALE)} znakova.`,
    badReply: 'Unesite email, npr. ime@primjer.com, ili broj telefona, npr. 061 000 000.',
    rateLimited: (minutes: number) =>
      `Previše poruka s vaše konekcije. Pokušajte ponovo za ${minutes} min ili mi pišite direktno.`,
    failed: 'Poruka nije poslana. Pišite mi direktno na:',
    orEmail: 'Ili pišite na',
    counter: (n: number, max: number) => `${n.toLocaleString(BS_LOCALE)} / ${max.toLocaleString(BS_LOCALE)}`,
  },
  projects: {
    tech: 'Tehnologije',
    source: 'Kod',
    live: 'Uživo',
    viewSource: 'Pogledaj na GitHubu',
    viewLive: 'Otvori stranicu',
    imageAlt: (title: string) => `Snimak ekrana: ${title}`,
    none: '—',
  },
  table: {
    period: 'Period',
    role: 'Pozicija',
    company: 'Firma',
    location: 'Lokacija',
    degree: 'Zvanje',
    institution: 'Ustanova',
    present: 'Danas',
  },
  links: {
    email: 'Email',
    github: 'GitHub',
    linkedin: 'LinkedIn',
    location: 'Lokacija',
    cv: 'CV (PDF)',
    downloadCv: 'Preuzmi CV',
    photoAlt: (name: string) => `Portret: ${name}`,
  },
  portfolio: {
    tab: 'Portfolio',
    about: 'O meni',
    navLabel: 'Stranice',
    heading: 'Web stranice koje pravim',
    lead: 'Kako stranica izgleda na računaru i na telefonu, i šta njeni dijelovi rade za firmu.',
    desktop: 'Računar',
    phone: 'Telefon',
    onDesktop: (name: string) => `Početna stranica ${name} na računaru`,
    onPhone: (name: string) => `Početna stranica ${name} na telefonu`,
    caption: (n: number, name: string) => `Slika ${n}. ${name}, početna stranica. Brojevi odgovaraju opisima ispod.`,
    seeFull: 'Pogledaj cijelu stranicu',
    openFull: (name: string) => `Pogledaj cijelu stranicu ${name}`,
    back: 'Sve web stranice',
    fullLead: 'Cijela stranica od vrha do dna, sa objašnjenjem čemu služi svaki dio.',
    part: (name: string, n: number, total: number) => `Početna stranica ${name}, dio ${n} od ${total}`,
    client: 'Klijent',
    business: 'Djelatnost',
    task: 'Zadatak',
    built: 'Napravljeno',
    address: 'Adresa',
    enquiryHeading: 'Treba vam web stranica?',
    enquiryLead: 'Napišite čime se bavite i šta vam treba. Poruka stiže direktno meni.',
    enquiryTitle: 'Upit za web stranicu',
  },
  footer: {
    source: 'Izvorni kod',
    top: 'Na vrh',
  },
}

const dictionaries: Record<Lang, Strings> = { en, bs }

function initialLang(): Lang {
  try {
    const saved = localStorage.getItem('lang')
    if (saved === 'en' || saved === 'bs') return saved
  } catch {
    // storage blocked: fall through to the browser language
  }
  return /^(bs|hr|sr)\b/i.test(navigator.language) ? 'bs' : 'en'
}

type I18n = { lang: Lang; t: Strings; locale: string; setLang: (lang: Lang) => void }

const I18nContext = createContext<I18n | null>(null)

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang)

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  const setLang = (next: Lang) => {
    setLangState(next)
    try {
      localStorage.setItem('lang', next)
    } catch {
      // not persisted; the choice still applies to this visit
    }
  }

  const value = { lang, t: dictionaries[lang], locale: lang === 'bs' ? BS_LOCALE : 'en-GB', setLang }
  return <I18nContext value={value}>{children}</I18nContext>
}

export function useI18n() {
  const ctx = useContext(I18nContext)
  if (!ctx) throw new Error('useI18n outside I18nProvider')
  return ctx
}

// Picks the Bosnian version of API content, or the English one marked with its language.
export function useContent() {
  const { lang } = useI18n()
  return <T extends string | string[]>(en: T, bs: T | undefined): { value: T; lang?: 'en' } => {
    if (lang === 'en') return { value: en }
    return bs?.length ? { value: bs } : { value: en, lang: 'en' }
  }
}
