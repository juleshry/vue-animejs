import { type TimelineParams } from "animejs"
import {
  type Component,
  type ComponentPublicInstance,
  defineComponent,
  h,
  type ShallowUnwrapRef,
  type SlotsType,
  useTemplateRef,
  type VNode,
} from "vue"
import { type UseTimelineReturn } from "../composables/use-timeline.ts"
import { useStableOptions } from "../utils/options/stable-options.ts"
import { useTimelineInstance } from "../utils/timeline/timeline-instance.ts"
import { provideTimelineItems } from "../utils/timeline/timeline-items.ts"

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

const component = defineComponent(
  (props: AnimeTimelineProps, { slots, expose }) => {
    // An element, or the component instance when `as` is a component
    const root = useTemplateRef<HTMLElement | ComponentPublicInstance>("root")

    const options = useStableOptions(() => props.options)

    const items = provideTimelineItems(root)
    const timeline = useTimelineInstance(options, () => items.content.value, items.fill)
    expose(timeline)

    // A slots object works for both: a component gets it as its slots, an element renders `default()` as its children
    return () => h(props.as ?? "div", { ref: "root" }, { default: () => slots.default?.() })
  },
  {
    name: "AnimeTimeline",
    props: ["as", "options"],
    slots: Object as SlotsType<{ default?: () => VNode[] }>,
  }
)

/**
 * Wraps `useTimeline` into a component: renders a root element and builds an Anime.js timeline from the
 * `AnimeTimelineItem`s inside it, one animation per item, in the order they appear in the document.
 *
 * When an item is added, removed, moved or changed, the timeline is rebuilt and keeps its time and play state (a
 * completed timeline plays what was added past its end). The `useTimeline` playback controls (`play`, `pause`,
 * `restart`, `seek`, ..., `timeline`) are exposed on the component instance, to be called through a template ref.
 * `timeline` is unwrapped like any exposed ref.
 */
// defineComponent doesn't type what `expose()` adds, so a template ref wouldn't see the controls without this
export const AnimeTimeline = component as {
  new (...args: ConstructorParameters<typeof component>): InstanceType<typeof component> & AnimeTimelineExposed
} & typeof component