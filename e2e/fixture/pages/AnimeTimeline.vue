<script setup lang="ts">
  import { AnimeTimeline, AnimeTimelineItem } from "@lib"

  const params = { opacity: [0, 1], translateY: [20, 0], duration: 400 }
</script>

<template>
  <AnimeTimeline :options="{ delay: 300 }">
    <AnimeTimelineItem :params="params">First</AnimeTimelineItem>
    <!-- Starts after the first one: without the server state and init(), it would show its final state until then -->
    <AnimeTimelineItem data-test="target" :params="params" :style="{ color: 'red' }">Second</AnimeTimelineItem>
  </AnimeTimeline>
</template>