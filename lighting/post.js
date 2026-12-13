import * as T from 'three'
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js'
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js'
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js'
import {GTAOPass} from 'three/addons/postprocessing/GTAOPass.js'
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js'
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js'
import {sharedUniforms} from './materials.js'

const fullScreenVertex = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}
`

// Screen-space edge shading. Outer edges catch a little light
// and inner creases darken, like a soft bevel. Normals come
// from the ambient occlusion pass, so this costs one cheap pass.
const edgeShader = {
  uniforms:{
    tDiffuse:{value:null},
    tNormal:{value:null},
    tDepth:{value:null},
    texel:{value:new T.Vector2()},
    reach:{value:1},
    lightAmount:{value:.28},
    darkAmount:{value:.32},
    cameraNear:{value:.1},
    cameraFar:{value:100}
  },
  vertexShader:fullScreenVertex,
  fragmentShader:`
#include <packing>
uniform sampler2D tDiffuse;
uniform sampler2D tNormal;
uniform sampler2D tDepth;
uniform vec2 texel;
uniform float reach;
uniform float lightAmount;
uniform float darkAmount;
uniform float cameraNear;
uniform float cameraFar;
varying vec2 vUv;

float readDistance( vec2 uv ) {
  float depth = texture2D( tDepth, uv ).x;
  return -perspectiveDepthToViewZ( depth, cameraNear, cameraFar );
}

vec3 readNormal( vec2 uv, vec3 centerNormal, float centerDistance ) {
  vec3 normal = texture2D( tNormal, uv ).xyz * 2.0 - 1.0;
  float distanceGap = abs( readDistance( uv ) - centerDistance );
  float isSameSurface = step( distanceGap, centerDistance * 0.04 );
  return mix( centerNormal, normal, isSameSurface );
}

void main() {
  vec4 base = texture2D( tDiffuse, vUv );
  float centerDepth = texture2D( tDepth, vUv ).x;
  if ( centerDepth >= 0.9999 ) {
    gl_FragColor = base;
    return;
  }
  float centerDistance = readDistance( vUv );
  vec3 centerNormal = texture2D( tNormal, vUv ).xyz * 2.0 - 1.0;
  vec2 stepX = vec2( texel.x * reach, 0.0 );
  vec2 stepY = vec2( 0.0, texel.y * reach );
  vec3 left = readNormal( vUv - stepX, centerNormal, centerDistance );
  vec3 right = readNormal( vUv + stepX, centerNormal, centerDistance );
  vec3 down = readNormal( vUv - stepY, centerNormal, centerDistance );
  vec3 up = readNormal( vUv + stepY, centerNormal, centerDistance );
  float curvature = ( right.x - left.x ) + ( up.y - down.y );
  float convex = clamp( curvature, 0.0, 1.0 );
  float concave = clamp( -curvature, 0.0, 1.0 );
  vec3 color = base.rgb * ( 1.0 + convex * lightAmount ) * ( 1.0 - concave * darkAmount );
  gl_FragColor = vec4( color, base.a );
}
`
}

// Display-space grade: split toning, saturation, contrast,
// vignette and a little dither against banding in the dark.
const gradeShader = {
  uniforms:{
    tDiffuse:{value:null},
    shadowTint:{value:new T.Color(1,1,1)},
    highlightTint:{value:new T.Color(1,1,1)},
    saturation:{value:1},
    contrast:{value:1},
    vignette:{value:0},
    aspect:{value:1}
  },
  vertexShader:fullScreenVertex,
  fragmentShader:`
uniform sampler2D tDiffuse;
uniform vec3 shadowTint;
uniform vec3 highlightTint;
uniform float saturation;
uniform float contrast;
uniform float vignette;
uniform float aspect;
varying vec2 vUv;

