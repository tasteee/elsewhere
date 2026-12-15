<script lang="ts">
  import '@tasteee/zest/z-button'
  import '@tasteee/zest/z-menu'
  import '@tasteee/zest/z-menu-item'
  import '@tasteee/zest/z-menu-label'
  import '@tasteee/zest/z-menu-separator'
  import { sessionState, signOut } from '../../state/session.svelte'
  import Icon from '../Icon.svelte'

  let email = $derived(sessionState.user?.email ?? '')
  let label = $derived(sessionState.user?.name || email || 'Account')

  const handleSelect = (event: Event) => {
    const choice = (event as CustomEvent<{ value: string }>).detail.value
    if (choice === 'sign-out') signOut()
  }
</script>

<z-menu class="account" align="end" onselect={handleSelect}>
  <z-button slot="trigger" kind="outline" aria-label="Account: {label}">
    <span class="island-glyph" slot="start"><Icon name="User" /></span>
    <span class="label">{label}</span>
    <span class="island-glyph chevron" slot="end"><Icon name="Chevron" /></span>
  </z-button>
  <z-menu-label>ACCOUNT</z-menu-label>
  {#if email}
    <z-menu-label>{email}</z-menu-label>
  {/if}
  <z-menu-separator></z-menu-separator>
  <z-menu-item value="sign-out" is-danger>
    <span class="island-glyph"><Icon name="Sign out" /></span> Sign out
  </z-menu-item>
</z-menu>

<style>
  .account {
    min-width: 0;
  }
  .account::part(header) {
    text-align: left;
    text-transform: none;
    letter-spacing: normal;
    overflow-wrap: anywhere;
  }
  z-button {
    min-height: 2.5rem;
  }
  .label {
    display: block;
    max-width: min(14rem, 32vw);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .chevron {
    transform: rotate(90deg);
  }
</style>
