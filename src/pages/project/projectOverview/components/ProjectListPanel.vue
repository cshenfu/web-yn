<template>
  <div class="project-list-panel">
    <div class="panel-header">
      <el-icon class="close-icon" @click="handleClose"><Close /></el-icon>
      <span class="panel-title">我的项目</span>
      <el-button type="primary" class="create-btn" @click="handleCreateProject">
        <el-icon><FolderAdd /></el-icon>
        <span>新建项目</span>
      </el-button>
    </div>

    <div class="panel-body">
      <div class="filter-bar">
        <el-select
          v-model="searchParams.status"
          class="filter-item"
          placeholder="状态"
          clearable
          @change="handleSearch"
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
          class="filter-item"
          placeholder="负责人"
          clearable
          @change="handleSearch"
        >
          <el-option
            v-for="item in managerOptions"
            :key="item.managerId"
            :label="item.managerName"
            :value="item.managerId"
          />
        </el-select>

        <el-input
          v-model="searchParams.projectName"
          class="filter-item filter-name"
          placeholder="项目名称"
          clearable
          :suffix-icon="Search"
          @keyup.enter="handleSearch"
          @clear="handleSearch"
        />
      </div>

      <div
        v-if="loading || hasList"
        ref="listBodyRef"
        v-loading="loading"
        class="list-body"
        @scroll.passive="handleListScroll"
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
            <span class="project-status" :style="{ color: getStatusColor(item.status) }">
              {{ getStatusText(item) }}
            </span>
          </div>

          <div class="card-progress">
            <div class="progress-track">
              <div class="progress-fill" :style="getProgressFillStyle(item)"></div>
            </div>
            <span class="progress-pct">{{ getProgressPercent(item) }}%</span>
          </div>

          <div class="card-meta">
            <span class="meta-item">
              <el-icon><User /></el-icon>
              {{ item.managerName || '-' }}
            </span>
            <span class="meta-item">
              <el-icon><Clock /></el-icon>
              {{ getCardTime(item) }}
            </span>
          </div>
        </div>

        <div v-if="hasList && !loading" class="list-footer">
          {{ loadingMore ? '加载中...' : hasMore ? '' : '没有更多了' }}
        </div>
      </div>

      <div v-else class="empty-box">
        <div class="empty-text">您暂时还没有项目</div>
        <el-button type="primary" class="create-btn" @click="handleCreateProject">
          新建项目
        </el-button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { Clock, Close, FolderAdd, Search, User } from '@element-plus/icons-vue'
import {
  formatDateTime,
  getProgressPercent,
  getStatusColor,
  getStatusText,
} from '../overviewFormat'

const props = defineProps({
  dataList: { type: Array, default: () => [] },
  statusOptions: { type: Array, default: () => [] },
  managerOptions: { type: Array, default: () => [] },
  searchParams: { type: Object, required: true },
  selectedId: { type: [Number, String], default: null },
  loading: { type: Boolean, default: false },
  loadingMore: { type: Boolean, default: false },
  hasMore: { type: Boolean, default: false },
})

/** 距列表底部小于该像素时触发加载下一页 */
const LOAD_MORE_THRESHOLD = 80

const emit = defineEmits([
  'search',
  'load-more',
  'select',
  'create-project',
  'close',
])

const listBodyRef = ref(null)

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
 * 生成进度条填充样式：宽度跟随进度，颜色跟随状态。
 *
 * @param {object} item - 项目数据
 * @returns {{width: string, background: string}} 内联样式
 */
const getProgressFillStyle = (item) => ({
  width: `${getProgressPercent(item)}%`,
  background: getStatusColor(item.status),
})

/**
 * 卡片底部时间，优先创建时间，缺省时回退到施工周期。
 *
 * @param {object} item - 项目数据
 * @returns {string} 时间文案
 */
const getCardTime = (item) =>
  formatDateTime(item?.createTime) || item?.constructionPeriod || '-'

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
 * 点击标题右侧关闭图标，由父页收起面板。
 *
 * @returns {void}
 */
const handleClose = () => {
  emit('close')
}

/**
 * 点击新建项目。
 *
 * @returns {void}
 */
const handleCreateProject = () => {
  emit('create-project')
}

/**
 * 筛选变化，列表回到顶部，由父页按当前条件重载第一页。
 *
 * @returns {void}
 */
