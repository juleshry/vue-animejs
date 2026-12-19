import { computed, type ComputedRef, type InjectionKey, inject, provide, shallowRef, triggerRef } from "vue"
import { type MaybeComputedElementRef, unrefElement, useMutationObserver } from "@vueuse/core"
import {
  type AnimationParams,
  type StaggerFunction,
  type TargetsParam,
  type Timeline,
  type TimelinePosition,
} from "animejs"
import { type AnimationTargets, resolveTarget } from "../watch/resolve-target.ts"

/** An item's position in the timeline: a timeline position, or a function per target (e.g. `stagger()`). */
export type TimelineItemPosition = TimelinePosition | StaggerFunction<number | string>

/** What an `AnimeTimelineItem` registers with its timeline. */
export interface TimelineItem {
  /** The item's root element (or component instance), as a template ref. */
  root: MaybeComputedElementRef
  /** The `targets` prop: replaces the root as the animated target; a selector is matched inside the root. */
  targets: () => AnimationTargets | undefined
  /** The animation's params, stable across renders with the same content. */
  params: ComputedRef<AnimationParams>
  /** The item's position, stable across renders with the same content. */
  position: ComputedRef<TimelineItemPosition | undefined>
  /** A label placed where the item starts. */
  label: () => string | undefined
  /** Removes the starting style the server rendered on the root. */
  strip: () => void
}

/** One `add()` of the timeline, in order. */
export interface TimelineEntry {
  targets: TargetsParam
  params: AnimationParams
  position: TimelineItemPosition | undefined
  label: string | undefined
  strip: () => void
}

/** What a timeline provides to its items. */
export interface TimelineItemsRegistry {
  register: (item: TimelineItem) => void
  unregister: (item: TimelineItem) => void
}

/** What a timeline gets back: the ordered content, and how to add it to a timeline instance. */
export interface TimelineItems {
  /** The items, in DOM order, as `add()` calls. The same array while nothing changed. */
  content: ComputedRef<TimelineEntry[]>
  /** Adds the content to a newly created timeline. */
  fill: (instance: Timeline, content: TimelineEntry[]) => void
}

/** An item and what its selector `targets` matched when the order was last checked, to notice a change. */
interface OrderedItem {
  item: TimelineItem
  matched: Element[] | undefined
}

const registry_key: InjectionKey<TimelineItemsRegistry> = Symbol("AnimeTimeline")

/**
 * Collects the `AnimeTimelineItem`s inside a timeline's root and turns them into the timeline's content, in the order
 * of their root elements in the document (the template's order, wherever an item is nested), not the order they
 * mounted in.
 *
 * Items register once mounted. A `MutationObserver` on the root picks up moves that mount nothing (a keyed `v-for`
 * reorder, in a nested component too) and changes to what a selector `targets` matches. The content only changes
 * when the order, an item's targets, params, position or label does, so an unrelated re-render rebuilds nothing.
 *
 * Call it in the timeline component's `setup()`.
 *
 * @param root - The timeline's root element, as a template ref.
 */
export function provideTimelineItems(root: MaybeComputedElementRef): TimelineItems {
  // Triggered when an item comes or goes, or the DOM inside the root changes. The order is only checked when the
  // timeline reads it: mounting N items sorts them once, at the build, not once per item
  const registered = shallowRef(new Set<TimelineItem>())

  const ordered = computed<OrderedItem[]>(previous => {
    const next = [...registered.value]
      .map(item => ({ item, el: unrefElement(item.root) }))
      .filter((entry): entry is { item: TimelineItem; el: HTMLElement | SVGElement } => entry.el != null)
      .sort((a, b) => (a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
      .map(({ item, el }) => ({ item, matched: matchSelector(el, item.targets()) }))
    return previous && isSameOrder(next, previous) ? previous : next
  })

  provide(registry_key, {
    register(item) {
      registered.value.add(item)
      triggerRef(registered)
    },
    unregister(item) {
      registered.value.delete(item)
      triggerRef(registered)
    },
  })

  // childList only: the animation's own style writes are attribute mutations
  useMutationObserver(root, () => triggerRef(registered), { childList: true, subtree: true })

  const content = computed<TimelineEntry[]>(previous => {
    const next = ordered.value.flatMap(({ item }) => {
      const targets = resolveItemTargets(item)
      // Not ready (no match, an empty ref): skipped until it resolves
      if (targets == null || (Array.isArray(targets) && targets.length === 0)) return []
      return [
        {
          targets,
          params: item.params.value,
          position: item.position.value,
          label: item.label(),
          strip: item.strip,
        },
      ]
    })
    return previous && isSameContent(next, previous) ? previous : next
  })

  function fill(instance: Timeline, entries: TimelineEntry[]) {
    // All of them first: an element can be the root of one item and the target of an earlier one
    for (const entry of entries) entry.strip()
    for (const { targets, params, position, label } of entries) {
      if (label !== undefined) {
        if (typeof position === "function") {
          console.warn(`[AnimeTimelineItem] label "${label}" is ignored: a staggered position has no single start`)
        } else {
          void instance.label(label, position)
        }
      }
      // A copy: Anime.js may write to the params object it's given
      void instance.add(targets, { ...params }, position)
    }
    // Renders every item's starting values, as the server did: without it, an item shows its final state until the
    // timeline reaches it (Anime.js only renders the children that have started)
    if (entries.length > 0) instance.init()
  }

  return { content, fill }
}

/**
 * The registry of the closest `AnimeTimeline`, for an item to register with. `undefined` outside a timeline.
 */
export function injectTimelineItems(): TimelineItemsRegistry | undefined {
  return inject(registry_key, undefined)
}

// The root, the elements a selector matches inside it, or the `targets` prop resolved like any target
function resolveItemTargets(item: TimelineItem): TargetsParam | undefined {
  const targets = item.targets()
  const root = unrefElement(item.root)
  if (targets === undefined) return root as TargetsParam
  if (typeof targets === "string") return root ? [...root.querySelectorAll(targets)] : undefined
  return resolveTarget(targets)
}

// A selector `targets` matches inside the item's root, like a selector inside an Anime.js scope
function matchSelector(root: Element, targets: AnimationTargets | undefined): Element[] | undefined {
  return typeof targets === "string" ? [...root.querySelectorAll(targets)] : undefined
}

function isSameOrder(a: OrderedItem[], b: OrderedItem[]): boolean {
  return (
    a.length === b.length &&
    a.every((entry, i) => entry.item === b[i].item && isSameTargets(entry.matched, b[i].matched))
  )
}

function isSameContent(a: TimelineEntry[], b: TimelineEntry[]): boolean {
  return (
    a.length === b.length &&
    a.every(
      (entry, i) =>
        isSameTargets(entry.targets, b[i].targets) &&
        entry.params === b[i].params &&
        entry.position === b[i].position &&
        entry.label === b[i].label
    )
  )
}

// An array of targets is a new array on every resolve: compare it item by item
function isSameTargets(a: unknown, b: unknown): boolean {
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((item, i) => item === b[i])
  return a === b
}