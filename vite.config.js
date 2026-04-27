import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import path from 'path'

export default defineConfig({
  // 插件
  plugins: [
    vue(),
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
    chunkSizeWarningLimit: 2000,
    assetsInlineLimit: 1024 * 512,
    minify: 'esbuild',

    rollupOptions: {
        output: {
            // 👇 Rolldown / Vite 8 必须用函数写法
            manualChunks(id) {
                if (!id.includes('node_modules')) return;

                if (id.includes('vue-router') || id.includes('/pinia/') || /node_modules\/vue\//.test(id)) {
                    return 'vue';
                }
                if (id.includes('element-plus')) return 'elementPlus';
                if (id.includes('echarts')) return 'echarts';
                if (id.includes('cesium')) return 'cesium';
                if (id.includes('@turf') || id.includes('proj4') || id.includes('three')) {
                    return 'map';
                }
                if (id.includes('axios') || id.includes('lodash')) return 'utils';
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