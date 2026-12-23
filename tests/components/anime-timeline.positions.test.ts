import { describe, it, expect, vi } from "vite-plus/test"
import { defineComponent, h, nextTick, ref } from "vue"
import { mount } from "@vue/test-utils"
import { createTimeline, engine } from "animejs"
import { AnimeTimeline, type AnimeTimelineExposed, AnimeTimelineItem, stagger, useTimeline } from "@lib"
import { withSetup } from "../utils"

// Real animejs: positions ("<", "-=", labels, staggers) resolve against the previous add() when the timeline is
// built, which a mock can't show. A rebuild must give the same timeline as the equivalent hand-written chain.

async function settle() {
  await nextTick()
  await new Promise(resolve => setTimeout(resolve))
  await nextTick()
}

describe("AnimeTimeline with real Anime.js", () => {
  // Anime.js only renders a timeline child once the time reaches it; the component renders every starting value
  it("renders every item's starting values once built, not only the first one's", async () => {
    const wrapper = mount(
      defineComponent(
        () => () =>
          h(AnimeTimeline, { options: { autoplay: false } }, () => [
            h(AnimeTimelineItem, { id: "a", params: { opacity: [0, 1], duration: 500 } }),
            h(AnimeTimelineItem, { id: "b", params: { opacity: [0, 1], duration: 500 }, position: 2000 }),
          ])
      ),
      { attachTo: document.body }
    )
    await settle()
    for (const id of ["a", "b"]) expect((wrapper.find(`#${id}`).element as HTMLElement).style.opacity).toBe("0")
    wrapper.unmount()
  })

  it("resolves positions, labels and staggers like a hand-written chain, after an item is inserted in the middle", async () => {
    const show = ref(false)
    const tl = ref<AnimeTimelineExposed>()
    const wrapper = mount(
      defineComponent(
        () => () =>
          h(AnimeTimeline, { ref: tl, options: { autoplay: false } }, () => [
            h(AnimeTimelineItem, { id: "a", params: { opacity: [0, 1], duration: 600 }, label: "intro" }),
            show.value
              ? h(AnimeTimelineItem, { id: "x", params: { opacity: [0, 1], duration: 400 }, position: "<" })
              : null,
            h(AnimeTimelineItem, { id: "b", params: { opacity: [0, 1], duration: 600 }, position: "-=200" }),
            h(
              AnimeTimelineItem,
              {
                id: "c",
                targets: ".dot",
                params: { opacity: [0, 1], duration: 300 },
                position: stagger(100, { start: "intro+=500" }),
              },
              () => [h("span", { class: "dot" }), h("span", { class: "dot" }), h("span", { class: "dot" })]
            ),
            h(AnimeTimelineItem, { id: "d", params: { opacity: [0, 1], duration: 300 }, label: "end" }),
          ])
      ),
      { attachTo: document.body }
    )
    await settle()
    show.value = true
    await settle()

    const el = (id: string) => wrapper.find(`#${id}`).element
    const expected = createTimeline({ autoplay: false })
      .label("intro")
      .add(el("a"), { opacity: [0, 1], duration: 600 })
      .add(el("x"), { opacity: [0, 1], duration: 400 }, "<")
      .add(el("b"), { opacity: [0, 1], duration: 600 }, "-=200")
      .add(
        wrapper.findAll("#c .dot").map(dot => dot.element),
        { opacity: [0, 1], duration: 300 },
        stagger(100, { start: "intro+=500" })
      )
      .label("end")
      .add(el("d"), { opacity: [0, 1], duration: 300 })

    const timeline = tl.value!.timeline!
    expect(timeline.duration).toBe(expected.duration)
    expect(timeline.labels).toEqual(expected.labels)
    expected.revert()
    wrapper.unmount()
  })

  it("plays an item appended to a completed timeline, from where it had ended", async () => {
    const ids = ref(["a"])
    const tl = ref<AnimeTimelineExposed>()
    const wrapper = mount(
      defineComponent(
        () => () =>
          h(AnimeTimeline, { ref: tl, options: { autoplay: false } }, () =>
            ids.value.map(id => h(AnimeTimelineItem, { id, key: id, params: { opacity: [0, 1], duration: 500 } }))
          )
      ),
      { attachTo: document.body }
    )
    await settle()
    tl.value!.complete()
    expect(tl.value!.timeline!.completed).toBe(true)

    ids.value = ["a", "b"]
    await settle()
    const timeline = tl.value!.timeline!
    expect(timeline.duration).toBe(1000)
    // Resumed from the old end: b plays, a stays done
    expect(timeline.currentTime).toBeGreaterThanOrEqual(500)
    expect(timeline.currentTime).toBeLessThan(1000)
    expect(timeline.paused).toBe(false)
    expect(wrapper.find("#a").element.getAttribute("style")).toContain("opacity: 1")
    wrapper.unmount()
  })

  it("keeps a looping timeline in the same iteration when an item makes the iterations longer", async () => {
    const ids = ref(["a", "b"])
    const tl = ref<AnimeTimelineExposed>()
    const wrapper = mount(
      defineComponent(
        () => () =>
          h(AnimeTimeline, { ref: tl, options: { autoplay: false, loop: true } }, () =>
            ids.value.map(id => h(AnimeTimelineItem, { id, key: id, params: { opacity: [0, 1], duration: 500 } }))
          )
      ),
      { attachTo: document.body }
    )
    await settle()
    // Third iteration, 300 ms in
    tl.value!.seek(2 * 1000 + 300)
    expect(tl.value!.timeline!.currentIteration).toBe(2)

    ids.value = ["a", "b", "c"]
    await settle()
    const timeline = tl.value!.timeline!
    expect(timeline.iterationDuration).toBe(1500)
    // The same total time (2300) would land in the second iteration, 800 ms in: b would jump back to its start
    expect(timeline.currentIteration).toBe(2)
    expect(timeline.iterationCurrentTime).toBe(300)
    expect(wrapper.find("#b").element.getAttribute("style")).toContain("opacity: 0")
    wrapper.unmount()
  })

  // Regression: Anime.js 5 keeps `_loopDelay` in ms whatever `engine.timeUnit` is, unlike the public time getters
  it("keeps what's drawn when rebuilt during a `loopDelay`, with an engine counting in seconds", async () => {
    engine.timeUnit = "s"
    try {
      const ids = ref(["a", "b"])
      const tl = ref<AnimeTimelineExposed>()
      const wrapper = mount(
        defineComponent(
          () => () =>
            h(AnimeTimeline, { ref: tl, options: { autoplay: false, loop: true, loopDelay: 0.5 } }, () =>
              ids.value.map(id => h(AnimeTimelineItem, { id, key: id, params: { opacity: [0, 1], duration: 0.5 } }))
            )
        ),
        { attachTo: document.body }
      )
      await settle()
      // Third iteration, 0.2 s into the delay after its 1 s: drawn at its end
      tl.value!.seek(2 * 1.5 + 1.2)
      expect(tl.value!.timeline!.currentIteration).toBe(2)

      ids.value = ["a", "b", "c"]
      await settle()
      const timeline = tl.value!.timeline!
      expect(timeline.currentIteration).toBe(2)
      expect(timeline.iterationCurrentTime).toBeCloseTo(1)
      wrapper.unmount()
    } finally {
      engine.timeUnit = "ms"
    }
  })

  // Anime.js 5 renders a child's starting values as it's added, except for a property an earlier child animates: the
  // first item's must be the ones showing, on both majors
  it("shows the first item's starting values when two items animate the same property of the same target", async () => {
    const tl = ref<AnimeTimelineExposed>()
    const box = document.createElement("p")
    const wrapper = mount(
      defineComponent(
        () => () =>
          h(AnimeTimeline, { ref: tl, options: { autoplay: false } }, () => [
            h(AnimeTimelineItem, { targets: box, params: { opacity: [0.2, 1], duration: 500, ease: "linear" } }),
            h(AnimeTimelineItem, { targets: box, params: { opacity: [0.6, 0], duration: 500, ease: "linear" } }),
          ])
      ),
      { attachTo: document.body }
    )
    await settle()
    expect(box.style.opacity).toBe("0.2")
    tl.value!.seek(250)
    expect(Number(box.style.opacity)).toBeCloseTo(0.6)
    tl.value!.seek(750)
    expect(Number(box.style.opacity)).toBeCloseTo(0.3)
    wrapper.unmount()
  })

  describe("keeps what's drawn when an item makes the timeline longer, playing backwards", () => {
    function mountTimeline(options: Record<string, unknown>) {
      const ids = ref(["a", "b"])
      const tl = ref<AnimeTimelineExposed>()
      const wrapper = mount(
        defineComponent(
          () => () =>
            h(AnimeTimeline, { ref: tl, options: { autoplay: false, ...options } }, () =>
              ids.value.map(id => h(AnimeTimelineItem, { id, key: id, params: { opacity: [0, 1], duration: 500 } }))
            )
        ),
        { attachTo: document.body }
      )
      const style = () => wrapper.find("#b").element.getAttribute("style")
      return { ids, tl, wrapper, style }
    }

    it("in an odd iteration of an `alternate` loop", async () => {
      const { ids, tl, wrapper, style } = mountTimeline({ loop: true, alternate: true })
      await settle()
      // Second iteration, played from its end: 300 ms in draws the iteration at 700 ms, b at 200 ms of its 500
      tl.value!.seek(1000 + 300)
      const drawn = style()

      ids.value = ["a", "b", "c"]
      await settle()
      const timeline = tl.value!.timeline!
      expect(timeline.currentIteration).toBe(1)
      expect(timeline.iterationCurrentTime).toBe(700)
      expect(style()).toBe(drawn)
      wrapper.unmount()
    })

    it("when reversed", async () => {
      const { ids, tl, wrapper, style } = mountTimeline({})
      await settle()
      tl.value!.reverse()
      tl.value!.pause()
      // Reversed, 300 ms from the end: draws 700 ms, b at 200 ms of its 500
      tl.value!.seek(300)
      const drawn = style()

      ids.value = ["a", "b", "c"]
      await settle()
      const timeline = tl.value!.timeline!
      expect(timeline.reversed).toBe(true)
      expect(timeline.paused).toBe(true)
      expect(timeline.iterationCurrentTime).toBe(700)
      expect(style()).toBe(drawn)
      wrapper.unmount()
    })
  })

  it("fires onUpdate once, and no onPause, when a rebuild restores a paused timeline", async () => {
    const ids = ref(["a"])
    const tl = ref<AnimeTimelineExposed>()
    const callbacks = { onUpdate: vi.fn(), onPause: vi.fn(), onBegin: vi.fn(), onComplete: vi.fn() }
    const wrapper = mount(
      defineComponent(
        () => () =>
          h(AnimeTimeline, { ref: tl, options: callbacks }, () =>
            ids.value.map(id => h(AnimeTimelineItem, { id, key: id, params: { opacity: [0, 1], duration: 500 } }))
          )
      ),
      { attachTo: document.body }
    )
    await settle()
    tl.value!.seek(200)
    tl.value!.pause()
    for (const callback of Object.values(callbacks)) callback.mockClear()

    ids.value = ["a", "b"]
    await settle()
    const timeline = tl.value!.timeline!
    expect(timeline.paused).toBe(true)
    // The new timeline, at the restored time and new progress
    expect(callbacks.onUpdate).toHaveBeenCalledOnce()
    expect(callbacks.onUpdate).toHaveBeenCalledWith(timeline)
    expect(timeline.progress).toBe(0.2)
    expect(callbacks.onPause).not.toHaveBeenCalled()
    expect(callbacks.onBegin).not.toHaveBeenCalled()
    expect(callbacks.onComplete).not.toHaveBeenCalled()
    wrapper.unmount()
  })
})

describe("useTimeline with real Anime.js", () => {
  it("staggers set() positions", () => {
    const els = [0, 1, 2].map(() => document.createElement("p"))
    const [tl, wrapper] = withSetup(() => useTimeline({ autoplay: false }))
    tl.set(els, { opacity: 0.5 }, stagger(100, { start: 100 }))
    tl.seek(250)
    expect(els.map(el => el.style.opacity)).toEqual(["0.5", "0.5", expect.not.stringMatching("0.5")])
    wrapper.unmount()
  })

  it("completes without callbacks when muted", () => {
    const on_complete = vi.fn()
    const [tl, wrapper] = withSetup(() => useTimeline({ autoplay: false, onComplete: on_complete }))
    tl.add(document.createElement("p"), { opacity: [0, 1], duration: 500 })
    tl.complete(true)
    expect(tl.timeline.value!.completed).toBe(true)
    expect(on_complete).not.toHaveBeenCalled()
    wrapper.unmount()
  })
})