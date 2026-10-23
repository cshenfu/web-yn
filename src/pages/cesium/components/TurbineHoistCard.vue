<script setup>
import { computed } from 'vue'
import AnalysisStatPanel from './AnalysisStatPanel.vue'

const props = defineProps({
  turbineHoistComparison: { type: Object, default: null },
})

const hoistEw = computed(() => props.turbineHoistComparison?.hoistPlatformEarthwork)
const turbineEw = computed(() => props.turbineHoistComparison?.turbineEarthwork)
const dimensionCmp = computed(() => props.turbineHoistComparison?.dimensionComparison)
const verticalityCmp = computed(() => props.turbineHoistComparison?.verticalityComparison)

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
  if (value == null) return '#9CA1A7'
  return value >= 80 ? '#16BB87' : '#EB4444'
}

/**
 * 偏差率颜色。绝对值不超过 10 为成功色，否则为失败色。
 *
 * @param {number|null|undefined} value - 偏差率
 * @returns {string} 颜色值
 */
function devColor(value) {
  if (value == null) return '#9CA1A7'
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
  <AnalysisStatPanel title="风机基础及吊装平台对比分析">
    <template v-if="turbineHoistComparison">
      <div class="asp-subtitle">
        对已完工风机基础及吊装平台进行统计，风机总数：{{ turbineHoistComparison.totalTurbines ?? '-' }}，
        已完工基础：{{ turbineHoistComparison.completedTurbineBases ?? '-' }}，
        已完工吊装平台{{ turbineHoistComparison.completedPlatforms ?? '-' }}
      </div>
      <div class="asp-rows">
        <div class="asp-row">
          <div class="asp-label">吊装平台<br>土石方</div>
          <div class="asp-cols">
            <div class="asp-col">
              <div class="asp-val">
                {{ volumePair(hoistEw?.designExcavation, hoistEw?.designFill) }}
              </div>
              <div class="asp-lbl">开挖/回填设计值</div>
            </div>
            <div class="asp-col">
              <div class="asp-val">
                {{ volumePair(hoistEw?.actualExcavation, hoistEw?.actualFill) }}
              </div>
              <div class="asp-lbl">扫描值</div>
            </div>
            <div class="asp-col">
              <div class="asp-val">
                {{ deviationPair(hoistEw) }}
              </div>
              <div class="asp-lbl">偏差值</div>
            </div>
            <div class="asp-col">
              <div class="asp-val" :style="{ color: devColor(hoistEw?.excavationDeviationRate) }">
                {{ fmtRate(hoistEw?.excavationDeviationRate) }}
              </div>
              <div class="asp-lbl">偏差率</div>
            </div>
          </div>
        </div>

        <div class="asp-row">
          <div class="asp-label">风机基础<br>土石方</div>
          <div class="asp-cols">
            <div class="asp-col">
              <div class="asp-val">
                {{ volumePair(turbineEw?.designExcavation, turbineEw?.designFill) }}
              </div>
              <div class="asp-lbl">开挖/回填设计值</div>
            </div>
            <div class="asp-col">
              <div class="asp-val">
                {{ volumePair(turbineEw?.actualExcavation, turbineEw?.actualFill) }}
              </div>
              <div class="asp-lbl">扫描值</div>
            </div>
            <div class="asp-col">
              <div class="asp-val">
                {{ deviationPair(turbineEw) }}
              </div>
              <div class="asp-lbl">偏差值</div>
            </div>
            <div class="asp-col">
              <div class="asp-val" :style="{ color: devColor(turbineEw?.excavationDeviationRate) }">
                {{ fmtRate(turbineEw?.excavationDeviationRate) }}
              </div>
              <div class="asp-lbl">偏差率</div>
            </div>
          </div>
        </div>

        <div v-if="dimensionCmp?.available" class="asp-row">
          <div class="asp-label">风机基础<br>尺寸</div>
          <div class="asp-cols">
            <div class="asp-col">
              <div class="asp-val">{{ dimensionCmp.totalSamples ?? '-' }}</div>
              <div class="asp-lbl">统计数</div>
            </div>
            <div class="asp-col">
              <div class="asp-val">{{ dimensionCmp.qualifiedSamples ?? '-' }}</div>
              <div class="asp-lbl">合格数</div>
            </div>
            <div class="asp-col">
              <div class="asp-val">{{ dimensionCmp.unqualifiedSamples ?? '-' }}</div>
              <div class="asp-lbl">不合格数</div>
            </div>
            <div class="asp-col">
              <div class="asp-val" :style="{ color: rateColor(dimensionCmp.qualificationRate) }">
                {{ fmtRate(dimensionCmp.qualificationRate) }}
              </div>
              <div class="asp-lbl">合格率</div>
            </div>
          </div>
        </div>

        <div v-if="verticalityCmp?.available" class="asp-row">
          <div class="asp-label">风机基础<br>垫层厚度</div>
          <div class="asp-cols">
            <div class="asp-col">
              <div class="asp-val">{{ verticalityCmp.totalSamples ?? '-' }}</div>
              <div class="asp-lbl">统计数</div>
            </div>
            <div class="asp-col">
              <div class="asp-val">{{ verticalityCmp.qualifiedSamples ?? '-' }}</div>
              <div class="asp-lbl">合格数</div>
            </div>
            <div class="asp-col">
              <div class="asp-val">{{ verticalityCmp.unqualifiedSamples ?? '-' }}</div>
              <div class="asp-lbl">不合格数</div>
            </div>
            <div class="asp-col">
              <div class="asp-val" :style="{ color: rateColor(verticalityCmp.qualificationRate) }">
                {{ fmtRate(verticalityCmp.qualificationRate) }}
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
