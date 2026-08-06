<script setup>
import { computed } from 'vue'

const props = defineProps({
  roadComparison: { type: Object, default: null }
})

const fmt  = (v, d = 2) => v != null ? Number(v).toFixed(d) : '-'
const fmtRate = (v) => v != null ? Number(v).toFixed(2) + '%' : '-'

// 合格率颜色：≥80 绿，<80 红
const rateColor = (v) => v == null ? '#6b7a99' : v >= 80 ? '#10B981' : '#EF4444'
// 偏差率颜色：越接近 0 越好；这里简单用绝对值判断
const devColor  = (v) => v == null ? '#6b7a99' : Math.abs(v) <= 10 ? '#10B981' : '#EF4444'
</script>

<template>
  <div class="card">
    <div class="card-title">道路对比分析</div>

    <template v-if="roadComparison">
      <!-- 副标题 -->
      <div class="subtitle">
        对已完工道路进行统计，总路段数：{{ roadComparison.totalSections ?? '-' }}，已完工：{{ roadComparison.completedSections ?? '-' }}
      </div>

      <div class="rows">

        <!-- ① 土石方 -->
        <div class="data-row">
          <div class="row-label">土石方</div>
          <div class="row-sep"></div>

          <div class="stat-col">
            <div class="stat-val small">
              {{ fmt(roadComparison.earthwork?.designExcavation, 0) }}/{{ fmt(roadComparison.earthwork?.designFill, 0) }}
              <span class="stat-unit">m³</span>
            </div>
            <div class="stat-lbl">开挖/回填设计值</div>
          </div>
          <div class="col-sep"></div>

          <div class="stat-col">
            <div class="stat-val small">
              {{ fmt(roadComparison.earthwork?.actualExcavation, 0) }}/{{ fmt(roadComparison.earthwork?.actualFill, 0) }}
              <span class="stat-unit">m³</span>
            </div>
            <div class="stat-lbl">扫描值</div>
          </div>
          <div class="col-sep"></div>

          <div class="stat-col">
            <div class="stat-val">
              {{ fmt(Math.abs((roadComparison.earthwork?.actualExcavation ?? 0) - (roadComparison.earthwork?.designExcavation ?? 0)), 0) }}
              <span class="stat-unit">m³</span>
            </div>
            <div class="stat-lbl">偏差值</div>
          </div>
          <div class="col-sep"></div>

          <div class="stat-col">
            <div class="stat-val" :style="{ color: devColor(roadComparison.earthwork?.excavationDeviationRate) }">
              {{ fmtRate(roadComparison.earthwork?.excavationDeviationRate) }}
            </div>
            <div class="stat-lbl">偏差率</div>
          </div>
        </div>

        <!-- ② 长度 -->
        <div v-if="roadComparison.lengthComparison?.available" class="data-row">
          <div class="row-label">长度</div>
          <div class="row-sep"></div>

          <div class="stat-col">
            <div class="stat-val">{{ fmt(roadComparison.lengthComparison.designLength, 1) }}<span class="stat-unit">km</span></div>
            <div class="stat-lbl">设计值</div>
          </div>
          <div class="col-sep"></div>

          <div class="stat-col">
            <div class="stat-val">{{ fmt(roadComparison.lengthComparison.scanLength, 1) }}<span class="stat-unit">km</span></div>
            <div class="stat-lbl">扫描值</div>
          </div>
          <div class="col-sep"></div>

          <div class="stat-col">
            <div class="stat-val">
              {{ fmt(Math.abs(roadComparison.lengthComparison.deviationValue ?? 0), 3) }}
              <span class="stat-unit">km</span>
            </div>
            <div class="stat-lbl">偏差值</div>
          </div>
          <div class="col-sep"></div>

          <div class="stat-col">
            <div class="stat-val" :style="{ color: devColor(roadComparison.lengthComparison.deviationRate) }">
              {{ fmtRate(roadComparison.lengthComparison.deviationRate) }}
            </div>
            <div class="stat-lbl">偏差率</div>
          </div>
        </div>

        <!-- ③ 宽度 -->
        <div v-if="roadComparison.widthComparison?.available" class="data-row">
          <div class="row-label">宽度 <span class="info-icon">ⓘ</span></div>
          <div class="row-sep"></div>

          <div class="stat-col">
            <div class="stat-val">{{ roadComparison.widthComparison.totalSamples ?? '-' }}</div>
            <div class="stat-lbl">采样数</div>
          </div>
          <div class="col-sep"></div>

          <div class="stat-col">
            <div class="stat-val">{{ roadComparison.widthComparison.qualifiedSamples ?? '-' }}</div>
            <div class="stat-lbl">合格数</div>
          </div>
          <div class="col-sep"></div>

          <div class="stat-col">
            <div class="stat-val">{{ roadComparison.widthComparison.unqualifiedSamples ?? '-' }}</div>
            <div class="stat-lbl">不合格数</div>
          </div>
          <div class="col-sep"></div>

          <div class="stat-col">
            <div class="stat-val" :style="{ color: rateColor(roadComparison.widthComparison.qualificationRate) }">
              {{ fmtRate(roadComparison.widthComparison.qualificationRate) }}
            </div>
            <div class="stat-lbl">合格率</div>
          </div>
        </div>

        <!-- ④ 纵断高程 -->
        <div v-if="roadComparison.elevationComparison?.available" class="data-row">
          <div class="row-label">纵断高程 <span class="info-icon">ⓘ</span></div>
          <div class="row-sep"></div>

          <div class="stat-col">
            <div class="stat-val">{{ roadComparison.elevationComparison.totalSamples ?? '-' }}</div>
            <div class="stat-lbl">采样数</div>
          </div>
          <div class="col-sep"></div>

          <div class="stat-col">
            <div class="stat-val">{{ roadComparison.elevationComparison.qualifiedSamples ?? '-' }}</div>
            <div class="stat-lbl">合格数</div>
          </div>
          <div class="col-sep"></div>

          <div class="stat-col">
            <div class="stat-val">{{ roadComparison.elevationComparison.unqualifiedSamples ?? '-' }}</div>
            <div class="stat-lbl">不合格数</div>
          </div>
          <div class="col-sep"></div>

          <div class="stat-col">
            <div class="stat-val" :style="{ color: rateColor(roadComparison.elevationComparison.qualificationRate) }">
              {{ fmtRate(roadComparison.elevationComparison.qualificationRate) }}
            </div>
            <div class="stat-lbl">合格率</div>
          </div>
        </div>

        <!-- ⑤ 路径偏移 -->
        <div v-if="roadComparison.pathOffsetComparison?.available" class="data-row">
          <div class="row-label">路径偏移 <span class="info-icon">ⓘ</span></div>
          <div class="row-sep"></div>

          <div class="stat-col">
            <div class="stat-val">{{ roadComparison.pathOffsetComparison.offsetCount ?? '-' }}</div>
            <div class="stat-lbl">偏移处</div>
          </div>
          <div class="col-sep"></div>

          <!-- offsetLength 暂无接口字段，留 - -->
          <div class="stat-col">
            <div class="stat-val">-</div>
            <div class="stat-lbl">偏移涉及长度</div>
          </div>
          <div class="col-sep"></div>

          <div class="stat-col">
            <div class="stat-val">
              {{ fmt(roadComparison.pathOffsetComparison.offsetArea, 2) }}
              <span class="stat-unit">m²</span>
            </div>
            <div class="stat-lbl">偏移涉及面积</div>
          </div>
          <div class="col-sep"></div>

          <div class="stat-col">
            <div class="stat-val" :style="{ color: rateColor(roadComparison.pathOffsetComparison.qualificationRate) }">
              {{ fmtRate(roadComparison.pathOffsetComparison.qualificationRate) }}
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

/* ── 数据行列表 ─────────────────────────────────────────── */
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
  white-space: nowrap;
  min-width: 56px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 3px;
}

.info-icon {
  font-size: 11px;
  color: #9aa3b5;
  cursor: default;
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

/* 土石方那行数字比较长，缩小字号 */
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
