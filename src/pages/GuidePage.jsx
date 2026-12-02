// Task guide: a bundled markdown page from guides/<slug>.md, titled from seo.ts.
import { useMemo } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import Layout from '../components/Layout.jsx'
import { createMarkdownRenderer } from '../lib/markdown-full.js'
import { isPage, pageMeta } from '../lib/seo.ts'
import './docs/docs-prose.css'

const bodies = import.meta.glob('/guides/*.md', { query: '?raw', import: 'default', eager: true })
const renderMarkdown = createMarkdownRenderer()

export default function GuidePage() {
  const { slug } = useParams()
  const path = `/guides/${slug}`
  const body = bodies[`${path}.md`]
  const html = useMemo(() => (body ? renderMarkdown(body) : ''), [body])

  if (!body || !isPage(path)) return <Navigate to="/docs" replace />

  return (
    <Layout>
      <section className="border-b border-stone-200 bg-stone-50">
        <div className="mx-auto max-w-3xl px-6 py-12 sm:py-16 lg:px-8">
          <Link
            to="/docs"
            className="inline-flex items-center gap-x-1.5 text-sm font-medium text-stone-500 transition hover:text-stone-800"
          >
            <span aria-hidden="true">&larr;</span>
            Docs
          </Link>
          <h1 className="mt-6 font-display text-3xl font-semibold tracking-tight text-stone-900 sm:text-4xl">
            {pageMeta(path).title.replace(/ - CrossPoint Reader$/, '')}
          </h1>
          <article className="docs-prose mt-10" dangerouslySetInnerHTML={{ __html: html }} />
        </div>
      </section>
    </Layout>
  )
}
