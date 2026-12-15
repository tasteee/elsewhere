import * as T from 'three/webgpu'
import {materialEmissive,uniform} from 'three/tsl'

const metadataByFile = {
  'low-poly-tv-43-inch.glb':{slots:['Screen','Screen · 43-inch TV'],shape:'screen',direction:[0,0,1]},
  'floor-lamp-arc-lounge-lamp.glb':{slots:['Diffusers','Arc lounge lamp opal bulb'],shade:'down'},
  'low-poly-dome-pendant-light.glb':{slots:['Bulb'],shade:'down'},
  'low-poly-mushroom-table-lamp.glb':{slots:['Bulb'],shade:'down'},
  // caged: posts stand around the bulb, so no part may shadow it.
  'low-poly-paper-column-floor-lamp.glb':{slots:['Bulb','Shade'],caged:true},
  'low-poly-round-brass-mirror.glb':{slots:['Frame','Frame · Round Brass Mirror'],shape:'ring'},
  'commercial-open-neon-sign.glb':{slots:['neon-pink-tube'],shape:'strip'}
}

const namesByKind = {
  lamp:/bulb|filament|diffuser|glow|shade|light.source/,
  bulb:/bulb|filament|lamp|glow/,
  fire:/flame|ember|fire/,
  screen:/screen|display|picture|panel.face/,
  ring:/ring|tube|diffuser|glow/,
  strip:/bulb|tube|neon|emissive|glow|letters/,
  glow:/bulb|emissive|diffuser|glow/
}

const getTuple = (value,fallback) => {
  const isValid = Array.isArray(value) && value.length === 3 && value.every(Number.isFinite)
  return isValid ? value : fallback
}

const getMaterials = mesh => Array.isArray(mesh.material) ? mesh.material : [mesh.material]

const getFixtureParts = (object,light) => {
  const pattern = namesByKind[light.kind] ?? namesByKind.lamp
  const names = light.slots
  const parts = []

  object.traverse(mesh => {
    if (!mesh.isMesh) return
    const slots = getMaterials(mesh)
    const namedMesh = pattern.test(mesh.name.toLowerCase())
    const indexes = []

    for (const [index,material] of slots.entries()) {
      const name = material.name.toLowerCase()
      const matches = Array.isArray(names) ? names.includes(material.name) || names.includes(mesh.name) : namedMesh || pattern.test(name)
      if (matches) indexes.push(index)
    }

    if (indexes.length) parts.push({mesh,indexes})
  })

  return parts
}

const getBounds = (object,parts) => {
  const inverse = object.matrixWorld.clone().invert()
  const bounds = new T.Box3()
  for (const part of parts) {
    const geometry = part.mesh.geometry
    if (!geometry.boundingBox) geometry.computeBoundingBox()
    const matrix = new T.Matrix4().multiplyMatrices(inverse,part.mesh.matrixWorld)
    const local = geometry.boundingBox.clone().applyMatrix4(matrix)
    bounds.union(local)
  }
  return bounds
}

const getMeshes = object => {
  const meshes = []
  object.traverse(mesh => { if (mesh.isMesh) meshes.push({mesh}) })
  return meshes
}

const getShadeBeam = (object,meshes,spec,bulb) => {
  const usesShade = spec.shade === 'down' && (spec.kind === 'lamp' || spec.kind === 'bulb')
  if (!usesShade) return null

  const shadeParts = meshes.filter(part => /^shade/i.test(part.mesh.name))
  if (!shadeParts.length) return null

  const shade = getBounds(object,shadeParts)
  const width = shade.max.x-shade.min.x
  const depth = shade.max.z-shade.min.z
  const radius = Math.min(width,depth)*.5
  if (radius <= 0) return null

  // The shade lip determines the widest ray leaving the bulb.
  const recess = Math.max(bulb.y-shade.min.y,radius*.12)
  const cutoff = recess/Math.hypot(radius,recess)
  const softEdge = Math.min(1,cutoff+.14)
  return [cutoff,softEdge]
}

