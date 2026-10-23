<template>
  <MapAnchoredPopup
    :lng-lat="lngLat"
    :get-viewer="getViewer"
    :anchor-offset="PIN_HEIGHT"
    :title="project?.projectName || '-'"
    :status-text="getStatusText(project)"
    :status-color="getStatusColor(project?.status)"
  >
    <div class="info-row">
      <span class="info-label">项目地址：</span>
      <span class="info-value">{{ project?.address || '-' }}</span>
    </div>
    <div class="info-row">
      <span class="info-label">项目周期：</span>
      <span class="info-value">{{ formatConstructionPeriod(project) }}</span>
    </div>
    <div class="info-row">
      <span class="info-label">负责人：</span>
      <span class="info-value">{{ project?.managerName || '-' }}</span>
    </div>
    <el-button
      v-if="canShowExtraActions(project?.status)"
      type="primary"
      class="view-btn"
      @click="handleView"
    >
      <el-icon>
        <svg viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path
            fill="currentColor"
            d="M4.00329 8.98932C4.05865 9.04468 4.14972 9.04468 4.20507 8.98932L6.02293 7.17146L7.56043 8.71075C7.61579 8.7661 7.70686 8.7661 7.76222 8.71075L11.8033 4.6661C11.8586 4.61075 11.8586 4.51968 11.8033 4.46432L11.1461 3.80718C11.1193 3.78059 11.083 3.76568 11.0453 3.76568C11.0075 3.76568 10.9712 3.78059 10.9444 3.80718L7.66222 7.09289L6.12472 5.5536C6.09787 5.52702 6.06161 5.5121 6.02382 5.5121C5.98604 5.5121 5.94978 5.52702 5.92293 5.5536L3.34614 8.13039C3.31956 8.15724 3.30464 8.1935 3.30464 8.23128C3.30464 8.26907 3.31956 8.30533 3.34614 8.33218L4.00329 8.98932Z"
          />
          <path
            fill="currentColor"
            d="M14.5714 1.28571H8.21429V0.142857C8.21429 0.0642857 8.15 0 8.07143 0H7.07143C6.99286 0 6.92857 0.0642857 6.92857 0.142857V1.28571H0.571429C0.255357 1.28571 0 1.54107 0 1.85714V11.1429C0 11.4589 0.255357 11.7143 0.571429 11.7143H6.93571V12.2857L3.99286 14.2161C3.97721 14.2262 3.96373 14.2394 3.9532 14.2548C3.94266 14.2702 3.93527 14.2875 3.93145 14.3057C3.92763 14.324 3.92746 14.3428 3.93095 14.3612C3.93444 14.3795 3.94152 14.3969 3.95179 14.4125L4.49286 15.2554V15.2571C4.53572 15.3232 4.625 15.3411 4.69107 15.2982L7.57143 13.4089L10.4518 15.2982C10.5179 15.3411 10.6071 15.3232 10.65 15.2571V15.2554L11.1911 14.4125C11.2114 14.3809 11.2185 14.3426 11.2108 14.3059C11.2031 14.2691 11.1813 14.2368 11.15 14.2161L8.21429 12.2911V11.7143H14.5714C14.8875 11.7143 15.1429 11.4589 15.1429 11.1429V1.85714C15.1429 1.54107 14.8875 1.28571 14.5714 1.28571ZM13.8571 10.4286H1.28571V2.57143H13.8571V10.4286Z"
          />
        </svg>
      </el-icon>
      <span>可视化分析</span>
    </el-button>
  </MapAnchoredPopup>
</template>

<script setup>
import { computed } from 'vue'
import { canShowExtraActions } from '@/composables/useProjectActions'
import { parseProjectLngLat } from '@/utils/cesiumProjectMarkerUtils'
import { formatConstructionPeriod } from '../../projectManage/projectFormat'
import { getStatusColor, getStatusText } from '../overviewFormat'
import MapAnchoredPopup from './MapAnchoredPopup.vue'

/** 项目定位针高度，弹窗箭头对准针顶 */
const PIN_HEIGHT = 36

const props = defineProps({
  project: { type: Object, default: null },
  /** 返回当前 Cesium.Viewer，地图未就绪时返回 null */
  getViewer: { type: Function, required: true },
})

const emit = defineEmits(['action'])

const lngLat = computed(() => (props.project ? parseProjectLngLat(props.project) : null))

/**
 * 点击可视化分析。
 *
 * @returns {void}
 */
const handleView = () => {
  emit('action', { type: 'view', row: props.project })
}
</script>
