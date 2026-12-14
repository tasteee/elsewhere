import '@tasteee/zest/tokens.css'
import { probeSteps, readLastProbe } from '../../lib/engine/probe.js'

const engine = document.getElementById('engine') as HTMLSelectElement
const tier = document.getElementById('tier') as HTMLSelectElement
const list = document.getElementById('steps') as HTMLOListElement
const last = document.getElementById('last-step') as HTMLParagraphElement
const previous = readLastProbe()
if (previous) {
  last.hidden = false
  last.textContent = previous
}

const update = () => {
  const rows = Object.entries(probeSteps).map(([id, step]) => {
    const url = new URL('./', location.href)
    url.search = new URLSearchParams({
      baseline: 'room',
      time: 'sunset',
      tier: tier.value,
      engine: engine.value,
      probe: id,
      shadows: String(step.shadows),
      post: String(step.post)
    }).toString()
    const link = document.createElement('a')
    link.href = url.href
    link.textContent = step.label
    const row = document.createElement('li')
    row.append(link)
    return row
  })
  list.replaceChildren(...rows)
}

engine.onchange = update
tier.onchange = update
update()
