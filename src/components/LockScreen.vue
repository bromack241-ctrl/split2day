<script setup lang="ts">
import { computed, ref } from 'vue'
import { serverLogin, serverRegister, setupPassword, store, unlock } from '../store/planStore'
import { cryptoAvailable } from '../store/vault'

const password = ref('')
const confirm = ref('')
const username = ref('')
const busy = ref(false)
const err = ref('')
const registerMode = ref(false)

const isServer = computed(() => store.authMode === 'server')
const isSetup = computed(() => !isServer.value && store.mode === 'setup')
const supported = computed(() => cryptoAvailable())

const canSubmit = computed(() => {
  if (busy.value) return false
  if (isServer.value) return username.value.trim().length >= 2 && password.value.length >= 4
  return password.value.length >= 4
})

async function submit() {
  err.value = ''
  if (busy.value) return

  if (!isServer.value) {
    if (isSetup.value) {
      if (password.value.length < 4) {
        err.value = '密码至少 4 位。'
        return
      }
      if (password.value !== confirm.value) {
        err.value = '两次输入的密码不一样。'
        return
      }
    } else if (!password.value) {
      err.value = '请输入密码。'
      return
    }
  }

  busy.value = true
  try {
    if (isServer.value) {
      if (registerMode.value) await serverRegister(username.value.trim(), password.value)
      else await serverLogin(username.value.trim(), password.value)
    } else if (isSetup.value) {
      await setupPassword(password.value)
    } else {
      await unlock(password.value)
    }
    password.value = ''
    confirm.value = ''
  } catch (e) {
    err.value = e instanceof Error ? e.message : String(e)
  } finally {
    busy.value = false
  }
}

function toggleMode() {
  registerMode.value = !registerMode.value
  err.value = ''
}

function onKey(e: KeyboardEvent) {
  if (e.key === 'Enter') void submit()
}
</script>

<template>
  <div class="flex min-h-[100dvh] items-center justify-center px-5 py-10">
    <div class="w-full max-w-sm">
      <div class="mb-8 text-center">
        <div class="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-accent text-2xl font-bold text-ink-950">
          拆
        </div>
        <h1 class="mt-4 text-lg font-semibold text-slate-100">拆到天</h1>
        <p class="mt-1 text-xs text-slate-500">
          {{
            isServer
              ? registerMode
                ? '注册一个账号，计划会存在服务器上'
                : '用你的账号登录'
              : isSetup
                ? '先给你的计划设一个密码'
                : '输入密码解锁'
          }}
        </p>
      </div>

      <form class="space-y-3" @submit.prevent="submit">
        <div v-if="isServer">
          <input
            v-model="username"
            type="text"
            autocomplete="username"
            placeholder="用户名"
            class="w-full rounded-lg border border-ink-600 bg-ink-900 px-3 py-2.5 text-sm text-slate-200 outline-none transition-colors focus:border-accent"
            @keydown="onKey"
          />
        </div>

        <div>
          <input
            v-model="password"
            type="password"
            :autocomplete="registerMode ? 'new-password' : 'current-password'"
            :placeholder="isSetup || (isServer && registerMode) ? '设置密码（至少 4 位）' : '密码'"
            class="w-full rounded-lg border border-ink-600 bg-ink-900 px-3 py-2.5 text-sm text-slate-200 outline-none transition-colors focus:border-accent"
            @keydown="onKey"
          />
        </div>

        <div v-if="isSetup">
          <input
            v-model="confirm"
            type="password"
            autocomplete="new-password"
            placeholder="再输一次"
            class="w-full rounded-lg border border-ink-600 bg-ink-900 px-3 py-2.5 text-sm text-slate-200 outline-none transition-colors focus:border-accent"
            @keydown="onKey"
          />
        </div>

        <button
          type="submit"
          class="w-full rounded-lg bg-accent px-3 py-2.5 text-sm font-medium text-ink-950 transition-colors hover:bg-sky-400 disabled:opacity-40"
          :disabled="!canSubmit"
        >
          {{
            busy
              ? '处理中…'
              : isServer
                ? registerMode
                  ? '注册并进入'
                  : '登录'
                : isSetup
                  ? '设置并进入'
                  : '解锁'
          }}
        </button>

        <p v-if="err" class="rounded-lg bg-rose-500/10 px-3 py-2 text-xs leading-5 text-rose-300">
          {{ err }}
        </p>

        <div v-if="isServer" class="pt-1 text-center">
          <button type="button" class="text-xs text-slate-500 hover:text-accent" @click="toggleMode">
            {{ registerMode ? '已经有账号了？去登录' : '还没有账号？注册一个' }}
          </button>
        </div>
      </form>

      <p v-if="!isServer && !supported" class="mt-4 rounded-lg bg-amber-400/10 px-3 py-2 text-xs leading-5 text-amber-200">
        当前浏览器环境不支持加密（Web Crypto 不可用），可能是通过 file:// 打开或浏览器太旧。
        换个浏览器打开，或用离线单文件版。
      </p>

      <div class="mt-8 space-y-2 text-center text-[11px] leading-5 text-slate-600">
        <p v-if="isServer">
          账号存在这台服务器上，换设备用同一个账号登录就能看到同一份计划。
        </p>
        <template v-else>
          <p>密码只用来加解密你这台设备上的计划，不会发送到任何地方，也没有人、包括服务器，能帮你找回。</p>
          <p v-if="isSetup">设置好之后，别人打开这个网址只会看到这个页面。</p>
        </template>
      </div>
    </div>
  </div>
</template>