import { describe, it, expect, vi, beforeEach } from "vite-plus/test"
import { defineComponent, h, markRaw, nextTick, ref } from "vue"
import { mount } from "@vue/test-utils"
import { AnimeScroll } from "@lib"
import { makeScrollObserverMock } from "../mocks"
import { onScroll } from "animejs"

const mock_onScroll = vi.mocked(onScroll)

const mock_observer = makeScrollObserverMock()

vi.mock("animejs", () => ({
  onScroll: vi.fn(() => mock_observer),
}))

describe("AnimeScroll", () => {
  beforeEach(() => {
    mock_onScroll.mockClear()
    Object.values(mock_observer).forEach(fn => fn.mockClear())
  })

  it("renders the default slot without slot props", () => {
    const slot = vi.fn(() => h("span"))
    mount(AnimeScroll, { slots: { default: slot } })
    expect(slot).toHaveBeenCalledWith()
  })

  it("renders a div root with the slot content by default", () => {
    const wrapper = mount(AnimeScroll, { slots: { default: () => h("span", "item") } })
    expect(wrapper.html()).toBe("<div><span>item</span></div>")
  })

  it("renders the tag given in `as`", () => {
    const wrapper = mount(AnimeScroll, { props: { as: "section" } })
    expect(wrapper.element.tagName).toBe("SECTION")
  })

  it("uses its root element as the container, with its options and no target", async () => {
    const options = { sync: true }
    const wrapper = mount(AnimeScroll, { props: { options } })
    await nextTick()
    expect(mock_onScroll).toHaveBeenCalledExactlyOnceWith({ ...options, container: wrapper.element })
    // Left unset, so Anime.js observes the first target of the animation linked to it
    expect(mock_onScroll.mock.calls[0][0]).not.toHaveProperty("target")
  })

  it("uses the element a component given in `as` renders as the container", async () => {
    const Section = defineComponent(
      (_, { slots }) =>
        () =>
          h("section", { class: "s" }, slots.default?.())
    )
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
    // Rendered from a parent, as in a template: mount()'s `props` would be made reactive, component included
    const wrapper = mount(defineComponent(() => () => h(AnimeScroll, { as: Section }, () => h("p"))))
    await nextTick()
    expect(wrapper.html()).toBe('<section class="s">\n  <p></p>\n</section>')
    expect(warn).not.toHaveBeenCalled()
    expect(mock_onScroll).toHaveBeenCalledWith({ container: wrapper.find("section").element })
  })

  it("re-creates the observer when the options change", async () => {
    const wrapper = mount(AnimeScroll, { props: { options: { sync: true } } })
    await nextTick()
    await wrapper.setProps({ options: { sync: false } })
    expect(mock_onScroll).toHaveBeenCalledTimes(2)
    expect(mock_onScroll).toHaveBeenLastCalledWith({ sync: false, container: wrapper.element })
    expect(mock_observer.revert).toHaveBeenCalledOnce()
  })

  it("re-creates the observer on the new root when `as` changes", async () => {
    const Section = defineComponent(
      (_, { slots }) =>
        () =>
          h("section", slots.default?.())
    )
    const wrapper = mount(AnimeScroll, { props: { as: "div" } })
    await nextTick()
    // markRaw: setProps() makes its values reactive, which a component imported in a template never is
    await wrapper.setProps({ as: markRaw(Section) })
    expect(mock_onScroll).toHaveBeenCalledTimes(2)
    expect(mock_onScroll).toHaveBeenLastCalledWith({ container: wrapper.find("section").element })
  })

  // Regression guard: `:options="{ ... }"` is a new object on every parent render
  it("does not re-create the observer for an inline options literal on an unrelated re-render", async () => {
    const count = ref(0)
    mount(
      defineComponent({
        setup() {
          return () => h("div", [h("p", count.value), h(AnimeScroll, { options: { sync: true, onEnter: () => {} } })])
        },
      })
    )
    await nextTick()
    count.value++
    await nextTick()
    expect(mock_onScroll).toHaveBeenCalledOnce()
  })

  it("reverts the observer on unmount", async () => {
    const wrapper = mount(AnimeScroll)
    await nextTick()
    wrapper.unmount()
    expect(mock_observer.revert).toHaveBeenCalled()
  })
})