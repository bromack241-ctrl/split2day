<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { TaskInstance } from '../types/plan'
import { formatMinutes } from '../schedule/expand'
import { isKeyDone, openDrawer, toggleDone, boundBvid } from '../store/planStore'
import { renderMarkdownLite } from '../utils/markdown'

const props = defineProps<{ item: TaskInstance; phaseTitle?: string }>()

const done = computed(() => isKeyDone(props.item.key))
const showBody = ref(false)
const bodyHtml = computed(() => (props.item.task.body ? renderMarkdownLite(props.item.task.body) : ''))

watch(done, () => {
  if (done.value) showBody.value = false
})

const resCount = computed(() => {
  const fromPlan = props.item.task.res?.length ?? 0
  const bound = boundBvid(props.item.task.id) ? 1 : 0
  return fromPlan + bound
})

function onToggle() {
  toggleDone(props.item.key)
}
</script>

<template>
  <div
    class="card group px-4 py-3 transition-colors"
    :class="done ? 'border-ink-700/60 bg-ink-900/50' : 'hover:border-ink-600'"
  >
    <div class="flex items-start gap-3">
      <button
        class="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md border transition-colors"
        :class="
          done
            ? 'border-emerald-500/70 bg-emerald-500/20 text-emerald-300'
            : 'border-ink-600 text-transparent hover:border-accent'
        "
        :aria-label="done ? '标记为未完成' : '标记为完成'"
        @click="onToggle"
      >
        <svg viewBox="0 0 20 20" class="h-3.5 w-3.5" fill="none" stroke="currentColor" stroke-width="2.5">
          <path d="M4 10.5l4 4 8-9" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </button>

      <div class="min-w-0 flex-1">
        <div class="flex items-start justify-between gap-3">
          <h3
            class="text-sm font-medium leading-6"
            :class="done ? 'text-slate-500 line-through' : 'text-slate-100'"
          >
            {{ item.task.title }}
          </h3>
          <span class="shrink-0 text-xs text-slate-500">{{ item.at }}</span>
        </div>

        <div class="mt-1.5 flex flex-wrap items-center gap-1.5">
          <span class="chip">{{ formatMinutes(item.estMin) }}</span>
          <span v-if="phaseTitle" class="chip">{{ phaseTitle }}</span>
          <span v-if="item.task.repeat" class="chip">重复</span>
          <button
            v-if="resCount"
            class="chip cursor-pointer transition-colors hover:bg-accent-soft hover:text-sky-200"
            @click="openDrawer(item.key)"
          >
            <svg viewBox="0 0 20 20" class="h-3 w-3" fill="currentColor">
              <path d="M6 4l9 6-9 6V4z" />
            </svg>
            {{ resCount }} 个资源
          </button>
          <button
            v-if="item.task.body"
            class="chip cursor-pointer transition-colors hover:bg-ink-600 hover:text-slate-200"
            @click="showBody = !showBody"
          >
            {{ showBody ? '收起怎么做' : '怎么做' }}
          </button>
        </div>

        <p v-if="item.task.done_when" class="mt-2 text-xs leading-5 text-slate-500">
          <span class="text-slate-600">完成标准 · </span>{{ item.task.done_when }}
        </p>

        <div
          v-if="showBody"
          class="prose-task mt-2 border-t border-ink-700 pt-2"
          v-html="bodyHtml"
        />
      </div>
    </div>
  </div>
</template>