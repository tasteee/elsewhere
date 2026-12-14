const createSound = () => {
  let context
  let voice
  let gain

  const unlock = () => {
    const AudioEngine = window.AudioContext || window.webkitAudioContext
    if (!AudioEngine) return
    try {
      context ??= new AudioEngine()
      const suspended = context.state==='suspended'
      if (suspended) context.resume().catch(console.warn)
    } catch (error) {
      console.warn('Map audio unavailable',error)
    }
  }

  const stop = () => {
    if (!voice) return
    const now = context.currentTime
    gain.gain.cancelScheduledValues(now)
    gain.gain.setTargetAtTime(0,now,.016)
    voice.stop(now+.09)
    voice = null
  }

  const stretch = amount => {
    const ready = context?.state==='running'
    if (!ready) return
    const now = context.currentTime
    const frequency = 155*2**(amount*1.85)
    if (!voice) {
      voice = context.createOscillator()
      gain = context.createGain()
      voice.type = 'triangle'
      voice.frequency.value = 145
      gain.gain.value = 0
      voice.connect(gain).connect(context.destination)
      voice.start()
    }
    voice.frequency.setTargetAtTime(frequency,now,.04)
    gain.gain.cancelScheduledValues(now)
    gain.gain.setTargetAtTime(.028+amount*.018,now,.018)
    gain.gain.setTargetAtTime(0,now+.07,.075)
  }

  const pop = () => {
    stop()
    const ready = context?.state==='running'
    if (!ready) return
    const now = context.currentTime
    const note = context.createOscillator()
    const envelope = context.createGain()
    note.frequency.setValueAtTime(810,now)
    note.frequency.exponentialRampToValueAtTime(135,now+.085)
    envelope.gain.setValueAtTime(0,now)
    envelope.gain.linearRampToValueAtTime(.135,now+.004)
    envelope.gain.exponentialRampToValueAtTime(.0001,now+.13)
    note.connect(envelope).connect(context.destination)
    note.start(now)
    note.stop(now+.14)
  }

  return {unlock,stretch,stop,pop}
}

export const createStretch = (select, ui) => {
  const sound = createSound()
  const meter = ui ? null : document.getElementById('mapMeter')
  const label = ui ? null : document.getElementById('mapHint')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let desired = 0
  let progress = 0
  let canCommit = false
  let hideTimer

  const setHintText = (message, visible) => {
    if (ui) {
      ui.setHint(visible ? message : '')
      return
    }
    if (!label) return
    if (visible) label.textContent = message
    label.hidden = !visible
  }

  const setMeter = value => {
    if (ui) {
      ui.setMeter(value)
      return
    }
    if (meter) meter.style.strokeDashoffset = String(value)
  }

  const hide = () => {
    clearTimeout(hideTimer)
    setHintText('', false)
  }

  const hint = message => {
    hide()
    setHintText(message, true)
    hideTimer = setTimeout(hide,1900)
  }

  const atLimit = () => hint('Fully zoomed out · Pinch again for Map')

  const release = () => {
    if (canCommit) hide()
    canCommit = false
    desired = 0
    sound.stop()
  }

  const pull = amount => {
    const retract = amount<=0
    if (retract) return release()
    if (!canCommit) {
      hide()
      setHintText('Keep pinching for Map · Release to stay', true)
    }
    canCommit = true
    desired = amount
    sound.stretch(amount)
  }

  const commit = () => {
    canCommit = false
    desired = 0
    sound.pop()
    select('map')
    hint('Spread two fingers to return to Wide')
  }

  const update = dt => {
    const idle = !desired && !progress
    if (idle) return 0
    // Rate-limit fast pinches so a quick flick can be canceled.
    const step = desired>progress ? dt/.45 : dt*7
    const delta = Math.max(-step,Math.min(step,desired-progress))
    progress += delta
    setMeter(1-progress)
    const isFull = canCommit && progress>=1
    if (isFull) commit()
    if (reduced.matches) return 0
    const elastic = 1-(1-progress)**2
    return elastic
  }

  return {unlock:sound.unlock,atLimit,release,pull,update,hide}
}
