<script setup>
defineProps({
  turbineHoistComparison: { type: Object, default: null }
})

const fmt     = (v, d = 2) => v != null ? Number(v).toFixed(d) : '-'
const fmtRate = (v)        => v != null ? Number(v).toFixed(2) + '%' : '-'
const absDev  = (a, b)     => a != null && b != null ? Math.abs(a - b).toFixed(0) : '-'

// 合格率颜色：≥80 绿，< 80 红
const rateColor = (v) => v == null ? '#6b7a99' : v >= 80 ? '#10B981' : '#EF4444'
// 偏差率颜色：|v| ≤ 10 绿，否则红
const devColor  = (v) => v == null ? '#6b7a99' : Math.abs(v) <= 10 ? '#10B981' : '#EF4444'
</script>

<template>
  <div class="card">
    <div class="card-title">风机基础及吊装平台对比分析</div>

    <template v-if="turbineHoistComparison">
      <!-- 副标题 -->
      <div class="subtitle">
        对已完工风机基础及吊装平台进行统计，风机总数：{{ turbineHoistComparison.totalTurbines ?? '-' }}，
        已完工基础：{{ turbineHoistComparison.completedTurbineBases ?? '-' }}，
        已完工吊装平台{{ turbineHoistComparison.completedPlatforms ?? '-' }}
      </div>

      <div class="rows">

        <!-- ① 吊装平台土石方 -->
        <div class="data-row">
          <div class="row-label">吊装平台<br>土石方</div>
          <div class="row-sep"></div>

          <div class="stat-col">
            <div class="stat-val small">
              {{ fmt(turbineHoistComparison.hoistPlatformEarthwork?.designExcavation, 0) }}/{{ fmt(turbineHoistComparison.hoistPlatformEarthwork?.designFill, 0) }}
              <span class="stat-unit">m³</span>
            </div>
            <div class="stat-lbl">开挖/回填设计值</div>
          </div>
          <div class="col-sep"></div>

          <div class="stat-col">
            <div class="stat-val small">
              {{ fmt(turbineHoistComparison.hoistPlatformEarthwork?.actualExcavation, 0) }}/{{ fmt(turbineHoistComparison.hoistPlatformEarthwork?.actualFill, 0) }}
              <span class="stat-unit">m³</span>
            </div>
            <div class="stat-lbl">扫描值</div>
          </div>
          <div class="col-sep"></div>

          <div class="stat-col">
            <div class="stat-val small">
              {{ absDev(turbineHoistComparison.hoistPlatformEarthwork?.actualExcavation, turbineHoistComparison.hoistPlatformEarthwork?.designExcavation) }}/{{ absDev(turbineHoistComparison.hoistPlatformEarthwork?.actualFill, turbineHoistComparison.hoistPlatformEarthwork?.designFill) }}
              <span class="stat-unit">m³</span>
            </div>
            <div class="stat-lbl">偏差值</div>
          </div>
          <div class="col-sep"></div>

          <div class="stat-col">
            <div class="stat-val" :style="{ color: devColor(turbineHoistComparison.hoistPlatformEarthwork?.excavationDeviationRate) }">
              {{ fmtRate(turbineHoistComparison.hoistPlatformEarthwork?.excavationDeviationRate) }}
            </div>
            <div class="stat-lbl">偏差率</div>
          </div>
        </div>

        <!-- ② 风机基础土石方 -->
        <div class="data-row">
          <div class="row-label">风机基础<br>土石方</div>
          <div class="row-sep"></div>

          <div class="stat-col">
            <div class="stat-val small">
              {{ fmt(turbineHoistComparison.turbineEarthwork?.designExcavation, 0) }}/{{ fmt(turbineHoistComparison.turbineEarthwork?.designFill, 0) }}
              <span class="stat-unit">m³</span>
            </div>
            <div class="stat-lbl">开挖/回填设计值</div>
          </div>
          <div class="col-sep"></div>

          <div class="stat-col">
            <div class="stat-val small">
              {{ fmt(turbineHoistComparison.turbineEarthwork?.actualExcavation, 0) }}/{{ fmt(turbineHoistComparison.turbineEarthwork?.actualFill, 0) }}
              <span class="stat-unit">m³</span>
            </div>
            <div class="stat-lbl">扫描值</div>
          </div>
          <div class="col-sep"></div>

          <div class="stat-col">
            <div class="stat-val small">
              {{ absDev(turbineHoistComparison.turbineEarthwork?.actualExcavation, turbineHoistComparison.turbineEarthwork?.designExcavation) }}/{{ absDev(turbineHoistComparison.turbineEarthwork?.actualFill, turbineHoistComparison.turbineEarthwork?.designFill) }}
              <span class="stat-unit">m³</span>
            </div>
            <div class="stat-lbl">偏差值</div>
          </div>
          <div class="col-sep"></div>

          <div class="stat-col">
            <div class="stat-val" :style="{ color: devColor(turbineHoistComparison.turbineEarthwork?.excavationDeviationRate) }">
              {{ fmtRate(turbineHoistComparison.turbineEarthwork?.excavationDeviationRate) }}
            </div>
            <div class="stat-lbl">偏差率</div>
          </div>
        </div>

        <!-- ③ 风机基础尺寸 -->
        <div v-if="turbineHoistComparison.dimensionComparison?.available" class="data-row">
          <div class="row-label">风机基础<br>尺寸</div>
          <div class="row-sep"></div>

          <div class="stat-col">
            <div class="stat-val">{{ turbineHoistComparison.dimensionComparison.totalSamples ?? '-' }}</div>
            <div class="stat-lbl">统计数</div>
          </div>
          <div class="col-sep"></div>

          <div class="stat-col">
            <div class="stat-val">{{ turbineHoistComparison.dimensionComparison.qualifiedSamples ?? '-' }}</div>
            <div class="stat-lbl">合格数</div>
          </div>
          <div class="col-sep"></div>

          <div class="stat-col">
            <div class="stat-val">{{ turbineHoistComparison.dimensionComparison.unqualifiedSamples ?? '-' }}</div>
            <div class="stat-lbl">不合格数</div>
          </div>
          <div class="col-sep"></div>

          <div class="stat-col">
            <div class="stat-val" :style="{ color: rateColor(turbineHoistComparison.dimensionComparison.qualificationRate) }">
              {{ fmtRate(turbineHoistComparison.dimensionComparison.qualificationRate) }}
            </div>
            <div class="stat-lbl">合格率</div>
          </div>
        </div>

        <!-- ④ 风机基础垫层厚度 -->
        <div v-if="turbineHoistComparison.verticalityComparison?.available" class="data-row">
          <div class="row-label">风机基础<br>垫层厚度</div>
          <div class="row-sep"></div>

          <div class="stat-col">
            <div class="stat-val">{{ turbineHoistComparison.verticalityComparison.totalSamples ?? '-' }}</div>
            <div class="stat-lbl">统计数</div>
          </div>
          <div class="col-sep"></div>

          <div class="stat-col">
            <div class="stat-val">{{ turbineHoistComparison.verticalityComparison.qualifiedSamples ?? '-' }}</div>
            <div class="stat-lbl">合格数</div>
          </div>
          <div class="col-sep"></div>

          <div class="stat-col">
            <div class="stat-val">{{ turbineHoistComparison.verticalityComparison.unqualifiedSamples ?? '-' }}</div>
            <div class="stat-lbl">不合格数</div>
          </div>
          <div class="col-sep"></div>

          <div class="stat-col">
            <div class="stat-val" :style="{ color: rateColor(turbineHoistComparison.verticalityComparison.qualificationRate) }">
              {{ fmtRate(turbineHoistComparison.verticalityComparison.qualificationRate) }}
            </div>
            <div class="stat-lbl">合格率</div>
          </div>
        </div>

      </div>
    </template>

    <div v-else class="empty">暂无数据</div>
  </div>
