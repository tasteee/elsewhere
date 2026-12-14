// Phones skip the post chain, so two plain overlays stand in for
// the grade. A soft vignette deepens at night, and a flat color
// layer (multiply) tints the whole picture: warm at low sun,
// cool blue at night. Both only change when the sky changes.

const dayStrength = .14
const nightStrength = .36
const nightTint = [.72,.79,1]
const lightPull = .3
const nightPull = .55

const toByte = value => Math.round(Math.min(1,Math.max(0,value))*255)

export const createVignette = () => {
  const overlay = document.createElement('div')
  overlay.className = 'screen-vignette'
  const grade = document.createElement('div')
  grade.className = 'screen-grade'
  document.body.append(overlay,grade)
  let lastKey = ''

  const update = (night,lightColor) => {
    const strength = dayStrength+(nightStrength-dayStrength)*night
    const channels = [lightColor.r,lightColor.g,lightColor.b]
    const tinted = channels.map((channel,index) => {
      const dayValue = 1+(channel-1)*lightPull
      const nightValue = 1+(nightTint[index]-1)*nightPull
      return dayValue+(nightValue-dayValue)*night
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
