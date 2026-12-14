<script lang="ts">
  import { untrack } from 'svelte'
  import { T as Threlte } from '@threlte/core/webgpu'
  import * as T from 'three/webgpu'
  import {
    createGround,
    createWater,
    createPondGeometry,
    createPondMaterial
  } from '../engine/landscape.js'
  import { createGroundMaterial } from '../engine/soil.js'
  import { createMeadow } from '../engine/meadow.js'

  interface Props {
    savedItems: any[]
    groundRef?: T.Mesh
    oceanRef?: T.Mesh
    pondRef?: T.Mesh
    meadowRef?: T.Object3D
  }

  let {
    savedItems,
    groundRef = $bindable(),
    oceanRef = $bindable(),
    pondRef = $bindable(),
    meadowRef = $bindable()
  }: Props = $props()

  const terrain = createGround(untrack(() => savedItems))
  const grassMaterial = createGroundMaterial()
  const waterMaterial = createWater()
  const pondMaterial = createPondMaterial()
  const seaPlane = new T.PlaneGeometry(1800, 1800)
  const pondPlane = createPondGeometry()
  const meadow = createMeadow()
  meadowRef = meadow
</script>

<Threlte.Mesh
  bind:ref={groundRef}
  geometry={terrain}
  material={grassMaterial}
  receiveShadow
  castShadow={false}
/>

<Threlte.Mesh
  bind:ref={oceanRef}
  geometry={seaPlane}
  material={waterMaterial}
  rotation.x={-Math.PI / 2}
  receiveShadow
  castShadow={false}
/>

<Threlte.Mesh
  bind:ref={pondRef}
  geometry={pondPlane}
  material={pondMaterial}
  receiveShadow
  castShadow={false}
/>

<Threlte is={meadow} />
