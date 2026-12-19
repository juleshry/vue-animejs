import { type AnimationParams, type StaggerFunction, type TimelinePosition } from "animejs"
import { unrefElement } from "@vueuse/core"
import {
  type Component,
  type ComponentPublicInstance,
  defineComponent,
  h,
  onActivated,
  onBeforeUnmount,
  onDeactivated,
  onMounted,
  type SlotsType,
  useTemplateRef,
  type VNode,
  withDirectives,
} from "vue"
import { type AnimationTargets } from "../utils/watch/resolve-target.ts"
import { useStableBinding, useStableOptions } from "../utils/options/stable-options.ts"
import { injectTimelineItems, type TimelineItem } from "../utils/timeline/timeline-items.ts"
import { stripTimelineItemState, vTimelineItemState } from "../utils/timeline/timeline-item-state.ts"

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

const component = defineComponent(
  (props: AnimeTimelineItemProps, { slots }) => {
    // An element, or the component instance when `as` is a component
    const root = useTemplateRef<HTMLElement | ComponentPublicInstance>("root")

    const params = useStableOptions(() => props.params)
    // An inline `:position="stagger(80)"` is a new function on every render, keyed on its arguments
    const position = useStableBinding(() => props.position)

    const registry = injectTimelineItems()
    if (!registry) console.warn("[AnimeTimelineItem] must be used inside an AnimeTimeline: it animates nothing here")

    const item: TimelineItem = {
      root,
      targets: () => props.targets,
      params,
      position,
      label: () => props.label,
      strip: () => {
        const el = unrefElement(root)
        if (el) stripTimelineItemState(el)
      },
    }

    // Once mounted, so the timeline can order it by its root element
    onMounted(() => registry?.register(item))
    onBeforeUnmount(() => registry?.unregister(item))
    // A deactivated `<KeepAlive>` child is out of the document: out of the timeline too
    onActivated(() => registry?.register(item))
    onDeactivated(() => registry?.unregister(item))

    return () => {
      // A slots object works for both: a component gets it as its slots, an element renders `default()` as its children
      const vnode = h(props.as ?? "div", { ref: "root" }, { default: () => slots.default?.() })
      // The server renders the root's starting values; other targets aren't known there
      return props.targets === undefined ? withDirectives(vnode, [[vTimelineItemState, params.value]]) : vnode
    }
  },
  {
    name: "AnimeTimelineItem",
    props: ["as", "params", "position", "label", "targets"],
    slots: Object as SlotsType<{ default?: () => VNode[] }>,
  }
)

/**
 * One animation of the closest `AnimeTimeline`: renders a root element and animates it (or its `targets`) with
 * `params`, at `position`. Items are added to the timeline in the order they appear in the document, so `"<"` or
 * `"-=200"` refer to the item before it in the template, wherever each one is nested.
 *
 * Exposes nothing: its animation is re-created whenever the timeline is rebuilt. Control playback through the
 * `AnimeTimeline`.
 */
export const AnimeTimelineItem = component