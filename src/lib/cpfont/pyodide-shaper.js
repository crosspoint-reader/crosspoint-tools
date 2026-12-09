// Runs scripts/font-builder/shaping_blob.py (the firmware's own code, copied
// verbatim) under Pyodide, so browser builds get the same Indic shaping data
// as fontconvert_sdcard.py.
//
// Pyodide and fontTools (~13 MB) are self-hosted under public/pyodide/ and only
// fetched the first time a build actually shapes a script, then stay cached by
// the browser. Nothing goes to a third party.

import shapingBlobSource from '../../../scripts/font-builder/shaping_blob.py?raw'

// Pyodide 314.0.8 bundles fontTools 4.62.1, the version the firmware's
// requirements.txt asks for. To upgrade, copy the same files from
// https://cdn.jsdelivr.net/pyodide/v<version>/full/ into a new versioned
// folder (the version in the path is what makes the hard caching safe).
const PYODIDE_BASE = new URL('/pyodide/v314.0.8/', self.location.origin).href

let pyodidePromise = null

function loadPython(log) {
  if (!pyodidePromise) {
    pyodidePromise = (async () => {
      log('  Loading Python + fontTools for complex-script shaping (first time only)...')
      const { loadPyodide } = await import(/* @vite-ignore */ `${PYODIDE_BASE}pyodide.mjs`)
      const pyodide = await loadPyodide({ indexURL: PYODIDE_BASE })
      await pyodide.loadPackage('fonttools', { messageCallback: () => {} })
      pyodide.FS.writeFile('/home/pyodide/shaping_blob.py', shapingBlobSource)
      pyodide.runPython('import sys; sys.path.insert(0, "/home/pyodide")')
      return pyodide
    })().catch((error) => {
      pyodidePromise = null // a dropped download shouldn't break every later build
      throw new Error(`Could not load the complex-script shaper: ${error?.message || error}`)
    })
  }
  return pyodidePromise
}

// shaping_blob.build(): { renderBytes, layoutBytes, glyphCount }.
export async function pyodideShaper(fontBytes, scripts, log = () => {}) {
  const pyodide = await loadPython(log)
  const path = '/tmp/shaping-source.ttf'
  pyodide.FS.writeFile(path, fontBytes)
  const build = pyodide.pyimport('shaping_blob').build
  const scriptList = pyodide.toPy(scripts)
  let result = null
  try {
    result = build(path, scriptList)
    const [renderBytes, layoutBytes, glyphCount] = result.toJs()
    return { renderBytes, layoutBytes, glyphCount }
  } finally {
    result?.destroy()
    scriptList.destroy()
    build.destroy()
    pyodide.FS.unlink(path)
  }
}
