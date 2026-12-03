<script setup lang="ts">
import { ref } from 'vue'
import { importPlanText, resetToDefault, store } from '../store/planStore'

const emit = defineEmits<{ close: []; done: [] }>()

const text = ref('')
const fileName = ref('')
const err = ref('')
const busy = ref(false)
const dragging = ref(false)

function readFile(file: File) {
  err.value = ''
  fileName.value = file.name
  const reader = new FileReader()
  reader.onload = () => {
    text.value = String(reader.result ?? '')
  }
  reader.onerror = () => {
    err.value = '读文件失败，换个浏览器试试。'
  }
  reader.readAsText(file, 'utf-8')
}

function onPick(e: Event) {
  const f = (e.target as HTMLInputElement).files?.[0]
  if (f) readFile(f)
}

function onDrop(e: DragEvent) {
  dragging.value = false
  const f = e.dataTransfer?.files?.[0]
  if (f) readFile(f)
}

async function submit() {
  if (!text.value.trim()) {
    err.value = '还没选文件。'
    return
  }
  busy.value = true
  err.value = ''
  const ok = await importPlanText(text.value, fileName.value || '我的计划.md')
  busy.value = false
  if (ok) emit('done')
  else err.value = store.error
}

async function useDefault() {
  busy.value = true
  await resetToDefault()
  busy.value = false
  emit('done')
}
</script>

<template>
  <div class="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" @click.self="emit('close')">
    <div class="w-full max-w-2xl rounded-xl border border-ink-700 bg-ink-900 shadow-2xl">
      <header class="flex items-center justify-between border-b border-ink-700 px-5 py-4">
        <h2 class="text-base font-semibold text-slate-100">导入计划</h2>
        <button class="btn-ghost !px-2" @click="emit('close')">
          <svg viewBox="0 0 20 20" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M5 5l10 10M15 5L5 15" stroke-linecap="round" />
          </svg>
        </button>
      </header>

      <div class="space-y-3 px-5 py-4">
        <div
          class="rounded-xl border-2 border-dashed px-5 py-8 text-center transition-colors"
          :class="dragging ? 'border-accent bg-accent-soft/20' : 'border-ink-600'"
          @dragover.prevent="dragging = true"
          @dragleave="dragging = false"
          @drop.prevent="onDrop"
        >
          <p class="text-sm text-slate-300">把一个 <code class="text-sky-300">.md</code> 计划文件拖进来</p>
          <p class="mt-1 text-xs text-slate-500">或者</p>
          <label class="btn-outline mt-2 cursor-pointer">
            选择文件
            <input type="file" accept=".md,.markdown,.txt" class="hidden" @change="onPick" />
          </label>
          <p v-if="fileName" class="mt-3 text-xs text-emerald-400">已读取：{{ fileName }}</p>
        </div>

        <details class="text-xs text-slate-500">
          <summary class="cursor-pointer hover:text-slate-300">或者直接粘贴内容</summary>
          <textarea
            v-model="text"
            rows="8"
            spellcheck="false"
            class="mt-2 w-full rounded-lg border border-ink-600 bg-ink-950 p-3 font-mono text-xs text-slate-300 outline-none focus:border-accent"
            placeholder="---&#10;title: 我的计划&#10;tasks:&#10;  - { id: t1, title: 读书, date: 2026-12-05 }&#10;---"
          />
        </details>

        <p v-if="err" class="whitespace-pre-wrap rounded-lg bg-rose-500/10 px-3 py-2 text-xs leading-6 text-rose-300">
          {{ err }}
        </p>

        <p class="text-xs leading-5 text-slate-600">
          计划格式说明见 <code class="text-slate-400">docs/format.md</code>。导入后只保存在你自己的浏览器里，不会上传到任何服务器。
        </p>
      </div>

      <footer class="flex items-center justify-between gap-2 border-t border-ink-700 px-5 py-3">
        <button class="btn-ghost !text-xs" :disabled="busy" @click="useDefault">换成起始模板</button>
        <div class="flex gap-2">
          <button class="btn-outline" @click="emit('close')">取消</button>
          <button class="btn-solid" :disabled="busy || !text.trim()" @click="submit">
            {{ busy ? '导入中…' : '导入' }}
          </button>
        </div>
      </footer>
    </div>
  </div>
</template>