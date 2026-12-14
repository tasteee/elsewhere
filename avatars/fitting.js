import * as T from 'three/webgpu'
import {buildItemIndex,clothingSlots,createAvatar,defaultUnderwear,getSource,loadCatalog,optionalSlots,underwearPatterns} from './wardrobe.js'
import {createProfileFromPreset,readProfile,writeProfile} from './profile.js'

const wardrobePattern = /dresser|wardrobe/i
const maxReach = 5.5

// Only real furniture opens the fitting room. A photo pinned to a
// dresser mirror is a decoration, not a place to change clothes.
export const isWardrobeRecord = record => {
  const asset = record?.asset
  if (!asset) return false
  const isFurniture = asset.category === 'furniture'
  const hasWardrobeName = wardrobePattern.test(asset.name || '')
  return isFurniture && hasWardrobeName
}

export const isWithinReach = (record,position) => {
  const distance = Math.hypot(record.x-position.x,record.z-position.z)
  return distance <= maxReach
}

const tabs = [
  {id:'looks',label:'Looks'},
  {id:'top',label:'Tops'},
  {id:'bottom',label:'Bottoms'},
  {id:'feet',label:'Shoes'},
  {id:'hands',label:'Gloves'},
  {id:'accessory',label:'Extras'},
  {id:'hair',label:'Hair'},
  {id:'colors',label:'Colors'}
]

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
  {key:'hair',label:'Hair',palette:hairColors},
  {key:'iris',label:'Eyes',palette:eyeColors}
]

const slotTitles = {top:'Top',bottom:'Bottom',feet:'Shoes',hands:'Gloves',accessory:'Extra'}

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

  const stage = createElement('div','fitting-stage')

  const back = createElement('button','fitting-back-button')
  back.setAttribute('aria-label','Back to the island')
  back.innerHTML = '<svg viewBox="0 0 24 24"><path d="M15 5 8 12l7 7"/></svg>'

  const title = createElement('div','fitting-title')
  const heading = createElement('strong','','Wardrobe')
  const status = createElement('small','fitting-status')
  title.append(heading,status)

  const tray = createElement('div','fitting-tray')
  const tabRow = createElement('div','fitting-tabs')
  tabRow.setAttribute('role','tablist')
  const panel = createElement('div','fitting-panel')
  tray.append(tabRow,panel)

  root.append(stage,back,title,tray)
  document.body.append(root)
  return {root,stage,back,status,tray,tabRow,panel}
}

