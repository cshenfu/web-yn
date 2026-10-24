<template>
  <MapAnchoredPopup
    :lng-lat="task?.lngLat ?? null"
    :get-viewer="getViewer"
    :anchor-offset="task?.anchorOffset ?? 0"
    width="300px"
    :title="task?.targetName || '-'"
    :status-text="status.text"
    :status-color="status.color"
  >
    <div class="info-row">
      <span class="info-label">施工开始：</span>
      <span class="info-value">{{ task?.startDate || '-' }}</span>
    </div>
    <div class="info-row">
      <span class="info-label">施工完成：</span>
      <span class="info-value">{{ task?.endDate || '-' }}</span>
    </div>
    <div class="info-row">
      <span class="info-label">当前工序：</span>
      <span class="info-value">{{ task?.currentProcess || '-' }}</span>
    </div>
    <el-button type="primary" class="view-btn" @click="handleCompare">查看指标对比</el-button>
  </MapAnchoredPopup>
</template>

<script setup>
import { computed } from 'vue'
import { getTaskStatus } from '../overviewFormat'
import MapAnchoredPopup from './MapAnchoredPopup.vue'

const props = defineProps({
  /**
   * 道路 / 风机 / 吊装平台 / 升压站气泡窗数据，为 null 时隐藏：
   * { kind, projectId, projectName, targetName, roadType, lngLat, anchorOffset,
   *   currentProcess, startDate, endDate, loading }
   */
  task: { type: Object, default: null },
  /** 返回当前 Cesium.Viewer，地图未就绪时返回 null */
  getViewer: { type: Function, required: true },
})

const emit = defineEmits(['compare'])

const status = computed(() => getTaskStatus(props.task))

/**
 * 点击查看指标对比。
 *
 * @returns {void}
 */
const handleCompare = () => {
  emit('compare', props.task)
}
</script>
