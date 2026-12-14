import * as T from 'three/webgpu'
import {buildItemIndex,clothingSlots,createAvatar,defaultUnderwear,getSource,getWornSlots,loadCatalog,optionalSlots,underwearPatterns} from './wardrobe.js'
import {createDefaultProfile,maxLookNameLength,maxSavedLooks,readProfile,writeProfile} from './profile.js'
import {drawIcon} from '../icons.js'
import '../zest/elements/z-button.js'
import '../zest/elements/z-tabs.js'
import '../zest/elements/z-slider.js'
import '../zest/elements/z-color-picker.js'
import '../zest/elements/z-color-swatch.js'
import '../zest/elements/z-input.js'
import '../zest/elements/z-dialog.js'
import '../zest/elements/z-alert-dialog.js'
import {createFittingCamera} from './fitting-camera.js'
import {createFittingEffects} from './fitting-effects.js'
import {eyeShapes,eyeTilt,shapeControls} from './shapes.js'

const tabs = [
  {id:'looks',label:'Looks'},
  {id:'face',label:'Face'},
  {id:'hair',label:'Hair'},
  {id:'body',label:'Body'},
  {id:'clothes',label:'Clothes'}
]

const lookSections = [{id:'presets',label:'Presets'},{id:'saved',label:'Saved'}]
const faceSections = [{id:'eyes',label:'Eyes'},{id:'features',label:'Features'},{id:'skin',label:'Skin'}]
const hairSections = [{id:'style',label:'Style'},{id:'fringe',label:'Fringe'},{id:'color',label:'Color'}]

const hairThumbnails = [
  'Hair_Bun','Hair_Bob','Hair_Waves','Hair_Straight','Hair_Ponytail','Hair_Low_Bun','Hair_Sweep','Hair_Bangs'
]

const clothingCategories = [
  {id:'dress',label:'Dresses'},
  {id:'hosiery',label:'Hosiery'},
  {id:'hat',label:'Hats'},
  {id:'top',label:'Tops'},
  {id:'bottom',label:'Bottoms'},
  {id:'feet',label:'Shoes'},
  {id:'hands',label:'Gloves'},
  {id:'accessory',label:'Extras'},
  {id:'underwear',label:'Underwear'}
]

const headAccessories = new Set(['Accessory_Star_Cap','Accessory_Pearl_Band'])

const skinTones = ['#ffe0c8','#ffd0b0','#ffbe98','#e9a77f','#c88a62','#a56a45','#7d4a2e','#55301f']
const hairColors = ['#2a2337','#34263d','#502932','#7c4038','#a8643c','#d9a86a','#f1dfa6','#dbd7f1','#efacce','#b94c6b','#6eaeef','#5bbd8a']
const eyeColors = ['#304eb1','#3288bd','#197e7f','#5aa469','#9e4631','#73549d','#ab395e','#3d3a3a']

const underwearColors = ['#f4b8cf','#ffffff','#2a2337','#2f3b63','#b8a4e3','#9fd6c2','#ffe08a','#e05a7a']
const patternLabels = {solid:'Solid',stripes:'Stripes',dots:'Dots',gingham:'Gingham'}
const underwearParts = [
  {key:'color',label:'Main'},
  {key:'accent',label:'Trim'}
]

const dyeColors = ['#151420','#faf7f3','#9496a3','#3a3444','#763147','#ec75aa','#b2a1e1','#4d6387','#83b5a3','#d7ae65']
const faceKeys = new Set(['FaceWidth','Chin'])
const drawerLevels = ['peek','normal','expanded']

const getChannelLabel = role => role.replaceAll('_',' ').replace(/([a-z0-9])([A-Z])/g,'$1 $2')

const createElement = (tag,className,text) => {
  const element = document.createElement(tag)
  if (className) element.className = className
  if (text) element.textContent = text
  return element
}

const createButton = (className,label,kind = 'ghost') => {
  const button = createElement('z-button',className,label)
  button.setAttribute('kind',kind)
  button.setAttribute('size','sm')
  return button
}

const createIconButton = (icon,label,className = '') => {
  const button = createButton(className)
  button.setAttribute('is-icon','')
  button.setAttribute('aria-label',label)
  button.title = label
  drawIcon(button,icon)
  return button
}

