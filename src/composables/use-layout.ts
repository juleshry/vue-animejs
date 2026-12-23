import { type MaybeComputedElementRef, tryOnUnmounted } from "@vueuse/core"
import { type AnimationTargets } from "../utils/watch/resolve-target.ts"
import { watchTarget } from "../utils/watch/watch-target.ts"
import {
  type AutoLayout,
  type AutoLayoutParams,
  createLayout,
  type DOMTargetSelector,
  type LayoutAnimationParams,
  type Timeline,
} from "animejs"
import { markRaw, type MaybeRefOrGetter, nextTick, shallowReadonly, type ShallowRef, shallowRef } from "vue"
import { type MaybeRefOptions } from "../utils/options/resolve-options.ts"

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
export function useLayout(
  root: MaybeRefOrGetter<DOMTargetSelector | null | undefined> | MaybeComputedElementRef,
  params: MaybeRefOrGetter<MaybeRefOptions<AutoLayoutParams>> = {}
): UseLayoutReturn {
  const layout = shallowRef<AutoLayout | undefined>()
  // Identifies the update() allowed to animate: a newer one, or any revert, makes the pending one stale
  let current_update = 0
  // Settles the promise of the update() being animated: Anime.js never resolves a cancelled timeline
  let interrupt: (() => void) | undefined
  // True until the end of the tick an update() recorded in
  let is_recorded = false

  const { stop } = watchTarget(root as AnimationTargets, params, (el, opt) => {
    revert()

    if (!el) {
      console.warn("Target element is null or undefined")
      layout.value = undefined
      return
    }

    layout.value = markRaw(createLayout(el as DOMTargetSelector, opt))
  })

  tryOnUnmounted(() => {
    revert()
    stop()
  })

  function record() {
    interrupt?.()
    layout.value?.record()
  }

  function animate(params?: LayoutAnimationParams) {
    return layout.value?.animate(params)
  }

  // Annotated: the inferred type loses the timeline's `then` with Anime.js 5
  async function update(
    callback: (layout: AutoLayout) => unknown,
    params?: LayoutAnimationParams
  ): Promise<Timeline | undefined> {
    const instance = layout.value
    if (!instance) return undefined

    const id = ++current_update
    // Recording twice in a tick would replace the mid-animation positions with the resting ones, as record() cancels the animation
    if (!is_recorded) {
      record()
      is_recorded = true
      void nextTick(() => (is_recorded = false))
    }
    await callback(instance)
    await nextTick()

    // Animating a second time without a new record() would measure the styles the first animation just wrote
    if (id !== current_update) return undefined
    const timeline = instance.animate(params)
    return new Promise<Timeline | undefined>(resolve => {
      interrupt = () => resolve(undefined)
      void timeline.then(() => resolve(timeline))
    })
  }

  function revert() {
    current_update++
    is_recorded = false
    interrupt?.()
    layout.value?.revert()
  }

  return { layout: shallowReadonly(layout), record, animate, update, revert }
}