import {skyMoods,skyMoodOrder} from './atmosphere-moods.js'

// The sky panel: time slider, cycle speed, mood chips and two
// advanced sliders. It only talks to the atmosphere's API.

const timePresets = [
  {label:'Dawn',hours:6.5},
  {label:'Day',hours:12},
  {label:'Dusk',hours:17.6},
  {label:'Night',hours:0}
]

const cycleChoices = [
  {label:'Off',seconds:0},
  {label:'5 min',seconds:300},
  {label:'2 min',seconds:120},
  {label:'1 min',seconds:60}
]

export const formatClock = hours => {
  const wholeHours = Math.floor(hours)
  const minutes = Math.floor((hours-wholeHours)*60)
  return String(wholeHours).padStart(2,'0')+':'+String(minutes).padStart(2,'0')
}

const createElement = (tag,className,text) => {
  const element = document.createElement(tag)
  if (className) element.className = className
  if (text !== undefined) element.textContent = text
  return element
}

const createChip = (label,onPick) => {
  const chip = createElement('button','sky-chip',label)
  chip.type = 'button'
  chip.onclick = onPick
  return chip
}

const createSlider = (label,min,max,step) => {
  const row = createElement('label','sky-slider-row')
  const name = createElement('span','sky-slider-name',label)
  const value = createElement('span','sky-slider-value')
  const input = createElement('input','sky-slider')
  input.type = 'range'
  input.min = min
  input.max = max
  input.step = step
  row.append(name,value,input)
  return {row,input,value}
}

const setActive = (chip,isActive) => chip.classList.toggle('isActive',isActive)

export const createSkyPanel = sky => {
  const panel = createElement('div','sky-panel')
  panel.hidden = true

  const clock = createElement('strong','sky-clock')
  const timeSlider = createSlider('Time',0,24,.05)
  timeSlider.value.hidden = true

  const presetRow = createElement('div','sky-chip-row')
  const presetChips = timePresets.map(preset => {
    const chip = createChip(preset.label,() => sky.setTime(preset.hours))
    presetRow.append(chip)
    return chip
  })

  const cycleRow = createElement('div','sky-chip-row')
  const cycleChips = cycleChoices.map(choice => {
    const chip = createChip(choice.label,() => chooseCycle(choice.seconds))
    cycleRow.append(chip)
    return chip
  })

  const moodRow = createElement('div','sky-chip-row')
  const moodChips = skyMoodOrder.map(id => {
    const chip = createChip(skyMoods[id].label,() => sky.setMood(id))
    moodRow.append(chip)
    return chip
  })

  const moodSlider = createSlider('Mood strength',0,1,.01)
  const lightSlider = createSlider('Light strength',.4,1.6,.01)

  const chooseCycle = seconds => {
    const shouldCycle = seconds > 0
    const isCycling = sky.getIsCycling()
    if (shouldCycle) sky.setSecondsPerDay(seconds)
    const needsToggle = shouldCycle !== isCycling
    if (needsToggle) sky.toggleCycling()
    refresh()
  }

  timeSlider.input.oninput = () => sky.setTime(Number(timeSlider.input.value))
  moodSlider.input.oninput = () => sky.setMoodStrength(Number(moodSlider.input.value))
  lightSlider.input.oninput = () => sky.setLightStrength(Number(lightSlider.input.value))

  const addSection = (title,content) => {
    const heading = createElement('span','sky-heading',title)
    panel.append(heading,content)
  }

  const header = createElement('div','sky-header')
  header.append(createElement('span','sky-heading','Sky'),clock)
  panel.append(header,timeSlider.row,presetRow)
  addSection('Day length',cycleRow)
  addSection('Mood',moodRow)
  panel.append(moodSlider.row,lightSlider.row)

  const getNearestPresetIndex = hours => {
    const gaps = timePresets.map(preset => {
      const gap = Math.abs(preset.hours-hours)
      return Math.min(gap,24-gap)
    })
    return gaps.indexOf(Math.min(...gaps))
  }

  const getCycleIndex = () => {
    const isCycling = sky.getIsCycling()
    if (!isCycling) return 0
    const seconds = sky.getSecondsPerDay()
    const index = cycleChoices.findIndex(choice => choice.seconds === seconds)
    return index < 0 ? 0 : index
  }

  // Called every frame while the panel is open, so the slider
  // follows the clock when the day is cycling.
  const refresh = () => {
    const hours = sky.getTime()
    clock.textContent = formatClock(hours)
    const isDragging = document.activeElement === timeSlider.input
    if (!isDragging) timeSlider.input.value = hours
    const nearestIndex = getNearestPresetIndex(hours)
    presetChips.forEach((chip,index) => setActive(chip,index === nearestIndex))
    const cycleIndex = getCycleIndex()
    cycleChips.forEach((chip,index) => setActive(chip,index === cycleIndex))
    const moodId = sky.getMood()
    moodChips.forEach((chip,index) => setActive(chip,skyMoodOrder[index] === moodId))
    const isMoodDragging = document.activeElement === moodSlider.input
    if (!isMoodDragging) moodSlider.input.value = sky.getMoodStrength()
    const isLightDragging = document.activeElement === lightSlider.input
    if (!isLightDragging) lightSlider.input.value = sky.getLightStrength()
  }

  const toggle = () => {
    panel.hidden = !panel.hidden
    const isOpen = !panel.hidden
    if (isOpen) refresh()
    return isOpen
  }

  const close = () => { panel.hidden = true }
  const update = () => {
    const isOpen = !panel.hidden
    if (isOpen) refresh()
  }

  return {element:panel,toggle,close,update}
}
