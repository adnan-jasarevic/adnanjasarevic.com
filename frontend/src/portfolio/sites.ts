import type { ClientSite } from './types'

// Every folder in sites/ with a site.ts is one website on the page.
// With no folders the portfolio and its tab stay hidden.
const modules = import.meta.glob<ClientSite>('./sites/*/site.ts', { eager: true, import: 'site' })

export const sites = Object.values(modules).sort((a, b) => a.order - b.order)
