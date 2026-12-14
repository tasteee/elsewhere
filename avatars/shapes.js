export const eyeShapes = [
  {label:'Round',Almond:0,Upturn:0},
  {label:'Almond',Almond:1,Upturn:0},
  {label:'Upturned',Almond:.5,Upturn:.8}
]

export const shapeControls = [
  {key:'Build',label:'Build',max:.35},
  {key:'Shoulders',label:'Shoulders',max:.35},
  {key:'StraightChest',label:'Chest shape',max:.35},
  {key:'Waist',label:'Waist',max:.35},
  {key:'Hips',label:'Hips',max:.35},
  {key:'FaceWidth',label:'Face width',max:.5},
  {key:'Chin',label:'Chin shape',max:.5}
]

export const eyeTilt = {key:'Upturn',label:'Eye tilt',min:-.4,max:1}

const shapeLimits = [
  ...shapeControls,
  {key:'Almond',max:1},
  eyeTilt
]

export const cleanShapes = rawShapes => {
  const shapes = {}
  for (const control of shapeLimits) {
    const weight = rawShapes?.[control.key]
    const isValid = Number.isFinite(weight)
    if (!isValid) continue
    const minimum = control.min ?? 0
    const clamped = Math.min(control.max,Math.max(minimum,weight))
    shapes[control.key] = clamped
  }
  return shapes
}

const getBlinkDelay = () => 2.2 + Math.random()*3.2
const blinkLength = .19

export const createShapePlayer = root => {
  let shapes = {}
  let eyeMeshes = []
  let blink = 0
  let untilBlink = getBlinkDelay()

  const setWeight = (mesh,key,weight) => {
    const target = mesh.morphTargetDictionary[key]
    const hasTarget = target !== undefined
    if (hasTarget) mesh.morphTargetInfluences[target] = weight
  }

  const setBlink = weight => {
    blink = weight
    const openness = 1-weight
    const almond = (shapes.Almond ?? 0)*openness
    const upturn = (shapes.Upturn ?? 0)*openness
    for (const mesh of eyeMeshes) {
      setWeight(mesh,'Almond',almond)
      setWeight(mesh,'Upturn',upturn)
      setWeight(mesh,'Blink',weight)
    }
  }

  const setShapes = values => {
    shapes = values
    eyeMeshes = []
    root.traverse(mesh => {
      if (!mesh.morphTargetDictionary) return
      for (const control of shapeControls) {
        const weight = shapes[control.key] ?? 0
        setWeight(mesh,control.key,weight)
      }
      const canBlink = mesh.morphTargetDictionary.Blink !== undefined
      if (canBlink) eyeMeshes.push(mesh)
    })
    setBlink(blink)
  }

  const updateBlink = dt => {
    untilBlink -= dt
    const isWaiting = untilBlink > 0
    if (isWaiting) return
    const age = -untilBlink
    const isDone = age >= blinkLength
    if (isDone) {
      untilBlink = getBlinkDelay()
      setBlink(0)
      return
    }
    const progress = age/blinkLength
    const weight = Math.sin(Math.PI*progress)
    setBlink(weight)
  }

  const blinkNow = () => {
    untilBlink = -blinkLength*.25
  }

  return {setShapes,updateBlink,blinkNow}
}
