// Complex-script (Indic) shaping section, the JS side of
// scripts/font-builder/shaping_blob.py.
//
// The firmware shapes Indic runs on the device and needs, per style, a bitmap
// for every glyph GSUB can produce (conjuncts, reph, below-base forms — most
// have no codepoint) plus a small layout font with the GSUB/GPOS tables. The
// subsetting and table compilation stay in Python (fontTools); in the browser
// that runs under Pyodide (pyodide-shaper.js). This module holds the parts the
// builder needs without Python: which scripts a build asks for, and packing
// the trailing section.

// Mirrors GLYPH_TOKEN_BASE in shaping_blob.py / lib/EpdFont/ShapingTokens.h.
export const GLYPH_TOKEN_BASE = 0xf0000

// Mirrors the flash slot size in shaping_blob.py (FLASH_SLOT_BYTES).
export const FLASH_SLOT_BYTES = 128 * 1024

const SECTION_VERSION = 2
const SECTION_HEADER_SIZE = 20 // magic(4) version(2) reserved(2) ppem26_6(4) blobLength(4) blobHash(4)

// Mirrors shaping_blob.SCRIPTS: first codepoint of the script's block, and its
// letter KA (a font that maps it draws the script). Order matters: it is the
// order shaping_blob.scripts_in_intervals returns.
export const SCRIPTS = {
  devanagari: { first: 0x0900, probe: 0x0915 },
  bengali: { first: 0x0980, probe: 0x0995 },
  gurmukhi: { first: 0x0a00, probe: 0x0a15 },
  gujarati: { first: 0x0a80, probe: 0x0a95 },
  oriya: { first: 0x0b00, probe: 0x0b15 },
  tamil: { first: 0x0b80, probe: 0x0b95 },
  telugu: { first: 0x0c00, probe: 0x0c15 },
  kannada: { first: 0x0c80, probe: 0x0c95 },
  malayalam: { first: 0x0d00, probe: 0x0d15 },
  sinhala: { first: 0x0d80, probe: 0x0d9a },
}

// Mirrors shaping_blob.SHARED_INTERVALS: dandas, ZWNJ/ZWJ and the dotted circle.
export const SHARED_INTERVALS = [[0x0964, 0x0965], [0x200c, 0x200d], [0x25cc, 0x25cc]]

// Names of the SCRIPTS whose letter KA the intervals include, in SCRIPTS order.
export function scriptsInIntervals(intervals) {
  return Object.keys(SCRIPTS).filter((name) => {
    const { probe } = SCRIPTS[name]
    return intervals.some(([start, end]) => start <= probe && probe <= end)
  })
}

function fnv1a32(bytes) {
  let hash = 0x811c9dc5
  for (const byte of bytes) hash = Math.imul(hash ^ byte, 16777619) >>> 0
  return hash
}

// shaping_blob.pack_section: the per-style section, header then layout font.
// ppem26_6 matches what the glyphs were rendered at: size pt at 150 DPI, 26.6.
export function packShapingSection(size, layoutBytes) {
  const ppem26_6 = Math.floor((size * 150 * 64 + 36) / 72)
  const out = new Uint8Array(SECTION_HEADER_SIZE + layoutBytes.byteLength)
  const view = new DataView(out.buffer)
  out.set([0x43, 0x50, 0x53, 0x48], 0) // "CPSH"
  view.setUint16(4, SECTION_VERSION, true)
  view.setUint32(8, ppem26_6, true)
  view.setUint32(12, layoutBytes.byteLength, true)
  view.setUint32(16, fnv1a32(layoutBytes), true)
  out.set(layoutBytes, SECTION_HEADER_SIZE)
  return out
}
