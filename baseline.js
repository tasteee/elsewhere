import {describeGpu} from './lighting/tiers.js'
import {isGraphicsLost} from './graphics.js'
import {baselineScenes,baselineTimes} from './baseline-scenes.js'

const walkDuration = 6000

const round = value => Math.round(value*10)/10

const summarizeFrames = frames => {
  if (!frames.length) return null
  const sorted = frames.slice().sort((first,second) => first-second)
  const total = sorted.reduce((sum,frame) => sum+frame,0)
  const percentile = share => round(sorted[Math.ceil(sorted.length*share)-1])
  return {samples:sorted.length,fps:round(sorted.length*1000/total),p50Ms:percentile(.5),p95Ms:percentile(.95),maxMs:round(sorted.at(-1))}
}

const makeElement = (tag,text) => {
  const element = document.createElement(tag)
  element.textContent = text
  return element
}

const makeLinks = choices => {
  const row = document.createElement('div')
  for (const choice of choices) {
    const url = new URL(location.href)
    if (choice.key === 'tier') url.hash = ''
    url.searchParams.set(choice.key,choice.value)
    const link = makeElement('a',choice.label)
    link.href = url.href
    row.append(link)
  }
  return row
}

const downloadReport = report => {
  const blob = new Blob([JSON.stringify(report,null,2)],{type:'application/json'})
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `elsewhere-${report.scene}-${report.time}-${report.tier}.json`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url),1000)
}

const makeControls = (baseline,startWalk,getReport,loseContext) => {
  const panel = document.createElement('details')
  panel.className = 'baseline-controls glass'
  const sceneLinks = Object.entries(baselineScenes).map(([value,label]) => ({key:'baseline',value,label}))
  const timeLinks = Object.keys(baselineTimes).map(value => ({key:'time',value,label:value}))
  const engineLinks = [{key:'engine',value:'webgpu',label:'WebGPU'},{key:'engine',value:'webgl',label:'WebGL2'}]
  const tierLinks = ['high','medium','low'].map(value => ({key:'tier',value,label:value}))
  const title = makeElement('summary',`${baselineScenes[baseline.name]} · ${baseline.time}`)
  const walk = makeElement('button','Run 6-second walk')
  walk.disabled = true
  walk.onclick = startWalk
  const download = makeElement('button','Download measurements')
  download.onclick = () => downloadReport(getReport())
  const capture = makeLinks([{key:'hud',value:'off',label:'Open clean frame'}])
  const status = makeElement('output','Loading scene')
  panel.append(title,makeLinks(sceneLinks),makeLinks(timeLinks),makeLinks(engineLinks),makeLinks(tierLinks),walk,download,capture,status)
  if (loseContext) {
    const loss = makeElement('button','Simulate WebGL2 loss')
    loss.onclick = loseContext
    panel.append(loss)
  }

  const probeLink = makeElement('a','Graphics probe')
  probeLink.href = './device-probe.html'
  panel.append(probeLink)
  document.body.append(panel)
  return {walk,status}
}

export const createBaselineSession = (baseline,graphics,softCorners,probe,getLighting) => {
  const stats = softCorners.stats
  const params = new URLSearchParams(location.search)
  const failures = []
  const frames = []
  let firstFrameMs = null
  let interactiveMs = null
  let settledMs = null
  let loadedAt = null
  let walkStart = null
  let walkFrames = null
  let lastFrame = null
  let lastStatus = -Infinity

  document.addEventListener('visibilitychange',() => {
    lastFrame = null
    if (walkStart === null || !document.hidden) return
    walkStart = null
    walkFrames = null
  })

  const device = {
    browser:navigator.userAgent,
    gpu:describeGpu(graphics.renderer),
    engine:graphics.backend,
    tier:graphics.tier,
    tierReason:graphics.reason,
    pixelRatio:graphics.renderer.getPixelRatio()
  }

  const getReport = () => ({
    scene:baseline.name,
    time:baseline.time,
    ...device,
    viewport:{width:innerWidth,height:innerHeight},
    probeOverrides:baseline.overrides,
    effects:{
      sunShadow:graphics.settings.usesShadows,
      lampShadowSize:graphics.settings.lampShadowSize,
      postChain:graphics.settings.usesComposer,
      selectiveBloom:graphics.tier === 'medium' && baseline.overrides.post && params.get('bloom') === 'on'
    },
    firstFrameMs,
    interactiveMs,
    settledMs,
    frames:summarizeFrames(frames),
    walk:summarizeFrames(walkFrames ?? []),
    bake:{...stats,milliseconds:round(stats.milliseconds),cachedMilliseconds:round(stats.cachedMilliseconds)},
    lighting:getLighting?.(),
    assetFailures:failures.slice(),
    graphicsLost:isGraphicsLost()
  })

  const startWalk = () => {
    if (settledMs === null || walkStart !== null) return
    walkFrames = []
    walkStart = performance.now()
  }

  const hideControls = params.get('hud') === 'off'
  const canTestLoss = Boolean(probe) && graphics.backend === 'WebGL2'
  const lossExtension = canTestLoss ? graphics.renderer.backend.gl.getExtension('WEBGL_lose_context') : null
  const loseContext = lossExtension ? () => lossExtension.loseContext() : null
  const controls = hideControls ? null : makeControls(baseline,startWalk,getReport,loseContext)
  const onModelsReady = () => { loadedAt = performance.now() }
  const onModelFailure = record => { failures.push(record.asset.model ?? record.asset.id) }

  const getWalkShare = now => {
    if (walkStart === null) return 0
    const elapsed = now-walkStart
    if (elapsed < walkDuration) return Math.max(0,elapsed/walkDuration)
    walkStart = null
    probe?.(`Walk finished on ${graphics.backend} · ${graphics.tier}`)
    return 0
  }

  const onFrame = time => {
    if (firstFrameMs === null) firstFrameMs = round(performance.now())
    const isLoaded = loadedAt !== null
    if (isLoaded && interactiveMs === null) interactiveMs = round(performance.now())
    const isQuiet = isLoaded && !softCorners.hasPendingBakes()
    if (isQuiet && settledMs === null) {
      settledMs = round(performance.now())
      probe?.(`Ready on ${graphics.backend} · ${graphics.tier}`)
    }
    const hasInterval = lastFrame !== null && time >= lastFrame && !document.hidden

    if (hasInterval && settledMs !== null) {
      const frame = time-lastFrame
      if (frames.length === 300) frames.shift()
      frames.push(frame)
      if (walkStart !== null && time >= walkStart && lastFrame >= walkStart) walkFrames.push(frame)
    }

    lastFrame = document.hidden ? null : time
    if (!controls) return
    const shouldUpdate = time-lastStatus >= 250
    if (!shouldUpdate) return
    lastStatus = time
    const canWalk = settledMs !== null && walkStart === null
    controls.walk.disabled = !canWalk
    const summary = summarizeFrames(frames)
    if (!summary) {
      controls.status.textContent = isLoaded ? 'Preparing baked shading…' : 'Loading scene…'
      return
    }
    const isWalking = walkStart !== null
    const status = isWalking ? 'Walking…' : `${summary.fps} fps · ${failures.length} model errors`
    if (controls.status.textContent !== status) controls.status.textContent = status
  }

  globalThis.elsewhereBaseline = {getReport,startWalk}
  return {getWalkShare,onModelsReady,onModelFailure,onFrame}
}
