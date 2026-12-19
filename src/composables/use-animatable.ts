import {
  type Animatable,
  type AnimatableParams,
  type AnimatableProperty,
  type AnimatablePropertyParamsOptions,
  createAnimatable,
} from "animejs"
import { markRaw, type MaybeRefOrGetter, shallowReadonly, type ShallowRef, shallowRef } from "vue"
import { tryOnUnmounted } from "@vueuse/core"
import { type AnimationTargets } from "../utils/watch/resolve-target.ts"
import { watchTarget } from "../utils/watch/watch-target.ts"
import { type MaybeRefOptions } from "../utils/options/resolve-options.ts"

/** The keys of `T` that represent animatable properties, excluding Anime.js's reserved config keys (`ease`, `duration`, `unit`, `modifier`, `composition`). */
export type AnimatablePropertyKeys<T extends AnimatableParams> = Exclude<keyof T, keyof AnimatablePropertyParamsOptions>

/** An `AnimatableObject` narrowed to only the property setters/getters implied by `T`. */
export type TypedAnimatableObject<T extends AnimatableParams> = Animatable & {
  [K in AnimatablePropertyKeys<T>]: AnimatableProperty
}

export interface UseAnimatableReturn<T extends AnimatableParams = AnimatableParams> {
  /** The underlying Anime.js animatable instance. `undefined` until the target is available. */
  animatable: Readonly<ShallowRef<TypedAnimatableObject<T> | undefined>>
  /** Cancels the animatable and restores all animated properties to their original values. */
  revert: () => TypedAnimatableObject<T> | undefined
}

/**
 * Wraps Anime.js `createAnimatable()` into a Vue composable. Reactively re-creates the animatable when the target or options change, and reverts it automatically on unmount.
 *
 * @param targets - The element(s) to make animatable. Accepts a template ref, a CSS selector, a DOM element, or a ref or getter returning any of these.
 * @param options - Anime.js animatable parameters. Accepts a plain object, a ref / computed / getter, and refs as direct properties. Defaults to `{}`.
 */
export function useAnimatable<T extends AnimatableParams = AnimatableParams>(
  targets: AnimationTargets,
  options: MaybeRefOrGetter<MaybeRefOptions<T>> = {} as MaybeRefOptions<T>
): UseAnimatableReturn<T> {
  const animatable = shallowRef<TypedAnimatableObject<T>>()

  const { stop } = watchTarget(targets, options, (el, opt) => {
    revert()

    if (!el) {
      console.warn("Targets element is null or undefined")
      animatable.value = undefined
      return
    }

    animatable.value = markRaw(createAnimatable(el, opt) as unknown as TypedAnimatableObject<T>)
  })

  tryOnUnmounted(() => {
    stop()
    revert()
  })

  function revert() {
    return animatable.value?.revert()
  }

  return { animatable: shallowReadonly(animatable), revert }
}