# AnimeTimeline

## Demo

<AnimeTimelineDemo />

Wraps [`useTimeline`](/composables/use-timeline) into a component: renders a root element and builds an Anime.js timeline from the `AnimeTimelineItem`s inside it, one animation per item, in the order they appear in the document.

## Usage

### Basic sequence

Each `AnimeTimelineItem` renders a root element (`as`, a `div` by default) and animates it with `params`. Items play one after the other, in template order. Put a template ref on `AnimeTimeline` to control playback: it exposes the `useTimeline` playback controls, with `timeline` unwrapped.

```vue
<script setup lang="ts">
import { useTemplateRef } from "vue"
import { AnimeTimeline, AnimeTimelineItem } from "@juleshry/vue-animejs"

const tl = useTemplateRef("tl")
const enter = { opacity: [0, 1], translateY: [20, 0], duration: 500 }
</script>

<template>
  <AnimeTimeline ref="tl" :options="{ autoplay: false }">
    <AnimeTimelineItem as="h2" :params="enter">Title</AnimeTimelineItem>
    <AnimeTimelineItem as="p" :params="enter">Subtitle</AnimeTimelineItem>
    <AnimeTimelineItem as="button" :params="enter">Get started</AnimeTimelineItem>
  </AnimeTimeline>
  <button @click="tl?.play()">Play</button>
  <button @click="tl?.restart()">Restart</button>
</template>
```

### Positions and labels

`position` takes everything `timeline.add()` does: `"<"` / `"<<"` / `"-=200"` / `"+=200"` are relative to the item before it in the template, wherever each one is nested (inside other elements or components). `label` adds a label where the item starts, for later items to start from.

::: warning
A label is a time fixed when the timeline is built, in template order: only items after the labelled one can use it.
:::

```vue
<template>
  <AnimeTimeline>
    <AnimeTimelineItem as="h2" :params="{ opacity: [0, 1] }" label="intro">Title</AnimeTimelineItem>
    <!-- Starts 200 ms before the title ends -->
    <AnimeTimelineItem as="p" :params="{ opacity: [0, 1] }" position="-=200">Subtitle</AnimeTimelineItem>
    <section>
      <!-- 300 ms after the title starts -->
      <AnimeTimelineItem :params="{ scale: [0, 1] }" position="intro+=300">Badge</AnimeTimelineItem>
    </section>
  </AnimeTimeline>
</template>
```

### Staggering several elements

`targets` replaces the root as what the item animates. A selector is matched **inside the item's root**, so an item can stagger its own children with a function `position`. Use the library's [`stagger`](/helpers/stagger): the matched elements can change (a `v-for`), and it recomputes the spread every time the timeline is rebuilt.

::: warning
A selector `targets` only matches inside the item, not in the whole document like `useTimeline().add(".dot", …)`. To animate another element, pass a template ref or a getter.
:::

```vue
<script setup lang="ts">
import { ref } from "vue"
import { AnimeTimeline, AnimeTimelineItem, stagger } from "@juleshry/vue-animejs"

const tags = ref(["vue", "anime.js", "timeline"])
</script>

<template>
  <AnimeTimeline>
    <AnimeTimelineItem as="h2" :params="{ opacity: [0, 1] }" label="intro">Tags</AnimeTimelineItem>
    <AnimeTimelineItem
      as="ul"
      targets="li"
      :params="{ opacity: [0, 1], scale: [0.6, 1] }"
      :position="stagger(80, { start: 'intro+=400' })"
    >
      <li v-for="tag in tags" :key="tag">{{ tag }}</li>
    </AnimeTimelineItem>
  </AnimeTimeline>
</template>
```

::: tip Server-rendered pages
An item with `targets` gets no starting style from the server: the server can't know what a selector or a ref will match, so its targets show their final state until the page hydrates. Give them their starting state in CSS, matching the `from` values of `params`:

```css
ul li {
  opacity: 0;
}
```

