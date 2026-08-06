<script setup>
defineProps({
  substationComparison: { type: Object, default: null }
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
    <div class="card-title">升压站对比分析</div>

    <template v-if="substationComparison">
      <!-- 副标题 -->
      <div class="subtitle">包括附属用房、站内道路</div>

      <div class="rows">

        <!-- ① 附属用房土石方 -->
        <div class="data-row">
          <div class="row-label">附属用房<br>土石方</div>
          <div class="row-sep"></div>

          <div class="stat-col">
            <div class="stat-val small">
              {{ fmt(substationComparison.auxiliaryBuildingEarthwork?.designExcavation, 0) }}/{{ fmt(substationComparison.auxiliaryBuildingEarthwork?.designFill, 0) }}
              <span class="stat-unit">m³</span>
            </div>
            <div class="stat-lbl">开挖/回填设计值</div>
          </div>
          <div class="col-sep"></div>

          <div class="stat-col">
            <div class="stat-val small">
              {{ fmt(substationComparison.auxiliaryBuildingEarthwork?.actualExcavation, 0) }}/{{ fmt(substationComparison.auxiliaryBuildingEarthwork?.actualFill, 0) }}
              <span class="stat-unit">m³</span>
            </div>
            <div class="stat-lbl">扫描值</div>
          </div>
          <div class="col-sep"></div>

          <div class="stat-col">
            <div class="stat-val small">
              {{ absDev(substationComparison.auxiliaryBuildingEarthwork?.actualExcavation, substationComparison.auxiliaryBuildingEarthwork?.designExcavation) }}/{{ absDev(substationComparison.auxiliaryBuildingEarthwork?.actualFill, substationComparison.auxiliaryBuildingEarthwork?.designFill) }}
              <span class="stat-unit">m³</span>
            </div>
            <div class="stat-lbl">偏差值</div>
          </div>
          <div class="col-sep"></div>

          <div class="stat-col">
            <div class="stat-val" :style="{ color: devColor(substationComparison.auxiliaryBuildingEarthwork?.excavationDeviationRate) }">
              {{ fmtRate(substationComparison.auxiliaryBuildingEarthwork?.excavationDeviationRate) }}
            </div>
            <div class="stat-lbl">偏差率</div>
          </div>
        </div>

        <!-- ② 站内道路土石方 -->
        <div class="data-row">
          <div class="row-label">站内道路<br>土石方</div>
          <div class="row-sep"></div>

          <div class="stat-col">
            <div class="stat-val small">
              {{ fmt(substationComparison.internalRoadEarthwork?.designExcavation, 0) }}/{{ fmt(substationComparison.internalRoadEarthwork?.designFill, 0) }}
              <span class="stat-unit">m³</span>
            </div>
            <div class="stat-lbl">开挖/回填设计值</div>
          </div>
          <div class="col-sep"></div>

          <div class="stat-col">
            <div class="stat-val small">
              {{ fmt(substationComparison.internalRoadEarthwork?.actualExcavation, 0) }}/{{ fmt(substationComparison.internalRoadEarthwork?.actualFill, 0) }}
              <span class="stat-unit">m³</span>
            </div>
            <div class="stat-lbl">扫描值</div>
          </div>
          <div class="col-sep"></div>

          <div class="stat-col">
            <div class="stat-val small">
              {{ absDev(substationComparison.internalRoadEarthwork?.actualExcavation, substationComparison.internalRoadEarthwork?.designExcavation) }}/{{ absDev(substationComparison.internalRoadEarthwork?.actualFill, substationComparison.internalRoadEarthwork?.designFill) }}
              <span class="stat-unit">m³</span>
            </div>
            <div class="stat-lbl">偏差值</div>
          </div>
          <div class="col-sep"></div>

          <div class="stat-col">
            <div class="stat-val" :style="{ color: devColor(substationComparison.internalRoadEarthwork?.excavationDeviationRate) }">
              {{ fmtRate(substationComparison.internalRoadEarthwork?.excavationDeviationRate) }}
            </div>
            <div class="stat-lbl">偏差率</div>
          </div>
        </div>

        <!-- ③ 站内道路面层厚度 -->
        <div v-if="substationComparison.roadSurfaceComparison?.available" class="data-row">
          <div class="row-label">站内道路<br>面层厚度</div>
          <div class="row-sep"></div>

          <div class="stat-col">
            <div class="stat-val">{{ substationComparison.roadSurfaceComparison.totalSamples ?? '-' }}</div>
            <div class="stat-lbl">统计数</div>
          </div>
          <div class="col-sep"></div>

          <div class="stat-col">
            <div class="stat-val">{{ substationComparison.roadSurfaceComparison.qualifiedSamples ?? '-' }}</div>
            <div class="stat-lbl">合格数</div>
          </div>
          <div class="col-sep"></div>

          <div class="stat-col">
            <div class="stat-val">{{ substationComparison.roadSurfaceComparison.unqualifiedSamples ?? '-' }}</div>
            <div class="stat-lbl">不合格数</div>
          </div>
          <div class="col-sep"></div>

          <div class="stat-col">
            <div class="stat-val" :style="{ color: rateColor(substationComparison.roadSurfaceComparison.qualificationRate) }">
              {{ fmtRate(substationComparison.roadSurfaceComparison.qualificationRate) }}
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
