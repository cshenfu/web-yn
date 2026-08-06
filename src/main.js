import { createApp } from 'vue'
import App from './App.vue'

// 👇 1. 全局样式（你 assets 里的全局样式）
import './assets/css/global.less' 

// 👇 2. Element Plus 全局注册
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'
// 🔥 新增：引入 Element Plus 中文语言包
import zhCn from 'element-plus/dist/locale/zh-cn.mjs'

// 👇 3. Pinia 全局注册
import { createPinia } from 'pinia'

// 👇 4. 路由全局注册
import router from './router'

const app = createApp(App)

// 🔥 修改：使用 ElementPlus 并传入中文配置
app.use(ElementPlus, {
  locale: zhCn,
})
app.use(createPinia())
app.use(router)

app.mount('#app')


async function loadExternalResources() {
  // 开发是 '/'，生产打包后是 '/yn/'，由 vite.config.build.js 的 base 决定
  const BASE = import.meta.env.BASE_URL

  // 把传入的 url 拼上 BASE 前缀
  const withBase = (url) => {
      // 去掉前导 / 避免拼成 //yn/
      const clean = url.replace(/^\//, '')
      return BASE + clean
  }

  const loadJS = (url) => {
      return new Promise((resolve, reject) => {
          const script = document.createElement('script')
          script.src = withBase(url)
          script.defer = true
          script.onload = resolve
          script.onerror = reject
          document.body.appendChild(script)
      })
  }

  const loadCSS = (url) => {
      return new Promise((resolve) => {
          const link = document.createElement('link')
          link.rel = 'stylesheet'
          link.href = withBase(url)
          link.onload = resolve
          document.head.appendChild(link)
      })
  }

  try {
      await Promise.all([
          loadCSS('/build/potree/potree.css'),
          loadCSS('/libs/jquery-ui/jquery-ui.min.css'),
          loadCSS('/libs/openlayers3/ol.css'),
          loadCSS('/libs/spectrum/spectrum.css'),
          loadCSS('/libs/jstree/themes/mixed/style.css'),
          loadCSS('/libs/Cesium/Widgets/CesiumWidget/CesiumWidget.css')
      ])

      await Promise.all([
        loadJS('/libs/Cesium/Cesium.js'),
          loadJS('/js/tianditu.js'),
          loadJS('/libs/three.js/build/three.js'),
          loadJS('/libs/jquery/jquery-3.1.1.min.js'),
          loadJS('/libs/jquery-ui/jquery-ui.min.js'),
          loadJS('/libs/other/BinaryHeap.js'),
          loadJS('/libs/tween/tween.min.js'),
          loadJS('/libs/spectrum/spectrum.js'),
          loadJS('/libs/d3/d3.js'),
          loadJS('/libs/proj4/proj4.js'),
          loadJS('/libs/openlayers3/ol.js'),
          loadJS('/libs/i18next/i18next.js'),
          loadJS('/libs/jstree/jstree.js'),
          loadJS('/build/potree/potree.js'),
          loadJS('/libs/plasio/js/laslaz.js'),
          loadJS('/libs/shapefile/shapefile.js')
      ])

      console.log('✅ 所有外部资源加载完成')
  } catch (err) {
      console.error('❌ 外部资源加载失败：', err)
  }
}

loadExternalResources()