export const createEditorHistory = () => {
  const past = []
  const future = []
  const undoButton = document.getElementById('backStep')
  const redoButton = document.getElementById('forwardStep')
  let isRestoring = false
  let isBlocked = false
  let beforeRestore = null

  const update = () => {
    undoButton.disabled = isRestoring || isBlocked || past.length === 0
    redoButton.disabled = isRestoring || isBlocked || future.length === 0
  }

  const record = action => {
    past.push(action)
    if (past.length > 60) past.shift()
    future.length = 0
    update()
  }

  const restore = async (from,to,direction) => {
    if (isRestoring || isBlocked || !from.length) return
    beforeRestore?.()
    const action = from.at(-1)
    isRestoring = true
    update()
    try {
      await action[direction]()
      from.pop()
      to.push(action)
    } catch (error) {
      console.warn('Editor history could not be restored',error)
    } finally {
      isRestoring = false
      update()
    }
  }

  const undo = () => restore(past,future,'undo')
  const redo = () => restore(future,past,'redo')
  const getIsRestoring = () => isRestoring
  undoButton.onclick = undo
  redoButton.onclick = redo
  update()
  const setBlocked = blocked => {
    isBlocked = blocked
    update()
  }
  const setBeforeRestore = callback => {beforeRestore = callback}
  return {record,undo,redo,getIsRestoring,setBlocked,setBeforeRestore}
}
