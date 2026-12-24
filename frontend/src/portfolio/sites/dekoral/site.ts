import type { ClientSite } from '../../types'
import desktop from './desktop.webp'
import desktop1 from './desktop-1.webp'
import desktop2 from './desktop-2.webp'
import desktop3 from './desktop-3.webp'
import desktop4 from './desktop-4.webp'
import phone from './phone.webp'
import phone1 from './phone-1.webp'
import phone2 from './phone-2.webp'
import phone3 from './phone-3.webp'
import phone4 from './phone-4.webp'

export const site: ClientSite = {
  slug: 'dekoral',
  order: 1,
  name: 'DEKORAL',
  location: 'Živinice',
  business: { en: 'PVC and aluminium windows and doors', bs: 'PVC i ALU stolarija' },
  task: { en: 'A simple website', bs: 'Jednostavna web stranica' },
  built: {
    en: 'Design, development, enquiry form, photo gallery',
    bs: 'Dizajn, izrada, forma za upit, galerija radova',
  },
  url: null,
  desktop: { src: desktop, width: 1440, height: 900 },
  phone: { src: phone, width: 780, height: 1688 },
  notes: [
    {
      on: 'desktop',
      x: 60,
      y: 38,
      title: { en: 'Customers see what they are ordering', bs: 'Kupac vidi šta naručuje' },
      text: {
        en: 'They type in the width and height, and the drawing of the window changes to match.',
        bs: 'Upiše širinu i visinu, a crtež prozora se mijenja uz mjere.',
      },
    },
    {
      on: 'desktop',
      x: 50.8,
      y: 77.3,
      title: { en: 'Several items in one enquiry', bs: 'Više pozicija u jednom upitu' },
      text: {
        en: 'A window, a balcony door and a shutter go together, each with its own size and colour.',
        bs: 'Prozor, balkonska vrata i roletna idu zajedno, sa mjerama i bojom za svaku stavku.',
      },
    },
    {
      on: 'desktop',
      x: 91.8,
      y: 4,
      title: { en: 'The phone number is always in reach', bs: 'Broj telefona uvijek pri ruci' },
      text: {
        en: 'The header stays at the top while the page scrolls, so calling is always one click away.',
        bs: 'Zaglavlje ostaje na vrhu dok se stranica lista, pa je poziv uvijek jedan klik daleko.',
      },
    },
    {
      on: 'phone',
      x: 4,
      y: 91,
      title: { en: 'On a phone: call or send sizes', bs: 'Na telefonu: pozovi ili pošalji mjere' },
      text: {
        en: 'Two buttons stay at the bottom of the screen, where the thumb is.',
        bs: 'Dva dugmeta stoje na dnu ekrana, tamo gdje je palac.',
      },
    },
  ],
  parts: [
    {
      title: { en: 'The enquiry starts right away', bs: 'Upit počinje odmah' },
      text: {
        en: 'Customers pick a product and enter the sizes at the very top. The drawing follows along.',
        bs: 'Kupac već na vrhu bira proizvod i upisuje mjere. Crtež se mijenja uz njih.',
      },
      desktop: { src: desktop1, width: 1440, height: 990 },
      phone: { src: phone1, width: 780, height: 2652 },
    },
    {
      title: { en: 'Every product leads somewhere', bs: 'Svaki proizvod vodi dalje' },
      text: {
        en: 'Eight products, each with a drawing and a short description. The button beside each leads to the enquiry or the contact details.',
        bs: 'Osam proizvoda sa crtežom i kratkim opisom. Dugme pored svakog vodi na upit ili na kontakt.',
      },
      desktop: { src: desktop2, width: 1440, height: 1308 },
      phone: { src: phone2, width: 780, height: 3268 },
    },
    {
      title: { en: 'Photos of their own work', bs: 'Fotografije njihovih radova' },
      text: {
        en: 'The gallery shows fitted doors, windows and railings. The rest is on a separate page.',
        bs: 'Galerija pokazuje ugrađena vrata, prozore i ograde, a ostatak je na posebnoj stranici.',
      },
      desktop: { src: desktop3, width: 1440, height: 1210 },
      phone: { src: phone3, width: 780, height: 3234 },
    },
    {
      title: { en: 'What happens next, and who to call', bs: 'Šta slijedi i koga zvati' },
      text: {
        en: 'Four steps from enquiry to fitting, followed by the phone numbers in large type.',
        bs: 'Četiri koraka od upita do ugradnje, zatim brojevi telefona velikim slovima.',
      },
      desktop: { src: desktop4, width: 1440, height: 1078 },
      phone: { src: phone4, width: 780, height: 2832 },
    },
  ],
}
