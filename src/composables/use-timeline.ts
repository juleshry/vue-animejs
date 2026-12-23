import { type MaybeRefOrGetter, type ShallowRef } from "vue"
import {
  type AnimationParams,
  type StaggerFunction,
  type Tickable,
  type Timeline,
  type TimelineParams,
  type TimelinePosition,
} from "animejs"
import { type AnimationTargets, resolveTarget } from "../utils/watch/resolve-target.ts"
import { useTimelineInstance } from "../utils/timeline/timeline-instance.ts"
import { type MaybeRefOptions, resolveOptions } from "../utils/options/resolve-options.ts"

/**
 * What `add`, `set` and `remove` return: the live timeline, with its own `add` / `set` / `remove` swapped for the
 * composable's queueing ones. Before mount there's no timeline yet, so only `add` / `set` / `remove` are available.
 */
export type TimelineChain = Timeline & {
  /** Adds an animation to the timeline and returns a chainable object. */
  add: (
    targets: AnimationTargets,
    params: MaybeRefOrGetter<MaybeRefOptions<AnimationParams>>,
    position?: TimelinePosition | StaggerFunction<number | string>
  ) => TimelineChain
  /** Sets a property to a value at a point in the timeline without animating it, then returns a chainable object. */
  set: (
    targets: AnimationTargets,
    params: MaybeRefOrGetter<MaybeRefOptions<AnimationParams>>,
    position?: TimelinePosition | StaggerFunction<number | string>
  ) => TimelineChain
  /** Removes an animation target (or a specific property) from the timeline and returns a chainable object. */
  remove: (targets: AnimationTargets, propertyName?: string) => TimelineChain
}

/**
 * What `sync` accepts, from the installed Anime.js: a tickable or a WAAPI animation and, with Anime.js 5, an array of them
 * or a `{ id, target, muted }` object.
 */
export type TimelineSynced = Tickable | globalThis.Animation | Parameters<Timeline["sync"]>[0]

export interface UseTimelineReturn {
  /** The underlying Anime.js timeline instance. `undefined` until mounted. */
  timeline: Readonly<ShallowRef<Timeline | undefined>>
  /** Adds an animation to the timeline. Accepts a template ref or any valid Anime.js target. Returns a chainable object. */
  add: (
    targets: AnimationTargets,
    params: MaybeRefOrGetter<MaybeRefOptions<AnimationParams>>,
    position?: TimelinePosition | StaggerFunction<number | string>
  ) => TimelineChain
  /** Sets a property to a value at a point in the timeline without animating it. Returns a chainable object. */
  set: (
    targets: AnimationTargets,
    params: MaybeRefOrGetter<MaybeRefOptions<AnimationParams>>,
    position?: TimelinePosition | StaggerFunction<number | string>
  ) => TimelineChain
  /** Removes an animation target (or a specific property) from the timeline. Returns a chainable object. */
  remove: (targets: AnimationTargets, propertyName?: string) => TimelineChain
  /**
   * Synchronises another tickable (animation, timer) into the timeline at the given position. With Anime.js 5, also takes
   * an array of them, a `{ id, target, muted }` object, and a `stagger()` position.
   */
  sync: (synced?: TimelineSynced, position?: Parameters<Timeline["sync"]>[1]) => Timeline | undefined
  /** Adds a named label at a position so it can be referenced by `.add()` or `.seek()`. */
  label: (labelName: string, position?: TimelinePosition) => Timeline | undefined
  /** Inserts a callback function (with Anime.js 5, also a `{ id, callback, muted }` object) at a specific point in the timeline. */
  call: (callback: Parameters<Timeline["call"]>[0], position?: TimelinePosition) => Timeline | undefined
  /** Renders the timeline once without playing it. */
  init: (internalRender?: boolean) => Timeline | undefined
  /** Starts or resumes the timeline. */
  play: () => Timeline | undefined
  /** Reverses playback direction. */
  reverse: () => Timeline | undefined
  /** Pauses the timeline at the current position. */
  pause: () => Timeline | undefined
  /** Restarts the timeline from the beginning. */
  restart: () => Timeline | undefined
  /** Toggles between forward and reverse direction. */
  alternate: () => Timeline | undefined
  /** Resumes from a paused state. */
  resume: () => Timeline | undefined
  /** Jumps immediately to the end of the timeline. Pass `true` to skip the callbacks. */
  complete: (muteCallbacks?: boolean | number) => Timeline | undefined
  /** Resets the timeline to its initial state. Pass `true` for a soft reset that preserves the current cycle. */
  reset: (softReset?: boolean) => Timeline | undefined
  /** Stops the timeline and removes it from the Anime.js engine. */
  cancel: () => Timeline | undefined
  /** Cancels the timeline and restores all animated properties to their original values. Pass `false` to restore them without rendering the timeline at 0 first (Anime.js 5 only). */
  revert: (...args: Parameters<Timeline["revert"]>) => Timeline | undefined
  /** Seeks to a specific time (in ms). */
  seek: (time: number, muteCallbacks?: boolean | number, internalRender?: boolean | number) => Timeline | undefined
  /** Rescales the timeline to a new total duration. */
  stretch: (newDuration: number) => Timeline | undefined
  /** Re-reads the current values of all animated properties from the DOM. */
  refresh: () => Timeline | undefined
}

