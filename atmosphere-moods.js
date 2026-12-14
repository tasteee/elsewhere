import * as T from 'three/webgpu'

// Moods for the game sky. Each is plain data: how far to pull
// each sky color toward a tint (amount 0 to 1), plus light
// multipliers. Moods blend, so changing mood eases over time.
// "Natural" is no change at all.

const noTint = {color:'#ffffff',amount:0}

export const skyMoods = {
  natural:{
    label:'Natural',
    sky:noTint,horizon:noTint,fog:noTint,light:noTint,
    power:1,hemi:1
  },
  golden:{
    label:'Golden',
    sky:{color:'#ffb978',amount:.25},
    horizon:{color:'#ffc58a',amount:.45},
    fog:{color:'#f0c8a0',amount:.4},
    light:{color:'#ffb066',amount:.5},
    power:1.05,hemi:.95
  },
  dreamy:{
    label:'Dreamy',
    sky:{color:'#f3a6c8',amount:.35},
    horizon:{color:'#ffc6dc',amount:.5},
    fog:{color:'#f4c9dc',amount:.5},
    light:{color:'#ffd0e0',amount:.35},
    power:.95,hemi:1.05
  },
  misty:{
    label:'Misty',
    sky:{color:'#aab6bd',amount:.6},
    horizon:{color:'#c7d0d4',amount:.7},
    fog:{color:'#c3ccd0',amount:.7},
    light:{color:'#dfe6ea',amount:.5},
    power:.7,hemi:1.1
  },
  moonlit:{
    label:'Moonlit',
    sky:{color:'#3a5aa0',amount:.4},
    horizon:{color:'#6f8fd0',amount:.4},
    fog:{color:'#5d78b4',amount:.4},
    light:{color:'#9fb4ff',amount:.55},
    power:.9,hemi:.9
  }
}

export const skyMoodOrder = ['natural','golden','dreamy','misty','moonlit']

const tintKeys = ['sky','horizon','fog','light']

export const createMoodState = () => {
  const state = {power:1,hemi:1}
  for (const key of tintKeys) state[key] = {color:new T.Color(),amount:0}
  return state
}

const scratchColor = new T.Color()

// Blends two moods by share (0 = from, 1 = to) into output.
export const blendMoods = (from,to,share,output) => {
  for (const key of tintKeys) {
    const fromTint = from[key]
    const toTint = to[key]
    const fromWeight = fromTint.amount
    const toWeight = toTint.amount
    const totalWeight = fromWeight*(1-share)+toWeight*share
    const hasTint = totalWeight > 0
    scratchColor.set(fromTint.color)
    const toColor = new T.Color(toTint.color)
    const isFromEmpty = fromWeight === 0
    const isToEmpty = toWeight === 0
    if (isFromEmpty) scratchColor.copy(toColor)
    if (!isFromEmpty && !isToEmpty) scratchColor.lerp(toColor,share)
    output[key].color.copy(scratchColor)
    output[key].amount = hasTint ? totalWeight : 0
  }
  output.power = from.power+(to.power-from.power)*share
  output.hemi = from.hemi+(to.hemi-from.hemi)*share
}
