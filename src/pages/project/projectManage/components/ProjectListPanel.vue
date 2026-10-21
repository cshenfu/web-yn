<template>
  <div class="project-list-panel">
    <div class="panel-inner">
      <div class="list-header">
        <div class="title">项目管理</div>
        <el-button type="primary" @click="handleCreateProject">
          <el-icon><Plus /></el-icon>
          <span>新建项目</span>
        </el-button>
      </div>

      <div class="filter-bar">
        <el-select
          v-model="searchParams.status"
          placeholder="全部状态"
          clearable
        >
          <el-option
            v-for="item in statusOptions"
            :key="item.code"
            :label="item.desc"
            :value="item.code"
          />
        </el-select>

        <el-select
          v-model="searchParams.managerId"
          placeholder="全部负责人"
          clearable
        >
          <el-option
            v-for="item in managerOptions"
            :key="item.managerId"
            :label="item.managerName"
            :value="item.managerId"
          />
        </el-select>

        <el-cascader
          v-model="searchParams.areaCode"
          :options="areaCodeOptions"
          :props="areaCascaderProps"
          placeholder="请选择所属区域"
          clearable
          filterable
          collapse-tags
        />
      </div>

      <div class="filter-bar-2">
        <el-date-picker
          v-model="searchParams.createDate"
          type="datetimerange"
          range-separator="至"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
          value-format="YYYY-MM-DD HH:mm:ss"
        />

        <el-input
          v-model="searchParams.projectName"
          placeholder="请输入项目名称"
          clearable
          @keyup.enter="handleSearch"
        />

        <div class="filter-actions">
          <el-button type="primary" @click="handleSearch">搜索</el-button>
          <el-button @click="handleReset">重置</el-button>
        </div>
      </div>

      <div
        v-if="loading || hasList"
        ref="listBodyRef"
        v-loading="loading"
        class="list-body"
      >
        <div
          v-for="item in dataList"
          :key="item.id"
          class="project-card"
          :class="{ selected: isSelected(item) }"
          :data-project-id="item.id"
          @click="handleCardClick(item)"
        >
          <div class="card-top">
            <span class="project-name">{{ item.projectName }}</span>
            <span class="project-status" :class="getStatusClass(item.status)">
              {{ item.statusDesc || getStatusText(item.status) }}
            </span>
            <span class="status-pct">{{ getProgressPercent(item) }}%</span>
          </div>

          <el-progress
            :percentage="getProgressPercent(item)"
            :color="getProgressColor(item.status)"
            :show-text="false"
            :stroke-width="5"
            class="card-progress"
          />

          <div class="card-meta">
            <span class="meta-item meta-addr">{{ item.address || '-' }}</span>
            <span class="meta-item">
              <el-icon><User /></el-icon>
              {{ item.managerName || '-' }}
            </span>
            <span class="meta-item">
              <el-icon><Timer /></el-icon>
              {{ item.constructionPeriod || '-' }}
            </span>
          </div>

          <div class="card-actions">
            <el-button
              link
              type="primary"
              @click.stop="handleActionClick('setting', item)"
            >
              项目设置
            </el-button>
            <el-button
              link
              type="primary"
              @click.stop="handleActionClick('design', item)"
            >
              设计数据
            </el-button>
            <el-button
              link
              type="primary"
              @click.stop="handleActionClick('construction', item)"
            >
              施工数据
            </el-button>
            <el-button
              v-if="canShowExtraActions(item.status)"
              link
              type="primary"
              @click.stop="handleActionClick('view', item)"
            >
              可视化分析
            </el-button>
            <el-button
              v-if="canShowExtraActions(item.status)"
              link
              type="primary"
              @click.stop="handleActionClick('track', item)"
            >
              计算追踪
            </el-button>
            <el-button
              link
              type="danger"
              class="delete-action"
              :class="{ 'is-alone': !canShowExtraActions(item.status) }"
              @click.stop="handleActionClick('delete', item)"
            >
              删除项目
            </el-button>
          </div>
        </div>
      </div>

      <div v-else class="empty-box">
        <div class="empty-text">您暂时还没有项目</div>
        <el-button type="primary" @click="handleCreateProject">
          新建项目
        </el-button>
      </div>

      <div class="pagination-wrapper">
        <el-pagination
          :current-page="pageInfo.pageNum"
          :page-size="pageInfo.pageSize"
          :page-sizes="[10, 20, 50, 100]"
          :total="pageInfo.total"
          layout="total, sizes, prev, pager, next"
          @size-change="handleSizeChange"
          @current-change="handleCurrentChange"
        />
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { Plus, Timer, User } from '@element-plus/icons-vue'