const handleSearch = () => {
  if (listBodyRef.value) listBodyRef.value.scrollTop = 0
  emit('search')
}

/**
 * 列表接近底部（或内容不足一屏）且还有数据时，通知父页加载下一页。
 *
 * @returns {void}
 */
const requestMoreIfNearBottom = () => {
  const el = listBodyRef.value
  if (!el || !props.hasMore || props.loading || props.loadingMore) return
  if (el.scrollHeight - el.scrollTop - el.clientHeight > LOAD_MORE_THRESHOLD) return
  emit('load-more')
}

/**
 * 列表滚动时检查是否需要加载下一页。
 *
 * @returns {void}
 */
const handleListScroll = () => {
  requestMoreIfNearBottom()
}

/**
 * 点击卡片选中项目。
 *
 * @param {object} item - 项目数据
 * @returns {void}
 */
const handleCardClick = (item) => {
  emit('select', item)
}

watch(
  () => props.selectedId,
  async () => {
    await nextTick()
    scrollSelectedCardIntoView()
  }
)

watch(
  () => [props.dataList, props.loading, props.loadingMore],
  async () => {
    await nextTick()
    requestMoreIfNearBottom()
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
  font-family: 'PingFang SC', sans-serif;
}

.panel-header {
  display: flex;
  align-items: center;
  gap: 16px;
  height: 64px;
  padding: 16px 24px;
  border-bottom: 1px solid #f0f0f0;
  box-sizing: border-box;
  flex-shrink: 0;
}

.close-icon {
  font-size: 20px;
  color: rgba(0, 0, 0, 0.45);
  cursor: pointer;
}

.close-icon:hover {
  color: rgba(0, 0, 0, 0.88);
}

.panel-title {
  flex: 1;
  font-size: 14px;
  line-height: 22px;
  color: rgba(0, 0, 0, 0.88);
}

.create-btn {
  height: 32px;
  padding: 0 16px;
  border-radius: 3px;
  --el-button-bg-color: #0052d9;
  --el-button-border-color: #0052d9;
}

.create-btn :deep(.el-icon) {
  margin-right: 8px;
}

.panel-body {
  flex: 1;
  min-height: 0;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  box-sizing: border-box;
}

.filter-bar {
  display: flex;
  gap: 16px;
  flex-shrink: 0;
}

.filter-item {
  width: 135px;
}

.filter-name {
  width: 231px;
}

.filter-bar :deep(.el-select__wrapper),
.filter-bar :deep(.el-input__wrapper) {
  min-height: 32px;
  padding: 0 8px 0 12px;
  border-radius: 4px;
  box-shadow: 0 0 0 1px #dadcde inset;
}

.filter-bar :deep(.el-input__inner) {
  height: 30px;
}

.filter-bar :deep(.el-select__placeholder.is-transparent),
.filter-bar :deep(.el-input__inner::placeholder) {
  color: #9ca1a7;
}

.list-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.project-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 14px;
  background: #f8f9fb;
  border: 2px solid transparent;
  border-radius: 4px;
  cursor: pointer;
  transition: border-color 0.2s;
  flex-shrink: 0;
}

.project-card:hover {
  border-color: rgba(0, 82, 217, 0.35);
}

.project-card.selected {
  border-color: #0052d9;
}

.card-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
}

.project-name {
  flex: 1;
  min-width: 0;
  font-size: 16px;
  line-height: 22px;
  color: #39434e;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.project-status {
  font-size: 14px;
  line-height: 20px;
  white-space: nowrap;
  flex-shrink: 0;
}

.card-progress {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 4px 0;
}

.progress-track {
  flex: 1;
  height: 12px;
  border-radius: 17px;
  background: #f0f4fe;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  border-radius: 17px;
  opacity: 0.6;
  transition: width 0.3s;
}

.progress-pct {
  min-width: 30px;
  font-family: 'Poppins', sans-serif;
  font-weight: 500;
  font-size: 12px;
  line-height: 18px;
  color: #80868d;
  text-align: right;
}

.card-meta {
  display: flex;
  gap: 16px;
  font-size: 14px;
  line-height: 14px;
  color: #80868d;
}

.meta-item {
  display: flex;
  align-items: center;
  gap: 8px;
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
  color: #9ca1a7;
}

.list-footer {
  flex-shrink: 0;
  min-height: 20px;
  font-size: 12px;
  line-height: 20px;
  color: #9ca1a7;
  text-align: center;
}
</style>
