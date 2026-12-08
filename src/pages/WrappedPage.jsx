import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import './wrapped.css'

const REPO = 'https://github.com/crosspoint-reader/crosspoint-reader'
const SLIDE_DURATION = 9000
const EVIDENCE = '/wrapped-sources.json'

const SLIDES = [
  {
    id: 'opening',
    label: 'CrossPoint, year one',
    sources: [
      ['The original 0.1.0 release', `${REPO}/releases/tag/0.1.0`],
      ['CrossPoint repository', REPO],
      ['Wrapped evidence and methodology', EVIDENCE],
    ],
  },
  {
    id: 'commits',
    label: '1,670 commits',
    sources: [
      ['Commit records for the exact date range', 'https://api.github.com/repos/crosspoint-reader/crosspoint-reader/commits?since=2025-12-05T00:00:00Z&until=2026-12-05T23:59:59Z&per_page=100'],
      ['Wrapped evidence and methodology', EVIDENCE],
    ],
  },
  {
    id: 'streak',
    label: 'A 45-day streak',
    sources: [
      ['Commit records around the streak', 'https://api.github.com/repos/crosspoint-reader/crosspoint-reader/commits?since=2026-04-29T00:00:00Z&until=2026-06-12T23:59:59Z&per_page=100'],
      ['Wrapped evidence and methodology', EVIDENCE],
    ],
  },
  {
    id: 'people',
    label: 'The people behind it',
    sources: [
      ['GitHub contributors', `${REPO}/graphs/contributors`],
      ['Merged pull-request count query', 'https://github.com/crosspoint-reader/crosspoint-reader/pulls?q=is%3Apr+is%3Amerged+merged%3A2025-12-05..2026-12-05'],
      ['Contributor and quote evidence', EVIDENCE],
    ],
  },
  {
    id: 'momentum',
    label: 'Stars and forks',
    sources: [
      ['CrossPoint repository metrics', REPO],
      ['Dave’s one-month retrospective on Reddit', 'https://www.reddit.com/r/xteinkereader/comments/1q3jknt/crosspoint_a_months_retrospective_from_the/'],
      ['Wrapped evidence and methodology', EVIDENCE],
    ],
  },
  {
    id: 'hardware',
    label: 'Beyond the X4',
    sources: [
      ['CrossPoint 1.5.0', `${REPO}/releases/tag/v1.5.0`],
      ['CrossPoint 1.6.0', `${REPO}/releases/tag/1.6.0`],
      ['Device and quote evidence', EVIDENCE],
    ],
  },
  {
    id: 'language',
    label: 'Reading without borders',
    sources: [
      ['CrossPoint 1.4.0', `${REPO}/releases/tag/1.4.0`],
      ['CrossPoint 2.0.0', `${REPO}/releases/tag/2.0.0`],
      ['UI localization, PR #728', `${REPO}/pull/728`],
      ['RTL reading, PR #1700', `${REPO}/pull/1700`],
      ['Hebrew localization, PR #2068', `${REPO}/pull/2068`],
      ['Arabic shaping, PR #2541', `${REPO}/pull/2541`],
      ['Indic language support, PR #3787', `${REPO}/pull/3787`],
      ['Language and quote evidence', EVIDENCE],
    ],
  },
  {
    id: 'sync',
    label: 'CrossPoint Sync',
    sources: [
      ['CrossPoint Sync', 'https://sync.crosspointreader.com/'],
      ['CrossPoint Sync source code', 'https://github.com/crosspoint-reader/crosspoint-sync'],
      ['Sync setup guide', 'https://crosspointreader.com/guides/sync-reading-progress'],
      ['CrossPoint Sync privacy details', 'https://crosspointreader.com/privacy'],
    ],
  },
  {
    id: 'impact',
    label: 'Why it matters',
    sources: [
      ['GitHub Octoverse 2026', 'https://github.blog/news-insights/octoverse/octoverse-commits-pushes-reach-new-highs-in-2026-as-developers-build-with-agents/'],
      ['CrossPoint community discussion', `${REPO}/discussions/2721`],
      ['Reader quote evidence', EVIDENCE],
    ],
  },
  {
    id: 'finale',
    label: 'The next chapter',
    sources: [['CrossPoint repository', REPO]],
  },
]

const MONTHS = [
  ['D', 182],
  ['J', 114],
  ['F', 246],
  ['M', 73],
  ['A', 84],
  ['M', 176],
  ['J', 92],
  ['J', 125],
  ['A', 116],
  ['S', 132],
  ['O', 185],
  ['N', 126],
  ['D', 19],
]

