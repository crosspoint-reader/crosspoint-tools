import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Layout from '../components/Layout.jsx'
import { Button, Eyebrow } from '../components/ui.jsx'
import FileDropzone from '../components/FileDropzone.jsx'
import { readJsonResponse, describeFailure, formatMB, inputCls, inputClsXs } from './admin/api.js'
import { getAccessoryType, getProductLinks } from '../lib/accessories.ts'
import { DEVICES } from '../lib/devices.ts'

const STORAGE_KEY = 'crosspoint-admin-secret'

// --- Small shared bits -------------------------------------------------

function Card({ children, className = '' }) {
  return (
    <div className={`rounded-sm bg-panel p-5 ring-1 ring-stone-200 ${className}`}>
      {children}
    </div>
  )
}

function CardTitle({ children }) {
  return (
    <h2 className="font-display text-sm font-semibold tracking-tight text-stone-900">{children}</h2>
  )
}

function RefreshIcon() {
  return (
    <svg className="size-4" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182"
      />
    </svg>
  )
}

function PencilIcon() {
  return (
    <svg className="size-4" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931Z"
      />
    </svg>
  )
}

function XIcon() {
  return (
    <svg className="size-4" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
    </svg>
  )
}

function ArrowUpIcon() {
  return (
    <svg className="size-4" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 15.75 7.5-7.5 7.5 7.5" />
    </svg>
  )
}

function ArrowDownIcon() {
  return (
    <svg className="size-4" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
    </svg>
  )
}

// --- Per-device visibility (x3 / x4) -----------------------------------
// The web flasher shows every firmware option on both Xteink models by
// default; these controls let an admin hide individual betas or official
// release buttons on a specific device.

const FIRMWARE_DEVICES = [
  { id: 'x3', label: 'X3' },
  { id: 'x4', label: 'X4' },
]

// Every flasher device, for the stable/nightly release toggles. Hiding stable
// on a device makes its picked beta, else the release candidate, else its
// newest beta, else the nightly the recommended build in the flasher.
const ALL_FLASHER_DEVICES = DEVICES.map((d) => ({ id: d.id, label: d.name }))

// The fixed release buttons the flasher renders. Keys match the `action` ids
// in FlashTools.jsx and OFFICIAL_RELEASE_KEYS in the worker. Stock firmware
// only exists for x3/x4, so those rows keep the default device pair.
const OFFICIAL_RELEASES = [
  { key: 'crosspoint', label: 'CrossPoint', sub: 'Community · stable release', devices: ALL_FLASHER_DEVICES },
  { key: 'nightly', label: 'CrossPoint Nightly', sub: 'Insider', devices: ALL_FLASHER_DEVICES },
  { key: 'stock-en', label: 'Stock English', sub: 'XTEINK Factory' },
  { key: 'stock-ch', label: 'Stock Chinese', sub: 'XTEINK Factory' },
]

// Checkbox pair ("Show on X3 / X4") driven by a hiddenDevices list. Both
// boxes checked = shown on both devices (empty hiddenDevices).
function DeviceVisibilityToggles({ hiddenDevices, onChange, devices = FIRMWARE_DEVICES }) {
  const hidden = hiddenDevices || []
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
      <span className="text-xs font-medium text-stone-500">Show on:</span>
      {devices.map((d) => {
        const shown = !hidden.includes(d.id)
        return (
          <label key={d.id} className="flex items-center gap-1.5 text-sm text-stone-700">
            <input
              type="checkbox"
              checked={shown}
              onChange={(e) =>
                onChange(
                  e.target.checked ? hidden.filter((x) => x !== d.id) : [...hidden, d.id]
                )
              }
              className="size-4 rounded border-stone-300 text-brand-500 focus:ring-brand-500/20"
            />
            {d.label}
          </label>
        )
      })}
    </div>
  )
}

function NotifyToggle({ checked, onChange, label = 'Notify status page subscribers' }) {
  return (
    <label className="flex items-center gap-1.5 text-sm text-stone-700">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="size-4 rounded border-stone-300 text-brand-500 focus:ring-brand-500/20"
      />
      {label}
    </label>
  )
}

// Compact label describing where an item is visible, or null when it's shown
// everywhere (the default, so no badge is needed).
function visibilityLabel(hiddenDevices) {
  const hidden = hiddenDevices || []
  const shown = FIRMWARE_DEVICES.filter((d) => !hidden.includes(d.id))
  if (shown.length === FIRMWARE_DEVICES.length) return null
  if (shown.length === 0) return 'hidden on all'
  return shown.map((d) => d.label).join(', ') + ' only'
}

// --- Current build status ----------------------------------------------

function BuildStatusCard({ log, refreshRef }) {
  // status: { kind: 'loading' | 'none' | 'error' | 'ok', meta }
  const [status, setStatus] = useState({ kind: 'loading' })

  const refreshStatus = useCallback(async () => {
    setStatus({ kind: 'loading' })
    try {
      const res = await fetch('/api/build/latest')
      if (!res.ok) {
        setStatus({ kind: 'none' })
        return
      }
      const meta = await res.json()
      setStatus({ kind: 'ok', meta })
      log(`Status refreshed: ${meta.status} @ ${meta.commitShort || '?'}`)
    } catch {
      setStatus({ kind: 'error' })
    }
  }, [log])

  useEffect(() => {
    refreshRef.current = refreshStatus
    refreshStatus()
  }, [refreshStatus, refreshRef])

  const statusColors = {
    success: 'bg-brand-500',
    building: 'bg-amber-500 animate-pulse',
    failed: 'bg-red-500',
  }

  let body
  if (status.kind === 'loading') {
    body = <span className="text-stone-400">Loading...</span>
  } else if (status.kind === 'none') {
    body = <span className="text-stone-400">No builds yet</span>
  } else if (status.kind === 'error') {
    body = <span className="text-red-500">Failed to load</span>
  } else {
    const meta = status.meta
    const date = meta.buildDate ? new Date(meta.buildDate).toLocaleString() : '-'
    const dotClass = statusColors[meta.status] || 'bg-stone-400'
    body = (
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <span className={`size-2 rounded-full ${dotClass}`} />
          <span className="font-medium text-stone-700">{meta.status}</span>
          <span className="text-stone-300">|</span>
          <span className="font-mono tabular-nums">{meta.commitShort || '-'}</span>
        </div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div>
            <span className="text-stone-400">Version:</span>{' '}
            <span className="text-stone-700">{meta.version || '-'}</span>
          </div>
          <div>
            <span className="text-stone-400">Built:</span>{' '}
            <span className="text-stone-700 tabular-nums">{date}</span>
          </div>
          <div>
            <span className="text-stone-400">Size:</span>{' '}
            <span className="text-stone-700">
              {meta.firmwareSize ? formatMB(meta.firmwareSize) + ' MB' : '-'}
            </span>
          </div>
          <div>
            <span className="text-stone-400">Changelog:</span>{' '}
            <span className="text-stone-700">{meta.changelog?.length || 0} commits</span>
          </div>
        </div>
        {meta.error ? (
          <div className="mt-1 rounded bg-red-50 px-2 py-1 text-xs text-red-700">{meta.error}</div>
        ) : null}
      </div>
    )
  }

  return (
    <Card>
      <div className="flex items-center justify-between">
        <CardTitle>Current Build</CardTitle>
        <button
          type="button"
          onClick={refreshStatus}
          className="rounded-md p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-600"
          title="Refresh"
        >
          <RefreshIcon />
        </button>
      </div>
      <div className="mt-3 text-sm text-stone-400">{body}</div>
    </Card>
  )
}

// --- Trigger build -------------------------------------------------------

function TriggerBuildCard({ secret, log, refreshRef }) {
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(null) // { kind: 'pending' | 'ok' | 'error', text }

  async function triggerBuild() {
    setBusy(true)
    setResult({ kind: 'pending', text: 'Triggering build...' })

    try {
      const res = await fetch('/api/build/trigger', {
        method: 'POST',
        headers: { Authorization: `Bearer ${secret}` },
      })
      const data = await res.json()

      if (res.ok) {
        setResult({ kind: 'ok', text: data.commit })
        log(`Build triggered: ${data.commit}`)
        // Refresh status after a short delay
        setTimeout(() => refreshRef.current?.(), 3000)
      } else {
        setResult({ kind: 'error', text: data.error })
        log(`Trigger failed: ${data.error}`)
      }
    } catch {
      setResult({ kind: 'error', text: 'Connection error' })
    }

    setBusy(false)
  }

  return (
    <Card>
      <CardTitle>Trigger Build</CardTitle>
      <p className="mt-1 text-xs text-stone-400">
        Fetches the latest commit from master and starts a build if it's new.
      </p>
      <Button as="button" variant="primary" className="mt-3 w-full" onClick={triggerBuild} disabled={busy}>
        Fetch &amp; Build
      </Button>
      <div className="mt-2">
        {result?.kind === 'pending' && <p className="text-sm text-stone-400">{result.text}</p>}
        {result?.kind === 'ok' && (
          <div className="rounded-lg bg-brand-50 px-3 py-2 text-sm text-brand-700">
            Build triggered for commit <span className="font-mono">{result.text}</span>
          </div>
        )}
        {result?.kind === 'error' && (
          <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{result.text}</div>
        )}
      </div>
    </Card>
  )
}

// --- Site banner ----------------------------------------------------------

