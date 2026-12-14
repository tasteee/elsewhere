export const span = 2
export const story = 3.2
export const tile = (x,z,f=0) => [x,z,f].join(',')
export const key = edge => [edge.x,edge.z,edge.f,edge.v].join(',')
export const elevation = edge => edge.base+edge.lift+story*edge.f
export const end = edge => ({x:edge.x+1-edge.v,z:edge.z+edge.v})

export const drawRun = (from,to,f) => {
  const dx = to.x-from.x
  const dz = to.z-from.z
  const vertical = Math.abs(dz)>Math.abs(dx)
  const v = Number(vertical)
  const x = vertical ? from.x : Math.min(from.x,to.x)
  const z = vertical ? Math.min(from.z,to.z) : from.z
  const count = Math.max(Math.abs(dx),Math.abs(dz))
  const edges = []
  for (const index of Array.from({length:count}).keys()) {
    edges.push({x:x+index*(1-v),z:z+index*v,v,f})
  }
  return edges
}

export const connected = (walls,start) => {
  const nodes = new Map()
  for (const edge of walls) {
    for (const point of [edge,end(edge)]) {
      const id = tile(point.x,point.z)
      if (!nodes.has(id)) nodes.set(id,[])
      nodes.get(id).push(edge)
    }
  }
  const found = new Set([start])
  for (const edge of found) {
    for (const point of [edge,end(edge)]) {
      const id = tile(point.x,point.z)
      for (const neighbor of nodes.get(id) || []) found.add(neighbor)
    }
  }
  return [...found]
}

export const lineUp = selection => {
  const first = selection[0]
  if (!first) return []
  const axis = first.v ? 'z' : 'x'
  const fixed = first.v ? 'x' : 'z'
  const sorted = selection.slice().sort((a,b)=>a[axis]-b[axis])
  const valid = sorted.every((edge,index) => {
    const same = edge.f===first.f && edge.v===first.v && edge[fixed]===first[fixed]
    const contiguous = edge[axis]===sorted[0][axis]+index
    return same && contiguous
  })
  if (!valid) return []
  return sorted
}

export const neighbors = edge => {
  const {x,z,f,v} = edge
  const front = tile(x-v,z,f)
  const back = tile(x,z-1+v,f)
  return [front,back]
}

const findRooms = (walls,f,owner,rooms) => {
  const edges = walls.filter(edge=>edge.f===f)
  if (!edges.length) return
  const xs = edges.map(edge=>edge.x)
  const zs = edges.map(edge=>edge.z)
  const left = Math.min(...xs)-1
  const top = Math.min(...zs)-1
  const width = Math.max(...xs)-left+2
  const depth = Math.max(...zs)-top+2
  const blocked = new Set(edges.map(key))
  const assigned = new Set()
  const flood = start => {
    const cells = new Set([start])
    const visit = (index,x,z,v) => {
      const boundary = key({x,z,f,v})
      if (!blocked.has(boundary)) cells.add(index)
    }

    for (const index of cells) {
      const col = index%width
      const row = Math.floor(index/width)
      const x = left+col
      const z = top+row
      if (col>0) visit(index-1,x,z,1)
      if (col<width-1) visit(index+1,x+1,z,1)
      if (row>0) visit(index-width,x,z,0)
      if (row<depth-1) visit(index+width,x,z+1,0)
    }
    return cells
  }

  for (const index of flood(0)) assigned.add(index)
  const y = elevation(edges[0])

  for (const index of Array.from({length:width*depth}).keys()) {
    if (assigned.has(index)) continue
    const room = tile(left+index%width,top+Math.floor(index/width),f)
    for (const member of flood(index)) {
      assigned.add(member)
      const x = left+member%width
      const z = top+Math.floor(member/width)
      rooms.set(tile(x,z,f),{x,z,f,owner,y,room})
    }
  }
}

export const analyze = walls => {
  const rooms = new Map()
  const owners = new Map()
  const groups = []
  for (const edge of walls) {
    const known = owners.has(edge)
    if (known) continue
    const group = connected(walls,edge)
    const owner = groups.length
    for (const member of group) owners.set(member,owner)
    groups.push(group)
    findRooms(group,0,owner,rooms)
    findRooms(group,1,owner,rooms)
  }
  return {rooms,owners,groups}
}

export const clearPorts = (walls,selection) => {
  const ids = new Set(selection.map(edge=>edge.port?.id).filter(Boolean))
  for (const edge of walls) {
    const affected = ids.has(edge.port?.id)
    if (affected) delete edge.port
  }
}