const DEVICES = [
  ['/device-comparison/x4_og_front.webp', 'Xteink X4'],
  ['/device-comparison/x3_front.webp', 'Xteink X3'],
  ['/device-comparison/x4pro_front.webp', 'Xteink X4 Pro'],
  ['/device-comparison/sticky_front.webp', 'reTerminal Sticky'],
  ['/device-comparison/m5papermono_front.webp', 'M5PaperMono'],
  ['/device-comparison/eego_front.webp', 'EEGO A4'],
  ['/device-comparison/booxpicco_front.webp', 'BOOX Picco'],
]

function ExternalLink({ href, children }) {
  return <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>
}

function ArrowUpRightIcon() {
  return (
    <svg className="wrapped-icon-arrow" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7 17 17 7M7 7h10v10" />
    </svg>
  )
}

function PlayIcon() {
  return <svg className="wrapped-icon-playback" viewBox="0 0 24 24" aria-hidden="true"><path d="m8 5 11 7-11 7Z" /></svg>
}

function PauseIcon() {
  return <svg className="wrapped-icon-playback" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5v14M15 5v14" /></svg>
}

function Quote({ children, tone = 'paper' }) {
  return (
    <blockquote className={`wrapped-quote wrapped-quote-${tone}`}>
      <span aria-hidden="true">“</span>
      <p>{children}</p>
      <cite>CrossPoint community survey, 2026</cite>
    </blockquote>
  )
}

function Opening({ onNext }) {
  return (
    <section className="wrapped-slide wrapped-opening" aria-labelledby="wrapped-opening-title">
      <div className="wrapped-year-mark" aria-hidden="true">1</div>
      <div className="wrapped-opening-copy">
        <p className="wrapped-date">05.12.2025 — 05.12.2026</p>
        <h1 id="wrapped-opening-title">A tiny reader<br />had a very<br /><em>big year.</em></h1>
        <p className="wrapped-lede">CrossPoint’s first chapter, a look back</p>
      </div>
      <div className="wrapped-opening-device">
        <img src="/screenshots/feature-reader.webp" alt="CrossPoint Reader showing a book page" width="768" height="1280" />
        <button type="button" className="wrapped-play-hint" onClick={onNext}>
          <PlayIcon />
          Press play
        </button>
      </div>
    </section>
  )
}

function Commits() {
  const max = Math.max(...MONTHS.map(([, count]) => count))
  return (
    <section className="wrapped-slide wrapped-commits" aria-labelledby="wrapped-commits-title">
      <div className="wrapped-commits-copy">
        <h2 id="wrapped-commits-title"><span>1,670</span> commits.</h2>
        <p>That’s a new change about every five hours, averaged across the whole year.</p>
        <dl>
          <div><dt>312</dt><dd>active days</dd></div>
          <div><dt>246</dt><dd>February high</dd></div>
        </dl>
      </div>
      <figure className="wrapped-chart" aria-label="Monthly commit counts from December 2025 through December 5 2026">
        <div className="wrapped-bars">
          {MONTHS.map(([month, count], index) => (
            <div className="wrapped-bar-group" key={`${month}-${index}`}>
              <span className="wrapped-bar-value">{count}</span>
              <span className="wrapped-bar" style={{ '--bar-height': `${(count / max) * 100}%` }} />
              <span className="wrapped-bar-month">{month}</span>
            </div>
          ))}
        </div>
        <figcaption>December 2026 runs through the 5th.</figcaption>
      </figure>
    </section>
  )
}

function Streak() {
  const days = Array.from({ length: 45 }, (_, index) => index)
  return (
    <section className="wrapped-slide wrapped-streak" aria-labelledby="wrapped-streak-title">
      <div className="wrapped-streak-number">
        <strong>45</strong>
        <span>days</span>
      </div>
      <div className="wrapped-streak-copy">
        <h2 id="wrapped-streak-title">The longest streak<br />was a full-on sprint.</h2>
        <p>From April 29 to June 12, not a single calendar day passed without at least one commit.</p>
        <div className="wrapped-streak-days" aria-hidden="true">
          {days.map((day) => <span key={day} />)}
        </div>
        <div className="wrapped-streak-range"><span>APR 29</span><span>JUN 12</span></div>
      </div>
    </section>
  )
}

