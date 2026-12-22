import { describe, it, expect, vi, beforeEach } from "vite-plus/test"
import { defineComponent, h, nextTick, ref, type ComponentPublicInstance } from "vue"
import { flushPromises, mount } from "@vue/test-utils"
import { useLayout } from "@lib"
import { expectInstanceStaysRaw, withSetup, mountWithTarget, recordTargetFound, type TargetForm } from "../utils"
import { makeLayoutMock, makeTimelineResult } from "../mocks"
import { AutoLayoutParams, createLayout } from "animejs"

const mock_createLayout = vi.mocked(createLayout)

const mock_layout = makeLayoutMock()

vi.mock("animejs", () => ({
  createLayout: vi.fn(() => mock_layout),
}))

describe("useLayout", () => {
  beforeEach(() => {
    mock_createLayout.mockClear()
    Object.values(mock_layout).forEach(fn => fn.mockClear())
    vi.spyOn(console, "warn").mockImplementation(() => {})
  })

  it("creates layout on mount for a non-ref target", async () => {
    const el = document.createElement("div")
    const params: AutoLayoutParams = { properties: ["boxShadow"] }
    const [result] = withSetup(() => useLayout(el, params))
    await nextTick()
    expect(mock_createLayout).toHaveBeenCalledWith(el, params)
    expect(result.layout.value).toBeDefined()
  })

  it("does not deep-wrap the layout instance (regression: readonly(shallowRef) stack overflow)", async () => {
    const el = document.createElement("div")
    const params: AutoLayoutParams = { properties: ["boxShadow"] }
    const [result] = withSetup(() => useLayout(el, params))
    await nextTick()
    expectInstanceStaysRaw(result.layout.value)
  })

  it("waits for a ref target that is still empty at mount", async () => {
    const el_ref = ref<HTMLElement | null>(null)
    withSetup(() => useLayout(el_ref, {}))
    await nextTick()
    expect(mock_createLayout).not.toHaveBeenCalled()
  })

  it("warns and leaves layout undefined when target is null", async () => {
    // oxlint-disable-next-line typescript/no-explicit-any
    const [result] = withSetup(() => useLayout(null as any, {}))
    await nextTick()
    expect(console.warn).toHaveBeenCalledWith("Target element is null or undefined")
    expect(result.layout.value).toBeUndefined()
  })

  it("reverts on unmount", async () => {
    const el = document.createElement("div")
    const [, wrapper] = withSetup(() => useLayout(el, {}))
    await nextTick()
    mock_layout.revert.mockClear()
    wrapper.unmount()
    expect(mock_layout.revert).toHaveBeenCalled()
  })

  it("resolves a Vue component ref to its $el", async () => {
    const ChildComp = defineComponent({ render: () => h("div") })
    const wrapper = mount(
      defineComponent({
        setup() {
          const child_ref = ref<ComponentPublicInstance | null>(null)
          useLayout(child_ref, {})
          return () => h(ChildComp, { ref: child_ref })
        },
      })
    )
    await nextTick()
    expect(mock_createLayout).toHaveBeenCalledWith(wrapper.findComponent(ChildComp).element, {})
  })

  // Regression: a non-ref target used to be resolved in setup(), before the component's own template
  // existed (and during hydration, before Vue had hydrated the server HTML).
  it.each<TargetForm>(["selector", "template ref", "getter"])(
    "builds exactly once on mount from the component's own template (%s)",
    async form => {
      const record = recordTargetFound(mock_createLayout)
      const wrapper = mountWithTarget(form, target => useLayout(target as Parameters<typeof useLayout>[0]))
      await nextTick()
      expect(mock_createLayout).toHaveBeenCalledOnce()
      expect(record.found).toBe(true)
      wrapper.unmount()
    }
  )

  it("recreates the layout when a ref inside the options changes", async () => {
    const el = document.createElement("div")
    const value = ref(1)
    withSetup(() => useLayout(el, { duration: value }))
    await nextTick()
    expect(mock_createLayout).toHaveBeenCalledOnce()
    expect(mock_createLayout).toHaveBeenCalledWith(el, { duration: 1 })
    value.value = 2
    await nextTick()
    expect(mock_createLayout).toHaveBeenCalledTimes(2)
    expect(mock_createLayout).toHaveBeenLastCalledWith(el, { duration: 2 })
  })

  describe("update", () => {
    // Regression: Anime.js's own `update` measures right after the callback, before Vue has patched the DOM
    it("animates only once Vue has patched the DOM", async () => {
      const calls: string[] = []
      const items = ref(["a", "b", "c"])
      let controls!: ReturnType<typeof useLayout>
      const wrapper = mount(
        defineComponent({
          setup() {
            const root = ref<HTMLElement | null>(null)
            controls = useLayout(root)
            return () =>
              h(
                "ul",
                { ref: root },
                items.value.map(item => h("li", { key: item }, item))
              )
          },
        })
      )
      await nextTick()
      mock_layout.record.mockImplementationOnce(() => calls.push(`record ${wrapper.text()}`))
      mock_layout.animate.mockImplementationOnce(() => {
        calls.push(`animate ${wrapper.text()}`)
        return makeTimelineResult().timeline
      })

      const params = { duration: 300 }
      await controls.update(() => {
        calls.push("callback")
        items.value = ["c", "b", "a"]
      }, params)

      expect(calls).toEqual(["record abc", "callback", "animate cba"])
      expect(mock_layout.animate).toHaveBeenCalledExactlyOnceWith(params)
    })

    it("waits for an async callback before animating", async () => {
      const [result] = withSetup(() => useLayout(document.createElement("div")))
      let finish!: () => void
      const updated = result.update(() => new Promise<void>(resolve => (finish = resolve)))
      await flushPromises()
      expect(mock_layout.animate).not.toHaveBeenCalled()
      finish()
      await updated
      expect(mock_layout.animate).toHaveBeenCalledOnce()
    })

    it("resolves with the timeline once the animation has finished", async () => {
      const [result] = withSetup(() => useLayout(document.createElement("div")))
      const { timeline, finish } = makeTimelineResult({ finished: false })
      mock_layout.animate.mockReturnValueOnce(timeline)
      const onResolved = vi.fn()
      const updated = result.update(() => {}).then(onResolved)
      await flushPromises()
      expect(mock_layout.animate).toHaveBeenCalledOnce()
      expect(onResolved).not.toHaveBeenCalled()
      finish()
      await updated
      expect(onResolved.mock.calls[0][0]).toBe(timeline)
    })

    // Anime.js never resolves a cancelled timeline, so `await update()` would hang
    it.each(["update", "record", "revert", "unmount"] as const)(
      "resolves with undefined when a running animation is interrupted by %s",
      async action => {
        const [result, wrapper] = withSetup(() => useLayout(document.createElement("div")))
        mock_layout.animate.mockReturnValueOnce(makeTimelineResult({ finished: false }).timeline)
        const updated = result.update(() => {})
        await flushPromises()
        expect(mock_layout.animate).toHaveBeenCalledOnce()
        if (action === "unmount") wrapper.unmount()
        else if (action === "update") void result.update(() => {})
        else result[action]()
        await expect(updated).resolves.toBeUndefined()
      }
    )

    it("does nothing without a layout", async () => {
      const [result] = withSetup(() => useLayout(ref(null)))
      const callback = vi.fn()
      await expect(result.update(callback)).resolves.toBeUndefined()
      expect(callback).not.toHaveBeenCalled()
    })

    it("doesn't animate when the callback re-creates the layout", async () => {
      const duration = ref(300)
      const [result] = withSetup(() => useLayout(document.createElement("div"), { duration }))
      await expect(result.update(() => (duration.value = 600))).resolves.toBeUndefined()
      expect(mock_createLayout).toHaveBeenCalledTimes(2)
      expect(mock_layout.animate).not.toHaveBeenCalled()
    })

    it.each(["revert", "unmount"] as const)("doesn't animate after a %s mid-update", async action => {
      const [result, wrapper] = withSetup(() => useLayout(document.createElement("div")))
      const updated = result.update(() => {})
      if (action === "revert") result.revert()
      else wrapper.unmount()
      await expect(updated).resolves.toBeUndefined()
      expect(mock_layout.animate).not.toHaveBeenCalled()
    })

    // A second animate() without a new record() measures the first one's styles: the items stay out of place
    it("animates only the latest of overlapping updates", async () => {
      const [result] = withSetup(() => useLayout(document.createElement("div")))
      const first = result.update(() => {}, { duration: 100 })
      const second = result.update(() => {}, { duration: 200 })
      await expect(first).resolves.toBeUndefined()
      expect(await second).toBeDefined()
      expect(mock_layout.animate).toHaveBeenCalledExactlyOnceWith({ duration: 200 })
      // A second record() in the same tick would lose the positions of an animation the first one cancelled
      expect(mock_layout.record).toHaveBeenCalledOnce()
      await result.update(() => {})
      expect(mock_layout.record).toHaveBeenCalledTimes(2)
    })
  })
})