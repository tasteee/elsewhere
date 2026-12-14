import { vitePreprocess } from '@sveltejs/vite-plugin-svelte'

const zestA11yCodes = new Set([
  'a11y_click_events_have_key_events',
  'a11y_no_static_element_interactions'
])

export default {
  preprocess: vitePreprocess(),
  compilerOptions: {
    warningFilter: warning => {
      if (zestA11yCodes.has(warning.code) && warning.message.includes('<z-')) {
        return false
      }
      return true
    }
  }
}
