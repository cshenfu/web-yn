<template>
    <div class="project-right-list">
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
  
      <div v-if="dataList && dataList.length > 0" class="filter-bar">
        <el-select
          v-model="searchForm.status"
          placeholder="全部状态"
          clearable
          size="small"
          style="width: 100px"
          @change="handleSearch"
        >
          <el-option label="正常" value="7" />
          <el-option label="预警" value="4" />
          <el-option label="异常" value="3" />
        </el-select>
  
        <el-input
          v-model="searchForm.keyword"
          placeholder="项目名称搜索"
          clearable
          size="small"
          style="width: 130px"
          @keyup.enter="handleSearch"
          @clear="handleSearch"
        />
  
        <el-button
          type="primary"
          size="small"
          @click="handleSearch"
        >
          搜索
        </el-button>
      </div>
  
      <div v-if="dataList && dataList.length > 0" class="list-body">
        <div
          v-for="item in filteredList"
          :key="item.projectId"
          class="project-card"
          @click="$emit('item-click', item)"
        >
          <div class="card-top">
            <span class="project-name">{{ item.projectName }}</span>
            <span
              class="project-status"
              :class="getStatusClass(item.projectStatus)"
            >
              {{ item.projectStatusStr || getStatusText(item.projectStatus) }}
            </span>
          </div>
  
          <div class="project-address">
            {{ item.addressDetail || '-' }}
          </div>
        </div>
      </div>
  
      <div v-else class="empty-box">
        <div class="empty-text">您暂时还没有项目</div>
        <el-button type="primary" @click="$emit('create-project')">
          新建项目
        </el-button>
      </div>
    </div>
  </template>
  
  <script setup>
  import { reactive, computed } from 'vue'
  
  const props = defineProps({
    dataList: {
      type: Array,
      default: () => []
    }
  })
  
  const emit = defineEmits(['search', 'item-click', 'create-project'])
  
  const searchForm = reactive({
    status: '',
    keyword: ''
  })
  
  const getStatusText = (status) => {
    const statusMap = {
      7: '正常',
      4: '预警',
      3: '异常'
    }
  
    return statusMap[status] || '未知'
  }
  
  const getStatusClass = (status) => {
    const classMap = {
      7: 'status-normal',
      4: 'status-warning',
      3: 'status-error'
    }
  
    return classMap[status] || 'status-normal'
  }
  
  const filteredList = computed(() => {
    return props.dataList.filter((item) => {
      const matchStatus = searchForm.status
        ? String(item.projectStatus) === String(searchForm.status)
        : true
  
      const matchKeyword = searchForm.keyword
        ? item.projectName?.includes(searchForm.keyword)
        : true
  
      return matchStatus && matchKeyword
    })
  })
  
  const handleSearch = () => {
    emit('search', {
      status: searchForm.status,
      keyword: searchForm.keyword
    })
  }
  </script>
  
  <style scoped>
  .project-right-list {
    width: 360px;
    height: 100%;
    /* max-height: calc(100vh - 120px); */
    padding: 16px;
    background: rgba(255, 255, 255, 0.96);
    /* border-radius: 10px; */
    box-shadow: 0 8px 28px rgba(0, 0, 0, 0.12);
    box-sizing: border-box;
    overflow: hidden;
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
  
  .list-body {
    max-height: calc(100vh - 230px);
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
    margin-bottom: 8px;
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
  
  .status-normal {
    color: #67c23a;
  }
  
  .status-warning {
    color: #e6a23c;
  }
  
  .status-error {
    color: #f56c6c;
  }
  
  .project-address {
    font-size: 13px;
    color: #606266;
    line-height: 20px;
  }
  
  .empty-box {
    height: 240px;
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