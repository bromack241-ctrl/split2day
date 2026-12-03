<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import BiliPlayer from './BiliPlayer.vue'
import {
  bindVideo,
  boundBvid,
  closeDrawer,
  drawerInstance,
  drawerResources,
  isKeyDone,
  toggleDone,
  unbindVideo,
} from '../store/planStore'
import { formatMinutes } from '../schedule/expand'
import {
  resourceKindLabel,
  resourceTitle,
  resourceHref,
  searchUrl,
} from '../utils/bili'
import { extractBvid, isValidBvid } from '../store/bindStore'
import { renderMarkdownLite } from '../utils/markdown'

const item = computed(() => drawerInstance.value)
const activeIdx = ref(0)
const pasteInput = ref('')
const pasteErr = ref('')
const showBind = ref(false)

const resources = computed(() => drawerResources.value)
const active = computed(() => resources.value[activeIdx.value] ?? null)
const done = computed(() => (item.value ? isKeyDone(item.value.key) : false))
const bodyHtml = computed(() =>
  item.value?.task.body ? renderMarkdownLite(item.value.task.body) : '',
)
const currentBind = computed(() => (item.value ? boundBvid(item.value.task.id) : undefined))

watch(item, () => {
  activeIdx.value = 0
  pasteInput.value = ''
  pasteErr.value = ''
  showBind.value = false
})

