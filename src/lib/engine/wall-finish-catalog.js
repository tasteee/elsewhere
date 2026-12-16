import catalog from './wall-finishes.json'

export const WALL_FINISH_PATTERNS = catalog.assets.map((entry, index) => ({ ...entry, index }))
export const WALL_FINISH_PATTERN_MAP = new Map(WALL_FINISH_PATTERNS.map(entry => [entry.id, entry]))
export const WALL_FINISH_SWATCH_ATLAS = import.meta.env.BASE_URL + 'wall-finishes/swatches.webp'
export const wallFinishLabel = id => WALL_FINISH_PATTERN_MAP.get(id)?.name ?? id
