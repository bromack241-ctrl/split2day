import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// base: './' —— 让构建产物能直接丢到 GitHub Pages 的任意子路径下运行
export default defineConfig({
  base: './',
  plugins: [vue()],
  server: {
    // 绑 0.0.0.0 而不是 127.0.0.1：手机、平板、同一 WiFi 下的其他设备都能直接打开
    host: '0.0.0.0',
    port: 5188,
    strictPort: true,
    watch: {
      // Windows 上「写到一半的临时文件」会让文件监听直接 EBUSY，整个 dev server 崩掉。
      // 编辑器保存文件时会在同级目录建一个 xxx.tmpdir/ 再原子替换，所以必须排除掉。
      ignored: [
        /\.tmpdir/,
        /[\\/]\.[^\\/]*\.tmp$/,
        '**/scripts/**',
        '**/.verify/**',
        '**/dist/**',
        '**/dist-offline/**',
        '**/.plan-mode/**',
        '**/*.png',
      ],
    },
  },
})