const STATUS_TEXT_MAP = {
  PENDING: '待启动',
  IN_PROGRESS: '施工中',
  SUSPENDED: '暂停中',
  COMPLETED: '已完工',
}

const STATUS_CLASS_MAP = {
  PENDING: 'status-pending',
  IN_PROGRESS: 'status-progress',
  SUSPENDED: 'status-warning',
  COMPLETED: 'status-done',
}

const STATUS_COLOR_MAP = {
  PENDING: '#909399',
  IN_PROGRESS: '#409EFF',
  SUSPENDED: '#E6A23C',
  COMPLETED: '#67C23A',
}

const EXTRA_ACTION_STATUS = ['IN_PROGRESS', 'COMPLETED']

const props = defineProps({
  dataList: { type: Array, default: () => [] },
  statusOptions: { type: Array, default: () => [] },
  managerOptions: { type: Array, default: () => [] },
  areaCodeOptions: { type: Array, default: () => [] },
  searchParams: { type: Object, required: true },
  pageInfo: {
    type: Object,
    default: () => ({ pageNum: 1, pageSize: 10, total: 0 }),
  },
  selectedId: { type: [Number, String], default: null },
  loading: { type: Boolean, default: false },
})

const emit = defineEmits([
  'search',
  'reset',
  'page-change',
  'select',
  'action',
  'create-project',
])

const listBodyRef = ref(null)

const areaCascaderProps = {
  label: 'regionName',
  value: 'regionCode',
  children: 'subList',
  checkStrictly: true,
  emitPath: true,
}

const hasList = computed(() => (props.dataList || []).length > 0)

/**
 * 判断卡片是否为当前选中项。
 *
 * @param {object} item - 项目数据
 * @returns {boolean} 是否选中
 */
const isSelected = (item) => {
  if (item?.id === null || item?.id === undefined) return false
  return String(item.id) === String(props.selectedId)
}

/**
 * 将状态码转成中文文案。
 *
 * @param {string} status - 项目状态
 * @returns {string} 状态文案
 */
const getStatusText = (status) => STATUS_TEXT_MAP[status] || '-'

/**
 * 将状态码转成样式类名。
 *
 * @param {string} status - 项目状态
 * @returns {string} 样式类名
 */
const getStatusClass = (status) => STATUS_CLASS_MAP[status] || ''

/**
 * 按状态返回进度条颜色。
 *
 * @param {string} status - 项目状态
 * @returns {string} 十六进制颜色
 */
const getProgressColor = (status) => STATUS_COLOR_MAP[status] || '#909399'

/**
 * 读取进度百分比，缺省或非法值按 0 处理。
 *
 * @param {object} item - 项目数据
 * @returns {number} 0–100 的整数进度
 */
const getProgressPercent = (item) => {
  const value = Number(item?.progress)
  if (!Number.isFinite(value) || value < 0) return 0
  return Math.min(100, Math.round(value))
}

/**
 * 施工中 / 已完工才展示可视化分析和计算追踪。
 *
 * @param {string} status - 项目状态
 * @returns {boolean} 是否展示额外操作
 */
const canShowExtraActions = (status) => EXTRA_ACTION_STATUS.includes(status)

/**
 * 将选中卡片滚到列表可视区域。
 *
 * @returns {void}
 */
const scrollSelectedCardIntoView = () => {
  const id = props.selectedId
  if (id === null || id === undefined || !listBodyRef.value) return
  const selector = `[data-project-id="${CSS.escape(String(id))}"]`
  const card = listBodyRef.value.querySelector(selector)
  card?.scrollIntoView({ block: 'nearest' })
}

/**
 * 点击标题或空态上的新建项目。
 *
 * @returns {void}
 */
