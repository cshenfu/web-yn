import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import cesium from 'vite-plugin-cesium' // 你已安装
import path from 'path'

export default defineConfig({
  // 插件
  plugins: [
    vue(),
    cesium() // Cesium 必须加
  ],

  // 路径别名（让你写 @ 就能直接指向 src）
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src')
    }
  },

  // 开发服务器优化
  server: {
    port: 3000, // 自定义端口
    open: true, // 自动打开浏览器
    cors: true, // 允许跨域
    hmr: true // 热更新（保存即刷新）
  },

  // 打包构建优化（最重要！让项目运行更快）
  build: {
    // 打包文件大小警告限制
    chunkSizeWarningLimit: 2000,

    // 资源图片/字体转 base64 的大小上限
    assetsInlineLimit: 1024 * 512,

    // JS/CSS 压缩
    minify: 'esbuild',

    // 打包分块（关键优化！）
    rollupOptions: {
      output: {
        // 按第三方库分包，避免单个 js 过大
        manualChunks: {
          vue: ['vue', 'vue-router', 'pinia'],
          elementPlus: ['element-plus'],
          echarts: ['echarts'],
          cesium: ['cesium'],
          map: ['@turf/turf', 'proj4', 'three'],
          utils: ['axios', 'lodash']
        }
      }
    }
  },

  // CSS 预处理器（Less 优化）
  css: {
    preprocessorOptions: {
      less: {
        javascriptEnabled: true,
        modifyVars: {}
      }
    }
  },

  // 提高构建速度
  optimizeDeps: {
    include: [
      'vue',
      'element-plus',
      'echarts',
      'cesium',
      '@turf/turf',
      'pinia',
      'vue-router'
    ]
  }
})