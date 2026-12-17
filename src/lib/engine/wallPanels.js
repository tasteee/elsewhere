import * as T from 'three/webgpu'
import { getLocalBox } from './sockets.js'

// The one wall item: a flat panel the game generates, so doors and windows attached to it can
// cut real holes. See docs/wall-openings.md.

export const wallDefaults = { width: 2.4, height: 2.7, thickness: 0.15 }

// Height presets, as shares of a full wall.
export const wallHeights = [
  { label: 'Full', share: 1 },
  { label: '¾', share: 3 / 4 },
  { label: '⅔', share: 2 / 3 },
  { label: '½', share: 1 / 2 },
  { label: '⅓', share: 1 / 3 },
  { label: '¼', share: 1 / 4 }
]

export const wallWidths = [0.6, 1.2, 2.4, 3.6, 4.8]

export const wallAsset = {
  id: 'wall-panel',
  name: 'Wall',
  icon: '▯',
  category: 'architecture',
  procedural: 'wall'
}

export const isWallAsset = asset => asset?.procedural === 'wall'

export const getWallSize = record => ({
  width: record?.wall?.width ?? wallDefaults.width,
  height: record?.wall?.height ?? wallDefaults.height
})

// Holes narrower or shorter than this are ignored.
const minHole = 0.05

const makeMaterial = name => {
  const material = new T.MeshStandardNodeMaterial({ color: '#efe6d6', roughness: 0.85, metalness: 0 })
  material.name = name
  material.userData.finish = 'paint'
  return material
}

// Shared until the player styles a wall; item styling clones them per object.
let sharedMaterials = null
const getMaterials = () => (sharedMaterials ??= [makeMaterial('Front'), makeMaterial('Back'), makeMaterial('Edges')])

// Splits the panel into a grid along every wall and hole edge. A cell is solid unless a hole
// covers it. Solid cells give the faces, and their open sides give the top, ends and reveals.
const getCells = (width, height, holes) => {
  const half = width / 2
  const clipped = []
  for (const hole of holes) {
    const x0 = Math.max(-half, hole.x0)
    const x1 = Math.min(half, hole.x1)
    const y0 = Math.max(0, hole.y0)
    const y1 = Math.min(height, hole.y1)
    if (x1 - x0 >= minHole && y1 - y0 >= minHole) clipped.push({ x0, x1, y0, y1 })
  }
  const unique = values => [...new Set(values.map(v => Math.round(v * 1000) / 1000))].sort((a, b) => a - b)
  const xs = unique([-half, half, ...clipped.flatMap(h => [h.x0, h.x1])])
  const ys = unique([0, height, ...clipped.flatMap(h => [h.y0, h.y1])])
  const solid = []
  for (let i = 0; i < xs.length - 1; i++) {
    solid.push([])
    const cx = (xs[i] + xs[i + 1]) / 2
    for (let j = 0; j < ys.length - 1; j++) {
      const cy = (ys[j] + ys[j + 1]) / 2
      solid[i].push(!clipped.some(h => cx > h.x0 && cx < h.x1 && cy > h.y0 && cy < h.y1))
    }
  }
  return { xs, ys, solid }
}

const buildGeometry = (cells, thickness) => {
  const { xs, ys, solid } = cells
  const t = thickness / 2
  const groups = [[], [], []]
  // Quad corners in order, with one normal and planar UVs in metres.
  const quad = (group, corners, normal, uvs) => groups[group].push({ corners, normal, uvs })

  const isSolid = (i, j) => i >= 0 && j >= 0 && i < solid.length && j < solid[i].length && solid[i][j]

  for (let i = 0; i < solid.length; i++) {
    for (let j = 0; j < solid[i].length; j++) {
      if (!solid[i][j]) continue
      const [x0, x1, y0, y1] = [xs[i], xs[i + 1], ys[j], ys[j + 1]]
      quad(0, [[x0, y0, t], [x1, y0, t], [x1, y1, t], [x0, y1, t]], [0, 0, 1], [[x0, y0], [x1, y0], [x1, y1], [x0, y1]])
      quad(1, [[x1, y0, -t], [x0, y0, -t], [x0, y1, -t], [x1, y1, -t]], [0, 0, -1], [[-x1, y0], [-x0, y0], [-x0, y1], [-x1, y1]])
      if (!isSolid(i - 1, j)) quad(2, [[x0, y0, -t], [x0, y0, t], [x0, y1, t], [x0, y1, -t]], [-1, 0, 0], [[-t, y0], [t, y0], [t, y1], [-t, y1]])
      if (!isSolid(i + 1, j)) quad(2, [[x1, y0, t], [x1, y0, -t], [x1, y1, -t], [x1, y1, t]], [1, 0, 0], [[t, y0], [-t, y0], [-t, y1], [t, y1]])
      if (!isSolid(i, j - 1)) quad(2, [[x0, y0, -t], [x1, y0, -t], [x1, y0, t], [x0, y0, t]], [0, -1, 0], [[x0, -t], [x1, -t], [x1, t], [x0, t]])
      if (!isSolid(i, j + 1)) quad(2, [[x0, y1, t], [x1, y1, t], [x1, y1, -t], [x0, y1, -t]], [0, 1, 0], [[x0, t], [x1, t], [x1, -t], [x0, -t]])
    }
  }

  const positions = []
  const normals = []
  const uvs = []
  const indices = []
  const geometry = new T.BufferGeometry()
  let start = 0
  groups.forEach((quads, materialIndex) => {
    for (const { corners, normal, uvs: quadUvs } of quads) {
      const base = positions.length / 3
      for (let k = 0; k < 4; k++) {
        positions.push(...corners[k])
        normals.push(...normal)
        uvs.push(...quadUvs[k])
      }
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3)
    }
    const count = quads.length * 6
    geometry.addGroup(start, count, materialIndex)
    start += count
  })
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
  return geometry
}

