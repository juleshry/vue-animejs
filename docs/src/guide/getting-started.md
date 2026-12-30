# Getting Started

## Overview

**vue-animejs** wraps [Anime.js](https://animejs.com/) (4.5 and 5) into Vue 3 composables, directives and components. Everything integrates with Vue's reactivity system and cleans up automatically when the component unmounts.

## Installation

npm and bun install peer dependencies automatically. pnpm and yarn require you to add them explicitly:

::: code-group

```sh [npm]
npm install @juleshry/vue-animejs
```

```sh [pnpm]
pnpm add @juleshry/vue-animejs animejs @vueuse/core
```

```sh [yarn]
yarn add @juleshry/vue-animejs animejs @vueuse/core
```

```sh [bun]
bun add @juleshry/vue-animejs
```

:::

::: tip pnpm auto-install
You can avoid listing peer dependencies manually by adding `auto-install-peers=true` to your `.npmrc`.
:::

::: tip Nuxt
Using Nuxt? See the [Nuxt guide](/guide/nuxt) to auto-import the composables and register the directives globally.
:::

## Requirements

| Dependency     | Version  |
| -------------- | -------- |
| Vue            | `>= 3.5` |
| Anime.js       | `4.5+` or `5.x` |
| @vueuse/core   | `>= 14`  |

### Anime.js 4 or 5

The API of vue-animejs is the same with both, and its types follow the version you have installed. What an animation does can differ, though. Upgrading from Anime.js 4.5 to 5, look out for these:

- **Timelines:** a child applies its `from` values as soon as it's added, not when the timeline reaches it, and takes a property over from earlier children after its `delay` instead of at its position. [`AnimeTimeline`](/components/anime-timeline) already showed every item's starting values, so only the second part applies to it.
- **Replaced animations:** `play()`, `restart()` or `seek()` on an animation another one has replaced takes its properties back and cancels the newer one, without its `onComplete`.
- **Transforms:** `x`, `rotate` and the other individual transforms win over `transform` in the same animation, and `transform` comes last in the element's `style` attribute.
- **`stagger()` ranges:** `start` is added to the first value, so `stagger([200, 800], { start: 100 })` goes from 300 to 900 instead of 100 to 700.
- **Scroll `sync`:** a number smooths less near `1` and more near `0`.
- **Booleans** (5.1): they stay booleans on objects and DOM properties, and flip halfway through the tween.
- **Times:** `currentTime` is in whole milliseconds, and `duration` is read-only (use `stretch()`).

These need Anime.js 5: `revert(false)`, the `muted` option, and the array and object forms of the timeline's `sync()` and `call()`.

::: warning
With Anime.js 5, `revert` from `useAnimate`, `useTimer` and `useTimeline` takes a boolean, so write `@click="revert()"` in templates: type checking rejects `@click="revert"`, which passes the event. With both versions, the same goes for `complete` and `reset`.
:::

The [Anime.js 5.0](https://github.com/juliangarnier/anime/releases/tag/v5.0.0) and [5.1](https://github.com/juliangarnier/anime/releases/tag/v5.1.0) release notes have the full list.

## Your first animation

Animate a DOM element by passing a template ref and animation options to `useAnimate`.

```vue
<script setup lang="ts">
import { useTemplateRef } from "vue"
import { useAnimate } from "@juleshry/vue-animejs"

const box = useTemplateRef("box")

const { play, pause, restart } = useAnimate(box, {
  translateX: 200,
  duration: 800,
  ease: "inOutQuad",
  autoplay: false,
})
</script>

<template>
  <div ref="box" class="box" />

  <button @click="play">Play</button>
  <button @click="pause">Pause</button>
  <button @click="restart">Restart</button>
</template>
```

## Your first directive

For animations that don't need script-side control, a directive achieves the same result directly on the element — no `<script setup>` logic, no cleanup to write:

```vue
<script setup lang="ts">
import { vAnimate } from "@juleshry/vue-animejs"
</script>

<template>
  <div v-animate="{ translateX: 200, duration: 800, ease: 'inOutQuad' }" class="box" />
</template>
```

::: tip
See the [Directives](/directives/v-animate) section for the full list — `v-draggable`, `v-waapi`, `v-svg-drawable`, and `v-text-split` cover the same use cases as their composable counterparts.
:::

## Your first component

Some animations need an element of their own, like a container whose children move to their new place when the list changes. A component renders that element for you:

```vue
<script setup lang="ts">
import { ref, useTemplateRef } from "vue"
import { AnimeLayout } from "@juleshry/vue-animejs"

const list = useTemplateRef("list")
const items = ref(["a", "b", "c"])

function reverse() {
  list.value?.update(() => {
    items.value = [...items.value].reverse()
  })
}
</script>

<template>
  <AnimeLayout ref="list" as="ul" :options="{ duration: 500 }">
    <li v-for="item in items" :key="item">{{ item }}</li>
  </AnimeLayout>
  <button @click="reverse">Reverse</button>
</template>
```

::: tip
See [AnimeLayout](/components/anime-layout) for the details, and [Components](/guide/guidelines#components) in the guidelines for when to pick a component over a composable or a directive.
:::
