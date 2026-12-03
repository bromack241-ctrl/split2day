<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import { biliEmbed, biliWatch } from '../utils/bili'

const props = defineProps<{ bvid: string; title?: string }>()

const loaded = ref(false)
const warned = ref(false)
let timer: number | undefined

function reset() {
  loaded.value = false
  warned.value = false
  if (timer) window.clearTimeout(timer)
  // 官方 iframe 约两成视频会因为作者关闭嵌入而黑屏/白屏，
  // 这里给一个超时兜底提示，但绝不假装加载成功。
  timer = window.setTimeout(() => {
    if (!loaded.value) warned.value = true
  }, 3500)
}

watch(
  () => props.bvid,
  () => {
    reset()
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  if (timer) window.clearTimeout(timer)
})
</script>

<template>
  <div>
    <div class="relative w-full overflow-hidden rounded-lg bg-black" style="padding-bottom: 56.25%">
      <iframe
        :key="bvid"
        :src="biliEmbed(bvid)"
        class="absolute inset-0 h-full w-full"
        frameborder="0"
        scrolling="no"
        allowfullscreen
        referrerpolicy="no-referrer-when-downgrade"
        @load="
          () => {
            loaded = true
            warned = false
          }
        "
      />
    </div>

    <div class="mt-2 flex items-center justify-between gap-2">
      <p class="truncate text-xs text-slate-500">{{ title || bvid }}</p>
      <a
        :href="biliWatch(bvid)"
        target="_blank"
        rel="noreferrer noopener"
        class="shrink-0 text-xs text-accent hover:underline"
      >
        在 B 站打开 ↗
      </a>
    </div>

    <p v-if="warned" class="mt-2 rounded-lg bg-amber-400/10 px-3 py-2 text-xs leading-5 text-amber-200">
      这块区域一直没加载出来，通常是视频作者关闭了「允许嵌入」。
      点上面的「在 B 站打开」直接看，不影响这边打卡。
    </p>
  </div>
</template>