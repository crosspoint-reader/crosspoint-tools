const DEVICE_LABELS = {
  x3: 'Xteink X3',
  x4: 'Xteink X4',
  sticky: 'Seeed Sticky',
  m5paper: 'M5Paper v1.1',
  papermono: 'M5PaperMono',
  lilygo: 'LilyGo T5',
  metalio: 'Metalio E-INK4',
  metalio_plus: 'Metalio E-INK4 Plus',
  eego_a4: 'EEGO Reader A4',
  picco: 'BOOX Picco',
  ws397: 'Waveshare ePaper 3.97',
  onepage: 'OnePage Reader',
  readpico: 'MindReset Read Pico',
}

function cleanLabel(value) {
  return String(value || '')
    .replace(/[^a-zA-Z0-9._ -]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80)
}

export function buildFirmwareFlashEventName({ device, channel, version } = {}) {
  const deviceLabel = DEVICE_LABELS[device] || cleanLabel(device)
  if (!deviceLabel) return null

  const channelLabel = cleanLabel(channel)
  const versionLabel = cleanLabel(version)
  const firmwareLabel =
    channelLabel.toLowerCase() === versionLabel.toLowerCase()
      ? channelLabel
      : [channelLabel, versionLabel].filter(Boolean).join(' ')

  return `Firmware flashed ${deviceLabel}${firmwareLabel ? ` ${firmwareLabel}` : ''}`
}

// Fathom is deliberately optional: privacy tools and network policies may
// block it, and analytics must never interfere with a successful flash.
export function trackFirmwareFlash(details) {
  if (typeof window === 'undefined') return

  // Bump the site's own flash counter (feeds the "devices running CrossPoint"
  // stat) even when Fathom is blocked. The worker decides which channels
  // count, so just report what was flashed.
  try {
    fetch('/api/stats/flash', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ device: details?.device, channel: details?.channel }),
      keepalive: true,
    }).catch(() => {})
  } catch {
    // Analytics failures are intentionally ignored.
  }

  if (typeof window.fathom?.trackEvent !== 'function') return

  const eventName = buildFirmwareFlashEventName(details)
  if (!eventName) return

  try {
    window.fathom.trackEvent(eventName)
  } catch {
    // Analytics failures are intentionally ignored.
  }
}