function BannerCard({ secret, log }) {
  const [text, setText] = useState('')
  const [enabled, setEnabled] = useState(false)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(null) // { ok, text }

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const res = await fetch('/api/banner')
        if (!res.ok) return
        const banner = await res.json()
        if (cancelled) return
        setText(banner.text || '')
        setEnabled(!!banner.enabled)
      } catch {
        log('Failed to load banner')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [log])

  async function saveBanner() {
    setBusy(true)
    setResult(null)

    try {
      const res = await fetch('/api/banner', {
        method: 'PUT',
        headers: {
          Authorization: 'Bearer ' + secret,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ enabled, text }),
      })
      if (res.ok) {
        setResult({ ok: true, text: 'Saved' })
        log('Banner saved (' + (enabled ? 'shown' : 'hidden') + ')')
      } else {
        const data = await res.json().catch(() => ({}))
        setResult({ ok: false, text: data.error || 'Save failed' })
      }
    } catch {
      setResult({ ok: false, text: 'Connection error' })
    }

    setBusy(false)
  }

  return (
    <Card>
      <CardTitle>Site Banner</CardTitle>
      <p className="mt-1 text-xs text-stone-400">
        The colored bar at the top of the homepage. Supports markdown:{' '}
        <code className="font-mono">**bold**</code>, <code className="font-mono">*italic*</code>,{' '}
        <code className="font-mono">[text](url)</code>, <code className="font-mono">`code`</code>, and
        bare URLs.
      </p>

      <div className="mt-3 space-y-2">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Banner text (e.g. New: CrossPoint beta released. Update via https://crosspointreader.com/install)"
          rows={3}
          className={`${inputCls} resize-none`}
        />
        <label className="flex items-center gap-2 text-sm text-stone-700">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
            className="size-4 rounded border-stone-300 text-brand-500 focus:ring-brand-500/20"
          />
          Show banner on homepage
        </label>
        <Button as="button" variant="primary" className="w-full" onClick={saveBanner} disabled={busy}>
          Save banner
        </Button>
        {result && (
          <p className={`text-xs ${result.ok ? 'text-brand-600' : 'text-red-600'}`}>{result.text}</p>
        )}
      </div>
    </Card>
  )
}

// --- Accessories ------------------------------------------------------------
// Recommended products shown on the public /accessories page.

function accessoryImageUrl(a) {
  return a.imageUpdatedAt
    ? '/api/accessories/' + a.id + '/image?v=' + encodeURIComponent(a.imageUpdatedAt)
    : null
}

function ProductLinksEditor({ links, onChange }) {
  function update(index, field, value) {
    onChange(links.map((link, i) => i === index ? { ...link, [field]: value } : link))
  }

  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium text-stone-700">Product links</legend>
      {links.map((link, index) => (
        <div key={index} className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2">
          <label className="col-span-2 min-w-0 text-xs text-stone-600">
            Link label (optional)
            <input type="text" value={link.label} onChange={(e) => update(index, 'label', e.target.value)} placeholder="Amazon, AliExpress…" className={`${inputCls} mt-1`} />
          </label>
          <label className="min-w-0 text-xs text-stone-600">
            URL
            <input type="url" value={link.url} onChange={(e) => update(index, 'url', e.target.value)} placeholder="https://…" className={`${inputCls} mt-1`} />
          </label>
          <button type="button" aria-label={`Remove product link ${index + 1}`} onClick={() => onChange(links.filter((_, i) => i !== index))} className="rounded-lg px-2 py-2 text-xs text-stone-600 hover:bg-red-50 hover:text-red-600">Remove</button>
        </div>
      ))}
      <button type="button" onClick={() => onChange([...links, { label: '', url: '' }])} className="rounded-lg py-2 text-xs font-medium text-brand-600 hover:text-brand-700">Add link</button>
    </fieldset>
  )
}

