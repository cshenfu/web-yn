import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import path from 'path'
import cesium from 'vite-plugin-cesium'
import { viteStaticCopy } from 'vite-plugin-static-copy'
import { nodePolyfills } from 'vite-plugin-node-polyfills'

const CESIUM_ASSETS_DIR = 'cesium-assets'

const cesiumDevPlugin = {
  ...cesium({ cesiumBaseUrl: `${CESIUM_ASSETS_DIR}/` }),
  apply: 'serve',
}

const cesiumCopyPlugins = viteStaticCopy({
  targets: [
    { src: 'node_modules/cesium/Build/Cesium/Workers', dest: CESIUM_ASSETS_DIR },
    { src: 'node_modules/cesium/Build/Cesium/ThirdParty', dest: CESIUM_ASSETS_DIR },
    { src: 'node_modules/cesium/Build/Cesium/Assets', dest: CESIUM_ASSETS_DIR },
    { src: 'node_modules/cesium/Build/Cesium/Widgets', dest: CESIUM_ASSETS_DIR },
  ],
})

const cesiumBuildCopyPlugins = (
  Array.isArray(cesiumCopyPlugins) ? cesiumCopyPlugins : [cesiumCopyPlugins]
).filter((plugin) => plugin.apply === 'build' || plugin.name?.includes(':build'))

export default defineConfig({
  define: {
    CESIUM_BASE_URL: JSON.stringify(`/${CESIUM_ASSETS_DIR}/`),
  },

  plugins: [
    vue(),
    cesiumDevPlugin,
    ...cesiumBuildCopyPlugins,
    nodePolyfills({
      include: ['.debuglog', 'util', 'stream', 'crypto', 'buffer', 'path', 'events'],
      globals: {
        process: true,
        Buffer: true,
        global: true
      },
      protocolImports: true
    })
  ],

  // 路径别名（让你写 @ 就能直接指向 src）
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
      // 修复.debuglog 找不到核心报错
      '.debuglog': 'util',
      // aws-sdk v3 指定浏览器运行时，不走node环境
      './runtimeConfig': './runtimeConfig.browser'
    }
  },

  // 开发服务器优化
  server: {
    port: 3000, // 自定义端口
    open: true, // 自动打开浏览器
    cors: true, // 允许跨域
    hmr: true, // 热更新（保存即刷新）
    strictPort: true,
    proxy: {
      // 匹配 /clouds 开头的资源
      '/clouds': {
        target: 'http://localhost:5050',
        changeOrigin: true,
        // 不需要rewrite！路径原样转发
        // 请求 /clouds/top/cloud.js → 转发 http://localhost:5050/clouds/top/cloud.js
      }
    }
  },

  // 打包构建优化（最重要！让项目运行更快）
  build: {
    chunkSizeWarningLimit: 2000,
    assetsInlineLimit: 1024 * 512,
    minify: 'esbuild',

    rollupOptions: {
        // 清空external，防止把node模块外部化
        external: [],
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
                // 把aws相关单独分包，减少主包体积
                if(id.includes('@aws-sdk')) return 'aws-sdk';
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
      'vue-router',
      // 新增预构建aws s3包
      '@aws-sdk/client-s3',
      '@aws-sdk/lib-storage'
    ]
  }
})