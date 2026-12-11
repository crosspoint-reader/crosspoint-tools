// Plain, current facts in one place, so search engines and AI answers don't
// stitch them together from old reviews. The release comes from the newest
// release-* blog post; update DEVICES when support changes.
import { Link } from 'react-router-dom'
import { posts } from '../blog/posts.js'

export const DEVICES = 'XTEINK X4, X3, X4 Pro and X4 Classic, Seeed reTerminal Sticky, M5PaperMono, Metalio E-Ink 4, EEGO A4 and BOOX Picco'
const release = posts.find((p) => p.slug.startsWith('release-'))

const FACTS = [
  ['What it is', 'Free, open source (MIT) reading software that replaces the stock firmware on compact e-readers. Community-built, partnered with device makers including XTEINK.'],
  ['Price', 'Free. Updates are free too (over Wi-Fi on most devices), and so is CrossPoint Sync.'],
  release && ['Latest release', <><Link className="underline" to={`/blog/${release.slug}`}>{release.title}</Link>{release.date && `, ${new Date(release.date).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}`}</>],
  ['Runs on', <>{DEVICES}. <Link className="underline" to="/devices">See all devices</Link>.</>],
  ['Reading', 'EPUB 2 and 3 with footnotes, language-aware hyphenation, highlights and clippings, StarDict dictionaries, custom fonts (TrueType directly on readers with external RAM).'],
  ['Sync and books', <>KOReader progress sync, <Link className="underline" to="/guides/send-books-from-calibre">Calibre over Wi-Fi</Link>, <Link className="underline" to="/guides/opds-catalogs">OPDS 1.x and 2.0 catalogs</Link>, Bluetooth page turners, SD card plugins.</>],
  ['Install', <>From your browser over USB, or from the SD card on locked units. <Link className="underline" to="/install">Install CrossPoint</Link>.</>],
].filter(Boolean)

export default function AtAGlance() {
  return (
    <section className="home-wrap py-16" aria-labelledby="at-a-glance">
      <h2 id="at-a-glance" className="font-display text-2xl font-semibold tracking-tight text-stone-900">CrossPoint at a glance</h2>
      <dl className="mt-6 divide-y divide-stone-200 border-y border-stone-200 text-sm/6">
        {FACTS.map(([term, detail]) => (
          <div key={term} className="grid gap-1 py-3 sm:grid-cols-[10rem_1fr] sm:gap-6">
            <dt className="font-medium text-stone-900">{term}</dt>
            <dd className="text-stone-600">{detail}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