Keep explicit `[from, to]` values in `params`: the animation then doesn't depend on the CSS, and only the first paint does. `revert()` puts the targets back to that CSS state.
:::

### Dynamic items

Items can come and go with `v-if` and `v-for`, or move in a keyed `v-for`: the timeline is rebuilt in the new order and **keeps its time and play state**. A paused timeline stays where it was; a playing one keeps playing from the same time. A looping one stays in the same iteration, at the same point in it, and a reversed one keeps playing backwards. A completed timeline plays on into what was added past its old end, so a new item at the end animates in without replaying the others.

::: warning
An item inserted before the current time shifts the ones after it: one that had already played may jump back to mid-animation. Call `restart()` through the template ref to replay from the start instead.
:::

```vue
<script setup lang="ts">
import { ref } from "vue"
import { AnimeTimeline, AnimeTimelineItem } from "@juleshry/vue-animejs"

const messages = ref(["Hello", "How are you?"])
</script>

<template>
  <AnimeTimeline as="ul">
    <AnimeTimelineItem
      v-for="message in messages"
      :key="message"
      as="li"
      :params="{ opacity: [0, 1], translateX: [-20, 0], duration: 300 }"
    >
      {{ message }}
    </AnimeTimelineItem>
  </AnimeTimeline>
  <button @click="messages.push(`Message ${messages.length + 1}`)">Send</button>
</template>
```

### Reactive options

Bind `options` and `params` to reactive values. Inline object literals are fine: the timeline is only rebuilt when their content changes, not on every re-render of the parent.

::: warning
Changing `options` reverts the current timeline and creates a fresh one, with `autoplay` applied again. Changing an item rebuilds it too, but keeps the time.
:::

```vue
<script setup lang="ts">
import { ref } from "vue"
import { AnimeTimeline, AnimeTimelineItem } from "@juleshry/vue-animejs"

const loop = ref(false)
const distance = ref(100)
</script>

<template>
  <AnimeTimeline :options="{ loop }">
    <AnimeTimelineItem :params="{ translateX: distance }">Box</AnimeTimelineItem>
  </AnimeTimeline>
  <label><input v-model="loop" type="checkbox" /> Loop</label>
  <input v-model.number="distance" type="range" min="0" max="300" />
</template>
```

## Type Declarations

::: details Show Type Declarations

