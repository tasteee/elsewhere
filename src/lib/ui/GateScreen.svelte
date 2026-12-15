<script lang="ts">
  import { sessionState } from '../state/session.svelte'
  import SignInScreen from './SignInScreen.svelte'
  import IslandPicker from './IslandPicker.svelte'

  const isChecking = $derived(sessionState.screen === 'checking')
  const isSignedOut = $derived(sessionState.screen === 'signedOut')
</script>

{#if isChecking || isSignedOut}
  <main class="gate">
    <section class="gate-panel" aria-busy={isChecking}>
      {#if isChecking}
        <h1 class="gate-title">Little Elsewhere</h1>
        <p class="gate-copy" role="status">Looking for your islands…</p>
      {:else}
        <SignInScreen />
      {/if}
    </section>
  </main>
{:else}
  <IslandPicker />
{/if}
