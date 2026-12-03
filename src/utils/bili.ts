import type { Resource, SearchSite } from '../types/plan'

/**
 * B 站嵌入是官方支持的能力：只要 iframe，不需要 API key，也不需要登录。
 * 但约有两成视频作者关闭了「允许嵌入」，所以任何地方都必须给出新窗口兜底链接。
 */
export function biliEmbed(bvid: string): string {
  const params = new URLSearchParams({
    bvid,
    p: '1',
    autoplay: '0',
    danmaku: '0',
    high_quality: '1',
  })
  return `https://player.bilibili.com/player.html?${params.toString()}`
}

export function biliWatch(bvid: string): string {
  return `https://www.bilibili.com/video/${bvid}`
}

export function searchUrl(q: string, site: SearchSite = 'bilibili'): string {
  const kw = encodeURIComponent(q)
  switch (site) {
    case 'bilibili':
      return `https://search.bilibili.com/all?keyword=${kw}`
    case 'douyin':
      // 抖音没有公开的网页嵌入方案，只给搜索入口，不做抓取
      return `https://www.douyin.com/search/${kw}`
    default:
      return `https://www.bing.com/search?q=${kw}`
  }
}

export function resourceTitle(r: Resource): string {
  if (r.title) return r.title
  if (r.kind === 'bili') return r.bvid ?? 'B 站视频'
  if (r.kind === 'search') return `在${siteLabel(r.site)}搜索：${r.q ?? ''}`
  return r.url ?? '链接'
}

export function resourceHref(r: Resource): string {
  if (r.kind === 'bili') return biliWatch(r.bvid ?? '')
  if (r.kind === 'search') return searchUrl(r.q ?? '', r.site ?? 'bilibili')
  return r.url ?? '#'
}

export function siteLabel(site: SearchSite = 'bilibili'): string {
  if (site === 'bilibili') return 'B 站'
  if (site === 'douyin') return '抖音'
  return '网页'
}

export function resourceKindLabel(r: Resource): string {
  if (r.kind === 'bili') return '视频'
  if (r.kind === 'search') return '搜索'
  return '链接'
}