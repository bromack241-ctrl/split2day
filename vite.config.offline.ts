import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

/**
 * 离线单文件版专用构建。
 * 与主配置的区别只有一句：产物打成 IIFE 单包 —— 因为 file:// 打开页面时
 * 浏览器会以「opaque origin」拦掉 <script type="module">，但普通 script 不受限。
 */
export default defineConfig({
  base: './',
  plugins: [vue()],
  build: {
    outDir: 'dist-offline',
    emptyOutDir: true,
    cssCodeSplit: false,
    modulePreload: false,
    assetsInlineLimit: 100_000_000,
    reportCompressedSize: false,
    rollupOptions: {
      output: {
        format: 'iife',
        inlineDynamicImports: true,
        entryFileNames: 'app.js',
        assetFileNames: 'app.[ext]',
      },
    },
  },
})