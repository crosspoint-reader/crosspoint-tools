import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  CrossPointFlasher,
  CROSSPOINT_PARTITION_TABLE,
  fetchReleaseFirmware,
  fetchReleaseMeta,
  fetchEarlyAccessFirmware,
  fetchStockFirmware,
  fetchStockFirmwareInfo,
  fetchBuildMeta,
  fetchBetaBuilds,
  fetchBetaFirmware,
  fetchReleaseVisibility,
  fetchRcInfo,
  fetchRcFirmware,
  fetchDeviceBuildList,
  fetchDeviceBuildFirmware,
  fetchFlashAsset,
} from '../../lib/flasher.js'
import { createMarkdownRenderer } from '../../lib/markdown-full.js'
import { pickRecommendedBuild } from '../../lib/recommended.js'

// Release/beta/device notes are authored in full markdown (headings, lists,
// code blocks), so render them with the same sanitized marked pipeline the
// docs/blog use — the old inline subset only did bold/italic/links and left
// headings and lists as raw "#"/"-" text. Styling is scoped to the compact
// card via NOTES_PROSE rather than the page-sized .docs-prose treatment.
const renderMarkdown = createMarkdownRenderer()
const NOTES_PROSE =
  'mt-3 text-sm/6 text-stone-700 ' +
  '[&_h1]:mt-2 [&_h1]:mb-1 [&_h1]:text-base [&_h1]:font-semibold [&_h1]:text-stone-900 ' +
  '[&_h2]:mt-2 [&_h2]:mb-1 [&_h2]:text-sm [&_h2]:font-semibold [&_h2]:text-stone-900 ' +
  '[&_h3]:mt-2 [&_h3]:mb-1 [&_h3]:text-sm [&_h3]:font-semibold [&_h3]:text-stone-800 ' +
  '[&_p]:my-1.5 [&_ul]:my-1.5 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:my-1.5 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:my-0.5 ' +
  '[&_a]:font-medium [&_a]:text-brand-600 [&_a]:underline [&_a]:underline-offset-2 hover:[&_a]:text-brand-700 ' +
  '[&_code]:rounded [&_code]:bg-black/10 [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[0.9em] ' +
  '[&_pre]:my-2 [&_pre]:overflow-x-auto [&_pre]:rounded-md [&_pre]:bg-stone-900 [&_pre]:p-3 [&_pre]:text-xs [&_pre]:text-stone-100 [&_pre_code]:bg-transparent [&_pre_code]:p-0 ' +
  '[&_blockquote]:border-l-2 [&_blockquote]:border-stone-300 [&_blockquote]:pl-3 [&_blockquote]:text-stone-500 ' +
  '[&_hr]:my-3 [&_hr]:border-stone-200'
import { trackFirmwareFlash } from '../../lib/analytics.js'
import { DEVICES } from '../../lib/devices.ts'
import FileDropzone from '../../components/FileDropzone.jsx'

// ---------- small presentational bits ----------

function BoltIcon({ className = 'mr-1.5 size-4 shrink-0' }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 13.5l10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75z" />
    </svg>
  )
}

function StepBadge({ n, active }) {
  return (
    <span
      className={`flex size-7 shrink-0 items-center justify-center rounded-full font-mono text-xs font-semibold ${
        active ? 'bg-brand-600 text-white' : 'bg-stone-200 text-stone-700'
      }`}
    >
      {n}
    </span>
  )
}

function cardClass(active) {
  return active
    ? 'group relative rounded-xl border-2 border-brand-600 bg-brand-50/40 p-4 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600'
    : 'group relative rounded-xl border-2 border-stone-200 bg-stone-50 p-4 text-left hover:border-stone-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600'
}

// Group factory firmware languages into one labeled control.
function DropdownCard({ active, title, sub, subClass, value, options, onSelect }) {
  return (
    <div className={cardClass(active)}>
      <div className="text-sm font-semibold text-stone-900">{title}</div>
      <div className={`mt-0.5 font-mono text-xs ${subClass}`}>{sub}</div>
      <div className="mt-2">
        <select
          aria-label={title}
          value={value}
          onChange={(e) => e.target.value && onSelect(e.target.value)}
          className="w-full rounded-md border border-stone-300 bg-stone-50 py-1.5 pl-2 text-sm text-stone-700 focus:border-brand-500 focus:outline-none"
        >
          <option value="" disabled>
            Select...
          </option>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  )
}

function relativeTime(isoStr) {
  const diff = Date.now() - new Date(isoStr).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  return `${Math.floor(hrs / 24)}d ago`
}

function fmtDate(iso) {
  return new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
}

function betaTitle(build) {
  return build?.title || build?.name || 'CrossPoint Beta'
}

function betaLabel(build) {
  return [betaTitle(build), build?.version].filter(Boolean).join(' ')
}

const FLASH_STEP_ICONS = { pending: '○', running: '◠', done: '✓', error: '✗' }
const FLASH_STEP_COLORS = {
  pending: 'text-stone-500',
  running: 'text-stone-900',
  done: 'text-brand-500',
  error: 'text-red-600',
}

function StepsList({ steps, states, percent }) {
  return (
    <ul role="list" aria-label="Installation progress" aria-live="polite" className="mt-4 divide-y divide-stone-100">
      {steps.map((name, i) => {
        const st = states[i] || 'pending'
        const spin = st === 'running' ? 'animate-spin' : ''
        const showBar =
          st === 'running' &&
          (name.includes('Flash') || name.includes('Read flash') || name.includes('Write'))
        return (
          <li key={name} className={`flex items-center gap-3 py-3 text-sm/5 ${FLASH_STEP_COLORS[st]}`}>
            <span className={`flex size-5 shrink-0 items-center justify-center ${spin}`} aria-hidden="true">
              {FLASH_STEP_ICONS[st]}
            </span>
            <span className={showBar ? '' : 'flex-1'}>{name}</span>
            <span className="sr-only">{st}</span>
            {showBar && (
              <div className="h-1 flex-1 overflow-hidden rounded-full bg-stone-200">
                <div
                  role="progressbar"
                  aria-label={name}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(percent)}
                  className="h-full rounded-full bg-brand-500 transition-all duration-200"
                  style={{ width: `${percent.toFixed(1)}%` }}
                />
              </div>
            )}
          </li>
        )
      })}
    </ul>
  )
}

// ---------- main component ----------

const MODELS = DEVICES

// Step 1a of the picker: pick a brand, then one of its devices.
const BRANDS = [
  { id: 'xteink', name: 'XTEINK', logo: '/brands/xteink.png', models: ['x4', 'x4pro', 'x4c', 'x3'] },
  { id: 'm5stack', name: 'M5Stack', logo: '/brands/m5stack.png', models: ['m5paper', 'm5papers3', 'papermono'] },
  { id: 'seeed', name: 'Seeed', logo: '/brands/seeed.png', models: ['sticky'] },
  { id: 'lilygo', name: 'LilyGo', logo: '/brands/lilygo.png', models: ['lilygo'] },
  { id: 'cloudzao', name: 'Metalio', logo: '/brands/cloudzao.png', models: ['metalio', 'metalio_plus'] },
  { id: 'eego', name: 'EEGO', logo: '/brands/eego.png', logoClass: 'h-7', models: ['eego_a4'] },
  { id: 'boox', name: 'BOOX', logo: '/brands/boox.svg', logoClass: 'h-5', models: ['picco'] },
]
const brandOf = (modelId) => BRANDS.find((b) => b.models.includes(modelId))

// esptool chip identity each device must report before we write anything.
// Stops firmware for one board from landing on another (e.g. the Sticky's
// ESP32-S3 build onto an ESP32-C3 Xteink). Sticky, PaperMono and LilyGo
// share a chip, so this can't tell those apart — but it fences off the
// Xteinks and the M5Paper.
const MODEL_CHIPS = {
  x4: 'ESP32-C3',
  x4pro: 'ESP32-S3',
  x4c: 'ESP32-S3',
  x3: 'ESP32-C3',
  sticky: 'ESP32-S3',
  m5paper: 'ESP32',
  m5papers3: 'ESP32-S3',
  papermono: 'ESP32-S3',
  lilygo: 'ESP32-S3',
  metalio: 'ESP32-S3',
  metalio_plus: 'ESP32-S31',
  eego_a4: 'ESP32-S3',
  picco: 'ESP32-S3',
}

// The debug repair flow has known bootloader and partition layouts for these
// devices. A stock image that does not fit can be recovered there safely.
const DEBUG_REPAIR_MODELS = new Set(['x3', 'x4', 'x4pro'])