export const getFixture = (object,light) => {
  const asset = object.userData.record.asset
  const filename = asset.model?.split('/').at(-1)
  const known = metadataByFile[filename]
  const spec = {...known,...asset.emitter,...light}
  const signature = JSON.stringify([spec.kind,spec.slots,spec.anchor,spec.direction,spec.shape,spec.shade])
  const cached = object.userData.fixture
  if (cached?.signature === signature) return cached

  object.updateWorldMatrix(true,true)
  const parts = getFixtureParts(object,spec)
  const meshes = getMeshes(object)
  const bounds = getBounds(object,parts.length ? parts : meshes)
  const center = bounds.getCenter(new T.Vector3())
  const size = bounds.getSize(new T.Vector3())
  const isScreen = light.kind === 'screen'
  const isWide = spec.shape === 'strip' || spec.shape === 'ring' || light.kind === 'strip' || light.kind === 'ring'
  if (!parts.length && !isScreen && !isWide) center.y = bounds.min.y+size.y*.86
  const local = getTuple(spec.anchor,center.toArray())
  const beam = getShadeBeam(object,meshes,spec,center)
  const defaultDirection = beam ? [0,-1,0] : [0,0,1]
  const direction = getTuple(spec.direction,defaultDirection)
  const shape = spec.shape ?? light.kind
  const fixture = {signature,parts,local,size,direction,shape,beam,kind:light.kind,caged:spec.caged === true}
  object.userData.fixture = fixture
  return fixture
}

export const getFixtureSamples = (object,fixture,limit) => {
  const center = new T.Vector3().fromArray(fixture.local)
  const direction = new T.Vector3().fromArray(fixture.direction).normalize()
  const isStrip = fixture.shape === 'strip'
  const isRing = fixture.shape === 'ring'
  const count = isStrip || isRing ? limit : 1
  const horizontal = fixture.size.x >= fixture.size.y
  const width = Math.max(.16,fixture.size.x)
  const height = Math.max(.16,fixture.size.y)
  const worldDirection = direction.clone().transformDirection(object.matrixWorld)
  const samples = []

  for (const index of Array.from({length:count}).keys()) {
    const point = center.clone()
    if (isStrip && count > 1) {
      const offset = (index/(count-1)-.5)*.82
      if (horizontal) point.x += width*offset
      if (!horizontal) point.y += height*offset
    }
    if (isRing && count > 1) {
      const angle = index/count*Math.PI*2
      point.x += Math.cos(angle)*width*.39
      point.y += Math.sin(angle)*height*.39
    }
    point.applyMatrix4(object.matrixWorld)
    samples.push({point,direction:worldDirection})
  }

  return samples
}

export const updateFixtureGlow = (object,fixture,color,level,isLighting = false) => {
  const previous = object.userData.fixtureGlow
  const changed = previous?.fixture !== fixture
  if (changed && previous) {
    for (const mesh of previous.shadeMeshes) mesh.castShadow = true
    for (const entry of previous.entries) {
      entry.mesh.material = entry.original
      for (const material of entry.clones) material.dispose()
    }
    delete object.userData.fixtureGlow
  }

  if (!fixture) return
  if (!object.userData.fixtureGlow) {
    const entries = []
    for (const part of fixture.parts) {
      const original = part.mesh.material
      const clones = []
      const slots = getMaterials(part.mesh).map((source,index) => {
        if (!part.indexes.includes(index)) return source
        if (!source.isMeshStandardNodeMaterial && !source.isMeshPhysicalNodeMaterial) return source
        const material = source.clone()
        material.color = source.color
        const emission = uniform(new T.Color())
        const authored = uniform(0)
        material.emissiveNode = materialEmissive.mul(authored).add(emission)
        material.userData.fixtureEmission = emission
        material.userData.fixtureAuthored = authored
        clones.push(material)
        return material
      })
      if (!clones.length) continue
      part.mesh.material = Array.isArray(original) ? slots : slots[0]
      entries.push({mesh:part.mesh,original,clones})
    }
    const shadeMeshes = []
    const usesBulb = ['lamp','bulb','ring'].includes(fixture.kind)
    if (usesBulb) {
      object.traverse(mesh => {
        if (!mesh.isMesh || !mesh.castShadow) return
        const isShade = /shade|lining|diffuser|bulb|filament/.test(mesh.name.toLowerCase())
        if (!isShade && !fixture.caged) return
        shadeMeshes.push(mesh)
      })
    }
    object.userData.fixtureGlow = {fixture,entries,shadeMeshes}
  }

  const active = object.userData.fixtureGlow
  if (!active) return
  for (const mesh of active.shadeMeshes) mesh.castShadow = !isLighting
  const tint = new T.Color(color).multiplyScalar(level)
  for (const entry of active.entries) {
    for (const material of entry.clones) {
      material.userData.fixtureEmission.value.copy(tint)
      material.userData.fixtureAuthored.value = Math.min(1,level*2)
    }
  }
}