```ts
export interface AnimeTimelineProps {
  /**
   * The root element, inside which the `AnimeTimelineItem`s are: a tag name, or a component that renders a single root
   * element with the default slot directly inside it. Defaults to `"div"`.
   */
  as?: string | Component
  /** Anime.js timeline parameters. An inline object literal only re-creates the timeline when its content changes. */
  options?: TimelineParams
}

/**
 * What a template ref on `AnimeTimeline` exposes: the `useTimeline` playback controls, with `timeline` unwrapped like
 * any exposed ref. The content comes from the `AnimeTimelineItem`s, so `add`, `set`, `remove`, `label`, `call` and
 * `sync` aren't exposed.
 */
export type AnimeTimelineExposed = ShallowUnwrapRef<
  Omit<UseTimelineReturn, "add" | "set" | "remove" | "label" | "call" | "sync">
>

declare const component: DefineSetupFnComponent<
  AnimeTimelineProps,
  {},
  SlotsType<{
    default?: () => VNode[]
  }>,
  AnimeTimelineProps & {},
  PublicProps
>

/**
 * Wraps `useTimeline` into a component: renders a root element and builds an Anime.js timeline from the
 * `AnimeTimelineItem`s inside it, one animation per item, in the order they appear in the document.
 *
 * When an item is added, removed, moved or changed, the timeline is rebuilt and keeps its time and play state (a
 * completed timeline plays what was added past its end). The `useTimeline` playback controls (`play`, `pause`,
 * `restart`, `seek`, ..., `timeline`) are exposed on the component instance, to be called through a template ref.
 * `timeline` is unwrapped like any exposed ref.
 */
export declare const AnimeTimeline: {
  new (...args: ConstructorParameters<typeof component>): InstanceType<typeof component> & AnimeTimelineExposed
} & typeof component

export interface AnimeTimelineItemProps {
  /**
   * The root element, animated unless `targets` is set: a tag name, or a component that renders a single root element
   * with the default slot directly inside it. Defaults to `"div"`.
   */
  as?: string | Component
  /** Anime.js animation parameters, e.g. `{ opacity: [0, 1], translateY: [20, 0] }`. An inline object literal only rebuilds the timeline when its content changes. */
  params?: AnimationParams
  /**
   * Where the animation starts, as in `timeline.add()`: relative to the previous item (`"<"`, `"<<"`, `"-=200"`,
   * `"+=200"`), a time in ms, a label (`"intro+=100"`), or a function per target such as `stagger(80)`. Defaults to the
   * end of the timeline so far.
   */
  position?: TimelinePosition | StaggerFunction<number | string>
  /** Adds a label where the item starts, for later items' `position` (or `seek`). Ignored with a staggered position. */
  label?: string
  /**
   * What to animate instead of the root: a selector, matched inside the root (e.g. `".dot"`, with a staggered
   * `position`), or any target `useTimeline().add()` accepts (a ref, a getter, an element).
   */
  targets?: AnimationTargets
}

/**
 * One animation of the closest `AnimeTimeline`: renders a root element and animates it (or its `targets`) with
 * `params`, at `position`. Items are added to the timeline in the order they appear in the document, so `"<"` or
 * `"-=200"` refer to the item before it in the template, wherever each one is nested.
 *
 * Exposes nothing: its animation is re-created whenever the timeline is rebuilt. Control playback through the
 * `AnimeTimeline`.
 */
export declare const AnimeTimelineItem: DefineSetupFnComponent<
  AnimeTimelineItemProps,
  {},
  SlotsType<{
    default?: () => VNode[]
  }>,
  AnimeTimelineItemProps & {},
  PublicProps
>
```

See [`useTimeline`](/composables/use-timeline#type-declarations) for `UseTimelineReturn`.

:::

## Reactivity & Lifecycle Behavior

- The timeline is created once the component has **mounted**, after every item inside it, so nothing runs during SSR. Each item's root renders its `params`' starting values on the server (`[from, to]` and `{ from }` values only, as with [`v-animate`](/directives/v-animate)), and once the timeline is built every item holds its starting values until its turn, so nothing flashes its final state. An item with `targets` renders nothing extra on the server: give its targets a CSS starting state (see [Staggering several elements](#staggering-several-elements)).
- Items are ordered by **where their root elements are in the document**, not by when they mounted: a `v-if` item in the middle, a reordered keyed `v-for`, and items inside other components all land where the template puts them.
- The timeline is **rebuilt** when an item is added, removed or moved, when an item's `params`, `position`, `label` or `targets` change content, or when what a selector `targets` matches changes. It keeps its time and play state; a completed timeline plays on into what was added past its end. Restoring the time fires no callback (`onBegin`, `onComplete`, `onPause`, … aren't replayed), except `onUpdate`, once, since `duration` and `progress` may have changed.
- If `options` changes content, the current timeline is **reverted** and a fresh one is created (`autoplay` applies again).
- An item whose targets aren't there yet (an empty template ref, a selector that matches nothing) is left out until they are.
- On **unmount**, the timeline is cancelled automatically.
- All other attributes (`class`, `style`, listeners) fall through to each root element.

::: warning
`AnimeTimelineItem` only works inside an `AnimeTimeline`: on its own, it renders its root, animates nothing and warns.
:::

::: tip
To build a timeline in code (from template refs, with `set`, `call` or `sync`), use [`useTimeline`](/composables/use-timeline) directly.
:::

## Source

[`Github`](https://github.com/juleshry/vue-animejs/blob/main/src/components/anime-timeline.ts) · [`anime-timeline-item.ts`](https://github.com/juleshry/vue-animejs/blob/main/src/components/anime-timeline-item.ts)
