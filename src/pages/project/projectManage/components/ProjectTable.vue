<template>
  <div class="project-table">
    <el-table
      v-loading="loading"
      class="project-table-main"
      :data="dataList"
      row-key="id"
      height="100%"
    >
      <el-table-column label="项目名称" min-width="200" show-overflow-tooltip>
        <template #default="{ row }">{{ row.projectName || '-' }}</template>
      </el-table-column>

      <el-table-column label="位置" min-width="260" show-overflow-tooltip>
        <template #default="{ row }">
          {{ formatProjectLocation(row, regionNameMap) }}
        </template>
      </el-table-column>

      <el-table-column width="120" align="center">
        <template #header>
          <el-dropdown
            trigger="click"
            popper-class="project-status-dropdown"
            @command="handleStatusCommand"
          >
            <span class="status-header" :class="{ 'is-active': !!activeStatus }">
              状态
              <el-icon class="status-header-icon"><CaretBottom /></el-icon>
            </span>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item command="" :class="{ 'is-checked': !activeStatus }">
                  全部
                </el-dropdown-item>
                <el-dropdown-item
                  v-for="item in statusOptions"
                  :key="item.code"
                  :command="item.code"
                  :class="{ 'is-checked': activeStatus === item.code }"
                >
                  {{ item.desc }}
                </el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </template>
        <template #default="{ row }">
          <span class="status-tag" :class="getStatusClass(row.status)">
            {{ getStatusText(row) }}
          </span>
        </template>
      </el-table-column>

      <el-table-column label="负责人" width="120" align="center">
        <template #default="{ row }">{{ row.managerName || '-' }}</template>
      </el-table-column>

      <el-table-column label="施工周期" min-width="220">
        <template #default="{ row }">{{ formatConstructionPeriod(row) }}</template>
      </el-table-column>

      <el-table-column label="创建日期" min-width="160">
        <template #default="{ row }">{{ row.formattedCreateTime || '-' }}</template>
      </el-table-column>

      <el-table-column label="操作" width="300" fixed="right">
        <template #default="{ row }">
          <div class="action-grid">
            <span
              v-for="action in getRowActions(row)"
              :key="action.type"
              class="action-link"
              :class="{ 'is-danger': action.type === 'delete' }"
              @click="handleActionClick(action.type, row)"
            >
              {{ action.label }}
            </span>
          </div>
        </template>
      </el-table-column>

      <template #empty>
        <div class="table-empty">暂无项目</div>
      </template>
    </el-table>

    <div class="pagination-wrapper">
      <el-pagination
        :current-page="pageInfo.pageNum"
        :page-size="pageInfo.pageSize"
        :page-sizes="[10, 20, 50, 100]"
        :total="pageInfo.total"
        layout="prev, pager, next, sizes"
        @size-change="handleSizeChange"
        @current-change="handleCurrentChange"
      />
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { CaretBottom } from '@element-plus/icons-vue'
import { canShowExtraActions } from '@/composables/useProjectActions'
import {
  buildRegionNameMap,
  formatConstructionPeriod,
  formatProjectLocation,
  getStatusClass,
  getStatusText,
} from '../projectFormat'

const BASE_ACTIONS = [
  { type: 'setting', label: '项目设置' },
  { type: 'design', label: '设计数据' },
  { type: 'construction', label: '施工数据' },
]

const EXTRA_ACTIONS = [
  { type: 'view', label: '可视化分析' },
  { type: 'track', label: '计算追踪' },
]

const DELETE_ACTION = { type: 'delete', label: '删除项目' }

const props = defineProps({
  dataList: { type: Array, default: () => [] },
  statusOptions: { type: Array, default: () => [] },
  areaCodeOptions: { type: Array, default: () => [] },
  activeStatus: { type: String, default: '' },
  pageInfo: {
    type: Object,
    default: () => ({ pageNum: 1, pageSize: 10, total: 0 }),
  },
  loading: { type: Boolean, default: false },
})

const emit = defineEmits(['status-change', 'page-change', 'action'])

const regionNameMap = computed(() => buildRegionNameMap(props.areaCodeOptions))

