const STYLE_LABELS = ['Regular', 'Bold', 'Italic', 'Bold italic']

export function readPreviewStyles(buffer) {
  const view = new DataView(buffer)
  if (view.getUint16(8, true) !== 4 || !view.getUint8(12)) {
    throw new Error('Unsupported font preview format')
  }
  return Array.from({ length: view.getUint8(12) }, (_, index) => readStyle(view, 32 + index * 32))
}

function readStyle(view, toc) {
  const intervals = view.getUint32(toc + 24, true)
  const count = view.getUint32(toc + 4, true)
  const glyphs = intervals + count * 12
  const classEntries = view.getUint16(toc + 17, true) + view.getUint16(toc + 19, true)
  const matrixSize = view.getUint8(toc + 21) * view.getUint8(toc + 22)
  const bitmaps = glyphs + view.getUint32(toc + 8, true) * 16
    + classEntries * 3 + matrixSize + view.getUint8(toc + 23) * 8

  function lookup(codePoint) {
    let low = 0
    let high = count - 1
    while (low <= high) {
      const middle = (low + high) >>> 1
      const interval = intervals + middle * 12
      const start = view.getUint32(interval, true)
      if (codePoint < start) high = middle - 1
      else if (codePoint > view.getUint32(interval + 4, true)) low = middle + 1
      else {
        const index = view.getUint32(interval + 8, true) + codePoint - start
        const entry = glyphs + index * 16
        return {
          width: view.getUint8(entry), height: view.getUint8(entry + 1),
          advance: view.getUint16(entry + 2, true) / 16,
          left: view.getInt16(entry + 4, true), top: view.getInt16(entry + 6, true),
          bitmap: new Uint8Array(view.buffer, bitmaps + view.getUint32(entry + 12, true), view.getUint16(entry + 8, true)),
        }
      }
    }
    return null
  }

  return {
    label: STYLE_LABELS[view.getUint8(toc)],
    lookup,
    ascent: view.getInt16(toc + 13, true),
    descent: view.getInt16(toc + 15, true),
  }
}

export function paintSample(canvas, font, text) {
  const missing = new Set()
  const runs = []
  let pen = 0, left = 0, right = 0, above = font.ascent, below = -font.descent
  for (const char of text) {
    const glyph = font.lookup(char.codePointAt(0))
    const x = Math.round(pen)
    if (glyph) {
      runs.push({ glyph, x: x + glyph.left })
      left = Math.min(left, x + glyph.left)
      right = Math.max(right, x + glyph.left + glyph.width)
      above = Math.max(above, glyph.top)
      below = Math.max(below, glyph.height - glyph.top)
      pen += glyph.advance
    } else {
      missing.add('U+' + char.codePointAt(0).toString(16).toUpperCase().padStart(4, '0'))
      runs.push({ glyph: null, x })
      pen += 12
    }
  }
  canvas.width = Math.max(1, Math.ceil(Math.max(right, pen) - left))
  canvas.height = Math.max(12, above + below)
  const ctx = canvas.getContext('2d')
  for (const { glyph, x } of runs) {
    if (!glyph) {
      ctx.strokeStyle = '#78716c'
      ctx.strokeRect(x - left + 0.5, above - 10.5, 8, 10)
      continue
    }
    for (let pixel = 0; pixel < glyph.width * glyph.height; pixel++) {
      const level = (glyph.bitmap[pixel >> 2] >> (6 - 2 * (pixel % 4))) & 3
      if (!level) continue
      ctx.fillStyle = ['transparent', '#aaa', '#555', '#000'][level]
      ctx.fillRect(x - left + pixel % glyph.width, above - glyph.top + Math.floor(pixel / glyph.width), 1, 1)
    }
  }
  return [...missing]
}
