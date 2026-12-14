import * as T from 'three/webgpu'
import {
  pass,mrt,output,emissive,normalView,packNormalToRGB,unpackRGBToNormal,sample,
  uniform,color,float,vec2,vec3,vec4,uv,dot,mix,smoothstep,clamp,abs,
  step,length,sign,renderOutput,screenCoordinate,interleavedGradientNoise,
  perspectiveDepthToViewZ,select,getViewPosition,getScreenPosition,cameraViewMatrix,
  cameraProjectionMatrix,Fn
} from 'three/tsl'
import {ao} from 'three/addons/tsl/display/GTAONode.js'
import {denoise} from 'three/addons/tsl/display/DenoiseNode.js'
import {bloom} from 'three/addons/tsl/display/BloomNode.js'

// One render pipeline for every tier. The scene draws once into
// a pass; High adds screen AO, edges and bloom before the tone
// mapping step. The grade always runs last, in display space.
// The graph is rebuilt only when the set of effects changes.
//
// The scene clears to transparent, and the mood's background
// color is laid behind it after tone mapping. Tone mapping the
// background would crush dark backgrounds to black.

const lumaWeights = vec3(.2126,.7152,.0722)

const toneMappings = {
  aces:T.ACESFilmicToneMapping,
  agx:T.AgXToneMapping,
  neutral:T.NeutralToneMapping
}

const createGradeUniforms = () => ({
  shadowTint:uniform(color(1,1,1)),
  highlightTint:uniform(color(1,1,1)),
  saturation:uniform(1),
  contrast:uniform(1),
  vignette:uniform(0),
  aspect:uniform(1)
})

// Split toning, saturation, contrast, vignette and a little
// dither against banding in the dark.
const buildGrade = (input,grade) => {
  const luma = dot(input,lumaWeights)
  const toneShare = smoothstep(float(0),float(.85),luma)
  const toned = input.mul(mix(grade.shadowTint,grade.highlightTint,toneShare))
  const tonedLuma = dot(toned,lumaWeights)
  const saturated = mix(vec3(tonedLuma),toned,grade.saturation)
  const contrasted = saturated.sub(.5).mul(grade.contrast).add(.5)
  const fromCenter = uv().sub(.5).mul(vec2(grade.aspect,1))
  const falloff = smoothstep(float(.35),float(1.05),length(fromCenter))
  const vignetted = contrasted.mul(float(1).sub(grade.vignette.mul(falloff)))
  const noise = interleavedGradientNoise(screenCoordinate.xy)
  const dither = noise.sub(.5).div(255)
  return vignetted.add(dither)
}

// Screen-space edge shading. Outer edges catch a little light
// and inner creases darken, like a soft bevel.
const createEdgeBuilder = (camera,normalTexture,depthTexture,edge) => {
  const projectionInverse = uniform(camera.projectionMatrixInverse)

  const readDistance = sampleUv => {
    const depth = depthTexture.sample(sampleUv).x
    return perspectiveDepthToViewZ(depth,edge.near,edge.far).negate()
  }

  const readNormal = sampleUv => normalTexture.sample(sampleUv).xyz.mul(2).sub(1)

  // Texture rows may run up or down the screen depending on the
  // backend. Measure which way, so "up" is really up.
  const getVerticalSign = () => {
    const higher = getViewPosition(vec2(.5,.75),float(.5),projectionInverse).y
    const lower = getViewPosition(vec2(.5,.25),float(.5),projectionInverse).y
    return sign(higher.sub(lower))
  }

  return Fn(([base]) => {
    const centerUv = uv()
    const centerDepth = depthTexture.sample(centerUv).x
    const centerDistance = readDistance(centerUv)
    const centerNormal = readNormal(centerUv)
    const stepX = vec2(edge.texel.x.mul(edge.reach),0)
    const stepY = vec2(0,edge.texel.y.mul(edge.reach))

    const readNeighbor = offset => {
      const neighborUv = centerUv.add(offset)
      const distanceGap = abs(readDistance(neighborUv).sub(centerDistance))
      const isSameSurface = step(distanceGap,centerDistance.mul(.04))
      return mix(centerNormal,readNormal(neighborUv),isSameSurface)
    }

    const left = readNeighbor(stepX.negate())
    const right = readNeighbor(stepX)
    const down = readNeighbor(stepY.negate())
    const up = readNeighbor(stepY)
    const horizontal = right.x.sub(left.x)
    const vertical = up.y.sub(down.y).mul(getVerticalSign())
    const curvature = horizontal.add(vertical)
    const convex = clamp(curvature,0,1)
    const concave = clamp(curvature.negate(),0,1)
    const lifted = base.mul(convex.mul(edge.lightAmount).add(1))
    const shaded = lifted.mul(float(1).sub(concave.mul(edge.darkAmount)))
    const isBackground = centerDepth.greaterThanEqual(.9999)
    return isBackground.select(base,shaded)
  })
}

