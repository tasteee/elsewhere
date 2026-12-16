export type CameraView = 'follow' | 'map'
export type GameMode = 'play' | 'build' | 'furnish' | 'wardrobe' | 'photo'

export interface PlaySelection {
  uid: string
  name: string
  count: number
  lift: number
  rotationDeg: number
  isCarrying: boolean
}

export interface InteractOption {
  id: string
  label: string
  icon: string
  requiredState?: string
}

const HINT_STORAGE_KEY = 'elsewhere.play-hint'

const readHintRetired = (): boolean => {
  try {
    return localStorage.getItem(HINT_STORAGE_KEY) === 'done'
  } catch {
    return false
  }
}

class GameState {
  hasTouch = typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0
  isMobile = typeof window !== 'undefined' && (this.hasTouch || window.innerWidth < 800)

  mode = $state<GameMode>('play')
  activeView = $state<CameraView>('follow')
  problem = $state<string | null>(null)

  toastText = $state('')
  toastVisible = $state(false)
  private toastTimer: ReturnType<typeof setTimeout> | undefined

  hintRetired = $state(readHintRetired())
  hintText = $state(
    this.hasTouch
      ? 'Drag to look · Tap objects to use them'
      : 'WASD to walk · Shift to run · Hold an item to select & move'
  )
  private didRotate = false
  private didInteract = false
  private tutorialMovement = 0

  jumpLabel = $state('Jump')
  jumpReady = $state(false)
  jumpEngaged = $state(false)

  skyPanelOpen = $state(false)
  settingsOpen = $state(false)
  isPhotoEnabled = $state(false)

  debugText = $state<string | null>(null)

  interactVisible = $state(false)
  interactKey = $state('')
  interactName = $state('')
  interactOptions = $state.raw<InteractOption[]>([])
  interactSelectedIndex = $state(0)
  interactSelectedStep = $state(0)
  interactPip = $state.raw<{ visible: boolean; x: number; y: number }>({ visible: false, x: 0, y: 0 })
  interactRipple = $state.raw<{ visible: boolean; x: number; y: number; scale: number; opacity: number }>({
    visible: false,
    x: 0,
    y: 0,
    scale: 0.35,
    opacity: 0
  })

  playSelection = $state<PlaySelection | null>(null)

  // Runtime callbacks wired by IslandScene
  onSelectView: (view: CameraView) => void = () => {}
  onJump: () => void = () => {}
  onOpenPhoto: () => void = () => {}
  onPickInteract: (key: string, optionId: string) => void = () => {}
  onPlayRotate: (dir: number) => void = () => {}
  onPlayLift: (delta: number) => void = () => {}
  onPlayResetLift: () => void = () => {}
  onPlayDeselect: () => void = () => {}

  showProblem = (message: string) => {
    this.problem = message
  }

  toast = (message: string) => {
    this.toastText = message
    this.toastVisible = true
    clearTimeout(this.toastTimer)
    this.toastTimer = setTimeout(() => {
      this.toastVisible = false
    }, 2300)
  }

  retireHint = () => {
    if (this.hintRetired) return
    this.hintRetired = true
    try {
      localStorage.setItem(HINT_STORAGE_KEY, 'done')
    } catch (error) {
      console.warn('Could not save tutorial progress', error)
    }
  }

  trackHint = (gesture: 'rotate' | 'interact' | 'move', dt = 0) => {
    if (this.hintRetired) return
    if (gesture === 'rotate') this.didRotate = true
    if (gesture === 'interact') this.didInteract = true
    if (gesture === 'move') this.tutorialMovement += dt
    if ((this.didRotate && this.didInteract) || this.tutorialMovement >= 4) {
      this.retireHint()
    }
  }

  setJumpState = (label: string, isReady = false) => {
    if (this.jumpLabel === label && this.jumpReady === isReady) return
    this.jumpLabel = label
    this.jumpReady = isReady
    this.jumpEngaged = label === 'Stand up'
  }

  closeSceneTools = () => {
    this.skyPanelOpen = false
  }
}

export const gameState = new GameState()
