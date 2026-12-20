import { describe, it, expect, vi, beforeEach } from "vite-plus/test"
import { defineComponent, h, KeepAlive, nextTick, ref, type VNodeChild } from "vue"
import { mount } from "@vue/test-utils"
import { AnimeTimeline, type AnimeTimelineExposed, AnimeTimelineItem, stagger } from "@lib"
import { makeTimelineMock } from "../mocks"
import { createTimeline } from "animejs"

type TimelineMock = ReturnType<typeof makeTimelineMock> & {
  currentTime: number
  currentIteration: number
  iterationDuration: number
  _loopDelay: number
  _alternate: boolean
  duration: number
  paused: boolean
  completed: boolean
  reversed: boolean
}

const timelines: TimelineMock[] = []

vi.mock("animejs", async importOriginal => ({
  // Our stagger() wraps Anime.js's
  stagger: (await importOriginal<typeof import("animejs")>()).stagger,
  createTimeline: vi.fn(() => {
    const timeline: TimelineMock = {
      ...makeTimelineMock(),
      currentTime: 0,
      currentIteration: 0,
      iterationDuration: 1000,
      _loopDelay: 0,
      _alternate: false,
      duration: 1000,
      paused: false,
      completed: false,
      reversed: false,
    }
    timelines.push(timeline)
    return timeline
  }),
}))

const mock_createTimeline = vi.mocked(createTimeline)

/** The last timeline built. */
function last(): TimelineMock {
  return timelines[timelines.length - 1]
}

/** The ids of the roots the last timeline animates, in `add()` order. */
function addedIds(timeline = last()): string[] {
  return timeline.add.mock.calls.map(([targets]) => (targets as HTMLElement).id)
}

// Item registration and the mutation observer settle over a microtask, the rebuild in the next post flush
async function settle() {
  await nextTick()
  await new Promise(resolve => setTimeout(resolve))
  await nextTick()
}

function item(id: string, props: Record<string, unknown> = {}, slot?: () => VNodeChild) {
  return h(AnimeTimelineItem, { id, key: id, params: { opacity: [0, 1] }, ...props }, slot)
}

