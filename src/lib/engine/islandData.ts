import * as T from 'three/webgpu'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { land, shore, lakeDistance } from './landscape.js'
import { foliage } from './plants.js'
import { bakePlant } from './scenery.js'
import { prepareCatalogModel } from './lighting/materials.js'
import { readStoredValue } from '../state/saveStorage'
import { createWallObject, isWallAsset, wallAsset } from './wallPanels.js'

export const REMOTE_MODEL_ROOT = 'https://raw.githubusercontent.com/tasteee/models/main/'
export const FURNITURE_SCALE = 1.5

export const starterAssets: any[] = [
  wallAsset,
  ...[
    ['cottage', 'Cottage', '⌂'],
    ['bench', 'Bench', '▰'],
    ['lamp', 'Lantern', '♟'],
    ['rock', 'Rock', '◆'],
    ['fence', 'Fence', '▤']
  ].map(([id, name, icon]) => ({ id, name, icon }))
]

export const getAssetBase = (asset: { local?: boolean }): string =>
  asset.local ? document.baseURI : REMOTE_MODEL_ROOT

export const createUid = (): string =>
  crypto.randomUUID?.() || String(Date.now() + Math.random())

const defaultKeys = new Set(['cottage/-5/-5/0.3', 'bench/-1/-4/0.2', 'lamp/-3/-2/0'])

const keepIslandItem = (record: any): boolean => {
  const edited =
    record.lift !== undefined || record.scale !== undefined || record.storey !== undefined
  if (edited) return true
  const key = [record.asset.id, record.x, record.z, record.r].join('/')
  return !defaultKeys.has(key)
}

const parseSavedIsland = (data: string | null): any[] | null => {
  try {
    const saved = JSON.parse(data ?? 'null')
    if (!Array.isArray(saved)) return null
    return saved.filter(keepIslandItem)
  } catch (error) {
    console.warn('Unable to load island', error)
    return null
  }
}

export const readSavedIsland = (): any[] | null => {
  try {
    return parseSavedIsland(localStorage.getItem('elsewhere-v1'))
  } catch (error) {
    console.warn('Unable to load island', error)
    return null
  }
}

export const readSavedIslandAsync = async (): Promise<any[] | null> =>
  parseSavedIsland(await readStoredValue('elsewhere-v1'))

export const buildInitialRecords = (saved: any[] | null, baselineItems?: any[]): any[] => {
  const random = (() => {
    let n = 736
    return () => {
      n = (n * 1664525 + 1013904223) >>> 0
      return n / 4294967296
    }
  })()

  const initial: any[] = []
  const seed = (id: string, x: number, z: number, r = 0) =>
    initial.push({
      uid: createUid(),
      asset: starterAssets.find(a => a.id === id) ?? { id },
      x,
      z,
      r
    })

  const plants = [
    foliage['cherry-blossoms'],
    foliage.hydrangeas,
    foliage.roses,
    foliage.apples,
    foliage['coconut-palms'],
    foliage.boxwoods
  ]
  const garden = [
    [0, -8, -4],
    [1, -6, -3],
    [2, -4, -3],
    [3, 4, -4],
    [4, -10, 14],
    [5, -3, -5],
    [1, -8, -2],
    [2, -5, 2],
    [0, -6, 5]
  ]
  for (const [plant, x, z] of garden) {
    initial.push({ uid: createUid(), asset: plants[plant], x, z, r: 0 })
  }

  const hasSave = saved !== null
  if (baselineItems) initial.splice(0, initial.length, ...baselineItems)
  const records = saved ?? initial

  if (!records.some(r => r.expanded)) {
    const firstNew = initial.length
    const clearings = [
      [-1, 1, 11],
      [22, 7, 10],
      [-19, 19, 12],
      [0, -17, 8]
    ]
    for (const step of Array.from({ length: 400 }).keys()) {
      const x = (random() - 0.5) * 124
      const z = (random() - 0.5) * 124
      const isClear = clearings.some(([east, south, r]) => Math.hypot(x - east, z - south) < r)
      const isReserved = hasSave && Math.hypot(x, z) < 26
      const isWild = land(x, z) && shore(x, z) > 31 && lakeDistance(x, z) > 0.25
      if (isClear || isReserved || !isWild) continue
      const kinds = ['tree', 'rock', 'tree', 'flower', 'flower', 'blossom', 'tree']
      seed(kinds[step % kinds.length], x, z, random() * 6)
    }
    for (const [x, z] of [
      [14, -14],
      [12, -21],
      [25, -9],
      [35, -21],
      [34, -17],
      [17, -28]
    ]) {
      seed('flower', x, z)
      seed('rock', x + 1, z)
    }
    if (hasSave) records.push(...initial.slice(firstNew))
    for (const record of records) record.expanded = true
  }

  if (!records.some(r => r.highlands)) {
    const start = initial.length
    const kinds = ['tree', 'flower', 'rock', 'tree', 'blossom', 'flower']
    for (const step of Array.from({ length: 125 }).keys()) {
      const angle = step * 2.39996
      const radial = 54 + 17 * random()
      const x = Math.cos(angle) * radial
      const z = Math.sin(angle) * radial
      if (shore(x, z) < 11) continue
      if (records.some(item => Math.hypot(item.x - x, item.z - z) < 3)) continue
      seed(kinds[step % kinds.length], x, z, random() * Math.PI * 2)
    }
    if (hasSave) records.push(...initial.slice(start))
    for (const record of records) {
      record.expanded = true
      record.highlands = true
    }
  }

  if (!records.some(r => r.frontier)) {
    const start = initial.length
    const species = ['tree', 'flower', 'blossom', 'rock', 'flower']
    for (const index of Array.from({ length: 215 }).keys()) {
      const angle = index * 2.4
      const dist = 84 + random() * 36
      const x = Math.cos(angle) * dist
      const z = Math.sin(angle) * dist
      if (shore(x, z) < 10 || Math.sin(angle * 6) > 0.48) continue
      seed(species[index % species.length], x, z, angle)
    }
    if (hasSave) records.push(...initial.slice(start))
    for (const record of records) record.frontier = true
  }

  return records
}

