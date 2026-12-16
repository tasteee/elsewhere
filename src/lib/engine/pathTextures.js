import * as T from 'three/webgpu'

const fract = x => x - Math.floor(x)

// Seamless periodic 2D hash & value noise on integer period
const hashGrid = (ix, iy, period, seed) => {
  const x = ((ix % period) + period) % period
  const y = ((iy % period) + period) % period
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123
  return fract(n)
}

const periodicNoise = (u, v, period, seed) => {
  const fx = u * period
  const fy = v * period
  const ix = Math.floor(fx)
  const iy = Math.floor(fy)
  const tx = fx - ix
  const ty = fy - iy
  const sx = tx * tx * (3 - 2 * tx)
  const sy = ty * ty * (3 - 2 * ty)
  const a = hashGrid(ix, iy, period, seed)
  const b = hashGrid(ix + 1, iy, period, seed)
  const c = hashGrid(ix, iy + 1, period, seed)
  const d = hashGrid(ix + 1, iy + 1, period, seed)
  return (a + (b - a) * sx) + ((c + (d - c) * sx) - (a + (b - a) * sx)) * sy
}

const fbmPeriodic = (u, v, basePeriod, seed) => (
  periodicNoise(u, v, basePeriod, seed) * 0.55 +
  periodicNoise(u, v, basePeriod * 2, seed + 19) * 0.30 +
  periodicNoise(u, v, basePeriod * 4, seed + 47) * 0.15
)

const clampByte = v => Math.max(0, Math.min(255, Math.round(v)))
const clamp01 = v => Math.max(0, Math.min(1, v))

const makeRepeatTexture = (pixels, size, colorSpace = T.SRGBColorSpace) => {
  const tex = new T.DataTexture(pixels, size, size, T.RGBAFormat)
  tex.colorSpace = colorSpace
  tex.wrapS = T.RepeatWrapping
  tex.wrapT = T.RepeatWrapping
  tex.magFilter = T.LinearFilter
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.generateMipmaps = true
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}

// Convert a seamless Float32Array height field [0..1] into a seamless world-up normal map
// Stored as R = nx, G = nz, B = ny (all remapped from [-1,1] to [0,255])
const heightToNormalTexture = (heights, size, strength) => {
  const pixels = new Uint8Array(size * size * 4)
  const at = (x, y) => heights[((y + size) % size) * size + ((x + size) % size)]

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // 3x3 Sobel filter for crisp, artifact-free gradients
      const tl = at(x - 1, y - 1)
      const t = at(x, y - 1)
      const tr = at(x + 1, y - 1)
      const l = at(x - 1, y)
      const r = at(x + 1, y)
      const bl = at(x - 1, y + 1)
      const b = at(x, y + 1)
      const br = at(x + 1, y + 1)

      const dX = (tr + 2 * r + br) - (tl + 2 * l + bl)
      const dZ = (bl + 2 * b + br) - (tl + 2 * t + tr)

      let nx = -dX * strength
      let nz = -dZ * strength
      let ny = 1.0
      const invLen = 1 / Math.hypot(nx, ny, nz)
      nx *= invLen
      ny *= invLen
      nz *= invLen

      const out = (y * size + x) * 4
      pixels[out] = clampByte((nx * 0.5 + 0.5) * 255)
      pixels[out + 1] = clampByte((nz * 0.5 + 0.5) * 255)
      pixels[out + 2] = clampByte((ny * 0.5 + 0.5) * 255)
      pixels[out + 3] = 255
    }
  }

  return makeRepeatTexture(pixels, size, T.NoColorSpace)
}

