import { mount } from 'svelte'
import './app.css'
import App from './App.svelte'

const avatarAsset = (file: string) =>
  `url("${new URL(`./avatars/v1/${file}`, document.baseURI).href}")`

const rootStyle = document.documentElement.style
rootStyle.setProperty('--avatar-lookbook', avatarAsset('lookbook.jpg'))
rootStyle.setProperty('--avatar-collection', avatarAsset('collection.jpg'))
rootStyle.setProperty('--avatar-velvet', avatarAsset('velvet.jpg'))
rootStyle.setProperty('--avatar-hair-styles', avatarAsset('hair-styles.webp'))

mount(App, {
  target: document.getElementById('app')!
})
