<template>
  <div class="vis-layout">
    <Head
      tag-text="可视化平台"
      mode="custom"
      :menus="menus"
      :active-key="activeKey"
      @menu-click="handleMenuClick"
      @go-home="handleGoHome"
    />
    <router-view />
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import Head from '@/layout/components/Head.vue'

const router = useRouter()
const route  = useRoute()

const menus = [
  { name: '数据总览', key: 'overview' },
  { name: '道路工程', key: 'road'     },
  { name: '风机基础', key: 'fanBase'  },
  { name: '吊装平台', key: 'lifting'  },
  { name: '升压站',   key: 'booster'  },
]

// ── pageType → 菜单 key 映射（与 PAGE_TYPE_CONFIG 保持一致）──
const PAGE_TYPE_TO_MENU_KEY = {
  foundation: 'fanBase',
  lifting:    'lifting',
  booster:    'booster',
}

// 根据当前路由自动高亮菜单项
const activeKey = computed(() => {
  if (route.name === 'cesium') return 'overview'
  if (route.name === 'potree') {
    const pt = String(route.query.pageType ?? '')
    return PAGE_TYPE_TO_MENU_KEY[pt] ?? 'road'
  }
  return ''
})

const handleGoHome = () => router.push('/yn/projectManage')

// 提取需要在页面间保留的 query 参数
const sharedQuery = () => {
  const { projectId, projectName } = route.query
  const q = {}
  if (projectId)   q.projectId   = projectId
  if (projectName) q.projectName = projectName
  return q
}

const handleMenuClick = (item) => {
  if (item.key === 'overview') {
    router.push({ path: '/cesium', query: sharedQuery() })
    return
  }
  if (item.key === 'road') {
    router.push({ path: '/potree', query: sharedQuery() })
    return
  }
  if (item.key === 'fanBase') {
    router.push({ path: '/potree', query: { ...sharedQuery(), pageType: 'foundation' } })
    return
  }
  if (item.key === 'lifting') {
    router.push({ path: '/potree', query: { ...sharedQuery(), pageType: 'lifting' } })
    return
  }
  if (item.key === 'booster') {
    router.push({ path: '/potree', query: { ...sharedQuery(), pageType: 'booster' } })
    return
  }
  ElMessage({ message: '暂无数据', type: 'warning', duration: 2000 })
}
</script>

<style scoped>
/* 占满全屏，作为 cesium / potree 子页面的定位父级 */
.vis-layout {
  --app-header-height: 56px;
  --vis-header-height: var(--app-header-height);
  position: fixed;
  inset: 0;
  overflow: hidden;
}

/* 确保 Head 浮在 3D 内容上方 */
:deep(.page-head) {
  position: relative;
  z-index: 1000;
}
</style>
