import { describe, it, expect, vi, beforeEach } from "vite-plus/test"
import { defineComponent, h, nextTick, ref, type ComponentPublicInstance } from "vue"
import { mount } from "@vue/test-utils"
import { useWaapi } from "@lib"
import { expectInstanceStaysRaw, withSetup, mountWithTarget, recordTargetFound, type TargetForm } from "../utils"
import { makeWaapiAnimationMock } from "../mocks"
import { waapi } from "animejs"

const mock_waapi = vi.mocked(waapi)

const mock_animation = makeWaapiAnimationMock()

vi.mock("animejs", () => ({
  waapi: {
    animate: vi.fn(() => mock_animation),
    convertEase: vi.fn(() => "linear(0, 1)"),
  },
}))

describe("useWaapi", () => {
  beforeEach(() => {
    mock_waapi.animate.mockClear()
    mock_waapi.convertEase.mockClear()
    Object.values(mock_animation).forEach(fn => fn.mockClear())
  })

  it("creates animation on mount for a non-ref target", async () => {
    const el = document.createElement("div")
    const [result] = withSetup(() => useWaapi(el, { opacity: [0, 1] }))
    await nextTick()
    expect(mock_waapi.animate).toHaveBeenCalledWith(el, { opacity: [0, 1] })
    expect(result.animation.value).toBeDefined()
  })

  it("does not deep-wrap the animation instance (regression: readonly(shallowRef) stack overflow)", async () => {
    const el = document.createElement("div")
    const [result] = withSetup(() => useWaapi(el, { opacity: [0, 1] }))
    await nextTick()
    expectInstanceStaysRaw(result.animation.value)
  })

  it("waits for a ref target that is still empty at mount", async () => {
    const el_ref = ref<HTMLElement | null>(null)
    withSetup(() => useWaapi(el_ref))
    await nextTick()
    expect(mock_waapi.animate).not.toHaveBeenCalled()
  })

  it("convertEase unwraps ref args", () => {
    const [result] = withSetup(() => useWaapi(document.createElement("div")))
    const ease_fn = (t: number) => t
    result.convertEase(ref(ease_fn), ref(100))
    expect(mock_waapi.convertEase).toHaveBeenCalledWith(ease_fn, 100)
  })

  it("recreates animation when options ref changes", async () => {
    const el = document.createElement("div")
    const options = ref({ opacity: 0 })
    withSetup(() => useWaapi(el, options))
    await nextTick()
    mock_waapi.animate.mockClear()
    options.value = { opacity: 1 }
    await nextTick()
    expect(mock_waapi.animate).toHaveBeenCalledWith(el, { opacity: 1 })
  })

  it("reverts the previous animation before recreating (regression: animations stacked)", async () => {
    const el = document.createElement("div")
    const options = ref({ opacity: [0, 1] })
    withSetup(() => useWaapi(el, options))
    await nextTick()
    mock_animation.revert.mockClear()
    options.value = { opacity: [1, 0] }
    await nextTick()
    expect(mock_animation.revert).toHaveBeenCalledOnce()
    expect(mock_waapi.animate).toHaveBeenCalledTimes(2)
  })

  it("cancels the animation on unmount (regression: it kept running)", async () => {
    const el = document.createElement("div")
    const [, wrapper] = withSetup(() => useWaapi(el, { opacity: [0, 1] }))
    await nextTick()
    mock_animation.cancel.mockClear()
    wrapper.unmount()
    expect(mock_animation.cancel).toHaveBeenCalledOnce()
  })

  it("warns and leaves animation undefined when target is null", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
    // oxlint-disable-next-line typescript/no-explicit-any
    const [result] = withSetup(() => useWaapi(null as any, { opacity: [0, 1] }))
    await nextTick()
    expect(warn).toHaveBeenCalledWith("Target element is null or undefined")
    expect(mock_waapi.animate).not.toHaveBeenCalled()
    expect(result.animation.value).toBeUndefined()
    warn.mockRestore()
  })

  it("stops the watcher on unmount", async () => {
    const el = document.createElement("div")
    const options = ref({ opacity: 0 })
    const [, wrapper] = withSetup(() => useWaapi(el, options))
    await nextTick()
    wrapper.unmount()
    mock_waapi.animate.mockClear()
    options.value = { opacity: 1 }
    await nextTick()
    expect(mock_waapi.animate).not.toHaveBeenCalled()
  })

  it("resolves an array of individual template refs to an array of elements", async () => {
    const el1 = document.createElement("div")
    const el2 = document.createElement("div")
    const ref1 = ref(el1)
    const ref2 = ref(el2)
    withSetup(() => useWaapi([ref1, ref2], { opacity: [0, 1] }))
    await nextTick()
    expect(mock_waapi.animate).toHaveBeenCalledWith([el1, el2], { opacity: [0, 1] })
  })

  it("resolves a Vue component ref to its $el", async () => {
    const ChildComp = defineComponent({ render: () => h("div") })
    const wrapper = mount(
      defineComponent({
        setup() {
          const child_ref = ref<ComponentPublicInstance | null>(null)
          useWaapi(child_ref, { opacity: [0, 1] })
          return () => h(ChildComp, { ref: child_ref })
        },
      })
    )
    await nextTick()
    expect(mock_waapi.animate).toHaveBeenCalledWith(wrapper.findComponent(ChildComp).element, { opacity: [0, 1] })
  })

  // Regression: a non-ref target used to be resolved in setup(), before the component's own template
  // existed (and during hydration, before Vue had hydrated the server HTML).
  it.each<TargetForm>(["selector", "template ref", "getter", "array of template refs"])(
    "builds exactly once on mount from the component's own template (%s)",
    async form => {
      const record = recordTargetFound(mock_waapi.animate)
      const wrapper = mountWithTarget(form, target => useWaapi(target, { opacity: [0, 1] }))
      await nextTick()
      expect(mock_waapi.animate).toHaveBeenCalledOnce()
      expect(record.found).toBe(true)
      wrapper.unmount()
    }
  )

  it("recreates the animation when a ref inside the options changes", async () => {
    const el = document.createElement("div")
    const value = ref(1)
    withSetup(() => useWaapi(el, { duration: value }))
    await nextTick()
    expect(mock_waapi.animate).toHaveBeenCalledOnce()
    expect(mock_waapi.animate).toHaveBeenCalledWith(el, { duration: 1 })
    value.value = 2
    await nextTick()
    expect(mock_waapi.animate).toHaveBeenCalledTimes(2)
    expect(mock_waapi.animate).toHaveBeenLastCalledWith(el, { duration: 2 })
  })
})