import {
  clearToken,consumeSignInResult,createIsland,deleteIsland,fetchMe,
  isCloudEnabled,listIslands,loadIsland,readToken,startSignIn
} from './api.js'

const make = (tag,className,text) => {
  const element = document.createElement(tag)
  if (className) element.className = className
  if (text !== undefined) element.textContent = text
  return element
}

const makeButton = (label,kind,onClick) => {
  const button = document.createElement('z-button')
  button.setAttribute('kind',kind)
  button.textContent = label
  button.addEventListener('click',onClick)
  return button
}

const formatUpdated = timestamp => {
  const isNew = !timestamp
  if (isNew) return ''
  return new Date(timestamp).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})
}

const describeIsland = island => {
  const isEmpty = island.itemCount === 0
  if (isEmpty) return 'Untouched'
  const noun = island.itemCount === 1 ? 'item' : 'items'
  return `${island.itemCount} ${noun} · ${formatUpdated(island.updatedAt)}`
}

// Shows sign-in, then the island list. Resolves with the chosen island,
// or null when no API is configured (offline play).
export const runGate = () => new Promise(resolve => {
  const isOffline = !isCloudEnabled()
  if (isOffline) return resolve(null)

  const signInResult = consumeSignInResult()
  const root = make('main','gate')
  const panel = make('section','gate-panel')
  root.append(panel)
  document.body.append(root)

  const show = (...children) => panel.replaceChildren(...children)
  const showBrand = () => make('h1','gate-title','Little Elsewhere')

  const showMessage = (text,actionLabel,action) => {
    const message = make('p','gate-message',text)
    show(showBrand(),message,makeButton(actionLabel,'primary',action))
  }

  const enterIsland = async summary => {
    show(showBrand(),make('p','gate-message','Opening your island…'))
    try {
      const island = await loadIsland(summary.id)
      root.remove()
      resolve({island})
    } catch (error) {
      console.warn('Could not open island',error)
      showMessage('That island would not open.','Back to islands',showIslands)
    }
  }

  const signOut = () => {
    clearToken()
    showSignIn()
  }

  const showSignIn = (notice = '') => {
    const intro = make('p','gate-message','A small island of your own, kept safe in the cloud.')
    const button = makeButton('Continue with Google','primary',startSignIn)
    const problem = make('p','gate-problem',notice)
    problem.hidden = notice === ''
    show(showBrand(),intro,button,problem)
  }

  const buildCreateForm = () => {
    const form = make('form','gate-create')
    const input = document.createElement('input')
    input.className = 'gate-input'
    input.placeholder = 'Name a new island'
    input.maxLength = 40
    input.setAttribute('aria-label','New island name')
    const submit = makeButton('Create island','primary',() => {})
    submit.setAttribute('type','submit')
    form.append(input,submit)
    form.addEventListener('submit',async event => {
      event.preventDefault()
      submit.setAttribute('is-disabled','')
      try {
        const island = await createIsland(input.value)
        enterIsland(island)
      } catch (error) {
        console.warn('Could not create island',error)
        const isFull = error.status === 409
        const reason = isFull ? 'You have reached the island limit.' : 'Could not create the island.'
        submit.removeAttribute('is-disabled')
        showMessage(reason,'Back to islands',showIslands)
      }
    })
    return form
  }

  const buildIslandRow = (island,onChange) => {
    const row = make('li','gate-island')
    const text = make('div','gate-island-text')
    text.append(make('strong','gate-island-name',island.name),make('span','gate-island-meta',describeIsland(island)))
    const actions = make('div','gate-island-actions')
    const enter = makeButton('Enter','primary',() => enterIsland(island))
    const remove = makeButton('Delete','ghost',() => {})
    remove.addEventListener('click',async () => {
      const isConfirming = remove.dataset.confirming === 'yes'
      if (!isConfirming) {
        remove.dataset.confirming = 'yes'
        remove.textContent = 'Really delete?'
        return
      }
      await deleteIsland(island.id)
      onChange()
    })
    actions.append(enter,remove)
    row.append(text,actions)
    return row
  }

  const showIslands = async user => {
    show(showBrand(),make('p','gate-message','Loading your islands…'))
    try {
      const signedIn = user ?? await fetchMe()
      const islands = await listIslands()
      const greeting = make('p','gate-message',`Signed in as ${signedIn.email}`)
      const list = make('ul','gate-islands')
      for (const island of islands) list.append(buildIslandRow(island,() => showIslands(signedIn)))
      const hasIslands = islands.length > 0
      const heading = make('h2','gate-heading',hasIslands ? 'Your islands' : 'Start your first island')
      const signOutButton = makeButton('Sign out','ghost',signOut)
      show(showBrand(),greeting,heading,list,buildCreateForm(),signOutButton)
    } catch (error) {
      const wasSignedOut = error.status === 401
      if (wasSignedOut) return showSignIn('Your session ended. Please sign in again.')
      console.warn('Could not list islands',error)
      showMessage('Could not reach your islands.','Try again',() => showIslands())
    }
  }

  const hasSession = readToken() !== null
  if (signInResult.didFail) return showSignIn('Sign-in did not finish. Please try again.')
  if (!hasSession) return showSignIn()
  showIslands()
})
