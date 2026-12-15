import {skyMoods} from './atmosphere-moods.js'

const key = 'elsewhere-custom-moods-v1'

export const moodExamples = {
  cozy:{...skyMoods.golden,label:'Cozy night',sky:{color:'#533855',amount:.24},hemi:.85},
  neon:{...skyMoods.moonlit,label:'Neon night',horizon:{color:'#9a3aaa',amount:.65},light:{color:'#72b5ff',amount:.53}}
}

export const readMoods = () => {
  try {
    const known = JSON.parse(localStorage.getItem(key))
    return Array.isArray(known) ? known.filter(item => item && typeof item.name === 'string' && item.mood?.sky) : []
  } catch (error) {
    console.warn('Custom moods unavailable',error)
    return []
  }
}

const writeMoods = list => {
  try {
    localStorage.setItem(key,JSON.stringify(list.slice(-30)))
    return true
  } catch (error) {
    console.warn('Could not save mood',error)
    return false
  }
}

// Overwriting keeps a mood's place in the list; a new one goes to the end.
export const storeMood = (name,mood) => {
  const list = readMoods()
  const index = list.findIndex(item => item.name === name)
  list.splice(index < 0 ? list.length : index,1,{name,mood})
  return writeMoods(list)
}

export const insertMood = (name,mood,index) => {
  const list = readMoods()
  list.splice(index,0,{name,mood})
  return writeMoods(list)
}

export const removeMood = name => writeMoods(readMoods().filter(item => item.name !== name))

export const renameMood = (name,next) => writeMoods(readMoods().map(item =>
  item.name === name ? {name:next,mood:{...item.mood,label:next}} : item))