describe("AnimeTimeline", () => {
  beforeEach(() => {
    timelines.length = 0
    mock_createTimeline.mockClear()
  })

  it("builds the timeline once on mount, one add() per item in template order", async () => {
    mount(
      defineComponent(
        () => () =>
          h(AnimeTimeline, { options: { autoplay: false } }, () => [
            item("a", { position: 0 }),
            item("b", { position: "-=200" }),
          ])
      )
    )
    await settle()
    expect(mock_createTimeline).toHaveBeenCalledOnce()
    expect(mock_createTimeline).toHaveBeenCalledWith({ autoplay: false })
    expect(addedIds()).toEqual(["a", "b"])
    expect(last().add).toHaveBeenNthCalledWith(2, expect.any(HTMLElement), { opacity: [0, 1] }, "-=200")
  })

  it("renders the default slots without slot props", async () => {
    const slot = vi.fn(() => h("span"))
    mount(defineComponent(() => () => h(AnimeTimeline, null, slot)))
    const item_slot = vi.fn(() => "text")
    mount(defineComponent(() => () => h(AnimeTimeline, null, () => h(AnimeTimelineItem, null, item_slot))))
    expect(slot).toHaveBeenCalledWith()
    expect(item_slot).toHaveBeenCalledWith()
  })

  it("renders `as` on both, a tag or a component", async () => {
    const List = defineComponent(
      (_, { slots }) =>
        () =>
          h("ul", { class: "list" }, slots.default?.())
    )
    const wrapper = mount(
      defineComponent(
        () => () => h(AnimeTimeline, { as: List }, () => [item("a", { as: "li" }), item("b", { as: List })])
      )
    )
    await settle()
    expect(wrapper.element.tagName).toBe("UL")
    expect(wrapper.find("#a").element.tagName).toBe("LI")
    expect(wrapper.find("#b").element.tagName).toBe("UL")
    expect(addedIds()).toEqual(["a", "b"])
  })

  it("orders items by their place in the document, not by mount order: a v-if item inserted in the middle", async () => {
    const show = ref(false)
    mount(
      defineComponent(() => () => h(AnimeTimeline, null, () => [item("a"), show.value ? item("b") : null, item("c")]))
    )
    await settle()
    expect(addedIds()).toEqual(["a", "c"])
    show.value = true
    await settle()
    expect(mock_createTimeline).toHaveBeenCalledTimes(2)
    expect(addedIds()).toEqual(["a", "b", "c"])
    // The previous timeline is reverted before the new one reads the elements
    expect(timelines[0].revert).toHaveBeenCalled()
  })

  it("orders items nested in other components and elements by the document", async () => {
    const Group = defineComponent(() => () => h("section", [item("b"), item("c")]))
    mount(defineComponent(() => () => h(AnimeTimeline, null, () => [item("a"), h("div", [h(Group)]), item("d")])))
    await settle()
    expect(addedIds()).toEqual(["a", "b", "c", "d"])
  })

  it("rebuilds in the new order when a keyed v-for is reordered", async () => {
    const ids = ref(["a", "b", "c"])
    mount(defineComponent(() => () => h(AnimeTimeline, null, () => ids.value.map(id => item(id)))))
    await settle()
    ids.value = ["c", "a", "b"]
    await settle()
    expect(mock_createTimeline).toHaveBeenCalledTimes(2)
    expect(addedIds()).toEqual(["c", "a", "b"])
  })

  it("rebuilds when a keyed v-for inside a nested component is reordered", async () => {
    const ids = ref(["a", "b"])
    const List = defineComponent(
      () => () =>
        h(
          "ul",
          ids.value.map(id => item(id, { as: "li" }))
        )
    )
    mount(defineComponent(() => () => h(AnimeTimeline, null, () => h(List))))
    await settle()
    ids.value = ["b", "a"]
    await settle()
    expect(addedIds()).toEqual(["b", "a"])
  })

  it("rebuilds when an item is removed", async () => {
    const ids = ref(["a", "b", "c"])
    mount(defineComponent(() => () => h(AnimeTimeline, null, () => ids.value.map(id => item(id)))))
    await settle()
    ids.value = ["a", "c"]
    await settle()
    expect(addedIds()).toEqual(["a", "c"])
  })

  it("rebuilds when an item's params, position or label change", async () => {
    const props = ref<Record<string, unknown>>({ params: { opacity: [0, 1] } })
    mount(defineComponent(() => () => h(AnimeTimeline, null, () => [item("a"), item("b", props.value)])))
    await settle()
    props.value = { params: { opacity: [0, 0.5] } }
    await settle()
    expect(last().add).toHaveBeenLastCalledWith(expect.any(HTMLElement), { opacity: [0, 0.5] }, undefined)
    props.value = { params: { opacity: [0, 0.5] }, position: "<" }
    await settle()
    expect(last().add).toHaveBeenLastCalledWith(expect.any(HTMLElement), { opacity: [0, 0.5] }, "<")
    props.value = { params: { opacity: [0, 0.5] }, position: "<", label: "b" }
    await settle()
    expect(last().label).toHaveBeenCalledWith("b", "<")
    expect(mock_createTimeline).toHaveBeenCalledTimes(4)
  })

  // Regression guard: inline `:params="{ ... }"` and `:position="stagger(80)"` are new values on every parent render
  it("does not rebuild for inline params and stagger() position literals on an unrelated re-render", async () => {
    const count = ref(0)
    mount(
      defineComponent(
        () => () =>
          h("div", [
            h("p", count.value),
            h(AnimeTimeline, { options: { autoplay: false } }, () =>
              item("a", { params: { y: [10, 0] }, position: stagger(80), targets: ".dot" }, () => [
                h("span", { class: "dot" }),
                h("span", { class: "dot" }),
              ])
            ),
          ])
      )
    )
    await settle()
    count.value++
    await settle()
    expect(mock_createTimeline).toHaveBeenCalledOnce()
  })

  it("rebuilds with a fresh timeline when the options change", async () => {
    const options = ref({ loop: false })
    mount(defineComponent(() => () => h(AnimeTimeline, { options: options.value }, () => item("a"))))
    await settle()
    last().currentTime = 400
    last().paused = true
    options.value = { loop: true }
    await settle()
    expect(mock_createTimeline).toHaveBeenLastCalledWith({ loop: true })
    expect(last().seek).not.toHaveBeenCalled()
  })

  describe("playback across an item change", () => {
    async function mountWithToggle() {
      const show = ref(false)
      mount(
        defineComponent(
          () => () =>
            h(AnimeTimeline, { options: { autoplay: false } }, () => [item("a"), show.value ? item("b") : null])
        )
      )
      await settle()
      return show
    }

    it("keeps the time and pause state, with callbacks muted but one onUpdate", async () => {
      const show = await mountWithToggle()
      Object.assign(last(), { currentTime: 400, paused: true })
      show.value = true
      await settle()
      expect(last().seek).toHaveBeenCalledWith(400, true)
      expect(last().paused).toBe(true)
      expect(last().pause).not.toHaveBeenCalled()
      expect(last().resume).not.toHaveBeenCalled()
      expect(last().onUpdate).toHaveBeenCalledOnce()
    })

    it("keeps playing a timeline that was playing", async () => {
      const show = await mountWithToggle()
      Object.assign(last(), { currentTime: 400, paused: false })
      show.value = true
      await settle()
      expect(last().seek).toHaveBeenCalledWith(400, true)
      expect(last().resume).toHaveBeenCalled()
    })

    it("plays a completed timeline on into what was added past its old end", async () => {
      const show = await mountWithToggle()
      Object.assign(last(), { currentTime: 1000, paused: true, completed: true })
      mock_createTimeline.mockImplementationOnce(() => {
        const timeline = {
          ...makeTimelineMock(),
          currentTime: 0,
          currentIteration: 0,
          iterationDuration: 1600,
          _loopDelay: 0,
          _alternate: false,
          duration: 1600,
          paused: false,
          completed: false,
          reversed: false,
        }
        timelines.push(timeline)
        return timeline as never
      })
      show.value = true
      await settle()
      expect(last().seek).toHaveBeenCalledWith(1000, true)
      expect(last().resume).toHaveBeenCalled()
    })

    it("leaves a completed timeline paused when nothing was added past its end", async () => {
      const show = await mountWithToggle()
      Object.assign(last(), { currentTime: 1000, paused: true, completed: true })
      show.value = true
      await settle()
      expect(last().paused).toBe(true)
      expect(last().resume).not.toHaveBeenCalled()
    })

    it("keeps a looping timeline in the same iteration, at the same time within it", async () => {
      const show = await mountWithToggle()
      // Third iteration of 1000 ms, 700 ms in
      Object.assign(last(), { currentTime: 2700, currentIteration: 2, duration: Infinity })
      mock_createTimeline.mockImplementationOnce(() => {
        const timeline = {
          ...makeTimelineMock(),
          currentTime: 0,
          currentIteration: 0,
          iterationDuration: 1200,
          _loopDelay: 0,
          _alternate: false,
          duration: Infinity,
          paused: false,
          completed: false,
          reversed: false,
        }
        timelines.push(timeline)
        return timeline as never
      })
      show.value = true
      await settle()
      expect(last().seek).toHaveBeenCalledWith(2 * 1200 + 700, true)
    })

    it("keeps the direction", async () => {
      const show = await mountWithToggle()
      Object.assign(last(), { currentTime: 400, paused: false, reversed: true })
      show.value = true
      await settle()
      expect(last().reversed).toBe(true)
    })
  })

  it("orders the items once when they mount, not once per item", async () => {
    const compare = vi.spyOn(Node.prototype, "compareDocumentPosition")
    const ids = Array.from({ length: 30 }, (_, i) => `i${i}`)
    mount(defineComponent(() => () => h(AnimeTimeline, null, () => ids.map(id => item(id)))))
    await settle()
    expect(addedIds()).toEqual(ids)
    // One sort of 30 items in order is 29 comparisons; re-sorting on every registration would be about 435
    expect(compare.mock.calls.length).toBeLessThan(60)
    compare.mockRestore()
  })

  it("adds a label right before its item, at the same position", async () => {
    mount(defineComponent(() => () => h(AnimeTimeline, null, () => [item("a", { label: "intro", position: 200 })])))
    await settle()
    const label_order = last().label.mock.invocationCallOrder[0]
    expect(last().label).toHaveBeenCalledWith("intro", 200)
    expect(label_order).toBeLessThan(last().add.mock.invocationCallOrder[0])
  })

  it("warns and skips the label of an item with a staggered position", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
    mount(
      defineComponent(() => () => h(AnimeTimeline, null, () => [item("a", { label: "intro", position: stagger(80) })]))
    )
    await settle()
    expect(last().label).not.toHaveBeenCalled()
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('label "intro"'))
    warn.mockRestore()
  })

  it("matches a selector `targets` inside the item's root only", async () => {
    const wrapper = mount(
      defineComponent(
        () => () =>
          h("div", [
            h("span", { class: "dot", id: "outside" }),
            h(AnimeTimeline, null, () =>
              item("a", { targets: ".dot" }, () => [h("span", { class: "dot" }), h("span", { class: "dot" })])
            ),
          ])
      )
    )
    await settle()
    const [targets] = last().add.mock.calls[0]
    expect(targets).toEqual([...wrapper.findAll("#a .dot").map(dot => dot.element)])
  })

  it("rebuilds when the elements a selector `targets` matches change, not on an attribute change", async () => {
    const count = ref(2)
    const color = ref("red")
    mount(
      defineComponent(
        () => () =>
          h(AnimeTimeline, null, () =>
            item("a", { targets: ".dot" }, () =>
              Array.from({ length: count.value }, (_, i) =>
                h("span", { class: "dot", key: i, "data-color": color.value })
              )
            )
          )
      )
    )
    await settle()
    color.value = "blue"
    await settle()
    expect(mock_createTimeline).toHaveBeenCalledOnce()
    count.value = 3
    await settle()
    expect(mock_createTimeline).toHaveBeenCalledTimes(2)
    expect(last().add.mock.calls[0][0]).toHaveLength(3)
  })

  it("skips an item whose targets aren't resolved yet, and adds it once they are", async () => {
    const target = ref<HTMLElement | null>(null)
    mount(defineComponent(() => () => h(AnimeTimeline, null, () => [item("a"), item("b", { targets: target })])))
    await settle()
    expect(addedIds()).toEqual(["a"])
    const el = document.createElement("i")
    el.id = "external"
    target.value = el
    await settle()
    expect(addedIds()).toEqual(["a", "external"])
  })

  it("takes a deactivated <KeepAlive> item out of the timeline", async () => {
    const show = ref(true)
    const Wrapped = defineComponent(() => () => item("b"))
    mount(
      defineComponent(
        () => () =>
          h(AnimeTimeline, null, () => [
            item("a"),
            h(KeepAlive, null, { default: () => (show.value ? h(Wrapped) : null) }),
          ])
      )
    )
    await settle()
    expect(addedIds()).toEqual(["a", "b"])
    show.value = false
    await settle()
    expect(addedIds()).toEqual(["a"])
    show.value = true
    await settle()
    expect(addedIds()).toEqual(["a", "b"])
  })

  it("warns when an item isn't inside a timeline, and still renders it", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
    const wrapper = mount(AnimeTimelineItem, { slots: { default: () => "text" } })
    expect(wrapper.html()).toBe("<div>text</div>")
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("must be used inside an AnimeTimeline"))
    warn.mockRestore()
  })

  it("cancels the timeline on unmount, without rebuilding it as the items unregister", async () => {
    const wrapper = mount(defineComponent(() => () => h(AnimeTimeline, null, () => [item("a"), item("b")])))
    await settle()
    wrapper.unmount()
    await settle()
    expect(last().cancel).toHaveBeenCalled()
    expect(mock_createTimeline).toHaveBeenCalledOnce()
  })

  it("rebuilds on the new elements when `as` changes, on the timeline or on an item", async () => {
    const timeline_as = ref("div")
    const item_as = ref("div")
    const wrapper = mount(
      defineComponent(() => () => h(AnimeTimeline, { as: timeline_as.value }, () => [item("a", { as: item_as.value })]))
    )
    await settle()
    item_as.value = "p"
    await settle()
    expect(last().add).toHaveBeenCalledWith(wrapper.find("p#a").element, expect.anything(), undefined)
    timeline_as.value = "section"
    await settle()
    expect(wrapper.element.tagName).toBe("SECTION")
    expect(last().add).toHaveBeenCalledWith(wrapper.find("p#a").element, expect.anything(), undefined)
    expect(addedIds()).toEqual(["a"])
  })

  it("exposes the playback controls and the timeline, not the content methods", async () => {
    const wrapper = mount(AnimeTimeline)
    await settle()
    // @vue/test-utils types `vm` from its own mount overloads, not from the component's constructor
    const vm = wrapper.vm as unknown as AnimeTimelineExposed & Record<string, unknown>
    expect(vm.timeline).toBe(last())
    expect(typeof vm.restart).toBe("function")
    expect(vm.add).toBeUndefined()
    expect(vm.label).toBeUndefined()
  })
})