const handleCreateProject = () => {
  emit('create-project')
}

/**
 * 点击搜索，由父页按当前筛选查第一页。
 *
 * @returns {void}
 */
const handleSearch = () => {
  emit('search')
}

/**
 * 点击重置，由父页清空条件后查第一页。
 *
 * @returns {void}
 */
const handleReset = () => {
  emit('reset')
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
 * 点击卡片空白处，仅选中不跳页。
 *
 * @param {object} item - 项目数据
 * @returns {void}
 */
const handleCardClick = (item) => {
  emit('select', item)
}

/**
 * 点击卡片操作，阻止冒泡以免触发选中。
 *
 * @param {string} type - 操作类型
 * @param {object} item - 项目数据
 * @returns {void}
 */
const handleActionClick = (type, item) => {
  emit('action', { type, row: item })
}

watch(
  () => props.selectedId,
  async () => {
    await nextTick()
    scrollSelectedCardIntoView()
  }
)
</script>

<style scoped>
.project-list-panel {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-sizing: border-box;
}

.panel-inner {
  flex: 1;
  min-height: 0;
  height: 100%;
  padding: 28px 24px 16px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-sizing: border-box;
}

.list-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  flex-shrink: 0;
}

.title {
  font-size: 18px;
  font-weight: 600;
  color: #303133;
}

.filter-bar {
  display: grid;
  grid-template-columns: 1fr 1fr 1.2fr;
  gap: 8px;
  margin-bottom: 8px;
  flex-shrink: 0;
}

.filter-bar-2 {
  display: grid;
  grid-template-columns: 1.4fr 1fr auto;
  gap: 8px;
  margin-bottom: 14px;
  flex-shrink: 0;
  align-items: center;
}

.filter-bar :deep(.el-select),
.filter-bar :deep(.el-cascader),
.filter-bar-2 :deep(.el-date-editor),
.filter-bar-2 :deep(.el-input) {
  width: 100%;
}

.filter-actions {
  display: flex;
  gap: 8px;
  white-space: nowrap;
}

.list-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.project-card {
  padding: 12px 14px 10px;
  background: #ffffff;
  border: 1px solid #ebeef5;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s;
  flex-shrink: 0;
}

.project-card:hover {
  border-color: #409eff;
  box-shadow: 0 4px 14px rgba(64, 158, 255, 0.16);
}

.project-card.selected {
  border-color: #409eff;
  background: #f5f9ff;
}

.card-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}

.project-name {
  flex: 1;
  min-width: 0;
  font-size: 15px;
  font-weight: 600;
  color: #303133;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.project-status {
  margin-left: 8px;
  font-size: 12px;
  white-space: nowrap;
  flex-shrink: 0;
}

.status-pct {
  margin-left: 8px;
  font-size: 12px;
  color: #606266;
  flex-shrink: 0;
}

.status-pending { color: #909399; }
.status-progress { color: #409eff; }
.status-warning { color: #e6a23c; }
.status-done { color: #67c23a; }

.card-progress {
  margin-bottom: 8px;
}

.card-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
  margin-bottom: 8px;
  font-size: 12px;
  color: #909399;
  line-height: 18px;
}

.meta-item {
  display: flex;
  align-items: center;
  gap: 4px;
}

.meta-addr {
  width: 100%;
}

.card-actions {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  column-gap: 8px;
  row-gap: 2px;
  border-top: 1px solid #f2f3f5;
  padding-top: 6px;
}

.card-actions :deep(.el-button) {
  width: 100%;
  height: 26px;
  margin-left: 0;
  padding-left: 0;
  padding-right: 0;
  justify-content: flex-start;
  font-size: 13px;
}

.card-actions :deep(.el-button + .el-button) {
  margin-left: 0;
}

.delete-action.is-alone {
  grid-column: 3;
}

.empty-box {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}

.empty-text {
  margin-bottom: 16px;
  font-size: 14px;
  color: #909399;
}

.pagination-wrapper {
  flex-shrink: 0;
  margin-top: 12px;
  display: flex;
  justify-content: flex-end;
}

:deep(.el-button .el-icon) {
  margin-right: 4px;
}
</style>
