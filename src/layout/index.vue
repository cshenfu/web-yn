<template>
  <div class="layout-page">
    <Head theme="light" />

    <main class="layout-main" :class="{ 'is-map-route': showSharedMap }">
      <CesiumMap
        v-if="mapMounted"
        v-show="showSharedMap"
        ref="cesiumMapRef"
        class="layout-map"
        height="100%"
        :data-list="mapDataList"
        :selected-id="mapSelectedId"
        :show-project-info-window="route.name !== 'projectOverview'"
        :active="showSharedMap"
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
import CesiumMap from '@/components/cesiumMap/index.vue'
import { isMapRouteName, provideSharedCesiumMap } from '@/composables/useSharedCesiumMap'

const route = useRoute()
const cachePages = ['projectOverview', 'projectManage']

const {
  cesiumMapRef,
  mapMounted,
  mapDataList,
  mapSelectedId,
  ensureMapMounted,
  onProjectMarkerClick,
  resizeMapViewSoon,
} = provideSharedCesiumMap()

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

watch(
  () => route.name,
  () => {
    if (!showSharedMap.value) return
    resizeMapViewSoon()
  },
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
  overflow: clip;
}

.layout-map {
  position: absolute;
  inset: 0;
  z-index: 1;
  width: auto;
  height: auto;
  pointer-events: auto;
}

.layout-overlay {
  position: relative;
  z-index: 2;
}

.layout-main.is-map-route .layout-overlay {
  position: absolute;
  inset: 0;
  overflow: clip;
  pointer-events: none;
}
</style>
