// https://vitepress.dev/guide/custom-theme
import DefaultTheme from "vitepress/theme"
import type { Theme } from "vitepress"
import Layout from "./components/layout/Layout.vue"
import UseAnimateDemo from "./components/demo/UseAnimateDemo.vue"
import UseTimerDemo from "./components/demo/UseTimerDemo.vue"
import UseTimelineDemo from "./components/demo/UseTimelineDemo.vue"
import UseScrollDemo from "./components/demo/UseScrollDemo.vue"
import UseRawAnimateDemo from "./components/demo/UseRawAnimateDemo.vue"
import UseWaapiDemo from "./components/demo/UseWaapiDemo.vue"
import UseAnimatableDemo from "./components/demo/UseAnimatableDemo.vue"
import UseRawAnimatableDemo from "./components/demo/UseRawAnimatableDemo.vue"
import UseDraggableDemo from "./components/demo/UseDraggableDemo.vue"
import UseScopeDemo from "./components/demo/use-scope/UseScopeDemo.vue"
import UseScopeDemoInner from "./components/demo/use-scope/UseScopeDemoInner.vue"
import UseTextDemo from "./components/demo/UseTextDemo.vue"
import UseSvgDemo from "./components/demo/svg/UseSvgDemo.vue"
import UseSvgDrawableDemo from "./components/demo/svg/UseSvgDrawableDemo.vue"
import UseCreateMotionPathDemo from "./components/demo/svg/UseCreateMotionPathDemo.vue"
import UseLayoutDemo from "./components/demo/UseLayoutDemo.vue"
import VAnimateDemo from "./components/demo/VAnimateDemo.vue"
import VDraggableDemo from "./components/demo/VDraggableDemo.vue"
import VWaapiDemo from "./components/demo/VWaapiDemo.vue"
import VSvgDrawableDemo from "./components/demo/VSvgDrawableDemo.vue"
import VTextSplitDemo from "./components/demo/VTextSplitDemo.vue"
import AnimeLayoutDemo from "./components/demo/AnimeLayoutDemo.vue"
import AnimeScopeDemo from "./components/demo/anime-scope/AnimeScopeDemo.vue"
import AnimeScopeDemoInner from "./components/demo/anime-scope/AnimeScopeDemoInner.vue"
import AnimeTransitionDemo from "./components/demo/AnimeTransitionDemo.vue"
import AnimeTransitionGroupDemo from "./components/demo/AnimeTransitionGroupDemo.vue"
import StaggerDemo from "./components/demo/StaggerDemo.vue"
import AnimeTextDemo from "./components/demo/AnimeTextDemo.vue"
import AnimeScrollDemo from "./components/demo/AnimeScrollDemo.vue"
import AnimeTimelineDemo from "./components/demo/AnimeTimelineDemo.vue"
import { demoParent } from "./demo-parents"
import "./style.css"

export default {
  extends: DefaultTheme,
  Layout,
  enhanceApp({ app, router }) {
    router.onBeforePageLoad = to => {
      const parent = demoParent(to)
      if (typeof window !== "undefined" && parent && window.self === window.top) {
        window.location.replace(parent)
        return false
      }
    }
    app.component("UseAnimateDemo", UseAnimateDemo)
    app.component("UseTimerDemo", UseTimerDemo)
    app.component("UseTimelineDemo", UseTimelineDemo)
    app.component("UseScrollDemo", UseScrollDemo)
    app.component("UseRawAnimateDemo", UseRawAnimateDemo)
    app.component("UseWaapiDemo", UseWaapiDemo)
    app.component("UseAnimatableDemo", UseAnimatableDemo)
    app.component("UseRawAnimatableDemo", UseRawAnimatableDemo)
    app.component("UseDraggableDemo", UseDraggableDemo)
    app.component("UseScopeDemo", UseScopeDemo)
    app.component("UseScopeDemoInner", UseScopeDemoInner)
    app.component("UseTextDemo", UseTextDemo)
    app.component("UseSvgDemo", UseSvgDemo)
    app.component("UseSvgDrawableDemo", UseSvgDrawableDemo)
    app.component("UseCreateMotionPathDemo", UseCreateMotionPathDemo)
    app.component("UseLayoutDemo", UseLayoutDemo)
    app.component("VAnimateDemo", VAnimateDemo)
    app.component("VDraggableDemo", VDraggableDemo)
    app.component("VWaapiDemo", VWaapiDemo)
    app.component("VSvgDrawableDemo", VSvgDrawableDemo)
    app.component("VTextSplitDemo", VTextSplitDemo)
    app.component("AnimeLayoutDemo", AnimeLayoutDemo)
    app.component("AnimeScopeDemo", AnimeScopeDemo)
    app.component("AnimeScopeDemoInner", AnimeScopeDemoInner)
    app.component("AnimeTransitionDemo", AnimeTransitionDemo)
    app.component("AnimeTransitionGroupDemo", AnimeTransitionGroupDemo)
    app.component("StaggerDemo", StaggerDemo)
    app.component("AnimeTextDemo", AnimeTextDemo)
    app.component("AnimeScrollDemo", AnimeScrollDemo)
    app.component("AnimeTimelineDemo", AnimeTimelineDemo)
  },
} satisfies Theme