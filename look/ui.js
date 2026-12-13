// Chip rows for moods, layers and quality. Pure DOM, no state
// of its own: the page passes state in and gets presses out.

const createChip = (label,onPress) => {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'look-chip'
  button.textContent = label
  button.addEventListener('click',onPress)
  return button
}

const markChip = (chip,isOn) => {
  chip.classList.toggle('isOn',isOn)
  chip.setAttribute('aria-pressed',String(isOn))
}

export const createControls = options => {
  const moodRow = document.getElementById('moodRow')
  const layerRow = document.getElementById('layerRow')
  const tierRow = document.getElementById('tierRow')
  const engineRow = document.getElementById('engineRow')
  const moodChips = new Map()
  const layerChips = new Map()

  for (const moodId of options.moodOrder) {
    const label = options.moods[moodId].label
    const chip = createChip(label,() => options.onMood(moodId))
    moodChips.set(moodId,chip)
    moodRow.append(chip)
  }

  for (const layer of options.layers) {
    const chip = createChip(layer.label,() => options.onLayer(layer.id))
    const isAvailable = options.isLayerAvailable(layer)
    chip.disabled = !isAvailable
    if (!isAvailable) chip.title = 'Not used on this quality tier'
    layerChips.set(layer.id,chip)
    layerRow.append(chip)
  }

  for (const tierId of options.tierOrder) {
    const label = options.tierSettings[tierId].label
    const chip = createChip(label,() => options.onTier(tierId))
    const isCurrent = tierId === options.currentTier
    markChip(chip,isCurrent)
    tierRow.append(chip)
  }

  for (const engineId of options.engineOrder) {
    const label = options.engineLabels[engineId]
    const chip = createChip(label,() => options.onEngine(engineId))
    const isCurrent = engineId === options.currentEngine
    markChip(chip,isCurrent)
    engineRow.append(chip)
  }

  const sync = state => {
    for (const [moodId,chip] of moodChips) markChip(chip,moodId === state.mood)
    for (const [layerId,chip] of layerChips) markChip(chip,state.layers[layerId] === true)
  }

  return {sync}
}
