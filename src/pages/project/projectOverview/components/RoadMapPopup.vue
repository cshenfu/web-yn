<template>
  <MapAnchoredPopup
    :lng-lat="road?.lngLat ?? null"
    :get-viewer="getViewer"
    width="300px"
    :title="road?.roadName || '-'"
    :status-text="status.text"
    :status-color="status.color"
  >
    <div class="info-row">
      <span class="info-label">施工开始：</span>
      <span class="info-value">{{ road?.startDate || '-' }}</span>
    </div>
    <div class="info-row">
      <span class="info-label">施工完成：</span>
      <span class="info-value">{{ road?.endDate || '-' }}</span>
    </div>
    <div class="info-row">
      <span class="info-label">当前工序：</span>
      <span class="info-value">{{ road?.currentProcess || '-' }}</span>
    </div>
    <el-button type="primary" class="view-btn" @click="handleCompare">查看指标对比</el-button>
  </MapAnchoredPopup>
</template>

<script setup>
import { computed } from 'vue'
import { getRoadStatus } from '../overviewFormat'
import MapAnchoredPopup from './MapAnchoredPopup.vue'

const props = defineProps({
  /**
   * 道路气泡窗数据，为 null 时隐藏：
   * { projectId, projectName, roadName, roadType, lngLat, currentProcess, startDate, endDate, loading }
   */
  road: { type: Object, default: null },
  /** 返回当前 Cesium.Viewer，地图未就绪时返回 null */
  getViewer: { type: Function, required: true },
})

const emit = defineEmits(['compare'])

const status = computed(() => getRoadStatus(props.road))

/**
 * 点击查看指标对比。
 *
 * @returns {void}
 */
const handleCompare = () => {
  emit('compare', props.road)
}
</script>
