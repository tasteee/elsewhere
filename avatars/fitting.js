import * as T from 'three/webgpu'
import {buildItemIndex,clothingSlots,createAvatar,defaultUnderwear,getSource,getWornSlots,loadCatalog,optionalSlots,underwearPatterns} from './wardrobe.js'
import {createDefaultProfile,maxLookNameLength,maxSavedLooks,readProfile,writeProfile} from './profile.js'
import {eyeShapes,eyeTilt,shapeControls} from './shapes.js'

const tabs = [
  {id:'looks',label:'Looks'},
  {id:'eyes',label:'Eyes'},
  {id:'colors',label:'Colors'},
  {id:'shape',label:'Shape'},
  {id:'clothes',label:'Clothes'},
  {id:'hair',label:'Hair'}
]

const clothingCategories = [
  {id:'dress',label:'Dresses'},
  {id:'hosiery',label:'Hosiery'},
  {id:'hat',label:'Hats'},
  {id:'top',label:'Tops'},
  {id:'bottom',label:'Bottoms'},
  {id:'feet',label:'Shoes'},
  {id:'hands',label:'Gloves'},
  {id:'accessory',label:'Extras'}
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

const colorGroups = [
  {key:'skin',label:'Skin',palette:skinTones},
  {key:'hair',label:'Hair',palette:hairColors}
]

const slotTitles = {dress:'Dress',hosiery:'Hosiery',hat:'Hat',top:'Top',bottom:'Bottom',feet:'Shoes',hands:'Gloves',accessory:'Extra'}

const createElement = (tag,className,text) => {
  const element = document.createElement(tag)
  if (className) element.className = className
  if (text) element.textContent = text
  return element
}

const buildInterface = () => {
  const root = createElement('div','fitting-room')
  root.hidden = true
  root.setAttribute('role','dialog')
  root.setAttribute('aria-label','Wardrobe')
  root.setAttribute('aria-modal','true')

  const stage = createElement('div','fitting-stage')

  const back = createElement('button','fitting-back-button')
  back.setAttribute('aria-label','Back to the island')
  back.innerHTML = '<svg viewBox="0 0 24 24"><path d="M15 5 8 12l7 7"/></svg>'

  const title = createElement('div','fitting-title')
  const heading = createElement('strong','','Wardrobe')
  const status = createElement('small','fitting-status')
  status.setAttribute('role','status')
  title.append(heading,status)

  const tray = createElement('div','fitting-tray')
  const tabRow = createElement('div','fitting-tabs')
  tabRow.setAttribute('role','tablist')
  const panel = createElement('div','fitting-panel')
  const actions = createElement('div','fitting-actions')
  const view = createElement('button','fitting-reset-button','Face')
  const front = createElement('button','fitting-reset-button','Face forward')
  const undo = createElement('button','fitting-reset-button','Undo')
  const apply = createElement('button','fitting-reset-button fitting-apply','Apply')
  const session = createElement('button','fitting-reset-button','Wear for this session')
  session.hidden = true
  actions.append(view,front,undo,apply,session)
  tray.append(tabRow,panel,actions)

  root.append(stage,back,title,tray)
  document.body.append(root)
  return {root,stage,back,status,tray,tabRow,panel,view,front,undo,apply,session}
}

// Wardrobe sheets use five columns in catalog order.
const lookbookColumns = 5
const maxUndoSteps = 24

const createPickCard = (label,presetIndex,cropName) => {
  const card = createElement('button','fitting-look-card')
  card.dataset.column = String(presetIndex % lookbookColumns)
  card.dataset.row = String(Math.floor(presetIndex/lookbookColumns))
  card.dataset.crop = cropName
  const picture = createElement('span','fitting-look-picture')
  const name = createElement('span','fitting-look-name',label)
  card.append(picture,name)
  return card
}

const createEmptyCard = label => {
  const card = createElement('button','fitting-look-card isEmpty')
  const picture = createElement('span','fitting-look-picture')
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
  let spin = .35
  let dragPointer = null
  let lastDragX = 0
  let requestCount = 0
  let isLoading = false
  let isFaceView = false
  let isDirty = false
  let lastEdit = null
  let savedAppearance = null
  let sessionProfile = null
  let previousFocus = null
  const history = []

  const showStatus = text => { ui.status.textContent = text }

  const getPresetIndex = presetId => catalog.presets.findIndex(preset => preset.id === presetId)

  const refreshActions = () => {
    ui.tabRow.inert = isLoading
    ui.panel.inert = isLoading
    ui.apply.disabled = isLoading || !isDirty
    ui.undo.disabled = isLoading || history.length === 0
    ui.view.disabled = isLoading
    ui.front.disabled = isLoading
    ui.session.disabled = isLoading || !isDirty
  }

  const setLoading = value => {
    isLoading = value
    refreshActions()
  }

  const updateDirtyStatus = () => {
    isDirty = JSON.stringify(profile) !== savedAppearance
    const status = isDirty ? 'Unsaved changes' : 'Ready'
    showStatus(status)
    refreshActions()
  }

  const recordEdit = () => {
    const snapshot = structuredClone(profile)
    const hasChanged = JSON.stringify(snapshot) !== JSON.stringify(lastEdit)
    if (!hasChanged) return
    history.push(lastEdit)
    const isHistoryFull = history.length > maxUndoSteps
    if (isHistoryFull) history.shift()
    lastEdit = snapshot
    updateDirtyStatus()
  }

  const applyProfile = () => {
    if (isLoading || !isDirty) return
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
      const itemId = card.dataset.item
      const isLook = slot === 'look'
      const preset = isLook ? catalog.presets.find(item => item.id === itemId) : null
      const current = worn[slot] ?? ''
      const isSelected = isLook ? isLookSelected(preset) : current === itemId
      card.classList.toggle('isSelected',isSelected)
      card.setAttribute('aria-pressed',String(isSelected))
    }
    const usePreset = ui.panel.querySelector('.fitting-preset-appearance')
    if (!usePreset) return
    const hasPreset = catalog.presets.some(isLookSelected)
    usePreset.disabled = !hasPreset
  }

  const resize = () => {
    const width = innerWidth
    const height = innerHeight
    const isNarrow = width < 700
    const trayHeight = ui.tray.offsetHeight
    const lift = trayHeight/2
    camera.aspect = width/height
    const spread = isNarrow ? 1.12 : 1
    const distance = (.95/Math.tan(T.MathUtils.degToRad(camera.fov/2)))*spread
    const portraitBoost = Math.max(1,1/camera.aspect)
    const reach = distance*Math.min(portraitBoost,2.1)
    const subjectHeight = isFaceView ? 1.42 : .86
    const cameraHeight = isFaceView ? 1.43 : .98
    const availableHeight = Math.max(.42,1-trayHeight/height)
    const faceDistance = Math.max(1.15,.98/availableHeight,.88/camera.aspect)
    const bodyDistance = Math.max(reach,3.8/availableHeight)
    const cameraDistance = isFaceView ? faceDistance : bodyDistance
    camera.position.set(0,cameraHeight,cameraDistance)
    camera.lookAt(0,subjectHeight,0)
    camera.clearViewOffset()
    camera.setViewOffset(width,height,0,Math.round(lift),width,height)
    camera.updateProjectionMatrix()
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
      const none = createEmptyCard('None')
      none.dataset.slot = slot
      none.dataset.item = ''
      none.onclick = () => chooseItem(slot,null)
      row.append(none)
    }
    for (const item of itemIndex[slot]) {
      const presetIndex = getPresetIndex(item.presetId)
      const card = createPickCard(item.label,presetIndex,cropName)
      card.dataset.slot = slot
      card.dataset.item = item.id
      card.onclick = () => chooseItem(slot,item.id)
      row.append(card)
    }
    return row
  }

  const buildSwatch = (hex,isCurrent,onPick) => {
    const swatch = createElement('button','fitting-swatch')
    swatch.dataset.color = hex
    swatch.style.setProperty('--swatch',hex)
    swatch.setAttribute('aria-label',hex)
    swatch.classList.toggle('isSelected',isCurrent)
    swatch.onclick = onPick
    return swatch
  }

  const buildColorInput = (hex,label,onInput,onChange) => {
    const field = createElement('label','fitting-color-field')
    const input = createElement('input','fitting-color-input')
    input.type = 'color'
    input.value = hex
    input.oninput = () => onInput(input.value)
    input.onchange = () => onChange(input.value)
    const name = createElement('span','fitting-color-name',label)
    field.append(input,name)
    return field
  }

  const applyAppearance = (key,hex) => {
    profile.active.colors[key] = hex
    avatar.setColors(profile.active.colors)
  }

  const buildPaletteRow = group => {
    const row = createElement('div','fitting-palette')
    const current = profile.active.colors[group.key]
    const pickColor = hex => {
      applyAppearance(group.key,hex)
      recordEdit()
      renderPanel()
    }
    for (const hex of group.palette) {
      const isCurrent = hex === current
      const swatch = buildSwatch(hex,isCurrent,() => pickColor(hex))
      row.append(swatch)
    }
    const custom = buildColorInput(current,'Custom',hex => applyAppearance(group.key,hex),pickColor)
    row.append(custom)
    return row
  }

  const setDye = (slot,itemId,role,hex) => {
    const dyes = profile.active.dyes
    dyes[slot] = dyes[slot] ?? {}
    dyes[slot][itemId] = dyes[slot][itemId] ?? {}
    dyes[slot][itemId][role] = hex
    avatar.setDyes(dyes)
  }

  const resetDye = (slot,itemId) => {
    const dyes = profile.active.dyes
    if (dyes[slot]) delete dyes[slot][itemId]
    avatar.setDyes(dyes)
    recordEdit()
    renderPanel()
  }

  const buildDyeBlock = slot => {
    const itemId = profile.active.slots[slot]
    if (!itemId) return null
    const roles = avatar.getRoles(slot)
    if (roles.length === 0) return null
    const block = createElement('div','fitting-dye-block')
    const itemLabel = itemIndex[slot].find(item => item.id === itemId)?.label ?? ''
    const heading = buildGroupTitle(`${slotTitles[slot]} · ${itemLabel}`)
    const fields = createElement('div','fitting-palette')
    for (const role of roles) {
      const previewDye = hex => setDye(slot,itemId,role.role,hex)
      const saveDye = hex => {
        setDye(slot,itemId,role.role,hex)
        recordEdit()
      }
      fields.append(buildColorInput(role.color,role.role,previewDye,saveDye))
    }
    const reset = createElement('button','fitting-reset-button','Reset')
    reset.onclick = () => resetDye(slot,itemId)
    fields.append(reset)
    block.append(heading,fields)
    return block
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
      const chip = createElement('button','fitting-pattern',patternLabels[pattern])
      const isCurrent = pattern === current
      chip.classList.toggle('isSelected',isCurrent)
      chip.setAttribute('aria-pressed',String(isCurrent))
      chip.onclick = () => saveUnderwear({pattern})
      row.append(chip)
    }
    return row
  }

  const buildUnderwearColorRow = part => {
    const row = createElement('div','fitting-palette')
    const current = getUnderwear()[part.key]
    const pickColor = hex => saveUnderwear({[part.key]:hex})
    const previewColor = hex => applyUnderwear({[part.key]:hex})
    for (const hex of underwearColors) {
      const isCurrent = hex === current
      row.append(buildSwatch(hex,isCurrent,() => pickColor(hex)))
    }
    row.append(buildColorInput(current,part.label,previewColor,pickColor))
    return row
  }

  const buildUnderwearBlock = () => {
    const block = createElement('div','fitting-dye-block')
    block.append(buildGroupTitle('Underwear'),buildPatternRow())
    for (const part of underwearParts) {
      block.append(buildGroupTitle(`Underwear · ${part.label}`),buildUnderwearColorRow(part))
    }
    return block
  }

  const buildColorsPanel = () => {
    const wrap = createElement('div','fitting-colors')
    for (const group of colorGroups) {
      wrap.append(buildGroupTitle(group.label),buildPaletteRow(group))
    }
    wrap.append(buildUnderwearBlock())
    for (const slot of clothingSlots) {
      const block = buildDyeBlock(slot)
      if (block) wrap.append(block)
    }
    return wrap
  }

  const buildHairPanel = () => {
    const wrap = createElement('div','fitting-colors')
    wrap.append(buildGroupTitle('Fringe'),buildItemRow('fringe','hair'))
    wrap.append(buildGroupTitle('Style'),buildItemRow('hair','hair'))
    return wrap
  }

  const setShape = (key,value) => {
    profile.active.shapes[key] = value
    avatar.setShapes(profile.active.shapes)
  }

  const chooseEyeShape = preset => {
    setShape('Almond',preset.Almond)
    setShape('Upturn',preset.Upturn)
    recordEdit()
    renderPanel()
  }

  const buildRange = control => {
    const field = createElement('label','fitting-range')
    const name = createElement('span','',control.label)
    const input = createElement('input')
    input.type = 'range'
    input.min = String(control.min ?? 0)
    input.max = String(control.max)
    input.step = '.01'
    input.value = String(profile.active.shapes[control.key] ?? 0)
    input.oninput = () => setShape(control.key,input.valueAsNumber)
    input.onchange = () => {
      recordEdit()
      if (control.key === 'Upturn') refreshEyeSelection()
    }
    field.append(name,input)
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
    const choices = createElement('div','fitting-palette')
    for (const preset of eyeShapes) {
      const button = createElement('button','fitting-reset-button',preset.label)
      button.dataset.eyeShape = preset.label
      button.onclick = () => chooseEyeShape(preset)
      choices.append(button)
    }
    const blink = createElement('button','fitting-reset-button','Preview blink')
    blink.onclick = avatar.blinkNow
    choices.append(blink)
    const tint = {key:'iris',label:'Eye color',palette:eyeColors}
    wrap.append(buildGroupTitle('Eye shape'),choices,buildRange(eyeTilt))
    wrap.append(buildGroupTitle(tint.label),buildPaletteRow(tint))
    return wrap
  }

  const buildShapePanel = () => {
    const wrap = createElement('div','fitting-colors')
    const reset = createElement('button','fitting-reset-button','Reset proportions')
    reset.onclick = () => {
      for (const control of shapeControls) delete profile.active.shapes[control.key]
      avatar.setShapes(profile.active.shapes)
      recordEdit()
      renderPanel()
    }
    for (const control of shapeControls) wrap.append(buildRange(control))
    wrap.append(reset)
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

  const buildSavedLooks = () => {
    const wrap = createElement('div','fitting-colors')
    const form = createElement('form','fitting-palette')
    const name = createElement('input','fitting-look-input')
    name.setAttribute('aria-label','Look name')
    name.placeholder = 'Name this look'
    name.maxLength = maxLookNameLength
    name.required = true
    const save = createElement('button','fitting-reset-button','Save look')
    save.type = 'submit'
    const isFull = profile.looks.length >= maxSavedLooks
    name.disabled = isFull
    save.disabled = isFull
    form.onsubmit = event => {
      event.preventDefault()
      const label = name.value.trim()
      saveNamedLook(label)
    }
    form.append(name,save)
    wrap.append(buildGroupTitle('Saved looks'),form)
    for (const look of profile.looks) {
      const row = createElement('div','fitting-palette')
      const load = createElement('button','fitting-reset-button',look.name)
      load.onclick = () => requestLook(draft => {
        draft.active = structuredClone(look.appearance)
      })
      const remove = createElement('button','fitting-reset-button','Remove')
      remove.setAttribute('aria-label',`Remove ${look.name}`)
      remove.onclick = () => removeNamedLook(look.id)
      row.append(load,remove)
      wrap.append(row)
    }
    return wrap
  }

  const buildLooksPanel = () => {
    const wrap = createElement('div','fitting-colors')
    const theme = createElement('div','fitting-palette')
    const usePreset = createElement('button','fitting-reset-button fitting-preset-appearance','Use preset hair and colors')
    usePreset.onclick = applyPresetAppearance
    theme.append(usePreset)
    wrap.append(buildLookRow(),theme,buildSavedLooks())
    return wrap
  }

  const buildClothesPanel = () => {
    const wrap = createElement('div','fitting-colors')
    const choices = createElement('div','fitting-palette')
    for (const category of clothingCategories) {
      const button = createElement('button','fitting-reset-button',category.label)
      const isSelected = clothesCategory === category.id
      button.setAttribute('aria-pressed',String(isSelected))
      button.onclick = () => {
        clothesCategory = category.id
        renderPanel()
        const selected = ui.panel.querySelector('[aria-pressed="true"]')
        selected?.focus()
      }
      choices.append(button)
    }
    wrap.append(choices,buildItemRow(clothesCategory,clothesCategory))
    return wrap
  }

  const buildPanel = () => {
    if (activeTab === 'looks') return buildLooksPanel()
    if (activeTab === 'hair') return buildHairPanel()
    if (activeTab === 'eyes') return buildEyesPanel()
    if (activeTab === 'colors') return buildColorsPanel()
    if (activeTab === 'shape') return buildShapePanel()
    return buildClothesPanel()
  }

  const renderPanel = () => {
    const scroll = ui.panel.scrollTop
    ui.panel.replaceChildren(buildPanel())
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

  const requestLook = async mutate => {
    if (isLoading) return
    const next = structuredClone(profile)
    mutate(next)
    const wasShown = await showDraft(next)
    if (!wasShown) return
    recordEdit()
    const status = isDirty ? 'Unsaved changes' : 'Ready'
    showStatus(status)
    if (activeTab === 'looks') refreshSelection()
    if (activeTab !== 'looks') renderPanel()
  }

  const undoEdit = async () => {
    const next = history.at(-1)
    if (isLoading || !next) return
    const wasShown = await showDraft(next)
    if (!wasShown) return
    history.pop()
    lastEdit = structuredClone(profile)
    updateDirtyStatus()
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
  })

  const chooseLook = preset => requestLook(draft => {
    for (const slot of clothingSlots) {
      const isSeparate = slot === 'top' || slot === 'bottom'
      const shouldKeep = preset.slots.dress && isSeparate
      if (shouldKeep) continue
      draft.active.slots[slot] = preset.slots[slot] ?? null
    }
  })

  const applyPresetAppearance = () => {
    const preset = catalog.presets.find(isLookSelected)
    if (!preset) return
    requestLook(draft => {
      draft.active.colors = {...preset.colors}
      draft.active.slots.fringe = preset.slots.fringe
      draft.active.slots.hair = preset.slots.hair
    })
  }

  const setFaceView = value => {
    isFaceView = value
    ui.view.textContent = value ? 'Full body' : 'Face'
    ui.view.setAttribute('aria-pressed',String(value))
    if (value) spin = 0
    resize()
  }

  const selectTab = tabId => {
    activeTab = tabId
    const shouldZoom = tabId === 'eyes'
    setFaceView(shouldZoom)
    for (const button of ui.tabRow.children) {
      const isSelected = button.dataset.tab === tabId
      button.classList.toggle('isSelected',isSelected)
      button.setAttribute('aria-selected',String(isSelected))
    }
    renderPanel()
  }

  const buildTabs = () => {
    ui.tabRow.replaceChildren()
    for (const tab of tabs) {
      const button = createElement('button','fitting-tab',tab.label)
      button.dataset.tab = tab.id
      button.setAttribute('role','tab')
      button.onclick = () => selectTab(tab.id)
      ui.tabRow.append(button)
    }
  }

  const handleKey = event => {
    if (!isOpen) return
    const isEscape = event.key === 'Escape'
    if (isEscape) {
      event.preventDefault()
      close()
      return
    }
    const isTab = event.key === 'Tab'
    if (!isTab) return
    const controls = ui.root.querySelectorAll('button:not(:disabled),input:not(:disabled)')
    const available = [...controls].filter(control => !control.closest('[inert]'))
    const edge = event.shiftKey ? available[0] : available.at(-1)
    if (document.activeElement !== edge) return
    event.preventDefault()
    const next = event.shiftKey ? available.at(-1) : available[0]
    next?.focus()
  }

  const startTurn = event => {
    const isBusy = dragPointer !== null
    if (isBusy) return
    dragPointer = event.pointerId
    lastDragX = event.clientX
    ui.stage.setPointerCapture(event.pointerId)
  }

  const moveTurn = event => {
    const isTurning = event.pointerId === dragPointer
    if (!isTurning) return
    const travel = event.clientX-lastDragX
    lastDragX = event.clientX
    spin += travel*.012
  }

  const endTurn = event => {
    const isTurning = event.pointerId === dragPointer
    if (!isTurning) return
    dragPointer = null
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
    previousFocus = document.activeElement
    document.body.classList.add('fitting')
    ui.root.hidden = false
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

  const close = (appearance = null) => {
    if (!isOpen) return
    const shouldKeepEditing = isDirty && !confirm('Discard your wardrobe changes?')
    if (shouldKeepEditing) return
    isOpen = false
    requestCount += 1
    dragPointer = null
    avatar?.root.removeFromParent()
    document.body.classList.remove('fitting')
    ui.root.hidden = true
    removeEventListener('keydown',handleKey)
    removeEventListener('resize',resize)
    previousFocus?.focus()
    game.onClose(appearance)
  }

  const update = dt => {
    const ease = 1-Math.exp(-dt*10)
    turntable.rotation.y += (spin-turntable.rotation.y)*ease
    avatar?.pose(0,0,dt)
  }

  const render = () => {
    game.renderer.render(scene,camera)
  }

  ui.back.onclick = () => close()
  ui.view.onclick = () => setFaceView(!isFaceView)
  ui.front.onclick = () => { spin = 0 }
  ui.undo.onclick = undoEdit
  ui.apply.onclick = applyProfile
  ui.session.onclick = applySession
  ui.stage.onpointerdown = startTurn
  ui.stage.onpointermove = moveTurn
  ui.stage.onpointerup = endTurn
  ui.stage.onpointercancel = endTurn

  return {open,close,update,render,isOpen:() => isOpen}
}
