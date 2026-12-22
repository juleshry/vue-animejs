# useLayout

## Demo

<UseLayoutDemo />

Wraps Anime.js [`createLayout()`](https://animejs.com/documentation/layout) into a Vue composable. Reactively re-creates the layout observer when the root element or params change, and reverts it automatically on unmount.

## Usage

### Animating a layout change

Change your reactive state inside `update()`: it records the current positions, runs the callback, waits for Vue to patch the DOM, then animates from the old positions to the new ones.

```vue
<script setup lang="ts">
import { ref, useTemplateRef } from "vue"
import { useLayout } from "@juleshry/vue-animejs"

const container = useTemplateRef("container")
const items = ref([1, 2, 3, 4])

const { update } = useLayout(container)

function shuffle() {
  update(() => {
    items.value = [...items.value].sort(() => Math.random() - 0.5)
  }, { duration: 600, ease: "outExpo" })
}
</script>

<template>
  <div ref="container" class="grid">
    <div v-for="item in items" :key="item">{{ item }}</div>
  </div>
  <button @click="shuffle">Shuffle</button>
</template>
```

`update()` returns a promise that resolves with the timeline once the animation has **finished**, or with `undefined` if it was interrupted.

### Changing the DOM directly

The callback receives the `AutoLayout` instance, and can also move elements itself.

```vue
<script setup lang="ts">
import { useTemplateRef } from "vue"
import { useLayout } from "@juleshry/vue-animejs"

const container = useTemplateRef("container")
const { update } = useLayout(container)

function moveFirst() {
  update(instance => {
    const el = instance.root as HTMLElement
    el.appendChild(el.firstElementChild!)
  }, { duration: 500, ease: "outExpo" })
}
</script>

<template>
  <div ref="container">
    <div>A</div>
    <div>B</div>
    <div>C</div>
  </div>
  <button @click="moveFirst">Move first to end</button>
</template>
```

### Manual control

Use `record()` and `animate()` when the two have to be apart, e.g. when the change isn't made in a callback of yours. Between them, wait for Vue to patch the DOM with `nextTick()`.

```vue
<script setup lang="ts">
import { nextTick, ref, useTemplateRef } from "vue"
import { useLayout } from "@juleshry/vue-animejs"

const container = useTemplateRef("container")
const expanded = ref(false)

const { record, animate } = useLayout(container)

async function toggle() {
  record()
  expanded.value = !expanded.value
  await nextTick()
  animate({ duration: 400, ease: "outExpo" })
}
</script>

<template>
  <div ref="container" :class="{ expanded }">
    <div>A</div>
    <div>B</div>
  </div>
  <button @click="toggle">Toggle</button>
</template>
```

### Reactive params

Put a `ref` straight into the params object to change layout options reactively. The whole params object can also be a `ref`, a `computed` or a getter.

::: warning
Changing `params` destroys and re-creates the `AutoLayout` instance.
:::

```vue
<script setup lang="ts">
import { ref, useTemplateRef } from "vue"
import { useLayout } from "@juleshry/vue-animejs"

const container = useTemplateRef("container")
const duration = ref(400)

const { update } = useLayout(container, { ease: "outExpo", duration })
</script>
```

## Type Declarations

::: details Show Type Declarations

```ts
export interface UseLayoutReturn {
  /** The underlying Anime.js `AutoLayout` instance. `undefined` until the root element is available. */
  layout: Readonly<ShallowRef<AutoLayout | undefined>>
  /** Snapshots the current positions of all tracked children so the next layout change can be animated. */
  record: () => void
  /** Animates all children from their recorded positions to their new positions. */
  animate: (params?: LayoutAnimationParams) => Timeline | undefined
  /**
   * Records, runs the callback (which may change Vue reactive state, and may be async), waits for Vue to patch the DOM,
   * then animates the transition. Resolves with the timeline once the animation has finished, or with `undefined` if it
   * was interrupted (by another `update()`, `record()`, `revert()`, a re-created layout or the unmount) or if there is no
   * layout yet, in which case the callback isn't called.
   */
  update: (callback: (layout: AutoLayout) => unknown, params?: LayoutAnimationParams) => Promise<Timeline | undefined>
  /** Cancels the layout watcher and restores all elements to their original state. */
  revert: () => void
}

/**
 * Wraps Anime.js `createLayout()` into a Vue composable. Reactively re-creates the layout observer when the root element or params change, and reverts it automatically on unmount.
 *
 * @param root - The container element whose children will be tracked. Accepts a template ref, a CSS selector, or a ref or getter returning either.
 * @param params - Anime.js auto-layout parameters. Accepts a plain object, a ref / computed / getter, and refs as direct properties.
 */
export declare function useLayout(
  root: MaybeRefOrGetter<DOMTargetSelector | null | undefined> | MaybeComputedElementRef,
  params?: MaybeRefOrGetter<MaybeRefOptions<AutoLayoutParams>>
): UseLayoutReturn
```

:::

## Reactivity Behavior

- The layout is created once the component has **mounted**, whatever form `root` takes (template ref, selector, element), so a selector can point into the component's own template, and server-rendered HTML is never touched before hydration.
- A template ref that is still empty at mount (e.g. behind a `v-if`) creates the layout as soon as it resolves.
- If either `root` or `params` changes, the current layout is **reverted** and a new one is created. For `params`, that means a new object in a ref / computed / getter, a ref inside it changing, or a property of a reactive object mutated in place.
- On component **unmount**, the layout watcher is stopped and the layout is reverted automatically.
- `update()` awaits its callback, then Vue's DOM patch (`nextTick`), before measuring the new positions. With an async callback, a change made before an `await` shows up right away, without animating: fetch first, then change the state.
- Overlapping `update()` calls: every callback runs, but only the latest call animates. The others resolve with `undefined`, as does an `update()` whose animation is interrupted by a new one.
- `update()` also resolves with `undefined`, without animating, when there is no layout yet (its callback isn't called), or when the layout is reverted, re-created or unmounted before the animation has finished.

::: warning
`layout` is a readonly shallow ref. Do not mutate the Anime.js instance directly — use the returned methods instead.
:::

## Source

[`Github`](https://github.com/juleshry/vue-animejs/blob/main/src/composables/use-layout.ts)