function People() {
  return (
    <section className="wrapped-slide wrapped-people" aria-labelledby="wrapped-people-title">
      <div className="wrapped-people-photo">
        <img src="/community/contributors.webp" alt="A mosaic of CrossPoint contributors" width="2400" height="1600" />
      </div>
      <div className="wrapped-people-copy">
        <h2 id="wrapped-people-title"><span>289</span> contributors.</h2>
        <p>Not a solo project. Not even close.</p>
        <div className="wrapped-pr-number">
          <strong>1,635</strong>
          <span>pull requests merged during year one</span>
        </div>
        <Quote tone="green">I think ye are all doing a great job and it’s easy to forget that it’s all voluntary.</Quote>
      </div>
    </section>
  )
}

function Momentum() {
  return (
    <section className="wrapped-slide wrapped-momentum" aria-labelledby="wrapped-momentum-title">
      <div className="wrapped-momentum-top">
        <span>JAN 2026</span>
        <span>~400 stars · 17 code contributors</span>
      </div>
      <div className="wrapped-momentum-stat">
        <svg className="wrapped-star" viewBox="0 0 100 100" aria-hidden="true">
          <path d="m50 4 13.4 27.2L93 35.6 71.6 56.5 76.7 86 50 72l-26.7 14 5.1-29.5L7 35.6l29.6-4.4Z" />
        </svg>
        <div><strong>9,000+</strong><span>stars</span></div>
      </div>
      <div className="wrapped-momentum-forks">
        <h2 id="wrapped-momentum-title">The idea kept<br />finding new hands.</h2>
        <div><strong>2,500+</strong><span>forks</span></div>
      </div>
      <p className="wrapped-momentum-note">Some forks became experiments. Some became fixes. Every one became part of the story.</p>
    </section>
  )
}

function Hardware() {
  return (
    <section className="wrapped-slide wrapped-hardware" aria-labelledby="wrapped-hardware-title">
      <div className="wrapped-hardware-heading">
        <h2 id="wrapped-hardware-title">One reader<br />became a family.</h2>
        <p>First the X4. Then the X3. Then a move to the FreeInk SDK opened the door to ESP32-S3 hardware, touch screens, frontlights, and new form factors.</p>
        <Quote tone="green">Your work is really amazing! The only reason I bought my devices is because CrossPoint is available.</Quote>
      </div>
      <div className="wrapped-device-fan">
        {DEVICES.map(([src, alt], index) => (
          <img
            key={alt}
            src={src}
            alt={alt}
            width="720"
            height="960"
            style={{ '--device-index': index }}
          />
        ))}
      </div>
      <ol className="wrapped-hardware-line">
        <li><span>DEC</span><b>X4</b></li>
        <li><span>APR</span><b>X3</b></li>
        <li><span>AUG</span><b>Sticky</b></li>
        <li><span>SEP</span><b>X4 Pro + M5PaperMono</b></li>
      </ol>
    </section>
  )
}

function Language() {
  return (
    <section className="wrapped-slide wrapped-language" aria-labelledby="wrapped-language-title">
      <div className="wrapped-language-art">
        <img src="/screenshots/feature-rtl.webp" alt="CrossPoint Reader displaying right-to-left text" width="768" height="1280" />
        <span className="wrapped-language-word wrapped-language-word-one">مرحبا</span>
        <span className="wrapped-language-word wrapped-language-word-two">Привет</span>
        <span className="wrapped-language-word wrapped-language-word-three">你好</span>
      </div>
      <div className="wrapped-language-copy">
        <h2 id="wrapped-language-title">The words<br />found a way.</h2>
        <p>Dozens of interface languages. Right-to-left reading. Arabic shaping. Cyrillic. Chinese and Japanese pronunciation guides. Custom fonts. Even Orangutan.</p>
        <ol className="wrapped-language-timeline" aria-label="Major language support milestones">
          <li><time dateTime="2026-02-16">FEB 16</time><b>UI localization</b></li>
          <li><time dateTime="2026-05-29">MAY 29</time><b>RTL reading</b></li>
          <li><time dateTime="2026-05-31">MAY 31</time><b>Hebrew</b></li>
          <li><time dateTime="2026-07-13">JUL 13</time><b>Arabic shaping</b></li>
          <li><time dateTime="2026-11-19">NOV 19</time><b>Indic scripts</b></li>
        </ol>
        <Quote tone="ochre">I decided to buy the Xteink X3 after seeing that Crosspoint was an open source project that supports the device.</Quote>
      </div>
    </section>
  )
}

