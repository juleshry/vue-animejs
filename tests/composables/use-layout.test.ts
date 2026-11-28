import { describe, it, expect, vi, beforeEach } from "vite-plus/test"
import { defineComponent, h, nextTick, ref, type ComponentPublicInstance } from "vue"
import { mount } from "@vue/test-utils"
import { useLayout } from "@lib"
import { expectInstanceStaysRaw, withSetup, mountWithTarget, recordTargetFound, type TargetForm } from "../utils"
import { makeLayoutMock } from "../mocks"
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
})