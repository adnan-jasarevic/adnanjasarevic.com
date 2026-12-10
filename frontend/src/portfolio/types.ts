import type { Lang } from '../i18n'

type Text = Record<Lang, string>
export type Screenshot = { src: string; width: number; height: number }

export type ClientSite = {
  slug: string
  order: number
  name: string
  location: string
  business: Text
  task: Text
  built: Text
  url: string | null
  desktop: Screenshot
  phone: Screenshot
  // x and y place the numbered mark, in percent of the screenshot.
  notes: { on: 'desktop' | 'phone'; x: number; y: number; title: Text; text: Text }[]
  // The whole page from top to bottom, cut into parts that each get a note.
  parts: { title: Text; text: Text; desktop: Screenshot; phone: Screenshot }[]
}