</template>

<style scoped>
.card {
  background: rgba(255, 255, 255, 0.88);
  border-radius: 10px;
  padding: 14px 16px 10px;
  box-shadow: 0 2px 16px rgba(0, 0, 0, 0.08);
  backdrop-filter: blur(8px);
  color: #1a2035;
  display: flex;
  flex-direction: column;
  height: 100%;
  box-sizing: border-box;
}

.card-title {
  font-size: 14px;
  font-weight: 700;
  color: #1a2035;
  margin-bottom: 6px;
  flex-shrink: 0;
}

.subtitle {
  font-size: 11px;
  color: #6b7a99;
  margin-bottom: 10px;
  flex-shrink: 0;
  line-height: 1.5;
}

/* ── 行列表 ─────────────────────────────────────────────── */
.rows {
  display: flex;
  flex-direction: column;
  gap: 6px;
  flex: 1;
  min-height: 0;
  overflow: auto;
}

.data-row {
  display: flex;
  align-items: center;
  background: rgba(0, 0, 0, 0.03);
  border-radius: 8px;
  padding: 9px 12px;
  flex: 1;
  min-height: 0;
  gap: 0;
}

/* 行标签 */
.row-label {
  font-size: 12px;
  font-weight: 700;
  color: #1a2035;
  line-height: 1.4;
  min-width: 52px;
  flex-shrink: 0;
}

.row-sep {
  width: 1px;
  height: 32px;
  background: rgba(0, 0, 0, 0.1);
  margin: 0 12px;
  flex-shrink: 0;
}

/* 统计列 */
.stat-col {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  min-width: 0;
}

.stat-val {
  font-size: 15px;
  font-weight: 700;
  color: #1a2035;
  line-height: 1.1;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.stat-val.small {
  font-size: 12px;
}

.stat-unit {
  font-size: 11px;
  font-weight: 400;
  color: #9aa3b5;
  margin-left: 1px;
}

.stat-lbl {
  font-size: 10px;
  color: #9aa3b5;
  white-space: nowrap;
}

/* 列间分隔 */
.col-sep {
  width: 1px;
  height: 26px;
  background: rgba(0, 0, 0, 0.07);
  flex-shrink: 0;
  margin: 0 4px;
}

.empty {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #9aa3b5;
  font-size: 12px;
}
</style>
