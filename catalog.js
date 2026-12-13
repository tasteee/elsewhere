const clean = value => {
  const normalized = value.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()
  return normalized
}

const getWords = value => {
  const words = clean(value).split(' ')
  return words
}

const index = new WeakMap()

const getEntry = asset => {
  const existing = index.get(asset)
  if (existing) return existing
  const name = clean(asset.name)
  const group = clean(asset.collection || '')
  const tags = (asset.tags || []).map(clean)
  const title = getWords(name)
  const metadata = getWords([name,group,asset.category,...tags].join(' '))
  const description = ' '+clean(asset.searchText || '')+' '
  const entry = {name,group,tags,title,metadata,description}
  index.set(asset,entry)
  return entry
}

const getRank = (asset,query,words) => {
  if (!query) return 1
  const {name,group,tags,title,metadata,description} = getEntry(asset)
  const vehicle = query === 'car' || query === 'cars'
  const carGroup = group === 'cars' || group === 'low poly cars' || group === 'roadcraft ten fictional cars'
  if (vehicle && carGroup) return 120
  if (vehicle && asset.category !== 'vehicles') return 0
  if (name === query) return 110
  const groupMatch = group === query || group === query+'s'
  if (groupMatch) return 105
  const exactTag = tags.includes(query)
  if (exactTag) return 100
  const exactName = words.every(word => title.includes(word))
  if (exactName) return 95
  const strong = words.every(word => metadata.includes(word) || metadata.includes(word+'s'))
  if (strong) return 80
  const prefix = words.every(word => metadata.some(token => token.startsWith(word)))
  if (prefix) return 55
  const match = words.every(word => description.includes(' '+word+' '))
  if (match) return 15
  return 0
}

export const searchCatalog = (assets,input,category,tag) => {
  const query = clean(input)
  const words = query.split(' ')
  const results = []
  for (const asset of assets) {
    const wrongCategory = category && category !== asset.category
    const wrongTag = tag && !asset.tags?.includes(tag)
    if (wrongCategory || wrongTag) continue
    const rank = getRank(asset,query,words)
    if (rank) results.push({asset,rank})
  }
  results.sort((first,second) => second.rank-first.rank)
  const matches = results.map(result => result.asset)
  return matches
}

export const createFilters = refresh => {
  const category = document.getElementById('category')
  const tag = document.getElementById('tag')
  const button = document.getElementById('filters')
  const drawer = document.getElementById('facets')
  let assets = []

  const fill = (select,values,placeholder) => {
    const sorted = [...new Set(values)].sort()
    const options = sorted.map(value => {
      const label = value.replaceAll('-',' ')
      return new Option(label,value)
    })
    select.replaceChildren(new Option(placeholder,''),...options)
  }

  const fillTags = () => {
    const filtered = assets.filter(asset => !category.value || asset.category === category.value)
    const tags = filtered.flatMap(asset => asset.tags || [])
    fill(tag,tags,'All tags')
  }

  const configure = records => {
    assets = records
    const categories = records.map(asset => asset.category).filter(Boolean)
    fill(category,categories,'All categories')
    fillTags()
  }

  const change = () => {
    const count = Number(Boolean(category.value))+Number(Boolean(tag.value))
    button.textContent = count ? 'Filter '+count : 'Filter'
    button.classList.toggle('active',Boolean(count))
    refresh()
  }

  button.onclick = () => {
    drawer.hidden = !drawer.hidden
    button.setAttribute('aria-expanded',String(!drawer.hidden))
  }
  category.onchange = () => {
    fillTags()
    change()
  }
  tag.onchange = change
  document.getElementById('clearFilters').onclick = () => {
    category.value = ''
    fillTags()
    change()
  }

  const find = (records,query) => {
    const matches = searchCatalog(records,query,category.value,tag.value)
    return matches
  }
  return {configure,find}
}