// Solid parts as local boxes, one per vertical run of solid cells in each column, for collision.
const getSolidBoxes = (cells, thickness) => {
  const { xs, ys, solid } = cells
  const boxes = []
  for (let i = 0; i < solid.length; i++) {
    let start = -1
    for (let j = 0; j <= solid[i].length; j++) {
      const isFilled = j < solid[i].length && solid[i][j]
      if (isFilled && start < 0) start = j
      if (isFilled || start < 0) continue
      boxes.push(new T.Box3(new T.Vector3(xs[i], ys[start], -thickness / 2), new T.Vector3(xs[i + 1], ys[j], thickness / 2)))
      start = -1
    }
  }
  return boxes
}

// Rebuilds the panel's mesh for its size and holes (rectangles in its local x and y).
export const shapeWall = (object, record, holes = []) => {
  const { width, height } = getWallSize(record)
  const cells = getCells(width, height, holes)
  const mesh = object.userData.wallMesh
  mesh.geometry.dispose()
  mesh.geometry = buildGeometry(cells, wallDefaults.thickness)
  object.userData.wallBoxes = getSolidBoxes(cells, wallDefaults.thickness)
  object.userData.wallSignature = JSON.stringify([width, height, holes])
  delete object.userData.localBox
  delete object.userData.pickBounds
  delete object.userData.heightfield
}

export const createWallObject = (record = null) => {
  const group = new T.Group()
  const mesh = new T.Mesh(new T.BufferGeometry(), getMaterials())
  mesh.castShadow = true
  mesh.receiveShadow = true
  group.add(mesh)
  group.userData.wallMesh = mesh
  shapeWall(group, record)
  return group
}

const corner = new T.Vector3()

// The rectangle an opening cuts, in the wall's local x and y.
const getHole = (wall, opening, asset) => {
  const box = getLocalBox(opening)
  if (!box) return null
  const local = box.clone()
  const cut = asset?.cut
  if (Array.isArray(cut)) {
    // `cut` is in metres at scale 1, the same units as the opening's local box.
    const center = box.getCenter(new T.Vector3())
    const halfW = cut[0] / 2
    const halfH = cut[1] / 2
    local.min.set(center.x - halfW, center.y - halfH, box.min.z)
    local.max.set(center.x + halfW, center.y + halfH, box.max.z)
  }
  let x0 = Infinity
  let x1 = -Infinity
  let y0 = Infinity
  let y1 = -Infinity
  for (let k = 0; k < 8; k++) {
    corner.set(k & 1 ? local.max.x : local.min.x, k & 2 ? local.max.y : local.min.y, k & 4 ? local.max.z : local.min.z)
    opening.localToWorld(corner)
    wall.worldToLocal(corner)
    x0 = Math.min(x0, corner.x)
    x1 = Math.max(x1, corner.x)
    y0 = Math.min(y0, corner.y)
    y1 = Math.max(y1, corner.y)
  }
  const round = value => Math.round(value * 1000) / 1000
  return { x0: round(x0), x1: round(x1), y0: round(y0), y1: round(y1) }
}

// Keeps every wall's holes in step with the openings attached to it. Call `sync` after any
// change; it only rebuilds walls whose holes actually changed.
export const createWallSystem = objects => {
  let ghost = null

  // Show where a dragged opening would cut, before it is dropped.
  const setGhost = (hostUid, object, asset) => {
    ghost = hostUid && object ? { hostUid, object, asset } : null
  }

  const sync = () => {
    const byHost = new Map()
    const addOpening = (hostUid, object, asset) => {
      if (!byHost.has(hostUid)) byHost.set(hostUid, [])
      byHost.get(hostUid).push({ object, asset })
    }
    for (const object of objects.values()) {
      const record = object.userData.record
      if (record?.host && object.visible && !object.userData.suppressed) addOpening(record.host, object, record.asset)
    }
    if (ghost) addOpening(ghost.hostUid, ghost.object, ghost.asset)

    let changed = false
    for (const object of objects.values()) {
      const record = object.userData.record
      if (!isWallAsset(record?.asset)) continue
      object.updateMatrixWorld(true)
      const holes = []
      for (const { object: opening, asset } of byHost.get(record.uid) ?? []) {
        opening.updateMatrixWorld(true)
        const hole = getHole(object, opening, asset)
        if (hole) holes.push(hole)
      }
      const { width, height } = getWallSize(record)
      if (object.userData.wallSignature === JSON.stringify([width, height, holes])) continue
      shapeWall(object, record, holes)
      changed = true
    }
    return changed
  }

  return { sync, setGhost }
}
