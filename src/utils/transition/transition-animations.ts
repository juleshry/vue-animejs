import {
  type AnimationParams,
  cleanInlineStyles,
  type FunctionValue,
  type JSAnimation,
  type TweenParamValue,
} from "animejs"
import {
  cloneVNode,
  Comment,
  type DirectiveArguments,
  Fragment,
  isVNode,
  onUnmounted,
  Text,
  type VNode,
  withDirectives,
} from "vue"
import { useRawAnimate } from "../../composables/use-raw-animate.ts"

/** The Anime.js animations a transition component plays on its children. */
export interface TransitionAnimations {
  /**
   * Plays `params` on `el`, cancelling whatever was running there, then calls `done` and puts back the inline styles
   * `el` had before. Without `params`, calls `done` right away. `delayOffset` (ms) is added to `params.delay`, for
   * staggering.
   */
  play: (el: Element, params: AnimationParams | undefined, done?: () => void, delayOffset?: number) => void
  /** Stops the animation running on `el`, where it is, leaving its current values on `el` for the next one to start from. */
  cancel: (el: Element) => void
}

/**
 * The animations of a transition component, one per element at a time, all cancelled when the component unmounts.
 * Call it in the component's `setup()`.
 */
export function useTransitionAnimations(): TransitionAnimations {
  const running = new Map<Element, JSAnimation>()
  // The element's own inline values, from the first animation of a chain of interrupted ones. Kept across cancel(),
  // which the component calls before playing the next one, and forgotten once an animation completes
  const originals = new Map<Element, InlineValues>()

  function play(el: Element, params: AnimationParams | undefined, done?: () => void, delayOffset = 0) {
    cancel(el)
    if (!params) return done?.()

    const options: AnimationParams = {
      ...params,
      onComplete: self => {
        running.delete(el)
        originals.delete(el)
        params.onComplete?.call(self, self)
        done?.()
        // Last, so a leaving element is already gone: left on the element, the end values would override its classes
        cleanInlineStyles(self)
      },
    }
    if (delayOffset) options.delay = offsetDelay(params.delay, delayOffset)
    const animation = useRawAnimate(el, options)
    let chain = originals.get(el)
    if (!chain) originals.set(el, (chain = new Map()))
    keepChainOriginals(animation, chain)
    running.set(el, animation)
  }

  function cancel(el: Element) {
    running.get(el)?.cancel()
    running.delete(el)
  }

  onUnmounted(() => {
    for (const el of [...running.keys()]) cancel(el)
    originals.clear()
  })

  return { play, cancel }
}

/**
 * Applies `directives` to every element or component in `children`, e.g. `vAppearState` so an `appear` also plays
 * after hydration. Fragments (a `v-for`) are flattened, and their children keyed from the fragment's key, as
 * `<TransitionGroup>` does anyway; comments and text are left alone, since they can't carry a directive. Each child is
 * copied first: the slot can hand back the same cached vnode on every render, and `withDirectives` adds to its `dirs`.
 *
 * @param children - The default slot's vnodes.
 * @param directives - The directives to apply, as `withDirectives` takes them.
 * @param parentKey - The key of the fragment `children` come from, if any.
 */
export function withChildDirectives(
  children: VNode[] | undefined,
  directives: DirectiveArguments,
  parentKey?: PropertyKey | null
): VNode[] | undefined {
  if (!directives.length) return children
  return children?.flatMap((child, i) => {
    if (!isVNode(child) || child.type === Comment || child.type === Text) return [child]
    // `<template v-for :key>` puts the key on the fragment: compose it like getTransitionRawChildren does
    const key = parentKey == null ? child.key : String(parentKey) + String(child.key ?? i)
    if (child.type === Fragment) return withChildDirectives(child.children as VNode[], directives, key) ?? []
    const copy = key === child.key ? cloneVNode(child) : cloneVNode(child, { key: key ?? undefined })
    // cloneVNode shares the `dirs` array
    copy.dirs = copy.dirs && [...copy.dirs]
    return [withDirectives(copy, directives)]
  })
}

/**
 * The parts of an Anime.js tween that `cleanInlineStyles` reads to put an element's inline style back (Anime.js
 * internals, checked against 4.5.0 and 5.1.0): the animation's tweens are a list from `_head` through `_next`.
 */
interface Tween {
  property: string
  _tweenType: number
  /** Anime.js 5 also uses a symbol, for a property with no inline value: only ever handed back to it. */
  _inlineValue: unknown
  _next: Tween | null
}

// Per property (and tween type, a transform and a style can share a name): the inline value before the chain began
type InlineValues = Map<string, unknown>

// Anime.js records the element's inline value as each tween's original when it creates the animation, and
// cleanInlineStyles() writes it back on completion. After an interrupted animation, that inline value is the
// interrupted one's mid-way value: give the new tweens the chain's first originals instead, and record the
// originals of properties this animation is the first in the chain to animate
function keepChainOriginals(animation: JSAnimation, chain: InlineValues) {
  const first_in_chain = chain.size === 0
  for (let tween = (animation as unknown as { _head: Tween | null })._head; tween; tween = tween._next) {
    const key = `${tween._tweenType}:${tween.property}`
    if (chain.has(key)) {
      if (!first_in_chain) tween._inlineValue = chain.get(key)
    } else {
      chain.set(key, tween._inlineValue)
    }
  }
}

// Only a number or a function delay can be offset; any other form is left as it is
function offsetDelay(delay: TweenParamValue | undefined, offset: number): TweenParamValue {
  if (delay === undefined || typeof delay === "number") return (delay ?? 0) + offset
  if (typeof delay === "function") {
    const fn = delay as FunctionValue
    return ((...args: Parameters<FunctionValue>) => Number(fn(...args)) + offset) as FunctionValue
  }
  return delay
}