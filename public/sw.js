/* 拆到天 · Service Worker
 *
 * 策略：cache-first + 网络回填。
 * 目标只有一个 —— 第一次打开过之后，断网也能继续打卡。
 *
 * 只缓存同源 GET，B 站 iframe 之类的第三方请求一律不管，
 * 免得把别人的资源塞进自己的缓存里。
 */

const CACHE = 'split2day-v1'

self.addEventListener('install', (event) => {
  self.skipWaiting()
  event.waitUntil(
    caches.open(CACHE).then((c) =>
      c.addAll(['./', './index.html', './manifest.webmanifest', './plans/default.md', './icon.svg']).catch(() => {
        // 某个文件不在也不该让整个安装失败
      }),
    ),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys()
      await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return

  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return // 第三方资源不接管

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE)
      const hit = await cache.match(req, { ignoreSearch: false })
      if (hit) return hit
      try {
        const res = await fetch(req)
        if (res && res.ok) cache.put(req, res.clone())
        return res
      } catch {
        // 断网且没缓存 —— 导航请求退回首页，保证不白屏
        if (req.mode === 'navigate') {
          const shell = await cache.match('./index.html')
          if (shell) return shell
        }
        return new Response('离线，且这个资源没有缓存。', {
          status: 503,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        })
      }
    })(),
  )
})