export const createToonPalette = () => {
  const gradient = new T.DataTexture(new Uint8Array([100, 165, 220, 255]), 4, 1, T.RedFormat)
  gradient.minFilter = gradient.magFilter = T.NearestFilter
  gradient.needsUpdate = true
  const mat = (c: string) => new T.MeshToonMaterial({ color: c, gradientMap: gradient })
  return {
    mat,
    grass: mat('#86bd78'),
    sand: mat('#f5d59a'),
    wood: mat('#a46c47'),
    cream: mat('#fff0ce'),
    roof: mat('#dc796a'),
    leaf: mat('#4eaa7b'),
    pink: mat('#ed9aaa'),
    dark: mat('#405c59'),
    stone: mat('#a6b6ae')
  }
}

export const createStarterMeshFactory = (palette: ReturnType<typeof createToonPalette>) => {
  const addMesh = (
    g: T.BufferGeometry,
    m: T.Material,
    x: number,
    y: number,
    z: number,
    parent: T.Object3D
  ) => {
    const o = new T.Mesh(g, m)
    o.position.set(x, y, z)
    o.castShadow = true
    o.receiveShadow = true
    parent.add(o)
    return o
  }
  const box = (
    p: T.Object3D,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    m: T.Material
  ) => addMesh(new T.BoxGeometry(w, h, d), m, x, y, z, p)
  const ball = (
    p: T.Object3D,
    x: number,
    y: number,
    z: number,
    r: number,
    m: T.Material,
    sy = 1
  ) => {
    const o = addMesh(new T.IcosahedronGeometry(r, 1), m, x, y, z, p)
    o.scale.y = sy
    return o
  }

  const make = (id: string): T.Group => {
    const g = new T.Group()
    if (id === 'cottage') {
      box(g, 0, 1.15, 0, 3.6, 2.3, 3, palette.cream)
      const roof = addMesh(new T.CylinderGeometry(0, 2.75, 1.65, 4, 1), palette.roof, 0, 3, 0, g)
      roof.rotation.y = Math.PI / 4
      box(g, 0, 0.85, 1.52, 0.7, 1.7, 0.12, palette.wood)
      for (const x of [-1.05, 1.05]) {
        box(g, x, 1.4, 1.53, 0.65, 0.65, 0.1, palette.dark)
        box(g, x, 1.4, 1.6, 0.06, 0.65, 0.06, palette.cream)
      }
      box(g, 1.05, 3.1, -0.5, 0.45, 1, 0.45, palette.wood)
    }
    if (id === 'wall') box(g, 0, 1.25, 0, 3, 2.5, 0.22, palette.cream)
    if (id === 'floor') box(g, 0, 0.1, 0, 3, 0.2, 3, palette.wood)
    if (id === 'bench') {
      box(g, 0, 0.65, 0, 1.8, 0.16, 0.6, palette.wood)
      box(g, 0, 1.05, -0.27, 1.8, 0.65, 0.12, palette.wood)
      for (const x of [-0.7, 0.7]) box(g, x, 0.3, 0, 0.15, 0.6, 0.5, palette.dark)
    }
    if (id === 'lamp') {
      box(g, 0, 0.85, 0, 0.1, 1.7, 0.1, palette.dark)
      box(g, 0, 1.75, 0, 0.36, 0.4, 0.36, palette.cream)
      box(g, 0, 2, 0, 0.45, 0.12, 0.45, palette.dark)
    }
    if (id === 'rock') ball(g, 0, 0.3, 0, 0.65, palette.stone, 0.7)
    if (id === 'fence') {
      for (const x of [-1, 0, 1]) box(g, x, 0.55, 0, 0.12, 1.1, 0.12, palette.wood)
      for (const y of [0.35, 0.8]) box(g, 0, y, 0, 2.1, 0.12, 0.12, palette.cream)
    }
    return g
  }

  return { make, box, ball }
}

export const createModelCache = (options: {
  usesEnvironment: boolean
  makeStarter: (id: string) => T.Group
}) => {
  const loader = new GLTFLoader()
  const cache = new Map<string, Promise<T.Object3D>>()

  const loadModel = async (asset: any): Promise<T.Object3D> => {
    const url = new URL(asset.model, getAssetBase(asset)).href
    const gltf = await loader.loadAsync(url)
    const model = gltf.scene
    if (asset.local) return bakePlant(model)
    prepareCatalogModel(model, asset, options.usesEnvironment)
    model.scale.setScalar(FURNITURE_SCALE)
    const bounds = new T.Box3().setFromObject(model)
    model.position.y -= bounds.min.y
    const group = new T.Group()
    group.add(model)
    return group
  }

  return async (asset: any): Promise<T.Object3D> => {
    if (isWallAsset(asset)) return createWallObject()
    if (!asset.model) return options.makeStarter(asset.id)
    const url = new URL(asset.model, getAssetBase(asset)).href
    let pending = cache.get(url)
    if (!pending) {
      pending = loadModel(asset)
      cache.set(url, pending)
    }
    try {
      const model = await pending
      return model.clone(true)
    } catch (error) {
      if (cache.get(url) === pending) cache.delete(url)
      throw error
    }
  }
}