// 1. STONE: 512x512 chiseled flagstones (albedo + stone-height alpha + strong 3D bevel normal map)
const createStoneSet = () => {
  const size = 512
  const grid = 6
  const albedo = new Uint8Array(size * size * 4)
  const heights = new Float32Array(size * size)

  const palette = [
    [178, 181, 173],
    [156, 163, 159],
    [190, 190, 180],
    [144, 152, 148],
    [170, 171, 161],
    [183, 178, 167],
    [152, 159, 155],
    [173, 178, 172]
  ]

  const seeds = new Array(grid * grid)
  for (let gy = 0; gy < grid; gy++) {
    for (let gx = 0; gx < grid; gx++) {
      const idx = gy * grid + gx
      seeds[idx] = {
        x: gx + 0.16 + hashGrid(gx, gy, grid, 11) * 0.68,
        y: gy + 0.16 + hashGrid(gx, gy, grid, 29) * 0.68,
        color: palette[Math.floor(hashGrid(gx, gy, grid, 53) * palette.length)],
        tint: 0.90 + hashGrid(gx, gy, grid, 89) * 0.20,
        lift: 0.78 + hashGrid(gx, gy, grid, 131) * 0.22
      }
    }
  }

  for (let py = 0; py < size; py++) {
    const v = py / size
    for (let px = 0; px < size; px++) {
      const u = px / size

      // Organic hand-hewn edge warp
      const warpX = (fbmPeriodic(u, v, 12, 3) - 0.5) * 0.17
      const warpY = (fbmPeriodic(u, v, 12, 17) - 0.5) * 0.17
      const gxPos = fract(u + warpX / grid) * grid
      const gyPos = fract(v + warpY / grid) * grid
      const cx = Math.floor(gxPos)
      const cy = Math.floor(gyPos)

      let d1 = 99
      let d2 = 99
      let bestSeed = seeds[0]

      for (let oy = -1; oy <= 1; oy++) {
        const ny = (cy + oy + grid) % grid
        for (let ox = -1; ox <= 1; ox++) {
          const nx = (cx + ox + grid) % grid
          const s = seeds[ny * grid + nx]
          let dx = s.x - gxPos
          let dy = s.y - gyPos
          if (dx > grid * 0.5) dx -= grid
          if (dx < -grid * 0.5) dx += grid
          if (dy > grid * 0.5) dy -= grid
          if (dy < -grid * 0.5) dy += grid
          const dist = Math.hypot(dx, dy)
          if (dist < d1) {
            d2 = d1
            d1 = dist
            bestSeed = s
          } else if (dist < d2) {
            d2 = dist
          }
        }
      }

      const edgeDist = d2 - d1
      const fine = periodicNoise(u, v, 64, 101)
      const med = fbmPeriodic(u, v, 16, 41)
      const mortarWidth = 0.062 + (med - 0.5) * 0.024

      let r, g, b, h, stoneMask
      if (edgeDist < mortarWidth) {
        // Deep earthy/mossy recessed mortar
        const moss = fbmPeriodic(u, v, 8, 73)
        const groove = edgeDist / mortarWidth
        const grit = 0.85 + fine * 0.30
        const mR = 82 + (moss > 0.55 ? -10 : 8)
        const mG = 90 + (moss > 0.55 ? 16 : 5)
        const mB = 80 + (moss > 0.55 ? -8 : 2)
        const ao = 0.68 + groove * 0.28
        r = mR * ao * grit
        g = mG * ao * grit
        b = mB * ao * grit
        h = 0.06 + groove * 0.10 + fine * 0.04
        stoneMask = groove * 0.18
      } else {
        // Domed, chiseled 3D flagstone plateau
        const bevelT = clamp01((edgeDist - mortarWidth) / 0.14)
        const smoothBevel = bevelT * bevelT * (3 - 2 * bevelT)
        const microRelief = (med - 0.5) * 0.09 + (fine - 0.5) * 0.04
        h = clamp01(0.24 + smoothBevel * 0.66 * bestSeed.lift + microRelief)
        stoneMask = clamp01(0.32 + smoothBevel * 0.68)

        // Subtle crevice AO at the base of the bevel + mineral grain
        const edgeAO = 0.78 + smoothBevel * 0.22
        const mineral = 0.88 + med * 0.18 + (fine - 0.5) * 0.15
        const shade = bestSeed.tint * edgeAO * mineral
        r = bestSeed.color[0] * shade
        g = bestSeed.color[1] * shade
        b = bestSeed.color[2] * shade
      }

      const pIdx = py * size + px
      heights[pIdx] = h
      const out = pIdx * 4
      albedo[out] = clampByte(r)
      albedo[out + 1] = clampByte(g)
      albedo[out + 2] = clampByte(b)
      albedo[out + 3] = clampByte(stoneMask * 255)
    }
  }

  return {
    albedo: makeRepeatTexture(albedo, size, T.SRGBColorSpace),
    normal: heightToNormalTexture(heights, size, 3.8)
  }
}