// Non-Xteink devices flash a single admin-uploaded build instead of the
// release/nightly/stock catalog, and always through the full boot-region
// install (bootloader + partition table + otadata + firmware): their stock
// bootloader/partition table can't boot a CrossPoint app from an OTA slot,
// so the OTA-slot flow the Xteink devices use would brick-loop them.
//
// bootloaderOffset: where the chip's ROM loads the 2nd-stage bootloader —
// 0x0 on the S3 devices, 0x1000 on the M5Paper's classic ESP32.
// baudrate: real wire speed through a USB-UART bridge; native USB (S3)
// ignores it. The M5Paper's CP2104 bridge drops out at 921600 on macOS, so
// it stays a tier lower.
export const DEVICE_INSTALLS = {
  sticky: {
    name: 'Seeed Sticky',
    // These are the exact four-part package settings used by Seeed's
    // CrossPoint Playground. Keeping the packaged PT (instead of generating
    // it client-side) makes both flashers perform the same non-destructive
    // sector writes.
    bootloader: '/firmware/sticky-bootloader.bin',
    partitions: '/firmware/sticky-partitions.bin',
    bootloaderOffset: 0x0,
    baudrate: 921600,
    flashSize: '16MB',
    flashMode: 'dio',
    flashFreq: '80m',
    resetAfterReconnect: true,
    after: 'Press and hold the power button (top right) until the device boots.',
  },
  m5paper: {
    name: 'M5Paper v1.1',
    bootloader: '/firmware/m5paper-bootloader.bin',
    bootloaderOffset: 0x1000,
    baudrate: 460800,
    after: 'Press and hold the rotary dial to boot.',
  },
  m5papers3: {
    name: 'M5Paper S3',
    // No packaged partition table: like the papermono, the m5papers3 build
    // uses the standard CrossPoint 16MB layout, so the client-generated
    // table matches. Native USB (S3), so the baudrate is nominal.
    bootloader: '/firmware/m5papers3-bootloader.bin',
    bootloaderOffset: 0x0,
    baudrate: 921600,
    resetAfterReconnect: true,
    after: 'Press and hold the power button to boot the device.',
  },
  papermono: {
    name: 'M5PaperMono',
    // No packaged partition table: the papermono PlatformIO env uses the
    // standard CrossPoint 16MB layout, so the client-generated table matches.
    bootloader: '/firmware/papermono-bootloader.bin',
    bootloaderOffset: 0x0,
    baudrate: 921600,
    resetAfterReconnect: true,
    after: 'Press the power button to boot the device.',
  },
  lilygo: {
    name: 'LilyGo T5',
    bootloader: '/firmware/lilygo-bootloader.bin',
    bootloaderOffset: 0x0,
    baudrate: 921600,
    resetAfterReconnect: true,
    after: 'The device restarts on its own. If the screen stays blank, unplug and replug the USB cable.',
  },
  metalio: {
    name: 'Metalio E-INK4',
    // Generic S3 bootloader (same as papermono/sticky); standard 16MB layout.
    bootloader: '/firmware/metalio-bootloader.bin',
    bootloaderOffset: 0x0,
    baudrate: 921600,
    resetAfterReconnect: true,
    after: 'Press the power button to boot the device.',
    note: 'NOTE: You must use a USB-A cable to flash',
  },
  metalio_plus: {
    name: 'Metalio E-INK4 Plus',
    // ESP32-S31 (freeink-sdk metalio_eink4_plus env): ROM loads the bootloader
    // at 0x2000; flash settings are kept from its (QIO) header. The bootloader must come from the same ESP-IDF 6.1
    // build as the app or the panel stream runs ~170x slower.
    bootloader: '/firmware/metalio_plus-bootloader.bin',
    bootloaderOffset: 0x2000,
    baudrate: 921600,
    after: 'Press the power button to boot the device.',
  },
  eego_a4: {
    name: 'EEGO Reader A4',
    // Same esp32-s3-devkitc1-n16r8 board and base 16MB layout as papermono;
    // its bootloader is already DIO/16MB/80m, matching the eego_a4 env.
    bootloader: '/firmware/papermono-bootloader.bin',
    bootloaderOffset: 0x0,
    baudrate: 921600,
    resetAfterReconnect: true,
    after: 'Press the power button to boot the device.',
  },
}

// Devices whose stock boot region must never be touched: only the app
// partition the bootloader already boots is overwritten (flashAppOnly) — no
// bootloader, partition table, otadata or NVS writes. bootMode is shown
// before flashing; these devices need a manual button combo to enter the
// ROM serial download mode.
const APP_ONLY_INSTALLS = {
  picco: {
    name: 'BOOX Picco',
    bootMode:
      'Press and hold the Power button and Volume Up (+) together for more than 10 seconds to boot into serial flash mode. You don\u2019t need to do this if the device is already running CrossPoint.',
    after: 'Press and hold the Power button to restart the device.',
  },
}

// Xteink-class ESP32-S3 devices (X4 Pro, X4C). Both flash through the
// normal OTA-slot flow, offer official stock firmware alongside the admin
// build, and — unlike the C3 Xteinks — can't be rebooted over serial, so they
// need the unplug/power-button restart flow after flashing.
const XTEINK_PRO_MODELS = new Set(['x4pro', 'x4c'])

// Models flashed from a single admin-uploaded build (/api/device-build/{id})
// instead of the release/nightly/stock catalog. The DEVICE_INSTALLS subset
// needs the full boot-region install; the XTEINK_PRO_MODELS are Xteink-class
// hardware and flash through the normal OTA-slot flow.
const DEVICE_BUILD_MODELS = [
  ...XTEINK_PRO_MODELS,
  ...Object.keys(DEVICE_INSTALLS),
  ...Object.keys(APP_ONLY_INSTALLS),
]

// Vendor-level port filters for the non-Xteink devices: Espressif (0x303A,
// any PID — USB-Serial-JTAG, ROM download mode, TinyUSB CDC), Seeed (0x2886)
// for stock Sticky firmware, and the Silicon Labs / WCH USB-UART bridges
// (CP2104 on the M5Paper, CH34x on some LilyGo revisions). The default
// Xteink filter also pins the product ID, which would hide all of these; no
// filter at all shows Bluetooth serial ports.
const DEVICE_PORT_FILTERS = [
  { usbVendorId: 0x303a },
  { usbVendorId: 0x2886 },
  { usbVendorId: 0x10c4 },
  { usbVendorId: 0x1a86 },
]