const createHighStage = (scene,camera) => {
  const scenePass = pass(scene,camera)
  scenePass.setMRT(mrt({output,normal:packNormalToRGB(normalView),emitters:vec4(emissive,1)}))
  scenePass.getTexture('normal').type = T.UnsignedByteType
  const sceneColor = scenePass.getTextureNode('output')
  const sceneAlpha = sceneColor.a
  const sceneNormalTexture = scenePass.getTextureNode('normal')
  const sceneDepth = scenePass.getTextureNode('depth')
  const sceneEmission = scenePass.getTextureNode('emitters')
  const sceneNormal = sample(sampleUv => unpackRGBToNormal(sceneNormalTexture.sample(sampleUv)))

  const occlusion = ao(sceneDepth,sceneNormal,camera)
  occlusion.resolutionScale = .5
  occlusion.radius.value = .4
  occlusion.distanceExponent.value = 1.6
  occlusion.thickness.value = 1
  occlusion.scale.value = 1.15
  occlusion.samples.value = 12
  occlusion.distanceFallOff.value = 1
  const smoothOcclusion = denoise(occlusion.getTextureNode(),sceneDepth,sceneNormal,camera)
  smoothOcclusion.radius.value = 4

  const edge = {
    texel:uniform(new T.Vector2(1,1)),
    reach:uniform(1),
    lightAmount:uniform(.09),
    darkAmount:uniform(.12),
    near:uniform(camera.near),
    far:uniform(camera.far)
  }

  const applyEdges = createEdgeBuilder(camera,sceneNormalTexture,sceneDepth,edge)
  const occlusionBlend = uniform(1)
  const bloomStrength = uniform(.5)
  const bloomRadius = uniform(.55)
  const bloomThreshold = uniform(1)

  // Light shafts: rays of sky light that reach through gaps
  // between trees, drawn toward the sun on screen.
  const shaft = {
    direction:uniform(new T.Vector3(0,1,0)),
    color:uniform(color(1,1,1)),
    strength:uniform(0)
  }
  const shaftTaps = 10

  const buildShafts = base => {
    const sunViewPosition = cameraViewMatrix.mul(vec4(shaft.direction,0)).xyz.mul(500)
    const sunUv = getScreenPosition(sunViewPosition,cameraProjectionMatrix)
    const isInFront = step(sunViewPosition.z,float(0))
    const jitter = interleavedGradientNoise(screenCoordinate.xy)
    let skyLight = float(0)
    for (const tap of Array.from({length:shaftTaps}).keys()) {
      const along = jitter.mul(.35).add(tap).div(shaftTaps)
      const samplePoint = mix(uv(),sunUv,along.mul(.85))
      const isSky = step(float(.9999),sceneDepth.sample(samplePoint).x)
      skyLight = skyLight.add(isSky.mul(float(1).sub(along)))
    }
    const averaged = skyLight.div(shaftTaps)
    const nearSun = float(1).sub(smoothstep(float(.2),float(1.3),length(uv().sub(sunUv))))
    const shaftAmount = averaged.mul(nearSun).mul(shaft.strength).mul(isInFront)
    return base.add(shaft.color.mul(shaftAmount))
  }

  // A gentle tilt-shift: the top and bottom of the screen soften,
  // so the island reads like a small diorama.
  const tilt = {strength:uniform(0),radius:uniform(2.4),focus:uniform(0)}
  const tiltOffsets = [[1,0],[.7,.7],[0,1],[-.7,.7],[-1,0],[-.7,-.7],[0,-1],[.7,-.7]]

  const buildTiltShift = base => {
    const fromMiddle = abs(uv().y.sub(.5))
    const regular = smoothstep(float(.2),float(.5),fromMiddle).mul(tilt.strength)
    const viewDistance = perspectiveDepthToViewZ(sceneDepth.sample(uv()).x,edge.near,edge.far).negate()
    const defocus = smoothstep(1,Math.max(2,10),abs(viewDistance.sub(tilt.focus))).mul(.72)
    const blurShare = select(tilt.focus.greaterThan(0),defocus,regular)
    const reach = edge.texel.mul(edge.reach).mul(tilt.radius).mul(blurShare)
    let blurred = vec3(0,0,0)
    for (const offset of tiltOffsets) {
      const samplePoint = uv().add(vec2(offset[0],offset[1]).mul(reach))
      blurred = blurred.add(sceneColor.sample(samplePoint).rgb)
    }
    const averaged = blurred.div(tiltOffsets.length)
    return mix(base,averaged,clamp(blurShare.mul(2),0,1))
  }

  const build = flags => {
    let linearColor = sceneColor.rgb

    if (flags.usesScreenOcclusion) {
      const occlusionAmount = smoothOcclusion.r
      const occlusionShare = mix(float(1),occlusionAmount,occlusionBlend)
      linearColor = linearColor.mul(occlusionShare)
    }

    if (flags.usesEdges) linearColor = applyEdges(linearColor)

    if (flags.usesTiltShift) linearColor = buildTiltShift(linearColor)
    if (flags.usesShafts) linearColor = buildShafts(linearColor)

    if (flags.usesGlow) {
      const glow = bloom(sceneEmission,bloomStrength,bloomRadius,bloomThreshold)
      linearColor = linearColor.add(glow.rgb)
    }

    return {linearColor,alpha:sceneAlpha}
  }

  const applyLook = look => {
    occlusionBlend.value = look.screenOcclusion
    bloomStrength.value = look.bloom.strength
    bloomRadius.value = look.bloom.radius
    bloomThreshold.value = look.bloom.threshold
    tilt.strength.value = look.tiltShift ?? 0
    tilt.focus.value = look.focus ?? 0
    const hasShafts = look.shafts !== undefined
    if (!hasShafts) {
      shaft.strength.value = 0
      return
    }
    shaft.direction.value.copy(look.shafts.direction)
    shaft.color.value.copy(look.shafts.color)
    shaft.strength.value = look.shafts.strength
  }

  const resize = renderer => {
    const size = renderer.getDrawingBufferSize(new T.Vector2())
    edge.texel.value.set(1/size.x,1/size.y)
    edge.reach.value = renderer.getPixelRatio()
  }

  return {build,applyLook,resize}
}

