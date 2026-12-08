import { Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { lazy, Suspense, useEffect } from 'react'
import HomePage from './pages/HomePage.jsx'
import { pageHead, SEO_SELECTOR } from './lib/seo.ts'

const DocsPage = lazy(() => import('./pages/DocsPage.jsx'))
const InstallPage = lazy(() => import('./pages/InstallPage.jsx'))
const RoadmapPage = lazy(() => import('./pages/RoadmapPage.jsx'))
const FontsPage = lazy(() => import('./pages/FontsPage.jsx'))
const DebugPage = lazy(() => import('./pages/DebugPage.jsx'))
const AdminPage = lazy(() => import('./pages/AdminPage.jsx'))
const InsiderPage = lazy(() => import('./pages/InsiderPage.jsx'))
const LoginPage = lazy(() => import('./pages/LoginPage.jsx'))
const KosyncPage = lazy(() => import('./pages/KosyncPage.jsx'))
const UnlockerPage = lazy(() => import('./pages/UnlockerPage.jsx'))
const ContactPage = lazy(() => import('./pages/ContactPage.jsx'))
const UnlockPage = lazy(() => import('./pages/UnlockPage.jsx'))
const ReportIssuePage = lazy(() => import('./pages/ReportIssuePage.jsx'))
const AccessoriesPage = lazy(() => import('./pages/AccessoriesPage.jsx'))
const DevicesPage = lazy(() => import('./pages/DevicesPage.jsx'))
const DeviceComparisonPage = lazy(() => import('./pages/DeviceComparisonPage.jsx'))
const BlogPage = lazy(() => import('./pages/BlogPage.jsx'))
const BlogPostPage = lazy(() => import('./pages/BlogPostPage.jsx'))
const BrandPage = lazy(() => import('./pages/BrandPage.jsx'))
const LegalPage = lazy(() => import('./pages/LegalPage.jsx'))
const GuidePage = lazy(() => import('./pages/GuidePage.jsx'))
const WrappedPage = lazy(() => import('./pages/WrappedPage.jsx'))

// Old static-site URLs that must keep working.
const HTML_REDIRECTS = {
  '/index.html': '/',
  '/docs.html': '/docs',
  '/roadmap.html': '/roadmap',
  '/fonts.html': '/fonts',
  '/debug.html': '/debug',
  '/admin.html': '/admin',
  '/insider.html': '/insider',
  '/login.html': '/login',
  '/kosync.html': '/kosync',
  '/sticky.html': '/install',
  '/unlocker.html': '/unlocker',
}

// Hash anchors whose sections moved off the homepage onto standalone pages.
// Old deep links (e.g. /#unlock-tool from Reddit posts) forward to the page.
const HASH_REDIRECTS = {
  '#flash-tools': '/install',
  '#unlock-tool': '/unlock',
  '#get-in-touch': '/contact',
}

function LegacyRedirect({ to }) {
  const { search, hash } = useLocation()
  return <Navigate to={`${to}${search}${hash}`} replace />
}

// On every route change start at the top; when the URL carries a hash anchor,
// scroll to it once the page has rendered.
function ScrollManager() {
  const { pathname, hash } = useLocation()
  const navigate = useNavigate()
  useEffect(() => {
    // Same per-route metadata the worker injects on first load.
    const head = new DOMParser().parseFromString(pageHead(pathname), 'text/html').head
    document.head.querySelectorAll(SEO_SELECTOR).forEach((tag) => tag.remove())
    document.head.append(...Array.from(head.children))
  }, [pathname])
  useEffect(() => {
    if (hash) {
      const to = pathname === '/' ? HASH_REDIRECTS[hash] : null
      if (to) {
        navigate(to, { replace: true })
        return
      }
      const el = document.getElementById(hash.slice(1))
      if (el) {
        el.scrollIntoView()
        return
      }
    }
    window.scrollTo(0, 0)
  }, [pathname, hash, navigate])
  return null
}

export default function App() {
  return (
    <div className="isolate min-h-dvh bg-stone-50 font-sans text-stone-900 antialiased">
      <ScrollManager />
      <Suspense fallback={null}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/install" element={<InstallPage />} />
          <Route path="/docs" element={<DocsPage />} />
          <Route path="/roadmap" element={<RoadmapPage />} />
          <Route path="/fonts" element={<FontsPage />} />
          <Route path="/debug" element={<DebugPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/insider" element={<InsiderPage />} />
          <Route path="/early-access" element={<Navigate to="/insider" replace />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/kosync" element={<KosyncPage />} />
          <Route path="/sticky" element={<Navigate to="/install" replace />} />
          <Route path="/unlocker" element={<UnlockerPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/unlock" element={<UnlockPage />} />
          <Route path="/report-issue" element={<ReportIssuePage />} />
          <Route path="/accessories" element={<AccessoriesPage />} />
          <Route path="/devices" element={<DevicesPage />} />
          <Route path="/device-comparison" element={<DeviceComparisonPage />} />
          <Route path="/blog" element={<BlogPage />} />
          <Route path="/blog/:slug" element={<BlogPostPage />} />
          <Route path="/guides/:slug" element={<GuidePage />} />
          <Route path="/brand" element={<BrandPage />} />
          <Route path="/wrapped" element={<WrappedPage />} />
          <Route path="/privacy" element={<LegalPage doc="privacy" />} />
          <Route path="/terms" element={<LegalPage doc="terms" />} />
          {Object.entries(HTML_REDIRECTS).map(([from, to]) => (
            <Route key={from} path={from} element={<LegacyRedirect to={to} />} />
          ))}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </div>
  )
}