/**
 * 按项目状态生成操作列表，施工中 / 已完工额外展示可视化分析、计算追踪。
 *
 * @param {object} row - 项目数据
 * @returns {Array<{type: string, label: string}>} 操作项
 */
const getRowActions = (row) => {
  const extra = canShowExtraActions(row.status) ? EXTRA_ACTIONS : []
  return [...BASE_ACTIONS, ...extra, DELETE_ACTION]
}

/**
 * 表头状态下拉选择后通知父页按状态筛选。
 *
 * @param {string} status - 状态码，空串表示全部
 * @returns {void}
 */
const handleStatusCommand = (status) => {
  emit('status-change', status)
}

/**
 * 切换每页条数后回到第一页。
 *
 * @param {number} size - 每页条数
 * @returns {void}
 */
const handleSizeChange = (size) => {
  emit('page-change', { pageNum: 1, pageSize: size })
}

/**
 * 切换页码。
 *
 * @param {number} page - 目标页码
 * @returns {void}
 */
const handleCurrentChange = (page) => {
  emit('page-change', { pageNum: page, pageSize: props.pageInfo.pageSize })
}

/**
 * 点击行操作。
 *
 * @param {string} type - 操作类型
 * @param {object} row - 项目数据
 * @returns {void}
 */
const handleActionClick = (type, row) => {
  emit('action', { type, row })
}
</script>

<style scoped>
.project-table {
  flex: 1;
  min-height: 0;
  width: 100%;
  display: flex;
  flex-direction: column;
}

.project-table-main {
  flex: 1;
  min-height: 0;
  --el-table-border-color: #f2f3f4;
  --el-table-text-color: #081422;
  --el-table-header-text-color: #081422;
  --el-table-row-hover-bg-color: #f7f9fc;
  font-size: 14px;
}

.project-table-main :deep(.el-table__inner-wrapper::before) {
  display: none;
}

.project-table-main :deep(th.el-table__cell) {
  height: 50px;
  font-weight: 400;
}

.project-table-main :deep(.el-table__header-wrapper) {
  border-radius: 4px 4px 0 0;
}

.project-table-main :deep(td.el-table__cell) {
  height: 78px;
  padding: 15px 0;
}

.project-table-main :deep(.el-table__cell:first-child .cell) {
  padding-left: 24px;
}

.project-table-main :deep(th .el-dropdown) {
  vertical-align: middle;
}

.status-header {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  color: #081422;
  font-size: 14px;
  cursor: pointer;
  outline: none;
}

.status-header.is-active {
  color: #0052d9;
}

.status-header-icon {
  font-size: 12px;
  color: #6b727a;
}

.status-tag {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  height: 24px;
  padding: 2px 9px;
  border-radius: 12px;
  border: 0.5px solid;
  font-size: 14px;
  line-height: 16px;
  white-space: nowrap;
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

.action-grid {
  display: grid;
  grid-template-columns: repeat(3, 80px);
  gap: 8px;
  line-height: 20px;
}

.action-link {
  color: #0052d9;
  font-size: 14px;
  white-space: nowrap;
  cursor: pointer;
}

.action-link:hover {
  opacity: 0.8;
}

.action-link.is-danger {
  color: #eb4444;
}

.table-empty {
  padding: 40px 0;
  color: #9ca1a7;
  font-size: 14px;
}

.pagination-wrapper {
  display: flex;
  justify-content: flex-end;
  padding-top: 16px;
  flex-shrink: 0;
}

.pagination-wrapper :deep(.el-pager li) {
  min-width: 32px;
  height: 32px;
  border-radius: 6px;
  color: rgba(0, 0, 0, 0.88);
  font-weight: 400;
}

.pagination-wrapper :deep(.el-pager li.is-active) {
  border: 1px solid #1677ff;
  color: #1677ff;
  font-weight: 600;
}

.pagination-wrapper :deep(.el-pagination__sizes) {
  margin-left: 16px;
}
</style>

<style>
.project-status-dropdown .el-dropdown-menu__item.is-checked {
  color: #0052d9;
  font-weight: 500;
}
</style>
