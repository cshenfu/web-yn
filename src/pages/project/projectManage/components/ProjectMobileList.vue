<template>
  <div class="project-mobile-list">
    <div v-loading="loading" class="card-list">
      <article v-for="row in dataList" :key="row.id" class="project-card">
        <div class="card-top">
          <span class="project-name">{{ row.projectName || '-' }}</span>
          <span class="status-tag" :class="getStatusClass(row.status)">
            {{ getStatusText(row) }}
          </span>
        </div>
        <p class="meta">{{ formatProjectLocation(row, regionNameMap) }}</p>
        <p class="meta">
          {{ row.managerName || '-' }}
          · {{ formatConstructionPeriod(row) }}
          · 创建 {{ row.formattedCreateTime || '-' }}
        </p>
        <div class="actions">
          <button
            v-for="action in primaryActions(row)"
            :key="action.type"
            type="button"
            @click="emit('action', { type: action.type, row })"
          >
            {{ action.label }}
          </button>
          <button type="button" class="more" @click="moreRow = row">更多</button>
        </div>
      </article>
      <div v-if="!loading && !dataList.length" class="empty">暂无项目</div>
    </div>

    <div class="pager">
      <el-pagination
        :current-page="pageInfo.pageNum"
        :page-size="pageInfo.pageSize"
        :total="pageInfo.total"
        layout="prev, pager, next"
        @current-change="handleCurrentChange"
      />
    </div>

    <div v-if="moreRow" class="sheet-mask" @click="moreRow = null"></div>
    <section v-if="moreRow" class="sheet">
      <button
        v-for="action in moreActions"
        :key="action.type"
        type="button"
        class="sheet-item"
        :class="{ danger: action.type === 'delete' }"
        @click="chooseMore(action.type)"
      >
        {{ action.label }}
      </button>
      <button type="button" class="sheet-item" @click="moreRow = null">取消</button>
    </section>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { canShowExtraActions } from '@/composables/useProjectActions'
import {
  buildRegionNameMap,
  formatConstructionPeriod,
  formatProjectLocation,
  getStatusClass,
  getStatusText,
} from '../projectFormat'

const PRIMARY_ACTIONS = [
  { type: 'design', label: '设计数据' },
  { type: 'construction', label: '施工数据' },
]
const VIEW_ACTION = { type: 'view', label: '可视化分析' }

const props = defineProps({
  dataList: { type: Array, default: () => [] },
  statusOptions: { type: Array, default: () => [] },
  areaCodeOptions: { type: Array, default: () => [] },
  pageInfo: {
    type: Object,
    default: () => ({ pageNum: 1, pageSize: 10, total: 0 }),
  },
  loading: { type: Boolean, default: false },
})

const emit = defineEmits(['page-change', 'action'])
const moreRow = ref(null)
const regionNameMap = computed(() => buildRegionNameMap(props.areaCodeOptions))

const moreActions = computed(() => {
  const row = moreRow.value
  if (!row) return []
  const extra = canShowExtraActions(row.status)
    ? [{ type: 'track', label: '计算追踪' }]
    : []
  return [{ type: 'setting', label: '项目设置' }, ...extra, { type: 'delete', label: '删除项目' }]
})

/**
 * 卡片上直接展示的操作。施工中或已完工多一个可视化分析。
 *
 * @param {object} row - 项目数据
 * @returns {Array<{type: string, label: string}>} 主操作
 */
function primaryActions(row) {
  if (!canShowExtraActions(row.status)) return PRIMARY_ACTIONS
  return [...PRIMARY_ACTIONS, VIEW_ACTION]
}

/**
 * 切换页码，每页条数保持不变。
 *
 * @param {number} page - 目标页码
 * @returns {void}
 */
function handleCurrentChange(page) {
  emit('page-change', { pageNum: page, pageSize: props.pageInfo.pageSize })
}

/**
 * 从更多菜单发出操作并关闭弹层。
 *
 * @param {string} type - 操作类型
 * @returns {void}
 */
function chooseMore(type) {
  const row = moreRow.value
  moreRow.value = null
  if (!row) return
  emit('action', { type, row })
}
</script>

<style scoped>
.project-mobile-list {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.card-list {
  flex: 1;
  min-height: 0;
  overflow: auto;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.project-card {
  padding: 14px;
  border: 1px solid #e6eaf0;
  border-radius: 8px;
  background: #fff;
}

.card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.project-name {
  min-width: 0;
  color: #020817;
  font-size: 16px;
  font-weight: 600;
}

.meta {
  margin: 6px 0 0;
  color: #6b727a;
  font-size: 13px;
  line-height: 20px;
}

.actions {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 12px;
}

.actions button {
  padding: 0;
  border: 0;
  background: none;
  color: #0052d9;
  font-size: 14px;
}

.actions .more {
  margin-left: auto;
  color: #6b727a;
}

.empty {
  padding: 32px 0;
  color: #9ca1a7;
  text-align: center;
}

.pager {
  display: flex;
  justify-content: center;
  margin-top: 12px;
}

.status-tag {
  flex-shrink: 0;
  height: 24px;
  padding: 0 8px;
  border: 0.5px solid;
  border-radius: 12px;
  font-size: 12px;
  line-height: 23px;
}

.status-tag.is-progress {
  color: #0052d9;
  background: rgba(0, 82, 217, 0.05);
  border-color: rgba(0, 82, 217, 0.7);
}

.status-tag.is-pending {
  color: #9ca1a7;
  background: rgba(156, 161, 167, 0.05);
  border-color: rgba(156, 161, 167, 0.7);
}

.status-tag.is-completed {
  color: #16bb87;
  background: rgba(22, 187, 135, 0.05);
  border-color: rgba(22, 187, 135, 0.7);
}

.status-tag.is-suspended {
  color: #e37318;
  background: rgba(227, 115, 24, 0.05);
  border-color: rgba(227, 115, 24, 0.7);
}

.sheet-mask {
  position: fixed;
  inset: 0;
  z-index: 40;
  background: rgba(8, 20, 34, 0.45);
}

.sheet {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 41;
  padding: 8px 16px 16px;
  border-radius: 16px 16px 0 0;
  background: #fff;
}

.sheet-item {
  display: flex;
  align-items: center;
  width: 100%;
  height: 48px;
  padding: 0;
  border: 0;
  border-bottom: 1px solid #f0f2f5;
  background: #fff;
  color: #081422;
  font-size: 16px;
}

.sheet-item.danger {
  color: #eb4444;
}
</style>
