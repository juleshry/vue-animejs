import { computed, type MaybeRefOrGetter, watch, type WatchHandle } from "vue"
import { tryOnMounted } from "@vueuse/core"
import { type MaybeRefOptions, resolveOptions } from "../options/resolve-options.ts"

/**
 * Calls `build` with the options once the component has mounted, then again whenever they change:
 * the target-less counterpart of `watchTarget`, for composables like `useTimer` and `useTimeline`.
 *
 * Nothing is built before mount: `tryOnMounted` never runs on the server, and a change made
 * between `setup()` and mount is picked up by the mount-time build instead.
 *
 * The options are read through `resolveOptions`: a ref or getter for the whole object, refs as its
 * direct properties, and in-place mutation of a reactive options object (`options.value.loop = true`)
 * all trigger a rebuild.
 *
 * @param options - The composable's options, as passed to the composable.
 * @param build - Creates the Anime.js instance. Never called twice in a row for the same options and content.
 * @param content - Optional second source, e.g. the content a timeline is built from: a rebuild also happens when
 * the value it returns changes (compared by reference, so return the same value while nothing changed).
 * @returns The watcher's handle, to stop it on unmount.
 */
export function watchOptions<O, C = undefined>(
  options: MaybeRefOrGetter<MaybeRefOptions<O>>,
  build: (opt: O, content: C) => void,
  content?: () => C
): WatchHandle {
  let is_mounted = false
  // Guards against tryOnMounted and the mount-time watch tick both building from the same inputs.
  let last_built_from: [O, C] | undefined

  function buildOnce(opt: O, current: C) {
    if (last_built_from && last_built_from[0] === opt && last_built_from[1] === current) return
    last_built_from = [opt, current]
    // Without a content source, `build` gets the options alone, as before it existed
    if (content) build(opt, current)
    else (build as (opt: O) => void)(opt)
  }

  // resolveOptions returns a new object on every read: the computed caches it, so the mount-time build
  // and the watcher's mount tick see the same object and buildOnce can dedupe them
  const resolved_options = computed(() => resolveOptions(options))
  const resolved_content = computed(() => content?.() as C)

  tryOnMounted(() => {
    is_mounted = true
    buildOnce(resolved_options.value, resolved_content.value)
  })

  return watch(
    [resolved_options, resolved_content],
    ([opt, current]) => {
      if (!is_mounted) return
      buildOnce(opt, current)
    },
    { flush: "post" }
  )
}