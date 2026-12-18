import { useEffect, useState } from 'react'
import { DEVICES, NO_PSRAM_DEVICE_IDS } from '../../lib/devices.ts'
import { Button } from '../../components/ui.jsx'
import DevicePicker, { BRANDS } from '../../components/DevicePicker.jsx'
import './font-wizard.css'

// Font setup wizard for /fonts, shown in place of the page content. Shown on every visit; step 1 is a required device pick:
// devices without PSRAM (X3/X4) are sent to the .cpfont Font Builder, every
// other device gets the raw-TTF walkthrough.

const TTF_SOURCES = [
  ['Google Fonts', 'https://fonts.google.com'],
  ['Font Squirrel', 'https://www.fontsquirrel.com'],
  ['Fontshare', 'https://www.fontshare.com'],
  ['The League of Moveable Type', 'https://www.theleagueofmoveabletype.com'],
]


const usesCpfont = (id) => NO_PSRAM_DEVICE_IDS.has(id)

const svgProps = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.75,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
}

function ArrowRight() {
  return (
    <svg width="16" height="16" {...svgProps}>
      <line x1="5" y1="12" x2="19" y2="12" />
      <polyline points="12 5 19 12 12 19" />
    </svg>
  )
}

function ArrowOut() {
  return (
    <svg width="13" height="13" {...svgProps}>
      <line x1="7" y1="17" x2="17" y2="7" />
      <polyline points="7 7 17 7 17 17" />
    </svg>
  )
}

function TreeRow({ file, className, children }) {
  return (
    <div className={`fw-tree-row ${className}`}>
      <svg className="fw-tree-icon" {...svgProps}>
        {file ? (
          <>
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
          </>
        ) : (
          <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z" />
        )}
      </svg>
      <span>{children}</span>
    </div>
  )
}

// Escape hatch for PSRAM devices: the Font Builder can still merge several
// families (e.g. Latin + CJK fallbacks) into one .cpfont family.
function BuilderNote({ onClose }) {
  return (
    <p className="fw-builder-note">
      Need to combine languages in a custom font?{' '}
      <button type="button" onClick={onClose} className="font-medium text-brand-600 hover:text-brand-700">
        Go to the Font Builder &rarr;
      </button>
    </p>
  )
}

// The built-in UI fonts draw at 8, 10 and 12 pt, so a .cpfont family used as
// the UI font has to ship those sizes; a TTF covers them from one file.
function BonusTip({ children }) {
  return (
    <p className="mt-5 border-t border-stone-300 pt-5 text-sm/6 text-stone-700">
      <strong className="text-stone-900">Bonus tip:</strong> You can also select a custom UI font
      now in <strong>Settings &rsaquo; Display &rsaquo; UI Font</strong>.{children}
    </p>
  )
}

