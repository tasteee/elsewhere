const couchWords = /\b(sofa|couch|loveseat|settee|daybed|futon|sectional)s?\b/i
const bedWords = /\b(bed|cot|bunk|hammock|mattress)s?\b/i
const seatWords = /\b(chair|stool|bench|recliner|armchair|ottoman|pew|throne)s?\b/i
const wardrobePattern = /dresser|wardrobe/i

export const isWardrobeRecord = record => {
  const asset = record?.asset
  const isFurniture = asset?.category === 'furniture'
  return isFurniture && wardrobePattern.test(asset.name || '')
}

const getSeatLabel = name => {
  if (couchWords.test(name)) return 'Sofa'
  if (bedWords.test(name)) return 'Bed'
  const word = name.match(seatWords)?.[1]
  if (!word) return null
  return word[0].toUpperCase()+word.slice(1).toLowerCase()
}

const buildAction = (id,label,icon,priority,execute,extra = {}) => ({
  id,label,icon,priority,execute,isAvailable:() => true,
  canTriggerFromRange:true,...extra
})

const sit = buildAction('sit','Sit','sit',2,context => context.startSeat('sit'),{targetState:'sit'})
const lie = buildAction('lie','Lie down','lie',1,context => context.startSeat('lie'),{targetState:'lie'})
const bedLie = {...lie,priority:3}
export const lieFromSeat = {...lie,requiredState:'sit'}
// A tap on a dresser only offers the verb. Entering takes the button.
const wardrobe = buildAction('wardrobe','Change outfit','hanger',3,context => context.openWardrobe(),{
  canTriggerFromRange:false
})
const turnOn = buildAction('light-on','Turn on','light-on',2,context => context.setLight('always'))
const turnOff = buildAction('light-off','Turn off','light-off',2,context => context.setLight('off'))
const lightFire = {...turnOn,label:'Light'}
const putOut = {...turnOff,label:'Put out'}
const toggleDoor = context => context.toggleDoor()
const openDoor = buildAction('door','Open door','door-open',2,toggleDoor)
const closeDoor = buildAction('door','Close door','door-close',2,toggleDoor)
const openGarage = {...openDoor,label:'Open garage'}
const closeGarage = {...closeDoor,label:'Close garage'}

export const getInteractableSpec = (record,light) => {
  const catalogTitle = record.asset.name ?? ''
  const seatLabel = getSeatLabel(catalogTitle)
  const hasWardrobe = isWardrobeRecord(record)
  if (!seatLabel && !light && !hasWardrobe) return null
  const actions = []
  if (hasWardrobe) actions.push(wardrobe)
  if (light) {
    const isFire = light.kind === 'fire'
    const on = isFire ? lightFire : turnOn
    const off = isFire ? putOut : turnOff
    actions.push({...on,isAvailable:context => !context.isLit})
    actions.push({...off,isAvailable:context => context.isLit})
  }
  if (seatLabel === 'Bed') actions.push(bedLie)
  if (seatLabel) actions.push(sit)
  const isSofa = seatLabel === 'Sofa'
  if (isSofa) actions.push(lie)
  actions.sort((first,second) => second.priority-first.priority)
  const isLoveseat = /loveseat/i.test(catalogTitle)
  const sofaSeats = isLoveseat ? 2 : 3
  const seatCount = isSofa ? sofaSeats : Number(Boolean(seatLabel))
  const displayName = seatLabel ?? (hasWardrobe ? 'Wardrobe' : light.kind === 'fire' ? 'Fire' : 'Lamp')
  const catalogSubtitle = catalogTitle.split(/[·—]/)[1]?.trim() ?? ''
  return {id:record.uid,displayName,catalogSubtitle,interactRadius:1.6,seatCount,actions}
}

export const getDoorSpec = entry => {
  const isGarage = entry.port.kind === 'garage'
  const open = isGarage ? openGarage : openDoor
  const close = isGarage ? closeGarage : closeDoor
  const actions = [
    {...open,isAvailable:context => !context.isOpen},
    {...close,isAvailable:context => context.isOpen}
  ]
  return {
    id:'door:'+entry.port.id,displayName:isGarage ? 'Garage door' : 'Door',
    catalogSubtitle:'',interactRadius:1.6,seatCount:0,actions
  }
}
