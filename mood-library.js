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

export const storeMood = (name,mood) => {
  const existing = readMoods().filter(item => item.name !== name)
  existing.push({name,mood})
  try {
    localStorage.setItem(key,JSON.stringify(existing.slice(-30)))
    return true
  } catch (error) {
    console.warn('Could not save mood',error)
    return false
  }
}
