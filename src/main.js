import { createApp } from 'vue'
import App from './App.vue'

// 👇 1. 全局样式（你 assets 里的全局样式）
import './assets/css/global.less' 

// 👇 2. Element Plus 全局注册
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'

// 👇 3. Pinia 全局注册
import { createPinia } from 'pinia'

// 👇 4. 路由全局注册
import router from './router'

const app = createApp(App)

app.use(ElementPlus)
app.use(createPinia())
app.use(router)

app.mount('#app')


async function loadExternalResources() {
    // 封装一个异步加载 JS 的方法
    const loadJS = (url) => {
      return new Promise((resolve, reject) => {
        const script = document.createElement('script')
        script.src = url
        script.defer = true // 异步不阻塞
        script.onload = resolve
        script.onerror = reject
        document.body.appendChild(script)
      })
    }
  
    // 封装一个异步加载 CSS 的方法
    const loadCSS = (url) => {
      return new Promise((resolve) => {
        const link = document.createElement('link')
        link.rel = 'stylesheet'
        link.href = url
        link.onload = resolve
        document.head.appendChild(link)
      })
    }
  
    try {
      // ------------------------------
      // 加载 CSS（对应你原来 index.html 里的）
      // ------------------------------
      await Promise.all([
        loadCSS('/build/potree/potree.css'),
        loadCSS('/libs/jquery-ui/jquery-ui.min.css'),
        loadCSS('/libs/openlayers3/ol.css'),
        loadCSS('/libs/spectrum/spectrum.css'),
        loadCSS('/libs/jstree/themes/mixed/style.css'),
        loadCSS('/libs/Cesium/Widgets/CesiumWidget/CesiumWidget.css')
      ])
  
      // ------------------------------
      // 加载 JS（对应你原来 index.html 里的）
      // ------------------------------
      await Promise.all([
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
  
      console.log('✅ 所有外部资源（Potree / jQuery / Three / OpenLayers）加载完成！')
    } catch (err) {
      console.error('❌ 外部资源加载失败：', err)
    }
  }
  
  // 执行全局异步加载
  loadExternalResources()