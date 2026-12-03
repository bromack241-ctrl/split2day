<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import TodayView from './components/TodayView.vue'
import TimelineView from './components/TimelineView.vue'
import ResourceDrawer from './components/ResourceDrawer.vue'
import ImportDialog from './components/ImportDialog.vue'
import LockScreen from './components/LockScreen.vue'
import {
  bootstrap,
  drawerOpen,
  lockNow,
  progress,
  showImport,
  store,
  exportBackup,
} from './store/planStore'
import { downloadICS } from './utils/ics'
import { todayISO } from './utils/date'

const tab = ref<'today' | 'timeline'>('today')
const backupMsg = ref('')

// 模板里不直接用 import 进来的 ref / computed，包一层，避免自动解包带来的歧义
const drawerVisible = computed(() => drawerOpen.value)
const importVisible = computed(() => showImport.value)
const prog = computed(() => progress.value)

const plan = computed(() => store.plan)
const title = computed(() => plan.value?.title ?? '拆到天')
const locked = computed(() => store.mode === 'setup' || store.mode === 'locked')
const unlocked = computed(() => store.mode === 'unlocked')

function openImport() {
  showImport.value = true
}
function closeImport() {
  showImport.value = false
}

onMounted(() => {
  void bootstrap()
})

function onExportICS() {
  if (!store.plan) return
  downloadICS(store.plan, store.instances)
}

function onExportBackup() {
  const data = exportBackup()
  const blob = new Blob([data], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `split2day-backup-${todayISO()}.json`
  a.click()
  URL.revokeObjectURL(url)
  backupMsg.value = '备份已下载'
  setTimeout(() => (backupMsg.value = ''), 2000)
}
</script>

<template>
  <!-- 锁屏 / 首次设置密码：这个界面看不到任何计划内容 -->
  <LockScreen v-if="store.ready && locked" />

  <!-- 启动中：什么都不显示，避免闪一下内容 -->
  <div v-else-if="!store.ready" class="min-h-[100dvh]" />

  <div v-else class="mx-auto flex min-h-full max-w-3xl flex-col px-4 pb-16 pt-6 sm:px-6">
    <!-- 顶栏 -->
    <header class="mb-5">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div class="min-w-0">
          <div class="flex items-center gap-2">
            <span class="rounded-md bg-accent px-1.5 py-0.5 text-[11px] font-bold text-ink-950">拆</span>
            <span class="text-xs text-slate-500">split2day</span>
          </div>
          <h1 class="mt-2 truncate text-lg font-semibold text-slate-100">{{ title }}</h1>
          <p class="mt-0.5 text-xs text-slate-500">
            {{ store.sourceName || '加载中…' }}
            <template v-if="prog.streak > 0">
              · <span class="text-amber-400">连续 {{ prog.streak }} 天</span>
            </template>
            <template v-if="prog.total > 0">
              · 总进度 {{ Math.round(prog.ratio * 100) }}%
            </template>
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-1.5">
          <button class="btn-ghost !text-xs" @click="openImport">导入计划</button>
          <button class="btn-ghost !text-xs" @click="onExportICS" title="导入手机日历，到点会响">
            导出日历
          </button>
          <button class="btn-ghost !text-xs" @click="onExportBackup">备份</button>
          <button
            v-if="unlocked"
            class="btn-ghost !text-xs"
            :title="store.authMode === 'server' ? '退出登录' : '清空内存里的计划，回到锁屏'"
            @click="lockNow"
          >
            {{ store.authMode === 'server' ? '退出' : '锁定' }}
          </button>
        </div>
      </div>

      <!-- 全局进度条 -->
      <div v-if="prog.total > 0" class="mt-3 h-1 w-full overflow-hidden rounded-full bg-ink-800">
        <div
          class="h-full rounded-full bg-gradient-to-r from-accent to-sky-300 transition-all"
          :style="{ width: `${Math.max(1, prog.ratio * 100)}%` }"
        />
      </div>

      <p v-if="backupMsg" class="mt-2 text-xs text-emerald-400">{{ backupMsg }}</p>
    </header>

    <!-- 出错 -->
    <div
      v-if="store.error"
      class="mb-4 whitespace-pre-wrap rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs leading-6 text-rose-200"
    >
      {{ store.error }}
    </div>

    <!-- 标签 -->
    <nav class="mb-4 flex gap-1 rounded-lg bg-ink-900 p-1">
      <button
        class="flex-1 rounded-md px-3 py-1.5 text-sm transition-colors"
        :class="tab === 'today' ? 'bg-ink-700 text-slate-100 font-medium' : 'text-slate-500 hover:text-slate-300'"
        @click="tab = 'today'"
      >
        今天
      </button>
      <button
        class="flex-1 rounded-md px-3 py-1.5 text-sm transition-colors"
        :class="tab === 'timeline' ? 'bg-ink-700 text-slate-100 font-medium' : 'text-slate-500 hover:text-slate-300'"
        @click="tab = 'timeline'"
      >
        时间轴
      </button>
    </nav>

    <!-- 主体 -->
    <main class="flex-1">
      <template v-if="store.plan">
        <TodayView v-if="tab === 'today'" />
        <TimelineView v-else />
      </template>
    </main>

    <footer class="mt-10 text-center text-xs leading-6 text-slate-600">
      <p>所有数据只存在你自己的浏览器里 · 换设备用「备份」导出，再导入</p>
      <p class="mt-1">
        计划格式见
        <a class="text-slate-400 hover:text-accent" href="./docs/format.md" target="_blank" rel="noreferrer">
          docs/format.md
        </a>
      </p>
    </footer>

    <ResourceDrawer v-if="drawerVisible" />
    <ImportDialog v-if="importVisible" @close="closeImport" @done="closeImport" />
  </div>
</template>