/**
 * Wraps Anime.js `createTimeline()` into a Vue composable. Reactively re-creates the timeline when options change, and cancels it automatically on unmount.
 *
 * `add`, `set`, `remove`, `call`, `label` and `sync` calls are recorded in order: made before mount, they apply once
 * the timeline exists, and when options change they're all replayed on the new timeline.
 *
 * @param options - Anime.js timeline parameters. Accepts a plain object, a ref / computed / getter, and refs as direct properties. Defaults to `{}`.
 */
export function useTimeline(options: MaybeRefOrGetter<MaybeRefOptions<TimelineParams>> = {}): UseTimelineReturn {
  // Every call that builds the timeline's content, in order, so a re-created timeline gets it all back
  const queue: ((instance: Timeline) => Timeline)[] = []

  const playback = useTimelineInstance(
    options,
    () => queue,
    instance => {
      for (const apply of queue) apply(instance)
    }
  )
  const { timeline } = playback

  /** Records `apply` for replay, and runs it now if the timeline exists. */
  function enqueue(apply: (instance: Timeline) => Timeline): Timeline | undefined {
    queue.push(apply)
    return timeline.value && apply(timeline.value)
  }

  function add(
    targets: AnimationTargets,
    _params: MaybeRefOrGetter<MaybeRefOptions<AnimationParams>>,
    position?: TimelinePosition | StaggerFunction<number | string>
  ) {
    return toChain(enqueue(instance => instance.add(resolveTarget(targets), resolveOptions(_params), position)))
  }

  function set(
    targets: AnimationTargets,
    _params: MaybeRefOrGetter<MaybeRefOptions<AnimationParams>>,
    position?: TimelinePosition | StaggerFunction<number | string>
  ) {
    return toChain(enqueue(instance => instance.set(resolveTarget(targets), resolveOptions(_params), position)))
  }

  function remove(targets: AnimationTargets, propertyName?: string) {
    return toChain(enqueue(instance => instance.remove(resolveTarget(targets), propertyName)))
  }

  /**
   * Overlays the queueing `add` / `set` / `remove` on a timeline instance. A Proxy rather than a spread:
   * Timeline's methods and accessors (`play`, `currentTime`, ...) live on its prototype, which a spread drops.
   */
  function toChain(instance: Timeline | undefined): TimelineChain {
    const overrides = { add, set, remove }
    // Before mount there's no instance yet: only the queueing methods work, as before.
    if (!instance) return overrides as unknown as TimelineChain

    return new Proxy(instance, {
      get(target, key) {
        if (key === "add" || key === "set" || key === "remove") return overrides[key]
        const value: unknown = Reflect.get(target, key, target)
        return typeof value === "function" ? value.bind(target) : value
      },
      set: (target, key, value) => Reflect.set(target, key, value, target),
    }) as TimelineChain
  }

  function sync(synced?: TimelineSynced, position?: Parameters<Timeline["sync"]>[1]) {
    // Anime.js 4 types `sync` as overloads, one per kind of tickable, which don't accept the union
    return enqueue(instance => instance.sync(synced as Tickable, position))
  }

  function label(labelName: string, position?: TimelinePosition) {
    return enqueue(instance => instance.label(labelName, position))
  }

  function call(callback: Parameters<Timeline["call"]>[0], position?: TimelinePosition) {
    return enqueue(instance => instance.call(callback, position))
  }

  return { ...playback, add, set, sync, label, remove, call }
}