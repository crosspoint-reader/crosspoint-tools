import { useEffect, useRef, useState } from 'react'
import { paintSample, readRegularStyle } from '../../lib/cpfont/preview.js'

export default function FontPreview({ file, sample, onSampleChange }) {
  const canvas = useRef(null)
  const [font, setFont] = useState(null)
  const [error, setError] = useState(false)
  const [missing, setMissing] = useState([])

  useEffect(() => {
    let active = true
    file.blob.arrayBuffer().then((buffer) => {
      if (active) setFont(readRegularStyle(buffer))
    }).catch(() => { if (active) setError(true) })
    return () => { active = false }
  }, [file])

  useEffect(() => {
    if (font) setMissing(paintSample(canvas.current, font, sample))
  }, [font, sample])

  return (
    <section className="mt-4 rounded-xl border border-stone-200 bg-stone-50 p-4">
      <h4 className="font-display font-semibold">Regular preview · {file.filename}</h4>
      <label className="mt-3 block text-sm text-stone-600">
        Sample text
        <input className="mt-1 block w-full rounded-md border border-stone-300 bg-white px-3 py-2"
          value={sample} maxLength={80} onChange={(event) => onSampleChange(event.target.value)} />
      </label>
      <div className="mt-3 overflow-x-auto rounded-md border border-stone-200 bg-white p-4">
        {error ? <p role="alert">Could not read this font.</p> : font ?
          <canvas ref={canvas} role="img" aria-label={'Regular glyph preview: ' + sample} className="block max-w-none" /> :
          <p>Loading preview…</p>}
      </div>
      {missing.length > 0 && <p role="status" className="mt-2 break-words text-xs text-stone-600">
        Missing glyphs: {missing.join(', ')}
      </p>}
    </section>
  )
}
