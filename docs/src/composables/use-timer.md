# useTimer

## Demo

<UseTimerDemo />

Wraps Anime.js [`createTimer()`](https://animejs.com/documentation/timer) into a Vue composable. The timer is created reactively — it re-creates whenever the options change — and is cancelled automatically on unmount.

## Usage

### Basic timer

```vue
<script setup lang="ts">
import { ref } from "vue"
import { useTimer } from "@juleshry/vue-animejs"

const elapsed = ref(0)

const { play, pause, restart } = useTimer({
  duration: 2000,
  autoplay: false,
  onUpdate: (timer) => {
    elapsed.value = Math.round(timer.currentTime)
  },
})
</script>

<template>
  <p>{{ elapsed }} ms</p>
  <button @click="play">Play</button>
  <button @click="pause">Pause</button>
  <button @click="restart">Restart</button>
</template>
```

### Reactive options

Put a `ref` straight into the options object. The whole options object can also be a `ref`, a `computed` or a getter.

::: warning
Changing options cancels the current timer and recreates it with the new parameters.
:::

```vue
<script setup lang="ts">
import { ref } from "vue"
import { useTimer } from "@juleshry/vue-animejs"

const duration = ref(2000)
const count = ref(0)

const { play } = useTimer({
  duration,
  loop: true,
  onComplete: () => {
    count.value++
  },
})
</script>

<template>
  <p>Loops completed: {{ count }}</p>
  <label>
    Duration
    <input v-model.number="duration" type="range" min="500" max="5000" step="500" />
    {{ duration }} ms
  </label>
  <button @click="play">Play</button>
</template>
```

## Type Declarations

For all available options, see the [Anime.js timer documentation](https://animejs.com/documentation/timer).

::: details Show Type Declarations

```ts
export interface UseTimerReturn {
  /** The underlying Anime.js timer instance. `undefined` until mounted. */
  timer: Readonly<ShallowRef<Timer | undefined>>
  /** Starts or resumes the timer. */
  play: () => Timer | undefined
  /** Reverses the timer's playback direction. */
  reverse: () => Timer | undefined
  /** Pauses the timer at the current position. */
  pause: () => Timer | undefined
  /** Restarts the timer from the beginning. */
  restart: () => Timer | undefined
  /** Toggles between forward and reverse direction. */
  alternate: () => Timer | undefined
  /** Resumes from a paused state. */
  resume: () => Timer | undefined
  /** Jumps immediately to the end of the timer duration. Pass `true` to skip the callbacks. */
  complete: (muteCallbacks?: boolean | number) => Timer | undefined
  /** Resets the timer to its initial state. Pass `true` for a soft reset that preserves the current cycle. */
  reset: (softReset?: boolean) => Timer | undefined
  /** Stops the timer and removes it from the Anime.js engine. */
  cancel: () => Timer | undefined
  /** Cancels the timer and restores any associated state to its original values. Pass `false` to leave the clock where it is instead of seeking to 0 (Anime.js 5 only). */
  revert: (...args: Parameters<Timer["revert"]>) => Timer | undefined
  /** Seeks to a specific time (in ms). */
  seek: (time: number, muteCallbacks?: boolean | number, internalRender?: boolean | number) => Timer | undefined
  /** Rescales the timer to a new total duration. */
  stretch: (newDuration: number) => Timer | undefined
}

/**
 * Wraps Anime.js `createTimer()` into a Vue composable. Reactively re-creates the timer when options change, and cancels it automatically on unmount.
 *
 * @param options - Anime.js timer parameters. Accepts a plain object, a ref / computed / getter, and refs as direct properties. Defaults to `{}`.
 */
export declare function useTimer(options?: MaybeRefOrGetter<MaybeRefOptions<TimerParams>>): UseTimerReturn
```

:::

## Reactivity Behavior

- The timer is created **on mount**, not at `setup()` time — `timer` is `undefined` until then (this keeps `useTimer` safe to call during SSR, where `onMounted` never runs). Control methods are no-ops and return `undefined` while `timer` is unset.
- If `options` changes, the current timer is **cancelled** and a new one is created with the new parameters. That means a new object in a ref / computed / getter, a ref inside it changing, or a property of a reactive object mutated in place (`options.value.duration = 1000`).
- With Anime.js 5, `revert(false)` cancels the timer and restores the original values without rendering it at 0 first. With 4.x, `revert` takes no argument.
- On component **unmount**, the watcher and timer are cleaned up automatically.

::: tip
Use `onUpdate` inside the options object to pull values out of the timer (e.g. `timer.currentTime`, `timer.progress`) into reactive refs that your template can display.
:::

::: warning
`timer` is a readonly shallow ref. Do not mutate the Anime.js instance directly — use the returned control methods instead.
:::

## Source

[`Github`](https://github.com/juleshry/vue-animejs/blob/main/src/composables/use-timer.ts)