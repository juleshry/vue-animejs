import { type AnimationParams } from "animejs"
import { type ObjectDirective, type VNode } from "vue"
import { getInitialStyle } from "../ssr/initial-style.ts"
import { stripSSRProps, toSSRProps } from "../ssr/ssr-props.ts"

// Hydrated item roots (already in the document when they mounted), with their vnode to restore the user's own style
const hydrated = new WeakMap<Element, VNode>()

/**
 * Internal directive on the root of an `AnimeTimelineItem` that animates its own root. On the server, it renders the
 * starting values of the item's `params`, like `v-animate`, so the item doesn't flash its final state before the
 * timeline is created after hydration.
 *
 * The timeline creates its instance in its own `onMounted`, before a `deferMount` callback would run, so the strip
 * isn't deferred: the timeline calls `stripTimelineItemState` on each item right before building.
 */
export const vTimelineItemState: ObjectDirective<Element, AnimationParams | undefined> = {
  getSSRProps(binding) {
    return toSSRProps({ style: getInitialStyle(binding.value) })
  },
  // Must exist (and stay empty): its presence makes Vue skip the hydration mismatch check for the node (vuejs/core#11189)
  created() {},
  // During hydration the element is already in the document here; on a client mount, Vue inserts it afterwards
  beforeMount(el, _binding, vnode) {
    if (el.isConnected) hydrated.set(el, vnode)
  },
  // The user's own style may have changed before the first build
  updated(el, _binding, vnode) {
    if (hydrated.has(el)) hydrated.set(el, vnode)
  },
  unmounted(el) {
    hydrated.delete(el)
  },
}

/**
 * Removes the starting style the server rendered on a hydrated item root, restoring the user's own style. Does nothing
 * on an element that wasn't hydrated or was already stripped. Call it before Anime.js reads the element.
 *
 * @param el - The item's root element.
 */
export function stripTimelineItemState(el: Element): void {
  const vnode = hydrated.get(el)
  if (!vnode) return
  hydrated.delete(el)
  if (el instanceof HTMLElement || el instanceof SVGElement) stripSSRProps(el, vnode.props)
}