const buildInterface = () => {
  const root = createElement('div','fitting-room')
  root.hidden = true
  root.setAttribute('role','dialog')
  root.setAttribute('aria-label','Wardrobe')
  root.setAttribute('aria-modal','true')

  const stage = createElement('div','fitting-stage')
  const top = createElement('div','fitting-top')
  const back = createIconButton('Back','Back to the island','fitting-back-button')
  const history = createElement('div','pills fitting-history')
  const undo = createIconButton('Undo','Undo')
  const redo = createIconButton('Redo','Redo')
  const apply = createButton('fitting-apply','Done','solid')
  history.append(undo,redo)
  top.append(back,history,apply)

  const tools = createElement('div','fitting-stage-tools')
  const lighting = createIconButton('Studio light','Lighting: Studio Soft')
  const pose = createIconButton('Studio pose','Preview expression')
  const hat = createIconButton('Studio hat','Hide headwear')
  hat.hidden = true
  tools.append(lighting,pose,hat)

  const tray = createElement('div','fitting-tray')
  tray.dataset.level = 'normal'
  const grab = createButton('fitting-grab')
  grab.setAttribute('aria-label','Resize wardrobe drawer')
  grab.append(createElement('span','fitting-grab-mark'))
  const tabRow = createElement('z-tabs','fitting-tabs')
  tabRow.setAttribute('kind','pill')
  tabRow.setAttribute('aria-label','Wardrobe categories')
  const panel = createElement('div','fitting-panel')
  const status = createElement('div','fitting-status')
  status.setAttribute('role','status')
  status.hidden = true
  const session = createButton('','Wear for this session','soft')
  session.hidden = true
  tray.append(grab,tabRow,panel,status,session)

  const discard = createElement('z-alert-dialog')
  discard.heading = 'Discard unsaved changes?'
  discard.confirmLabel = 'Discard'
  discard.cancelLabel = 'Keep editing'
  discard.setAttribute('size','sm')
  discard.setAttribute('tone','danger')
  root.append(stage,top,tools,tray,discard)
  document.body.append(root)
  return {root,stage,top,back,status,tray,grab,tabRow,panel,undo,redo,apply,session,lighting,pose,hat,discard}
}

// Wardrobe sheets use five columns in catalog order.
const lookbookColumns = 5
const maxUndoSteps = 24

const createPickCard = (label,presetIndex,cropName) => {
  const card = createButton('fitting-look-card',null,'plain')
  card.dataset.column = String(presetIndex % lookbookColumns)
  card.dataset.row = String(Math.floor(presetIndex/lookbookColumns))
  card.dataset.crop = cropName
  const picture = createElement('span','fitting-look-picture')
  picture.setAttribute('aria-hidden','true')
  const name = createElement('span','fitting-look-name',label)
  card.append(picture,name)
  return card
}

const createEmptyCard = label => {
  const card = createButton('fitting-look-card isEmpty',null,'plain')
  const picture = createElement('span','fitting-look-picture')
  picture.setAttribute('aria-hidden','true')
  const name = createElement('span','fitting-look-name',label)
  card.append(picture,name)
  return card
}