// 2. GRAVEL: 256x256 dense crushed-stone pebbles (albedo + pebble height alpha + crisp normal map)
const createGravelSet = () => {
  const size = 256
  const grid = 18
  const albedo = new Uint8Array(size * size * 4)
  const heights = new Float32Array(size * size)

  const seeds = new Array(grid * grid)
  for (let gy = 0; gy < grid; gy++) {
    for (let gx = 0; gx < grid; gx++) {
      const idx = gy * grid + gx
      const shade = 128 + hashGrid(gx, gy, grid, 37) * 82
      const warm = (hashGrid(gx, gy, grid, 61) - 0.5) * 22
      seeds[idx] = {
        x: gx + 0.12 + hashGrid(gx, gy, grid, 7) * 0.76,
        y: gy + 0.12 + hashGrid(gx, gy, grid, 19) * 0.76,
        r: shade + warm,
        g: shade + warm * 0.45,
        b: shade - warm * 0.45,
        lift: 0.65 + hashGrid(gx, gy, grid, 97) * 0.35
      }
    }
  }

  for (let py = 0; py < size; py++) {
    const v = py / size
    const gyPos = v * grid
    const cy = Math.floor(gyPos)
    for (let px = 0; px < size; px++) {
      const u = px / size
      const gxPos = u * grid
      const cx = Math.floor(gxPos)

      let d1 = 99
      let d2 = 99
      let best = seeds[0]

      for (let oy = -1; oy <= 1; oy++) {
        const ny = (cy + oy + grid) % grid
        for (let ox = -1; ox <= 1; ox++) {
          const nx = (cx + ox + grid) % grid
          const s = seeds[ny * grid + nx]
          let dx = s.x - gxPos
          let dy = s.y - gyPos
          if (dx > grid * 0.5) dx -= grid
          if (dx < -grid * 0.5) dx += grid
          if (dy > grid * 0.5) dy -= grid
          if (dy < -grid * 0.5) dy += grid
          const dist = Math.hypot(dx, dy)
          if (dist < d1) {
            d2 = d1
            d1 = dist
            best = s
          } else if (dist < d2) {
            d2 = dist
          }
        }
      }

      const edge = d2 - d1
      const grit = periodicNoise(u, v, 64, 91)
      const pebbleT = clamp01(edge / 0.16)
      const h = clamp01(0.10 + pebbleT * 0.82 * best.lift + (grit - 0.5) * 0.08)
      const ao = 0.62 + pebbleT * 0.38
      const grain = 0.90 + grit * 0.20

      const pIdx = py * size + px
      heights[pIdx] = h
      const out = pIdx * 4
      albedo[out] = clampByte(best.r * ao * grain)
      albedo[out + 1] = clampByte(best.g * ao * grain)
      albedo[out + 2] = clampByte(best.b * ao * grain)
      albedo[out + 3] = clampByte(h * 255)
    }
  }

  return {
    albedo: makeRepeatTexture(albedo, size, T.SRGBColorSpace),
    normal: heightToNormalTexture(heights, size, 2.8)
  }
}

// 3. CONCRETE: 512x512 brushed architectural slabs with crisp V-groove expansion joints & normal map
const createConcreteSet = () => {
  const size = 512
  const albedo = new Uint8Array(size * size * 4)
  const heights = new Float32Array(size * size)

  for (let py = 0; py < size; py++) {
    const v = py / size
    for (let px = 0; px < size; px++) {
      const u = px / size

      // 2x2 architectural slab grid with crisp chamfered expansion joints
      const gu = Math.min(fract(u * 2), 1 - fract(u * 2))
      const gv = Math.min(fract(v * 2), 1 - fract(v * 2))
      const jointDist = Math.min(gu, gv)
      const jointT = clamp01(jointDist / 0.018)

      // Subtle per-slab tonal variation + directional broom/trowel brushing + fine aggregate pores
      const slabX = Math.floor(u * 2)
      const slabY = Math.floor(v * 2)
      const slabTint = 0.97 + hashGrid(slabX, slabY, 2, 43) * 0.06
      const broad = fbmPeriodic(u, v, 4, 13)
      const brush = periodicNoise(u * 3, v * 0.75, 16, 27)
      const fine = periodicNoise(u, v, 96, 83)
      const speck = hashGrid(px, py, size, 157) > 0.96 ? -16 : 0

      const jointShade = 0.64 + jointT * 0.36
      const base = (196 + (broad - 0.5) * 18 + (brush - 0.5) * 10 + (fine - 0.5) * 14 + speck) * slabTint * jointShade

      const h = clamp01(0.25 + jointT * 0.65 + (broad - 0.5) * 0.05 + (fine - 0.5) * 0.05)

      const pIdx = py * size + px
      heights[pIdx] = h
      const out = pIdx * 4
      albedo[out] = clampByte(base + 3)
      albedo[out + 1] = clampByte(base + 1)
      albedo[out + 2] = clampByte(base - 5)
      albedo[out + 3] = 255
    }
  }

  return {
    albedo: makeRepeatTexture(albedo, size, T.SRGBColorSpace),
    normal: heightToNormalTexture(heights, size, 1.9)
  }
}

