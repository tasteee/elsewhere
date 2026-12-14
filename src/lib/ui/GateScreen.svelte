<script lang="ts">
  import { sessionState } from '../state/session.svelte'
  import SignInScreen from './SignInScreen.svelte'
  import IslandPicker from './IslandPicker.svelte'

  const isChecking = $derived(sessionState.screen === 'checking')
  const isSignedOut = $derived(sessionState.screen === 'signedOut')
</script>

<main class="gate">
  <section class="gate-panel" aria-busy={isChecking}>
    {#if isChecking}
      <h1 class="gate-title">Little Elsewhere</h1>
      <p class="gate-copy" role="status">Looking for your islands…</p>
    {:else if isSignedOut}
      <SignInScreen />
    {:else}
      <IslandPicker />
    {/if}
  </section>
</main>