float hash( vec2 point ) {
  return fract( sin( dot( point, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );
}

void main() {
  vec4 base = texture2D( tDiffuse, vUv );
  vec3 weights = vec3( 0.2126, 0.7152, 0.0722 );
  float luma = dot( base.rgb, weights );
  vec3 toned = base.rgb * mix( shadowTint, highlightTint, smoothstep( 0.0, 0.85, luma ) );
  float tonedLuma = dot( toned, weights );
  vec3 saturated = mix( vec3( tonedLuma ), toned, saturation );
  vec3 contrasted = ( saturated - 0.5 ) * contrast + 0.5;
  vec2 fromCenter = ( vUv - 0.5 ) * vec2( aspect, 1.0 );
  float falloff = smoothstep( 0.35, 1.05, length( fromCenter ) );
  vec3 vignetted = contrasted * ( 1.0 - vignette * falloff );
  float dither = ( hash( gl_FragCoord.xy ) - 0.5 ) / 255.0;
  gl_FragColor = vec4( vignetted + dither, base.a );
}
`
}

// Same grade, folded into three's tone mapping step, so phones
// get it inside every material with no extra pass. three puts
// this chunk ahead of the material body, so the uniforms are
// declared here. Only patched materials may tone map on this
// path: others would read zeros.
const inMaterialGrade = `
uniform vec3 gradeShadowTint;
uniform vec3 gradeHighlightTint;
uniform float gradeSaturation;
uniform float gradeContrast;

vec3 CustomToneMapping( vec3 color ) {
  vec3 mapped = ACESFilmicToneMapping( color );
  vec3 weights = vec3( 0.2126, 0.7152, 0.0722 );
  float luma = dot( mapped, weights );
  vec3 toned = mapped * mix( gradeShadowTint, gradeHighlightTint, smoothstep( 0.0, 0.6, luma ) );
  float tonedLuma = dot( toned, weights );
  vec3 saturated = mix( vec3( tonedLuma ), toned, gradeSaturation );
  vec3 contrasted = ( saturated - 0.18 ) * gradeContrast + 0.18;
  return max( contrasted, vec3( 0.0 ) );
}
`

const installInMaterialGrade = () => {
  const stub = 'vec3 CustomToneMapping( vec3 color ) { return color; }'
  const chunk = T.ShaderChunk.tonemapping_pars_fragment
  const isInstalled = !chunk.includes(stub)
  if (isInstalled) return
  T.ShaderChunk.tonemapping_pars_fragment = chunk.replace(stub,inMaterialGrade)
}

const toneMappings = {
  aces:T.ACESFilmicToneMapping,
  agx:T.AgXToneMapping,
  neutral:T.NeutralToneMapping
}

const getDrawingSize = renderer => renderer.getDrawingBufferSize(new T.Vector2())

const createHighPost = (renderer,scene,camera) => {
  const drawingSize = getDrawingSize(renderer)

  const target = new T.WebGLRenderTarget(drawingSize.x,drawingSize.y,{
    type:T.HalfFloatType,
    samples:4
  })

  const composer = new EffectComposer(renderer,target)
  const renderPass = new RenderPass(scene,camera)
  const occlusionPass = new GTAOPass(scene,camera,drawingSize.x,drawingSize.y)
  occlusionPass.output = GTAOPass.OUTPUT.Default

  occlusionPass.updateGtaoMaterial({
    radius:.4,
    distanceExponent:1.6,
    thickness:1,
    scale:1.15,
    samples:16,
    distanceFallOff:1,
    screenSpaceRadius:false
  })

  occlusionPass.updatePdMaterial({lumaPhi:10,depthPhi:2,normalPhi:3,radius:6,rings:2,samples:16})
  const bloomPass = new UnrealBloomPass(drawingSize.clone(),.5,.55,1)
  const edgePass = new ShaderPass(edgeShader)
  const outputPass = new OutputPass()
  const gradePass = new ShaderPass(gradeShader)
  edgePass.uniforms.tNormal.value = occlusionPass.normalTexture
  edgePass.uniforms.tDepth.value = occlusionPass.depthTexture
  edgePass.uniforms.cameraNear.value = camera.near
  edgePass.uniforms.cameraFar.value = camera.far
  for (const pass of [renderPass,occlusionPass,bloomPass,edgePass,outputPass,gradePass]) composer.addPass(pass)

  const resize = () => {
    const size = getDrawingSize(renderer)
    composer.setPixelRatio(renderer.getPixelRatio())
    composer.setSize(innerWidth,innerHeight)
    edgePass.uniforms.texel.value.set(1/size.x,1/size.y)
    edgePass.uniforms.reach.value = renderer.getPixelRatio()
    gradePass.uniforms.aspect.value = innerWidth/innerHeight
  }

  const apply = (look,layers) => {
    renderer.toneMapping = toneMappings[look.toneMapping]
    renderer.toneMappingExposure = look.exposure
    const usesScreenOcclusion = layers.screenOcclusion
    const usesEdges = layers.edges
    occlusionPass.enabled = usesScreenOcclusion || usesEdges
    occlusionPass.blendIntensity = usesScreenOcclusion ? look.screenOcclusion : 0
    edgePass.enabled = usesEdges
    bloomPass.enabled = layers.glow
    bloomPass.strength = look.bloom.strength
    bloomPass.radius = look.bloom.radius
    bloomPass.threshold = look.bloom.threshold
    gradePass.enabled = layers.grade
    gradePass.uniforms.shadowTint.value.set(look.grade.shadowTint)
    gradePass.uniforms.highlightTint.value.set(look.grade.highlightTint)
    gradePass.uniforms.saturation.value = look.grade.saturation
    gradePass.uniforms.contrast.value = look.grade.contrast
    gradePass.uniforms.vignette.value = look.grade.vignette
  }

  const render = () => composer.render()
  resize()
  return {resize,apply,render,hasScreenEffects:true}
}

// Phones: one scene draw, plus one full-screen multiply for the
// vignette. No render targets at all.
const createLightPost = (renderer,scene,camera) => {
  installInMaterialGrade()
  const overlayScene = new T.Scene()
  const overlayCamera = new T.OrthographicCamera(-1,1,1,-1,0,1)

  const overlayMaterial = new T.ShaderMaterial({
    uniforms:{vignette:{value:0},aspect:{value:1}},
    vertexShader:'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
    fragmentShader:`
uniform float vignette;
uniform float aspect;
varying vec2 vUv;
void main() {
  vec2 fromCenter = ( vUv - 0.5 ) * vec2( aspect, 1.0 );
  float falloff = smoothstep( 0.35, 1.05, length( fromCenter ) );
  gl_FragColor = vec4( vec3( 1.0 - vignette * falloff ), 1.0 );
}
`,
    blending:T.CustomBlending,
    blendSrc:T.ZeroFactor,
    blendDst:T.SrcColorFactor,
    depthTest:false,
    depthWrite:false,
    toneMapped:false
  })

  const overlay = new T.Mesh(new T.PlaneGeometry(2,2),overlayMaterial)
  overlayScene.add(overlay)
  let usesVignette = false

  const resize = () => {
    overlayMaterial.uniforms.aspect.value = innerWidth/innerHeight
  }

  const setNeutralGrade = () => {
    sharedUniforms.gradeShadowTint.value.set(1,1,1)
    sharedUniforms.gradeHighlightTint.value.set(1,1,1)
    sharedUniforms.gradeSaturation.value = 1
    sharedUniforms.gradeContrast.value = 1
  }

  const apply = (look,layers) => {
    renderer.toneMapping = T.CustomToneMapping
    renderer.toneMappingExposure = look.exposure
    usesVignette = layers.grade && look.grade.vignette > 0
    overlayMaterial.uniforms.vignette.value = look.grade.vignette
    if (!layers.grade) return setNeutralGrade()
    sharedUniforms.gradeShadowTint.value.set(look.grade.shadowTint)
    sharedUniforms.gradeHighlightTint.value.set(look.grade.highlightTint)
    sharedUniforms.gradeSaturation.value = look.grade.saturation
    sharedUniforms.gradeContrast.value = look.grade.contrast
  }

  const render = () => {
    renderer.autoClear = true
    renderer.render(scene,camera)
    if (!usesVignette) return
    renderer.autoClear = false
    renderer.render(overlayScene,overlayCamera)
  }

  resize()
  return {resize,apply,render,hasScreenEffects:false}
}

export const createPost = (renderer,scene,camera,settings) => {
  if (settings.usesComposer) return createHighPost(renderer,scene,camera)
  return createLightPost(renderer,scene,camera)
}