// Matches the 5 x 3 grid of presets in v1/lookbook.jpg.
const lookbookColumns = 5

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
  let isOpen = false
  let spin = .35
  let dragPointer = null
  let lastDragX = 0
  let requestCount = 0

  const showStatus = text => { ui.status.textContent = text }

  const getPresetIndex = presetId => catalog.presets.findIndex(preset => preset.id === presetId)

  const saveProfile = () => {
    if (!game.canSave) return
    writeProfile(profile)
  }

  const isLookSelected = preset => {
    const slots = profile.active.slots
    return Object.keys(preset.slots).every(slot => (preset.slots[slot] ?? null) === (slots[slot] ?? null))
  }

  const refreshSelection = () => {
    const cards = ui.panel.querySelectorAll('.fitting-look-card')
    for (const card of cards) {
      const slot = card.dataset.slot
      const itemId = card.dataset.item
      const isLook = slot === 'look'
      const preset = isLook ? catalog.presets.find(item => item.id === itemId) : null
      const current = profile.active.slots[slot] ?? ''
      const isSelected = isLook ? isLookSelected(preset) : current === itemId
      card.classList.toggle('isSelected',isSelected)
      card.setAttribute('aria-pressed',String(isSelected))
    }
  }

  const resize = () => {
    const width = innerWidth
    const height = innerHeight
    const isNarrow = width < 700
    const trayHeight = ui.tray.offsetHeight
    const lift = isNarrow ? trayHeight/2 : 0
    camera.aspect = width/height
    const spread = isNarrow ? 1.12 : 1
    const distance = (.95/Math.tan(T.MathUtils.degToRad(camera.fov/2)))*spread
    const portraitBoost = Math.max(1,1/camera.aspect)
    const reach = distance*Math.min(portraitBoost,2.1)
    camera.position.set(0,.98,reach)
    camera.lookAt(0,.86,0)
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
      saveProfile()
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
    saveProfile()
    renderPanel()
  }

  const buildDyeBlock = slot => {
    const itemId = profile.active.slots[slot]
    if (!itemId) return null
    const roles = avatar.getRoles(slot)
    const block = createElement('div','fitting-dye-block')
    const itemLabel = itemIndex[slot].find(item => item.id === itemId)?.label ?? ''
    const heading = buildGroupTitle(`${slotTitles[slot]} · ${itemLabel}`)
    const fields = createElement('div','fitting-palette')
    for (const role of roles) {
      const previewDye = hex => setDye(slot,itemId,role.role,hex)
      const saveDye = hex => {
        setDye(slot,itemId,role.role,hex)
        saveProfile()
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
    saveProfile()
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

  const buildPanel = () => {
    if (activeTab === 'looks') return buildLookRow()
    if (activeTab === 'hair') return buildHairPanel()
    if (activeTab === 'colors') return buildColorsPanel()
    return buildItemRow(activeTab,activeTab)
  }

  function renderPanel() {
    const scroll = ui.panel.scrollTop
    ui.panel.replaceChildren(buildPanel())
    ui.panel.scrollTop = scroll
    refreshSelection()
    resize()
  }

  // Looks, items and colors all go through here. The preview only
  // changes once the new pieces are ready, and a failure rolls back.
  async function requestLook(mutate) {
    const ticket = ++requestCount
    const before = structuredClone(profile.active)
    mutate(profile.active)
    refreshSelection()
    showStatus('Loading…')
    try {
      const wasShown = await avatar.setLook(profile.active)
      const isStale = ticket !== requestCount
      if (isStale) return
      if (!wasShown) return
      saveProfile()
      showStatus('Saved')
      if (activeTab === 'colors') renderPanel()
    } catch (error) {
      console.error(error)
      const isStale = ticket !== requestCount
      if (isStale) return
      profile.active = before
      refreshSelection()
      showStatus('Could not load that piece')
      game.toast('That piece could not load')
    }
  }

  const chooseItem = (slot,itemId) => requestLook(active => { active.slots[slot] = itemId })

  const chooseLook = preset => requestLook(active => {
    const fresh = createProfileFromPreset(catalog,preset).active
    active.slots = fresh.slots
    active.colors = fresh.colors
    active.dyes = {}
  })

  const selectTab = tabId => {
    activeTab = tabId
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
    const isEscape = event.key === 'Escape'
    if (isOpen && isEscape) close()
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
    profile = readProfile(catalog)
    if (avatar) return
    const preset = catalog.presets.find(item => item.id === catalog.defaultPreset) ?? catalog.presets[0]
    const baseScene = await getSource(preset)
    avatar = createAvatar(catalog,baseScene)
  }

  const showAvatar = async () => {
    const wasShown = await avatar.setLook(profile.active)
    if (!wasShown) return
    const isAttached = avatar.root.parent === turntable
    if (!isAttached) turntable.add(avatar.root)
    showStatus('Saved')
  }

  const open = async () => {
    if (isOpen) return
    isOpen = true
    document.body.classList.add('fitting')
    ui.root.hidden = false
    showStatus('Loading…')
    addEventListener('keydown',handleKey)
    addEventListener('resize',resize)
    try {
      await prepareAvatar()
      const wasClosed = !isOpen
      if (wasClosed) return
      buildTabs()
      selectTab(activeTab)
      await showAvatar()
    } catch (error) {
      console.error(error)
      close()
      game.toast('The wardrobe could not open')
    }
  }

  function close() {
    if (!isOpen) return
    isOpen = false
    requestCount += 1
    dragPointer = null
    document.body.classList.remove('fitting')
    ui.root.hidden = true
    removeEventListener('keydown',handleKey)
    removeEventListener('resize',resize)
    game.onClose()
  }

  const update = dt => {
    const ease = 1-Math.exp(-dt*10)
    turntable.rotation.y += (spin-turntable.rotation.y)*ease
  }

  const render = () => {
    game.renderer.render(scene,camera)
  }

  ui.back.onclick = close
  ui.stage.onpointerdown = startTurn
  ui.stage.onpointermove = moveTurn
  ui.stage.onpointerup = endTurn
  ui.stage.onpointercancel = endTurn

  return {open,close,update,render,isOpen:() => isOpen}
}