export const createFittingRoom = game => {
  const ui = buildInterface()
  const scene = new T.Scene()
  scene.background = new T.Color('#e4e8f2')
  const camera = new T.PerspectiveCamera(28,1,.1,50)
  const turntable = new T.Group()
  scene.add(turntable)

  const hemisphere = new T.HemisphereLight('#ffffff','#c9cfe0',1.9)
  const key = new T.DirectionalLight('#fff3e0',2.4)
  key.position.set(2.4,3.6,3.2)
  const rim = new T.DirectionalLight('#cfe0ff',1.1)
  rim.position.set(-3,2.2,-2.6)
  scene.add(hemisphere,key,rim)

  const floorMaterial = new T.MeshBasicMaterial({color:'#d3d9e8'})
  const floor = new T.Mesh(new T.CircleGeometry(.62,48),floorMaterial)
  floor.rotation.x = -Math.PI/2
  floor.position.y = -.002
  scene.add(floor)

  let catalog = null
  let itemIndex = null
  let profile = null
  let avatar = null
  let activeTab = 'looks'
  let clothesCategory = 'dress'
  let isOpen = false
  let requestCount = 0
  let isLoading = false
  let isDirty = false
  let lastEdit = null
  let savedAppearance = null
  let sessionProfile = null
  let previousFocus = null
  const history = []
  const future = []
  let looksSection = 'presets'
  let faceSection = 'eyes'
  let hairSection = 'style'
  let dyeChannel = null
  let includesPresetAppearance = false
  let isHeadwearHidden = true
  let nameDialog = null
  let grabPoint = null

  const getFrame = () => {
    if (activeTab === 'face') return 'face'
    if (activeTab === 'hair') return 'hair'
    if (activeTab !== 'clothes') return 'body'
    if (clothesCategory === 'hat' || clothesCategory === 'accessory') return 'accessory'
    if (clothesCategory === 'hosiery') return 'bottom'
    if (clothesCategory === 'underwear') return 'bottom'
    return clothesCategory
  }

  const preview = createFittingCamera({
    stage:ui.stage,top:ui.top,tray:ui.tray,camera,turntable,getFrame
  })

  const effects = createFittingEffects({
    scene,floor:floorMaterial,fill:hemisphere,key,rim
  })

  const resize = () => preview.resize()

  const showStatus = text => {
    ui.status.textContent = text
    ui.status.hidden = !text
  }

  const getPresetIndex = presetId => catalog.presets.findIndex(preset => preset.id === presetId)

  const refreshActions = () => {
    ui.tabRow.inert = isLoading
    ui.panel.inert = isLoading
    ui.apply.isDisabled = isLoading
    ui.apply.textContent = isDirty ? 'Apply' : 'Done'
    ui.undo.isDisabled = isLoading || history.length === 0
    ui.redo.isDisabled = isLoading || future.length === 0
    ui.session.isDisabled = isLoading || !isDirty
    ui.pose.isDisabled = isLoading
  }

  const setLoading = value => {
    isLoading = value
    refreshActions()
  }

  const updateDirtyStatus = () => {
    isDirty = JSON.stringify(profile) !== savedAppearance
    showStatus('')
    refreshActions()
  }

  const recordEdit = () => {
    const snapshot = structuredClone(profile)
    const hasChanged = JSON.stringify(snapshot) !== JSON.stringify(lastEdit)
    if (!hasChanged) return
    history.push(lastEdit)
    future.length = 0
    const isHistoryFull = history.length > maxUndoSteps
    if (isHistoryFull) history.shift()
    lastEdit = snapshot
    updateDirtyStatus()
  }

  const applyProfile = () => {
    if (isLoading) return
    if (!isDirty) {
      close()
      return
    }
    const wasSaved = game.canSave && writeProfile(profile)
    if (!wasSaved) {
      ui.session.hidden = false
      showStatus('Could not save this look')
      return
    }
    sessionProfile = null
    const applied = structuredClone(profile.active)
    isDirty = false
    close(applied)
  }

  const applySession = () => {
    if (isLoading || !isDirty) return
    sessionProfile = structuredClone(profile)
    const applied = structuredClone(sessionProfile.active)
    isDirty = false
    close(applied)
  }

  const isLookSelected = preset => {
    const slots = getWornSlots(profile.active.slots)
    return clothingSlots.every(slot => {
      const wanted = preset.slots[slot] ?? null
      const current = slots[slot] ?? null
      return wanted === current
    })
  }

  const refreshSelection = () => {
    const worn = getWornSlots(profile.active.slots)
    const cards = ui.panel.querySelectorAll('.fitting-look-card')
    for (const card of cards) {
      const slot = card.dataset.slot
      if (!slot) continue
      const itemId = card.dataset.item
      const isLook = slot === 'look'
      const preset = isLook ? catalog.presets.find(item => item.id === itemId) : null
      const current = worn[slot] ?? ''
      const isSelected = isLook ? isLookSelected(preset) : current === itemId
      card.classList.toggle('isSelected',isSelected)
      card.setAttribute('aria-pressed',String(isSelected))
    }
  }

  const buildGroupTitle = text => createElement('div','fitting-group-title',text)

  const buildLookRow = () => {
    const row = createElement('div','fitting-looks')
    catalog.presets.forEach((preset,index) => {
      const card = createPickCard(preset.label,index,'look')
      card.dataset.slot = 'look'
      card.dataset.item = preset.id
      card.onclick = () => chooseLook(preset)
      row.append(card)
    })
    return row
  }

  const buildItemRow = (slot,cropName) => {
    const row = createElement('div','fitting-looks')
    const canBeEmpty = optionalSlots.includes(slot)
    if (canBeEmpty) {
      const none = createEmptyCard('∅ None')
      none.dataset.slot = slot
      none.dataset.item = ''
      none.onclick = () => chooseItem(slot,null)
      row.append(none)
    }
    for (const item of itemIndex[slot]) {
      const presetIndex = getPresetIndex(item.presetId)
      const card = createPickCard(item.label,presetIndex,cropName)
      const hairIndex = hairThumbnails.indexOf(item.id)
      if (hairIndex >= 0) card.style.setProperty('--hair-tile',String(hairIndex))
      card.dataset.slot = slot
      card.dataset.item = item.id
      card.onclick = () => chooseItem(slot,item.id)
      row.append(card)
    }
    return row
  }

  const buildColorInput = (hex,onPreview,onFinish) => {
    const picker = createElement('z-color-picker','fitting-custom-color')
    picker.value = hex
    picker.formats = ['hex']
    picker.setAttribute('format','hex')
    picker.setAttribute('placement','top')
    picker.setAttribute('aria-label','Custom color')
    const trigger = createButton('','Custom','soft')
    trigger.slot = 'trigger'
    picker.append(trigger)
    picker.addEventListener('input',event => onPreview(event.detail.value))
    picker.addEventListener('change',event => onFinish(event.detail.value))
    return picker
  }

  const paintPalette = (row,hex) => {
    for (const swatch of row.querySelectorAll('[data-color]')) {
      const isSelected = swatch.dataset.color === hex
      swatch.setAttribute('aria-pressed',String(isSelected))
    }
    const picker = row.querySelector('z-color-picker')
    if (picker.value !== hex) picker.value = hex
  }

  const getSwatchAt = event => {
    const target = document.elementFromPoint(event.clientX,event.clientY)
    return target?.closest('[data-color]')
  }

  const bindScrub = (row,previewColor,finishColor) => {
    let pointer = null
    let latest = null
    let didScrub = false
    const previewAt = event => {
      const swatch = getSwatchAt(event)
      const isSwatch = swatch && row.contains(swatch)
      if (!isSwatch) return
      const hex = swatch.dataset.color
      if (hex === latest) return
      latest = hex
      previewColor(hex)
    }
    row.onpointerdown = event => {
      const isSwatch = event.target.closest('[data-color]')
      if (!isSwatch || pointer !== null) return
      pointer = event.pointerId
      didScrub = true
      row.setPointerCapture(pointer)
      previewAt(event)
    }
    row.onpointermove = event => {
      if (pointer === event.pointerId) previewAt(event)
    }
    const finish = event => {
      if (pointer !== event.pointerId) return
      pointer = null
      if (latest) finishColor(latest)
      latest = null
    }
    row.onpointerup = finish
    row.onpointercancel = finish
    row.onlostpointercapture = finish
    row.onclick = event => {
      const swatch = event.target.closest('[data-color]')
      if (swatch && (!didScrub || event.detail === 0)) finishColor(swatch.dataset.color)
      didScrub = false
    }
  }

  const buildPalette = (colors,current,onPreview,onCommit) => {
    const row = createElement('div','fitting-palette fitting-swatches')
    const previewColor = hex => {
      onPreview(hex)
      paintPalette(row,hex)
    }
    const finishColor = hex => {
      previewColor(hex)
      onCommit()
    }
    for (const hex of colors) {
      const swatch = createButton('fitting-swatch',null,'solid')
      swatch.setAttribute('is-icon','')
      swatch.dataset.color = hex
      swatch.style.setProperty('--swatch',hex)
      swatch.setAttribute('aria-label',hex)
      row.append(swatch)
    }
    row.append(buildColorInput(current,previewColor,finishColor))
    paintPalette(row,current)
    bindScrub(row,previewColor,finishColor)
    return row
  }

  const buildAppearancePalette = (key,colors) => {
    const current = profile.active.colors[key]
    const previewColor = hex => {
      profile.active.colors[key] = hex
      avatar.setColors(profile.active.colors,key)
    }
    return buildPalette(colors,current,previewColor,recordEdit)
  }

  const setDye = (slot,itemId,role,hex) => {
    const dyes = profile.active.dyes
    dyes[slot] = dyes[slot] ?? {}
    dyes[slot][itemId] = dyes[slot][itemId] ?? {}
    dyes[slot][itemId][role] = hex
    avatar.setDyes(dyes,slot)
  }

  const resetDye = (slot,itemId) => {
    const dyes = profile.active.dyes
    if (dyes[slot]) delete dyes[slot][itemId]
    avatar.setDyes(dyes,slot)
    recordEdit()
    renderPanel()
  }

  const selectDye = (slot,role) => {
    dyeChannel = dyeChannel === role ? null : role
    if (dyeChannel) effects.flashDye(avatar,slot,role)
    renderPanel()
    const picked = [...ui.panel.querySelectorAll('[data-dye]')].find(button => button.dataset.dye === role)
    picked?.focus()
  }

  const buildDyeStrip = (slot,itemId,roles) => {
    const strip = createElement('div','fitting-strip fitting-dyes')
    for (const role of roles) {
      const button = createButton('fitting-dye-chip')
      const marker = createElement('z-color-swatch','fitting-dye-dot')
      marker.value = role.color
      marker.setAttribute('size','sm')
      marker.setAttribute('is-round','')
      marker.setAttribute('is-value-hidden','')
      marker.setAttribute('aria-hidden','true')
      button.append(marker,document.createTextNode(getChannelLabel(role.role)))
      button.dataset.dye = role.role
      button.setAttribute('aria-pressed',String(dyeChannel === role.role))
      button.onclick = () => selectDye(slot,role.role)
      strip.append(button)
    }
    const reset = createIconButton('Undo','Reset garment dyes')
    reset.onclick = () => resetDye(slot,itemId)
    strip.append(reset)
    return strip
  }

  const buildDyeEditor = (category,itemId,role) => {
    const wrap = createElement('div','fitting-colors')
    const back = createButton('fitting-dye-back',`← Back to ${category.label}`)
    back.onclick = () => selectDye(category.id,role.role)
    const previewColor = hex => {
      setDye(category.id,itemId,role.role,hex)
      const chip = ui.panel.querySelector('[data-dye][aria-pressed="true"]')
      const dot = chip?.querySelector('.fitting-dye-dot')
      if (dot) dot.value = hex
    }
    const colors = [...new Set([role.original,...dyeColors])]
    const palette = buildPalette(colors,role.color,previewColor,recordEdit)
    wrap.append(back,palette)
    return wrap
  }

  const getUnderwear = () => {
    const underwear = profile.active.underwear ?? {...defaultUnderwear}
    profile.active.underwear = underwear
    return underwear
  }

  const applyUnderwear = change => {
    const underwear = getUnderwear()
    Object.assign(underwear,change)
    avatar.setUnderwear(underwear)
  }

  const saveUnderwear = change => {
    applyUnderwear(change)
    recordEdit()
    renderPanel()
  }

  const buildPatternRow = () => {
    const row = createElement('div','fitting-palette')
    const current = getUnderwear().pattern
    for (const pattern of underwearPatterns) {
      const chip = createButton('fitting-pattern',patternLabels[pattern])
      const isCurrent = pattern === current
      chip.classList.toggle('isSelected',isCurrent)
      chip.setAttribute('aria-pressed',String(isCurrent))
      chip.onclick = () => saveUnderwear({pattern})
      row.append(chip)
    }
    return row
  }

  const buildUnderwearBlock = () => {
    const block = createElement('div','fitting-colors')
    block.append(buildPatternRow())
    for (const part of underwearParts) {
      const current = getUnderwear()[part.key]
      const previewColor = hex => applyUnderwear({[part.key]:hex})
      const palette = buildPalette(underwearColors,current,previewColor,recordEdit)
      block.append(buildGroupTitle(part.label),palette)
    }
    return block
  }

  const buildChoiceRow = (entries,selected,onSelect) => {
    const row = createElement('div','fitting-strip fitting-segments')
    for (const choice of entries) {
      const button = createButton('fitting-chip',choice.label)
      button.dataset.choice = choice.id
      button.setAttribute('aria-pressed',String(choice.id === selected))
      button.onclick = () => {
        onSelect(choice.id)
        const active = ui.panel.querySelector('.fitting-segments [aria-pressed="true"]')
        active?.focus({preventScroll:true})
      }
      row.append(button)
    }
    return row
  }

  const buildHairPanel = () => {
    const wrap = createElement('div','fitting-colors')
    const choices = buildChoiceRow(hairSections,hairSection,section => {
      hairSection = section
      renderPanel()
    })
    wrap.append(choices)
    if (hairSection === 'color') {
      wrap.append(buildAppearancePalette('hair',hairColors))
      return wrap
    }
    const slot = hairSection === 'style' ? 'hair' : 'fringe'
    wrap.append(buildItemRow(slot,'hair'))
    return wrap
  }

  const setShape = (key,value) => {
    profile.active.shapes[key] = value
    avatar.setShapes(profile.active.shapes)
  }

  const chooseEyeShape = preset => {
    setShape('Almond',preset.Almond)
    setShape('Upturn',preset.Upturn)
    avatar.blinkNow()
    recordEdit()
    refreshEyeSelection()
    const slider = ui.panel.querySelector('z-slider')
    if (slider) slider.value = preset.Upturn
  }

  const buildRange = control => {
    const field = createElement('div','fitting-range')
    const name = createElement('span','fitting-range-name',control.label)
    const track = createElement('span','fitting-range-track')
    const tick = createElement('span','fitting-range-tick')
    const value = createElement('output','fitting-range-value')
    value.hidden = true
    const input = createElement('z-slider')
    input.setAttribute('aria-label',control.label)
    input.min = control.min ?? 0
    input.max = control.max
    input.step = .01
    input.value = profile.active.shapes[control.key] ?? 0
    let lastTap = 0
    let downAt = 0
    let startX = 0
    const commit = () => {
      recordEdit()
      if (control.key === 'Upturn') refreshEyeSelection()
    }
    const updateValue = amount => {
      setShape(control.key,amount)
      value.textContent = amount.toFixed(2)
    }
    input.addEventListener('input',event => updateValue(event.detail.value))
    input.addEventListener('change',commit)
    input.onpointerdown = event => {
      const isDouble = lastTap > 0 && event.timeStamp-lastTap < 320
      lastTap = 0
      if (isDouble) {
        event.preventDefault()
        input.value = 0
        updateValue(0)
        commit()
        return
      }
      downAt = event.timeStamp
      startX = event.clientX
      value.textContent = input.value.toFixed(2)
      value.hidden = false
    }
    input.onpointerup = event => {
      value.hidden = true
      const wasTap = event.timeStamp-downAt < 260 && Math.abs(event.clientX-startX) < 8
      if (wasTap) lastTap = event.timeStamp
    }
    input.onpointercancel = () => { value.hidden = true }
    track.append(tick,input)
    field.append(name,track,value)
    return field
  }

  const refreshEyeSelection = () => {
    const buttons = ui.panel.querySelectorAll('[data-eye-shape]')
    const almond = profile.active.shapes.Almond ?? 0
    const upturn = profile.active.shapes.Upturn ?? 0
    for (const button of buttons) {
      const preset = eyeShapes.find(item => item.label === button.dataset.eyeShape)
      const isSelected = preset.Almond === almond && preset.Upturn === upturn
      button.setAttribute('aria-pressed',String(isSelected))
    }
  }

  const buildEyesPanel = () => {
    const wrap = createElement('div','fitting-colors')
    const choices = createElement('div','fitting-strip')
    for (const preset of eyeShapes) {
      const button = createButton('fitting-chip',preset.label)
      button.dataset.eyeShape = preset.label
      button.onclick = () => chooseEyeShape(preset)
      choices.append(button)
    }
    const iris = buildAppearancePalette('iris',eyeColors)
    wrap.append(buildGroupTitle('Eye shape'),choices,buildRange(eyeTilt),buildGroupTitle('Eye color'),iris)
    return wrap
  }

  const buildShapePanel = isFace => {
    const wrap = createElement('div','fitting-colors')
    const controls = shapeControls.filter(control => faceKeys.has(control.key) === isFace)
    const reset = createButton('fitting-reset-link','Reset all','plain')
    reset.onclick = () => {
      for (const control of controls) delete profile.active.shapes[control.key]
      avatar.setShapes(profile.active.shapes)
      recordEdit()
      renderPanel()
    }
    for (const control of controls) wrap.append(buildRange(control))
    wrap.append(reset)
    return wrap
  }

  const buildFacePanel = () => {
    const wrap = createElement('div','fitting-colors')
    const choices = buildChoiceRow(faceSections,faceSection,section => {
      faceSection = section
      renderPanel()
    })
    wrap.append(choices)
    if (faceSection === 'eyes') wrap.append(buildEyesPanel())
    if (faceSection === 'features') wrap.append(buildShapePanel(true))
    if (faceSection === 'skin') wrap.append(buildAppearancePalette('skin',skinTones))
    return wrap
  }

  const saveNamedLook = name => {
    const isFull = profile.looks.length >= maxSavedLooks
    if (!name || isFull) return
    const appearance = structuredClone(profile.active)
    const id = crypto.randomUUID()
    profile.looks.push({id,name,appearance})
    recordEdit()
    renderPanel()
  }

  const removeNamedLook = id => {
    profile.looks = profile.looks.filter(look => look.id !== id)
    recordEdit()
    renderPanel()
  }

  const closeNameDialog = () => {
    if (nameDialog) nameDialog.isOpen = false
  }

  const openNameDialog = () => {
    if (nameDialog) return
    const dialog = createElement('z-dialog','fitting-name-dialog')
    dialog.heading = 'Save current look'
    dialog.setAttribute('size','sm')
    const form = createElement('form')
    const name = createElement('z-input','fitting-look-input')
    name.setAttribute('aria-label','Look name')
    name.setAttribute('is-required','')
    name.placeholder = 'Look name'
    name.maxlength = maxLookNameLength
    const actions = createElement('div','fitting-dialog-actions')
    const cancel = createButton('','Cancel')
    const save = createButton('','Save','solid')
    save.setAttribute('type','submit')
    cancel.onclick = closeNameDialog
    name.onkeydown = event => {
      const isEnter = event.key === 'Enter'
      if (!isEnter) return
      event.preventDefault()
      form.requestSubmit()
    }
    form.onsubmit = event => {
      event.preventDefault()
      const label = (name.value ?? '').trim()
      if (!label) return
      closeNameDialog()
      saveNamedLook(label)
    }
    dialog.addEventListener('close',() => {
      dialog.remove()
      nameDialog = null
    })
    actions.append(cancel,save)
    form.append(name,actions)
    dialog.append(form)
    ui.root.append(dialog)
    nameDialog = dialog
    dialog.isOpen = true
  }

  const buildSavedLooks = () => {
    const row = createElement('div','fitting-looks')
    const add = createEmptyCard('+ Save Current')
    add.isDisabled = profile.looks.length >= maxSavedLooks
    add.onclick = openNameDialog
    row.append(add)
    for (const look of profile.looks) {
      const group = createElement('div','fitting-saved-card')
      const load = createEmptyCard(look.name)
      load.onclick = () => requestLook(draft => {
        draft.active = structuredClone(look.appearance)
      })
      const remove = createIconButton('Clear',`Remove ${look.name}`)
      remove.onclick = () => removeNamedLook(look.id)
      group.append(load,remove)
      row.append(group)
    }
    return row
  }

  const buildLooksPanel = () => {
    const wrap = createElement('div','fitting-colors')
    const choices = buildChoiceRow(lookSections,looksSection,section => {
      looksSection = section
      renderPanel()
    })
    if (looksSection === 'saved') {
      wrap.append(choices,buildSavedLooks())
      return wrap
    }
    const include = createButton('fitting-chip','Include hair & colors')
    include.setAttribute('aria-pressed',String(includesPresetAppearance))
    include.onclick = () => {
      includesPresetAppearance = !includesPresetAppearance
      include.setAttribute('aria-pressed',String(includesPresetAppearance))
    }
    choices.append(include)
    wrap.append(choices,buildLookRow())
    return wrap
  }

  const buildSlotPanel = category => {
    const wrap = createElement('div','fitting-colors')
    const slot = category.id
    const worn = getWornSlots(profile.active.slots)
    const itemId = worn[slot]
    const roles = itemId ? avatar.getRoles(slot) : []
    if (roles.length > 0) wrap.append(buildDyeStrip(slot,itemId,roles))
    const dye = roles.find(role => role.role === dyeChannel)
    const content = dye ? buildDyeEditor(category,itemId,dye) : buildItemRow(slot,slot)
    wrap.append(content)
    return wrap
  }

  const buildClothesPanel = () => {
    const wrap = createElement('div','fitting-colors')
    const choices = buildChoiceRow(clothingCategories,clothesCategory,slot => {
      clothesCategory = slot
      dyeChannel = null
      renderPanel()
      preview.selectFrame(getFrame())
    })
    wrap.append(choices)
    if (clothesCategory === 'underwear') {
      wrap.append(buildUnderwearBlock())
      return wrap
    }
    const category = clothingCategories.find(item => item.id === clothesCategory)
    wrap.append(buildSlotPanel(category))
    return wrap
  }

  const buildPanel = () => {
    if (activeTab === 'looks') return buildLooksPanel()
    if (activeTab === 'hair') return buildHairPanel()
    if (activeTab === 'face') return buildFacePanel()
    if (activeTab === 'body') return buildShapePanel(false)
    return buildClothesPanel()
  }

  const renderPanel = () => {
    const scroll = ui.panel.scrollTop
    const stripPositions = [...ui.panel.querySelectorAll('.fitting-strip')].map(strip => strip.scrollLeft)
    ui.panel.replaceChildren(buildPanel())
    ui.panel.querySelectorAll('.fitting-strip').forEach((strip,index) => {
      strip.scrollLeft = stripPositions[index] ?? 0
    })
    ui.panel.scrollTop = scroll
    refreshSelection()
    refreshEyeSelection()
    resize()
  }

  const showDraft = async next => {
    const ticket = ++requestCount
    setLoading(true)
    showStatus('Loading…')
    try {
      const wasShown = await avatar.setLook(next.active)
      const isCurrent = isOpen && ticket === requestCount
      if (!isCurrent) return false
      if (!wasShown) return false
      profile = next
      return true
    } catch (error) {
      console.error(error)
      const isCurrent = isOpen && ticket === requestCount
      if (isCurrent) showStatus('That piece could not load')
      return false
    } finally {
      const isCurrent = isOpen && ticket === requestCount
      if (isCurrent) setLoading(false)
    }
  }

  const refreshHeadwear = () => {
    const isHair = activeTab === 'hair'
    const hasHeadwear = avatar.setHeadwearHidden(isHair && isHeadwearHidden)
    ui.hat.hidden = !isHair || !hasHeadwear
    ui.hat.setAttribute('aria-pressed',String(isHeadwearHidden))
    const title = isHeadwearHidden ? 'Show headwear' : 'Hide headwear'
    ui.hat.title = title
    ui.hat.setAttribute('aria-label',title)
  }

  const requestLook = async (mutate,slot = null) => {
    if (isLoading) return
    const next = structuredClone(profile)
    mutate(next)
    const isSame = JSON.stringify(next) === JSON.stringify(profile)
    if (isSame) return
    effects.reset()
    if (slot) effects.primeSound()
    const wasShown = await showDraft(next)
    if (!wasShown) return
    recordEdit()
    refreshHeadwear()
    if (slot) {
      effects.animateSlot(avatar,slot)
      effects.react(avatar,slot)
      effects.playCloth()
    }
    if (activeTab === 'looks') refreshSelection()
    if (activeTab !== 'looks') renderPanel()
  }

  const restoreEdit = async (from,to) => {
    const next = from.at(-1)
    if (isLoading || !next) return
    const before = structuredClone(profile)
    effects.reset()
    const wasShown = await showDraft(next)
    if (!wasShown) return
    from.pop()
    to.push(before)
    lastEdit = structuredClone(profile)
    updateDirtyStatus()
    refreshHeadwear()
    renderPanel()
  }

  const chooseItem = (slot,itemId) => requestLook(draft => {
    const slots = draft.active.slots
    const isSeparate = slot === 'top' || slot === 'bottom'
    if (isSeparate) slots.dress = null
    const wantsHighBun = slot === 'hair' && itemId === 'Hair_Bun'
    const wantsHeadAccessory = slot === 'accessory' && headAccessories.has(itemId)
    const shouldRemoveHat = wantsHighBun || wantsHeadAccessory
    if (shouldRemoveHat) slots.hat = null
    const hasHeadAccessory = headAccessories.has(slots.accessory)
    const shouldRemoveAccessory = slot === 'hat' && itemId && hasHeadAccessory
    if (shouldRemoveAccessory) slots.accessory = null
    slots[slot] = itemId
    dyeChannel = null
  },slot)

  const chooseLook = preset => requestLook(draft => {
    for (const slot of clothingSlots) {
      const isSeparate = slot === 'top' || slot === 'bottom'
      const shouldKeep = preset.slots.dress && isSeparate
      if (shouldKeep) continue
      draft.active.slots[slot] = preset.slots[slot] ?? null
    }
    if (!includesPresetAppearance) return
    draft.active.colors = {...preset.colors}
    draft.active.slots.fringe = preset.slots.fringe
    draft.active.slots.hair = preset.slots.hair
  })

  const selectTab = tabId => {
    activeTab = tabId
    dyeChannel = null
    if (tabId === 'hair') isHeadwearHidden = true
    ui.panel.scrollTop = 0
    ui.tabRow.value = tabId
    refreshHeadwear()
    renderPanel()
    preview.selectFrame(getFrame())
  }

  const buildTabs = () => {
    ui.tabRow.tabs = tabs.map(tab => ({value:tab.id,label:tab.label}))
  }

  const handleKey = event => {
    const hasColorPicker = ui.panel.querySelector('z-color-picker[is-open]')
    if (!isOpen || nameDialog || ui.discard.isOpen || hasColorPicker || event.defaultPrevented) return
    const isEscape = event.key === 'Escape'
    if (isEscape) {
      event.preventDefault()
      close()
      return
    }
    const isUndo = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z'
    if (isUndo && !event.target.matches('input,z-input,z-color-picker')) {
      event.preventDefault()
      if (event.shiftKey) restoreEdit(future,history)
      if (!event.shiftKey) restoreEdit(history,future)
      return
    }
    const isTab = event.key === 'Tab'
    if (!isTab) return
    const targets = ui.root.querySelectorAll('z-button:not([is-disabled]),z-tabs,z-slider,z-color-picker')
    const available = [...targets].filter(control => control.getClientRects().length && !control.closest('[inert]'))
    const edge = event.shiftKey ? available[0] : available.at(-1)
    if (document.activeElement !== edge) return
    event.preventDefault()
    const next = event.shiftKey ? available.at(-1) : available[0]
    next?.focus()
  }

  const setDrawer = level => {
    ui.tray.dataset.level = level
    const isPeek = level === 'peek'
    ui.tabRow.hidden = isPeek
    ui.panel.hidden = isPeek
    ui.grab.setAttribute('aria-expanded',String(!isPeek))
    resize()
  }

  const startDrawer = event => {
    if (grabPoint || event.button !== 0) return
    grabPoint = {id:event.pointerId,y:event.clientY,height:ui.tray.offsetHeight}
    ui.grab.setPointerCapture(event.pointerId)
  }

  const moveDrawer = event => {
    if (event.pointerId !== grabPoint?.id) return
    const travel = grabPoint.y-event.clientY
    const minimum = Math.max(42,innerHeight*.08)
    const maximum = innerHeight*.56
    const height = Math.max(minimum,Math.min(maximum,grabPoint.height+travel))
    ui.tray.style.setProperty('--drawer-drag-height',`${height}px`)
    resize()
  }

  const resetDrawerDrag = () => {
    grabPoint = null
    ui.tray.style.removeProperty('--drawer-drag-height')
  }

  const finishDrawer = event => {
    if (event.pointerId !== grabPoint?.id) return
    const travel = event.clientY-grabPoint.y
    resetDrawerDrag()
    const index = drawerLevels.indexOf(ui.tray.dataset.level)
    const isTap = Math.abs(travel) < 22
    if (isTap) {
      const level = index === 1 ? 'peek' : 'normal'
      setDrawer(level)
      return
    }
    const direction = travel < 0 ? 1 : -1
    const next = Math.min(2,Math.max(0,index+direction))
    setDrawer(drawerLevels[next])
  }

  const prepareAvatar = async () => {
    catalog = await loadCatalog()
    itemIndex = buildItemIndex(catalog)
    if (avatar) return
    const preset = catalog.presets.find(item => item.id === catalog.defaultPreset) ?? catalog.presets[0]
    const baseScene = await getSource(preset)
    if (avatar) return
    avatar = createAvatar(catalog,baseScene)
  }

  const open = async () => {
    if (isOpen) return
    isOpen = true
    isDirty = false
    history.length = 0
    future.length = 0
    previousFocus = document.activeElement
    document.body.classList.add('fitting')
    ui.root.hidden = false
    setDrawer('normal')
    ui.session.hidden = true
    ui.back.focus()
    ui.panel.replaceChildren()
    setLoading(true)
    showStatus('Loading…')
    const ticket = ++requestCount
    addEventListener('keydown',handleKey)
    addEventListener('resize',resize)
    try {
      await prepareAvatar()
      const isCurrent = isOpen && ticket === requestCount
      if (!isCurrent) return
      const saved = sessionProfile ? structuredClone(sessionProfile) : readProfile(catalog)
      savedAppearance = JSON.stringify(saved)
      const wasShown = await showDraft(saved)
      if (!isOpen) return
      if (!wasShown && requestCount !== ticket+1) return
      if (!wasShown) {
        const recovered = structuredClone(saved)
        recovered.active.slots = createDefaultProfile(catalog).active.slots
        const didRecover = await showDraft(recovered)
        if (!didRecover) return
        history.push(saved)
      }
      const isAttached = avatar.root.parent === turntable
      if (!isAttached) turntable.add(avatar.root)
      lastEdit = structuredClone(profile)
      buildTabs()
      selectTab(activeTab)
      updateDirtyStatus()
      if (!wasShown) showStatus('Some pieces could not load. Previewing Track.')
    } catch (error) {
      console.error(error)
      const isCurrent = isOpen && ticket === requestCount
      if (!isCurrent) return
      showStatus('The wardrobe could not open')
    }
  }

  const finishClose = appearance => {
    if (!isOpen) return
    isOpen = false
    requestCount += 1
    preview.reset()
    resetDrawerDrag()
    effects.reset()
    closeNameDialog()
    avatar?.root.removeFromParent()
    document.body.classList.remove('fitting')
    ui.root.hidden = true
    removeEventListener('keydown',handleKey)
    removeEventListener('resize',resize)
    previousFocus?.focus()
    game.onClose(appearance)
  }

  const close = (appearance = null) => {
    if (!isOpen) return
    if (isDirty) {
      ui.discard.isOpen = true
      return
    }
    finishClose(appearance)
  }

  const update = dt => {
    preview.update(dt)
    if (avatar) effects.update(avatar,dt,preview.getFrontAngle())
  }

  const render = () => {
    game.renderer.render(scene,camera)
  }

  ui.back.onclick = () => close()
  ui.discard.addEventListener('confirm',() => finishClose(null))
  ui.tabRow.addEventListener('change',event => selectTab(event.detail.value))
  ui.undo.onclick = () => restoreEdit(history,future)
  ui.redo.onclick = () => restoreEdit(future,history)
  ui.apply.onclick = applyProfile
  ui.session.onclick = applySession
  ui.pose.onclick = () => { if (avatar) effects.react(avatar,'pose') }
  ui.lighting.onclick = () => {
    const label = `Lighting: ${effects.cycleLighting()}`
    ui.lighting.title = label
    ui.lighting.setAttribute('aria-label',label)
  }
  ui.hat.onclick = () => {
    isHeadwearHidden = !isHeadwearHidden
    refreshHeadwear()
  }
  ui.grab.onpointerdown = startDrawer
  ui.grab.onpointermove = moveDrawer
  ui.grab.onpointerup = finishDrawer
  ui.grab.onpointercancel = () => {
    resetDrawerDrag()
    resize()
  }
  ui.grab.onclick = event => {
    if (event.detail !== 0) return
    const level = ui.tray.dataset.level === 'normal' ? 'peek' : 'normal'
    setDrawer(level)
  }
  ui.grab.onkeydown = event => {
    const isArrow = event.key === 'ArrowUp' || event.key === 'ArrowDown'
    if (!isArrow) return
    event.preventDefault()
    const level = event.key === 'ArrowUp' ? 'expanded' : 'peek'
    setDrawer(level)
  }

  return {open,close,update,render,isOpen:() => isOpen}
}