function AccessoriesCard({ secret, log }) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [links, setLinks] = useState([{ label: '', url: '' }])
  const [comingSoon, setComingSoon] = useState(false)
  const [category, setCategory] = useState('accessory')
  const [accessoryType, setAccessoryType] = useState('ready-made')
  const [image, setImage] = useState(null)
  const [busy, setBusy] = useState(false)
  const [items, setItems] = useState([])
  // Per-item edit panels: { [id]: { title, links, category, image } }
  const [edits, setEdits] = useState({})
  const imageInputRef = useRef(null)

  const loadAccessories = useCallback(async () => {
    try {
      const res = await fetch('/api/accessories')
      const data = await res.json()
      setItems(data.accessories || [])
    } catch {
      // ignore, matches other cards
    }
  }, [])

  useEffect(() => {
    loadAccessories()
  }, [loadAccessories])

  const addDisabled = busy || !title.trim()

  async function addAccessory() {
    if (addDisabled) return
    setBusy(true)

    try {
      const formData = new FormData()
      formData.append('title', title.trim())
      formData.append('description', description.trim())
      formData.append('links', JSON.stringify(links))
      formData.append('comingSoon', String(comingSoon))
      formData.append('category', category)
      if (category === 'accessory') formData.append('accessoryType', accessoryType)
      if (image) formData.append('image', image)

      const res = await fetch('/api/accessories', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + secret },
        body: formData,
      })
      const r = await readJsonResponse(res)

      if (r.ok) {
        log('Accessory added: ' + r.data.accessory.title)
        setTitle('')
        setDescription('')
        setLinks([{ label: '', url: '' }])
        setComingSoon(false)
        setAccessoryType('ready-made')
        setImage(null)
        if (imageInputRef.current) imageInputRef.current.value = ''
        loadAccessories()
      } else {
        log('Accessory add failed: ' + describeFailure(r))
      }
    } catch (err) {
      log('Accessory add error: ' + err.message)
    }

    setBusy(false)
  }

  async function deleteAccessory(id, itemTitle) {
    if (!window.confirm('Delete accessory "' + itemTitle + '"?')) return

    try {
      const res = await fetch('/api/accessories/' + id, {
        method: 'DELETE',
        headers: { Authorization: 'Bearer ' + secret },
      })
      if (res.ok) {
        log('Deleted accessory: ' + itemTitle)
        loadAccessories()
      }
    } catch (err) {
      log('Delete failed: ' + err.message)
    }
  }

  async function moveItem(id, delta) {
    const index = items.findIndex((a) => a.id === id)
    const target = index + delta
    if (index < 0 || target < 0 || target >= items.length) return

    const next = [...items]
    ;[next[index], next[target]] = [next[target], next[index]]
    setItems(next)

    try {
      const res = await fetch('/api/accessories/order', {
        method: 'PUT',
        headers: {
          Authorization: 'Bearer ' + secret,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ ids: next.map((a) => a.id) }),
      })
      if (!res.ok) {
        const r = await readJsonResponse(res)
        log('Reorder failed: ' + describeFailure(r))
        loadAccessories()
      }
    } catch (err) {
      log('Reorder error: ' + err.message)
      loadAccessories()
    }
  }

  function toggleEdit(a) {
    setEdits((prev) => {
      const next = { ...prev }
      if (next[a.id]) {
        delete next[a.id]
      } else {
        next[a.id] = {
          title: a.title,
          description: a.description || '',
          links: getProductLinks(a),
          comingSoon: !!a.comingSoon,
          category: a.category || 'accessory',
          accessoryType: getAccessoryType(a),
          image: null,
        }
      }
      return next
    })
  }

  function setEditField(id, field, value) {
    setEdits((prev) => ({ ...prev, [id]: { ...prev[id], [field]: value } }))
  }

  async function saveEdit(id) {
    const edit = edits[id]
    if (!edit || !edit.title.trim()) return

    try {
      const formData = new FormData()
      formData.append('title', edit.title.trim())
      formData.append('description', edit.description.trim())
      formData.append('links', JSON.stringify(edit.links))
      formData.append('comingSoon', String(edit.comingSoon))
      formData.append('category', edit.category)
      if (edit.category === 'accessory') formData.append('accessoryType', edit.accessoryType)
      if (edit.image) formData.append('image', edit.image)

      const res = await fetch('/api/accessories/' + id, {
        method: 'PATCH',
        headers: { Authorization: 'Bearer ' + secret },
        body: formData,
      })
      const r = await readJsonResponse(res)

      if (r.ok) {
        log('Updated accessory: ' + r.data.accessory.title)
        setEdits((prev) => {
          const next = { ...prev }
          delete next[id]
          return next
        })
        loadAccessories()
      } else {
        log('Accessory update failed: ' + describeFailure(r))
      }
    } catch (err) {
      log('Accessory update error: ' + err.message)
    }
  }

  return (
    <Card>
      <CardTitle>Shop</CardTitle>
      <p className="mt-1 text-xs text-stone-400">
        Products listed on the{' '}
        <Link to="/devices" className="font-medium text-brand-500 underline underline-offset-2">
          /devices
        </Link>{' '}
        and{' '}
        <Link to="/accessories" className="font-medium text-brand-500 underline underline-offset-2">
          /accessories
        </Link>{' '}
        pages. Leave all links empty to show an item as &ldquo;coming soon&rdquo;.
      </p>

      <div className="mt-3 space-y-2">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Product title (e.g. USB-C magnetic cable)"
          className={inputCls}
        />
        <input
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Description (optional, shown under the title)"
          className={inputCls}
        />
        <select
          aria-label="Shop category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className={inputCls}
        >
          <option value="accessory">Accessory</option>
          <option value="device">Device</option>
        </select>
        {category === 'accessory' && (
          <label className="block text-sm text-stone-700">
            Accessory type
            <select value={accessoryType} onChange={(e) => setAccessoryType(e.target.value)} className={`${inputCls} mt-1`}>
              <option value="ready-made">Ready-made product</option>
              <option value="3d-print">3D print files</option>
            </select>
          </label>
        )}
        <ProductLinksEditor links={links} onChange={setLinks} />
        <label className="flex items-center gap-2 text-sm text-stone-700">
          <input
            type="checkbox"
            checked={comingSoon}
            onChange={(e) => setComingSoon(e.target.checked)}
            className="size-4 rounded border-stone-300 text-brand-500 focus:ring-brand-500/20"
          />
          Coming soon (links show as &ldquo;Learn More&rdquo;)
        </label>
        <div className="flex gap-2">
          <FileDropzone
            inputRef={imageInputRef}
            accept="image/*"
            file={image}
            placeholder="Choose or drop an image…"
            className="flex-1"
            onChange={(e) => setImage(e.target.files[0] || null)}
          />
          <Button
            as="button"
            variant="primary"
            className="shrink-0"
            onClick={addAccessory}
            disabled={addDisabled}
          >
            {busy ? 'Adding...' : 'Add'}
          </Button>
        </div>
      </div>

      {items.length > 0 && (
        <div className="mt-4 divide-y divide-stone-100">
          {items.map((a, i) => {
            const edit = edits[a.id]
            const imgUrl = accessoryImageUrl(a)
            return (
              <div key={a.id} className="py-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    {imgUrl ? (
                      <img
                        src={imgUrl}
                        alt=""
                        className="size-10 shrink-0 bg-stone-100 object-cover ring-1 ring-stone-950/5"
                      />
                    ) : (
                      <div className="flex size-10 shrink-0 items-center justify-center rounded-md bg-stone-100 text-xs text-stone-400">
                        —
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <div className="truncate text-sm font-medium text-stone-700">{a.title}</div>
                        <span
                          className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-medium ${
                            a.category === 'device'
                              ? 'bg-brand-50 text-brand-700'
                              : 'bg-stone-100 text-stone-500'
                          }`}
                        >
                          {a.category === 'device' ? 'device' : getAccessoryType(a) === '3d-print' ? '3D print' : 'ready-made'}
                        </span>
                      </div>
                      <div className="truncate text-xs text-stone-400">
                        {a.comingSoon && <span className="text-amber-600">coming soon &middot; </span>}
                        {getProductLinks(a).length ? getProductLinks(a).map((link, index) => (
                          <a key={index} href={link.url} target="_blank" rel="noopener noreferrer" className="mr-3 hover:text-stone-600">
                            {link.label || link.url}
                          </a>
                        )) : 'No links — shown as coming soon'}
                      </div>
                    </div>
                  </div>
                  <div className="ml-2 flex shrink-0 gap-0.5">
                    <button
                      type="button"
                      onClick={() => moveItem(a.id, -1)}
                      disabled={i === 0}
                      className="rounded-md p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-600 disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-stone-400"
                      title="Move up"
                    >
                      <ArrowUpIcon />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveItem(a.id, 1)}
                      disabled={i === items.length - 1}
                      className="rounded-md p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-600 disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-stone-400"
                      title="Move down"
                    >
                      <ArrowDownIcon />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleEdit(a)}
                      className="rounded-md p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-600"
                      title="Edit"
                    >
                      <PencilIcon />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteAccessory(a.id, a.title)}
                      className="rounded-md p-1 text-stone-400 hover:bg-red-50 hover:text-red-600"
                      title="Delete"
                    >
                      <XIcon />
                    </button>
                  </div>
                </div>
                {edit && (
                  <div className="mt-2 space-y-2">
                    <input
                      type="text"
                      value={edit.title}
                      onChange={(e) => setEditField(a.id, 'title', e.target.value)}
                      className={inputCls}
                    />
                    <input
                      type="text"
                      value={edit.description}
                      onChange={(e) => setEditField(a.id, 'description', e.target.value)}
                      placeholder="Description (optional, shown under the title)"
                      className={inputCls}
                    />
                    <select
                      aria-label={`Category for ${a.title}`}
                      value={edit.category}
                      onChange={(e) => setEditField(a.id, 'category', e.target.value)}
                      className={inputCls}
                    >
                      <option value="accessory">Accessory</option>
                      <option value="device">Device</option>
                    </select>
                    {edit.category === 'accessory' && (
                      <label className="block text-sm text-stone-700">
                        Accessory type
                        <select value={edit.accessoryType} onChange={(e) => setEditField(a.id, 'accessoryType', e.target.value)} className={`${inputCls} mt-1`}>
                          <option value="ready-made">Ready-made product</option>
                          <option value="3d-print">3D print files</option>
                        </select>
                      </label>
                    )}
                    <ProductLinksEditor links={edit.links} onChange={(value) => setEditField(a.id, 'links', value)} />
                    <label className="flex items-center gap-2 text-sm text-stone-700">
                      <input
                        type="checkbox"
                        checked={edit.comingSoon}
                        onChange={(e) => setEditField(a.id, 'comingSoon', e.target.checked)}
                        className="size-4 rounded border-stone-300 text-brand-500 focus:ring-brand-500/20"
                      />
                      Coming soon (links show as &ldquo;Learn More&rdquo;)
                    </label>
                    <FileDropzone
                      accept="image/*"
                      file={edit.image}
                      placeholder="Replace or drop an image (optional)…"
                      size="sm"
                      onChange={(e) => setEditField(a.id, 'image', e.target.files[0] || null)}
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => saveEdit(a.id)}
                        className="rounded-lg bg-brand-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-600"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleEdit(a)}
                        className="rounded-lg px-3 py-1.5 text-xs font-medium text-stone-500 hover:text-stone-700"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
      {items.length === 0 && <p className="mt-3 text-xs text-stone-400">No shop items yet</p>}
    </Card>
  )
}

// --- Beta testing ----------------------------------------------------------

function BetaCard({ secret, log }) {
  const [title, setTitle] = useState('')
  const [version, setVersion] = useState('')
  const [notes, setNotes] = useState('')
  const [mode, setMode] = useState('upload') // 'upload' | 'release' | 'pr'
  const [file, setFile] = useState(null)
  const [prUrl, setPrUrl] = useState('')
  const [releaseTag, setReleaseTag] = useState('')
  const [releaseRepo, setReleaseRepo] = useState('')
  const [hiddenDevices, setHiddenDevices] = useState([])
  const [notify, setNotify] = useState(true)
  const [busy, setBusy] = useState(false)
  const [savingId, setSavingId] = useState(null)
  const [builds, setBuilds] = useState([])
  // Per-build edit panels include metadata plus an optional binary replacement.
  const [edits, setEdits] = useState({})
  const fileInputRef = useRef(null)

  const loadBetaList = useCallback(async () => {
    try {
      const res = await fetch('/api/beta')
      const data = await res.json()
      setBuilds(data.builds || [])
    } catch {
      // ignore, matches original behavior
    }
  }, [])

  useEffect(() => {
    loadBetaList()
  }, [loadBetaList])

  const hasReleaseIdentity = !!title.trim() && !!version.trim()
  const uploadDisabled = busy || !file || !hasReleaseIdentity
  const releaseDisabled = busy || !releaseTag.trim() || !hasReleaseIdentity
  const prDisabled = busy || !prUrl.trim() || !hasReleaseIdentity

  async function uploadBeta() {
    const trimmedTitle = title.trim()
    const trimmedVersion = version.trim()
    if (!trimmedTitle || !trimmedVersion) return

    const isRelease = mode === 'release'
    const tag = releaseTag.trim()
    const repo = releaseRepo.trim()

    const isPr = mode === 'pr'
    if (isPr) {
      if (!prUrl.trim()) return
    } else if (isRelease) {
      if (!tag) return
    } else if (!file) {
      return
    }

    setBusy(true)

    try {
      const formData = new FormData()
      formData.append('title', trimmedTitle)
      formData.append('version', trimmedVersion)
      formData.append('notes', notes.trim())
      formData.append('hiddenDevices', JSON.stringify(hiddenDevices))
      formData.append('notify', String(notify))
      if (isPr) {
        formData.append('prUrl', prUrl.trim())
      } else if (isRelease) {
        formData.append('releaseTag', tag)
        if (repo) formData.append('releaseRepo', repo)
      } else {
        formData.append('firmware', file)
      }

      const res = await fetch('/api/beta', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + secret },
        body: formData,
      })
      const data = await res.json()

      if (res.ok && isPr) {
        log(
          'PR import: ' +
            [
              data.build ? 'beta (X3/X4)' : null,
              ...(data.deviceBuilds || []).map((d) => d.device),
            ]
              .filter(Boolean)
              .join(', ') +
            (data.skipped?.length ? ' — skipped ' + data.skipped.join(', ') : '') +
            '. Reload to see device builds.'
        )
        setTitle('')
        setVersion('')
        setNotes('')
        setPrUrl('')
        setHiddenDevices([])
        loadBetaList()
      } else if (res.ok) {
        log(
          'Beta build created: ' +
            data.build.title +
            ' ' +
            data.build.version +
            (data.build.source && data.build.source.type === 'github-release'
              ? ' (release ' + data.build.source.tag + ')'
              : '')
        )
        setTitle('')
        setVersion('')
        setNotes('')
        setFile(null)
        if (fileInputRef.current) fileInputRef.current.value = ''
        setReleaseTag('')
        setHiddenDevices([])
        loadBetaList()
      } else {
        log('Beta create failed: ' + data.error)
      }
    } catch (err) {
      log('Beta create error: ' + err.message)
    }

    setBusy(false)
  }

  async function deleteBeta(id, buildLabel) {
    if (!window.confirm('Delete beta build "' + buildLabel + '"?')) return

    try {
      const res = await fetch('/api/beta/' + id, {
        method: 'DELETE',
        headers: { Authorization: 'Bearer ' + secret },
      })
      if (res.ok) {
        log('Deleted beta build: ' + buildLabel)
        loadBetaList()
      }
    } catch (err) {
      log('Delete failed: ' + err.message)
    }
  }

  function toggleEdit(b) {
    setEdits((prev) => {
      const next = { ...prev }
      if (next[b.id]) {
        delete next[b.id]
      } else {
        // Don't pre-fill the tag; leaving it blank means "keep current binary".
        // Pre-filling would force a re-fetch on every save.
        next[b.id] = {
          title: b.title || b.name,
          version: b.version || '',
          notes: b.notes || '',
          replacementMode: 'upload',
          firmware: null,
          tag: '',
          repo: '',
          hiddenDevices: b.hiddenDevices || [],
          notify: true,
        }
      }
      return next
    })
  }

  function setEditField(id, field, value) {
    setEdits((prev) => ({ ...prev, [id]: { ...prev[id], [field]: value } }))
  }

  async function saveBetaEdit(id) {
    const edit = edits[id]
    if (!edit) return
    const editTitle = edit.title.trim()
    const editVersion = edit.version.trim()
    const editNotes = edit.notes.trim()
    const tag = edit.tag.trim()
    const repo = edit.repo.trim()
    if (!editTitle || !editVersion) return

    const formData = new FormData()
    formData.append('title', editTitle)
    formData.append('version', editVersion)
    formData.append('notes', editNotes)
    formData.append('hiddenDevices', JSON.stringify(edit.hiddenDevices || []))
    formData.append('notify', String(edit.notify !== false))
    if (edit.replacementMode === 'pr') {
      formData.append('repullPr', 'true')
    } else if (edit.replacementMode === 'upload' && edit.firmware) {
      formData.append('firmware', edit.firmware)
    } else if (edit.replacementMode === 'release' && tag) {
      formData.append('releaseTag', tag)
      if (repo) formData.append('releaseRepo', repo)
    }

    setSavingId(id)
    try {
      const res = await fetch('/api/beta/' + id, {
        method: 'PATCH',
        headers: { Authorization: 'Bearer ' + secret },
        body: formData,
      })

      if (res.ok) {
        const replaced =
          edit.replacementMode === 'pr' ||
          (edit.replacementMode === 'upload' && edit.firmware) ||
          (edit.replacementMode === 'release' && tag)
        log(
          'Updated beta build: ' +
            editTitle +
            ' ' +
            editVersion +
            (replaced ? ' (firmware replaced)' : '')
        )
        setEdits((prev) => {
          const next = { ...prev }
          delete next[id]
          return next
        })
        loadBetaList()
      } else {
        const data = await res.json()
        log('Update failed: ' + data.error)
      }
    } catch (err) {
      log('Update error: ' + err.message)
    } finally {
      setSavingId(null)
    }
  }

  const modeBtnBase = 'flex-1 rounded-md px-3 py-1.5'
  const modeActive = 'bg-stone-50 shadow-sm text-stone-900'
  const modeInactive = 'text-stone-600'

  return (
    <Card>
      <CardTitle>Beta Testing</CardTitle>
      <p className="mt-1 text-xs text-stone-400">
        Give each beta a stable title and a separate version. You can replace its firmware later
        without recreating the release or its subscriber entry.
      </p>

      <div className="mt-3 space-y-2">
        <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_10rem]">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            aria-label="Beta title"
            placeholder="Title (e.g. Bluetooth Page Turner)"
            className={inputCls}
          />
          <input
            type="text"
            value={version}
            onChange={(e) => setVersion(e.target.value)}
            aria-label="Beta version"
            placeholder="Version (e.g. v10)"
            className={inputCls}
          />
        </div>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Test notes. Supports markdown: **bold**, *italic*, [text](url), `code`"
          rows={3}
          className={`${inputCls} resize-none`}
        />

        <div className="flex gap-1 rounded-lg bg-stone-100 p-1 font-mono text-xs font-medium">
          <button
            type="button"
            onClick={() => setMode('upload')}
            className={`${modeBtnBase} ${mode === 'upload' ? modeActive : modeInactive}`}
          >
            Upload .bin
          </button>
          <button
            type="button"
            onClick={() => setMode('release')}
            className={`${modeBtnBase} ${mode === 'release' ? modeActive : modeInactive}`}
          >
            GitHub Release
          </button>
          <button
            type="button"
            onClick={() => setMode('pr')}
            className={`${modeBtnBase} ${mode === 'pr' ? modeActive : modeInactive}`}
          >
            GitHub PR
          </button>
        </div>

        {mode === 'pr' ? (
          <div className="space-y-2">
            <div className="flex gap-2">
              <input
                type="text"
                value={prUrl}
                onChange={(e) => setPrUrl(e.target.value)}
                placeholder="https://github.com/crosspoint-reader/crosspoint-reader/pull/1234"
                className={`${inputCls} flex-1`}
              />
              <Button
                as="button"
                variant="primary"
                className="shrink-0"
                onClick={uploadBeta}
                disabled={prDisabled}
              >
                {busy ? 'Pulling...' : 'Pull from PR'}
              </Button>
            </div>
            <p className="text-xs text-stone-400">
              Reads the CI firmware-artifacts comment: X3/X4{' '}
              <code className="rounded bg-stone-100 px-1 py-0.5 font-mono">firmware.bin</code> becomes
              this beta, every other device gets a device build named after the title and version.
            </p>
          </div>
        ) : mode === 'upload' ? (
          <div className="flex gap-2">
            <FileDropzone
              inputRef={fileInputRef}
              accept=".bin"
              file={file}
              placeholder="Choose or drop a .bin file…"
              className="flex-1"
              onChange={(e) => setFile(e.target.files[0] || null)}
            />
            <Button
              as="button"
              variant="primary"
              className="shrink-0"
              onClick={uploadBeta}
              disabled={uploadDisabled}
            >
              {busy && mode === 'upload' ? 'Uploading...' : 'Upload'}
            </Button>
          </div>
        ) : (
          <div className="space-y-2">
            <input
              type="text"
              value={releaseTag}
              onChange={(e) => setReleaseTag(e.target.value)}
              placeholder="Release tag (e.g. sd-fonts-v1.0)"
              className={inputCls}
            />
            <div className="flex gap-2">
              <input
                type="text"
                value={releaseRepo}
                onChange={(e) => setReleaseRepo(e.target.value)}
                placeholder="crosspoint-reader/crosspoint-reader"
                className={`${inputCls} flex-1 text-xs text-stone-700`}
              />
              <Button
                as="button"
                variant="primary"
                className="shrink-0"
                onClick={uploadBeta}
                disabled={releaseDisabled}
              >
                {busy && mode === 'release' ? 'Pulling...' : 'Pull from release'}
              </Button>
            </div>
            <p className="text-xs text-stone-400">
              Pulls <code className="rounded bg-stone-100 px-1 py-0.5 font-mono">firmware.bin</code>{' '}
              from that tag. Repo defaults to{' '}
              <code className="rounded bg-stone-100 px-1 py-0.5 font-mono">
                crosspoint-reader/crosspoint-reader
              </code>
              .
            </p>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-1">
          <DeviceVisibilityToggles hiddenDevices={hiddenDevices} onChange={setHiddenDevices} />
          <NotifyToggle checked={notify} onChange={setNotify} />
        </div>
      </div>

      {builds.length > 0 && (
        <div className="mt-4 divide-y divide-stone-100">
          {builds.map((b) => {
            const size = formatMB(b.firmwareSize)
            const date = new Date(b.binaryUpdatedAt || b.updatedAt || b.createdAt).toLocaleDateString()
            const src = b.source && b.source.type === 'github-release' ? b.source : null
            const currentTag = src ? src.tag : ''
            const currentRepo = src ? src.owner + '/' + src.repo : ''
            const edit = edits[b.id]
            const visLabel = visibilityLabel(b.hiddenDevices)
            const buildTitle = b.title || b.name
            const buildLabel = [buildTitle, b.version].filter(Boolean).join(' ')
            return (
              <div key={b.id} className="py-2.5">
                <div className="flex items-center justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <div className="text-sm font-medium text-stone-700">{buildTitle}</div>
                      {b.version && (
                        <span className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-[11px] text-stone-500">
                          {b.version}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-stone-400">
                      {size} MB &middot; {date}
                      {src && (
                        <>
                          {' '}
                          &middot; <span className="text-brand-600">release {src.tag}</span>
                        </>
                      )}
                      {b.source?.type === 'github-pr' && (
                        <>
                          {' '}
                          &middot; <span className="text-brand-600">PR #{b.source.pr}</span>
                        </>
                      )}
                      {b.notes && (
                        <>
                          {' '}
                          &middot;{' '}
                          <span className="text-stone-500" title={b.notes}>
                            has notes
                          </span>
                        </>
                      )}
                      {visLabel && (
                        <>
                          {' '}
                          &middot; <span className="text-amber-600">{visLabel}</span>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="ml-2 flex shrink-0 gap-0.5">
                    <button
                      type="button"
                      onClick={() => toggleEdit(b)}
                      className="rounded-md p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-600"
                      title="Edit"
                    >
                      <PencilIcon />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteBeta(b.id, buildLabel)}
                      className="rounded-md p-1 text-stone-400 hover:bg-red-50 hover:text-red-600"
                      title="Delete"
                    >
                      <XIcon />
                    </button>
                  </div>
                </div>
                {edit && (
                  <div className="mt-3 space-y-2 rounded-lg border border-stone-200 bg-stone-50/60 p-3">
                    <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_10rem]">
                      <input
                        type="text"
                        value={edit.title}
                        onChange={(e) => setEditField(b.id, 'title', e.target.value)}
                        aria-label="Beta title"
                        placeholder="Title"
                        className={inputCls}
                      />
                      <input
                        type="text"
                        value={edit.version}
                        onChange={(e) => setEditField(b.id, 'version', e.target.value)}
                        aria-label="Beta version"
                        placeholder="Version"
                        className={inputCls}
                      />
                    </div>
                    <textarea
                      value={edit.notes}
                      onChange={(e) => setEditField(b.id, 'notes', e.target.value)}
                      rows={2}
                      className={`${inputCls} resize-none`}
                    />
                    <div className="space-y-2 rounded-md border border-stone-200 bg-stone-50 p-2.5">
                      <div className="flex items-center justify-between gap-3">
                        <div className="text-xs font-medium text-stone-600">Replace firmware (optional)</div>
                        <span className="font-mono text-[10px] uppercase tracking-wide text-stone-400">
                          Keep blank to retain current
                        </span>
                      </div>
                      <div className="flex gap-1 rounded-lg bg-stone-100 p-1 font-mono text-xs font-medium">
                        <button
                          type="button"
                          onClick={() => setEditField(b.id, 'replacementMode', 'upload')}
                          className={`${modeBtnBase} ${edit.replacementMode === 'upload' ? modeActive : modeInactive}`}
                        >
                          Upload .bin
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditField(b.id, 'replacementMode', 'release')}
                          className={`${modeBtnBase} ${edit.replacementMode === 'release' ? modeActive : modeInactive}`}
                        >
                          GitHub Release
                        </button>
                        {b.source?.type === 'github-pr' && (
                          <button
                            type="button"
                            onClick={() => setEditField(b.id, 'replacementMode', 'pr')}
                            className={`${modeBtnBase} ${edit.replacementMode === 'pr' ? modeActive : modeInactive}`}
                          >
                            Re-pull PR
                          </button>
                        )}
                      </div>
                      {edit.replacementMode === 'pr' ? (
                        <p className="text-xs text-stone-400">
                          On save, downloads the latest CI artifacts from PR #{b.source.pr} and replaces this
                          beta's binary plus its linked device builds in place.
                        </p>
                      ) : edit.replacementMode === 'upload' ? (
                        <FileDropzone
                          accept=".bin"
                          file={edit.firmware}
                          placeholder="Choose or drop a replacement .bin…"
                          size="sm"
                          onChange={(e) => setEditField(b.id, 'firmware', e.target.files[0] || null)}
                        />
                      ) : (
                        <div className="space-y-1.5">
                          <input
                            type="text"
                            value={edit.tag}
                            onChange={(e) => setEditField(b.id, 'tag', e.target.value)}
                            placeholder={currentTag ? 'New tag (current: ' + currentTag + ')' : 'Release tag'}
                            className={inputClsXs}
                          />
                          <input
                            type="text"
                            value={edit.repo}
                            onChange={(e) => setEditField(b.id, 'repo', e.target.value)}
                            placeholder={currentRepo || 'crosspoint-reader/crosspoint-reader'}
                            className={`${inputClsXs} text-stone-700`}
                          />
                          <p className="text-xs text-stone-400">
                            Entering a tag fetches firmware.bin and replaces the stored binary.
                          </p>
                        </div>
                      )}
                    </div>
                    <DeviceVisibilityToggles
                      hiddenDevices={edit.hiddenDevices}
                      onChange={(next) => setEditField(b.id, 'hiddenDevices', next)}
                    />
                    <NotifyToggle
                      checked={edit.notify !== false}
                      onChange={(next) => setEditField(b.id, 'notify', next)}
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => saveBetaEdit(b.id)}
                        disabled={!edit.title.trim() || !edit.version.trim() || savingId === b.id}
                        className="rounded-lg bg-brand-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {savingId === b.id ? 'Saving...' : 'Save'}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleEdit(b)}
                        className="rounded-lg px-3 py-1.5 text-xs font-medium text-stone-500 hover:text-stone-700"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
      {builds.length === 0 && <p className="mt-3 text-xs text-stone-400">No beta builds</p>}
    </Card>
  )
}

// --- Release candidate channel ------------------------------------------------
// Mirrors the latest GitHub prerelease on crosspoint-reader; the worker maps
// its per-device assets by filename (crosspoint-<version>-<device>.bin). The
// toggle gates both the RC buttons in the homepage flasher
// and the /api/rc/firmware downloads, so turning it off takes effect even in
// already-open tabs.

const RC_DEVICE_LABELS = {
  x4: 'X4',
  x3: 'X3',
  x4pro: 'X4 Pro',
  x4c: 'X4C',
  sticky: 'Sticky',
  papermono: 'PaperMono',
  metalio: 'Metalio E-INK4',
  eego_a4: 'EEGO A4',
  picco: 'BOOX Picco',
  ws397: 'Waveshare 3.97',
  onepage: 'OnePage',
}

function RcChannelCard({ secret, log }) {
  const [enabled, setEnabled] = useState(false)
  const [hiddenDevices, setHiddenDevices] = useState([])
  const [release, setRelease] = useState(null)
  const [loaded, setLoaded] = useState(false)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(null) // { ok, text }

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const res = await fetch('/api/rc/info')
        if (!res.ok) return
        const data = await res.json()
        if (!cancelled) {
          setEnabled(!!data.enabled)
          setHiddenDevices(data.hiddenDevices || [])
          setRelease(data.release || null)
          setLoaded(true)
        }
      } catch {
        log('Failed to load RC channel info')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [log])

  // Partial update: the worker merges the patch over stored settings.
  async function saveSettings(patch, okText) {
    setBusy(true)
    setResult(null)
    try {
      const res = await fetch('/api/rc/settings', {
        method: 'PUT',
        headers: {
          Authorization: 'Bearer ' + secret,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(patch),
      })
      if (res.ok) {
        const data = await res.json().catch(() => ({}))
        setEnabled(!!data.enabled)
        setHiddenDevices(data.hiddenDevices || [])
        setResult({ ok: true, text: okText })
        log(okText)
      } else {
        const data = await res.json().catch(() => ({}))
        setResult({ ok: false, text: data.error || 'Save failed' })
      }
    } catch {
      setResult({ ok: false, text: 'Connection error' })
    }
    setBusy(false)
  }

  function saveEnabled(next) {
    saveSettings({ enabled: next }, next ? 'RC channel enabled' : 'RC channel disabled')
  }

  function toggleDevice(id) {
    const hidden = hiddenDevices.includes(id)
    const next = hidden ? hiddenDevices.filter((d) => d !== id) : [...hiddenDevices, id]
    const label = RC_DEVICE_LABELS[id] || id
    saveSettings(
      { hiddenDevices: next },
      hidden ? `RC shown on ${label}` : `RC hidden on ${label}`
    )
  }

  return (
    <Card>
      <CardTitle>Release Candidate</CardTitle>
      <p className="mt-1 text-xs text-stone-400">
        The latest GitHub prerelease, offered per device in the homepage flasher based on its asset
        filenames. Enabling shows an RC option on every device the release ships a build for.
      </p>

      {release ? (
        <div className="mt-3 rounded-lg bg-stone-50 px-3 py-2.5">
          <div className="text-sm font-medium text-stone-700">
            {release.name}{' '}
            <span className="font-mono text-xs text-stone-400">({release.version})</span>
          </div>
          <div className="mt-0.5 text-xs text-stone-400">
            Published {new Date(release.publishedAt).toLocaleDateString()} &middot;{' '}
            <a
              href={release.notesUrl}
              target="_blank"
              rel="noopener"
              className="font-medium text-brand-500 underline underline-offset-2"
            >
              release notes
            </a>
          </div>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {release.assets.flatMap((a) => a.devices).map((d) => {
              const hidden = hiddenDevices.includes(d)
              return (
                <button
                  key={d}
                  type="button"
                  disabled={busy || !loaded}
                  onClick={() => toggleDevice(d)}
                  title={hidden ? 'Hidden — click to show' : 'Shown — click to hide'}
                  className={`rounded px-1.5 py-0.5 font-mono text-[11px] transition-colors ${
                    hidden
                      ? 'bg-stone-100 text-stone-400 line-through'
                      : 'bg-stone-200 text-stone-600 hover:bg-stone-300'
                  }`}
                >
                  {RC_DEVICE_LABELS[d] || d}
                </button>
              )
            })}
          </div>
          <p className="mt-1 text-[11px] text-stone-400">
            Click a device to hide or show the RC on it (applies to the flasher and the Unlocker
            catalog).
          </p>
        </div>
      ) : (
        <p className="mt-3 text-xs text-stone-400">
          {loaded ? 'No prerelease found on GitHub' : 'Loading...'}
        </p>
      )}

      <label className="mt-3 flex items-center gap-1.5 text-sm text-stone-700">
        <input
          type="checkbox"
          checked={enabled}
          disabled={busy || !loaded}
          onChange={(e) => saveEnabled(e.target.checked)}
          className="size-4 rounded border-stone-300 text-brand-500 focus:ring-brand-500/20"
        />
        Offer the release candidate in the flasher
      </label>
      {result && (
        <p className={`mt-2 text-xs ${result.ok ? 'text-brand-600' : 'text-red-600'}`}>{result.text}</p>
      )}
    </Card>
  )
}

// --- Official release visibility -----------------------------------------------
// Per-device show/hide for the fixed release buttons the flasher renders.
// Stable and nightly cover every device; stock covers X3 / X4. Betas are
// controlled individually in the Beta Testing card above.

// Betas a device's flasher can offer, newest first, as { id, label } where id
// is the flasher firmware id. x3/x4 use the shared beta list; every other
// device has its own uploaded builds.
async function fetchDeviceBetas(device) {
  if (device === 'x3' || device === 'x4') {
    const data = await (await fetch('/api/beta')).json()
    return (data.builds || [])
      .filter((b) => !(b.hiddenDevices || []).includes(device))
      .map((b) => ({ id: `beta-${b.id}`, label: [b.title || b.name, b.version].filter(Boolean).join(' ') }))
  }
  const data = await (await fetch(`/api/device-build/${device}/info`)).json()
  const builds = Array.isArray(data.builds) ? data.builds : data.build ? [data.build] : []
  return builds.slice().reverse().map((b) => ({ id: `device-${b.id}`, label: b.name }))
}

// Picks which beta is recommended on one device while its stable is hidden.
// Leaving it on the default recommends the release candidate when one covers
// the device, else the newest beta, else the nightly.
function RecommendedBetaSelect({ device, label, value, onChange }) {
  const [options, setOptions] = useState(null)

  useEffect(() => {
    let cancelled = false
    fetchDeviceBetas(device)
      .then((o) => !cancelled && setOptions(o))
      .catch(() => !cancelled && setOptions([]))
    return () => {
      cancelled = true
    }
  }, [device])

  return (
    <label className="flex flex-wrap items-center justify-between gap-2 py-1.5 text-sm text-stone-700">
      <span>{label}</span>
      {options && options.length === 0 ? (
        <span className="text-xs text-amber-700">No betas uploaded, so the RC shows if one covers this device, else the stable-unavailable note</span>
      ) : (
        <select
          value={value || ''}
          onChange={(e) => onChange(e.target.value)}
          disabled={!options}
          className="max-w-full rounded-md border border-stone-300 bg-white px-2 py-1 text-sm"
        >
          <option value="">{options ? 'Release candidate, else newest beta' : 'Loading…'}</option>
          {(options || []).map((o) => (
            <option key={o.id} value={o.id}>{o.label}</option>
          ))}
          {options && value && !options.some((o) => o.id === value) && (
            <option value={value}>Missing build (falls back to newest)</option>
          )}
        </select>
      )}
    </label>
  )
}

function ReleaseVisibilityCard({ secret, log }) {
  const [hidden, setHidden] = useState({})
  const [recommended, setRecommended] = useState({})
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(null) // { ok, text }

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const res = await fetch('/api/release-visibility')
        if (!res.ok) return
        const data = await res.json()
        if (!cancelled) {
          setHidden(data.hidden || {})
          setRecommended(data.recommended || {})
        }
      } catch {
        log('Failed to load release visibility')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [log])

  function setReleaseHidden(key, next) {
    setHidden((prev) => {
      const copy = { ...prev }
      if (next.length) copy[key] = next
      else delete copy[key]
      return copy
    })
  }

  async function save() {
    setBusy(true)
    setResult(null)
    try {
      const res = await fetch('/api/release-visibility', {
        method: 'PUT',
        headers: {
          Authorization: 'Bearer ' + secret,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ hidden, recommended }),
      })
      if (res.ok) {
        setResult({ ok: true, text: 'Saved' })
        log('Release visibility saved')
      } else {
        const data = await res.json().catch(() => ({}))
        setResult({ ok: false, text: data.error || 'Save failed' })
      }
    } catch {
      setResult({ ok: false, text: 'Connection error' })
    }
    setBusy(false)
  }

  return (
    <Card>
      <CardTitle>Release Visibility</CardTitle>
      <p className="mt-1 text-xs text-stone-400">
        Show or hide each official firmware option on the{' '}
        <Link to="/" className="font-medium text-brand-500 underline underline-offset-2">
          homepage flasher
        </Link>{' '}
        per device. Unchecking a box hides that option on that device. Hiding the stable release
        makes the release candidate (if one covers the device), else a beta, else the nightly, the recommended install
        on that device; picking a beta below puts it ahead of the RC. Individual betas
        are controlled in the Beta Testing card above.
      </p>

      <div className="mt-3 divide-y divide-stone-100">
        {OFFICIAL_RELEASES.map((r) => (
          <div key={r.key} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium text-stone-700">{r.label}</div>
              <div className="text-xs text-stone-400">{r.sub}</div>
            </div>
            <DeviceVisibilityToggles
              devices={r.devices}
              hiddenDevices={hidden[r.key]}
              onChange={(next) => setReleaseHidden(r.key, next)}
            />
          </div>
        ))}
      </div>

      {(hidden.crosspoint || []).length > 0 && (
        <div className="mt-3 border-t border-stone-100 pt-3">
          <div className="text-sm font-medium text-stone-700">Recommended beta</div>
          <div className="text-xs text-stone-400">Shown in place of stable on devices where stable is hidden. Leave on the default to recommend the RC when there is one.</div>
          <div className="mt-1 divide-y divide-stone-100">
            {ALL_FLASHER_DEVICES.filter((d) => hidden.crosspoint.includes(d.id)).map((d) => (
              <RecommendedBetaSelect
                key={d.id}
                device={d.id}
                label={d.label}
                value={recommended[d.id]}
                onChange={(id) =>
                  setRecommended((prev) => {
                    const copy = { ...prev }
                    if (id) copy[d.id] = id
                    else delete copy[d.id]
                    return copy
                  })
                }
              />
            ))}
          </div>
        </div>
      )}

      <Button as="button" variant="primary" className="mt-3 w-full" onClick={save} disabled={busy}>
        {busy ? 'Saving...' : 'Save visibility'}
      </Button>
      {result && (
        <p className={`mt-2 text-xs ${result.ok ? 'text-brand-600' : 'text-red-600'}`}>{result.text}</p>
      )}
    </Card>
  )
}

// --- Device beta builds (Sticky, M5Paper, LilyGo) ----------------------------
// One admin-uploaded build per device; uploading replaces the previous build.

// fullImageOption: offer the "Full Flash Image" checkbox (merged bootloader +
// partition table + app, flashed at 0x0) — only the full-install devices.
function DeviceBuildCard({ secret, log, label, description, infoUrl, uploadUrl, baseUrl, namePlaceholder, fullImageOption }) {
  const [name, setName] = useState('')
  const [notes, setNotes] = useState('')
  const [file, setFile] = useState(null)
  const [fullImage, setFullImage] = useState(false)
  const [notify, setNotify] = useState(true)
  const [busy, setBusy] = useState(false)
  const [builds, setBuilds] = useState([])
  const [edit, setEdit] = useState(null) // { id, name, notes } when panel open
  const fileInputRef = useRef(null)

  const loadBuildInfo = useCallback(async () => {
    try {
      const res = await fetch(infoUrl)
      const data = await res.json()
      setBuilds(Array.isArray(data.builds) ? data.builds : data.build ? [data.build] : [])
    } catch {
      // ignore, matches original behavior
    }
  }, [infoUrl])

  useEffect(() => {
    loadBuildInfo()
  }, [loadBuildInfo])

  async function uploadBuild() {
    const trimmedName = name.trim()
    if (!trimmedName || !file) return

    setBusy(true)

    try {
      const formData = new FormData()
      formData.append('name', trimmedName)
      formData.append('notes', notes.trim())
      formData.append('notify', String(notify))
      formData.append('fullImage', String(fullImage))
      formData.append('firmware', file)

      const res = await fetch(uploadUrl, {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + secret },
        body: formData,
      })
      const r = await readJsonResponse(res)

      if (r.ok) {
        log(label + ' build uploaded: ' + r.data.build.name)
        setName('')
        setNotes('')
        setFile(null)
        setFullImage(false)
        if (fileInputRef.current) fileInputRef.current.value = ''
        loadBuildInfo()
      } else {
        log(label + ' upload failed: ' + describeFailure(r))
      }
    } catch (err) {
      log(label + ' upload error: ' + err.message)
    }

    setBusy(false)
  }

  function toggleEditBuild(build) {
    setEdit((prev) =>
      prev?.id === build.id
        ? null
        : { id: build.id, name: build.name, notes: build.notes || '', file: null, notify: false, fullImage: !!build.fullImage }
    )
  }

  async function saveBuildEdit() {
    if (!edit) return
    const editName = edit.name.trim()
    const editNotes = edit.notes.trim()
    if (!editName) return

    try {
      // A replacement binary rides along as multipart; plain metadata edits
      // stay JSON.
      let init
      if (edit.file) {
        const formData = new FormData()
        formData.append('name', editName)
        formData.append('notes', editNotes)
        formData.append('notify', String(edit.notify))
        formData.append('fullImage', String(edit.fullImage))
        formData.append('firmware', edit.file)
        init = {
          method: 'PATCH',
          headers: { Authorization: 'Bearer ' + secret },
          body: formData,
        }
      } else {
        init = {
          method: 'PATCH',
          headers: {
            Authorization: 'Bearer ' + secret,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ name: editName, notes: editNotes }),
        }
      }
      const res = await fetch(`${baseUrl}/${edit.id}`, init)
      const r = await readJsonResponse(res)
      if (r.ok) {
        log(label + ' build updated: ' + r.data.build.name + (edit.file ? ' (binary replaced)' : ''))
        setEdit(null)
        loadBuildInfo()
      } else {
        log(label + ' update failed: ' + describeFailure(r))
      }
    } catch (err) {
      log(label + ' update error: ' + err.message)
    }
  }

  async function deleteBuild(build) {
    if (!window.confirm('Delete ' + label + ' build "' + build.name + '"?')) return

    try {
      const res = await fetch(`${baseUrl}/${build.id}`, {
        method: 'DELETE',
        headers: { Authorization: 'Bearer ' + secret },
      })
      const r = await readJsonResponse(res)
      if (r.ok) {
        log('Deleted ' + label + ' build: ' + build.name)
        if (edit?.id === build.id) setEdit(null)
        loadBuildInfo()
      } else {
        log(label + ' delete failed: ' + describeFailure(r))
      }
    } catch (err) {
      log(label + ' delete error: ' + err.message)
    }
  }

  const uploadDisabled = busy || !file || !name.trim()

  return (
    <Card>
      <CardTitle>{label} Beta</CardTitle>
      <p className="mt-1 text-xs text-stone-400">{description}</p>

      <div className="mt-3 space-y-2">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={namePlaceholder}
          className={inputCls}
        />
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Test notes. Supports markdown: **bold**, *italic*, [text](url), `code`"
          rows={3}
          className={`${inputCls} resize-none`}
        />
        <div className="flex gap-2">
          <FileDropzone
            inputRef={fileInputRef}
            accept=".bin"
            file={file}
            placeholder="Choose or drop a .bin file…"
            className="flex-1"
            onChange={(e) => setFile(e.target.files[0] || null)}
          />
          <Button
            as="button"
            variant="primary"
            className="shrink-0"
            onClick={uploadBuild}
            disabled={uploadDisabled}
          >
            {busy ? 'Uploading...' : 'Upload'}
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          {fullImageOption && <NotifyToggle label="Full Flash Image" checked={fullImage} onChange={setFullImage} />}
          <NotifyToggle checked={notify} onChange={setNotify} />
        </div>
      </div>

      {builds.length ? (
        <div className="mt-4 divide-y divide-stone-100 border-t border-stone-100">
          {builds.slice().reverse().map((build) => (
            <div key={build.id} className="py-2.5">
              <div className="flex items-center justify-between">
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium text-stone-700">{build.name}</div>
                  <div className="text-xs text-stone-400">
                    {formatMB(build.firmwareSize)} MB{build.fullImage && ' (full image)'} &middot;{' '}
                    {new Date(build.uploadedAt).toLocaleDateString()}
                    {build.notes && (
                      <>
                        {' '}
                        &middot;{' '}
                        <span className="text-stone-500" title={build.notes}>
                          has notes
                        </span>
                      </>
                    )}
                  </div>
                </div>
                <div className="ml-2 flex shrink-0 gap-0.5">
                  <button
                    type="button"
                    onClick={() => toggleEditBuild(build)}
                    className="rounded-md p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-600"
                    title="Edit"
                  >
                    <PencilIcon />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteBuild(build)}
                    className="rounded-md p-1 text-stone-400 hover:bg-red-50 hover:text-red-600"
                    title="Delete"
                  >
                    <XIcon />
                  </button>
                </div>
              </div>
              {edit?.id === build.id && (
                <div className="mt-2 space-y-2">
                  <input
                    type="text"
                    value={edit.name}
                    onChange={(e) => setEdit({ ...edit, name: e.target.value })}
                    className={inputCls}
                  />
                  <textarea
                    value={edit.notes}
                    onChange={(e) => setEdit({ ...edit, notes: e.target.value })}
                    rows={2}
                    className={`${inputCls} resize-none`}
                  />
                  <FileDropzone
                    accept=".bin"
                    file={edit.file}
                    placeholder="Replace or drop a .bin (optional)…"
                    onChange={(e) => setEdit({ ...edit, file: e.target.files[0] || null })}
                  />
                  {edit.file && fullImageOption && (
                    <NotifyToggle label="Full Flash Image" checked={edit.fullImage} onChange={(v) => setEdit({ ...edit, fullImage: v })} />
                  )}
                  {edit.file && <NotifyToggle checked={edit.notify} onChange={(v) => setEdit({ ...edit, notify: v })} />}
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={saveBuildEdit}
                      className="rounded-lg bg-brand-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-600"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setEdit(null)}
                      className="rounded-lg px-3 py-1.5 text-xs font-medium text-stone-500 hover:text-stone-700"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <p className="mt-3 text-xs text-stone-400">No {label} builds uploaded</p>
      )}
    </Card>
  )
}

// --- Activity log -------------------------------------------------------------

// Anonymous website issue submissions (issue #, link, and the email the
// submitter left so an admin can follow up). Emails are never in the public
// issue — they live only in this admin-only log.
function IssueSubmissionsCard({ secret, log }) {
  const [submissions, setSubmissions] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/issues/admin', {
        headers: { Authorization: `Bearer ${secret}` },
      })
      const r = await readJsonResponse(res)
      if (!r.ok) {
        setError(describeFailure(r))
        return
      }
      setSubmissions(r.data.submissions || [])
    } catch {
      setError('Connection error')
    } finally {
      setLoading(false)
    }
  }, [secret])

  useEffect(() => {
    load()
  }, [load])

  return (
    <Card>
      <div className="flex items-center justify-between">
        <CardTitle>Website Issue Submissions</CardTitle>
        <button
          type="button"
          onClick={load}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-500 hover:text-stone-700"
          disabled={loading}
        >
          <RefreshIcon />
          {loading ? 'Loading…' : 'Refresh'}
        </button>
      </div>
      <p className="mt-1 text-xs text-stone-500">
        Anonymous issues filed via <Link to="/report-issue" className="font-medium text-brand-500 underline underline-offset-2">/report-issue</Link>.
        The email is private to this panel — reach out if you need more info.
      </p>
      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
      {submissions && submissions.length === 0 && !error && (
        <p className="mt-3 text-sm text-stone-400">No submissions yet.</p>
      )}
      {submissions && submissions.length > 0 && (
        <div className="mt-3 max-h-80 space-y-2 overflow-y-auto">
          {submissions.map((s) => (
            <div key={s.number} className="rounded-lg border border-stone-200 p-3 text-left">
              <div className="flex items-baseline justify-between gap-3">
                <a
                  href={s.url}
                  target="_blank"
                  rel="noreferrer"
                  className="font-mono text-xs font-semibold text-brand-600 underline underline-offset-2 hover:text-brand-700"
                >
                  #{s.number}
                </a>
                <span className="shrink-0 font-mono text-[11px] text-stone-400 tabular-nums">
                  {s.createdAt ? new Date(s.createdAt).toLocaleString() : ''}
                </span>
              </div>
              <div className="mt-1 text-sm text-stone-800">{s.title}</div>
              <div className="mt-1 text-xs text-stone-500">
                {s.email ? (
                  <a href={`mailto:${s.email}`} className="font-medium text-stone-600 underline underline-offset-2 hover:text-stone-800">
                    {s.email}
                  </a>
                ) : (
                  <span className="text-stone-400">no email provided</span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  )
}

function LogCard({ entries }) {
  return (
    <Card>
      <CardTitle>Activity Log</CardTitle>
      <div className="mt-3 max-h-48 space-y-1 overflow-y-auto font-mono text-xs text-stone-500">
        {entries.map((entry, i) => (
          <div key={entries.length - i}>
            <span className="text-stone-300">{entry.time}</span> {entry.msg}
          </div>
        ))}
      </div>
    </Card>
  )
}

// --- Page ----------------------------------------------------------------------

export default function AdminPage() {
  const [secret, setSecret] = useState('')
  const [authed, setAuthed] = useState(false)
  const [authBusy, setAuthBusy] = useState(false)
  const [authError, setAuthError] = useState('')
  const [entries, setEntries] = useState([])
  const secretInputRef = useRef(null)
  // BuildStatusCard registers its refresh function here so the trigger card
  // (and auth flow) can call it, mirroring the original page's refreshStatus().
  const refreshRef = useRef(null)

  const log = useCallback((msg) => {
    const now = new Date().toLocaleTimeString()
    setEntries((prev) => [{ time: now, msg }, ...prev])
  }, [])

  // Restore session
  useEffect(() => {
    const saved = sessionStorage.getItem(STORAGE_KEY)
    if (saved) {
      setSecret(saved)
      setAuthed(true)
    }
  }, [])

  async function authenticate() {
    const value = (secretInputRef.current?.value || '').trim()
    if (!value) return

    setAuthBusy(true)
    setAuthError('')

    // Test the secret by hitting the build trigger endpoint; a 401 means the
    // secret is wrong. Auth success triggers a build as a side effect (that's ok).
    try {
      const res = await fetch('/api/build/trigger', {
        method: 'POST',
        headers: { Authorization: `Bearer ${value}` },
      })

      if (res.status === 401) {
        setAuthError('Invalid secret')
        setAuthBusy(false)
        return
      }

      const data = await res.json()
      setSecret(value)
      setAuthed(true)
      log(`Authenticated. Build triggered: ${data.commit || 'unknown'}`)

      // Save to session. Cards load their own data (status, beta list,
      // sticky info, banner) when the dashboard mounts.
      sessionStorage.setItem(STORAGE_KEY, value)
    } catch {
      setAuthError('Connection error')
      setAuthBusy(false)
    }
  }

  return (
    <Layout>
      <div className="mx-auto max-w-md px-6 py-16">
        <div className="text-center">
          <img src="/logo.png" alt="" className="mx-auto size-10 rounded-lg" />
          <Eyebrow className="mt-6 justify-center">Build management</Eyebrow>
          <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight text-stone-900">
            Admin
          </h1>
          <p className="mt-1 text-sm text-stone-600">CrossPoint Tools build management</p>
        </div>

        {!authed ? (
          <div className="mt-8 rounded-sm bg-panel p-6 ring-1 ring-stone-200">
            <label htmlFor="secret-input" className="text-sm font-medium text-stone-700">
              Secret
            </label>
            <input
              ref={secretInputRef}
              type="password"
              id="secret-input"
              placeholder="Enter admin secret"
              autoComplete="off"
              className={`mt-1.5 ${inputCls}`}
              onKeyDown={(e) => {
                if (e.key === 'Enter') authenticate()
              }}
            />
            <Button
              as="button"
              variant="primary"
              className="mt-3 w-full"
              onClick={authenticate}
              disabled={authBusy}
            >
              Unlock
            </Button>
            {authError && <p className="mt-2 text-sm text-red-600">{authError}</p>}
          </div>
        ) : (
          <div className="mt-8 space-y-4">
            <BuildStatusCard log={log} refreshRef={refreshRef} />
            <TriggerBuildCard secret={secret} log={log} refreshRef={refreshRef} />
            <BannerCard secret={secret} log={log} />
            <AccessoriesCard secret={secret} log={log} />
            <BetaCard secret={secret} log={log} />
            <RcChannelCard secret={secret} log={log} />
            <ReleaseVisibilityCard secret={secret} log={log} />
            <DeviceBuildCard
              secret={secret}
              log={log}
              label="Sticky"
              namePlaceholder="Build name (e.g. Sticky Beta v1)"
              infoUrl="/api/device-build/sticky/info"
              uploadUrl="/api/device-build/sticky/upload"
              baseUrl="/api/device-build/sticky"
              fullImageOption
              description={
                <>
                  Upload the ESP32-S3 build served on the{' '}
                  <Link to="/sticky" className="font-medium text-brand-500 underline underline-offset-2">
                    /sticky
                  </Link>{' '}
                  page. Each upload is added alongside the existing builds.
                </>
              }
            />
            <DeviceBuildCard
              secret={secret}
              log={log}
              label="X4 Pro"
              namePlaceholder="Build name (e.g. X4 Pro Beta v1)"
              infoUrl="/api/device-build/x4pro/info"
              uploadUrl="/api/device-build/x4pro/upload"
              baseUrl="/api/device-build/x4pro"
              description="Upload the XTEINK X4 Pro build offered in the homepage web flasher. Flashes to the OTA partition like the other XTEINK devices. Each upload is added alongside the existing builds."
            />
            <DeviceBuildCard
              secret={secret}
              log={log}
              label="X4C"
              namePlaceholder="Build name (e.g. X4C Beta v1)"
              infoUrl="/api/device-build/x4c/info"
              uploadUrl="/api/device-build/x4c/upload"
              baseUrl="/api/device-build/x4c"
              description="Upload the XTEINK X4C build offered in the homepage web flasher. Flashes to the OTA partition like the other XTEINK devices. Each upload is added alongside the existing builds."
            />
            <DeviceBuildCard
              secret={secret}
              log={log}
              label="M5Paper"
              namePlaceholder="Build name (e.g. M5Paper Beta v1)"
              infoUrl="/api/device-build/m5paper/info"
              uploadUrl="/api/device-build/m5paper/upload"
              baseUrl="/api/device-build/m5paper"
              fullImageOption
              description="Upload the M5Paper build offered in the homepage web flasher. Each upload is added alongside the existing builds."
            />
            <DeviceBuildCard
              secret={secret}
              log={log}
              label="M5Paper S3"
              namePlaceholder="Build name (e.g. M5Paper S3 Beta v1)"
              infoUrl="/api/device-build/m5papers3/info"
              uploadUrl="/api/device-build/m5papers3/upload"
              baseUrl="/api/device-build/m5papers3"
              fullImageOption
              description="Upload the M5Paper S3 build offered in the homepage web flasher. Each upload is added alongside the existing builds."
            />
            <DeviceBuildCard
              secret={secret}
              log={log}
              label="M5PaperMono"
              namePlaceholder="Build name (e.g. M5PaperMono Beta v1)"
              infoUrl="/api/device-build/papermono/info"
              uploadUrl="/api/device-build/papermono/upload"
              baseUrl="/api/device-build/papermono"
              fullImageOption
              description="Upload the M5PaperMono build offered in the homepage web flasher. Each upload is added alongside the existing builds."
            />
            <DeviceBuildCard
              secret={secret}
              log={log}
              label="LilyGo T5"
              namePlaceholder="Build name (e.g. LilyGo T5 Beta v1)"
              infoUrl="/api/device-build/lilygo/info"
              uploadUrl="/api/device-build/lilygo/upload"
              baseUrl="/api/device-build/lilygo"
              fullImageOption
              description="Upload the LilyGo T5 build offered in the homepage web flasher. Each upload is added alongside the existing builds."
            />
            <DeviceBuildCard
              secret={secret}
              log={log}
              label="Metalio E-INK4"
              namePlaceholder="Build name (e.g. Metalio E-INK4 Beta v1)"
              infoUrl="/api/device-build/metalio/info"
              uploadUrl="/api/device-build/metalio/upload"
              baseUrl="/api/device-build/metalio"
              fullImageOption
              description="Upload the Metalio E-INK4 build offered in the homepage web flasher. Each upload is added alongside the existing builds."
            />
            <DeviceBuildCard
              secret={secret}
              log={log}
              label="Metalio E-INK4 Plus"
              namePlaceholder="Build name (e.g. Metalio E-INK4 Plus Beta v1)"
              infoUrl="/api/device-build/metalio_plus/info"
              uploadUrl="/api/device-build/metalio_plus/upload"
              baseUrl="/api/device-build/metalio_plus"
              fullImageOption
              description="Upload the Metalio E-INK4 Plus build offered in the homepage web flasher. Each upload is added alongside the existing builds."
            />
            <DeviceBuildCard
              secret={secret}
              log={log}
              label="EEGO A4"
              namePlaceholder="Build name (e.g. EEGO A4 Beta v1)"
              infoUrl="/api/device-build/eego_a4/info"
              uploadUrl="/api/device-build/eego_a4/upload"
              baseUrl="/api/device-build/eego_a4"
              fullImageOption
              description="Upload the EEGO Reader A4 build offered in the homepage web flasher. Each upload is added alongside the existing builds."
            />
            <DeviceBuildCard
              secret={secret}
              log={log}
              label="BOOX Picco"
              namePlaceholder="Build name (e.g. BOOX Picco Beta v1)"
              infoUrl="/api/device-build/picco/info"
              uploadUrl="/api/device-build/picco/upload"
              baseUrl="/api/device-build/picco"
              description="Upload the BOOX Picco app image (not a merged image) offered in the homepage web flasher. Flashes the app partition only; bootloader and partition table are never written. Each upload is added alongside the existing builds."
            />
            <DeviceBuildCard
              secret={secret}
              log={log}
              label="Waveshare ePaper 3.97"
              namePlaceholder="Build name (e.g. Waveshare 3.97 Beta v1)"
              infoUrl="/api/device-build/ws397/info"
              uploadUrl="/api/device-build/ws397/upload"
              baseUrl="/api/device-build/ws397"
              fullImageOption
              description="Upload the Waveshare ESP32-S3-ePaper-3.97 build offered in the homepage web flasher. Each upload is added alongside the existing builds."
            />
            <DeviceBuildCard
              secret={secret}
              log={log}
              label="OnePage Reader"
              namePlaceholder="Build name (e.g. OnePage Beta v1)"
              infoUrl="/api/device-build/onepage/info"
              uploadUrl="/api/device-build/onepage/upload"
              baseUrl="/api/device-build/onepage"
              fullImageOption
              description="Upload the OnePage Reader (ESP32-C61) build offered in the homepage web flasher. Each upload is added alongside the existing builds."
            />
            <DeviceBuildCard
              secret={secret}
              log={log}
              label="MindReset Read Pico"
              namePlaceholder="Build name (e.g. Read Pico Beta v1)"
              infoUrl="/api/device-build/readpico/info"
              uploadUrl="/api/device-build/readpico/upload"
              baseUrl="/api/device-build/readpico"
              fullImageOption
              description="Upload the MindReset Read Pico build offered in the homepage web flasher. Each upload is added alongside the existing builds."
            />
            <IssueSubmissionsCard secret={secret} log={log} />
            <LogCard entries={entries} />
          </div>
        )}
      </div>
    </Layout>
  )
}
