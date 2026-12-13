import * as T from 'three'

const notice = document.getElementById('notice')
const reason = document.getElementById('reason')
const retry = document.getElementById('retry')
retry.onclick = () => location.reload()

export const showProblem = message => {
  reason.textContent = message
  notice.hidden = false
}

export const createGraphics = isMobile => {
  const canvas = document.createElement('canvas')
  document.body.prepend(canvas)

  const smooth = canvas.getContext('webgl2', {
    antialias: true,
    powerPreference: 'default'
  })

  const context = smooth ?? canvas.getContext('webgl2',{antialias:false})
  if (!context) {
    showProblem('This browser couldn’t start WebGL 2. Open the island in Chrome with graphics acceleration enabled.')
    return null
  }

  const renderer = new T.WebGLRenderer({canvas,context})
  const budget = isMobile ? 1000000 : 3200000
  const maxRatio = Math.sqrt(budget/(innerWidth*innerHeight))
  const resolution = Math.max(1,Math.min(devicePixelRatio,1.5,maxRatio))
  renderer.setPixelRatio(resolution)
  renderer.setSize(innerWidth,innerHeight)
  renderer.shadowMap.enabled = !isMobile
  renderer.shadowMap.type = T.PCFSoftShadowMap
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1

  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault()
    showProblem('The 3D view paused. Waiting for the graphics connection to recover.')
  })

  canvas.addEventListener('webglcontextrestored', () => {
    notice.hidden = true
  })
  return renderer
}
