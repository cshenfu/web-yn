<template>
  <div class="layout-page">
    <Head theme="light" />

    <main
      class="layout-main"
      :class="{ 'is-map-route': showSharedMap }"
      :style="{ '--map-safe-left': `${mapSafeLeft}px` }"
    >
      <CesiumMap
        v-if="mapMounted"
        v-show="showSharedMap"
        ref="cesiumMapRef"
        class="layout-map"
        height="100%"
        :data-list="mapDataList"
        :road-center-lines="mapRoadCenterLines"
        :facilities="mapFacilities"
        :selected-id="mapSelectedId"
        :show-project-info-window="route.name !== 'projectOverview'"
        :active="showSharedMap"
        @project-marker-click="onProjectMarkerClick"
        @road-center-line-click="onRoadCenterLineClick"
        @project-fan-click="onProjectFanClick"
        @project-facility-click="onProjectFacilityClick"
      />
      <div
        ref="overlayRef"
        class="layout-overlay"
        @transitionend="onOverlayTransitionEnd"
      >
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
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import Head from './components/Head.vue'
import CesiumMap from '@/components/cesiumMap/index.vue'
import {
  computeMapSidePanelInset,
  DEFAULT_MAP_SAFE_LEFT,
  isMapRouteName,
  MAP_SIDE_PANEL_SELECTOR,
  provideSharedCesiumMap,
} from '@/composables/useSharedCesiumMap'

const route = useRoute()
const cachePages = ['projectOverview', 'projectManage']
const overlayRef = ref(null)
const mapSafeLeft = ref(DEFAULT_MAP_SAFE_LEFT)

const {
  cesiumMapRef,
  mapMounted,
  mapDataList,
  mapRoadCenterLines,
  mapFacilities,
  mapSelectedId,
  ensureMapMounted,
  onProjectMarkerClick,
  onRoadCenterLineClick,
  onProjectFanClick,
  onProjectFacilityClick,
  resizeMapViewSoon,
  setMapSafeLeftSync,
} = provideSharedCesiumMap()

const showSharedMap = computed(() => isMapRouteName(route.name))

/**
 * 按当前左侧悬浮面板宽度，让地图只占右侧可视区域。
 *
 * @returns {void}
 */
function syncMapSafeLeft() {
  if (!showSharedMap.value) return
  const panel = overlayRef.value?.querySelector(MAP_SIDE_PANEL_SELECTOR)
  if (!panel) return
  mapSafeLeft.value = computeMapSidePanelInset(panel)
}

/**
 * 面板收起动画结束后再测一次，避免过渡中途宽度不准。
 *
 * @param {TransitionEvent} event CSS transition 事件
 * @returns {void}
 */
function onOverlayTransitionEnd(event) {
  const target = event.target
  if (!(target instanceof HTMLElement)) return
  if (!target.classList.contains('map-side-panel')) return
  if (event.propertyName !== 'transform') return
  resizeMapViewSoon()
}

setMapSafeLeftSync(syncMapSafeLeft)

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

onMounted(() => {
  window.addEventListener('resize', syncMapSafeLeft)
  syncMapSafeLeft()
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', syncMapSafeLeft)
  setMapSafeLeftSync(null)
})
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
  top: 0;
  right: 0;
  bottom: 0;
  left: var(--map-safe-left, 0px);
  z-index: 1;
  width: auto;
  height: auto;
  pointer-events: auto;
  transition: left 0.25s ease;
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
