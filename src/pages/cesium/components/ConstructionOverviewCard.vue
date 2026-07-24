<script setup>
defineProps({
  constructionOverview: { type: Object, default: null }
})

const fmt = (v, d = 2) => v != null ? Number(v).toFixed(d) : '-'

// 每个域的固定配置
const DOMAINS = [
  {
    key:        'road',
    name:       '道路',
    color:      '#3B82F6',
    totalLabel: '总规划长度',
    unitFn:     (d) => d?.unitDesc ?? 'km',
  },
  {
    key:        'turbine',
    name:       '风机\n基础',
    color:      '#10B981',
    totalLabel: '总数量',
    unitFn:     (d) => '/' + (d?.unitDesc ?? '基'),
  },
  {
    key:        'hoistPlatform',
    name:       '吊装\n平台',
    color:      '#F59E0B',
    totalLabel: '总数量',
    unitFn:     (d) => '/' + (d?.unitDesc ?? '套'),
  },
  {
    key:        'substation',
    name:       '升压站',
    color:      '#EF4444',
    totalLabel: '建筑/其他',
    unitFn:     (d) => '/' + (d?.unitDesc ?? '个'),
  },
]
</script>

<template>
  <div class="card">
    <div class="card-title">项目施工情况</div>

    <div v-if="constructionOverview" class="domain-list">
      <div
        v-for="domain in DOMAINS"
        :key="domain.key"
        class="domain-row"
      >
        <!-- 域名称 -->
        <div class="domain-name" :style="{ color: domain.color }">
          {{ domain.name }}
        </div>

        <div class="domain-divider"></div>

        <!-- 总规划 -->
        <div class="stat-col">
          <div class="stat-val">
            {{ fmt(constructionOverview[domain.key]?.totalValue) }}
            <span class="stat-unit">{{ domain.unitFn(constructionOverview[domain.key]) }}</span>
          </div>
          <div class="stat-lbl">{{ domain.totalLabel }}</div>
        </div>

        <div class="col-sep"></div>

        <!-- 已完工 -->
        <div class="stat-col">
          <div class="stat-val">
            {{ fmt(constructionOverview[domain.key]?.completedValue) }}
            <span class="stat-unit">{{ domain.unitFn(constructionOverview[domain.key]) }}</span>
          </div>
          <div class="stat-lbl">已完工</div>
        </div>

        <div class="col-sep"></div>

        <!-- 施工中 -->
        <div class="stat-col">
          <div class="stat-val">
            {{ constructionOverview[domain.key]?.inProgressCount ?? '-' }}
            <span class="stat-unit">{{ domain.unitFn(constructionOverview[domain.key]) }}</span>
          </div>
          <div class="stat-lbl">施工中</div>
        </div>

        <div class="col-sep"></div>

        <!-- 整体进度 -->
        <div class="stat-col stat-col--progress">
          <div class="stat-val" :style="{ color: domain.color }">
            {{ constructionOverview[domain.key]?.progressPercent ?? '-' }}
            <span class="stat-unit" :style="{ color: domain.color }">%</span>
          </div>
          <div class="stat-lbl">整体进度</div>
        </div>
      </div>
    </div>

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
  margin-bottom: 10px;
  flex-shrink: 0;
}

/* ── 域列表 ────────────────────────────────────────────────── */
.domain-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex: 1;
  min-height: 0;
  overflow: auto;
}

.domain-row {
  display: flex;
  align-items: center;
  gap: 0;
  background: rgba(0, 0, 0, 0.03);
  border-radius: 8px;
  padding: 10px 14px;
  flex: 1;
  min-height: 0;
}

/* 域名称 */
.domain-name {
  font-size: 13px;
  font-weight: 700;
  white-space: pre-line;   /* 支持 \n 换行 */
  line-height: 1.35;
  min-width: 36px;
  flex-shrink: 0;
}

.domain-divider {
  width: 1px;
  height: 36px;
  background: rgba(0, 0, 0, 0.1);
  margin: 0 14px;
  flex-shrink: 0;
}

/* 每个统计列 */
.stat-col {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  min-width: 0;
}

.stat-col--progress .stat-val {
  font-size: 20px;
}

.stat-val {
  font-size: 16px;
  font-weight: 700;
  color: #1a2035;
  line-height: 1.1;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.stat-unit {
  font-size: 11px;
  font-weight: 500;
  color: #9aa3b5;
}

.stat-col--progress .stat-unit {
  /* 颜色由 inline style 控制 */
  color: inherit;
}

.stat-lbl {
  font-size: 10px;
  color: #9aa3b5;
  white-space: nowrap;
}

/* 列间细分隔线 */
.col-sep {
  width: 1px;
  height: 28px;
  background: rgba(0, 0, 0, 0.07);
  flex-shrink: 0;
  margin: 0 4px;
}

/* 空状态 */
.empty {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #9aa3b5;
  font-size: 12px;
}
</style>
