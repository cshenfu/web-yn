<script setup>
import { computed } from 'vue'
import AnalysisStatPanel from './AnalysisStatPanel.vue'

const props = defineProps({
  substationComparison: { type: Object, default: null },
})

const buildingEw = computed(() => props.substationComparison?.auxiliaryBuildingEarthwork)
const roadEw = computed(() => props.substationComparison?.internalRoadEarthwork)
const surfaceCmp = computed(() => props.substationComparison?.roadSurfaceComparison)

/**
 * 按小数位格式化数值。
 *
 * @param {number|null|undefined} value - 原始值
 * @param {number} digits - 小数位数
 * @returns {string} 展示文案
 */
function fmt(value, digits = 2) {
  if (value == null) return '-'
  return Number(value).toFixed(digits)
}

/**
 * 格式化百分率。
 *
 * @param {number|null|undefined} value - 百分率
 * @returns {string} 带百分号的文案
 */
function fmtRate(value) {
  if (value == null) return '-'
  return Number(value).toFixed(2) + '%'
}

/**
 * 两个数的绝对差，缺省时返回横线。
 *
 * @param {number|null|undefined} left - 实际值
 * @param {number|null|undefined} right - 设计值
 * @returns {string} 绝对差
 */
function absDev(left, right) {
  if (left == null || right == null) return '-'
  return Math.abs(left - right).toFixed(0)
}

/**
 * 合格率颜色。达到 80 为成功色，否则为失败色。
 *
 * @param {number|null|undefined} value - 合格率
 * @returns {string} 颜色值
 */
function rateColor(value) {
  if (value == null) return '#4A5563'
  return value >= 80 ? '#16BB87' : '#EB4444'
}

/**
 * 偏差率颜色。绝对值不超过 10 为成功色，否则为失败色。
 *
 * @param {number|null|undefined} value - 偏差率
 * @returns {string} 颜色值
 */
function devColor(value) {
  if (value == null) return '#4A5563'
  return Math.abs(value) <= 10 ? '#16BB87' : '#EB4444'
}

/**
 * 拼接开挖和回填。
 *
 * @param {number|null|undefined} excavation - 开挖量
 * @param {number|null|undefined} fill - 回填量
 * @returns {string} 开挖/回填
 */
function volumePair(excavation, fill) {
  return `${fmt(excavation, 0)}/${fmt(fill, 0)}m³`
}

/**
 * 拼接开挖偏差和回填偏差。
 *
 * @param {object|null|undefined} earthwork - 土石方对比
 * @returns {string} 开挖偏差/回填偏差
 */
function deviationPair(earthwork) {
  const excavation = absDev(earthwork?.actualExcavation, earthwork?.designExcavation)
  const fill = absDev(earthwork?.actualFill, earthwork?.designFill)
  return `${excavation}/${fill}m³`
}
</script>

<template>
  <AnalysisStatPanel title="升压站对比分析">
    <template v-if="substationComparison">
      <div class="asp-subtitle">包括附属用房、站内道路</div>
      <div class="asp-rows">
        <div class="asp-row">
          <div class="asp-label">附属用房<br>土石方</div>
          <div class="asp-cols">
            <div class="asp-col">
              <div class="asp-val">
                {{ volumePair(buildingEw?.designExcavation, buildingEw?.designFill) }}
              </div>
              <div class="asp-lbl">开挖/回填设计值</div>
            </div>
            <div class="asp-col">
              <div class="asp-val">
                {{ volumePair(buildingEw?.actualExcavation, buildingEw?.actualFill) }}
              </div>
              <div class="asp-lbl">扫描值</div>
            </div>
            <div class="asp-col">
              <div class="asp-val">
                {{ deviationPair(buildingEw) }}
              </div>
              <div class="asp-lbl">偏差值</div>
            </div>
            <div class="asp-col">
              <div
                class="asp-val"
                :style="{ color: devColor(buildingEw?.excavationDeviationRate) }"
              >
                {{ fmtRate(buildingEw?.excavationDeviationRate) }}
              </div>
              <div class="asp-lbl">偏差率</div>
            </div>
          </div>
        </div>

        <div class="asp-row">
          <div class="asp-label">站内道路<br>土石方</div>
          <div class="asp-cols">
            <div class="asp-col">
              <div class="asp-val">
                {{ volumePair(roadEw?.designExcavation, roadEw?.designFill) }}
              </div>
              <div class="asp-lbl">开挖/回填设计值</div>
            </div>
            <div class="asp-col">
              <div class="asp-val">
                {{ volumePair(roadEw?.actualExcavation, roadEw?.actualFill) }}
              </div>
              <div class="asp-lbl">扫描值</div>
            </div>
            <div class="asp-col">
              <div class="asp-val">
                {{ deviationPair(roadEw) }}
              </div>
              <div class="asp-lbl">偏差值</div>
            </div>
            <div class="asp-col">
              <div class="asp-val" :style="{ color: devColor(roadEw?.excavationDeviationRate) }">
                {{ fmtRate(roadEw?.excavationDeviationRate) }}
              </div>
              <div class="asp-lbl">偏差率</div>
            </div>
          </div>
        </div>

        <div v-if="surfaceCmp?.available" class="asp-row">
          <div class="asp-label">站内道路<br>面层厚度</div>
          <div class="asp-cols">
            <div class="asp-col">
              <div class="asp-val">{{ surfaceCmp.totalSamples ?? '-' }}</div>
              <div class="asp-lbl">统计数</div>
            </div>
            <div class="asp-col">
              <div class="asp-val">{{ surfaceCmp.qualifiedSamples ?? '-' }}</div>
              <div class="asp-lbl">合格数</div>
            </div>
            <div class="asp-col">
              <div class="asp-val">{{ surfaceCmp.unqualifiedSamples ?? '-' }}</div>
              <div class="asp-lbl">不合格数</div>
            </div>
            <div class="asp-col">
              <div class="asp-val" :style="{ color: rateColor(surfaceCmp.qualificationRate) }">
                {{ fmtRate(surfaceCmp.qualificationRate) }}
              </div>
              <div class="asp-lbl">合格率</div>
            </div>
          </div>
        </div>
      </div>
    </template>
    <div v-else class="asp-empty">暂无数据</div>
  </AnalysisStatPanel>
</template>
