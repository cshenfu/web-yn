<template>
  <div class="vis-layout" :class="{ 'is-mobile-cloud': isMobileCloud }">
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
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import Head from '@/layout/components/Head.vue'
import { useMobileViewport } from '@/composables/useMobileViewport'
import { useVisualizationNav } from '@/composables/useVisualizationNav'

const route = useRoute()
const { isCompact } = useMobileViewport()
const isMobileCloud = computed(() => isCompact.value && route.name === 'potree')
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

@media (max-width: 768px), (max-height: 500px) {
  .is-mobile-cloud {
    --app-header-height: 56px;
    --vis-header-height: 0px;
    --vis-toolbar-offset: 8px;
  }

  .is-mobile-cloud :deep(.page-head) {
    display: none;
  }
}

/* 确保 Head 浮在 3D 内容上方 */
:deep(.page-head) {
  position: relative;
  z-index: 1000;
}
</style>
