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
import { markRaw, type MaybeRefOrGetter, shallowReadonly, type ShallowRef, shallowRef } from "vue"
import { type MaybeRefOptions } from "../utils/options/resolve-options.ts"

export interface UseLayoutReturn {
  /** The underlying Anime.js `AutoLayout` instance. `undefined` until the root element is available. */
  layout: Readonly<ShallowRef<AutoLayout | undefined>>
  /** Snapshots the current positions of all tracked children so the next layout change can be animated. */
  record: () => void
  /** Animates all children from their recorded positions to their new positions. */
  animate: (params?: LayoutAnimationParams) => Timeline | undefined
  /** Records, applies the callback (which triggers a layout change), then animates the transition. */
  update: (callback: (layout: AutoLayout) => void, params?: LayoutAnimationParams) => void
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
    return layout.value?.record()
  }

  function animate(params?: LayoutAnimationParams) {
    return layout.value?.animate(params)
  }

  function update(callback: (layout: AutoLayout) => void, params?: LayoutAnimationParams) {
    return layout.value?.update(callback, params)
  }

  function revert() {
    return layout.value?.revert()
  }

  return { layout: shallowReadonly(layout), record, animate, update, revert }
}