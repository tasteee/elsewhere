// Phones skip the post chain, so two plain overlays stand in for
// the grade. A soft vignette deepens at night, and a flat color
// layer (multiply) tints the whole picture: warm at low sun,
// cool blue at night. Both only change when the sky changes.

const dayStrength = .14
const nightStrength = .36
const nightTint = [.72,.79,1]
const lightPull = .32
const moodPull = .16
const nightPull = .55

const toByte = value => Math.round(Math.min(1,Math.max(0,value))*255)

export const createVignette = () => {
  const overlay = document.createElement('div')
  overlay.className = 'screen-vignette'
  const grade = document.createElement('div')
  grade.className = 'screen-grade'
  document.body.append(overlay,grade)
  let lastKey = ''

  /**
   * @param {number} night
   * @param {{ r: number, g: number, b: number }} lightColor
   * @param {{ color: { r: number, g: number, b: number }, strength: number } | null} [moodAura]
   */
  const update = (night,lightColor,moodAura = null) => {
    const strength = dayStrength+(nightStrength-dayStrength)*night
    const auraStrength = (moodAura?.strength ?? 0)*moodPull
    const aura = moodAura?.color
    const channels = [lightColor.r,lightColor.g,lightColor.b]
    const auraChannels = aura ? [aura.r,aura.g,aura.b] : [1,1,1]
    const tinted = channels.map((channel,index) => {
      const dayValue = 1+(channel-1)*lightPull
      const nightValue = 1+(nightTint[index]-1)*nightPull
      const base = dayValue+(nightValue-dayValue)*night
      return base*(1+(auraChannels[index]-1)*auraStrength)
    })
    const tint = 'rgb('+tinted.map(toByte).join(' ')+')'
    const key = strength.toFixed(2)+tint
    if (key === lastKey) return
    lastKey = key
    overlay.style.setProperty('--vignette-strength',strength.toFixed(3))
    grade.style.setProperty('--grade-tint',tint)
  }

  return {update}
}
