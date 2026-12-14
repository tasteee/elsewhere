<script lang="ts">
  import '@tasteee/zest/z-button'
  import { playAsGuest, signInWithGoogle, sessionState } from '../state/session.svelte'

  const hasMessage = $derived(sessionState.message !== '')
</script>

<h1 class="gate-title">Little Elsewhere</h1>
<p class="gate-copy">A small island of your own, kept safe in the cloud.</p>

{#if hasMessage}
  <p class="gate-problem" role="alert">{sessionState.message}</p>
{/if}

<div class="gate-actions">
  <z-button kind="solid" size="lg" is-full-width onclick={signInWithGoogle}>
    Continue with Google
  </z-button>
  <z-button kind="ghost" size="lg" is-full-width onclick={playAsGuest}>
    Play as guest
  </z-button>
</div>
<p class="gate-fine">Guests save only to this browser.</p>
