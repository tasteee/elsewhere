<!-- Stand-in scenery for an island with no captured preview. -->
<div class="art" aria-hidden="true">
  <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMax slice">
    <circle class="moon" cx="244" cy="52" r="11" />
    <path class="far" d="M0 138c34-2 46-20 72-20s40 20 76 20H0Z" />
    <path class="land" d="M62 148c22-4 34-34 62-38 18-3 24 12 42 8 16-4 22-18 38-12 22 8 32 38 62 42Z" />
    <path class="water" d="M0 148h320v52H0Z" />
    <path class="ripple" d="M92 160h72M188 168h48M58 176h40M148 184h58" />
  </svg>
</div>

<style>
  .art {
    width: 100%;
    height: 100%;
    background: linear-gradient(var(--surface-default), var(--surface-strong) 74%);
  }
  svg {
    display: block;
    width: 100%;
    height: 100%;
  }
  .moon {
    fill: var(--text-tertiary);
    opacity: 0.55;
  }
  .far {
    fill: var(--surface-subtle);
  }
  .land,
  .water {
    fill: var(--surface-page);
  }
  .ripple {
    fill: none;
    stroke: var(--border-strong);
    stroke-width: 1;
    stroke-linecap: round;
  }
</style>
