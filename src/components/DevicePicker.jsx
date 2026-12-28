import { DEVICES } from '../lib/devices.ts'

// Shared brand → device picker (install page flasher, fonts setup wizard).
// Controlled: the parent owns `brand` and `model` and decides what a pick does.

export const BRANDS = [
  { id: 'xteink', name: 'XTEINK', logo: '/brands/xteink.png', models: ['x4', 'x4pro', 'x4c', 'x3'] },
  { id: 'm5stack', name: 'M5Stack', logo: '/brands/m5stack.png', models: ['m5paper', 'm5papers3', 'papermono'] },
  { id: 'seeed', name: 'Seeed', logo: '/brands/seeed.png', models: ['sticky'] },
  { id: 'lilygo', name: 'LilyGo', logo: '/brands/lilygo.png', models: ['lilygo'] },
  { id: 'cloudzao', name: 'Metalio', logo: '/brands/cloudzao.png', models: ['metalio', 'metalio_plus'] },
  { id: 'eego', name: 'EEGO', logo: '/brands/eego.png', logoClass: 'h-7', models: ['eego_a4'] },
  { id: 'boox', name: 'BOOX', logo: '/brands/boox.svg', logoClass: 'h-5', models: ['picco'] },
  { id: 'waveshare', name: 'Waveshare', logo: '/brands/waveshare.png', models: ['ws397'] },
  { id: 'onepage', name: 'OnePage', logo: '/brands/onepage-icon.png', models: ['onepage'] },
  { id: 'mindreset', name: 'MindReset', logo: '/brands/mindreset.svg', models: ['readpico'] },
]
export const brandOf = (modelId) => BRANDS.find((b) => b.models.includes(modelId))

export function cardClass(active) {
  return active
    ? 'group relative rounded-xl border-2 border-brand-600 bg-brand-50/40 p-4 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600'
    : 'group relative rounded-xl border-2 border-stone-200 bg-stone-50 p-4 text-left hover:border-stone-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600'
}

export default function DevicePicker({ brand, model, onBrand, onModel, disabled = false }) {
  return (
    <>
      <h3 id="brand-label" className="mt-4 text-xs font-semibold uppercase tracking-wide text-stone-500">Brand</h3>
      <fieldset
        aria-labelledby="brand-label"
        disabled={disabled}
        className="mt-2 grid grid-cols-3 gap-3 sm:grid-cols-4"
      >
        {BRANDS.map((b) => (
          <button
            key={b.id}
            type="button"
            onClick={() => onBrand(b.id)}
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
            disabled={disabled}
            className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3"
          >
            {DEVICES.filter((m) => brandOf(m.id)?.id === brand).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onModel(m.id)}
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
    </>
  )
}
