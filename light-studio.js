import './zest/elements/z-slider.js'
import './zest/elements/z-color-picker.js'
import {drawIcon} from './icons.js'
import {createAnchorEditor} from './lighting/anchor-editor.js'
import {lightKinds,lightKindIds} from './lights.js'

const get = id => document.getElementById(id)

const palette = [
  {name:'Warm',color:'#ffd29d'},
  {name:'Soft',color:'#fff4e6'},
  {name:'Daylight',color:'#e6f2ff'},
  {name:'Amber',color:'#ff9f43'},
  {name:'Rose',color:'#ff5cad'},
  {name:'Violet',color:'#a86bff'},
  {name:'Teal',color:'#4de2d8'}
]

const schedules = {off:'Off',night:'Night',always:'On'}
const sliders = [
  {id:'lightStrength',property:'intensity',max:3},
  {id:'lightGlow',property:'glow',max:2}
]

const makeButton = (label,kind = 'ghost') => {
  const button = document.createElement('z-button')
  button.textContent = label
  button.setAttribute('size','sm')
  button.setAttribute('kind',kind)
  return button
}

export const createLightStudio = game => {
  const panel = get('panel')
  const selection = get('sizing')
  const studio = get('lightStudio')
  const origin = get('lightOrigin')
  const mode = get('lightMode')
  const appearance = get('lightAppearance')
  const night = get('nightPreview')
  const fixture = get('fixtureMenu')
  const colorRow = get('lightPalette')
  const scheduleButtons = studio.querySelectorAll('[data-schedule]')
  const swatches = new Map()
  let record = null
  let view = 'selection'
  let isNightPreview = false
  let pending = null

  const getLight = () => record ? game.lights.getLight(record) : null

  const displaySlider = (slider,value) => {
    const label = Math.round(value/slider.max*100)+'%'
    get(slider.id+'Value').textContent = label
  }

  const sync = () => {
    const light = getLight()
    mode.hidden = !light
    if (!light) return
    const label = schedules[light.schedule] ?? schedules.off
    get('lightSummary').textContent = 'Light: '+label
    mode.style.setProperty('--light-color',light.color)
    mode.classList.toggle('isOff',light.schedule === 'off')

    const isOff = light.schedule === 'off'
    appearance.inert = isOff
    appearance.classList.toggle('isOff',isOff)
    for (const button of scheduleButtons) {
      const isCurrent = button.dataset.schedule === light.schedule
      button.setAttribute('aria-pressed',String(isCurrent))
    }
    const color = light.color.toLowerCase()
    for (const [hex,button] of swatches) button.setAttribute('aria-pressed',String(hex === color))
    const hasCustom = !swatches.has(color)
    customTrigger.setAttribute('aria-pressed',String(hasCustom))
    customTrigger.style.setProperty('--custom-color',color)
    if (!custom.isOpen) custom.value = color

    const usesLowGlow = light.kind === 'screen' || light.kind === 'ring'
    const glow = light.glow ?? (usesLowGlow ? .32 : .8)
    const values = {intensity:light.intensity,glow}
    for (const slider of sliders) {
      const value = values[slider.property]
      get(slider.id).value = value
      displaySlider(slider,value)
    }
    const kind = lightKinds[light.kind] ?? lightKinds.lamp
    get('lightKind').querySelector('span:not([slot])').textContent = kind.label
    get('resetAnchor').hidden = !light.anchor
  }

  const commitPreview = () => {
    if (!pending) return
    const edit = pending
    pending = null
    game.remember(edit.record,edit.before)
    sync()
  }

  const preview = (property,value) => {
    if (!record || game.isUnavailable()) return
    if (pending?.property !== property) commitPreview()
    const light = getLight()
    if (!pending && light[property] === value) return
    if (!pending) pending = {record,before:record.light,property}
    game.lights.edit(record,{[property]:value})
    sync()
  }

  const change = (property,value) => {
    commitPreview()
    if (!record || game.isUnavailable()) return
    const light = getLight()
    if (light[property] === value) return
    const before = record.light
    game.lights.edit(record,{[property]:value})
    game.remember(record,before)
    sync()
  }

  const setNight = enabled => {
    if (isNightPreview === enabled) return
    isNightPreview = enabled
    night.setAttribute('aria-pressed',String(enabled))
    game.previewNight(enabled)
  }

  const editor = createAnchorEditor({
    camera:game.camera,marker:get('lightAnchorHandle'),
    getObject:() => record ? game.objects.get(record.uid) : null,
    getLight,
    isOpen:() => view === 'origin' && !panel.hidden,
    preview:anchor => game.lights.edit(record,{anchor}),
    commit:anchor => change('anchor',anchor)
  })

  const setView = next => {
    if (view === 'origin') editor.cancel()
    commitPreview()
    view = next
    custom.isOpen = false
    fixture.isOpen = false
    const isSelected = Boolean(record)
    selection.hidden = !isSelected || next !== 'selection'
    studio.hidden = next !== 'studio'
    origin.hidden = next !== 'origin'
    mode.setAttribute('aria-expanded',String(next !== 'selection'))
    panel.dataset.inspector = isSelected ? next : ''
    if (next === 'selection') setNight(false)
    editor.update()
  }

  const select = next => {
    if (next !== record) {
      setView('selection')
      record = next
      setView('selection')
    }
    get('lightBackName').textContent = '‹ '+(record?.asset.name ?? 'Light')
    sync()
  }

  const addSwatches = () => {
    for (const preset of palette) {
      const button = makeButton('', 'solid')
      button.className = 'light-swatch'
      button.setAttribute('is-icon','')
      button.setAttribute('aria-label',preset.name+' '+preset.color.toUpperCase())
      button.title = preset.name
      button.style.setProperty('--swatch',preset.color)
      button.onclick = () => change('color',preset.color)
      colorRow.append(button)
      swatches.set(preset.color,button)
    }
  }

  addSwatches()
  const custom = document.createElement('z-color-picker')
  custom.formats = ['hex']
  custom.setAttribute('format','hex')
  custom.setAttribute('placement','top')
  custom.setAttribute('aria-label','Custom light color')
  const customTrigger = makeButton('+','solid')
  customTrigger.className = 'light-swatch light-custom'
  customTrigger.slot = 'trigger'
  customTrigger.setAttribute('is-icon','')
  customTrigger.setAttribute('aria-label','Custom light color')
  custom.append(customTrigger)
  colorRow.append(custom)
  custom.addEventListener('input',event => preview('color',event.detail.value))
  custom.addEventListener('change',event => {
    preview('color',event.detail.value)
    commitPreview()
  })
  custom.addEventListener('toggle',event => {
    if (!event.detail.open) commitPreview()
  })

  const addFixtureOptions = () => {
    const options = get('fixtureOptions')
    for (const kind of lightKindIds) {
      const button = makeButton(lightKinds[kind].label)
      button.onclick = () => {
        change('kind',kind)
        fixture.isOpen = false
      }
      options.append(button)
    }
    const kindButton = get('lightKind')
    const name = document.createElement('span')
    const lead = document.createElement('span')
    lead.slot = 'start'
    drawIcon(lead,'Fixture')
    const end = document.createElement('span')
    end.slot = 'end'
    end.textContent = '▾'
    end.setAttribute('aria-hidden','true')
    kindButton.append(lead,name,end)
  }

  addFixtureOptions()
  drawIcon(night,'Moon')
  for (const button of scheduleButtons) button.onclick = () => change('schedule',button.dataset.schedule)
  mode.onclick = () => { if (getLight() && !game.isUnavailable()) setView('studio') }
  get('lightBack').onclick = () => {
    setView('selection')
    mode.focus({preventScroll:true})
  }
  night.onclick = () => setNight(!isNightPreview)
  get('editAnchor').onclick = () => { if (!game.isUnavailable()) setView('origin') }
  get('doneAnchor').onclick = () => {
    setView('studio')
    get('editAnchor').focus({preventScroll:true})
  }
  get('resetAnchor').onclick = () => {
    editor.cancel()
    change('anchor',undefined)
    get('doneAnchor').focus({preventScroll:true})
  }
  for (const slider of sliders) {
    const control = get(slider.id)
    control.addEventListener('input',event => preview(slider.property,event.detail.value))
    control.addEventListener('change',event => {
      preview(slider.property,event.detail.value)
      commitPreview()
    })
    control.addEventListener('focusout',commitPreview)
    control.addEventListener('pointercancel',commitPreview)
  }

  return {select,sync,update:editor.update,isEditingOrigin:() => view === 'origin'}
}