export default function FontWizard({ open, onClose }) {
  const [deviceId, setDeviceId] = useState(null)
  const [step, setStep] = useState(0)
  const [brand, setBrand] = useState(null)

  const device = DEVICES.find((d) => d.id === deviceId)
  const cpfont = device && usesCpfont(device.id)
  // Device → Font Builder, or Device → Format → Download, copy and select.
  const stepCount = cpfont ? 2 : 3
  const last = step === stepCount - 1

  // Always reopen on the device step, at the top of the page.
  useEffect(() => {
    if (open) setStep(0)
    window.scrollTo(0, 0)
  }, [open])

  if (!open) return null

  function pickBrand(id) {
    setBrand(id)
    const models = BRANDS.find((b) => b.id === id).models
    // Single-device brands skip straight to that device.
    if (models.length === 1) pick(models[0])
  }

  function pick(id) {
    setDeviceId(id)
    setStep(1)
  }

  return (
    <section className="fw" aria-labelledby="fw-heading">
      <div className="fw-modal-shell">
        <section className="fw-modal-stage">
          {/* key restarts the enter animation on every step change */}
          <div className="fw-step-panel" key={`${cpfont ? 'c' : 't'}${step}`}>
            {step === 0 && (
              <>
                <h1 className="fw-step-heading" id="fw-heading">
                  Which device are you using?
                </h1>
                <p className="fw-step-lead">
                  The right font format depends on your reader. Pick it and we&rsquo;ll walk you
                  through the rest.
                </p>
                <DevicePicker brand={brand} model={deviceId} onBrand={pickBrand} onModel={pick} />
              </>
            )}

            {step === 1 && cpfont && (
              <>
                <h1 className="fw-step-heading" id="fw-heading">
                  Use .cpfont on your {device.name}.
                </h1>
                <div className="fw-detail-box">
                  <p className="fw-choice-desc" style={{ color: 'var(--ink)' }}>
                    Running CrossPoint on an X3 or X4? You should use our custom .cpfont format via
                    our Font Builder. Download a ready-made family, or convert your own TrueType or
                    OpenType fonts right in the browser.
                  </p>
                  <Button as="button" type="button" variant="primary" onClick={onClose}>
                    <span>Open the Font Builder</span>
                    <ArrowRight />
                  </Button>
                  <BonusTip>
                    {' '}
                    To use a font for the UI, build it with sizes <strong>8, 10 and 12</strong>{' '}
                    included, alongside your reading sizes.
                  </BonusTip>
                </div>
              </>
            )}

            {step === 1 && !cpfont && (
              <>
                <h1 className="fw-step-heading" id="fw-heading">
                  Use TTF fonts on your {device.name}.
                </h1>
                <div className="fw-detail-box">
                  <p className="fw-choice-desc" style={{ marginBottom: 0, color: 'var(--ink)' }}>
                    TTFs are much better than .cpfont on this device: they look crisper and render
                    at higher resolution. No conversion needed.
                  </p>
                  <div className="fw-specimen-row">
                    <div className="fw-specimen-item">
                      <span className="fw-specimen-label">Recommended · {device.name}</span>
                      <div className="fw-specimen-glyph">Literata Aa</div>
                      <span className="fw-specimen-note">RAW .TTF — CRISPER, HIGHER RESOLUTION</span>
                    </div>
                    <div className="fw-specimen-item">
                      <span className="fw-specimen-label">X3 / X4 only</span>
                      <div className="fw-specimen-glyph" style={{ color: 'var(--ink-muted)' }}>
                        Literata Aa
                      </div>
                      <span className="fw-specimen-note" style={{ color: 'var(--ink-muted)' }}>
                        .CPFONT — PRE-BUILT SIZES
                      </span>
                    </div>
                  </div>
                </div>
                <BuilderNote onClose={onClose} />
              </>
            )}

            {step === 2 && (
              <>
                <h1 className="fw-step-heading" id="fw-heading">
                  Add fonts to your {device.name}.
                </h1>
                <p className="fw-step-lead">Three things to do: download, copy, select.</p>
                <div className="fw-detail-box fw-install-step">
                  <h2 className="fw-choice-title">
                    1. Download your favourite fonts
                  </h2>
                  <p className="fw-choice-desc" style={{ color: 'var(--ink)' }}>
                    Get them from anywhere on the web. These are good places to start:
                  </p>
                  <div className="fw-sources">
                    {TTF_SOURCES.map(([name, href]) => (
                      <Button key={href} href={href} target="_blank" rel="noopener noreferrer">
                        <span>{name}</span>
                        <ArrowOut />
                      </Button>
                    ))}
                  </div>
                </div>
                <div className="fw-detail-box fw-install-step">
                  <h2 className="fw-choice-title">
                    2. Copy them to your device
                  </h2>
                  <ol className="list-decimal space-y-2 pl-5 text-sm/6 text-stone-900">
                    <li>Connect your reader&rsquo;s SD card to your computer.</li>
                    <li>
                      Open the <strong>/fonts</strong> folder on the card, or <strong>/.fonts</strong>{' '}
                      if you&rsquo;d rather keep it hidden. Create it if it isn&rsquo;t there yet.
                    </li>
                    <li>
                      Create a folder inside it named after the font. That folder name is what the
                      reader will call the font.
                    </li>
                    <li>
                      Drop each of the Regular, Bold and Italic styles into that folder. One regular
                      file is enough; the reader derives any styles that are missing.
                    </li>
                  </ol>
                  <div className="fw-folder-tree" role="region" aria-label="Example device folder structure">
                    <TreeRow className="fw-tree-root">/fonts</TreeRow>
                    <div className="fw-tree-branch">
                      <div className="fw-tree-node">
                        <TreeRow className="fw-tree-folder-name">Literata/</TreeRow>
                        <div className="fw-tree-branch">
                          {['Regular', 'Bold', 'Italic'].map((style) => (
                            <div className="fw-tree-node" key={style}>
                              <TreeRow file className="fw-tree-file-name">
                                Literata-{style}.ttf
                              </TreeRow>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                  <p className="mt-5 text-sm/6 text-stone-600">
                    TTFs have to be copied to the SD card: the Fonts tab in File Transfer only
                    accepts .cpfont files. Keep .cpfont and TTF files in separate folders, because a
                    .cpfont in the same folder takes priority.
                  </p>
                </div>
                <div className="fw-detail-box fw-install-step">
                  <h2 className="fw-choice-title">
                    3. Select the font on your reader
                  </h2>
                  <ol className="list-decimal space-y-2 pl-5 text-sm/6 text-stone-900">
                    <li>Put the SD card back in your reader. No restart needed.</li>
                    <li>
                      Go to <strong>Settings &rsaquo; Reader &rsaquo; Reader Font Family</strong>.
                    </li>
                    <li>
                      Choose your font. It&rsquo;s listed under the name of the folder you created,
                      for example <strong>Literata</strong>.
                    </li>
                  </ol>
                  <p className="mt-5 text-sm/6 text-stone-600">
                    OpenType .otf files work the same way, although compatibility varies between
                    fonts.
                  </p>
                  <BonusTip />
                </div>
                <BuilderNote onClose={onClose} />
              </>
            )}
          </div>
        </section>

        <footer className="fw-modal-footer">
          <div className="fw-footer-controls">
            <Button as="button" type="button" disabled={step === 0} onClick={() => setStep(step - 1)}>
              <svg width="15" height="15" {...svgProps}>
                <line x1="19" y1="12" x2="5" y2="12" />
                <polyline points="12 19 5 12 12 5" />
              </svg>
              <span>Back</span>
            </Button>
            <Button
              as="button"
              type="button"
              variant="primary"
              disabled={!device}
              onClick={() => (last ? onClose() : setStep(step + 1))}
            >
              <span>{last ? 'Done' : 'Next'}</span>
              <ArrowRight />
            </Button>
          </div>
        </footer>
      </div>
    </section>
  )
}
