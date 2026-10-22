<template>
    <div v-if="visible" class="sp-panel">
  
      <!-- 顶部：对比指标 -->
      <div class="sp-panel__header">
        <span class="sp-panel__header-label">对比指标</span>
        <span class="sp-panel__header-value">{{ indicatorName }}</span>
      </div>
  
      <!-- 表格 -->
      <div class="sp-panel__table-wrap">
        <div class="sp-table-head">
          <span class="sp-th sp-th--point">采样点</span>
          <span class="sp-th sp-th--status">状态</span>
        </div>
        <div class="sp-table-body">
          <div
            v-for="(feature, idx) in features"
            :key="idx"
            class="sp-table-row"
            :class="{ 'sp-table-row--active': activeIdx === idx }"
            @click="handleRowClick(feature, idx)"
          >
            <span class="sp-td sp-td--point">#{{ feature.properties?.surveypointName ?? feature.surveypointName }}</span>
            <span class="sp-td sp-td--status">
              <span
                class="sp-dot"
                :style="{ background: isPass(feature.properties?.surveypointStatus ?? feature.surveypointStatus) ? '#22C55E' : '#EF4444' }"
              ></span>
            </span>
          </div>
        </div>
      </div>
  
    </div>
  </template>
  
  <script setup>
  import { ref, computed, watch } from 'vue'
  
  const props = defineProps({
    visible:             { type: Boolean, default: false },
    indicator:           { type: String,  default: '' },
    comparisonIndicator: { type: Object,  default: null },
    features:            { type: Array,   default: () => [] },
  })
  
  const emit = defineEmits(['row-click'])
  
  const META = {
    road_width:             { name: '道路宽度' },
    road_thickness:         { name: '厚度'     },
    longitudinal_elevation: { name: '纵断高程' },
  }
  
  const indicatorName = computed(() => META[props.indicator]?.name ?? props.indicator)
  const isPass = (status) => status === '合格' || status === '通过'
  
  const activeIdx = ref(null)
  
  const handleRowClick = (feature, idx) => {
    if (activeIdx.value === idx) {
      activeIdx.value = null
      emit('row-click', null)
      return
    }
    activeIdx.value = idx
    emit('row-click', feature)
  }
  
  watch(() => props.indicator, () => { activeIdx.value = null })
  watch(() => props.visible,   (v) => { if (!v) activeIdx.value = null })
  </script>
  
  <style scoped>
  .sp-panel {
    position: absolute;
    top: calc(var(--vis-header-height, 56px) + 60px);
    left: 16px;
    width: 180px;
    background: linear-gradient(180deg, #F2F9FF 0%, rgba(242, 249, 255, 0.8) 100%);
    border: 0;
    border-top: 1px solid rgba(255, 255, 255, 0.85);
    border-radius: 4px;
    backdrop-filter: blur(4px);
    -webkit-backdrop-filter: blur(4px);
    color: #081422;
    font-family: 'PingFang SC', 'PingFangSC', 'Microsoft YaHei', sans-serif;
    font-size: 12px;
    z-index: 100;
    display: flex;
    flex-direction: column;
    max-height: calc(100vh - 200px);
    overflow: hidden;
  }
  .sp-panel__header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 10px 14px 8px;
    border-bottom: 1px solid rgba(8, 20, 34, 0.08);
    flex-shrink: 0;
  }
  .sp-panel__header-label { color: #80868D; font-size: 12px; }
  .sp-panel__header-value { color: #26292E; font-weight: 600; font-size: 13px; }
  
  .sp-panel__table-wrap { display: flex; flex-direction: column; overflow: hidden; flex: 1; }
  .sp-table-head {
    display: flex;
    padding: 6px 14px;
    border-bottom: 1px solid rgba(8, 20, 34, 0.08);
    flex-shrink: 0;
  }
  .sp-th { color: #80868D; font-size: 12px; font-weight: 400; }
  .sp-th--point  { flex: 1; }
  .sp-th--status { width: 40px; text-align: center; }
  
  .sp-table-body { overflow-y: auto; flex: 1; }
  .sp-table-body::-webkit-scrollbar       { width: 4px; }
  .sp-table-body::-webkit-scrollbar-track { background: transparent; }
  .sp-table-body::-webkit-scrollbar-thumb { background: rgba(99,179,237,0.3); border-radius: 2px; }
  
  .sp-table-row {
    display: flex;
    align-items: center;
    padding: 7px 14px;
    cursor: pointer;
    transition: background 0.15s;
    border-bottom: 1px solid #EEF0F4;
  }
  .sp-table-row:hover   { background: #F2F6FC; }
  .sp-table-row--active { background: #E8F2FF; }
  .sp-td         { font-size: 13px; }
  .sp-td--point  { flex: 1; color: #1d1d1d; letter-spacing: 0.02em; }
  .sp-table-row--active .sp-td--point { color: #0052D9; }
  .sp-td--status { width: 40px; display: flex; justify-content: center; }
  .sp-dot {
    width: 8px; height: 8px;
    border-radius: 50%;
    display: inline-block;
    box-shadow: 0 0 5px currentColor;
  }
  </style>
  