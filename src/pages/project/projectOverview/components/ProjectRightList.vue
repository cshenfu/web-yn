<template>
  <div class="project-right-list">
    <div class="list-wrapper">
      <div class="list-header">
        <div class="title">我的项目</div>
        <el-button
          v-if="dataList && dataList.length > 0"
          type="primary"
          size="small"
          @click="$emit('create-project')"
        >
          新建项目
        </el-button>
      </div>

      <div class="filter-bar">
        <el-select
          v-model="searchForm.status"
          placeholder="全部状态"
          clearable
          size="small"
          class="filter-item"
          @change="handleFilterChange"
          @clear="handleFilterChange"
        >
          <el-option
            v-for="item in statusOptions"
            :key="item.code"
            :label="item.desc"
            :value="item.code"
          />
        </el-select>

        <el-select
          v-model="searchForm.managerId"
          placeholder="全部负责人"
          clearable
          size="small"
          class="filter-item"
          @change="handleFilterChange"
          @clear="handleFilterChange"
        >
          <el-option
            v-for="item in managerOptions"
            :key="item.managerId"
            :label="item.managerName"
            :value="item.managerId"
          />
        </el-select>

        <el-input
          v-model="searchForm.keyword"
          placeholder="项目名称"
          clearable
          size="small"
          class="filter-item"
          @keyup.enter="handleFilterChange"
          @clear="handleFilterChange"
          @input="handleKeywordInput"
        />
      </div>

      <div v-if="dataList && dataList.length > 0" v-loading="loading" class="list-body">
        <div
          v-for="item in dataList"
          :key="item.id"
          class="project-card"
          @click="$emit('item-click', item)"
        >
          <div class="card-top">
            <span class="project-name">{{ item.projectName }}</span>
            <span class="project-status" :class="getStatusClass(item.status)">
              {{ item.statusDesc || getStatusText(item.status) }}
            </span>
          </div>

          <el-progress
            :percentage="item.progress ?? 100"
            :color="getProgressColor(item.status)"
            :show-text="false"
            :stroke-width="5"
            class="card-progress"
          />

          <div class="card-footer">
            <span class="card-meta card-user">
              <el-icon><User /></el-icon>{{ item.managerName || '-' }}
            </span>
            <span class="card-meta">
              <el-icon><Timer /></el-icon>{{ item.constructionPeriod || '-' }}
            </span>
          </div>
        </div>
      </div>

      <div v-else-if="!loading" class="empty-box">
        <div class="empty-text">您暂时还没有项目</div>
        <el-button type="primary" @click="$emit('create-project')">
          新建项目
        </el-button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { reactive } from 'vue'
import { User, Timer } from '@element-plus/icons-vue'
const props = defineProps({
  dataList: {
    type: Array,
    default: () => []
  },
  statusOptions: {
    type: Array,
    default: () => []
  },
  managerOptions: {
    type: Array,
    default: () => []
  },
  loading: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['filter-change', 'item-click', 'create-project'])

const searchForm = reactive({
  status: '',
  managerId: '',
  keyword: ''
})

let keywordTimer = null

const getStatusText = (status) => {
  const map = {
    PENDING: '待启动',
    IN_PROGRESS: '施工中',
    SUSPENDED: '暂停中',
    COMPLETED: '已完工'
  }
  return map[status] || '-'
}

const getStatusClass = (status) => {
  const map = {
    PENDING: 'status-pending',
    IN_PROGRESS: 'status-progress',
    SUSPENDED: 'status-warning',
    COMPLETED: 'status-done'
  }
  return map[status] || ''
}

const getProgressColor = (status) => {
  const map = {
    PENDING: '#909399',
    IN_PROGRESS: '#409EFF',
    SUSPENDED: '#E6A23C',
    COMPLETED: '#67C23A'
  }
  return map[status] || '#909399'
}

const handleFilterChange = () => {
  emit('filter-change', {
    status: searchForm.status,
    managerId: searchForm.managerId,
    keyword: searchForm.keyword
  })
}

// 关键词输入防抖 400ms
const handleKeywordInput = () => {
  clearTimeout(keywordTimer)
  keywordTimer = setTimeout(() => {
    handleFilterChange()
  }, 400)
}
</script>

<style scoped>
.project-right-list {
  width: 100%;
  height: 100%;
  background: rgba(255, 255, 255, 0.96);
  box-shadow: 4px 0 18px rgba(0, 0, 0, 0.14);
  box-sizing: border-box;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.list-wrapper {
  flex: 1;
  min-height: 0;
  width: 72%;
  max-width: 620px;
  min-width: 360px;
  margin: 0 auto;
  padding: 36px 0 24px;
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
}

.title {
  font-size: 18px;
  font-weight: 600;
  color: #303133;
}

.filter-bar {
  display: flex;
  gap: 8px;
  margin-bottom: 14px;
}

.filter-item {
  flex: 1;
  min-width: 0;
}

.list-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding-right: 4px;
}

.project-card {
  padding: 14px;
  margin-bottom: 10px;
  background: #ffffff;
  border: 1px solid #ebeef5;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s;
}

.project-card:hover {
  border-color: #409eff;
  box-shadow: 0 4px 14px rgba(64, 158, 255, 0.16);
}

.card-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
}

.project-name {
  flex: 1;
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
}

.status-pending  { color: #909399; }
.status-progress { color: #409eff; }
.status-warning  { color: #e6a23c; }
.status-done     { color: #67c23a; }

.card-progress {
  margin-bottom: 10px;
}

.card-footer {
  display: flex;
  justify-content: flex-start;
  gap: 15px;
  align-items: center;
}

.card-meta {
  display: flex;
  align-items: center;
  gap: 3px;
  font-size: 12px;
  color: #909399;
  line-height: 18px;
}

.card-user{
  width: 70px;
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
</style>