// 4. ASPHALT: 512x512 crisp coarse tarmac aggregate with mineral flecks & subtle weathering
const createAsphaltSet = () => {
  const size = 512
  const albedo = new Uint8Array(size * size * 4)
  const heights = new Float32Array(size * size)

  for (let py = 0; py < size; py++) {
    const v = py / size
    for (let px = 0; px < size; px++) {
      const u = px / size

      const broad = fbmPeriodic(u, v, 4, 31)
      const med = fbmPeriodic(u, v, 16, 67)
      const coarse = periodicNoise(u, v, 96, 113)
      const micro = hashGrid(px, py, size, 211)
      // Tiny bright quartz/granite flecks embedded in dark bitumen
      const glint = micro > 0.94 ? 32 : micro > 0.86 ? 14 : micro < 0.14 ? -14 : 0

      const val = 66 + (broad - 0.5) * 16 + (med - 0.5) * 12 + (coarse - 0.5) * 20 + glint
      const h = clamp01(0.45 + (coarse - 0.5) * 0.36 + (med - 0.5) * 0.18 + (micro - 0.5) * 0.14)

      const pIdx = py * size + px
      heights[pIdx] = h
      const out = pIdx * 4
      albedo[out] = clampByte(val - 2)
      albedo[out + 1] = clampByte(val)
      albedo[out + 2] = clampByte(val + 5)
      albedo[out + 3] = 255
    }
  }

  return {
    albedo: makeRepeatTexture(albedo, size, T.SRGBColorSpace),
    normal: heightToNormalTexture(heights, size, 2.2)
  }
}

// 5. DIRT: 256x256 organic packed earth with clods, pebbles, and height-breakup alpha for crisp natural edges
const createDirtSet = () => {
  const size = 256
  const albedo = new Uint8Array(size * size * 4)
  const heights = new Float32Array(size * size)

  for (let py = 0; py < size; py++) {
    const v = py / size
    for (let px = 0; px < size; px++) {
      const u = px / size

      const broad = fbmPeriodic(u, v, 4, 5)
      const clod = fbmPeriodic(u, v, 14, 23)
      const fine = periodicNoise(u, v, 48, 79)
      const pebble = hashGrid(px, py, size, 173) > 0.975 ? 1 : 0

      const h = clamp01(0.35 + (broad - 0.5) * 0.25 + (clod - 0.5) * 0.35 + (fine - 0.5) * 0.14 + pebble * 0.18)
      const tone = 0.86 + broad * 0.18 + (clod - 0.5) * 0.16 + (fine - 0.5) * 0.12

      let r = 186 * tone
      let g = 140 * tone
      let b = 98 * tone
      if (pebble) {
        r = 172
        g = 160
        b = 142
      }

      const pIdx = py * size + px
      heights[pIdx] = h
      const out = pIdx * 4
      albedo[out] = clampByte(r)
      albedo[out + 1] = clampByte(g)
      albedo[out + 2] = clampByte(b)
      albedo[out + 3] = clampByte(h * 255)
    }
  }

  return {
    albedo: makeRepeatTexture(albedo, size, T.SRGBColorSpace),
    normal: heightToNormalTexture(heights, size, 1.6)
  }
}

export const createPathTextureSets = () => ({
  stone: createStoneSet(),
  gravel: createGravelSet(),
  concrete: createConcreteSet(),
  asphalt: createAsphaltSet(),
  dirt: createDirtSet()
})
