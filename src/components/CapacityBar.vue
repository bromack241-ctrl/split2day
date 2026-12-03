<script setup lang="ts">
import { computed } from 'vue'
import type { Plan, TaskInstance } from '../types/plan'
import { weekLoad } from '../schedule/capacity'
import { formatMinutes } from '../schedule/expand'

const props = defineProps<{
  plan: Plan
  instances: TaskInstance[]
  date: string
}>()

const load = computed(() => weekLoad(props.plan, props.instances, props.date))

const barClass = computed(() => {
  if (load.value.level === 'over') return 'bg-rose-500'
  if (load.value.level === 'tight') return 'bg-amber-400'
  return 'bg-emerald-400'
})

const width = computed(() => `${Math.max(2, Math.min(100, load.value.ratio * 100))}%`)

const message = computed(() => {
  const l = load.value
  if (l.level === 'over') {
    return `本周排了 ${l.hours.toFixed(1)} 小时，但你设定的容量是 ${l.capacityHours} 小时——超出 ${Math.round(
      (l.ratio - 1) * 100,
    )}%。排不下的计划等于没有计划，砍掉一点。`
  }
  if (l.level === 'tight') {
    return `本周接近排满（${l.hours.toFixed(1)} / ${l.capacityHours} 小时），留点缓冲给意外。`
  }
  return `本周 ${l.hours.toFixed(1)} / ${l.capacityHours} 小时，还留有 ${
    l.capacityHours - l.hours > 0 ? (l.capacityHours - l.hours).toFixed(1) : '0'
  } 小时余量。`
})
</script>

<template>
  <div class="card px-4 py-3">
    <div class="flex items-baseline justify-between gap-3">
      <div class="flex items-baseline gap-2">
        <span class="text-xs text-slate-500">本周负荷</span>
        <span class="text-sm font-semibold text-slate-200">
          {{ load.hours.toFixed(1) }}
          <span class="text-xs font-normal text-slate-500">/ {{ load.capacityHours }} 小时</span>
        </span>
        <span class="text-xs text-slate-600">
          共 {{ formatMinutes(load.minutes) }}
        </span>
      </div>
      <span
        v-if="load.level === 'over'"
        class="rounded-md bg-rose-500/15 px-2 py-0.5 text-xs font-medium text-rose-300"
      >
        超载
      </span>
      <span
        v-else-if="load.level === 'tight'"
        class="rounded-md bg-amber-400/15 px-2 py-0.5 text-xs font-medium text-amber-300"
      >
        排满
      </span>
    </div>

    <div class="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-ink-700">
      <div class="h-full rounded-full transition-all" :class="barClass" :style="{ width }" />
    </div>

    <p class="mt-2 text-xs leading-5 text-slate-500">{{ message }}</p>
  </div>
</template>