export default function FlashTools() {
  const serialSupported = useMemo(() => typeof navigator !== 'undefined' && typeof navigator.serial?.requestPort === 'function', [])
  const [searchParams] = useSearchParams()
  const [model, setModel] = useState(() => {
    const requested = searchParams.get('device')
    return MODELS.some((m) => m.id === requested) ? requested : null
  })
  const [brand, setBrand] = useState(() => brandOf(model)?.id ?? null)
  const [fw, setFw] = useState(null)
  const [running, setRunning] = useState(false)
  const [customFile, setCustomFile] = useState(null)

  // Firmware version info (per selected device model)
  const [nightly, setNightly] = useState({ text: 'Loading...', enabled: false, version: null })
  const [stock, setStock] = useState({
    en: { text: 'Loading...', enabled: false },
    ch: { text: 'Loading...', enabled: false },
  })

  // Beta builds from /api (buttons inserted before "Custom .bin")
  const [betaBuilds, setBetaBuilds] = useState([])
  const [betasLoading, setBetasLoading] = useState(true)

  // Per-device visibility for the fixed release buttons on x3/x4.
  // { hidden: { crosspoint: ['x3'], ... } }
  const [releaseVisibility, setReleaseVisibility] = useState({ hidden: {} })
  const [visibilityLoading, setVisibilityLoading] = useState(true)

  // Release-candidate channel (latest GitHub prerelease, admin-gated).
  // { enabled, release: { tag, version, publishedAt, notesUrl, assets } }
  const [rc, setRc] = useState({ enabled: false, release: null })
  const [rcLoading, setRcLoading] = useState(true)

  // Admin-uploaded builds for DEVICE_BUILD_MODELS (sticky, m5paper, lilygo,
  // x4pro) — each device can carry several beta builds at once.
  // Stored with the model it was fetched for, so a switch never reads another
  // model's list and a recommendation waits until this model's list settles.
  const [deviceBuildList, setDeviceBuildList] = useState({ model: null, builds: [] })
  const deviceBuilds = deviceBuildList.model === model ? deviceBuildList.builds : []

  // Full stable release metadata. 1.6.0+ releases ship one asset per device
  // family, so `assets: [{ name, size, devices }]` tells us which devices the
  // stable channel covers (now including x4pro/sticky/papermono).
  const [releaseMeta, setReleaseMeta] = useState(null)
  const [releaseLoading, setReleaseLoading] = useState(true)
  const [releaseError, setReleaseError] = useState(false)
  const [releaseRetry, setReleaseRetry] = useState(0)
  const [connectionIssue, setConnectionIssue] = useState(null)
  const [confirmed, setConfirmed] = useState(false)

  useEffect(() => {
    let cancelled = false
    setReleaseLoading(true)
    setReleaseError(false)
    fetchReleaseMeta()
      .then((meta) => {
        if (cancelled) return
        setReleaseMeta(meta)
        setReleaseError(!meta)
      })
      .catch(() => {
        if (!cancelled) setReleaseError(true)
      })
      .finally(() => {
        if (!cancelled) setReleaseLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [releaseRetry])

  const stableCoversDevice = (id) =>
    (releaseMeta?.assets || []).some((a) => (a.devices || []).includes(id))

  const stableAvailable = !!releaseMeta && !releaseLoading && !releaseError && !visibilityLoading &&
    (stableCoversDevice(model) || (!releaseMeta.assets?.length && ['x3', 'x4'].includes(model))) &&
    !(releaseVisibility.hidden?.crosspoint || []).includes(model)
  const crosspoint = {
    enabled: stableAvailable,
    tag: releaseMeta?.tag,
    notesUrl: releaseMeta?.htmlUrl,
    text: releaseMeta ? `${releaseMeta.tag} - ${fmtDate(releaseMeta.publishedAt)}` : 'Release information unavailable',
  }

  useEffect(() => {
    if (!model) return
    setFw((current) => stableAvailable ? (current || 'crosspoint') : (current === 'crosspoint' ? null : current))
  }, [model, stableAvailable])

  // Nightly changelog + AI summary
  const [changelog, setChangelog] = useState({ status: 'idle', commits: [] })
  const [summary, setSummary] = useState(null)

  // Flash progress card state
  const [progress, setProgress] = useState(null) // { title, steps, states, status }
  const [percent, setPercent] = useState(0)
  const [restart, setRestart] = useState(null) // { unplug: bool }
  const progressRef = useRef(null)

  // --- Load beta builds + release visibility once ---
  useEffect(() => {
    let cancelled = false
    fetchBetaBuilds()
      .then((builds) => {
        if (!cancelled && Array.isArray(builds)) setBetaBuilds(builds)
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setBetasLoading(false)
      })
    fetchReleaseVisibility()
      .then((v) => {
        if (!cancelled && v) setReleaseVisibility(v)
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setVisibilityLoading(false)
      })
    fetchRcInfo()
      .then((info) => {
        if (!cancelled && info) setRc(info)
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setRcLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  // --- Load firmware version info whenever the device model changes ---
  useEffect(() => {
    if (!model) return
    let cancelled = false
    if (DEVICE_BUILD_MODELS.includes(model)) {
      fetchDeviceBuildList(model)
        .then((builds) => {
          if (!cancelled) setDeviceBuildList({ model, builds: Array.isArray(builds) ? builds : [] })
        })
        .catch(() => {
          if (!cancelled) setDeviceBuildList({ model, builds: [] })
        })
      // Nightly info for devices covered by the multi-device nightly build
      // (buildMeta.devices; absent on pre-multi-device builds = x3/x4 only).
      setNightly({ text: 'Loading...', enabled: false, version: null })
      fetchBuildMeta()
        .then((buildMeta) => {
          if (cancelled) return
          const covered =
            buildMeta?.status === 'success' && (buildMeta.devices || []).includes(model)
          setNightly(
            covered
              ? {
                  text: `${buildMeta.version} - ${fmtDate(buildMeta.buildDate)}`,
                  enabled: true,
                  version: buildMeta.version,
                }
              : { text: 'No build available', enabled: false, version: null }
          )
        })
        .catch(() => {
          if (!cancelled) setNightly({ text: 'No build available', enabled: false, version: null })
        })
      // The X4 Pro / X4C also offer official stock firmware alongside
      // the admin-uploaded build; there is no Chinese variant.
      if (XTEINK_PRO_MODELS.has(model)) {
        setStock({ en: { text: 'Loading...', enabled: false }, ch: { text: 'Unavailable', enabled: false } })
        fetchStockFirmwareInfo(model, 'en').catch(() => null).then((info) => {
          if (cancelled) return
          setStock((s) => ({
            ...s,
            en: info ? { text: info.version, enabled: true } : { text: 'Unavailable', enabled: false },
          }))
        })
      }
      return () => {
        cancelled = true
      }
    }
    setNightly({ text: 'Loading...', enabled: false, version: null })
    setStock({ en: { text: 'Loading...', enabled: false }, ch: { text: 'Loading...', enabled: false } })
    ;(async () => {
      const buildMeta = await fetchBuildMeta().catch(() => null)
      if (cancelled) return
      if (buildMeta && buildMeta.status === 'success') {
        setNightly({
          text: `${buildMeta.version} - ${fmtDate(buildMeta.buildDate)}`,
          enabled: true,
          version: buildMeta.version,
        })
      } else {
        setNightly({ text: 'No build available', enabled: false, version: null })
      }

      for (const lang of ['en', 'ch']) {
        const info = await fetchStockFirmwareInfo(model, lang).catch(() => null)
        if (cancelled) return
        setStock((s) => ({
          ...s,
          [lang]: info ? { text: info.version, enabled: true } : { text: 'Unavailable', enabled: false },
        }))
      }
    })()
    return () => {
      cancelled = true
    }
  }, [model])

  // --- Nightly changelog + summary, loaded when Nightly is selected ---
  useEffect(() => {
    if (fw !== 'nightly') return
    let cancelled = false
    if (changelog.status === 'idle' || changelog.status === 'empty') {
      setChangelog({ status: 'loading', commits: [] })
      fetchBuildMeta().then((meta) => {
        if (cancelled) return
        if (!meta?.changelog?.length) setChangelog({ status: 'empty', commits: [] })
        else setChangelog({ status: 'loaded', commits: meta.changelog })
      })
    }
    ;(async () => {
      const tryFetch = async (url) => {
        const res = await fetch(url)
        if (!res.ok) return null
        const data = await res.json()
        return data.summary || null
      }
      try {
        let s = await tryFetch('/api/build/summary')
        if (!s) s = await tryFetch('/api/build/summary?regenerate=1')
        if (s && !cancelled) setSummary(s)
      } catch {
        // summary is optional
      }
    })()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fw])

  // Scroll the progress card into view when a flash starts.
  useEffect(() => {
    if (progress && running) {
      progressRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [progress?.title, running])

  function selectBrand(id) {
    if (running || brand === id) return
    setBrand(id)
    const models = BRANDS.find((b) => b.id === id).models
    // Single-device brands skip straight to that device.
    selectModel(models.length === 1 ? models[0] : null)
  }

  function selectModel(id) {
    if (running || model === id) return
    setModel(id)
    setFw(null)
    setProgress(null)
    setRestart(null)
    setConnectionIssue(null)
    setConfirmed(false)
    setCustomFile(null)
  }

  function selectFw(id) {
    if (running) return
    setFw(id)
    setProgress(null)
    setRestart(null)
    setConnectionIssue(null)
    setConfirmed(false)
  }

  function firmwareAnalyticsDetails(action) {
    if (action === 'crosspoint') {
      return { device: model, channel: 'stable', version: crosspoint.tag }
    }
    if (action === 'nightly') {
      return { device: model, channel: 'nightly', version: nightly.version }
    }
    if (action === 'rc') {
      return { device: model, channel: 'rc', version: rc.release?.version }
    }
    if (action === 'stock-en' || action === 'stock-ch') {
      const lang = action === 'stock-en' ? 'en' : 'ch'
      return { device: model, channel: action, version: stock[lang].text }
    }
    if (action.startsWith('device-')) {
      const build = deviceBuilds.find((b) => `device-${b.id}` === action)
      return { device: model, channel: 'beta', version: build?.name }
    }
    if (action.startsWith('beta-')) {
      const beta = betaBuilds.find((build) => `beta-${build.id}` === action)
      return { device: model, channel: 'beta', version: beta?.version || betaTitle(beta) }
    }
    return { device: model, channel: 'custom', version: 'custom' }
  }

  // --- Flash actions ---
  async function runFlash(action) {
    if (running || !serialSupported) return
    setRunning(true)
    setProgress(null)
    setRestart(null)
    setConnectionIssue(null)
    setConfirmed(false)

    const install = DEVICE_INSTALLS[model]
    const appOnly = APP_ONLY_INSTALLS[model]
    const activeDeviceBuild = action.startsWith('device-')
      ? deviceBuilds.find((b) => `device-${b.id}` === action)
      : null

    // Request the serial port FIRST, while we still have the user gesture.
    // Any await before this (file reads, fetches) consumes the gesture and
    // requestPort() will throw "Must be handling a user gesture".
    let serialPort
    try {
      serialPort = await CrossPointFlasher.requestPort(install || appOnly ? DEVICE_PORT_FILTERS : undefined)
    } catch (err) {
      setConnectionIssue({
        message: err.name === 'NotFoundError'
          ? 'No reader was selected. If your reader was not listed, try the checks below.'
          : 'We could not open the USB connection. Close other apps or browser tabs using your reader, then try again.',
        detail: err.name === 'NotFoundError' ? null : err.message,
      })
      setRunning(false)
      return
    }

    if (install) {
      await runDeviceInstall(install, action, serialPort, activeDeviceBuild)
      return
    }
    if (appOnly) {
      await runAppOnlyFlash(appOnly, action, serialPort, activeDeviceBuild)
      return
    }

    // CrossPoint-style OTA updates validate the new app on first boot before committing the OTA
    // pointer. Avoid serial hard reset here; a clean unplug/replug matches the known-good flasher
    // behavior.
    const skipReset =
      action === 'crosspoint' || action === 'nightly' || action === 'rc' ||
      action === 'custom' || action.startsWith('device-') || action.startsWith('beta-')

    const titles = {
      crosspoint: 'Flashing CrossPoint Firmware...',
      nightly: 'Flashing CrossPoint Nightly...',
      rc: `Flashing CrossPoint ${rc.release?.tag || ''} RC...`,
      'stock-en': 'Flashing English Firmware...',
      'stock-ch': 'Flashing Chinese Firmware...',
      custom: 'Flashing Custom Firmware...',
    }
    const activeBeta = action.startsWith('beta-')
      ? betaBuilds.find((build) => `beta-${build.id}` === action)
      : null
    const title = activeBeta
      ? `Flashing ${betaLabel(activeBeta)}...`
      : activeDeviceBuild
        ? `Flashing ${activeDeviceBuild.name}...`
        : titles[action]

    const downloadMsgs = {
      crosspoint: 'Downloading firmware...',
      nightly: 'Downloading nightly build...',
      rc: 'Downloading release candidate...',
      'stock-en': 'Downloading firmware...',
      'stock-ch': 'Downloading firmware...',
    }
    const downloadMsg = action.startsWith('beta-') || action.startsWith('device-')
      ? 'Downloading beta firmware...'
      : downloadMsgs[action]

    const steps = [
      'Connect to device',
      'Validate partition table',
      'Read OTA data',
      'Flash firmware',
      'Update boot partition',
      skipReset ? 'Disconnect' : 'Reset device',
    ]
    const states = steps.map(() => 'pending')

    setRunning(true)
    // The X4 Pro / X4C can't be rebooted over serial — after flashing
    // they need a full power cycle: unplug/replug USB, then press and hold the
    // power button to boot. Shown instead of the plain unplug/reset the other
    // devices use.
    setRestart(
      XTEINK_PRO_MODELS.has(model)
        ? { text: 'Unplug and reconnect the USB cable, then press and hold the power button to boot.' }
        : { unplug: skipReset && model !== 'x4' }
    )
    setPercent(0)
    setProgress({ title, steps, states: [...states], status: downloadMsg ? { kind: 'info', text: downloadMsg } : null })

    const analyticsDetails = firmwareAnalyticsDetails(action)

    let flasher = null
    try {
      let firmware
      if (action === 'crosspoint') {
        firmware = await fetchReleaseFirmware(model)
      } else if (action === 'nightly') {
        firmware = await fetchEarlyAccessFirmware(model)
      } else if (action === 'rc') {
        firmware = await fetchRcFirmware(model)
      } else if (action === 'stock-en') {
        firmware = (await fetchStockFirmware(model, 'en')).data
      } else if (action === 'stock-ch') {
        firmware = (await fetchStockFirmware(model, 'ch')).data
      } else if (action === 'custom') {
        if (!customFile) throw new Error('No file selected')
        firmware = new Uint8Array(await customFile.arrayBuffer())
      } else if (action.startsWith('device-')) {
        firmware = await fetchDeviceBuildFirmware(model, action.replace('device-', ''))
      } else if (action.startsWith('beta-')) {
        firmware = await fetchBetaFirmware(action.replace('beta-', ''))
      }

      setProgress((p) => ({ ...p, status: null }))

      flasher = new CrossPointFlasher(serialPort, {
        expectedChip: MODEL_CHIPS[model],
        deviceName: MODELS.find((m) => m.id === model)?.name,
      })
      await flasher.flashFirmware(firmware, {
        skipReset,
        onStepChange: (idx, name, status) => {
          states[idx] = status
          setProgress((p) => (p ? { ...p, states: [...states] } : p))
        },
        onProgress: (step, current, total) => {
          setPercent((current / total) * 100)
        },
      })

      trackFirmwareFlash(analyticsDetails)

      setProgress((p) => ({
        ...p,
        status: {
          kind: 'ok',
          text: 'Firmware installed. Follow the restart steps below.',
        },
      }))
    } catch (err) {
      // A failed flash leaves the port open with esptool's read loop holding
      // it, so "Try again" would fail with "port is already open".
      try { await flasher?.disconnect(true) } catch {}
      const stockPartitionMismatch =
        (action === 'stock-en' || action === 'stock-ch') &&
        /^Firmware too large: .* won't fit in app\d+ \(\d+ bytes\)\.$/.test(err.message || '') &&
        DEBUG_REPAIR_MODELS.has(model)
      setProgress((p) => ({
        ...p,
        status: {
          kind: 'err',
          text: err.message,
          repairUrl: stockPartitionMismatch
            ? `/debug?device=${encodeURIComponent(model)}&after=stock#repair`
            : null,
        },
      }))
    }

    setRunning(false)
  }

  // App-partition-only flash (see APP_ONLY_INSTALLS).
  async function runAppOnlyFlash(appOnly, action, serialPort, activeDeviceBuild) {
    const steps = ['Connect to device', 'Read partition table', 'Flash app partition', 'Reset device']
    const states = steps.map(() => 'pending')

    setRunning(true)
    setRestart({ text: appOnly.after })
    setPercent(0)
    setProgress({
      title: `Flashing ${activeDeviceBuild?.name || (action === 'custom' ? 'Custom Firmware' : 'CrossPoint')}...`,
      steps,
      states: [...states],
      status: { kind: 'info', text: 'Downloading firmware...' },
    })

    const analyticsDetails = firmwareAnalyticsDetails(action)

    let flasher = null
    try {
      let firmware
      if (action === 'custom') {
        if (!customFile) throw new Error('No file selected')
        firmware = new Uint8Array(await customFile.arrayBuffer())
      } else if (action === 'crosspoint') {
        firmware = await fetchReleaseFirmware(model)
      } else if (action === 'nightly') {
        firmware = await fetchEarlyAccessFirmware(model)
      } else if (action === 'rc') {
        firmware = await fetchRcFirmware(model)
      } else {
        firmware = await fetchDeviceBuildFirmware(model, activeDeviceBuild?.id)
      }

      setProgress((p) => ({ ...p, status: null }))

      flasher = new CrossPointFlasher(serialPort, {
        expectedChip: MODEL_CHIPS[model],
        deviceName: appOnly.name,
      })
      await flasher.flashAppOnly(firmware, {
        onStepChange: (idx, name, status) => {
          states[idx] = status
          setProgress((p) => (p ? { ...p, states: [...states] } : p))
        },
        onProgress: (step, current, total) => {
          setPercent((current / total) * 100)
        },
      })

      trackFirmwareFlash(analyticsDetails)

      setProgress((p) => ({ ...p, status: { kind: 'ok', text: 'Firmware installed. Follow the restart steps below.' } }))
    } catch (err) {
      try { await flasher?.disconnect(true) } catch {}
      setProgress((p) => ({ ...p, status: { kind: 'err', text: err.message } }))
    }

    setRunning(false)
  }

  // Full boot-region install for the non-Xteink devices (see DEVICE_INSTALLS).
  // Same flow the standalone Sticky page used: bootloader + partition table +
  // boot_app0 otadata + firmware in one write, then a serial hard reset.
  async function runDeviceInstall(install, action, serialPort, activeDeviceBuild) {
    const buildName =
      action === 'custom'
        ? 'Custom Firmware'
        : action === 'crosspoint'
          ? `CrossPoint ${crosspoint.tag || ''}`.trim()
          : action === 'nightly'
            ? 'CrossPoint Nightly'
            : action === 'rc'
              ? `CrossPoint ${rc.release?.tag || ''} RC`
              : activeDeviceBuild?.name || `${install.name} Beta`
    // Admin-flagged merged image (bootloader + PT + app): written at 0x0 as-is.
    const fullImage = !!activeDeviceBuild?.fullImage
    const steps = fullImage
      ? ['Connect to device', 'Write full flash image', 'Reset device']
      : [
          'Connect to device',
          'Write bootloader + partition table + firmware',
          'Verify partition table',
          'Reset device',
        ]
    const states = steps.map(() => 'pending')

    setRunning(true)
    setRestart({ text: install.after })
    setPercent(0)
    setProgress({
      title: `Installing ${buildName}...`,
      steps,
      states: [...states],
      status: { kind: 'info', text: 'Downloading firmware...' },
    })

    const analyticsDetails = firmwareAnalyticsDetails(action)

    let flasher = null
    try {
      let firmware
      if (action === 'custom') {
        if (!customFile) throw new Error('No file selected')
        firmware = new Uint8Array(await customFile.arrayBuffer())
      } else if (action === 'crosspoint') {
        firmware = await fetchReleaseFirmware(model)
      } else if (action === 'nightly') {
        firmware = await fetchEarlyAccessFirmware(model)
      } else if (action === 'rc') {
        firmware = await fetchRcFirmware(model)
      } else {
        firmware = await fetchDeviceBuildFirmware(model, activeDeviceBuild?.id)
      }
      const flashCallbacks = {
        onStepChange: (idx, name, status) => {
          states[idx] = status
          setProgress((p) => (p ? { ...p, states: [...states] } : p))
        },
        onProgress: (step, current, total) => {
          setPercent((current / total) * 100)
        },
      }
      const bootAssets = fullImage ? null : {
        bootloaderData: await fetchFlashAsset(install.bootloader, `${install.name} bootloader`),
        partitionTableData: install.partitions
          ? await fetchFlashAsset(install.partitions, `${install.name} partition table`)
          : null,
        otadataData: await fetchFlashAsset('/firmware/sticky-boot-app0.bin', 'boot_app0'),
      }

      setProgress((p) => ({ ...p, status: null }))

      flasher = new CrossPointFlasher(serialPort, {
        baudrate: install.baudrate,
        expectedChip: MODEL_CHIPS[model],
        deviceName: install.name,
        resetAfterReconnect: install.resetAfterReconnect,
      })
      if (fullImage) {
        await flasher.flashMergedImage(firmware, flashCallbacks)
      } else {
        await flasher.repairBootRegion(CROSSPOINT_PARTITION_TABLE, {
          ...bootAssets,
          bootloaderOffset: install.bootloaderOffset,
          firmwareData: firmware,
          flashSize: install.flashSize,
          flashMode: install.flashMode,
          flashFreq: install.flashFreq,
          ...flashCallbacks,
        })
      }

      trackFirmwareFlash(analyticsDetails)

      setProgress((p) => ({ ...p, status: { kind: 'ok', text: 'Firmware installed. Follow the restart steps below.' } }))
    } catch (err) {
      try { await flasher?.disconnect(true) } catch {}
      setProgress((p) => ({ ...p, status: { kind: 'err', text: err.message } }))
    }

    setRunning(false)
  }

  // Per-device visibility. Betas hide via their own hiddenDevices list (x3/x4);
  // the fixed release buttons hide via the release-visibility config keyed by
  // action id (stable/nightly on any device, stock on x3/x4).
  const visibleBetas = betaBuilds.filter((b) => !(b.hiddenDevices || []).includes(model))
  const isReleaseHidden = (key) => (releaseVisibility.hidden?.[key] || []).includes(model)

  // RC asset covering the selected device, when the admin-gated RC channel is
  // on and the device isn't individually hidden. The worker maps prerelease
  // assets to device ids by filename prefix.
  const rcHidden = (id) => (rc.hiddenDevices || []).includes(id)
  const rcAsset =
    rc.enabled && rc.release && !rcHidden(model)
      ? rc.release.assets.find((a) => a.devices.includes(model)) || null
      : null

  const selectedBeta = fw?.startsWith('beta-') ? betaBuilds.find((b) => `beta-${b.id}` === fw) : null
  const selectedDeviceBuild = fw?.startsWith('device-')
    ? deviceBuilds.find((b) => `device-${b.id}` === fw)
    : null

  const showNightly = !visibilityLoading && !isReleaseHidden('nightly') &&
    (!DEVICE_BUILD_MODELS.includes(model) || nightly.enabled)
  const hasFactoryFirmware = XTEINK_PRO_MODELS.has(model) ||
    (!DEVICE_BUILD_MODELS.includes(model) && (!isReleaseHidden('stock-en') || !isReleaseHidden('stock-ch')))
  const testBuilds = [
    showNightly && { id: 'nightly', title: 'CrossPoint Nightly', channel: 'Nightly', available: nightly.enabled },
    rcAsset && { id: 'rc', title: `CrossPoint ${rc.release.tag}`, channel: 'Release candidate', available: true },
    ...(DEVICE_BUILD_MODELS.includes(model)
      ? deviceBuilds.slice().reverse().map((b) => ({ id: `device-${b.id}`, title: b.name, channel: 'Beta', available: true }))
      : visibleBetas.map((b) => ({ id: `beta-${b.id}`, title: betaLabel(b), channel: 'Beta', available: true }))),
  ].filter(Boolean)

  // Stable unavailable for this device (admin hid it, or it ships no asset for
  // it): the admin-picked beta, else the release candidate, else the newest
  // beta (hidden stable only) takes the recommended slot and default
  // selection instead of the "unavailable" note. Waits for the RC and beta
  // lists so the default isn't committed before the admin pick can apply.
  const buildsLoading = DEVICE_BUILD_MODELS.includes(model) ? deviceBuildList.model !== model : betasLoading
  const recommendedBuild = visibilityLoading || rcLoading || buildsLoading
    ? null
    : pickRecommendedBuild({
        stableHidden: isReleaseHidden('crosspoint'),
        stableMissing: !releaseLoading && !releaseError && !stableAvailable,
        builds: testBuilds,
        pickedBetaId: releaseVisibility.recommended?.[model],
      })
  const recommendedIsRc = recommendedBuild?.id === 'rc'
  // Only lift the recommended build out of "Other firmware" when its card
  // actually renders (not behind the release-error panel).
  const showRecommendedCard = !!recommendedBuild && !releaseLoading && !releaseError && !stableAvailable
  const otherBuilds = testBuilds.filter((b) => !(showRecommendedCard && b === recommendedBuild))

  useEffect(() => {
    if (recommendedBuild) setFw((current) => current || recommendedBuild.id)
  }, [model, recommendedBuild?.id])

  // Drop a selection the current device no longer offers (e.g. a build id
  // picked from the previous device's list before the new list loaded), so
  // step 3 never renders an empty panel.
  const offeredFw = [
    stableAvailable && 'crosspoint',
    ...testBuilds.map((b) => b.id),
    (XTEINK_PRO_MODELS.has(model) || (!DEVICE_BUILD_MODELS.includes(model) && !isReleaseHidden('stock-en'))) && 'stock-en',
    !DEVICE_BUILD_MODELS.includes(model) && !isReleaseHidden('stock-ch') && 'stock-ch',
    'custom',
  ].filter(Boolean)
  const offeredFwKey = offeredFw.join('|')
  useEffect(() => {
    if (running || visibilityLoading || !fw || offeredFw.includes(fw)) return
    selectFw(recommendedBuild?.id ?? (stableAvailable ? 'crosspoint' : null))
  }, [fw, offeredFwKey, running, visibilityLoading])

  return (
    <section id="flash-tools" className="relative py-12 sm:py-16">
      <div className="mx-auto max-w-3xl px-6">
        <h1 className="font-display text-4xl font-semibold tracking-tight text-balance text-stone-900 sm:text-5xl">
          Install CrossPoint
        </h1>
        <p className="mt-5 max-w-[58ch] text-lg/8 text-pretty text-stone-600">
          A few steps to better reading. Choose your reader and we will guide you through
          installing CrossPoint over USB.
        </p>
        <p className="mt-3 text-sm/6 text-stone-600">
          New to custom firmware?{' '}
          <Link to="/blog/custom-firmware-for-dummies" className="font-medium text-brand-700 underline underline-offset-2 hover:text-brand-800">
            Read the beginner’s guide
          </Link>.
        </p>

        {/* Browser check */}
        {!serialSupported && (
          <div className="mt-8 rounded-lg border border-amber-200 bg-amber-50/60 px-4 py-3 text-sm/6 text-amber-900">
            <span className="font-semibold">Open this page in Chrome or Edge on a computer to install over USB.</span>{' '}
            This browser cannot connect to your reader. You can still browse the installation options below.
          </div>
        )}

        <div className="mt-10 space-y-6">
          {/* Step 1: Device */}
          <div>
            <div className="flex items-center gap-2.5">
              <StepBadge n={1} active={!!model} />
              <h2 id="device-step" className="text-base font-semibold text-stone-900">Choose your device</h2>
            </div>
            <h3 id="brand-label" className="mt-4 text-xs font-semibold uppercase tracking-wide text-stone-500">Brand</h3>
            <fieldset
              aria-labelledby="brand-label"
              disabled={running}
              className="mt-2 grid grid-cols-3 gap-3 sm:grid-cols-4"
            >
              {BRANDS.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => selectBrand(b.id)}
                  aria-pressed={brand === b.id}
                  className={`${cardClass(brand === b.id)} flex min-w-0 flex-col items-center gap-2 disabled:opacity-60`}
                >
                  <span className="flex h-8 items-center">
                    <img src={b.logo} alt="" className={`${b.logoClass || 'h-8'} max-w-full rounded-none object-contain`} />
                  </span>
                  <span className="text-sm font-semibold text-stone-900">{b.name}</span>
                </button>
              ))}
            </fieldset>
            {brand && (
              <>
              <h3 id="device-label" className="mt-5 text-xs font-semibold uppercase tracking-wide text-stone-500">Device</h3>
              <fieldset
                id="device-picker"
                aria-labelledby="device-label"
                disabled={running}
                className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3"
              >
                {MODELS.filter((m) => brandOf(m.id)?.id === brand).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => selectModel(m.id)}
                    aria-pressed={model === m.id}
                    className={`${cardClass(model === m.id)} min-w-0 disabled:opacity-60`}
                  >
                    <span className="flex items-center gap-1.5">
                      <img src={brandOf(m.id).logo} alt="" className="h-4 max-w-6 shrink-0 rounded-none object-contain" />
                      <span className="min-w-0 break-words text-sm font-semibold leading-5 text-stone-900">{m.name}</span>
                    </span>
                    <span className="mt-1 block text-xs text-stone-600">{m.width} × {m.height}</span>
                  </button>
                ))}
              </fieldset>
              </>
            )}
          </div>

          {/* Step 2: Firmware */}
          {model && (
            <div>
              <div className="flex items-center gap-2.5">
                <StepBadge n={2} active={!!fw} />
                <h2 className="text-base font-semibold text-stone-900">Your CrossPoint release</h2>
              </div>
              <div className="mt-4" aria-live="polite">
                {releaseLoading || visibilityLoading || ((rcLoading || buildsLoading) && !stableAvailable) ? (
                  <p className="text-sm/6 text-stone-600">Checking the latest stable release…</p>
                ) : releaseError ? (
                  <div className="rounded-lg bg-amber-50 p-4 text-sm/6 text-amber-900">
                    <p>We could not load the latest release. Check your internet connection and try again.</p>
                    <button type="button" disabled={running} onClick={() => setReleaseRetry((n) => n + 1)} className="mt-2 min-h-11 font-semibold underline underline-offset-2">
                      Retry loading the release
                    </button>
                  </div>
                ) : stableAvailable ? (
                  <button type="button" disabled={running} onClick={() => selectFw('crosspoint')} aria-pressed={fw === 'crosspoint'} className={`${cardClass(fw === 'crosspoint')} w-full`}>
                    <span className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-stone-900">CrossPoint {crosspoint.tag}</span>
                      <span className="text-sm font-medium text-brand-700">Stable · Recommended</span>
                    </span>
                    <span className="mt-1 block text-sm/6 text-stone-600">The latest stable release for {MODELS.find((m) => m.id === model)?.name}. Ready for everyday reading.</span>
                  </button>
                ) : recommendedBuild ? (
                  <button type="button" disabled={running} onClick={() => selectFw(recommendedBuild.id)} aria-pressed={fw === recommendedBuild.id} className={`${cardClass(fw === recommendedBuild.id)} w-full`}>
                    <span className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-stone-900">{recommendedBuild.title}</span>
                      <span className="text-sm font-medium text-brand-700">{recommendedBuild.channel} · Recommended</span>
                    </span>
                    <span className="mt-1 block text-sm/6 text-stone-600">
                      {recommendedIsRc
                        ? `The latest release candidate for ${MODELS.find((m) => m.id === model)?.name}, recommended until a stable release is available.`
                        : `The recommended build for ${MODELS.find((m) => m.id === model)?.name} while a stable release is on hold.`}
                    </span>
                  </button>
                ) : (
                  <p className="text-sm/6 text-stone-600">A stable release is currently unavailable for this reader. Other available firmware is listed below.</p>
                )}
              </div>
              {(otherBuilds.length > 0 || hasFactoryFirmware) && (
                <fieldset disabled={running} className="mt-5">
                  <legend className="text-sm font-medium text-stone-700">Other firmware</legend>
                  <p className="mt-1 text-sm/6 text-stone-600">Try upcoming changes or restore your reader’s factory firmware.</p>
                  <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {otherBuilds.map((build) => (
                      <button
                        key={build.id}
                        type="button"
                        onClick={() => selectFw(build.id)}
                        aria-pressed={fw === build.id}
                        disabled={!build.available}
                        className={`${cardClass(fw === build.id)} min-w-0 disabled:opacity-60`}
                      >
                        <span className="block text-sm font-semibold text-stone-900">{build.title}</span>
                        <span className="mt-1 block text-xs text-amber-700">{build.channel}</span>
                        {!build.available && <span className="mt-1 block text-xs text-stone-600">{nightly.text === 'Loading...' ? 'Checking availability…' : 'Currently unavailable'}</span>}
                      </button>
                    ))}
                  {XTEINK_PRO_MODELS.has(model) && (
                    <button type="button" onClick={() => selectFw('stock-en')} aria-pressed={fw === 'stock-en'} className={cardClass(fw === 'stock-en')}>
                      <span className="block text-sm font-semibold text-stone-900">XTEINK Factory Firmware</span>
                      <span className="mt-1 block text-xs text-stone-600">Stock English</span>
                    </button>
                  )}
                  {!DEVICE_BUILD_MODELS.includes(model) && (!isReleaseHidden('stock-en') || !isReleaseHidden('stock-ch')) && (
                    <DropdownCard
                      active={fw === 'stock-en' || fw === 'stock-ch'}
                      title="XTEINK Factory Firmware"
                      sub="Stock"
                      subClass="text-stone-600"
                      value={fw === 'stock-en' || fw === 'stock-ch' ? fw : ''}
                      onSelect={selectFw}
                      options={[
                        !isReleaseHidden('stock-en') && { value: 'stock-en', label: 'Stock English' },
                        !isReleaseHidden('stock-ch') && { value: 'stock-ch', label: 'Stock Chinese' },
                      ].filter(Boolean)}
                    />
                  )}
                  </div>
                </fieldset>
              )}
              <details key={model} className="mt-5">
                <summary className="w-fit cursor-pointer py-2 text-sm font-medium text-stone-700 focus-visible:outline-2 focus-visible:outline-brand-600">Advanced options</summary>
                <p className="mt-1 text-sm/6 text-stone-600">Install a firmware .bin file from your computer.</p>
                <fieldset disabled={running} aria-label="Advanced firmware options" className="mt-4">
                  <button type="button" onClick={() => selectFw('custom')} aria-pressed={fw === 'custom'} className={cardClass(fw === 'custom')}>
                    <span className="block text-sm font-semibold text-stone-900">Custom .bin</span>
                    <span className="mt-1 block text-xs text-stone-600">Upload file</span>
                  </button>
                </fieldset>
              </details>
            </div>
          )}

          {/* Step 3: Flash */}
          {model && fw && (
            <div>
              <div className="flex items-center gap-2.5">
                <StepBadge n={3} active />
                <h2 className="text-base font-semibold text-stone-900">Connect and install</h2>
              </div>
              <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm/6 text-stone-700">
                <li>Connect your reader to this computer with a USB cable that supports data.</li>
                {APP_ONLY_INSTALLS[model] && <li>{APP_ONLY_INSTALLS[model].bootMode}</li>}
                {DEVICE_INSTALLS[model]?.note && <li className="font-medium">{DEVICE_INSTALLS[model].note}</li>}
                <li>Use the button below, choose your reader in the browser’s device picker, then select Connect. Installation will start.</li>
                <li>Keep the USB cable connected until installation finishes.</li>
              </ol>
              <div className="mt-4">
                <div className="rounded-sm bg-panel p-5 ring-1 ring-stone-200">
                  {/* CrossPoint panel */}
                  {fw === 'crosspoint' && (
                    <div>
                      <div className="text-sm font-semibold text-stone-900">CrossPoint Firmware</div>
                      <div className="mt-1 font-mono text-xs text-stone-600 tabular-nums">{crosspoint.text}</div>
                      <div className="mt-4 flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={() => runFlash('crosspoint')}
                          disabled={!serialSupported || running || !crosspoint.enabled}
                          className="inline-flex items-center justify-center rounded-md bg-brand-600 py-2 pr-4 pl-3 text-sm font-semibold text-white shadow-sm hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <BoltIcon />
                          Install CrossPoint via USB
                        </button>
                        {crosspoint.notesUrl && (
                          <a
                            href={crosspoint.notesUrl}
                            target="_blank"
                            rel="noopener"
                            className="text-sm font-medium text-brand-600 underline underline-offset-2 hover:text-brand-700"
                          >
                            Release Notes
                          </a>
                        )}
                        <span className="text-sm text-stone-600">About two minutes</span>
                      </div>
                    </div>
                  )}

                  {/* Nightly panel */}
                  {fw === 'nightly' && (
                    <div>
                      <div className="text-sm font-semibold text-stone-900">CrossPoint Nightly</div>
                      <div className="mt-1 font-mono text-xs text-stone-600 tabular-nums">{nightly.text}</div>
                      <div className="mt-4 flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={() => runFlash('nightly')}
                          disabled={!serialSupported || running || !nightly.enabled}
                          className="inline-flex items-center justify-center rounded-md bg-brand-600 py-2 pr-4 pl-3 text-sm font-semibold text-white shadow-sm hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <BoltIcon />
                          Flash Nightly
                        </button>
                      </div>
                      <p className="mt-2 text-xs text-stone-600">
                        Built from the latest master commit. If you are coming from Stock or
                        another firmware you may need to flash twice.
                      </p>

                      {/* Nightly Changelog */}
                      <div className="mt-5 border-t border-stone-200 pt-5">
                        <div className="flex items-center justify-between">
                          <div className="font-display text-sm font-semibold text-stone-700">What's in this build</div>
                          {changelog.status === 'loaded' && (
                            <span className="font-mono text-xs text-stone-600 tabular-nums">
                              {changelog.commits.length} commit{changelog.commits.length !== 1 ? 's' : ''}
                            </span>
                          )}
                        </div>
                        {summary && (
                          <div className="mt-3 rounded-lg bg-brand-50/60 px-4 py-3 text-sm/6 text-stone-700">{summary}</div>
                        )}
                        <ul
                          role="list"
                          className="-mx-2 mt-3 max-h-64 divide-y divide-stone-950/5 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                        >
                          {changelog.status === 'loaded' ? (
                            changelog.commits.map((c, i) => {
                              const msg = c.message
                                .split('\n')[0]
                                .replace(/^(feat|fix|chore|refactor|docs|style|test|perf|ci|build|revert)(\(.+?\))?:\s*/i, '')
                              const cleanMsg = msg.charAt(0).toUpperCase() + msg.slice(1)
                              // Squash merges end with "(#123)": the message links to the commit, the #123 to the PR.
                              const prMatch = cleanMsg.match(/\s*\(#(\d+)\)\s*$/)
                              const pr = prMatch?.[1]
                              const text = prMatch ? cleanMsg.slice(0, prMatch.index) : cleanMsg
                              const repoUrl = 'https://github.com/crosspoint-reader/crosspoint-reader'
                              const linkClass =
                                'rounded-sm hover:text-brand-700 hover:underline focus-visible:outline-2 focus-visible:outline-brand-500'
                              return (
                                <li key={c.hash || i} className="flex gap-3 px-2 py-2.5 text-sm">
                                  <div className="min-w-0 flex-1">
                                    <div className="text-stone-800">
                                      {c.hash ? (
                                        <a
                                          href={`${repoUrl}/commit/${c.hash}`}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          title={`Open commit ${c.hashShort || c.hash.slice(0, 7)} on GitHub`}
                                          className={linkClass}
                                        >
                                          {text}
                                        </a>
                                      ) : (
                                        text
                                      )}
                                      {pr && (
                                        <>
                                          {' '}
                                          <a
                                            href={`${repoUrl}/pull/${pr}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            title={`Open PR #${pr} on GitHub`}
                                            className={`text-stone-600 ${linkClass}`}
                                          >
                                            #{pr}
                                          </a>
                                        </>
                                      )}
                                    </div>
                                    <div className="mt-0.5 text-xs text-stone-600">{c.author}</div>
                                  </div>
                                  <span className="shrink-0 pt-0.5 text-xs text-stone-600 tabular-nums">
                                    {c.date ? relativeTime(c.date) : ''}
                                  </span>
                                </li>
                              )
                            })
                          ) : changelog.status === 'empty' ? (
                            <li className="px-2 py-2.5 text-sm text-stone-600">No changelog available</li>
                          ) : (
                            <li className="px-2 py-2.5 text-sm text-stone-600">Loading...</li>
                          )}
                        </ul>
                      </div>
                    </div>
                  )}

                  {/* RC panel */}
                  {fw === 'rc' && rcAsset && (
                    <div>
                      <div className="text-sm font-semibold text-stone-900">
                        CrossPoint {rc.release.tag} Release Candidate
                      </div>
                      <div className="mt-1 font-mono text-xs text-stone-600 tabular-nums">
                        <span className="text-amber-600">Version: {rc.release.version}</span> &middot;{' '}
                        {(rcAsset.size / 1024 / 1024).toFixed(1)} MB &middot; {fmtDate(rc.release.publishedAt)}
                      </div>
                      <div className="mt-4 flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={() => runFlash('rc')}
                          disabled={!serialSupported || running}
                          className="inline-flex items-center justify-center rounded-md bg-amber-700 py-2 pr-4 pl-3 text-sm font-semibold text-white shadow-sm hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <BoltIcon />
                          Flash {rc.release.tag} RC
                        </button>
                        {rc.release.notesUrl && (
                          <a
                            href={rc.release.notesUrl}
                            target="_blank"
                            rel="noopener"
                            className="text-sm font-medium text-brand-600 underline underline-offset-2 hover:text-brand-700"
                          >
                            Release Notes
                          </a>
                        )}
                      </div>
                      <p className="mt-2 text-xs text-stone-600">
                        Pre-release build for testing before the stable release. If you are coming
                        from Stock or another firmware you may need to flash twice for CrossPoint
                        to show up.
                      </p>
                    </div>
                  )}

                  {/* Stock panels */}
                  {(fw === 'stock-en' || fw === 'stock-ch') && (
                    <div>
                      <div className="text-sm font-semibold text-stone-900">
                        {fw === 'stock-en' ? 'XTEINK Factory Firmware (English)' : 'XTEINK Factory Firmware (Chinese)'}
                      </div>
                      <div className="mt-1 font-mono text-xs text-stone-600 tabular-nums">
                        {stock[fw === 'stock-en' ? 'en' : 'ch'].text}
                      </div>
                      <p className="mt-2 text-xs text-stone-600">
                        This is the manufacturer's factory firmware from XTEINK — it is not a
                        CrossPoint release. To install CrossPoint, go back and pick a CrossPoint
                        build instead.
                      </p>
                      <button
                        type="button"
                        onClick={() => runFlash(fw)}
                        disabled={!serialSupported || running || !stock[fw === 'stock-en' ? 'en' : 'ch'].enabled}
                        className="mt-4 inline-flex items-center justify-center rounded-md bg-stone-800 py-2 pr-4 pl-3 text-sm font-semibold text-white shadow-sm hover:bg-stone-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-800 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <BoltIcon />
                        {fw === 'stock-en' ? 'Flash English Firmware' : 'Flash Chinese Firmware'}
                      </button>
                    </div>
                  )}

                  {/* Beta panels */}
                  {selectedBeta && (
                    <div>
                      <div className="text-sm font-semibold text-stone-900">{betaTitle(selectedBeta)}</div>
                      <div className="mt-1 font-mono text-xs text-stone-600 tabular-nums">
                        {selectedBeta.version && (
                          <>
                            <span className="text-amber-600">Version: {selectedBeta.version}</span> &middot;{' '}
                          </>
                        )}
                        {(selectedBeta.firmwareSize / 1024 / 1024).toFixed(1)} MB &middot;{' '}
                        {fmtDate(
                          selectedBeta.binaryUpdatedAt ||
                            selectedBeta.updatedAt ||
                            selectedBeta.createdAt
                        )}
                      </div>
                      {selectedBeta.notes && (
                        <div
                          className={NOTES_PROSE}
                          dangerouslySetInnerHTML={{ __html: renderMarkdown(selectedBeta.notes) }}
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => runFlash(`beta-${selectedBeta.id}`)}
                        disabled={!serialSupported || running}
                        className="mt-4 inline-flex items-center justify-center rounded-md bg-amber-700 py-2 pr-4 pl-3 text-sm font-semibold text-white shadow-sm hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <BoltIcon />
                        Flash {betaLabel(selectedBeta)}
                      </button>
                      <p className="mt-2 text-xs text-stone-600">
                        If you are coming from Stock or another firmware you may need to flash
                        twice for CrossPoint to show up.
                      </p>
                    </div>
                  )}

                  {/* Device build panel (Sticky / M5Paper / LilyGo / X4 Pro) */}
                  {selectedDeviceBuild && (
                    <div>
                      <div className="text-sm font-semibold text-stone-900">{selectedDeviceBuild.name}</div>
                      <div className="mt-1 font-mono text-xs text-stone-600 tabular-nums">
                        {(selectedDeviceBuild.firmwareSize / 1024 / 1024).toFixed(1)} MB &middot;{' '}
                        {fmtDate(selectedDeviceBuild.uploadedAt)}
                      </div>
                      {selectedDeviceBuild.notes && (
                        <div
                          className={NOTES_PROSE}
                          dangerouslySetInnerHTML={{ __html: renderMarkdown(selectedDeviceBuild.notes) }}
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => runFlash(`device-${selectedDeviceBuild.id}`)}
                        disabled={!serialSupported || running}
                        className="mt-4 inline-flex items-center justify-center rounded-md bg-amber-700 py-2 pr-4 pl-3 text-sm font-semibold text-white shadow-sm hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <BoltIcon />
                        Flash {selectedDeviceBuild.name}
                      </button>
                      {DEVICE_INSTALLS[model]?.note && (
                        <p className="mt-3 text-sm font-semibold text-amber-700">{DEVICE_INSTALLS[model].note}</p>
                      )}
                      <p className="mt-2 text-xs text-stone-600">
                        Beta build for the {MODELS.find((m) => m.id === model)?.name}.{' '}
                        {APP_ONLY_INSTALLS[model]
                          ? 'Flashes the app partition only.'
                          : DEVICE_INSTALLS[model]
                            ? 'Writes the bootloader, partition table, and firmware.'
                            : 'Flashes to the OTA partition.'}
                      </p>
                    </div>
                  )}

                  {/* Custom panel */}
                  {fw === 'custom' && (
                    <div>
                      <div className="text-sm font-semibold text-stone-900">Custom Firmware</div>
                      <p className="mt-1 text-xs text-stone-600">
                        {APP_ONLY_INSTALLS[model]
                          ? 'Upload a firmware .bin. Flashes the app partition only; the bootloader and partition table are left untouched.'
                          : DEVICE_INSTALLS[model]
                            ? 'Upload a firmware .bin. Writes the full boot region (bootloader + partition table + firmware).'
                            : 'Upload a .bin file to flash to the OTA partition.'}
                      </p>
                      <div className="mt-4 flex flex-wrap gap-2">
                        <FileDropzone
                          aria-label="Choose firmware file"
                          accept=".bin"
                          disabled={running}
                          file={customFile}
                          placeholder="Choose or drop firmware file…"
                          dropLabel="Drop firmware file"
                          onChange={(e) => setCustomFile(e.target.files[0] || null)}
                          className="flex-1"
                        />
                        <button
                          type="button"
                          onClick={() => runFlash('custom')}
                          disabled={!serialSupported || running || !customFile}
                          className="shrink-0 rounded-md bg-stone-800 py-2 pr-4 pl-3 text-sm font-semibold text-white shadow-sm hover:bg-stone-700 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <BoltIcon className="mr-1.5 inline size-4 shrink-0 align-text-bottom" />
                          Flash
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
              {connectionIssue && (
                <div role="status" className="mt-4 rounded-lg bg-amber-50 p-4 text-sm/6 text-amber-900">
                  <p>{connectionIssue.message}</p>
                  {connectionIssue.detail && (
                    <details className="mt-2">
                      <summary className="cursor-pointer font-medium">Connection details</summary>
                      <p className="mt-1 break-words">{connectionIssue.detail}</p>
                    </details>
                  )}
                </div>
              )}
              <details open={!!connectionIssue} className="mt-4 text-sm/6 text-stone-700">
                <summary className="w-fit cursor-pointer py-2 font-medium underline underline-offset-2">My device isn’t listed</summary>
                <p className="mt-2">Check that your USB cable supports data, try another USB port, and close other flashing tools before trying again.</p>
                {['x3', 'x4', 'x4pro', 'x4c'].includes(model) && (
                  <p className="mt-3">
                    Some XTEINK readers have USB flashing disabled. If your reader still does not appear,{' '}
                    <Link to={`/unlock?device=${model}`} className="font-medium text-brand-700 underline underline-offset-2 hover:text-brand-800">see other ways to install CrossPoint</Link>.
                  </p>
                )}
              </details>
            </div>
          )}

          {/* Progress Card */}
          {progress && (
            <div ref={progressRef} className="scroll-mt-20 rounded-sm bg-panel p-6 ring-1 ring-stone-200">
              <h2 className="text-lg font-semibold tracking-tight text-stone-900">
                {progress.status?.kind === 'ok' ? 'Installation complete' : progress.status?.kind === 'err' ? 'Installation needs attention' : progress.title}
              </h2>
              <StepsList steps={progress.steps} states={progress.states} percent={percent} />
              {progress.status && (
                <div className="mt-4" role={progress.status.kind === 'err' ? 'alert' : 'status'}>
                  {progress.status.kind === 'info' && <p className="text-sm text-stone-600">{progress.status.text}</p>}
                  {progress.status.kind === 'ok' && (
                    <div className="rounded-lg bg-brand-50 px-4 py-3 text-sm/6 text-brand-700">{progress.status.text}</div>
                  )}
                  {progress.status.kind === 'err' && (
                    <div className="rounded-lg bg-red-50 px-4 py-3 text-sm/6 text-red-800">
                      <p className="font-semibold">Installation could not finish.</p>
                      <p className="mt-1 break-words">{progress.status.text}</p>
                      <button type="button" disabled={!serialSupported || running} onClick={() => runFlash(fw)} className="mt-3 min-h-11 font-semibold underline underline-offset-2">Try again</button>
                      {progress.status.repairUrl ? (
                        <a
                          href={progress.status.repairUrl}
                          className="mt-3 inline-flex items-center justify-center rounded-md bg-red-700 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-red-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700"
                        >
                          Open repair tool
                        </a>
                      ) : null}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Restart Instructions */}
          {restart && progress?.status?.kind === 'ok' && (
            <div className="rounded-xl bg-stone-100/70 p-5 ring-1 ring-stone-950/5">
              <h2 className="text-base font-semibold text-stone-900">Restart your reader</h2>
              {restart.text ? (
                // Non-Xteink full install: device-specific instructions from DEVICE_INSTALLS
                <p className="mt-2 text-sm/6 text-stone-700">{restart.text}</p>
              ) : restart.unplug ? (
                // X3 + CrossPoint/beta/custom: no serial reset, device must be power-cycled by unplugging USB
                <p className="mt-2 text-sm/6 text-stone-700">
                  Unplug and reconnect the USB cable. Don't press the Reset button.
                </p>
              ) : (
                // Default: hard reset happened on the serial side, user just needs to finish the power cycle
                <p className="mt-2 text-sm/6 text-stone-700">
                  Press the <strong className="text-stone-600">Reset</strong> button, then press and hold the power
                  button for 3-5 seconds.
                </p>
              )}
              {fw !== 'custom' && !fw?.startsWith('stock-') && (
                <div className="mt-4 border-t border-stone-200 pt-4">
                  {confirmed ? (
                    <p role="status" className="text-sm/6 text-brand-800">You’re ready to read. Welcome to CrossPoint!{' '}
                      <Link to="/docs" className="font-medium underline underline-offset-2">See how to add books and make it yours</Link>.
                    </p>
                  ) : (
                    <>
                      <p className="text-sm/6 text-stone-700">Wait for the CrossPoint home screen to appear on your reader.</p>
                      <button type="button" onClick={() => setConfirmed(true)} className="mt-3 min-h-11 rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600">CrossPoint started</button>
                      <details className="mt-3 text-sm/6 text-stone-700">
                        <summary className="w-fit cursor-pointer py-2 font-medium underline underline-offset-2">Something went wrong</summary>
                        <p className="mt-2">Try the restart steps above. If your reader returns to its previous firmware, you may need to install CrossPoint a second time.</p>
                        <Link to="/report-issue" className="mt-2 inline-block font-medium text-brand-700 underline underline-offset-2">Get help with your installation</Link>
                      </details>
                    </>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
        <p className="mt-12 text-sm/6 text-stone-600">
          <Link to="/debug" className="text-brand-700 underline underline-offset-2">Firmware Downloads &amp; Debugging Tools</Link>
        </p>
      </div>
    </section>
  )
}
