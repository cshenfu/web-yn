<template>
  <div class="layout-page">
    <Head theme="light" />

    <main class="layout-main" :class="{ 'is-map-route': showSharedMap }">
      <TdMap
        v-if="mapMounted"
        v-show="showSharedMap"
        ref="tdMapRef"
        class="layout-map"
        height="100%"
        :data-list="mapDataList"
        :selected-id="mapSelectedId"
        @project-marker-click="onProjectMarkerClick"
      />
      <div class="layout-overlay">
        <router-view v-slot="{ Component, route }">
          <keep-alive :include="cachePages">
            <component :is="Component" :key="route.name" />
          </keep-alive>
        </router-view>
      </div>
    </main>
  </div>
</template>

<script setup>
import { computed, watch } from 'vue'
import { useRoute } from 'vue-router'
import Head from './components/Head.vue'
import TdMap from '@/pages/tdMap/index.vue'
import {
  isMapRouteName,
  provideSharedTdMap,
} from '@/composables/useSharedTdMap'

const route = useRoute()
const cachePages = ['projectManage']

const {
  tdMapRef,
  mapMounted,
  mapDataList,
  mapSelectedId,
  ensureMapMounted,
  onProjectMarkerClick,
  resizeMapViewSoon,
} = provideSharedTdMap()

const showSharedMap = computed(() => isMapRouteName(route.name))

watch(
  showSharedMap,
  (show) => {
    if (!show) return
    ensureMapMounted()
    resizeMapViewSoon()
  },
  { immediate: true },
)
</script>

<style scoped>
.layout-page {
  --app-header-height: 72px;
  width: 100%;
  min-height: 100vh;
  background: #f5f7fb;
}

.layout-main {
  position: relative;
  min-height: calc(100vh - var(--app-header-height, 56px));
}

.layout-main.is-map-route {
  height: calc(100vh - var(--app-header-height, 56px));
  overflow: hidden;
}

.layout-map {
  position: absolute;
  inset: 0;
  z-index: 1;
  width: 100%;
  height: 100%;
}

.layout-overlay {
  position: relative;
  z-index: 2;
}

.layout-main.is-map-route .layout-overlay {
  height: 100%;
  pointer-events: none;
}
</style>
