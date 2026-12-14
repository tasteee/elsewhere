// Which graphics engine to ask for. WebGPU is the default; the
// renderer drops to WebGL2 by itself when WebGPU is missing.
// Choosing WebGL2 forces it, to compare the two on one device.

const engineKey = 'elsewhere-look-engine'

export const engineOrder = ['webgpu','webgl']

export const engineLabels = {
  webgpu:'WebGPU',
  webgl:'WebGL2'
}

export const readEngine = () => {
  const params = new URLSearchParams(location.search)
  const requested = params.get('engine')
  if (engineOrder.includes(requested)) return requested
  try {
    const saved = localStorage.getItem(engineKey)
    const isKnown = engineOrder.includes(saved)
    if (isKnown) return saved
    return 'webgpu'
  } catch (error) {
    console.warn('Storage is unavailable',error)
    return 'webgpu'
  }
}

export const saveEngine = engineId => {
  try {
    localStorage.setItem(engineKey,engineId)
  } catch (error) {
    console.warn('Storage is unavailable',error)
  }
}
