<script setup lang="ts">
  import { ref, useTemplateRef } from "vue"
  import { AnimeTimeline, AnimeTimelineItem, stagger } from "@juleshry/vue-animejs"

  const tl = useTemplateRef("tl")
  const show_subtitle = ref(true)
  const tags = ref(["vue", "anime.js", "timeline"])
  let next_tag = 0

  const enter = { opacity: [0, 1], translateY: [16, 0], duration: 500, ease: "outExpo" }

  function addTag() {
    tags.value = [...tags.value, `tag ${++next_tag}`]
  }

  function shuffle() {
    tags.value = [...tags.value.slice(1), tags.value[0]]
  }
</script>

<template>
  <div class="demo">
    <AnimeTimeline ref="tl" class="demo-stage">
      <AnimeTimelineItem as="h3" class="demo-title" :params="enter" label="intro"
        >Declarative timeline</AnimeTimelineItem
      >
      <AnimeTimelineItem v-if="show_subtitle" as="p" class="demo-subtitle" :params="enter" position="-=300">
        One item per animation, in template order
      </AnimeTimelineItem>
      <AnimeTimelineItem
        as="ul"
        class="demo-tags"
        targets="li"
        :params="{ opacity: [0, 1], scale: [0.6, 1], duration: 400, ease: 'outBack' }"
        :position="stagger(80, { start: 'intro+=400' })"
      >
        <li v-for="tag in tags" :key="tag" class="demo-tag">{{ tag }}</li>
      </AnimeTimelineItem>
    </AnimeTimeline>
    <div class="demo-controls">
      <button class="demo-btn" @click="tl?.restart()">Restart</button>
      <button class="demo-btn" @click="show_subtitle = !show_subtitle">Toggle subtitle</button>
      <button class="demo-btn" @click="addTag">Add tag</button>
      <button class="demo-btn" @click="shuffle">Shuffle tags</button>
    </div>
  </div>
</template>

<style scoped>
  .demo {
    border: 1px solid var(--vp-c-divider);
    border-radius: 8px;
    padding: 24px;
    margin: 24px 0;
  }

  .demo-stage {
    min-height: 140px;
    margin-bottom: 16px;
  }

  .demo-title {
    margin: 0;
    font-size: 22px;
    font-weight: 600;
    color: var(--vp-c-text-1);
  }

  .demo-subtitle {
    margin: 4px 0 0;
    color: var(--vp-c-text-2);
  }

  .demo-tags {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    list-style: none;
    padding: 0;
    margin: 16px 0 0;
  }

  .demo-tag {
    margin: 0;
    padding: 2px 10px;
    border-radius: 999px;
    background: var(--vp-c-brand-soft);
    color: var(--vp-c-brand-1);
    font-size: 13px;
  }

  .demo-controls {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
  }

  .demo-btn {
    padding: 6px 16px;
    border-radius: 6px;
    border: 1px solid var(--vp-c-divider);
    background: var(--vp-c-bg-soft);
    color: var(--vp-c-text-1);
    font-size: 14px;
    cursor: pointer;
    transition:
      border-color 0.2s,
      background 0.2s;
  }

  .demo-btn:hover {
    border-color: var(--vp-c-brand-1);
    background: var(--vp-c-bg-mute);
  }
</style>