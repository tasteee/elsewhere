import * as T from 'three'

// A soft gradient world (ceiling, horizon, floor tones) turned
// into reflections and ambient light for PBR materials.
// Rebuilt only when the mood changes.

const gradientVertex = `
varying vec3 vDirection;
void main() {
  vDirection = normalize( position );
  gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}
`

const gradientFragment = `
uniform vec3 topColor;
uniform vec3 horizonColor;
uniform vec3 bottomColor;
varying vec3 vDirection;
void main() {
  float height = vDirection.y;
  vec3 upper = mix( horizonColor, topColor, smoothstep( 0.0, 0.8, height ) );
  vec3 lower = mix( horizonColor, bottomColor, smoothstep( 0.0, -0.6, height ) );
  vec3 color = height > 0.0 ? upper : lower;
  gl_FragColor = vec4( color, 1.0 );
}
`

export const createEnvironment = renderer => {
  const generator = new T.PMREMGenerator(renderer)
  const stage = new T.Scene()

  const material = new T.ShaderMaterial({
    uniforms:{
      topColor:{value:new T.Color()},
      horizonColor:{value:new T.Color()},
      bottomColor:{value:new T.Color()}
    },
    vertexShader:gradientVertex,
    fragmentShader:gradientFragment,
    side:T.BackSide,
    depthWrite:false
  })

  const dome = new T.Mesh(new T.SphereGeometry(10,32,16),material)
  stage.add(dome)
  let target = null

  const build = colors => {
    material.uniforms.topColor.value.set(colors.top)
    material.uniforms.horizonColor.value.set(colors.horizon)
    material.uniforms.bottomColor.value.set(colors.bottom)
    target?.dispose()
    target = generator.fromScene(stage,.04)
    return target.texture
  }

  return {build}
}
