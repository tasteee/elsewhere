// Mood presets. Each is plain data, so moods can be saved,
// loaded and blended later. Colors are sRGB hex. Light units
// follow three.js physical lights (lux for the sky light,
// candela for lamps), scaled by each lamp's own power.

const allLayersOff = {
  palette:false,
  crafted:false,
  lamps:false,
  shadows:true,
  bakedOcclusion:false,
  screenOcclusion:false,
  edges:false,
  bounce:false,
  glow:false,
  grade:false
}

const allLayersOn = {
  palette:true,
  crafted:true,
  lamps:true,
  shadows:true,
  bakedOcclusion:true,
  screenOcclusion:true,
  edges:true,
  bounce:true,
  glow:true,
  grade:true
}

const neutralGrade = {
  shadowTint:'#ffffff',
  highlightTint:'#ffffff',
  saturation:1,
  contrast:1,
  vignette:0
}

export const moods = {
  before:{
    label:'Before',
    layers:allLayersOff,
    background:'#a8dfe1',
    toneMapping:'aces',
    exposure:1,
    sky:{color:'#fff4db',intensity:2.3,from:[-.68,.67,.28],windowBounce:0},
    hemisphere:{sky:'#fff9eb',ground:'#9cb5ba',intensity:1.6},
    environment:{top:'#ffffff',horizon:'#ffffff',bottom:'#ffffff',intensity:0},
    lamps:.8,
    strings:.8,
    screen:.8,
    windowGlow:{color:'#000000',intensity:0},
    bloom:{strength:0,radius:.5,threshold:1},
    screenOcclusion:0,
    grade:neutralGrade
  },
  daylight:{
    label:'Daylight',
    layers:{...allLayersOn,lamps:false},
    background:'#a6bb8f',
    toneMapping:'aces',
    exposure:1.15,
    sky:{color:'#fff2df',intensity:3.4,from:[.42,.78,-.47],windowBounce:.6},
    hemisphere:{sky:'#dbe7f3',ground:'#8f6a4c',intensity:1.1},
    environment:{top:'#d3e2f1',horizon:'#ebdfcd',bottom:'#8a6a4f',intensity:.5},
    lamps:.35,
    strings:.4,
    screen:.5,
    windowGlow:{color:'#dfeefa',intensity:.35},
    bloom:{strength:.22,radius:.5,threshold:1},
    screenOcclusion:.95,
    grade:{shadowTint:'#f1f0ff',highlightTint:'#fff7ec',saturation:1.06,contrast:1.04,vignette:.22}
  },
  golden:{
    label:'Golden hour',
    layers:allLayersOn,
    background:'#d6a37a',
    toneMapping:'aces',
    exposure:1.05,
    sky:{color:'#ffb066',intensity:4.2,from:[.62,.36,-.7],windowBounce:.7},
    hemisphere:{sky:'#a9b7dc',ground:'#8a5a3a',intensity:.6},
    environment:{top:'#9eafd6',horizon:'#f0bf90',bottom:'#7a5238',intensity:.42},
    lamps:.45,
    strings:.6,
    screen:.4,
    windowGlow:{color:'#ffc98f',intensity:.6},
    bloom:{strength:.35,radius:.55,threshold:.95},
    screenOcclusion:.95,
    grade:{shadowTint:'#e4e1ff',highlightTint:'#fff0da',saturation:1.1,contrast:1.06,vignette:.3}
  },
  night:{
    label:'Cozy night',
    layers:allLayersOn,
    background:'#1a130f',
    toneMapping:'aces',
    exposure:1.15,
    sky:{color:'#9fb4ff',intensity:.35,from:[.35,.82,-.45],windowBounce:0},
    hemisphere:{sky:'#3a4566',ground:'#2a1c12',intensity:.14},
    environment:{top:'#1b2236',horizon:'#2a2420',bottom:'#22180f',intensity:.3},
    lamps:1,
    strings:1,
    screen:1,
    windowGlow:{color:'#7f97d6',intensity:.22},
    bloom:{strength:.75,radius:.6,threshold:.9},
    screenOcclusion:.8,
    grade:{shadowTint:'#dad9ff',highlightTint:'#fff0dc',saturation:1.08,contrast:1.08,vignette:.45}
  }
}

export const moodOrder = ['before','daylight','golden','night']
