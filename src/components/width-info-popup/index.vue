<template>
    <Teleport to="body">
      <Transition name="popup-fade">
        <div
          v-if="visible"
          class="width-popup"
          :style="popupStyle"
          @click.stop
        >
          <div class="width-popup__header" :style="{ borderLeftColor: props.color }">
            <span class="width-popup__title">测量点 {{ props.surveypointName }}</span>
            <span
              class="width-popup__status"
              :class="statusClass"
            >{{ props.surveypointStatus }}</span>
            <button class="width-popup__close" @click="emit('close')">✕</button>
          </div>
  
          <div class="width-popup__body">
            <div class="width-popup__row">
              <span class="width-popup__key">实测宽度</span>
              <span class="width-popup__val highlight">
                {{ props.surveypointWidth?.toFixed(3) }}
                <em>m</em>
              </span>
            </div>
            <div class="width-popup__row">
              <span class="width-popup__key">设计值</span>
              <span class="width-popup__val">{{ props.designValue?.toFixed(1) }} m</span>
            </div>
            <div class="width-popup__row">
              <span class="width-popup__key">偏差值</span>
              <span
                class="width-popup__val"
                :class="deviationClass"
              >{{ deviationText }}</span>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </template>
  
  <script setup>
  import { computed } from 'vue'
  
  const props = defineProps({
    visible: {
      type: Boolean,
      default: false,
    },
    /** 弹窗左上角屏幕坐标 X（px） */
    x: {
      type: Number,
      default: 0,
    },
    /** 弹窗左上角屏幕坐标 Y（px） */
    y: {
      type: Number,
      default: 0,
    },
    /** feature.properties.color，用于左边框高亮色 */
    color: {
      type: String,
      default: '#00FF00',
    },
    surveypointName: {
      type: String,
      default: '',
    },
    surveypointStatus: {
      type: String,
      default: '',
    },
    surveypointWidth: {
      type: Number,
      default: null,
    },
    designValue: {
      type: Number,
      default: null,
    },
    deviationValue: {
      type: Number,
      default: null,
    },
  })
  
  const emit = defineEmits(['close'])
  
  const POPUP_W = 220
  const POPUP_H = 148
  
  const popupStyle = computed(() => {
    const vw = window.innerWidth
    const vh = window.innerHeight
    let left = props.x + 12
    let top  = props.y - POPUP_H / 2
    if (left + POPUP_W > vw) left = props.x - POPUP_W - 12
    if (top < 8)             top  = 8
    if (top + POPUP_H > vh)  top  = vh - POPUP_H - 8
    return { left: `${left}px`, top: `${top}px` }
  })
  
  const statusClass = computed(() =>
    props.surveypointStatus === '合格' ? 'is-pass' : 'is-fail'
  )
  
  const deviationClass = computed(() => {
    if (props.deviationValue == null) return ''
    return props.deviationValue > 0 ? 'is-over' : 'is-under'
  })
  
  const deviationText = computed(() => {
    if (props.deviationValue == null) return '—'
    const sign = props.deviationValue > 0 ? '+' : ''
    return `${sign}${props.deviationValue.toFixed(3)} m`
  })
  </script>
  
  <style scoped>
  .width-popup {
    position: fixed;
    z-index: 9999;
    width: 220px;
    background: rgba(10, 18, 35, 0.92);
    border-radius: 8px;
    overflow: hidden;
    backdrop-filter: blur(8px);
    box-shadow: 0 6px 24px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(255,255,255,0.06);
    pointer-events: auto;
    user-select: none;
  }
  
  .width-popup__header {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 10px 12px 10px 14px;
    border-left: 4px solid #00FF00;
    background: rgba(255, 255, 255, 0.04);
  }
  
  .width-popup__title {
    flex: 1;
    font-size: 13px;
    font-weight: 600;
    color: #e2e8f0;
    letter-spacing: 0.02em;
  }
  
  .width-popup__status {
    font-size: 11px;
    font-weight: 500;
    padding: 2px 7px;
    border-radius: 4px;
  }
  .width-popup__status.is-pass {
    background: rgba(34, 197, 94, 0.18);
    color: #4ade80;
  }
  .width-popup__status.is-fail {
    background: rgba(239, 68, 68, 0.18);
    color: #f87171;
  }
  
  .width-popup__close {
    background: none;
    border: none;
    color: #64748b;
    cursor: pointer;
    font-size: 12px;
    padding: 0 2px;
    line-height: 1;
    transition: color 0.15s;
  }
  .width-popup__close:hover { color: #cbd5e1; }
  
  .width-popup__body {
    padding: 8px 14px 12px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  
  .width-popup__row {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
  }
  
  .width-popup__key {
    font-size: 12px;
    color: #64748b;
  }
  
  .width-popup__val {
    font-size: 13px;
    color: #cbd5e1;
    font-variant-numeric: tabular-nums;
  }
  .width-popup__val em {
    font-style: normal;
    font-size: 11px;
    color: #475569;
    margin-left: 2px;
  }
  .width-popup__val.highlight {
    color: #f0f9ff;
    font-size: 15px;
    font-weight: 700;
  }
  .width-popup__val.is-over  { color: #fb923c; }
  .width-popup__val.is-under { color: #60a5fa; }
  
  .popup-fade-enter-active,
  .popup-fade-leave-active {
    transition: opacity 0.18s ease, transform 0.18s ease;
  }
  .popup-fade-enter-from,
  .popup-fade-leave-to {
    opacity: 0;
    transform: translateY(4px) scale(0.97);
  }
  </style>
  