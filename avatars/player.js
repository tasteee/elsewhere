import * as T from 'three/webgpu'
import {createAvatar,getSource,loadCatalog} from './wardrobe.js'
import {readProfile} from './profile.js'

// The export is about 1.69 tall and the player is about 2.4, so
// the imported model is scaled once and kept at that size.
const modelScale = 1.42
const waistHeight = 1.05

// Mounts the rigged character under the waist pivot. The fallback
// stays visible until the model is dressed and posed.
export const createPlayerAvatar = game => {
  const mount = new T.Group()
  mount.position.y = -waistHeight
  game.waist.add(mount)

  let avatar = null
  let isLoading = false
  let currentStance = 'stand'
  const localTarget = new T.Vector3()
  const yaw = {value:0,velocity:0}
  const pitch = {value:0,velocity:0}

  const getLatestProfile = catalog => readProfile(catalog).active

  const show = () => {
    avatar.setStance(currentStance)
    avatar.pose(0,0,.26)
    mount.add(avatar.root)
    game.fallback.visible = false
  }

  const start = async () => {
    if (avatar || isLoading) return
    isLoading = true
    try {
      const catalog = await loadCatalog()
      const profile = getLatestProfile(catalog)
      const preset = catalog.presets.find(item => item.id === catalog.defaultPreset) ?? catalog.presets[0]
      const baseScene = await getSource(preset)
      const created = createAvatar(catalog,baseScene)
      created.root.scale.setScalar(modelScale)
      await created.setLook(profile)
      avatar = created
      show()
    } catch (error) {
      console.error(error)
      game.toast('Your character could not load')
    } finally {
      isLoading = false
    }
  }

  // Call after the wardrobe closes to pick up the saved look.
  const refresh = async () => {
    const isReady = Boolean(avatar)
    if (!isReady) return start()
    try {
      const catalog = await loadCatalog()
      await avatar.setLook(getLatestProfile(catalog))
    } catch (error) {
      console.error(error)
      game.toast('Your look could not be updated')
    }
  }

  const animate = (stride,tuck,dt) => avatar?.pose(stride,tuck,dt)

  const setStance = stance => {
    currentStance = stance
    avatar?.setStance(stance)
  }

  const dampAngle = (axis,goal,dt) => {
    const stiffness = 30
    const gap = axis.value-goal
    const impulse = axis.velocity+stiffness*gap
    const decay = Math.exp(-stiffness*dt)
    axis.value = goal+(gap+impulse*dt)*decay
    axis.velocity = (axis.velocity-stiffness*impulse*dt)*decay
  }

  const lookAt = (target,dt) => {
    let yawGoal = 0
    let pitchGoal = 0
    if (target) {
      mount.worldToLocal(localTarget.copy(target))
      const range = Math.hypot(localTarget.x,localTarget.z)
      yawGoal = T.MathUtils.clamp(Math.atan2(localTarget.x,localTarget.z),-.611,.611)
      pitchGoal = T.MathUtils.clamp(Math.atan2(2.04-localTarget.y,range),-.262,.262)
    }
    dampAngle(yaw,yawGoal,dt)
    dampAngle(pitch,pitchGoal,dt)
    avatar?.setGaze(yaw.value,pitch.value)
    game.fallbackHead.rotation.set(pitch.value,yaw.value,0,'YXZ')
  }

  return {start,refresh,animate,setStance,lookAt}
}
