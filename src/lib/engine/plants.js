export const foliage = {
  "cherry-blossoms": {
    "id": "3532e1a2-b571-57b3-b73a-1b1aa4364ab5",
    "name": "Flowering Cherry Young C \u2014 Spring Blossom",
    "model": "cherry-blossoms/cherry-blossom-young-c-blossom.glb",
    "thumbnail": "cherry-blossoms/cherry-blossom-young-c-blossom.webp",
    "local": true
  },
  "hydrangeas": {
    "id": "d1ac36e7-5087-5c7b-9983-4b7ff9803d34",
    "name": "Hydrangea Large A \u2014 In Bloom",
    "model": "hydrangeas/hydrangea-large-a-bloom.glb",
    "thumbnail": "hydrangeas/hydrangea-large-a-bloom.webp",
    "local": true
  },
  "roses": {
    "id": "805010d2-83d6-5067-b7b8-9695009a3140",
    "name": "Rose Large B",
    "model": "roses/rose-large-b.glb",
    "thumbnail": "roses/rose-large-b.webp",
    "local": true
  },
  "apples": {
    "id": "1d220000-b5b6-5ebc-9161-537ae5591c60",
    "name": "Apple Mature B \u2014 Fruiting",
    "model": "apples/apple-mature-b-fruiting.glb",
    "thumbnail": "apples/apple-mature-b-fruiting.webp",
    "local": true
  },
  "coconut-palms": {
    "id": "1ecd6f40-45d5-5e52-ab73-20a1507b0c58",
    "name": "Coconut Palm Young B \u2014 Green",
    "model": "coconut-palms/coconut-palm-young-b-green.glb",
    "thumbnail": "coconut-palms/coconut-palm-young-b-green.webp",
    "local": true
  },
  "boxwoods": {
    "id": "75df6be3-de2e-501a-ab62-cd636ce42066",
    "name": "Boxwood Spiral \u2014 Large",
    "model": "boxwoods/boxwood-spiral-large.glb",
    "thumbnail": "boxwoods/boxwood-spiral-large.webp",
    "local": true
  },
  "maples": {
    "id": "d38888ac-e1ca-511f-b08a-0c210978fe70",
    "name": "Maple Young A \u2014 Green",
    "model": "maples/maple-young-a-green.glb",
    "thumbnail": "maples/maple-young-a-green.webp",
    "local": true
  },
  "birches": {
    "id": "0ebd2b6b-dff3-5325-adff-c4ee0cd77467",
    "name": "Birch Young A \u2014 Green",
    "model": "birches/birch-young-a-green.glb",
    "thumbnail": "birches/birch-young-a-green.webp",
    "local": true
  },
  "magnolias": {
    "id": "b8a894f3-c464-5914-92ad-879cf072978d",
    "name": "Magnolia Mature C \u2014 Green",
    "model": "magnolias/magnolia-mature-c-green.glb",
    "thumbnail": "magnolias/magnolia-mature-c-green.webp",
    "local": true
  },
  "dogwoods": {
    "id": "f7d5e287-95c4-5175-abec-b0856035213e",
    "name": "Dogwood Mature D \u2014 Spring Blossom",
    "model": "dogwoods/dogwood-mature-d-blossom.glb",
    "thumbnail": "dogwoods/dogwood-mature-d-blossom.webp",
    "local": true
  }
}
const trees = [foliage.maples,foliage.birches,foliage.magnolias]
const blooms = [foliage.dogwoods,foliage['cherry-blossoms']]
const shrubs = [foliage.roses,foliage.hydrangeas]
const groups = {tree:trees,blossom:blooms,flower:shrubs}

export const getPlant = (record,coast) => {
  const id = record.asset.id
  const variants = groups[id]
  if (!variants) return record.asset
  const isPalm = id === 'tree' && coast < 16
  if (isPalm) return foliage['coconut-palms']
  const position = record.x*73 + record.z*37
  const index = Math.floor(Math.abs(position)) % variants.length
  return variants[index]
}
