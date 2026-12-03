import { createApp } from 'vue'
import App from './App.vue'
import './style.css'

createApp(App).mount('#app')

/**
 * 注册 Service Worker，让「第一次打开过」之后断网也能用。
 * 注意：浏览器只允许在安全上下文里注册（https 或 localhost）。
 * 用 http://192.168.x.x 打开时注册会失败 —— 这是浏览器规则，不是 bug，
 * 这种情况下请用离线单文件版（split2day-offline.html）。
 */
if ('serviceWorker' in navigator) {
  const secure =
    location.protocol === 'https:' ||
    location.hostname === 'localhost' ||
    location.hostname === '127.0.0.1'

  if (secure) {
    window.addEventListener('load', () => {
      const url = `${import.meta.env.BASE_URL}sw.js`
      navigator.serviceWorker.register(url).catch(() => {
        // 注册失败不影响使用，静默跳过
      })
    })
  }
}