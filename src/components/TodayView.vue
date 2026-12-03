<script setup lang="ts">
import { computed } from 'vue'
import CapacityBar from './CapacityBar.vue'
import TaskCard from './TaskCard.vue'
import { store, todayInstances, setSelectedDate, isKeyDone } from '../store/planStore'
import { addDays, prettyDate, todayISO } from '../utils/date'
import { formatMinutes } from '../schedule/expand'

const plan = computed(() => store.plan!)
const items = computed(() => todayInstances.value)
const date = computed(() => store.selectedDate)
const totalMin = computed(() => items.value.reduce((s, i) => s + i.estMin, 0))
const doneCount = computed(() => items.value.filter((i) => isKeyDone(i.key)).length)

const phaseTitle = (id?: string) => plan.value.phases.find((p) => p.id === id)?.title

const phaseGoal = computed(() => {
  const ids = new Set(items.value.map((i) => i.task.phase).filter(Boolean))
  if (ids.size !== 1) return ''
  const p = plan.value.phases.find((x) => x.id === [...ids][0])
  return p?.goal ?? ''
})

const isToday = computed(() => date.value === todayISO())
const hasAnyTask = computed(() => store.instances.length > 0)
const nextTaskDate = computed(() => {
  const next = store.instances.find((i) => i.date > date.value)
  return next?.date ?? ''
})
</script>

<template>
  <div class="space-y-4">
    <!-- 日期导航 -->
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex items-center gap-1">
        <button class="btn-ghost !px-2" aria-label="前一天" @click="setSelectedDate(addDays(date, -1))">
          <svg viewBox="0 0 20 20" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M12 4l-6 6 6 6" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </button>
        <div class="min-w-[6.5rem] text-center">
          <div class="text-sm font-semibold text-slate-100">
            {{ isToday ? '今天' : prettyDate(date) }}
          </div>
          <div v-if="isToday" class="text-xs text-slate-500">{{ prettyDate(date) }}</div>
        </div>
        <button class="btn-ghost !px-2" aria-label="后一天" @click="setSelectedDate(addDays(date, 1))">
          <svg viewBox="0 0 20 20" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M8 4l6 6-6 6" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </button>
      </div>

      <div class="flex items-center gap-1.5">
        <input
          type="date"
          :value="date"
          class="max-w-[8.5rem] rounded-lg border border-ink-600 bg-ink-800 px-2 py-1 text-xs text-slate-300 outline-none focus:border-accent"
          @change="setSelectedDate(($event.target as HTMLInputElement).value)"
        />
        <button v-if="!isToday" class="btn-outline !px-2 !text-xs" @click="setSelectedDate(todayISO())">
          回到今天
        </button>
      </div>
    </div>

    <!-- 概况 -->
    <div class="flex items-end justify-between gap-3">
      <div class="flex items-baseline gap-2">
        <span class="text-2xl font-semibold text-slate-100">{{ items.length }}</span>
        <span class="text-xs text-slate-500">项任务</span>
        <span class="text-xs text-slate-600">·</span>
        <span class="text-xs text-slate-400">{{ formatMinutes(totalMin) }}</span>
        <span class="text-xs text-slate-600">·</span>
        <span class="text-xs" :class="doneCount === items.length && items.length ? 'text-emerald-400' : 'text-slate-400'">
          已完成 {{ doneCount }}/{{ items.length }}
        </span>
      </div>
    </div>

    <p v-if="phaseGoal" class="rounded-lg border border-accent/20 bg-accent-soft/30 px-3 py-2 text-xs leading-5 text-sky-200">
      阶段目标 · {{ phaseGoal }}
    </p>

    <CapacityBar :plan="plan" :instances="store.instances" :date="date" />

    <!-- 任务列表 -->
    <div v-if="items.length" class="space-y-2">
      <TaskCard v-for="it in items" :key="it.key" :item="it" :phase-title="phaseTitle(it.task.phase)" />
    </div>

    <div v-else class="card px-5 py-10 text-center">
      <p class="text-sm text-slate-400">这一天没有安排任务。</p>
      <p v-if="nextTaskDate" class="mt-2 text-xs text-slate-500">
        下一次有任务的日子是 {{ nextTaskDate }}。
        <button class="text-accent hover:underline" @click="setSelectedDate(nextTaskDate)">去看看</button>
      </p>
      <p v-else-if="!hasAnyTask" class="mt-2 text-xs text-slate-500">
        这份计划里还没有任何任务。
      </p>
    </div>

    <p v-if="isToday && items.length && doneCount === items.length" class="text-center text-xs text-emerald-400">
      今天的都做完了。剩下的时间用来休息，别加码。
    </p>
  </div>
</template>