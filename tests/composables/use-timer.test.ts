import { describe, it, expect, vi, beforeEach } from "vite-plus/test"
import { computed, defineComponent, h, nextTick, onMounted, ref } from "vue"
import { mount } from "@vue/test-utils"
import { useTimer } from "@lib"
import { expectInstanceStaysRaw, withSetup } from "../utils"
import { makeTimerMock } from "../mocks"
import { createTimer } from "animejs"

const mock_createTimer = vi.mocked(createTimer)

const mock_timer = makeTimerMock()

vi.mock("animejs", () => ({
  createTimer: vi.fn(() => mock_timer),
}))

describe("useTimer", () => {
  beforeEach(() => {
    mock_createTimer.mockClear()
    Object.values(mock_timer).forEach(fn => fn.mockClear())
  })

  it("creates timer synchronously with provided options", () => {
    withSetup(() => useTimer({ duration: 1000 }))
    expect(mock_createTimer).toHaveBeenCalledWith({ duration: 1000 })
  })

  it("creates timer with empty options by default", () => {
    withSetup(() => useTimer())
    expect(mock_createTimer).toHaveBeenCalledWith({})
  })

  it("exposes the timer instance", () => {
    const [result] = withSetup(() => useTimer())
    expect(result.timer.value).toBeDefined()
  })

  it("does not deep-wrap the timer instance (regression: readonly(shallowRef) stack overflow)", () => {
    const [result] = withSetup(() => useTimer())
    expectInstanceStaysRaw(result.timer.value)
  })

  it("recreates timer when options ref changes", async () => {
    const options = ref({ duration: 500 })
    withSetup(() => useTimer(options))
    mock_createTimer.mockClear()
    options.value = { duration: 1000 }
    await nextTick()
    expect(mock_createTimer).toHaveBeenCalledWith({ duration: 1000 })
  })

  it("does not create the timer before mount when options change between setup() and mount (regression: pre-flush watcher)", async () => {
    let mounted = false
    const created_while_mounted: boolean[] = []
    mock_createTimer.mockImplementation(() => {
      created_while_mounted.push(mounted)
      return mock_timer as unknown as ReturnType<typeof createTimer>
    })
    const show = ref(false)
    const Child = defineComponent({
      setup() {
        onMounted(() => (mounted = true))
        const options = ref({ duration: 500 })
        useTimer(options)
        options.value = { duration: 1000 }
        return () => h("div")
      },
    })
    mount(defineComponent({ setup: () => () => (show.value ? h(Child) : h("div")) }))
    show.value = true
    await nextTick()
    expect(created_while_mounted).toEqual([true])
    expect(mock_createTimer).toHaveBeenCalledWith({ duration: 1000 })
    mock_createTimer.mockImplementation(() => mock_timer as unknown as ReturnType<typeof createTimer>)
  })

  it("recreates the timer when the options object is mutated in place (regression: deep watch was deduped away)", async () => {
    const options = ref({ duration: 500 })
    withSetup(() => useTimer(options))
    mock_createTimer.mockClear()
    options.value.duration = 1000
    await nextTick()
    expect(mock_createTimer).toHaveBeenCalledOnce()
    expect(mock_createTimer).toHaveBeenCalledWith(expect.objectContaining({ duration: 1000 }))
  })

  it("cancels the previous timer before recreating", async () => {
    const options = ref({ duration: 500 })
    withSetup(() => useTimer(options))
    mock_timer.cancel.mockClear()
    options.value = { duration: 1000 }
    await nextTick()
    expect(mock_timer.cancel).toHaveBeenCalled()
  })

  it("creates the timer only once when options depend on a template ref that resolves at mount", async () => {
    // Regression: options that read a template ref (null during setup(), populated by the
    // time the component mounts) must not cause a double createTimer() — one from the reactive
    // options watcher reacting to the ref's mount-time change, another from the unconditional
    // tryOnMounted creation. The extra cancel()/rebuild this produced could revert an autoplay
    // ScrollObserver linked to the discarded first timer before it ever resolved.
    mount(
      defineComponent({
        setup() {
          const el = ref<HTMLElement | null>(null)
          const options = computed(() => (el.value ? { duration: 1000 } : { duration: 0 }))
          useTimer(options)
          return () => h("div", { ref: el })
        },
      })
    )
    await nextTick()
    await nextTick()
    expect(mock_createTimer).toHaveBeenCalledTimes(1)
    expect(mock_createTimer).toHaveBeenCalledWith({ duration: 1000 })
  })

  it("cancels the timer on unmount", () => {
    const [, wrapper] = withSetup(() => useTimer())
    mock_timer.cancel.mockClear()
    wrapper.unmount()
    expect(mock_timer.cancel).toHaveBeenCalled()
  })

  it("recreates the timer when a ref inside the options changes", async () => {
    const duration = ref(1000)
    withSetup(() => useTimer({ duration, loop: true }))
    expect(mock_createTimer).toHaveBeenCalledOnce()
    expect(mock_createTimer).toHaveBeenCalledWith({ duration: 1000, loop: true })
    duration.value = 2000
    await nextTick()
    expect(mock_createTimer).toHaveBeenCalledTimes(2)
    expect(mock_createTimer).toHaveBeenLastCalledWith({ duration: 2000, loop: true })
  })

  it("forwards revert's `render` argument (Anime.js 5)", () => {
    const [result] = withSetup(() => useTimer())
    // Anime.js 4 types `revert` without it
    const revert = result.revert as (render?: boolean) => unknown
    revert(false)
    expect(mock_timer.revert).toHaveBeenLastCalledWith(false)
  })

  it("forwards complete's `muteCallbacks` argument", () => {
    const [result] = withSetup(() => useTimer())
    result.complete(true)
    expect(mock_timer.complete).toHaveBeenLastCalledWith(true)
  })
})