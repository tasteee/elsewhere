// Doors, windows and frames carry `opening: 'door' | 'window'` in the catalog. Only tagged
// items cut walls. See docs/wall-openings.md.
export const isOpeningAsset = asset => asset?.opening === 'door' || asset?.opening === 'window'

// Below this the opening reaches the floor, so the player can walk through it.
export const walkThroughSill = 0.25
