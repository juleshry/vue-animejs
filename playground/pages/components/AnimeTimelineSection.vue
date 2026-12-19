<script setup lang="ts">
  import { ref, useTemplateRef } from "vue"
  import { AnimeTimeline, AnimeTimelineItem, stagger } from "@lib"
  import SectionWrapper from "../../components/SectionWrapper.vue"

  const tl = useTemplateRef("tl")
  const show_subtitle = ref(true)
  const loop = ref(false)
  const items = ref([1, 2, 3])
  let next_id = 4

  const enter = { opacity: [0, 1], translateX: [-40, 0], duration: 500, ease: "outExpo" }

  function add() {
    items.value = [...items.value, next_id++]
  }

  function remove() {
    items.value = items.value.slice(0, -1)
  }

  function shuffle() {
    items.value = [...items.value].sort(() => Math.random() - 0.5)
  }
</script>

<template>
  <SectionWrapper>
    <template #title>AnimeTimeline</template>
    <AnimeTimeline ref="tl" class="stage" :options="{ loop, autoplay: false }">
      <AnimeTimelineItem as="h3" class="title" :params="enter" label="intro">
        Timeline from the template
      </AnimeTimelineItem>
      <!-- v-if in the middle: lands between the title and the boxes, not last -->
      <AnimeTimelineItem v-if="show_subtitle" as="p" :params="enter" position="-=300">
        Items play in template order, wherever they're nested
      </AnimeTimelineItem>
      <div class="row">
        <AnimeTimelineItem
          v-for="id in items"
          :key="id"
          class="box"
          :params="{ opacity: [0, 1], scale: [0, 1], duration: 400 }"
          position="-=250"
        >
          {{ id }}
        </AnimeTimelineItem>
      </div>
      <AnimeTimelineItem
        as="div"
        class="row"
        targets=".dot"
        :params="{ translateY: [-20, 0], opacity: [0, 1], duration: 300 }"
        :position="stagger(60, { start: 'intro+=200' })"
      >
        <span v-for="n in 8" :key="n" class="dot" />
      </AnimeTimelineItem>
    </AnimeTimeline>
    <div class="controls">
      <button @click="tl?.play()">Play</button>
      <button @click="tl?.pause()">Pause</button>
      <button @click="tl?.restart()">Restart</button>
      <button @click="show_subtitle = !show_subtitle">Toggle subtitle</button>
      <button @click="add">Add box</button>
      <button @click="remove">Remove box</button>
      <button @click="shuffle">Shuffle boxes</button>
      <label><input v-model="loop" type="checkbox" /> Loop</label>
    </div>
  </SectionWrapper>
</template>

<style lang="postcss" scoped>
  .stage {
    min-height: 200px;
  }

  .title {
    margin: 0;
  }

  .row {
    display: flex;
    gap: 8px;
    margin-top: 12px;
  }

  .box {
    width: 40px;
    height: 40px;
    display: grid;
    place-items: center;
    border-radius: 6px;
    background: #ff4b4b;
    color: white;
  }

  .dot {
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background: #5e5ce6;
  }

  .controls {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 16px;
  }
</style>