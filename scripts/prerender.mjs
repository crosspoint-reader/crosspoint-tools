// Render every public route at build time so its text and links don't depend on JS.
// / goes into index.html; other routes go into <route>.html, which the assets
// binding serves for /<route>. A route that fails to render keeps the SPA shell.
import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { createElement } from 'react'
import { prerender } from 'react-dom/static'
import { createServer } from 'vite'

const output = process.env.WEB_ONLY === '1' ? 'dist' : 'dist/client'
process.env.WEB_ONLY = '1'
const server = await createServer({
  server: { middlewareMode: true },
  appType: 'custom',
  ssr: {
    noExternal: ['react-router-dom', 'react-router'],
    resolve: { conditions: ['import', 'module', 'development'] },
  },
})

async function render(App, MemoryRouter, path) {
  const errors = []
  const { prelude } = await prerender(
    createElement(MemoryRouter, { initialEntries: [path] }, createElement(App)),
    { onError: (error) => { errors.push(error) } },
  )
  if (errors.length) throw errors[0]
  return new Response(prelude).text()
}

try {
  const { MemoryRouter } = await server.ssrLoadModule('react-router-dom')
  const { default: App } = await server.ssrLoadModule('/src/App.jsx')
  const { pageHead, pageMeta, publicPaths, sitemapXml, SITE } = await server.ssrLoadModule('/src/lib/seo.ts')
  const { posts } = await server.ssrLoadModule('/src/pages/blog/posts.js')
  const { DEVICES } = await server.ssrLoadModule('/src/pages/home/AtAGlance.jsx')

  const template = await readFile(`${output}/index.html`, 'utf8')
  assert.ok(template.includes('<div id="root"></div>'))
  const stripHead = (html) => html.replace(/<title>[\s\S]*?<\/title>|<meta (?:name|property)="(?:description|robots|og:[^"]+|twitter:[^"]+|article:[^"]+)"[^>]*>|<link rel="canonical"[^>]*>/g, '')

  const skipped = []
  for (const path of publicPaths()) {
    let markup
    try {
      markup = await render(App, MemoryRouter, path)
    } catch (error) {
      skipped.push(`${path} (${error?.message || error})`)
      continue
    }
    // The worker keeps #root only when data-prerendered matches the requested path.
    let html = stripHead(template).replace('<div id="root"></div>', () => `<div id="root" data-prerendered="${path}">${markup}</div>`)
    html = html.replace('</head>', () => pageHead(path) + '\n</head>')
    assert.equal((html.match(/rel="canonical"/g) || []).length, 1, path)
    const file = path === '/' ? `${output}/index.html` : `${output}${path}.html`
    await mkdir(dirname(file), { recursive: true })
    await writeFile(file, html)
  }

  const home = await readFile(`${output}/index.html`, 'utf8')
  assert.match(home, /<h1[^>]*>Read <span[^>]*>without limits\.<\/span><\/h1>/)
  assert.match(home, /href="\/install"/)
  // Pages AI answers lean on must never silently fall back to an empty shell.
  for (const path of ['/', '/install', '/devices', '/device-comparison', '/blog', '/guides/send-books-from-calibre']) {
    assert.ok(!skipped.some((s) => s.startsWith(path + ' ')), `prerender failed for ${path}: ${skipped.join(', ')}`)
  }

  const release = posts.find((p) => p.slug.startsWith('release-'))
  const link = (path) => `- [${pageMeta(path).title.replace(/ - CrossPoint Reader$/, '')}](${SITE}${path}): ${pageMeta(path).description}`
  const llms = [
    '# CrossPoint Reader',
    '',
    '> Free, open source (MIT) reading software that replaces the stock firmware on compact e-readers. Installed from the browser. Community-built.',
    '',
    release ? `- Latest release: ${release.title} (${String(release.date).slice(0, 10)}), ${SITE}/blog/${release.slug}` : '',
    `- Runs on: ${DEVICES}. Full list: ${SITE}/devices`,
    '- Price: free, including updates and CrossPoint Sync.',
    '- Features: EPUB 2/3 with footnotes and language-aware hyphenation, custom fonts, KOReader progress sync, Calibre wireless transfer, OPDS 1.x and 2.0 catalogs, Bluetooth page turners, highlights and clippings, StarDict dictionaries, SD card plugins.',
    '- Source: https://github.com/crosspoint-reader/crosspoint-reader',
    '',
    '## Pages',
    ...publicPaths().filter((p) => !p.startsWith('/blog/') && !p.startsWith('/guides/')).map(link),
    '',
    '## Guides',
    ...publicPaths().filter((p) => p.startsWith('/guides/')).map(link),
    '',
    '## Blog',
    ...publicPaths().filter((p) => p.startsWith('/blog/')).map(link),
    '',
  ].filter((line, i, all) => line !== '' || all[i - 1] !== '').join('\n')
  await writeFile(`${output}/llms.txt`, llms)
  await writeFile(`${output}/sitemap.xml`, sitemapXml())
  await writeFile(`${output}/robots.txt`, `User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: ${SITE}/sitemap.xml\n`)
  console.log(`Prerendered ${publicPaths().length - skipped.length} routes, llms.txt, sitemap.xml, and robots.txt`)
  if (skipped.length) console.log(`Left as SPA shell: ${skipped.join('; ')}`)
} finally {
  await server.close()
}