function Sync() {
  return (
    <section className="wrapped-slide wrapped-sync" aria-labelledby="wrapped-sync-title">
      <div className="wrapped-sync-copy">
        <h2 id="wrapped-sync-title">Then your place<br />followed you.</h2>
        <p>CrossPoint Sync is a free, open-source home for reading progress, highlights, bookmarks, and stats across your reader, phone, and the web.</p>
        <dl className="wrapped-sync-facts">
          <div><dt>10</dt><dd>connected services</dd></div>
          <div><dt>0</dt><dd>book files stored</dd></div>
        </dl>
        <ExternalLink href="https://sync.crosspointreader.com/">
          <span>Explore CrossPoint Sync</span><ArrowUpRightIcon />
        </ExternalLink>
      </div>
      <div className="wrapped-sync-proof">
        <img
          className="wrapped-sync-library"
          src="/sync/library.webp"
          alt="CrossPoint Sync web library showing current books and reading progress"
          width="1600"
          height="1000"
        />
        <img
          className="wrapped-sync-clippings"
          src="/sync/clippings.webp"
          alt="CrossPoint Sync app showing saved highlights"
          width="780"
          height="1688"
        />
        <ul className="wrapped-sync-services" aria-label="Some services that connect to CrossPoint Sync">
          <li><img src="/sync/icons/hardcover.png" alt="Hardcover" width="56" height="56" /></li>
          <li><img src="/sync/icons/readwise.png" alt="Readwise" width="56" height="56" /></li>
          <li><img src="/sync/icons/bookfusion.png" alt="BookFusion" width="56" height="56" /></li>
          <li><img src="/sync/icons/audiobookshelf.png" alt="Audiobookshelf" width="56" height="56" /></li>
        </ul>
      </div>
    </section>
  )
}

function Impact() {
  return (
    <section className="wrapped-slide wrapped-impact" aria-labelledby="wrapped-impact-title">
      <div className="wrapped-impact-photo">
        <img src="/community/octoverse-2026.webp" alt="CrossPoint Reader featured in GitHub’s Octoverse 2026 report" width="1280" height="720" />
        <p>In October, GitHub put CrossPoint in the opening of Octoverse.</p>
      </div>
      <div className="wrapped-impact-copy">
        <h2 id="wrapped-impact-title">The real metric<br />was a little more reading.</h2>
        <Quote tone="red">I moved away from reaching for my phone so I can read more on these small devices. So far its been amazing!</Quote>
        <p>People may not know the parser algorithm or the display controller. They know when a device helps them return to a book.</p>
      </div>
    </section>
  )
}

function Finale({ onReplay, shareState, onShare }) {
  return (
    <section className="wrapped-slide wrapped-finale" aria-labelledby="wrapped-finale-title">
      <div className="wrapped-finale-wordmark">
        <img src="/logo.png" alt="" width="72" height="72" />
        <span>CrossPoint</span>
      </div>
      <h2 id="wrapped-finale-title">The next chapter<br />is yours.</h2>
      <div className="wrapped-finale-stats" aria-label="CrossPoint year one recap">
        <div><strong>1,670</strong><span>commits</span></div>
        <div><strong>289</strong><span>contributors</span></div>
        <div><strong>45</strong><span>day streak</span></div>
        <div><strong>9,000+</strong><span>stars</span></div>
      </div>
      <div className="wrapped-finale-actions">
        <Link to="/install" className="wrapped-primary-action">Start reading <ArrowUpRightIcon /></Link>
        <button type="button" className="wrapped-secondary-action" onClick={onShare}>
          {shareState === 'copied' ? 'Link copied' : shareState === 'shared' ? 'Shared' : 'Share the wrap'}
        </button>
        <button type="button" className="wrapped-text-action" onClick={onReplay}>Replay from the start</button>
      </div>
      {shareState === 'error' && <p className="wrapped-share-error" role="alert">The link could not be shared. Copy it from your browser’s address bar.</p>}
      <ExternalLink href={REPO}><span>Find the code on GitHub</span><ArrowUpRightIcon /></ExternalLink>
      <p className="wrapped-signoff">Thank you for making reading better, together.</p>
    </section>
  )
}

