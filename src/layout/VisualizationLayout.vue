<template>
  <div class="vis-layout">
    <Head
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
import Head from '@/layout/components/Head.vue'
import { useVisualizationNav } from '@/composables/useVisualizationNav'

const {
  menus,
  activeKey,
  handleMenuClick,
  handleGoHome,
} = useVisualizationNav()
</script>

<style scoped>
/* 占满全屏，作为 cesium / potree 子页面的定位父级 */
.vis-layout {
  --app-header-height: 72px;
  --vis-header-height: var(--app-header-height);
  --vis-toolbar-offset: 12px;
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
