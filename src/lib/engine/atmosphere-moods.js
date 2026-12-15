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
    sky:{color:'#ffae66',amount:.42},
    horizon:{color:'#ffbe7a',amount:.58},
    fog:{color:'#f2bf8c',amount:.5},
    light:{color:'#ffa44d',amount:.45},
    power:1.08,hemi:.96
  },
  dreamy:{
    label:'Dreamy',
    sky:{color:'#ef92be',amount:.52},
    horizon:{color:'#ffb8d6',amount:.62},
    fog:{color:'#f2b9d4',amount:.58},
    light:{color:'#ffbad6',amount:.36},
    power:.94,hemi:1.05
  },
  misty:{
    label:'Misty',
    sky:{color:'#9aa8b2',amount:.68},
    horizon:{color:'#bcc8cf',amount:.75},
    fog:{color:'#b8c4cb',amount:.78},
    light:{color:'#cdd9e0',amount:.62},
    power:.62,hemi:1.08
  },
  moonlit:{
    label:'Moonlit',
    sky:{color:'#35559e',amount:.58},
    horizon:{color:'#6182c8',amount:.55},
    fog:{color:'#506ba8',amount:.55},
    light:{color:'#8aa6ff',amount:.72},
    power:.84,hemi:.86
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
const scratchTo = new T.Color()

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
    const toColor = scratchTo.set(toTint.color)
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