export default function WrappedPage() {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const [shareState, setShareState] = useState('idle')
  const touchStart = useRef(null)

  const go = useCallback((direction) => {
    setIndex((current) => Math.max(0, Math.min(SLIDES.length - 1, current + direction)))
  }, [])

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onMotionChange = (event) => {
      if (event.matches) setPaused(true)
    }
    if (media.matches) setPaused(true)
    media.addEventListener('change', onMotionChange)
    document.documentElement.classList.add('wrapped-lock')
    return () => {
      media.removeEventListener('change', onMotionChange)
      document.documentElement.classList.remove('wrapped-lock')
    }
  }, [])

  useEffect(() => {
    if (paused || index === SLIDES.length - 1) return undefined
    const timer = window.setTimeout(() => go(1), SLIDE_DURATION)
    return () => window.clearTimeout(timer)
  }, [go, index, paused])

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'ArrowRight' || event.key === 'PageDown') {
        event.preventDefault()
        go(1)
      } else if (event.key === 'ArrowLeft' || event.key === 'PageUp') {
        event.preventDefault()
        go(-1)
      } else if (event.key === ' ' && event.target === document.body) {
        event.preventDefault()
        setPaused((value) => !value)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [go])

  useEffect(() => {
    setShareState('idle')
  }, [index])

  const replay = () => {
    setIndex(0)
    setPaused(window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  }

  const share = async () => {
    const data = {
      title: 'CrossPoint: Year One',
      text: 'A year of commits, readers, and CrossPoint firsts.',
      url: window.location.href,
    }
    try {
      if (navigator.share) {
        await navigator.share(data)
        setShareState('shared')
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(data.url)
        setShareState('copied')
      } else {
        throw new Error('Sharing is unavailable')
      }
    } catch (error) {
      if (error?.name !== 'AbortError') setShareState('error')
    }
  }

  const content = [
    <Opening key="opening" onNext={() => go(1)} />,
    <Commits key="commits" />,
    <Streak key="streak" />,
    <People key="people" />,
    <Momentum key="momentum" />,
    <Hardware key="hardware" />,
    <Language key="language" />,
    <Sync key="sync" />,
    <Impact key="impact" />,
    <Finale key="finale" onReplay={replay} shareState={shareState} onShare={share} />,
  ]

  return (
    <main
      className={`wrapped-story wrapped-story-${SLIDES[index].id}`}
      onTouchStart={(event) => {
        const touch = event.changedTouches[0]
        touchStart.current = { x: touch.clientX, y: touch.clientY }
      }}
      onTouchEnd={(event) => {
        if (touchStart.current === null) return
        const touch = event.changedTouches[0]
        const dx = touch.clientX - touchStart.current.x
        const dy = touch.clientY - touchStart.current.y
        if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.2) go(dx < 0 ? 1 : -1)
        touchStart.current = null
      }}
    >
      <header className="wrapped-header">
        <Link to="/" className="wrapped-brand" aria-label="CrossPoint Reader home">
          <img src="/logo.png" alt="" width="32" height="32" />
          <span>CrossPoint <b>Wrapped</b></span>
        </Link>
        <div className="wrapped-progress" aria-label="Story progress" style={{ '--slide-count': SLIDES.length }}>
          {SLIDES.map((slide, slideIndex) => (
            <button
              type="button"
              key={slide.id}
              aria-label={`Go to ${slide.label}`}
              aria-current={slideIndex === index ? 'step' : undefined}
              onClick={() => setIndex(slideIndex)}
              className={slideIndex < index ? 'is-complete' : slideIndex === index ? 'is-current' : ''}
            >
              <span
                key={slideIndex === index ? `${index}-${paused}` : slideIndex}
                style={{ '--story-duration': `${SLIDE_DURATION}ms` }}
              />
            </button>
          ))}
        </div>
        <Link to="/" className="wrapped-close" aria-label="Close CrossPoint Wrapped">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>
        </Link>
      </header>

      <div key={SLIDES[index].id} className="wrapped-stage">{content[index]}</div>

      <div className="wrapped-controls">
        <button
          type="button"
          className="wrapped-control-button"
          onClick={() => go(-1)}
          disabled={index === 0}
          aria-label="Previous story"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
        </button>
        <button
          type="button"
          className="wrapped-pause-button"
          onClick={() => setPaused((value) => !value)}
          aria-pressed={paused}
          aria-label={paused ? 'Play automatic story' : 'Pause automatic story'}
        >
          {paused ? <PlayIcon /> : <PauseIcon />}
        </button>
        <button
          type="button"
          className="wrapped-control-button"
          onClick={() => go(1)}
          disabled={index === SLIDES.length - 1}
          aria-label="Next story"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
        </button>
      </div>

      <details className="wrapped-sources">
        <summary>Sources</summary>
        <div>
          <p>Evidence captured from public project records.</p>
          {SLIDES[index].sources.map(([label, href]) => (
            <ExternalLink key={href} href={href}>{label}<ArrowUpRightIcon /></ExternalLink>
          ))}
          <p>Commit counts cover Dec 5, 2025 through Dec 5, 2026. Reader quotes are from the supplied 2026 community survey research.</p>
        </div>
      </details>
      <div className="sr-only" aria-live="polite">Story {index + 1} of {SLIDES.length}: {SLIDES[index].label}</div>
    </main>
  )
}
