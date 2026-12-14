import * as T from 'three/webgpu'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {clone as cloneSkinned} from 'three/addons/utils/SkeletonUtils.js'

const catalogUrl = new URL('./v1/catalog.json',import.meta.url)
const storageKey = 'elsewhere-avatar-v1'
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

const readSavedPreset = () => {
  try {
    const text = localStorage.getItem(storageKey)
    const saved = JSON.parse(text)
    const isCurrent = saved?.version === 1
    if (!isCurrent) return null
    return saved.active?.preset ?? null
  } catch (error) {
    console.warn('Unable to read saved look',error)
  }
  return null
}

const writeSavedPreset = (catalog,preset,canSave) => {
  if (!canSave) return
  const profile = {
    version:1,
    rig:catalog.rig,
    active:{preset:preset.id,slots:preset.slots,colors:preset.colors},
    looks:[]
  }
  try {
    localStorage.setItem(storageKey,JSON.stringify(profile))
  } catch (error) {
    console.warn('Unable to save look',error)
  }
}

const createCard = (preset,index) => {
  const column = index % 3
  const row = Math.floor(index/3)
  const card = document.createElement('button')
  card.className = 'fitting-look-card'
  card.dataset.column = String(column)
  card.dataset.row = String(row)
  card.dataset.preset = preset.id
  card.setAttribute('aria-pressed','false')
  const picture = document.createElement('span')
  picture.className = 'fitting-look-picture'
  const name = document.createElement('span')
  name.className = 'fitting-look-name'
  name.textContent = preset.label
  card.append(picture,name)
  return card
}

const buildInterface = () => {
  const root = document.createElement('div')
  root.className = 'fitting-room'
  root.hidden = true
  root.setAttribute('role','dialog')
  root.setAttribute('aria-label','Wardrobe')

  const stage = document.createElement('div')
  stage.className = 'fitting-stage'

  const back = document.createElement('button')
  back.className = 'fitting-back-button'
  back.setAttribute('aria-label','Back to the island')
  back.innerHTML = '<svg viewBox="0 0 24 24"><path d="M15 5 8 12l7 7"/></svg>'

  const title = document.createElement('div')
  title.className = 'fitting-title'
  const heading = document.createElement('strong')
  heading.textContent = 'Wardrobe'
  const status = document.createElement('small')
  status.className = 'fitting-status'
  title.append(heading,status)

  const tray = document.createElement('div')
  tray.className = 'fitting-tray'
  const looks = document.createElement('div')
  looks.className = 'fitting-looks'
  tray.append(looks)

  root.append(stage,back,title,tray)
  document.body.append(root)
  return {root,stage,back,status,tray,looks}
}

export const createFittingRoom = game => {
  const ui = buildInterface()
  const loader = new GLTFLoader()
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
  let catalogLoad = null
  let cards = []
  let isOpen = false
  let revision = 0
  let shownId = null
  let shownModel = null
  let spin = .35
  let dragPointer = null
  let lastDragX = 0
  const sources = new Map()

  const loadCatalog = async () => {
    const response = await fetch(catalogUrl)
    if (!response.ok) throw new Error('Wardrobe catalog is missing')
    return response.json()
  }

  const getCatalog = () => {
    if (!catalogLoad) catalogLoad = loadCatalog()
    return catalogLoad
  }

  const loadPreset = async preset => {
    const url = new URL(`./v1/${preset.file}`,import.meta.url).href
    const gltf = await loader.loadAsync(url)
    return gltf.scene
  }

  const getPreset = preset => {
    let pending = sources.get(preset.id)
    if (!pending) {
      pending = loadPreset(preset)
      sources.set(preset.id,pending)
    }
    return pending
  }

  const forgetPreset = preset => sources.delete(preset.id)

  // The files open in a T-pose. Lower each arm toward the hip so
  // the character stands the way the lookbook shows it.
  const poseArms = model => {
    // The loader strips dots from node names, so look up both forms.
    const names = [['UpperArm.L','UpperArmL'],['UpperArm.R','UpperArmR']]
    const sides = [-1,1]
    names.forEach((name,index) => {
      const bone = model.getObjectByName(name[0]) ?? model.getObjectByName(name[1])
      if (!bone) return
      const side = sides[index]
      const lower = new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),side*1.3)
      bone.quaternion.premultiply(lower)
    })
  }

  const prepareModel = source => {
    const model = cloneSkinned(source)
    model.traverse(part => {
      if (!part.isMesh) return
      part.frustumCulled = false
    })
    poseArms(model)
    return model
  }

  const markSelected = presetId => {
    for (const card of cards) {
      const isSelected = card.dataset.preset === presetId
      card.classList.toggle('isSelected',isSelected)
      card.setAttribute('aria-pressed',String(isSelected))
    }
  }

  const keepCardVisible = presetId => {
    const card = cards.find(item => item.dataset.preset === presetId)
    card?.scrollIntoView({block:'nearest',inline:'center'})
  }

  const showPreset = async preset => {
    const isShown = shownId === preset.id
    if (isShown) return
    const ticket = ++revision
    markSelected(preset.id)
    ui.status.textContent = 'Loading…'
    try {
      const source = await getPreset(preset)
      const isStale = ticket !== revision
      if (isStale) return
      const model = prepareModel(source)
      if (shownModel) turntable.remove(shownModel)
      turntable.add(model)
      shownModel = model
      shownId = preset.id
      ui.status.textContent = preset.label
      writeSavedPreset(catalog,preset,game.canSave)
    } catch (error) {
      console.error(error)
      forgetPreset(preset)
      const isStale = ticket !== revision
      if (isStale) return
      markSelected(shownId)
      ui.status.textContent = 'Could not load this look'
      game.toast('That look could not load')
    }
  }

  const buildCards = () => {
    ui.looks.replaceChildren()
    cards = catalog.presets.map(createCard)
    catalog.presets.forEach((preset,index) => {
      const card = cards[index]
      card.onclick = () => showPreset(preset)
      ui.looks.append(card)
    })
  }

  const getStartingPreset = () => {
    const savedId = readSavedPreset()
    const saved = catalog.presets.find(preset => preset.id === savedId)
    if (saved) return saved
    return catalog.presets.find(preset => preset.id === catalog.defaultPreset) ?? catalog.presets[0]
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

  const open = async () => {
    if (isOpen) return
    isOpen = true
    document.body.classList.add('fitting')
    ui.root.hidden = false
    resize()
    addEventListener('keydown',handleKey)
    addEventListener('resize',resize)
    try {
      catalog = await getCatalog()
    } catch (error) {
      console.error(error)
      catalogLoad = null
      close()
      game.toast('The wardrobe could not open')
      return
    }
    const wasClosed = !isOpen
    if (wasClosed) return
    buildCards()
    const preset = getStartingPreset()
    markSelected(preset.id)
    keepCardVisible(preset.id)
    resize()
    await showPreset(preset)
  }

  const close = () => {
    if (!isOpen) return
    isOpen = false
    revision += 1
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