const createLightStage = (scene,camera,settings) => {
  const scenePass = pass(scene,camera)
  if (settings.selectiveBloom) scenePass.setMRT(mrt({output,emitters:vec4(emissive,1)}))
  const strength = uniform(.12)
  const build = flags => {
    const source = scenePass.getTextureNode('output')
    if (!flags.usesGlow) return {linearColor:source.rgb,alpha:source.a}
    const highlights = scenePass.getTextureNode('emitters')
    const glow = bloom(highlights,strength,.3,.85)
    return {linearColor:source.rgb.add(glow.rgb),alpha:source.a}
  }
  const applyLook = look => { strength.value = Math.min(.17,look.bloom.strength) }
  const resize = () => {}
  return {build,applyLook,resize}
}

const getFlags = (settings,look,layers) => {
  const hasScreenEffects = settings.usesComposer
  const usesScreenOcclusion = hasScreenEffects && layers.screenOcclusion
  const usesEdges = hasScreenEffects && layers.edges
  const usesGlow = (hasScreenEffects || settings.selectiveBloom) && layers.glow
  const usesGrade = layers.grade
  const usesShafts = hasScreenEffects && Boolean(layers.shafts)
  const usesTiltShift = hasScreenEffects && Boolean(layers.tiltShift)
  const toneMapping = look.toneMapping
  return {usesScreenOcclusion,usesEdges,usesGlow,usesGrade,usesShafts,usesTiltShift,toneMapping}
}

export const createPost = (renderer,scene,camera,settings) => {
  const pipeline = new T.RenderPipeline(renderer)
  pipeline.outputColorTransform = false
  const grade = createGradeUniforms()
  const backgroundColor = uniform(color(0,0,0))
  renderer.setClearColor(0x000000,0)
  const createStage = settings.usesComposer ? createHighStage : createLightStage
  const stage = createStage(scene,camera,settings)
  let builtKey = ''

  const rebuild = flags => {
    const sceneResult = stage.build(flags)
    const sceneDisplay = renderOutput(vec4(sceneResult.linearColor,1)).rgb
    const backgroundShare = float(1).sub(sceneResult.alpha)
    const displayColor = sceneDisplay.add(backgroundColor.mul(backgroundShare))
    const finalColor = flags.usesGrade ? buildGrade(displayColor,grade) : displayColor
    pipeline.outputNode = vec4(finalColor,1)
    pipeline.needsUpdate = true
  }

  const resize = () => {
    grade.aspect.value = innerWidth/innerHeight
    stage.resize(renderer)
  }

  const apply = (look,layers) => {
    renderer.toneMapping = toneMappings[look.toneMapping]
    renderer.toneMappingExposure = look.exposure
    const flags = getFlags(settings,look,layers)
    const key = JSON.stringify(flags)
    const hasChanged = key !== builtKey
    if (hasChanged) rebuild(flags)
    builtKey = key
    stage.applyLook(look)
    backgroundColor.value.set(look.background).convertLinearToSRGB()
    grade.shadowTint.value.set(look.grade.shadowTint)
    grade.highlightTint.value.set(look.grade.highlightTint)
    grade.saturation.value = look.grade.saturation
    grade.contrast.value = look.grade.contrast
    grade.vignette.value = look.grade.vignette
  }

  const render = () => pipeline.render()
  resize()
  return {resize,apply,render,hasScreenEffects:settings.usesComposer}
}
