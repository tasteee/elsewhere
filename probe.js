export const probeSteps = {
  direct:{label:'Direct render',shadows:'off',post:'off'},
  shadows:{label:'Shadow maps',shadows:'on',post:'off'},
  effects:{label:'Full-screen effects',shadows:'off',post:'on'},
  combined:{label:'Shadows and effects together',shadows:'on',post:'on'}
}

const storageKey = 'elsewhere-graphics-probe'

export const readLastProbe = () => {
  try {
    return sessionStorage.getItem(storageKey)
  } catch {
    return null
  }
}

export const trackProbe = () => {
  const params = new URLSearchParams(location.search)
  const step = params.get('probe')
  const isProbe = Object.hasOwn(probeSteps,step)
  if (!isProbe) return null

  const record = status => {
    const label = probeSteps[step].label
    const engine = params.get('engine')
    const tier = params.get('tier')
    try {
      sessionStorage.setItem(storageKey,`${label} (${engine}, ${tier}) · ${status}`)
    } catch (error) {
      console.warn('Could not save the graphics probe step',error)
    }
  }

  record('Started')
  return record
}
