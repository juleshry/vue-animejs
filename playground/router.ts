import { createRouter, createWebHashHistory } from "vue-router"
import RouteIndex from "./components/RouteIndex.vue"
import AnimateSection from "./pages/composables/AnimateSection.vue"
import RawAnimateSection from "./pages/composables/RawAnimateSection.vue"
import TimerSection from "./pages/composables/TimerSection.vue"
import TimelineSection from "./pages/composables/TimelineSection.vue"
import AnimatableSection from "./pages/composables/AnimatableSection.vue"
import RawAnimatableSection from "./pages/composables/RawAnimatableSection.vue"
import DraggableSection from "./pages/composables/DraggableSection.vue"
import LayoutSection from "./pages/composables/LayoutSection.vue"
import TextSection from "./pages/composables/TextSection.vue"
import WaapiSection from "./pages/composables/WaapiSection.vue"
import ScopeSection from "./pages/composables/ScopeSection.vue"
import SvgSection from "./pages/composables/SvgSection.vue"
import SvgDrawableSection from "./pages/composables/SvgDrawableSection.vue"
import VAnimateSection from "./pages/directives/VAnimateSection.vue"
import VDraggableSection from "./pages/directives/VDraggableSection.vue"
import VSvgDrawableSection from "./pages/directives/VSvgDrawableSection.vue"
import VWaapiSection from "./pages/directives/VWaapiSection.vue"
import VTextSplitSection from "./pages/directives/VTextSplitSection.vue"
import AnimeLayoutSection from "./pages/components/AnimeLayoutSection.vue"
import AnimeScopeSection from "./pages/components/AnimeScopeSection.vue"
import AnimeScopeResponsiveFrame from "./pages/components/AnimeScopeResponsiveFrame.vue"
import AnimeTransitionSection from "./pages/components/AnimeTransitionSection.vue"
import AnimeTransitionGroupSection from "./pages/components/AnimeTransitionGroupSection.vue"
import StaggerSection from "./pages/helpers/StaggerSection.vue"
import AnimeTextSection from "./pages/components/AnimeTextSection.vue"
import AnimeScrollSection from "./pages/components/AnimeScrollSection.vue"
import AnimeTimelineSection from "./pages/components/AnimeTimelineSection.vue"

export const composable_routes = [
  {
    path: "/composables/animate",
    component: AnimateSection,
    meta: { label: "useAnimate", description: "Basic animation with play/restart controls" },
  },
  {
    path: "/composables/raw-animate",
    component: RawAnimateSection,
    meta: { label: "useRawAnimate", description: "Thin escape hatch returning the raw JSAnimation instance" },
  },
  {
    path: "/composables/timer",
    component: TimerSection,
    meta: { label: "useTimer", description: "Timer with frame rate and loop controls" },
  },
  {
    path: "/composables/timeline",
    component: TimelineSection,
    meta: { label: "useTimeline", description: "Chain multiple animations in sequence" },
  },
  {
    path: "/composables/animatable",
    component: AnimatableSection,
    meta: { label: "useAnimatable", description: "Prepare elements as optimized animation targets" },
  },
  {
    path: "/composables/raw-animatable",
    component: RawAnimatableSection,
    meta: { label: "useRawAnimatable", description: "Thin escape hatch returning the raw AnimatableObject instance" },
  },
  {
    path: "/composables/draggable",
    component: DraggableSection,
    meta: { label: "useDraggable", description: "Drag interactions with inertia and snapping" },
  },
  {
    path: "/composables/layout",
    component: LayoutSection,
    meta: { label: "useLayout", description: "FLIP-based layout transition animations" },
  },
  {
    path: "/composables/text",
    component: TextSection,
    meta: { label: "useText", description: "Split text into chars/words for staggered animations" },
  },
  {
    path: "/composables/waapi",
    component: WaapiSection,
    meta: { label: "useWaapi", description: "Web Animations API integration" },
  },
  {
    path: "/composables/scope",
    component: ScopeSection,
    meta: { label: "useScope", description: "Media-query-aware animation scopes" },
  },
  {
    path: "/composables/svg",
    component: SvgSection,
    meta: { label: "useSvg", description: "SVG morphing and motion path utilities" },
  },
  {
    path: "/composables/svg-drawable",
    component: SvgDrawableSection,
    meta: { label: "useSvgDrawable", description: "Animate SVG stroke draw with a drawable proxy" },
  },
]

export const directive_routes = [
  {
    path: "/directives/v-animate",
    component: VAnimateSection,
    meta: { label: "v-animate", description: "Declarative animation applied via template attribute" },
  },
  {
    path: "/directives/v-draggable",
    component: VDraggableSection,
    meta: { label: "v-draggable", description: "Declarative drag interaction applied via template attribute" },
  },
  {
    path: "/directives/v-svg-drawable",
    component: VSvgDrawableSection,
    meta: { label: "v-svg-drawable", description: "Prepare an SVG geometry element as a drawable stroke" },
  },
  {
    path: "/directives/v-waapi",
    component: VWaapiSection,
    meta: { label: "v-waapi", description: "Declarative WAAPI animation applied via template attribute" },
  },
  {
    path: "/directives/v-text-split",
    component: VTextSplitSection,
    meta: { label: "v-text-split", description: "Split text into chars/words/lines and animate them" },
  },
]

export const component_routes = [
  {
    path: "/components/anime-layout",
    component: AnimeLayoutSection,
    meta: { label: "AnimeLayout", description: "Container that animates its children's layout changes" },
  },
  {
    path: "/components/anime-scope",
    component: AnimeScopeSection,
    meta: { label: "AnimeScope", description: "Scope rooted on its element: selectors and defaults stay inside" },
  },
  {
    path: "/components/anime-transition",
    component: AnimeTransitionSection,
    meta: { label: "AnimeTransition", description: "Enter and leave transitions played by Anime.js" },
  },
  {
    path: "/components/anime-transition-group",
    component: AnimeTransitionGroupSection,
    meta: { label: "AnimeTransitionGroup", description: "List enter and leave transitions, staggered" },
  },
  {
    path: "/components/anime-text",
    component: AnimeTextSection,
    meta: { label: "AnimeText", description: "Splits its text, and again when the content changes" },
  },
  {
    path: "/components/anime-scroll",
    component: AnimeScrollSection,
    meta: { label: "AnimeScroll", description: "Scroll container driving the animations inside it" },
  },
  {
    path: "/components/anime-timeline",
    component: AnimeTimelineSection,
    meta: { label: "AnimeTimeline", description: "Timeline built from the items in its template" },
  },
]

export const helper_routes = [
  {
    path: "/helpers/stagger",
    component: StaggerSection,
    meta: { label: "stagger", description: "Anime.js's stagger, computed per animation" },
  },
]

export const routes = [
  { path: "/composables", component: RouteIndex, props: { title: "Composables", routes: composable_routes } },
  ...composable_routes,
  { path: "/directives", component: RouteIndex, props: { title: "Directives", routes: directive_routes } },
  ...directive_routes,
  { path: "/components", component: RouteIndex, props: { title: "Components", routes: component_routes } },
  ...component_routes,
  { path: "/helpers", component: RouteIndex, props: { title: "Helpers", routes: helper_routes } },
  ...helper_routes,
  // Pages embedded in an iframe by a section, rendered without the nav bar
  { path: "/frames/anime-scope", component: AnimeScopeResponsiveFrame, meta: { bare: true } },
  { path: "/", redirect: "/composables" },
]

export const router = createRouter({
  history: createWebHashHistory(),
  routes,
})