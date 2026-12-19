import { animate, type AnimationParams, type JSAnimation } from "animejs"
import { type MaybeRefOrGetter } from "vue"
import { type AnimationTargets, resolveTarget } from "../utils/watch/resolve-target.ts"
import { type MaybeRefOptions, resolveOptions } from "../utils/options/resolve-options.ts"

/** The Anime.js `JSAnimation` instance returned by `useRawAnimate`. */
export type UseRawAnimateReturn = JSAnimation

/**
 * Thin wrapper around Anime.js `animate()`. Resolves the target (unwrapping refs and Vue component
 * refs via `.$el`) and immediately starts the animation.
 *
 * SSR-safety is the caller's responsibility: invoke this from inside your own `onMounted` (it runs
 * unconditionally and immediately, with no client-only guard), never at `setup()` top level.
 *
 * @param _target - The element(s) to animate. Accepts a template ref, a Vue component ref, a CSS selector, a DOM element, or a ref or getter returning any of these (read once).
 * @param _options - Anime.js animation parameters. Accepts a plain object, a ref / computed / getter, and refs as direct properties. Defaults to `{}`.
 */
export function useRawAnimate(
  _target: AnimationTargets,
  _options: MaybeRefOrGetter<MaybeRefOptions<AnimationParams>> = {}
): UseRawAnimateReturn {
  const target = resolveTarget(_target)

  if (!target) {
    console.warn("Target is undefined")
  }

  return animate(target, resolveOptions(_options))
}