import { markRaw, type MaybeRefOrGetter, shallowReadonly, shallowRef } from "vue"
import { createTimeline, engine, type Timeline, type TimelineParams } from "animejs"
import { tryOnUnmounted } from "@vueuse/core"
import type { MaybeRefOptions } from "../options/resolve-options.ts"
import { watchOptions } from "../watch/watch-options.ts"
import type { UseTimelineReturn } from "../../composables/use-timeline.ts"

/** The `useTimeline` methods that add content to the timeline, as opposed to playing it. */
export type TimelineContentMethod = "add" | "set" | "remove" | "label" | "call" | "sync"

/** A timeline's instance and playback controls: `UseTimelineReturn` without the methods that add content. */
export type TimelinePlayback = Omit<UseTimelineReturn, TimelineContentMethod>

/** Where a timeline was when it was replaced, to put its replacement there. */
interface PlaybackState {
  /** The loop iteration it was in (0 without `loop`). */
  iteration: number
  /**
   * Where it was within that iteration, as rendered: from the iteration's start whichever way it plays (a reversed
   * timeline, or an odd iteration with `alternate`, plays from its end). Negative during the timeline's `delay`.
   */
  position: number
  paused: boolean
  completed: boolean
  reversed: boolean
}

/**
 * The instance lifecycle shared by `useTimeline` and `AnimeTimeline`: builds the timeline on mount, rebuilds it when
 * the options or the content change, fills it from the content, and cancels it on unmount.
 *
 * A rebuild caused by the content alone (same options) keeps the playback state: the new timeline is sought to the
 * same iteration and point within it, in the same direction, and paused or resumed to match. A completed timeline resumes, so content added past its old end
 * plays. An options change starts a fresh timeline, `autoplay` included.
 *
 * @param options - Anime.js timeline parameters, as `useTimeline` takes them.
 * @param content - Returns what the timeline is built from. Return the same value while nothing changed: a new value
 * rebuilds the timeline.
 * @param fill - Adds the content to a newly created timeline.
 */
export function useTimelineInstance<C>(
  options: MaybeRefOrGetter<MaybeRefOptions<TimelineParams>>,
  content: () => C,
  fill: (instance: Timeline, content: C) => void
): TimelinePlayback {
  const timeline = shallowRef<Timeline>()
  let last_options: TimelineParams | undefined

  const { stop } = watchOptions(
    options,
    (opt, current) => {
      const previous = timeline.value
      // Same options object: only the content changed
      const state = previous && opt === last_options ? playbackState(previous) : undefined
      last_options = opt
      revert()
      const instance = markRaw(createTimeline(opt))
      timeline.value = instance
      fill(instance, current)
      // A scroll observer drives the time of a timeline it's linked to
      if (state && typeof opt.autoplay !== "object") restorePlayback(instance, state)
    },
    content
  )

  tryOnUnmounted(() => {
    stop()
    cancel()
  })

  function cancel() {
    return timeline.value?.cancel()
  }

  function revert(...args: Parameters<Timeline["revert"]>) {
    return timeline.value?.revert(...args)
  }

  return {
    timeline: shallowReadonly(timeline),
    init: internalRender => timeline.value?.init(internalRender),
    play: () => timeline.value?.play(),
    reverse: () => timeline.value?.reverse(),
    pause: () => timeline.value?.pause(),
    restart: () => timeline.value?.restart(),
    alternate: () => timeline.value?.alternate(),
    resume: () => timeline.value?.resume(),
    complete: muteCallbacks => timeline.value?.complete(muteCallbacks),
    reset: softReset => timeline.value?.reset(softReset),
    cancel,
    revert,
    seek: (time, muteCallbacks, internalRender) => timeline.value?.seek(time, muteCallbacks, internalRender),
    stretch: newDuration => timeline.value?.stretch(newDuration),
    refresh: () => timeline.value?.refresh(),
  }
}

function playbackState(instance: Timeline): PlaybackState {
  const iteration = instance.currentIteration
  // `currentTime` counts every iteration before this one, each followed by `loopDelay`
  const elapsed = Math.min(
    instance.currentTime - iteration * (instance.iterationDuration + loopDelay(instance)),
    instance.iterationDuration
  )
  return {
    iteration,
    position: playsBackwards(instance, iteration) ? instance.iterationDuration - elapsed : elapsed,
    paused: instance.paused,
    completed: instance.completed,
    reversed: instance.reversed,
  }
}

// Anime.js pauses a timeline that completes: resuming it plays whatever was added past its old end, and one that has
// nothing new to play stays where it is
function restorePlayback(instance: Timeline, state: PlaybackState) {
  // Before seeking: `reverse()` seeks too, to the mirrored time
  if (state.reversed) instance.reversed = true
  // The same iteration and position within it: the iterations may have got longer or shorter, so the old total time
  // would land elsewhere, in another iteration with `loop`, and mirrored when playing backwards
  const elapsed = playsBackwards(instance, state.iteration)
    ? instance.iterationDuration - state.position
    : state.position
  const time = Math.min(
    state.iteration * (instance.iterationDuration + loopDelay(instance)) +
      Math.min(elapsed, instance.iterationDuration),
    instance.duration
  )
  void instance.seek(time, true)
  const has_more = state.completed && time < instance.duration
  // Not `pause()`: it would fire `onPause` for a pause made on the old timeline. It sets nothing else
  if (state.paused && !has_more) instance.paused = true
  else void instance.resume()
  // The seek is muted (no `onBegin` / `onComplete` replayed), but the duration and progress may have changed: once, so
  // what `onUpdate` syncs (a scrubber, a progress bar) doesn't wait for the next frame, or for playback while paused
  instance.onUpdate(instance)
}

// In the engine's time unit, like the public times. Anime.js 4 keeps `_loopDelay` in that unit, but 5 keeps its internal
// times in ms (`_iterationDuration`, which 4 doesn't have, is one of them)
function loopDelay(instance: Timeline): number {
  const is_ms = "_iterationDuration" in instance && engine.timeUnit === "s"
  return is_ms ? instance._loopDelay / 1000 : instance._loopDelay
}

// As Anime.js renders it: reversed, or in an odd iteration of an `alternate` loop, but not both
function playsBackwards(instance: Timeline, iteration: number): boolean {
  return instance.reversed !== (instance._alternate && iteration % 2 === 1)
}