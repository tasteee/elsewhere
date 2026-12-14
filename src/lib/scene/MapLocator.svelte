<script lang="ts">
  import { T as Threlte } from '@threlte/core/webgpu'
  import * as T from 'three/webgpu'

  interface Props {
    haloRef?: T.Mesh
    dotRef?: T.Mesh
  }

  let { haloRef = $bindable(), dotRef = $bindable() }: Props = $props()

  const haloMaterial = new T.MeshBasicMaterial({
    color: '#fff9e8',
    depthTest: false,
    depthWrite: false,
    fog: false,
    toneMapped: false,
    transparent: true
  })

  const dotMaterial = new T.MeshBasicMaterial({
    color: '#c4442d',
    depthTest: false,
    depthWrite: false,
    fog: false,
    toneMapped: false,
    transparent: true
  })

  const haloGeometry = new T.CircleGeometry(1, 24)
  const dotGeometry = new T.CircleGeometry(0.63, 24)
</script>

<Threlte.Mesh
  bind:ref={haloRef}
  geometry={haloGeometry}
  material={haloMaterial}
  renderOrder={10}
  visible={false}
/>

<Threlte.Mesh
  bind:ref={dotRef}
  geometry={dotGeometry}
  material={dotMaterial}
  renderOrder={11}
  visible={false}
/>
