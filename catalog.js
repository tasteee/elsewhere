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

const finishColors = {
  red:'#cb5244',blue:'#3c74b2','sky blue':'#77b9da',yellow:'#e9bc45',
  burgundy:'#782b45',cream:'#eddfbb',white:'#f4f1e6',black:'#313139',
  green:'#628a61','forest green':'#355c45',orange:'#db8046',pink:'#ea91ac',
  purple:'#8466ab',brown:'#87644d',grey:'#8c929c',gray:'#8c929c',
  silver:'#aeb5be',gold:'#d1aa56',teal:'#499391',navy:'#344870',
  tan:'#c4a078',beige:'#dbc4a0',ivory:'#f0e5c9',mint:'#8fbdac',
  lavender:'#b5a0ca',coral:'#df8f76'
}

const getFinish = asset => {
  const match = asset.name.match(/^(.+?)\s+(?:—|–|-)\s+(.+)$/)
  if (!match) return null
  const color = finishColors[match[2].toLowerCase()]
  if (!color) return null
  const folder = asset.model?.split('/').slice(0,-1).join('/')
  const key = [asset.category,asset.collection,folder,match[1].toLowerCase()].join('/')
  return {key,name:match[1],label:match[2],color,asset}
}

export const groupColorways = assets => {
  const groups = new Map()
  const byAsset = new Map()
  for (const asset of assets) {
    const finish = getFinish(asset)
    if (!finish) continue
    let group = groups.get(finish.key)
    if (!group) {
      group = {name:finish.name,finishes:[]}
      groups.set(finish.key,group)
    }
    group.finishes.push(finish)
    byAsset.set(asset.id,group)
  }
  for (const [id,group] of byAsset) {
    if (group.finishes.length < 2) byAsset.delete(id)
  }
  return byAsset
}
