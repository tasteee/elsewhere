// Phones skip the post chain, so a soft vignette is a plain
// overlay on top of the canvas. It deepens at night.

const dayStrength = .14
const nightStrength = .36

export const createVignette = () => {
  const overlay = document.createElement('div')
  overlay.className = 'screen-vignette'
  document.body.append(overlay)
  let lastStrength = -1

  const update = night => {
    const strength = dayStrength+(nightStrength-dayStrength)*night
    const hasChanged = Math.abs(strength-lastStrength) > .004
    if (!hasChanged) return
    lastStrength = strength
    overlay.style.setProperty('--vignette-strength',strength.toFixed(3))
  }

  return {update}
}