function commitPaste() {
  const bvid = extractBvid(pasteInput.value)
  if (!bvid || !isValidBvid(bvid)) {
    pasteErr.value = '没认出 BV 号。请复制 B 站视频页地址里 BV 开头的那一段，或者直接粘贴完整链接。'
    return
  }
  if (item.value) {
    bindVideo(item.value.task.id, bvid)
    activeIdx.value = 0
    pasteInput.value = ''
    pasteErr.value = ''
    showBind.value = false
  }
}

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') closeDrawer()
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <div
    v-if="item"
    class="fixed inset-0 z-40 flex items-end bg-black/50 backdrop-blur-sm sm:items-stretch sm:justify-end"
    @click.self="closeDrawer"
  >
    <aside
      class="s2d-sheet flex h-[92dvh] w-full flex-col rounded-t-2xl border-t border-ink-700 bg-ink-900 shadow-2xl
             sm:h-full sm:max-w-[560px] sm:rounded-none sm:border-l sm:border-t-0"
    >
      <!-- 手机端下拉指示条 -->
      <div class="flex shrink-0 justify-center pt-2 sm:hidden">
        <span class="h-1 w-10 rounded-full bg-ink-600" />
      </div>

      <header class="flex shrink-0 items-start justify-between gap-3 border-b border-ink-700 px-5 py-3 sm:py-4">
        <div class="min-w-0">
          <p class="text-xs text-slate-500">
            {{ item.date }} · {{ item.at }} · {{ formatMinutes(item.estMin) }}
          </p>
          <h2 class="mt-1 text-base font-semibold leading-6 text-slate-100">{{ item.task.title }}</h2>
        </div>
        <button class="btn-ghost shrink-0 !px-2.5 !py-2" aria-label="关闭" @click="closeDrawer">
          <svg viewBox="0 0 20 20" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M5 5l10 10M15 5L5 15" stroke-linecap="round" />
          </svg>
        </button>
      </header>

      <div class="flex-1 overflow-y-auto px-5 py-4">
        <p v-if="item.task.done_when" class="mb-4 rounded-lg bg-ink-800 px-3 py-2 text-xs leading-5 text-slate-400">
          <span class="text-slate-500">完成标准 · </span>{{ item.task.done_when }}
        </p>

        <!-- 资源切换 -->
        <div v-if="resources.length" class="mb-2 flex flex-wrap gap-1.5">
          <button
            v-for="(r, i) in resources"
            :key="i"
            class="max-w-full truncate rounded-lg px-2.5 py-1 text-xs transition-colors"
            :class="
              i === activeIdx
                ? 'bg-accent text-ink-950 font-medium'
                : 'bg-ink-700 text-slate-400 hover:text-slate-200'
            "
            @click="activeIdx = i"
          >
            {{ resourceKindLabel(r) }} · {{ r.title || resourceTitle(r) }}
          </button>
        </div>

        <div v-if="active" class="mt-3">
          <BiliPlayer v-if="active.kind === 'bili' && active.bvid" :bvid="active.bvid" :title="active.title" />

          <div v-else-if="active.kind === 'search'" class="card px-4 py-4">
            <p class="text-sm text-slate-300">在 {{ active.site === 'douyin' ? '抖音' : 'B 站' }}搜索</p>
            <p class="mt-1 break-all text-sm font-medium text-sky-300">{{ active.q }}</p>
            <a
              :href="searchUrl(active.q || '', active.site ?? 'bilibili')"
              target="_blank"
              rel="noreferrer noopener"
              class="btn-solid mt-3"
            >
              打开搜索结果 ↗
            </a>
            <p class="mt-3 text-xs leading-5 text-slate-500">
              挑到一个视频后，把它页面上 BV 开头的号复制下来，用下面的「绑定视频」贴进来，
              以后打开这个任务就能在这里直接播。
            </p>
          </div>

          <div v-else class="card px-4 py-4">
            <p class="break-all text-sm text-slate-300">{{ resourceTitle(active) }}</p>
            <a
              :href="resourceHref(active)"
              target="_blank"
              rel="noreferrer noopener"
              class="btn-solid mt-3"
            >
              打开链接 ↗
            </a>
          </div>
        </div>

        <p v-else class="text-sm text-slate-500">这个任务还没有配资源。</p>

        <!-- 绑定视频 -->
        <div class="mt-4 rounded-xl border border-ink-700 bg-ink-800/50 px-4 py-3">
          <div class="flex items-center justify-between gap-2">
            <p class="text-xs font-medium text-slate-300">
              绑定视频
              <span v-if="currentBind" class="ml-1 font-normal text-emerald-400">已绑定 {{ currentBind }}</span>
            </p>
            <button v-if="currentBind" class="btn-ghost !text-[11px]" @click="unbindVideo(item.task.id)">
              解绑
            </button>
          </div>

          <div v-if="showBind || !currentBind" class="mt-2 flex gap-2">
            <input
              v-model="pasteInput"
              class="min-w-0 flex-1 rounded-lg border border-ink-600 bg-ink-950 px-2.5 py-1.5 text-xs text-slate-200 outline-none focus:border-accent"
              placeholder="粘贴 B 站链接，或 BV1xxxxxxxxx"
              @keydown.enter="commitPaste"
            />
            <button class="btn-outline !text-xs" @click="commitPaste">绑定</button>
          </div>
          <p v-if="pasteErr" class="mt-2 text-[11px] leading-5 text-rose-300">{{ pasteErr }}</p>
          <p v-else class="mt-2 text-[11px] leading-5 text-slate-500">
            绑定的视频存在本机浏览器里，不用改计划文件。想长期保留就把它写进 <code class="text-sky-300">res</code>。
          </p>
        </div>

        <div v-if="bodyHtml" class="prose-task mt-5 border-t border-ink-700 pt-3" v-html="bodyHtml" />
      </div>

      <footer
        class="flex shrink-0 items-center gap-2 border-t border-ink-700 px-5 pt-3"
        style="padding-bottom: max(0.75rem, env(safe-area-inset-bottom))"
      >
        <button
          class="flex-1 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors"
          :class="
            done
              ? 'bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
              : 'bg-accent text-ink-950 hover:bg-sky-400'
          "
          @click="toggleDone(item.key)"
        >
          {{ done ? '已完成（点一下撤销）' : '标记完成' }}
        </button>
        <button class="btn-outline !py-2.5" @click="closeDrawer">关闭</button>
      </footer>
    </aside>
  </div>
</template>