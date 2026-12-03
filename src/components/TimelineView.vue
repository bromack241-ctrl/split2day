<script setup lang="ts">
import { computed } from 'vue'
import { phasesProgress, store } from '../store/planStore'
import { planSpan, totalWeeks, weekIndex } from '../schedule/capacity'
import { prettyDate, todayISO } from '../utils/date'

const plan = computed(() => store.plan!)
const span = computed(() => planSpan(plan.value, store.instances))
const currentWeek = computed(() => (span.value.start ? weekIndex(span.value.start, todayISO()) : 0))
const weeks = computed(() => totalWeeks(span.value.start, span.value.end))

const phases = computed(() => phasesProgress.value)

function barWidth(ratio: number) {
  return `${Math.max(0, Math.min(100, ratio * 100))}%`
}

function daysLeft(end?: string) {
  if (!end) return null
  const ms = new Date(end + 'T23:59:59').getTime() - Date.now()
  return Math.ceil(ms / 86400000)
}
</script>

<template>
  <div class="space-y-4">
    <div class="card px-5 py-4">
      <div class="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p class="text-xs text-slate-500">计划跨度</p>
          <p class="mt-1 text-sm font-medium text-slate-200">
            {{ span.start || '—' }} → {{ span.end || '—' }}
            <span class="text-xs font-normal text-slate-500">共 {{ span.totalDays }} 天</span>
          </p>
        </div>
        <div class="text-right">
          <p class="text-xs text-slate-500">你现在在第</p>
          <p class="mt-1 text-2xl font-semibold text-accent">
            {{ Math.max(1, Math.min(currentWeek, weeks)) }}
            <span class="text-xs font-normal text-slate-500">/ {{ weeks }} 周</span>
          </p>
        </div>
      </div>
    </div>

    <div class="space-y-2">
      <div v-for="p in phases" :key="p.id" class="card px-4 py-3">
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0">
            <div class="flex items-center gap-2">
              <h3 class="text-sm font-medium text-slate-100">{{ p.title }}</h3>
              <span v-if="p.total === 0" class="chip">无任务</span>
            </div>
            <p v-if="p.goal" class="mt-1 text-xs leading-5 text-slate-500">{{ p.goal }}</p>
            <p v-if="p.start || p.end" class="mt-1 text-xs text-slate-600">
              {{ p.start || '?' }} → {{ p.end || '?' }}
              <span v-if="daysLeft(p.end) !== null" class="text-slate-500">
                （{{ (daysLeft(p.end) ?? 0) >= 0 ? `还有 ${daysLeft(p.end)} 天` : `已过 ${-(daysLeft(p.end) ?? 0)} 天` }}）
              </span>
            </p>
          </div>
          <div class="shrink-0 text-right">
            <p class="text-sm font-semibold text-slate-200">{{ Math.round(p.ratio * 100) }}%</p>
            <p class="text-xs text-slate-500">{{ p.done }}/{{ p.total }}</p>
          </div>
        </div>
        <div class="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-ink-700">
          <div
            class="h-full rounded-full bg-accent transition-all"
            :style="{ width: barWidth(p.ratio) }"
          />
        </div>
      </div>
    </div>

    <p class="text-center text-xs text-slate-600">
      今天是 {{ prettyDate(todayISO()) }}
    </p>
  </div>
</template>